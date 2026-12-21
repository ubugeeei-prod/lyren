use super::*;
const EXAMPLE: &str = include_str!("../../../example-suite.lr");

#[test]
fn suite_contract() {
    let reader = compile(include_str!("../../../../lyren/tooling/suite.lr"));
    let lower = |text: &str| {
        format!(
            "{}\n{}",
            include_str!("../../../../lyren/tooling/test_runtime.lr"),
            String::from_utf8(success(&reader, text.as_bytes())).unwrap()
        )
    };
    let image = |text: &str| compile(&lower(text));
    let good = b"ok should double\nok wraps\n";
    assert_eq!(success(&image(&EXAMPLE.replace('\n', "\r\n")), b""), good);
    let wrong = EXAMPLE.replace("(double 0) to_be 0", "(double 0) to_be 1");
    assert_eq!(
        run(&image(&wrong), b""),
        (Err(Trap::Byte), b"FAIL should double @9 0 != 1\n".to_vec())
    );
    let effects = EXAMPLE.replace("(double 2) to_be 4", "write 65 to_be write 65");
    assert_eq!(
        success(&image(&effects), b""),
        b"AAok should double\nok wraps\n"
    );
    let quoted = EXAMPLE.replace("(double 2) to_be 4", r#"size (bytes " to_be ") to_be 7"#);
    assert_eq!(success(&image(&quoted), b""), good);
    rejected(
        lower(&EXAMPLE.replace("(double 2) to_be 4", "true to_be 4")).as_bytes(),
        11,
    );
    for (bad, line) in [
        (EXAMPLE.replace("expect (double 2)", "(double 2)"), 8),
        (EXAMPLE.replace("(expect, to_be)", "(expect, missing)"), 5),
        (EXAMPLE.replace("let env.test.(expect, to_be);", ""), 5),
        (EXAMPLE.replace("(double 2) to_be 4", "double 2 == 4"), 8),
        (
            EXAMPLE.replace("(double 2) to_be 4", "(double 2) to_be "),
            8,
        ),
        (EXAMPLE.replace("  | it \"should double\"", ""), 8),
        (
            EXAMPLE.replace("  | it \"wraps\"", "  | it \"empty\"\n  | it \"wraps\""),
            12,
        ),
        (EXAMPLE.replace("should double\"", "should double"), 7),
        (format!("{EXAMPLE}unexpected"), 14),
    ] {
        let (status, out) = run(&reader, bad.as_bytes());
        assert_eq!(status, Err(Trap::Byte));
        assert!(
            out.ends_with(format!("T1@{line}\n").as_bytes()),
            "{bad}\n{}",
            String::from_utf8_lossy(&out)
        );
    }
}
