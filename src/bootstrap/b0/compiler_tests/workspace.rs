use super::*;

const SCHEMA: &str = include_str!("../../../build/manifest.lr");
const ROOT: &str = include_str!("../../../../.config.lr");
const MEMBERS: &[(&str, &str)] = &[
    ("src/bootstrap", include_str!("../../.config.lr")),
    ("src/compiler", include_str!("../../../compiler/.config.lr")),
    ("src/tooling", include_str!("../../../tooling/.config.lr")),
    ("src/ir", include_str!("../../../ir/.config.lr")),
];

fn records(config: &str) -> String {
    let image = compile(&format!("{SCHEMA}\n{config}"));
    String::from_utf8(success(&image, b"")).unwrap()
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
        assert!(package.starts_with(&format!("package\t{name}\ts0_3\n")));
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
    assert!(graph.contains("profile\tdev\nprofile\trelease\n"));
    let bad = ROOT.replace("bytes \"lyren\"", "true");
    assert_eq!(
        run(COMPILER, format!("{SCHEMA}\n{bad}").as_bytes()).0,
        Err(Trap::Byte)
    );
    let invalid = ROOT.replace("bytes \"lyren\"", "bytes \"ly\\nren\"");
    let image = compile(&format!("{SCHEMA}\n{invalid}"));
    assert_eq!(run(&image, b"").0, Err(Trap::Byte));
}

const PLAN: &str = include_str!("../../../build/plan.lr");

#[test]
fn dependency_order() {
    let plan = compile(PLAN);
    let graph = workspace();
    let files = |target| success(&plan, format!("{target}\n{graph}").as_bytes());
    assert_eq!(files("//bootstrap:native"), b"src/bootstrap/c0/core/compiler.lr\nsrc/bootstrap/native/linux_x64.lr\nsrc/bootstrap/native/compile_entry.lr\n");
    assert_eq!(
        files("//bootstrap:compiler"),
        b"src/bootstrap/c0/core/compiler.lr\nsrc/bootstrap/c0/core/b0_entry.lr\n"
    );
    assert_eq!(files("//tooling:layout"), b"src/tooling/layout.lr\n");
}

#[test]
fn diamond_and_invalid_graphs() {
    let plan = compile(PLAN);
    let graph = "//app:run\nworkspace\tw\tlr\torg/repo\nmember\tapp\tsrc/app\nmember\tshared\tlib\npackage\tapp\ts0_3\nbinary\trun\tmain.lr\nlibrary\tleft\tleft.lr\nlibrary\tright\tright.lr\nlibrary\tunused\tunused.lr\ndepends\trun\t//app:left\ndepends\trun\t//app:right\ndepends\tleft\t//shared:base\ndepends\tright\t//shared:base\npackage\tshared\ts0_3\nlibrary\tbase\tbase.lr\n";
    let expected = b"lib/base.lr\nsrc/app/left.lr\nsrc/app/right.lr\nsrc/app/main.lr\n";
    assert_eq!(success(&plan, graph.as_bytes()), expected);
    for (bad, code) in [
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
