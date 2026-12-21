use super::*;
use std::collections::HashMap;

// Use the real CLI, compiler, diagnostics program and host protocol. Supply
// the process arguments, files and byte streams in memory.
fn replay(args: &[&str], source: &[u8], input: &[u8]) -> (bool, Vec<u8>, String) {
    let (failed, out, msg, _) = replay_files(args, &mut HashMap::new(), source, input);
    (failed, out, msg)
}

type Files = HashMap<String, Vec<u8>>;

fn replay_files(
    args: &[&str],
    files: &mut Files,
    source: &[u8],
    input: &[u8],
) -> (bool, Vec<u8>, String, Vec<&'static str>) {
    let code = image::decode(program("cli").unwrap()).unwrap();
    let host = RefCell::new(Host::default());
    host.borrow_mut().keep(Vec::new());
    let mut stdout = Vec::new();
    let mut stderr = Vec::new();
    let mut calls = Vec::new();
    let mut operands = [0; machine::DEPTH];
    let result = machine::run_vm(
        &code,
        5_000_000_000,
        &mut vec![0; 1 << 20],
        &mut operands,
        &mut [0; machine::DEPTH],
        || {
            let mut h = host.borrow_mut();
            if !files.is_empty() && h.request.first() == Some(&6) {
                let id = u32::from_le_bytes(h.request[1..5].try_into().unwrap()) as usize;
                for tool in ["interfaces", "lint", "plan"] {
                    if h.buffers[id] == program(tool).unwrap() {
                        calls.push(tool);
                    }
                }
            }
            if let Some(&op @ (2 | 3 | 4 | 7 | 8 | 9 | 18 | 39)) = h.request.first() {
                let arg = |i| u32::from_le_bytes(h.request[i..i + 4].try_into().unwrap()) as usize;
                let (id, y, z) = (arg(1), arg(5), arg(9));
                let n = match op {
                    2 => args
                        .get(id - 1)
                        .map_or(0, |a| h.keep(a.as_bytes().to_vec())),
                    3 => {
                        stdout.extend_from_slice(&h.buffers[id]);
                        0
                    }
                    4 => {
                        stderr.extend_from_slice(&h.buffers[id]);
                        0
                    }
                    7 if files.is_empty() => h.keep(source.to_vec()),
                    9 => h.keep(b"/workspace".to_vec()),
                    7 | 8 | 39 => {
                        let (name, data) = match op {
                            39 => (y, z),
                            8 => (id, y),
                            _ => (id, 0),
                        };
                        let path = std::str::from_utf8(&h.buffers[name]).unwrap();
                        let key = path.strip_prefix("/workspace/").unwrap_or(path);
                        if data != 0 {
                            files.insert(key.to_owned(), h.buffers[data].clone());
                            0
                        } else {
                            let bytes = files.get(key).cloned();
                            assert!(bytes.is_some() || y != 0, "missing {key}");
                            bytes.map_or(0, |data| h.keep(data))
                        }
                    }
                    _ => h.keep(input.to_vec()),
                };
                h.request.clear();
                h.reply = n.to_le_bytes().to_vec().into_iter();
            }
            Ok(h.read())
        },
        |byte| {
            host.borrow_mut().request.push(byte);
            Ok(())
        },
    );
    let state = host.into_inner();
    assert_eq!(result.is_err(), state.reported, "{:?}", state.error);
    (
        state.reported,
        stdout,
        String::from_utf8(stderr).unwrap(),
        calls,
    )
}

fn packages() -> Files {
    macro_rules! fixture {
        ($($name:literal),*) => {
            HashMap::from([$(
                ($name.to_owned(), include_bytes!(concat!("tests/packages/", $name)).to_vec())
            ),*])
        };
    }
    fixture!(
        ".config.lr",
        "lyren.lock",
        "app/.config.lr",
        "app/main.lr",
        "shared/.config.lr",
        "shared/constant.lr",
        "shared/facade.lr"
    )
}

fn check(files: &mut Files, args: &[&str], failed: bool, expected: &str) -> Vec<&'static str> {
    let (error, out, msg, calls) = replay_files(args, files, b"", b"");
    assert_eq!(error, failed, "{msg}");
    assert!(msg.contains(expected), "{msg}");
    if !failed && args.starts_with(&["run", "check"]) {
        assert_eq!(out, b"A");
    }
    calls
}

