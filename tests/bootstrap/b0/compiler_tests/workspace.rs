use super::*;

const ROOT: &str = include_str!("../../../../.config.lr");
const MEMBERS: &[(&str, &str)] = &[
    ("lyren/bootstrap", include_str!("../../../../lyren/bootstrap/.config.lr")),
    ("lyren/compiler", include_str!("../../../../lyren/compiler/.config.lr")),
    ("lyren/tooling", include_str!("../../../../lyren/tooling/.config.lr")),
    ("plectra", include_str!("../../../../plectra/.config.lr")),
    ("lyren/cli", include_str!("../../../../lyren/cli/.config.lr")),
    ("lyren/lsp", include_str!("../../../../lyren/lsp/.config.lr")),
    ("lyren/std", include_str!("../../../../lyren/std/.config.lr")),
    (".x/bench", include_str!("../../../../.x/bench/.config.lr")),
];

const CHECK_CONFIG: &str = concat!(
    include_str!("../../../../lyren/cli/manifest.lr"),
    "\n",
    include_str!("../../../../lyren/cli/config.lr"),
    "\n",
    include_str!("../../../../lyren/cli/config_entry.lr")
);

fn records(config: &str) -> String {
    static IMAGE: std::sync::OnceLock<Vec<u8>> = std::sync::OnceLock::new();
    let image = IMAGE.get_or_init(|| compile(CHECK_CONFIG));
    String::from_utf8(success(image, config.as_bytes())).unwrap()
}

fn workspace() -> String {
    let mut data = records(ROOT);
    let members = data
        .lines()
        .filter_map(|line| line.strip_prefix("member\t"))
        .map(|line| line.split_once('\t').unwrap())
        .map(|(a, b)| (a.to_owned(), b.to_owned()))
        .collect::<Vec<_>>();
    assert_eq!(members.len(), MEMBERS.len());
    for (name, path) in members {
        let (_, source) = MEMBERS.iter().find(|(dir, _)| dir == &path).unwrap();
        let package = records(source);
        assert!(package.starts_with(&format!("package\t{name}\ts0_6\n")));
        data.push_str(&package);
    }
    data
}

#[test]
fn workspace_contract() {
    let graph = workspace();
    assert!(graph.starts_with("workspace\tlyren\tlr\tubugeeei-prod/lyren\n"));
    assert!(graph.contains("depends\tcompiler\t//bootstrap:core\n"));
    assert!(graph.contains("binary\tlayout\tlayout.lr\n"));
    assert!(graph.contains("profile\tdev\tb0\nprofile\trelease\tlinux_x64\n"));
}

const PLAN: &str = include_str!("../../../../lyren/cli/plan.lr");

#[test]
fn dependency_order() {
    let plan = compile(PLAN);
    let graph = workspace();
    let files = |target| success(&plan, format!("{target}\n{graph}").as_bytes());
    assert_eq!(files("//compiler:native"), b"lyren/bootstrap/c0/core/compiler.lr\nlyren/compiler/backends/native/linux_x64.lr\nlyren/compiler/backends/native/compile_entry.lr\n");
    assert_eq!(
        files("//bootstrap:compiler"),
        b"lyren/bootstrap/c0/core/compiler.lr\nlyren/bootstrap/c0/core/b0_entry.lr\n"
    );
    assert_eq!(files("//tooling:layout"), b"lyren/tooling/layout.lr\n");
    assert_eq!(files("//driver:scaffold"), b"lyren/cli/scaffold.lr\n");
    assert_eq!(
        files("//editor:server"),
        b"lyren/lsp/common.lr\nlyren/lsp/json.lr\nlyren/lsp/server.lr\n"
    );
    assert_eq!(
        files("//editor:render"),
        b"lyren/lsp/common.lr\nlyren/compiler/dependent/syntax.lr\nlyren/compiler/dependent/check.lr\nlyren/lsp/render.lr\n"
    );
    assert_eq!(files("//bench:scale"), b".x/bench/scale.lr\n");
}

