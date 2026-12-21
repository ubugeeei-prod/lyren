//! Only the test harness uses std. Every compile and execution runs in B0.
use crate::{
    image,
    machine::{execute, Trap},
};

const COMPILER: &[u8] = include_bytes!("../../../lyren/bootstrap/c0/core/compiler.b0");
const SOURCE: &[u8] = concat!(
    include_str!("../../../lyren/bootstrap/c0/core/compiler.lr"),
    "\n",
    include_str!("../../../lyren/bootstrap/c0/core/b0_entry.lr")
)
.as_bytes();
const FUEL: u64 = 5_000_000_000;

fn run(image: &[u8], input: &[u8]) -> (Result<Vec<u32>, Trap>, Vec<u8>) {
    let mut out = Vec::new();
    let ops = image::decode(image).unwrap();
    let result = execute(&ops, FUEL, &mut vec![0; 1 << 20], input, &mut out);
    (result, out)
}

fn success(image: &[u8], input: &[u8]) -> Vec<u8> {
    let (result, out) = run(image, input);
    assert_eq!(
        result,
        Ok(vec![]),
        "output prefix {:?}",
        &out[..out.len().min(24)]
    );
    out
}

fn compile(src: &str) -> Vec<u8> {
    let image = success(COMPILER, src.as_bytes());
    image::decode(&image).unwrap();
    image
}

fn rejected(src: &[u8], code: u8) {
    let (status, text) = run(COMPILER, src);
    assert_eq!(status, Err(Trap::Byte));
    let diag = std::str::from_utf8(&text).unwrap();
    let pos = diag
        .strip_prefix(&format!("E{code}@"))
        .unwrap()
        .strip_suffix('\n')
        .unwrap();
    assert!(pos.parse::<usize>().unwrap() <= src.len());
}

#[test]
fn compile_the_original_lyren_probes() {
    let digit = include_str!("../c0/digit.lr");
    let probe = compile(&format!("{digit}\n{}", include_str!("../c0/probe.lr")));
    for n in 0..=u8::MAX {
        assert_eq!(success(&probe, &[n]), [u8::from(n.is_ascii_digit())]);
    }
    assert_eq!(success(&probe, b""), [0]);
    let decimal = compile(&format!("{digit}\n{}", include_str!("../c0/decimal.lr")));
    assert_eq!(
        success(&decimal, b"4294967295"),
        b"LB0\x01\x01\xff\xff\xff\xff\0\0\0\0\0"
    );
    assert!(success(&decimal, b"4294967296").is_empty());
    let pack = compile(&format!("{digit}\n{}", include_str!("../c0/pack.lr")));
    assert_eq!(
        success(&pack, include_bytes!("../c0/pack.words")),
        include_bytes!("../c0/pack.b0")
    );
}

#[test]
fn layout_keeps_top_level_spacing_and_vertical_constructors() {
    let formatter = compile(include_str!("../../../lyren/tooling/layout.lr"));
    let apply = |src: &[u8]| success(&formatter, src);
    let short = "// author's match with | stays\nlet main : u32 -> u32 =\n  | _ -> match true with | true -> size (bytes \"with | \\\"x\") | false -> match false with | true -> 1 | false -> 2\n";
    let vertical = "// author's match with | stays\nlet main : u32 -> u32 =\n  | _ -> match true with\n    | true -> size (bytes \"with | \\\"x\")\n    | false -> match false with\n      | true -> 1\n      | false -> 2\n";
    assert_eq!(apply(short.as_bytes()), vertical.as_bytes());
    assert_eq!(apply(vertical.as_bytes()), vertical.as_bytes());
    assert_eq!(compile(short), compile(vertical));
    assert_eq!(
        apply(short.replace('\n', "\r\n").as_bytes()),
        vertical.replace('\n', "\r\n").as_bytes()
    );
    let src = "// choice\nlet choice := (| a | b (u32, u32))\nlet pick : choice -> u32 =\n  | v -> match v with\n    | a -> 1\n    | b (x, _) -> x\n\n\n// main\nlet main : u32 -> u32 = | _ -> (let x = 1; let y = 2; write (pick (b (x, y))))\n";
    let expected = "// choice\nlet choice := (\n  | a\n  | b (u32, u32)\n)\n\nlet pick : choice -> u32 =\n  | v -> match v with\n    | a -> 1\n    | b (x, _) -> x\n\n// main\nlet main : u32 -> u32 = | _ -> (let x = 1; let y = 2; write (pick (b (x, y))))\n";
    assert_eq!(apply(src.as_bytes()), expected.as_bytes());
    assert_eq!(apply(expected.as_bytes()), expected.as_bytes());
    assert_eq!(compile(src), compile(expected));
    assert_eq!(
        apply(src.replace('\n', "\r\n").as_bytes()),
        expected.replace('\n', "\r\n").as_bytes()
    );
    let double = "let double := | (x : u32) -> x + x";
    for main in [
        "let main := | (_ : u32) -> write (double 33)",
        "let main := | (_ : u32) -> (let n := 33; write (double n))",
    ] {
        let input = format!("let t := // sum\n( // cases\n  | a | b)\n{double}\n{main}\n");
        let expected =
            format!("let t := // sum\n( // cases\n  | a\n  | b\n)\n\n{double}\n\n{main}\n")
                .replace(":= |", ":=\n  |");
        assert_eq!(apply(input.as_bytes()), expected.as_bytes());
        assert_eq!(apply(expected.as_bytes()), expected.as_bytes());
    }
    let flat = "let pick := | (ok : bool, x : u32) : u32 -> match ok with | true -> x | false -> 0";
    let vertical = "let pick :=\n  | (ok : bool, x : u32) : u32 -> match ok with\n    | true -> x\n    | false -> 0";
    assert_eq!(apply(flat.as_bytes()), vertical.as_bytes());
    assert_eq!(apply(vertical.as_bytes()), vertical.as_bytes());
    let large = format!("let t := (| a | b)\n{}", " ".repeat(65536));
    assert_eq!(apply(large.as_bytes()), large.as_bytes());
    for malformed in [
        "let t := (| a | b",
        "let a = 1\nlet = 2",
        "let a = 1\nlet x = \"hi",
    ] {
        assert_eq!(apply(malformed.as_bytes()), malformed.as_bytes());
    }
    for example in [
        SOURCE,
        include_bytes!("../../../lyren/compiler/examples/tree.lr"),
        include_bytes!("../../../lyren/tooling/layout.lr"),
    ] {
        assert!(apply(example) == example);
    }
}

