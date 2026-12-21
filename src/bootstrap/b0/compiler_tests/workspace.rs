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