#[test]
fn scaffold_app_layout() {
    let scaffold = compile(include_str!("../../../../lyren/cli/scaffold.lr"));
    let output = String::from_utf8(success(&scaffold, b"demo\n")).unwrap();
    let files: std::collections::BTreeMap<_, _> = output
        .split_terminator('\0')
        .map(|entry| entry.split_once('\n').unwrap())
        .collect();
    let root = records(files[".config.lr"]);
    let package = records(files["app/.config.lr"]);
    let plan = compile(PLAN);
    let request = format!("//app:main\n{root}{package}");
    assert_eq!(success(&plan, request.as_bytes()), b"app/main.lr\n");
    assert!(package.starts_with("package\tapp\ts0_7\n"));
    assert!(files["app/main.lr"].contains("let main :=\n  | (_ : u32) ->"));
    assert_eq!(success(&compile(files["app/main.lr"]), b""), b"Hello, demo!\n");
}

#[test]
fn diamond_and_invalid_graphs() {
    let plan = compile(PLAN);
    let graph = "//app:run\nworkspace\tw\tlr\torg/repo\nmember\tapp\tsrc/app\nmember\tshared\tlib\npackage\tapp\ts0_3\nbinary\trun\tmain.lr\nlibrary\tleft\tleft.lr\nlibrary\tright\tright.lr\nlibrary\tunused\tunused.lr\ndepends\trun\t//app:left\ndepends\trun\t//app:right\ndepends\tleft\t//shared:base\ndepends\tright\t//shared:base\npackage\tshared\ts0_3\nlibrary\tbase\tbase.lr\n";
    let expected = b"lib/base.lr\nsrc/app/left.lr\nsrc/app/right.lr\nsrc/app/main.lr\n";
    assert_eq!(success(&plan, graph.as_bytes()), expected);
    for (bad, code) in [
        (graph.replace("src/app", "./app"), 1),
        (graph.replace("src/app", ".x/../app"), 1),
        (graph.replace("main.lr", "../main.lr"), 1),
        (graph.replace("main.lr", "/main.lr"), 1),
        (graph.replace("//app:run", "//app:missing"), 2),
        (graph.replace("//shared:base", "//missing:base"), 2),
        (graph.replace("unused\tunused.lr", "right\tunused.lr"), 3),
        (format!("{graph}depends\tbase\t//app:left\n"), 4),
        (graph.replace("//app:left", "//app:run"), 5),
    ] {
        let (status, output) = run(&plan, bad.as_bytes());
        assert_eq!(status, Err(Trap::Byte));
        assert_eq!(output, format!("E{code}\n").as_bytes());
    }
}

#[test]
fn build_from_config() {
    let driver = compile(concat!(
        include_str!("../../../../lyren/bootstrap/c0/core/compiler.lr"),
        "\n",
        include_str!("../../../../lyren/compiler/backends/native/linux_x64.lr"),
        "\n",
        include_str!("../../../../lyren/cli/build_entry.lr")
    ));
    let graph = workspace();
    let planner = compile(PLAN);
    let build = |target: &str, profile: &str| {
        let request = format!("{target}\t{profile}\n{graph}");
        let plan = String::from_utf8(success(&planner, request.as_bytes())).unwrap();
        let mut lines = plan.lines();
        let mut input = lines.next().unwrap().to_owned();
        for path in lines {
            let source = match path {
                "lyren/bootstrap/c0/core/compiler.lr" => include_str!("../../../../lyren/bootstrap/c0/core/compiler.lr"),
                "lyren/bootstrap/c0/core/b0_entry.lr" => include_str!("../../../../lyren/bootstrap/c0/core/b0_entry.lr"),
                "lyren/tooling/layout.lr" => include_str!("../../../../lyren/tooling/layout.lr"),
                _ => panic!("unplanned file {path}"),
            };
            input.push('\n');
            input.push_str(source);
        }
        success(&driver, input.as_bytes())
    };
    assert!(build("//bootstrap:compiler", "dev") == COMPILER);
    let layout = build("//tooling:layout", "dev");
    assert_eq!(
        success(&layout, b"let f = match x with | a -> 0 | b -> 1"),
        b"let f = match x with\n  | a -> 0\n  | b -> 1"
    );
    let native = build("//tooling:layout", "release");
    assert_eq!(&native[..7], b"\x7fELF\x02\x01\x01");
    for (target, code) in [
        ("//tooling:layout\tunknown", 6),
        ("//bootstrap:core\tdev", 5),
    ] {
        let input = format!("{target}\n{graph}");
        let (status, error) = run(&planner, input.as_bytes());
        assert_eq!(status, Err(Trap::Byte));
        assert_eq!(error, format!("E{code}\n").as_bytes());
    }
}