mod workspace;

#[test]
fn lint_positions_and_boundaries() {
    let src = include_str!("../../../lyren/tooling/lint.lr");
    let image = compile(src);
    let lint = |text: &str| String::from_utf8(success(&image, text.as_bytes())).unwrap();
    assert_eq!(lint(src), "");
    assert_eq!(
        lint("let f =\n  | _ -> (\n    let x = (((1)));\n    ((((2))))\n  )"),
        "L1@4:8\n"
    );
    assert_eq!(
        lint("// ((((match with |\r\nlet s = bytes \"\\\"(((( |\"\r\nlet x = 1"),
        "L4@3:1\n"
    );
    assert_eq!(lint("let t := (| a | b)"), "L3@1:11\nL3@1:15\n");
    let double = "let double := | (x : u32) -> x + x";
    let main = "let main := | (_ : u32) -> (let n := 33; write (double n))";
    assert_eq!(lint(&format!("{double}\n\n{main}")), "");
    assert_eq!(lint(&format!("{double}\n{main}")), "L4@2:1\n");
    assert_eq!(
        lint("let f = match x with | a -> 1 | b -> 0"),
        "L3@1:22\nL3@1:31\n"
    );
    assert_eq!(lint("match a with\n  | a -> match b with\n    | b -> match c with\n      | c -> match d with\n  | x -> match e with\n    | y -> match f with\n"),"L2@4:14\n");
    assert_eq!(lint("let a = 1\n\n// comment\nlet b = 2"), "");
    assert_eq!(lint(&" ".repeat(65536)), "L5@1:1\n");
}

#[test]
fn maintained_sources_pass_lyren_lint() {
    use std::path::Path;
    fn visit(dir: &Path, image: &[u8], recurse: bool) {
        for item in std::fs::read_dir(dir).unwrap() {
            let item = item.unwrap();
            let path = item.path();
            let kind = item.file_type().unwrap();
            if recurse && kind.is_dir() {
                visit(&path, image, true);
            } else if kind.is_file() && path.extension().is_some_and(|x| x == "lr") {
                let output = success(image, &std::fs::read(&path).unwrap());
                assert!(
                    output.is_empty(),
                    "{}\n{}",
                    path.display(),
                    String::from_utf8_lossy(&output)
                );
            }
        }
    }
    let here = std::env::current_dir().unwrap();
    let root = here
        .ancestors()
        .find(|p| p.join("lyren/tooling/lint.lr").is_file())
        .unwrap();
    let image = compile(include_str!("../../../lyren/tooling/lint.lr"));
    visit(root, &image, false);
    for dir in ["lyren", "plectra", ".x"] {
        visit(&root.join(dir), &image, true);
    }
    visit(&root.join("spec"), &image, false);
    visit(&root.join("tests"), &image, false);
}

#[test]
fn library_shakes_from_exported_functions_only() {
    let driver = compile(concat!(
        include_str!("../../../lyren/bootstrap/c0/core/compiler.lr"),
        "\n",
        include_str!("../../../lyren/compiler/library_entry.lr")
    ));
    let source = "
let main : u32 -> u32 = | _ -> write 99

let shared : u32 -> u32 = | x -> x + 1

let left : u32 -> u32 = | x -> write (shared x)

let right : u32 -> u32 = | x -> write (shared (shared x))";
    let library = |names: &str| success(&driver, format!("{names}\n{source}").as_bytes());
    let blank = library("");
    let one = library("right\n");
    let both = library("right\nleft\n");
    assert!(blank.len() < one.len() && one.len() < both.len());
    assert_eq!(blank[0], b'\n');
    assert!(success(&blank[1..], b"").is_empty());
    let end = both.windows(2).position(|x| x == b"\n\n").unwrap();
    let pcs: Vec<usize> = std::str::from_utf8(&both[..end])
        .unwrap()
        .lines()
        .map(|x| x.parse().unwrap())
        .collect();
    assert_eq!(pcs.len(), 2);
    let image = &both[end + 2..];
    assert!(success(image, b"").is_empty());
    for (pc, expected) in pcs.into_iter().zip([2, 1]) {
        let mut ops = image::decode(image).unwrap();
        let image::Op::Jump(entry) = ops[0] else {
            panic!()
        };
        let stub = entry + 4;
        assert_eq!(ops[stub], image::Op::Drop);
        ops[stub] = image::Op::Call(pc);
        ops[stub + 1] = image::Op::Drop;
        let mut out = Vec::new();
        assert_eq!(
            execute(&ops, FUEL, &mut vec![0; 1 << 20], &b""[..], &mut out),
            Ok(vec![])
        );
        assert_eq!(out, [expected]);
    }
    for name in ["absent", "123", "left right", "let"] {
        let (status, diag) = run(&driver, format!("{name}\n\n{source}").as_bytes());
        assert_eq!(status, Err(Trap::Byte));
        assert!(diag.starts_with(b"E26@"));
    }
}

mod suite;

mod fold;
