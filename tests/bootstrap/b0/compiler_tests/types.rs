use super::*;
use std::sync::OnceLock;

fn types() -> &'static [u8] {
    static IMAGE: OnceLock<Vec<u8>> = OnceLock::new();
    IMAGE.get_or_init(|| {
        compile(concat!(
            include_str!("../../../../lyren/bootstrap/c0/core/compiler.lr"),
            "\n",
            include_str!("../../../../lyren/compiler/types.lr")
        ))
    })
}

// These fixtures use distinct spellings so every match is an occurrence.
fn assert_facts(source: &str, symbols: &[(&str, &str)]) {
    let mut rows = Vec::new();
    for &(name, ty) in symbols {
        for (offset, _) in source.match_indices(name) {
            rows.push((offset, format!("{offset}\t{name}\t{ty}\n")));
        }
    }
    rows.sort_by_key(|row| row.0);
    let expected: String = rows.into_iter().map(|(_, row)| row).collect();
    let actual = success(types(), source.as_bytes());
    assert_eq!(String::from_utf8(actual).unwrap(), expected);
}

#[test]
fn annotated_and_inferred_product_locals() {
    assert_facts(
        r#"let select : u32 -> bool =
  | seed -> (
    let pair : (u32, bool) = (seed, true);
    let inferred = (pair, bytes "ok");
    let ((count, flag), text) = inferred;
    let (copy, enabled) : (u32, bool) = (count + (size text), flag);
    enabled
  )"#,
        &[
            ("select", "u32 -> bool"),
            ("seed", "u32"),
            ("pair", "(u32, bool)"),
            ("inferred", "((u32, bool), bytes)"),
            ("count", "u32"),
            ("flag", "bool"),
            ("text", "bytes"),
            ("copy", "u32"),
            ("enabled", "bool"),
        ],
    );
}

#[test]
fn variants_and_functions() {
    assert_facts(
        r#"let choice := (
  | empty
  | some (u32, bool)
)

let make : u32 -> choice =
  | input -> some (input, true)

let apply : u32 -> u32 =
  | arg -> match make arg with
    | empty -> 0
    | some (value, _) -> value"#,
        &[
            ("empty", "choice"),
            ("some", "(u32, bool) -> choice"),
            ("make", "u32 -> choice"),
            ("input", "u32"),
            ("apply", "u32 -> u32"),
            ("arg", "u32"),
            ("value", "u32"),
        ],
    );
}

#[test]
fn invalid_fragments_never_emit_partial_facts() {
    for tail in ["(", "unknown", "true", "(let item = 1;"] {
        let source =
            format!("let good : u32 -> u32 = | x -> x\n\nlet bad : u32 -> u32 = | _ -> {tail}");
        let (status, output) = run(types(), source.as_bytes());
        assert_eq!(status, Err(Trap::Byte));
        assert!(output.starts_with(b"E") && !output.contains(&b'\t'));
    }
}

#[test]
fn inferred_clause_results_and_local_offsets() {
    assert_facts(
        "let twice :=\n  | (seed : u32) -> seed + seed\n\nlet even :=\n  | (arg : u32) -> (\n    let count := twice arg;\n    count == 0\n  )",
        &[
            ("twice", "u32 -> u32"),
            ("seed", "u32"),
            ("even", "u32 -> bool"),
            ("arg", "u32"),
            ("count", "u32"),
        ],
    );
}

#[test]
fn wrapper_alias_preserves_the_original_type_name() {
    assert_facts(
        "let user_id := new u32\nlet uid := user_id\nlet identity := | (input : uid) -> input",
        &[("identity", "user_id -> user_id"), ("input", "user_id")],
    );
}