#[test]
fn config_type_checks() {
    let checker = compile(CHECK_CONFIG);
    let valid = r#"let env.workspace.schema.(package, edition, library, binary)

let bootstrap : package = (edition = edition.s0_3,)

// A forward reference, with fields intentionally reversed.
let compiler : binary = (
  deps = [core, "//common:shared"],
  source = "c0/core/b0_entry.lr",
)

let core : library = (
  source = "c0/core/compiler.lr",
)
"#;
    assert_eq!(success(&checker, valid.as_bytes()), b"package\tbootstrap\ts0_3\nbinary\tcompiler\tc0/core/b0_entry.lr\ndepends\tcompiler\t//bootstrap:core\ndepends\tcompiler\t//common:shared\nlibrary\tcore\tc0/core/compiler.lr\n");
    let root = "let env.workspace.schema.(workspace, profile, backend)\n\nlet lyren : workspace = (repository = \"org/lyren\", extension = \"lr\")\n\nlet dev : profile = (backend = backend.b0,)";
    assert_eq!(
        success(&checker, root.as_bytes()),
        b"workspace\tlyren\tlr\torg/lyren\nprofile\tdev\tb0\n"
    );
    for (bad, code) in [
        (root.replace("backend.b0", "b0"), 9),
        (root.replace("backend.b0", "edition.b0"), 9),
        (root.replace(", backend)", ")"), 9),
        (
            root.replace("profile, backend", "profile, profile, backend"),
            6,
        ),
        (root.replace("let dev", "let backend"), 6),
        (valid.replace("edition.s0_3", "s0_3"), 9),
        (
            valid.replace("env.workspace.schema", "env.somewhere.schema"),
            9,
        ),
        (valid.replace("package, edition", "package"), 9),
        (valid.replace("library, binary", "library"), 9),
        (valid.replace("package", "workspace"), 4),
        (valid.replace("binary", "member"), 3),
        (valid.replace("source =", "path ="), 4),
        (valid.replace("s0_3", "\"s0_3\""), 5),
        (valid.replace(": library", ": binary"), 8),
        (valid.replace("[core,", "[absent,"), 8),
        (valid.replace("deps =", "deps = [], deps ="), 6),
        (valid.replace("let core", "let compiler"), 6),
        (valid.replace("source = \"c0/core/compiler.lr\",", ""), 7),
        (
            root.replace("backend = backend.b0", "backend = backend.wasm"),
            5,
        ),
        (root.replace("backend = backend.b0", "backend = \"b0\""), 9),
        (root.replace("profile", "binary"), 3),
    ] {
        let (status, diagnostic) = run(&checker, bad.as_bytes());
        assert_eq!(status, Err(Trap::Byte), "{bad}");
        let message = std::str::from_utf8(&diagnostic).unwrap();
        let offset = message
            .trim_end()
            .strip_prefix(&format!("C{code}@"))
            .unwrap_or_else(|| panic!("{message} for {bad}"));
        assert!(offset.parse::<usize>().unwrap() <= bad.len());
    }
}

#[test]
fn undeclared_source_names_fail() {
    for name in ["missing", "missing 1", "(let x = absent; x)"] {
        rejected(
            format!("let main : u32 -> u32 = | _ -> {name}").as_bytes(),
            19,
        );
    }
}

#[test]
fn task_types() {
    let image = compile(CHECK_CONFIG);
    let external = r#"
let inspect : task = (
  action = action.exec,
  argv = ["printf", "%s", "hello world"],
)
"#;
    let full = format!("{ROOT}\n{external}");
    assert_eq!(
        success(&image, full.as_bytes()),
        success(&image, ROOT.as_bytes())
    );
    for bad in [
        full.replace("action.exec", "exec"),
        full.replace("action.exec", "action.shell"),
        full.replace("action.exec", "action.group"),
        full.replace("profile = dev", "profile = unknown"),
        full.replace("deps = [build]", "deps = [dev]"),
        full.replace("deps = [build]", "deps = [missing]"),
        full.replace("\"printf\"", "\"\""),
        full.replace("task, action", "task"),
    ] {
        assert_eq!(run(&image, bad.as_bytes()).0, Err(Trap::Byte));
    }
}