#[test]
fn workspace_cache_rechecks_sources_exports_and_outputs() {
    let mut files = packages();
    let frozen = ["run", "check", "--frozen"];
    let run = ["run", "check"];
    // Frozen mode plans all packages first, even on a hit.
    assert_eq!(
        check(&mut files, &frozen, false, "Built"),
        ["plan", "plan", "interfaces"]
    );
    assert_eq!(
        check(&mut files, &frozen, false, "Reused"),
        ["plan", "plan"]
    );
    let artifact = ".work/dev/app/run.b0";
    let original = files[artifact].clone();
    files.get_mut(artifact).unwrap()[0] = 0;
    assert_eq!(
        check(&mut files, &run, false, "Built"),
        ["plan", "interfaces"]
    );
    assert_eq!(files[artifact], original);

    // The forbidden spelling would produce the exact same linked bytes.
    let main = String::from_utf8(files["app/main.lr"].clone()).unwrap();
    for (private, code) in [("answer", "E26"), ("value", "E19"), ("unused", "E26")] {
        files.insert(
            "app/main.lr".into(),
            main.replace("result", private).into_bytes(),
        );
        check(&mut files, &run, true, code);
    }
    check(&mut files, &frozen, true, "Stale");
    files.insert("app/main.lr".into(), main.into_bytes());
    let manifest = String::from_utf8(files["shared/.config.lr"].clone()).unwrap();
    files.insert(
        "shared/.config.lr".into(),
        manifest
            .replace("value = answer", "value = absent")
            .into_bytes(),
    );
    check(&mut files, &run, true, "E26");
    assert_eq!(files[artifact], original);
    files.insert(
        "shared/.config.lr".into(),
        manifest
            .replace("value = answer", "value = unused")
            .into_bytes(),
    );
    check(&mut files, &["build", "//app:run"], false, "Built");
    assert_ne!(files[artifact], original);
    files.insert("shared/.config.lr".into(), manifest.into_bytes());
    let lib = ["build", "//shared:facade"];
    assert_eq!(
        check(&mut files, &lib, false, "Built"),
        ["plan", "interfaces"]
    );
    assert_eq!(check(&mut files, &lib, false, "Reused"), ["plan"]);
    let inspector = run_vm(
        program("c0").unwrap(),
        include_bytes!("tests/packages/check.lr"),
        false,
    )
    .unwrap();
    run_vm(&inspector, &files[".work/dev/shared/facade.b0lib"], false).unwrap();
}

#[test]
fn identity_exports_still_enforce_visibility_and_entry_ownership() {
    let link = |pkg, public: &str, first: &str, second: &str| {
        let request = format!(
            "B1\t1\t{public}={public}\n{}\n{first}2\t{pkg}\t@1\n{}\n{second}",
            first.len(),
            second.len()
        );
        run(program("interfaces").unwrap(), request.as_bytes())
    };
    let inferred = "let visible := // exported\n  | (n : u32) -> (let item := (n + 1); item)";
    let entry = "let main := | (_ : u32) -> visible 0";
    assert!(link(2, "visible", inferred, entry).is_ok());
    assert!(link(1, "item", inferred, entry).is_err());
    for private in ["let hidden := new u32", "let hidden := 42"] {
        let lib = format!("{private}\n{inferred}");
        let bad = "let main := | (_ : u32) -> hidden 42";
        assert!(link(2, "visible", &lib, bad).is_err());
    }
    let lib = "let visible : u32 -> u32 = | n -> n\nlet hidden : u32 -> u32 = | n -> n";
    let main = "let main : u32 -> u32 = | _ -> hidden 0";
    assert_eq!(
        link(1, "visible", lib, main).unwrap(),
        format!("\n{lib}\n{main}").as_bytes()
    );
    for result in [
        link(2, "visible", lib, main),
        link(1, "absent", lib, main),
        link(1, "visible", &format!("{lib}\n{main}"), ""),
    ] {
        assert_eq!(result.unwrap_err().to_string(), "Byte E26");
    }
}

