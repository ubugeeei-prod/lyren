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
fn core_rebuilds_twice() {
    let second = success(COMPILER, SOURCE);
    assert!(second == COMPILER);
    assert!(success(&second, SOURCE) == COMPILER);
}

#[test]
fn typed_clauses_match_legacy_function_images() {
    let legacy = compile(
        "let double : u32 -> u32 = | x -> x + x

let main : u32 -> u32 = | _ -> write (double 33)",
    );
    assert_eq!(success(&legacy, b""), b"B");
    let typed = compile(
        "let double := | (x : u32) -> x + x

let main := | (_ : u32) -> write (double 33)",
    );
    assert_eq!(typed, legacy);
}

#[test]
fn typed_clauses_infer_results_from_prior_calls() {
    let program = compile(
        r#"let is_zero := | (x : u32) -> x == 0

let empty_input := | (buf : bytes) -> is_zero (size buf)

let label := | (empty : bool) -> match empty with
  | true -> bytes "Y"
  | false -> bytes "N"

let describe := | (buf : bytes) -> label (empty_input buf)

let main := | (_ : u32) -> (
  let a = write (get (describe (bytes ""), 0));
  write (get (describe (bytes "x"), 0))
)"#,
    );
    assert_eq!(success(&program, b""), b"YN");
}

#[test]
fn typed_clauses_pass_named_products_to_legacy_functions() {
    let program = compile(
        "let choice := (
  | none
  | some u32
)

let pick : (choice, u32) -> u32 = | (item, fallback) -> match item with
  | none -> fallback
  | some x -> x

let select := | (pair : (choice, u32)) -> pick pair

let main : u32 -> u32 = | _ -> (
  let a = write (select (some 65, 0));
  write (select (none, 66))
)",
    );
    assert_eq!(success(&program, b""), b"AB");
}

#[test]
fn typed_clauses_local_definition_matches_legacy_binding() {
    let legacy = "let main : u32 -> u32 = | _ -> (let n = 33; write (n + n))";
    let program = compile(legacy);
    assert_eq!(success(&program, b""), b"B");
    let local = "let main : u32 -> u32 = | _ -> (let n := 33; write (n + n))";
    assert_eq!(compile(local), program);
}

#[test]
fn typed_clauses_reject_wrong_argument_type() {
    rejected(
        b"let double := | (x : u32) -> x + x

let main := | (_ : u32) -> write (double true)",
        11,
    );
}

#[test]
fn typed_clauses_reject_redeclared_functions() {
    rejected(
        b"let double := | (x : u32) -> x + x

let double := | (x : u32) -> x

let main := | (_ : u32) -> double 1",
        15,
    );
}

#[test]
fn typed_clauses_reject_redeclared_locals() {
    rejected(
        b"let main : u32 -> u32 = | _ -> (let n := 33; let n := 0; n)",
        17,
    );
}

#[test]
fn typed_clauses_require_annotated_inputs_and_an_arrow() {
    for clause in ["x -> x", "(x) -> x", "(x u32) -> x", "(x : u32) x"] {
        let src = format!("let id := | {clause}\n\nlet main : u32 -> u32 = | _ -> id 1");
        rejected(src.as_bytes(), 10);
    }
    rejected(b"let main := | _ -> 0", 10);
}

#[test]
fn arrow_match_binds_exactly_two_arms() {
    let prefix = "let main : u32 -> u32 = | _ -> ";
    let bare = "match read 0 == 65 with | true -> match read 0 == 66 with | false -> write 1 | true -> write 2 | false -> write 3";
    let grouped = "(match read 0 == 65 with | true -> (match read 0 == 66 with | false -> write 1 | true -> write 2) | false -> write 3)";
    let program = compile(&format!("{prefix}{bare}"));
    assert_eq!(program, compile(&format!("{prefix}{grouped}")));
    for (input, expected) in [("AA", 1), ("AB", 2), ("C", 3)] {
        assert_eq!(success(&program, input.as_bytes()), [expected]);
    }
    rejected(
        format!("{prefix}match true with | true -> 1").as_bytes(),
        10,
    );
    rejected(
        format!("{prefix}match true with | true -> 1 | true -> 2").as_bytes(),
        10,
    );
    rejected(
        format!("{prefix}match true with | true -> 1 | false -> false").as_bytes(),
        11,
    );
}

