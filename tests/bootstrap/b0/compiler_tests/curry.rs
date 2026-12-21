use super::*;

#[test]
fn shared_and_adjacent_inputs_lower_to_the_same_call() {
    let source = "let add := | (x y : u32) : u32 -> x + y
let main := | (_ : u32) -> write (add 1 2)";
    let image = compile(source);
    assert_eq!(success(&image, b""), [3]);
    assert_eq!(image, compile(&source.replace("x y", "x : u32) (y")));
    let product = source.replace("x y", "x : u32, y");
    rejected(product.as_bytes(), 11);
    assert_eq!(image, compile(&product.replace("1 2", "(1, 2)")));
    rejected(source.replace("1 2", "(1, 2)").as_bytes(), 11);
}

#[test]
fn local_prefix_is_evaluated_once_and_reused_in_order() {
    let source = "let add := | (x y : u32) -> x + y
let main := | (_ : u32) -> (
  let inc := add (read 0);
  let first := write (inc 2);
  let second := write (inc 3);
  write (add (read 0) (read 0))
)";
    assert_eq!(success(&compile(source), &[1, 2, 3]), [3, 4, 5]);
    let subtract = source.replace("x + y", "x - y");
    assert_eq!(success(&compile(&subtract), &[70, 68, 3]), b"DCA");
}

#[test]
fn disjoint_scopes_can_reuse_a_partial_name() {
    let source = "let add := | (x y : u32) : u32 -> x + y
let sub := | (x y : u32) : u32 -> x - y
let main := | (_ : u32) -> (
  let first := (let inc := add 1; inc 2);
  let second := (let inc := sub 9; inc 4);
  write (first + second)
)";
    assert_eq!(success(&compile(source), b""), [8]);
}

#[test]
fn staged_prefixes_keep_wrapper_width_and_product_boundaries() {
    let source = r#"let payload := new (bytes, u32)
let alias := payload
let pick := | (payload (buf, pos) : alias) (x y : u32) (flag : bool, fallback : u32) ->
  match flag with
    | true -> (get (buf, pos)) + (x + y)
    | false -> fallback
let main := | (_ : u32) -> (
  let start := pick (alias (bytes "XA", 1));
  let next := start 1;
  let finish := next 2;
  let a := write (finish (true, 0));
  write (start 0 0 (false, 65))
)"#;
    assert_eq!(success(&compile(source), b""), b"DA");
    rejected(source.replace("next 2", "next false").as_bytes(), 11);
    rejected(source.replace("alias (bytes", "(bytes").as_bytes(), 11);
}

#[test]
fn forward_and_tail_calls_require_the_declared_result() {
    let source = "let main := | (_ : u32) -> (let run := count 10000; write (run 65))
let count := | (n answer : u32) : u32 -> match n == 0 with
  | true -> answer
  | false -> count (n - 1) answer";
    assert_eq!(success(&compile(source), b""), b"A");
    rejected(
        source.replace(" : u32 -> match", " -> match").as_bytes(),
        28,
    );
    rejected(source.replace("-> answer", "-> false").as_bytes(), 11);
}

#[test]
fn partials_are_local_and_cannot_shadow_names_or_escape() {
    for (body, code) in [
        ("let inc := add 1; inc 2", 17),
        ("let add := add 1; add 2", 17),
        ("let f := add 1; let f := add 2; f 3", 17),
        ("let f := add 1; f true", 11),
        ("let f := add 1; f", 21),
        ("let f := add 1; f 2 3", 10),
        ("add 1", 21),
        ("write (add 1)", 21),
        ("let pair := (add 1, 2); 0", 21),
    ] {
        let source =
            format!("let add := | (x y : u32) -> x + y\nlet main := | (inc : u32) -> ({body})");
        rejected(source.as_bytes(), code);
    }
    rejected(b"let main := | (x y : u32) -> x", 11);
    rejected(b"let main := | (x x : u32) -> x", 17);
    rejected(b"let main := | (x y : u32, z : u32) -> x", 10);
    let names = "_ ".repeat(63);
    rejected(format!("let main := | ({names}: u32) -> 0").as_bytes(), 16);
}

#[test]
fn facts_distinguish_products_and_remaining_inputs() {
    let types = compile(concat!(
        include_str!("../../../../lyren/bootstrap/c0/core/compiler.lr"),
        "\n",
        include_str!("../../../../lyren/compiler/types.lr")
    ));
    let source = b"let pick := | (x y : u32) (ok : bool, z : u32) -> x
let use := | (_ : u32) -> (let f := pick 1; f 2 (true, 3))";
    let rows = String::from_utf8(success(&types, source)).unwrap();
    for (name, ty) in [
        ("pick", "u32 -> u32 -> (bool, u32) -> u32"),
        ("f", "u32 -> (bool, u32) -> u32"),
    ] {
        assert_eq!(rows.matches(&format!("\t{name}\t{ty}\n")).count(), 2);
    }
}