#[test]
fn lint_task_reuses_only_clean_inputs() {
    let mut files = packages();
    let root = files.get_mut(".config.lr").unwrap();
    root.extend_from_slice(b"\nlet style : task = (\n  action = action.lint,\n)\n");
    let lint = ["run", "style"];
    assert_eq!(check(&mut files, &lint, false, "Run"), ["lint"; 6]);
    assert!(check(&mut files, &lint, false, "Run").is_empty());
    assert_eq!(check(&mut files, &["lint"], false, ""), ["lint"; 6]);
    let stamp = files[".work/lint.key"].clone();
    let src = String::from_utf8(files["shared/constant.lr"].clone()).unwrap();
    files.insert(
        "shared/constant.lr".into(),
        src.replace("\n\nlet", " \nlet").into_bytes(),
    );
    for _ in 0..2 {
        assert_eq!(check(&mut files, &lint, true, "L4"), ["lint"]);
        assert_eq!(files[".work/lint.key"], stamp);
    }
}

#[test]
fn unknown_name_and_escaped_path() {
    let src = b"// \"quoted\"\r\nlet main : u32 -> u32 = | _ -> bad // comment\n";
    let (failed, out, msg) = replay(&["check", "app.lr"], src, b"");
    assert!(failed && out.is_empty());
    assert!(
        msg.starts_with("app.lr:2:32  error[E19] Unknown identifier"),
        "{msg}"
    );
    assert!(
        msg.contains("bad // comment\n  |                                ^"),
        "{msg}"
    );
    let (failed, out, msg) = replay(&["--ai", "exec", "a\"\\\n.lr"], src, b"");
    assert!(failed && out.is_empty());
    assert_eq!(msg.lines().count(), 1);
    assert!(
        msg.contains(r#""path":"a\"\\\n.lr","line":2,"column":32,"offset":44"#),
        "{msg}"
    );
    assert!(!msg.contains("snippet") && !msg.contains("hint"));
}

#[test]
fn lint_records_are_separate_json_lines() {
    let src=b"let a : u32 -> u32 = | _ -> 0\r\nlet b : u32 -> u32 = | _ -> 1\r\nlet c : u32 -> u32 = | _ -> 2";
    let (failed, out, msg) = replay(&["--ai", "lint", "app.lr"], src, b"");
    assert!(failed && out.is_empty());
    assert_eq!(msg.lines().count(), 2);
    for (line, row) in msg.lines().zip([2, 3]) {
        assert!(line.starts_with(r#"{"severity":"warning","code":"L4""#));
        assert!(line.contains(&format!(r#""line":{row},"column":1"#)));
        assert!(line.ends_with('}'));
    }
}

#[test]
fn config_and_malformed_bytes() {
    let (_, _, msg) = replay(&["--ai", "check", ".config.lr"], b"let bad = nope", b"");
    assert!(msg.contains(r#""code":"C9""#), "{msg}");
    let (_, _, msg) = replay(&["--ai", "check", "app.lr"], b"\xff\"\\\t\x1b", b"");
    assert!(msg.contains("code") && !msg.contains("snippet"), "{msg}");
    let (_, _, msg) = replay(&["--ai", "test", "suite.lr"], b"env.test (\n", b"");
    assert!(msg.contains(r#""code":"T1""#), "{msg}");
}

#[test]
fn program_output_and_help_stay_on_stdout() {
    let (failed, out, msg) = replay(
        &["--ai", "exec", "app.lr"],
        b"let main : u32 -> u32 = | _ -> write (read 0)",
        b"\xff",
    );
    assert!(!failed && msg.is_empty());
    assert_eq!(out, [255]);
    let (failed, out, msg) = replay(&["--ai", "check", "--help"], b"", b"");
    assert!(!failed && msg.is_empty());
    assert!(out.starts_with(br#"{"usage":"lr check [--dependent] FILE""#));
    let (failed, out, msg) = replay(&["--ai", "check"], b"", b"");
    assert!(failed && out.is_empty());
    assert_eq!(msg.lines().count(), 1);
    assert!(msg.contains(r#""code":"CLI""#));
}

#[test]
fn tools_are_explicit_workspace_pins_and_stay_out_of_the_package_graph() {
    let root = "let env.workspace.schema.(workspace, tool)\n\nlet demo : workspace = (extension = \"lr\", repository = \"demo/test\",)\n";
    let src = format!("{root}\nlet lr : tool = (version = \"s0_6\",)\n\nlet cc : tool = (version = \"1.2-rc3\",)\n");
    let pins = program("pins").unwrap();
    assert_eq!(
        run(pins, src.as_bytes()).unwrap(),
        b"tool\tlr\ts0_6\ntool\tcc\t1.2-rc3\n"
    );
    assert_eq!(records(&src).unwrap(), records(root).unwrap());
    for (bad, code) in [
        (src.replace(", tool)", ")"), "C9"),
        (src.replace("let cc", "let lr"), "C6"),
        (src.replace("version = \"s0_6\",", ""), "C7"),
        (src.replace("version", "path"), "C4"),
        (src.replace("\"s0_6\"", "s0_6"), "C5"),
        (
            src.replace("workspace, tool", "package, edition, tool")
                .replace(
                    "workspace = (extension = \"lr\", repository = \"demo/test\",)",
                    "package = (edition = edition.s0_6,)",
                ),
            "C3",
        ),
    ] {
        let error = run(pins, bad.as_bytes()).unwrap_err().to_string();
        assert!(error.contains(code), "{error} for {bad}");
    }
    for invalid in [
        "", ".", "..", "../bin", "a/b", "a:b", "_a", "v1.", "1--2", "A", "*", "$HOME",
    ] {
        let bad = src.replace("s0_6", invalid);
        let error = run(pins, bad.as_bytes()).unwrap_err().to_string();
        assert!(error.contains("C5@"), "{error} for {bad}");
    }
}

#[test]
fn dependent_checker_requires_exactly_one_input() {
    for args in [
        &["--ai", "check", "--dependent"][..],
        &["--ai", "check", "--dependent", "a.lr", "b.lr"],
    ] {
        let (failed, out, msg) = replay(args, b"", b"");
        assert!(failed && out.is_empty());
        assert!(msg.contains(r#""code":"CLI""#), "{msg}");
        assert_eq!(msg.lines().count(), 1);
    }
}

#[test]
fn dependent_check_preserves_binders_across_partial_applications() {
    for source in [
        include_str!("../../tests/dependent/identity.lr"),
        include_str!("../../tests/dependent/family.lr"),
        include_str!("../../tests/dependent/levels.lr"),
        include_str!("../../tests/dependent/substitution.lr"),
    ] {
        let (failed, out, msg) = replay(
            &["check", "--dependent", "family.lr"],
            source.as_bytes(),
            b"",
        );
        assert!(
            !failed && out.is_empty() && msg.is_empty(),
            "{source}\n{msg}"
        );
    }
}

#[test]
fn dependent_check_rejects_mismatches_in_both_output_modes() {
    for source in [
        "let bad := | (u : level) : type u -> type u",
        "let n : u32 := 4294967296",
        "let x : type 18446744073709551616 := type 18446744073709551616",
        "let dup := | (a a : type 0) -> a",
        "let f := | (u v : level) (a : type u) : type v -> a",
        "let f := | (p : u32 -> type 0) (x : p 0) : p 1 -> x",
        "let x : type 0 := forall (a : type 0) -> a -> a",
        "let x := | (u : level) -> u",
        "let f := | (a : true) -> a",
        "let bad := | (x : u32",
        "let bad := | (x : u32) (u : level) -> x",
        "let bad := | (a : type 0) (x : a) : bool -> x",
        "let bad := | (x : undeclared) -> x",
        "let bad := | (x : u32) -> x true",
        "let id := | (a : type 0) (x : a) -> x\nlet bad := id u32 true",
        "let id := | (a : type 0) (x : a) -> x\nlet bad := id (type 0)",
        "let family := | (a b : type 0) -> a -> b\nlet bad := family bool 1",
    ] {
        let (failed, out, msg) =
            replay(&["check", "--dependent", "fail.lr"], source.as_bytes(), b"");
        assert!(
            failed && out.is_empty() && msg.contains("fail.lr:"),
            "{source}\n{msg}"
        );
        let (failed, out, msg) = replay(
            &["--ai", "check", "--dependent", "fail.lr"],
            source.as_bytes(),
            b"",
        );
        assert!(failed && out.is_empty(), "{source}\n{msg}");
        assert_eq!(msg.lines().count(), 1);
        assert!(
            msg.contains(r#""code":"E3"#) && msg.contains(r#""path":"fail.lr""#),
            "{msg}"
        );
    }
}
