use super::*;

// Use the real CLI, compiler, diagnostics program and host protocol. Supply
// only the process arguments, one file and the byte streams in memory.
fn replay(args: &[&str], source: &[u8], input: &[u8]) -> (bool, Vec<u8>, String) {
    let code = image::decode(program("cli").unwrap()).unwrap();
    let host = RefCell::new(Host::default());
    host.borrow_mut().keep(Vec::new());
    let mut stdout = Vec::new();
    let mut stderr = Vec::new();
    let mut operands = [0; machine::DEPTH];
    let result = machine::run_vm(
        &code,
        5_000_000_000,
        &mut vec![0; 1 << 20],
        &mut operands,
        &mut [0; machine::DEPTH],
        || {
            let mut h = host.borrow_mut();
            if let Some(&op @ (2 | 3 | 4 | 7 | 18)) = h.request.first() {
                let id = u32::from_le_bytes(h.request[1..5].try_into().unwrap()) as usize;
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
                    7 => h.keep(source.to_vec()),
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
    (state.reported, stdout, String::from_utf8(stderr).unwrap())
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
    assert!(out.starts_with(br#"{"usage":"lr check FILE""#));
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