const TASKS: &str = concat!(
    include_str!("../../../../lyren/cli/manifest.lr"),
    "\n",
    include_str!("../../../../lyren/cli/config.lr"),
    "\n",
    include_str!("../../../../lyren/cli/tasks.lr")
);

#[test]
fn task_order_and_cycles() {
    let image = compile(TASKS);
    let plan = |task: &str, config: &str| success(&image, format!("{task}\n{config}").as_bytes());
    let expected=b"lint\tlint\nbuild\tbuild\t//bootstrap:compiler\tdev\nsmoke\ttest\t//compiler:example\nassertions\ttest\ttests/example-suite.lr\nstd_tests\ttest\t//std:spec\ncheck\tgroup\n";
    assert_eq!(plan("check", ROOT), expected);
    assert_eq!(plan("check", ROOT), expected);
    assert_eq!(plan("", ROOT), b"lint\nbuild\nsmoke\nassertions\nstd_tests\ncheck\n");
    let cycle = ROOT.replace("deps = [build]", "deps = [check]");
    let (status, out) = run(&image, format!("check\n{cycle}").as_bytes());
    assert_eq!(status, Err(Trap::Byte));
    assert!(out.starts_with(b"C10@"));
    let argv = r#"let show : task = (
  action = action.exec,
  argv = ["printf", "%s", "one argument", "$HOME", ""],
)"#;
    assert_eq!(
        plan("show", &format!("{ROOT}\n{argv}")),
        b"show\texec\tprintf\t%s\tone argument\t$HOME\t\n"
    );
}

#[test]
fn wasm_feature_profiles() {
    let checker = compile(CHECK_CONFIG);
    let profile = |target: &str, flags: &str| {
        format!(
        "let env.workspace.schema.(workspace, profile, backend)\n\nlet demo : workspace = (repository = \"me/demo\", extension = \"lr\")\n\nlet safe : profile = (features = ({flags}), backend = backend.{target},)"
    )
    };
    for target in ["wasm1", "wasip1", "wasip2", "wasip3"] {
        let config = profile(target, "threads = false, simd = false, tail_call = true,");
        let output = success(&checker, config.as_bytes());
        assert!(output.ends_with(b"\t-simd,-relaxed-simd,-threads,tail-call,-shared-everything-threads,-acquire-release-atomics\n"));
    }
    for (target, flags) in [
        ("wasip1", "simd = true, simd = false"),
        ("wasip2", "simd = false, relaxed_simd = true"),
        ("wasip3", "threads = false, atomics = true"),
        ("wasm1", "reference_types = false, gc = true"),
        ("wasip1", "threads = false, shared_memory = true"),
        ("wasip1", "simd = unknown"),
        ("wasip1", "typo = true"),
        ("wasip1", ""),
        ("b0", "simd = false"),
        ("llvm_ir", "simd = false"),
    ] {
        let input = profile(target, flags);
        assert_eq!(
            run(&checker, input.as_bytes()).0,
            Err(Trap::Byte),
            "{input}"
        );
    }
    let graph = workspace();
    let plan = compile(PLAN);
    let out = success(
        &plan,
        format!("//compiler:example\twasip1\n{graph}").as_bytes(),
    );
    assert!(out.starts_with(b"1-simd,-relaxed-simd,-threads,"));
}

#[test]
fn suite_requires_an_explicit_import_and_resolves_dependency_order() {
    let graph = workspace();
    let planner = compile(PLAN);
    let request = format!("//std:spec\tdev\n{graph}");
    assert_eq!(
        success(&planner, request.as_bytes()),
        b"T\nlyren/std/utf8.lr\nlyren/std/arithmetic.lr\nlyren/std/spec.lr\n"
    );
    let wrong = request.replace("\tdev\n", "\twasm1\n");
    assert_eq!(run(&planner, wrong.as_bytes()).0, Err(Trap::Byte));
    let checker = compile(CHECK_CONFIG);
    let config = include_str!("../../../../lyren/std/.config.lr");
    for invalid in [
        config.replace(", suite)", ", binary)"),
        config.replace(": suite =", ": binary ="),
    ] {
        assert_eq!(run(&checker, invalid.as_bytes()).0, Err(Trap::Byte));
    }
}