#[test]
fn calls_bindings_and_live_regions() {
    let program = compile(
        "
        let main : u32 -> u32 = | _ -> (
          let a = alloc 2;
          let b = alloc 1;
          let n = put (a, (1, sum 10));
          let m = put (b, (0, 1));
          let result = match (size a) == 2 with
            | true -> (get (a, 1)) + (get (b, 0))
            | false -> 0;
          write result
        )

        let sum : u32 -> u32 = | n -> match n == 0 with
          | true -> 0
          | false -> n + (sum (n - 1))
    ",
    );
    assert_eq!(success(&program, b""), [56]);
}

#[test]
fn source_rejections_are_distinct_from_generated_traps() {
    for (src, reason) in [
        ("4294967296", 4),
        ("unknown", 19),
        ("false", 11),
        ("(let x = 0; let x = 1; x)", 17),
        ("1\x01", 2),
    ] {
        rejected(
            format!("let main : u32 -> u32 = | _ -> {src}").as_bytes(),
            reason,
        );
    }
    for (src, trap) in [
        ("1 / 0", Trap::DivideByZero),
        ("get (alloc 0, 0)", Trap::Address),
        ("put (alloc 1, (0, 256))", Trap::Byte),
        ("get (alloc 4294967295, 0)", Trap::Address),
    ] {
        let program = compile(&format!("let main : u32 -> u32 = | _ -> {src}"));
        assert_eq!(run(&program, b""), (Err(trap), vec![]));
    }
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
fn named_sums_and_nested_arms() {
    let examples = compile(include_str!("../../../spec/s0/examples.lr"));
    assert_eq!(success(&examples, b""), b"A");
    let program = compile(
        "
        let optional := (
          | empty
          | value u32
          | flag bool
        )

        let pick : u32 -> optional =
          | n -> match n == 0 with | true -> empty | false -> value n

        let unwrap : optional -> u32 =
          | item -> match item with
            | value n -> match pick (n - 1) with
              | empty -> 1
              | flag _ -> 0
              | value x -> x
            | flag enabled -> match enabled with | true -> 66 | false -> 0
            | empty -> 67

        let main : u32 -> u32 =
          | _ -> (
            let selected = pick 66;
            let a = write (unwrap selected);
            let b = write (unwrap (flag true));
            write (unwrap empty)
          )
    ",
    );
    assert_eq!(success(&program, b""), b"ABC");
}

#[test]
fn named_sum_errors() {
    let prefix = "
        let opt := (
          | none
          | some u32
        )

        let alt := (
          | missing
          | other u32
        )

        let main : u32 -> u32 =
          | _ -> ";
    for (expr, reason) in [
        ("match none with | none -> 0", 10),
        ("match none with | none -> 0 | none -> 1", 25),
        ("match none with | none -> 0 | other x -> x", 11),
        ("match some true with | none -> 0 | some x -> x", 11),
        ("match none with | none -> 0 | some x -> false", 11),
        ("match none with | none -> 0 | some x -> x | none -> 1", 10),
    ] {
        rejected(format!("{prefix}{expr}").as_bytes(), reason);
    }
}

mod differential;

#[test]
fn products_preserve_shape_order_and_aliases() {
    let program = compile(
        "
        let choice := (
          | number u32
          | empty
        )

        let retain : ((bytes, bool), (choice, u32)) -> ((bytes, bool), (choice, u32)) =
          | pair -> (let copy = pair; copy)

        let output : ((bytes, bool), (choice, u32)) -> u32 =
          | ((buf, show), (item, _)) -> match show with
            | true -> match item with
              | empty -> 0
              | number n -> (get (buf, 0)) + n
            | false -> 0

        let main : u32 -> u32 =
          | _ -> (
            let a = alloc 1;
            let held = retain ((a, true), (number 1, 2));
            let changed = put (a, (0, 64));
            write (output held)
          )
    ",
    );
    assert_eq!(success(&program, b""), b"A");
}

#[test]
fn layouts_do_not_establish_type_equality() {
    for src in [
        "let f : ((u32, u32), u32) -> u32 = | _ -> 1

        let main : u32 -> u32 = | _ -> f (1, (2, 3))",
        "let f : (u32, u32) -> u32 = | _ -> 1

        let main : u32 -> u32 = | _ -> f (alloc 1)",
        "let f : bytes -> u32 = | (a, b) -> a

        let main : u32 -> u32 = | _ -> 1",
        "let main : u32 -> u32 = | _ -> match true with | true -> (1, false) | false -> (true, 2)",
    ] {
        rejected(src.as_bytes(), 11);
    }
}

#[test]
fn recursive_payloads_preserve_siblings_and_aliases() {
    let tree = compile(include_str!("../../../lyren/compiler/examples/tree.lr"));
    assert_eq!(success(&tree, b""), b"A");
    let mutually_recursive = compile(
        "
        let outer := (
          | root inner
          | stop
        )

        let inner := (
          | wrap (bytes, outer)
        )

        let inspect : outer -> u32 =
          | item -> match item with
            | stop -> 0
            | root child -> match child with
              | wrap (buffer, next) -> (get (buffer, 0)) + (inspect next)

        let main : u32 -> u32 = | _ -> (
          let bytes_ref = alloc 1;
          let child = root (wrap (bytes_ref, stop));
          let parent = root (wrap (bytes_ref, child));
          let changed = put (bytes_ref, (0, 33));
          write (inspect parent)
        )
    ",
    );
    assert_eq!(success(&mutually_recursive, b""), b"B");
}

#[test]
fn payload_arena_exact_boundary() {
    for (size, expected) in [(983032, Ok(vec![])), (983033, Err(Trap::Address))] {
        let program = compile(&format!(
            "
            let holder := (
              | hold bytes
            )

            let main : u32 -> u32 =
              | _ -> match hold (alloc {size}) with
                | hold region -> size region
        "
        ));
        assert_eq!(run(&program, b""), (expected, vec![]));
    }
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

mod native;

#[test]
fn calls_evaluate_once_left_to_right_and_leave_other_arms_idle() {
    let source = "
        let pair : (u32, u32) -> (u32, u32) =
          | (a, b) -> (b, a)

        let total : (u32, u32) -> u32 =
          | (a, b) -> a - b

        let main : u32 -> u32 =
          | _ -> (
            let ordered = pair (write 65, write 66);
            let diff = total ordered;
            match diff == 1 with
              | true -> write 67
              | false -> write (1 / 0)
          )
    ";
    assert_eq!(success(&compile(source), b""), b"ABC");
}

#[test]
fn tail_arguments_are_simultaneous_and_frame_depth_is_bounded() {
    let tail = compile(
        "
        let rotate : (u32, (u32, u32)) -> u32 =
          | (n, (a, b)) -> match n == 0 with
            | true -> a
            | false -> rotate (n - 1, (b, a))

        let main : u32 -> u32 =
          | _ -> write (rotate (1001, (65, 66)))
    ",
    );
    assert_eq!(success(&tail, b""), b"B");
    for (depth, expected) in [(253, Ok(vec![])), (254, Err(Trap::Byte))] {
        let program = compile(&format!(
            "
            let count : u32 -> u32 =
              | n -> match n == 0 with
                | true -> 0
                | false -> 1 + (count (n - 1))

            let main : u32 -> u32 =
              | _ -> count {depth}
        "
        ));
        assert_eq!(run(&program, b""), (expected, vec![]));
    }
}

#[test]
fn shared_bytes_survive_scope_and_only_accesses_are_checked() {
    let program = compile(
        "
        let make : u32 -> bytes =
          | n -> (let b = alloc 1; let changed = put (b, (0, n)); b)

        let main : u32 -> u32 =
          | _ -> (
            let empty = alloc 0;
            let a = make 65;
            let alias = a;
            let changed = put (alias, (0, 66));
            write ((get (a, 0)) + (size empty))
          )
    ",
    );
    assert_eq!(success(&program, b""), b"B");
}

#[test]
fn fragments_check_without_executing_an_entry_point() {
    let checker = compile(concat!(
        include_str!("../../../lyren/bootstrap/c0/core/compiler.lr"),
        "\n",
        include_str!("../../../lyren/compiler/check_entry.lr"),
    ));
    for valid in [
        include_str!("../c0/digit.lr"),
        "let uncalled : u32 -> u32 = | _ -> 1 / 0",
        "let main : u32 -> u32 = | _ -> write 65",
        "let only := (\n  | tag\n)",
    ] {
        assert!(success(&checker, valid.as_bytes()).is_empty());
    }
    rejected(include_bytes!("../c0/digit.lr"), 22);
    for (bad, reason) in [
        ("", 10),
        ("let f : u32 -> u32 = | _ -> false", 11),
        ("let f : u32 -> u32 = | _ -> unknown", 19),
        ("let opt := (\n  | none\n) extra", 10),
        ("let f : u32 -> u32 = | _ -> (1", 10),
    ] {
        let (result, text) = run(&checker, bad.as_bytes());
        assert_eq!(result, Err(Trap::Byte));
        assert!(
            text.starts_with(format!("E{reason}@").as_bytes()),
            "{bad}: {text:?}"
        );
    }
}

#[test]
fn diagnostics_use_source_byte_offsets_even_at_eof() {
    for (src, expected) in [
        ("let main : u32 -> u32 = | _ -> ", "E21@31\n"),
        ("//\r\nlet main : u32 -> u32 = | _ -> 4294967296", "E4@44\n"),
        ("let main : u32 -> u32 = | _ -> 0)", "E10@33\n"),
    ] {
        let (result, text) = run(COMPILER, src.as_bytes());
        assert_eq!(result, Err(Trap::Byte));
        assert_eq!(text, expected.as_bytes(), "{src}");
    }
}

#[test]
fn finite_reference() {
    let source = include_str!("../../reference.lr");
    let reference = compile(source);
    assert_eq!(success(&reference, b""), b"62\n65536\n10000\n36\n");
    // The exhaustive addition check must detect a change outside the leaf set.
    let mutant = source.replace("(x + y) % 256", "(x + y) % 255");
    assert_ne!(mutant, source);
    let broken = compile(&mutant);
    assert_eq!(run(&broken, b""), (Err(Trap::Byte), b"62\n".to_vec()));
}

#[test]
fn byte_literals() {
    let program = r#"
let fresh : u32 -> bytes =
  | _ -> bytes "A//\"\n\r\t\\\x00\xFf"

let main : u32 -> u32 =
  | _ -> (
    let a = fresh 0;
    let b = fresh 0;
    let changed = put (a, (0, 33));
    let empty = write (size (bytes ""));
    let count = write (size b);
    let first = write (get (b, 0));
    let quote = write (get (b, 3));
    let lf = write (get (b, 4));
    let cr = write (get (b, 5));
    let tab = write (get (b, 6));
    let slash = write (get (b, 7));
    let zero = write (get (b, 8));
    write (get (b, 9))
  )
"#;
    assert_eq!(success(&compile(program), b""), b"\0\x0aA\"\n\r\t\\\0\xff");
    for bad in [r#""\q""#, r#""\x0z""#, "\"ab\n\"", "\"", "\"\\", "\"\\x"] {
        rejected(
            format!("let main : u32 -> u32 = | _ -> size (bytes {bad})").as_bytes(),
            7,
        );
    }
}

const MODEL: &str = include_str!("../../../lyren/tooling/model.lr");

#[test]
fn model_reader() {
    let image = compile(&format!(
        "{MODEL}{}",
        r#"

let rows : bytes -> u32 =
  | b -> match (read_line (b, 1)) == 0 with
    | true -> 0
    | false -> (let ok = write 46; rows b)

let main : u32 -> u32 =
  | _ -> rows (alloc 196608)
"#
    ));
    assert_eq!(
        success(&image, include_bytes!("../../compat.jsonl")),
        [46; 40]
    );
    assert_eq!(
        success(&image, include_bytes!("../../edits.jsonl")),
        [46; 37]
    );
    assert_eq!(
        success(&image, b"{}\r\n\t{\"a\":[true, false,4294967295]}"),
        b".."
    );
    for invalid in [
        "\n",
        "[]",
        "{}{}",
        "{",
        "{\"x\":1,\"x\":0}",
        "{\"a\":null}",
        "{\"a\":01}",
        "{\"a\":4294967296}",
        "{\"a\": [1,]}",
        "{\"a\":\"\\n\"}",
        "{\"a\":false,}",
        "{\"a\":tru}",
        "{\"a\":1.2}",
        "{\"x\":-1}",
        "{\"a\":0}\0",
    ] {
        assert_eq!(
            run(&image, invalid.as_bytes()).0,
            Err(Trap::Byte),
            "{invalid}"
        );
    }
}

#[test]
fn compatibility_policy() {
    let image = compile(&format!(
        "{MODEL}\n{}",
        include_str!("../../compat.lr")
    ));
    let baseline = include_str!("../../contract.jsonl");
    let cases = include_str!("../../compat.jsonl");
    let input = format!("{baseline}{cases}");
    assert_eq!(
        success(&image, input.as_bytes()),
        b"0000333333333330333330033332255111144403"
    );
    let broken = input.replacen("\"compatible\"", "\"major\"", 1);
    assert_eq!(run(&image, broken.as_bytes()).0, Err(Trap::Byte));
    let extra = r#"{"old":{},"change":{"guarantees":["total","send"]},"expected":"compatible"}
{"old":{"stable":true},"change":{"abi":"other","proof":"law2"},"expected":"abi_break"}
{"old":{"stable":true},"change":{"abi":"other","sound":false},"expected":"block"}
{"old":{},"change":{"abi":"other","unicode":"u2"},"expected":"review"}
{"old":{"pin":true},"change":{"pin":false},"expected":"compatible"}"#;
    assert_eq!(
        success(&image, format!("{baseline}{extra}").as_bytes()),
        b"04520"
    );
}

mod workspace;

#[test]
fn build_policy() {
    let image = compile(&format!(
        "{MODEL}\n{}",
        include_str!("../../build_model.lr")
    ));
    let defaults = include_str!("../../build-defaults.jsonl");
    let rows = include_str!("../../edits.jsonl");
    let expected = include_bytes!("../../build-trace.txt");
    let actual = success(&image, format!("{defaults}{rows}").as_bytes());
    assert_eq!(
        std::str::from_utf8(&actual).unwrap(),
        std::str::from_utf8(expected).unwrap()
    );
    assert_eq!(rows.lines().count(), 37);
    let first = rows.lines().next().unwrap();
    for changed in [
        first.replace("\"parse\"", "\"link\""),
        first.replace("\"publish\": true", "\"publish\": false"),
    ] {
        assert_ne!(changed, first);
        assert_eq!(
            run(&image, format!("{defaults}{changed}\n").as_bytes()).0,
            Err(Trap::Byte)
        );
    }
}

#[test]
fn flat_product_syntax_preserves_layout_and_order() {
    let flat = "
let sum : (u32, u32, u32, u32) -> u32 =
  | (a, b, c, d) -> (a + b) + (c + d)

let main : u32 -> u32 =
  | _ -> write (sum (write 1, write 2, write 3, write 4))
";
    let nested = flat
        .replace("u32, u32, u32, u32", "u32, (u32, (u32, u32))")
        .replace("a, b, c, d", "a, (b, (c, d))")
        .replace("write 2, write 3, write 4", "(write 2, (write 3, write 4))");
    let image = compile(flat);
    assert!(image == compile(&nested));
    assert_eq!(success(&image, b""), [1, 2, 3, 4, 10]);
    let mixed = "
let last : (u32, u32) -> u32 =
  | (_, x) -> x

let pick : (u32, (u32, u32), u32, u32) -> u32 =
  | (a, (_, b), rest) -> (a + b) + (last rest)

let main : u32 -> u32 =
  | _ -> write (pick (1, (2, 3), 4, 5))
";
    assert_eq!(success(&compile(mixed), b""), [9]);
    rejected(flat.replace("a, b, c, d", "a, b, c, d, e").as_bytes(), 11);
    let wide = vec!["u32"; 63].join(", ");
    rejected(
        format!("let main : ({wide}) -> u32 = | _ -> 1").as_bytes(),
        16,
    );
}

#[test]
fn scalar_cases_preserve_order_and_short_circuit() {
    let source = "
let classify : u32 -> u32 =
  | n -> match n with
    | 0 -> 10
    | 4294967295 -> 20
    | _ when n < 10 -> 30
    | _ when n < 20 -> 40
    | _ -> 50

let main : u32 -> u32 =
  | _ -> (
    let a = write (classify 0);
    let b = write (classify 4294967295);
    let c = write (classify 4);
    let d = write (classify 11);
    let e = write (classify 20);
    match true with
      | _ when (write 60) == 60 -> write 70
      | _ when (write 80) == 80 -> write 90
      | _ -> write 256
  )
";
    assert_eq!(success(&compile(source), b""), [10, 20, 30, 40, 50, 60, 70]);
    for (arms, code) in [
        ("| 1 -> 0 | 1 -> 2 | _ -> 3", 25),
        ("| 1 -> 0", 10),
        ("| _ when 0 -> 1 | _ -> 2", 11),
        ("| 1 -> false | _ -> 2", 11),
    ] {
        rejected(
            format!("let main : u32 -> u32 = | x -> match x with {arms}").as_bytes(),
            code,
        );
    }
}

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
fn executable_shakes_dead_recursion_but_checks_it() {
    let head = "let main : u32 -> u32 = | _ -> write (loop 3)";
    let tail = "
let loop : u32 -> u32 =
  | x -> match x with
    | 0 -> write 42
    | _ -> again (x - 1)

let again : u32 -> u32 =
  | x -> loop x";
    let dead = "
let unused : u32 -> u32 =
  | x -> hidden x

let hidden : u32 -> u32 =
  | x -> unused x";
    let compact = compile(&format!("{head}\n{tail}"));
    assert!(compact == compile(&format!("{dead}\n{head}\n{tail}")));
    assert!(compact == compile(&format!("{head}\n{dead}\n{tail}")));
    assert_eq!(success(&compact, b""), [42, 42]);
    let live = compile(&format!(
        "{head}\n{dead}\n{}",
        tail.replace("write 42", "unused 42")
    ));
    assert!(live.len() > compact.len());
    rejected(
        format!("{head}\n{tail}\nlet dead : u32 -> u32 = | _ -> true").as_bytes(),
        11,
    );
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
mod types;

#[path = "../../compiler/wasm_tests.rs"]
mod wasm;

#[test]
fn local_patterns_and_annotations() {
    let src = r#"let sample : u32 -> (u32, bytes, bool) =
  | n -> (write n, bytes "B", true)

let main : u32 -> u32 =
  | _ -> (
    let (_, text, flag) : (u32, bytes, bool) = sample 65;
    let (x, (y, _)) = (get (text, 0), (67, 0));
    let z : u32 = match flag with
      | true -> write x
      | false -> write 88;
    write y
  )"#;
    assert_eq!(success(&compile(src), b""), b"ABC");
    for (binding, code) in [
        ("let (a, b) = (a, 2)", 19),
        ("let (a, a) = (1, 2)", 17),
        ("let (a, b) = 42", 11),
        ("let (a, b) : (u32, bool) = (1, 2)", 11),
        ("let x : bytes = (1, 2)", 11),
        ("let x : undeclared = 1", 13),
        ("let _ : bool = 0", 11),
        ("let x y = 42", 10),
    ] {
        let unit = format!("let main : u32 -> u32 = | _ -> ({binding}; 0)");
        rejected(unit.as_bytes(), code);
    }
}

#[test]
fn guarded_literals_fall_through_without_repeating_effects() {
    let src = r#"let main : u32 -> u32 =
  | _ -> match read 0 with
    | 7 when (write 65) == 0 -> write 88
    | 7 when (read 0) == 2 -> write 66
    | 7 -> write 67
    | 9 when true -> write 68
    | _ -> write (read 0)"#;
    let image = compile(src);
    for (input, expected) in [
        ([7, 2], "AB"),
        ([7, 3], "AC"),
        ([9, 0], "D"),
        ([1, 69], "E"),
    ] {
        assert_eq!(success(&image, &input), expected.as_bytes());
    }
    for (arms, code) in [
        ("| 0 -> 0 | 0 when true -> 2 | _ -> 3", 25),
        ("| 1 when 4 -> 2 | _ -> 3", 11),
        ("| 2 when absent -> 0 | _ -> 3", 19),
        ("| 1 when true -> 0", 10),
        ("| 0 when true -> false | _ -> 0", 11),
    ] {
        rejected(
            format!("let main : u32 -> u32 = | x -> match x with {arms}").as_bytes(),
            code,
        );
    }
}

mod plectra;
mod fold;

#[test]
fn fresh_types_erase_but_preserve_identity() {
    let typed = r#"let user_id := new u32

let post_id := new u32

let uid := user_id

let raw :=
  | (user_id n : uid) -> n

let main :=
  | (_ : u32) -> write (raw (uid 65))"#;
    let plain = "let raw := | (n : u32) -> n\n\nlet main := | (_ : u32) -> write (raw 65)";
    let image = compile(typed);
    assert_eq!(image, compile(plain));
    assert_eq!(success(&image, b""), b"A");
    for bad in [
        typed.replace("uid 65", "post_id 65"),
        typed.replace("uid 65", "65"),
        typed.replace("uid 65", "uid true"),
        typed.replace("user_id n", "post_id n"),
        typed.replace("raw (uid 65)", "uid 65"),
    ] {
        rejected(bad.as_bytes(), 11);
    }
}

#[test]
fn new_is_contextual_and_keeps_product_width() {
    let program = compile(r#"let payload := new (bytes, u32)

let show :=
  | (payload (s, new) : payload) -> write (get (s, new))

let main :=
  | (_ : u32) -> show (payload (bytes "AB", 1))"#);
    assert_eq!(success(&program, b""), b"B");
}

#[test]
fn inferred_constants_and_recursion_boundary() {
    let source = "let n := 65\nlet flag := true\nlet main := | (_ : u32) -> match flag with | true -> write n | false -> 0";
    assert_eq!(success(&compile(source), b""), b"A");
    rejected(b"let main := | (x : u32) -> main x", 28);
    rejected(b"let main := | (x : u32) -> f x\nlet f := | (x : u32) -> x", 28);
}

#[test]
fn source_limit_keeps_the_last_terminator_out_of_registers() {
    let mut src = "let main := | (_ : u32) -> write 65".to_owned();
    src.push_str(&" ".repeat(65_535 - src.len()));
    assert_eq!(success(&compile(&src), b""), b"A");
    src.push(' ');
    rejected(src.as_bytes(), 1);
}

#[test]
fn clause_result_covers_every_arm_and_preserves_tail_calls() {
    let source = r#"let main :=
  | (_ : u32) -> countdown (10000, 65)

let countdown :=
  | (n : u32, answer : u32) : u32 -> match n == 0 with
    | true -> write answer
    | false -> countdown (n - 1, answer)"#;
    let program = compile(source);
    let old = source.replace("countdown :=\n  | (n : u32, answer : u32) : u32", "countdown : (u32, u32) -> u32 =\n  | (n, answer)");
    assert_eq!(program, compile(&old));
    assert_eq!(success(&program, b""), b"A");
    rejected(source.replace("-> write answer", "-> true").as_bytes(), 11);
    rejected(source.replace("-> countdown (n - 1, answer)", "-> false").as_bytes(), 11);
}

#[test]
fn clause_result_contracts_are_checked_without_casts() {
    let valid = "let value := | (flag : bool) : u32 -> match flag with | true -> 65 | false -> 66\nlet main := | (_ : u32) -> write (value true)";
    assert_eq!(compile(valid), compile(&valid.replace(" : u32 -> match", " -> match")));
    let fragment = "let main := | (_ : u32) -> 0";
    for (clause, code) in [
        ("(x : u32) : bool -> x", 11),
        ("(x : u32) : missing -> x", 13),
        ("(x : u32) : u32 x", 10),
        ("(x : u32) : (u32, bool) -> (x, x)", 11),
    ] {
        rejected(format!("let f := | {clause}\n{fragment}").as_bytes(), code);
    }
}

mod curry;
