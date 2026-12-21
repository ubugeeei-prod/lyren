// The Lyren verifier consumes the actual JSON bytes. No host JSON parser.
use super::*;
use std::sync::OnceLock;

const POLY: &str = include_str!("../../../../plectra/examples/poly.json");

fn verify(text: &str, reason: Option<u8>) {
    static IMAGE: OnceLock<Vec<u8>> = OnceLock::new();
    let image = IMAGE.get_or_init(|| {
        compile(concat!(
            include_str!("../../../../plectra/wire.lr"),
            "\n",
            include_str!("../../../../plectra/verify.lr")
        ))
    });
    let (status, out) = run(image, text.as_bytes());
    if let Some(code) = reason {
        assert_eq!(status, Err(Trap::Byte), "{text}");
        let report = std::str::from_utf8(&out).unwrap();
        let pos = report
            .strip_prefix(&format!("P{code}@"))
            .and_then(|s| s.strip_suffix('\n'))
            .and_then(|n| n.parse::<usize>().ok());
        assert!(
            pos.is_some_and(|p| p <= text.len()),
            "{report:?} for {text}"
        );
    } else {
        assert_eq!((status, out), (Ok(vec![]), vec![]), "{text}");
    }
}

fn module(body: &str) -> String {
    format!(
        r#"{{"version":0,"exports":["main"],"functions":[{{"body":[{body}],"name":"main","ret":1,"args":1}}]}}"#
    )
}

#[test]
fn real_modules_and_edits() {
    verify(POLY, None);
    verify(&POLY.replace(r#""mul""#, r#""add""#), None);
    verify(&POLY.replace(r#""ret":0"#, r#""ret":1"#), Some(7));
    verify(&POLY.replace(r#""version":0"#, r#""version":1"#), Some(4));
    verify(
        &POLY.replace(r#""version":0"#, r#""version":0,"unstable":true"#),
        Some(4),
    );
    verify(&POLY.replace(r#"["main"]"#, r#"["unknown"]"#), Some(5));
    verify(&POLY.replace(r#"["main"]"#, r#"["main","main"]"#), Some(5));
    verify(&POLY.replace(r#""dead""#, r#""main""#), Some(5));
    // Output of examples/rpn.mjs for x x * 2 +.
    let rpn = module(r#"["mul",0,0],["const",2],["add",1,2]"#).replace(r#""ret":1"#, r#""ret":3"#);
    verify(&rpn, None);
}

#[test]
fn operand_and_constant_rules() {
    for (inst, reason) in [
        (r#"["add",0,1]"#, 7),
        (r#"["xor",0,0]"#, 8),
        (r#"["call","missing"]"#, 5),
        (r#"["call","main"]"#, 6),
        (r#"["const",2147483648]"#, 3),
        (r#"["const",0.5]"#, 3),
        (r#"["mul",-1,0]"#, 7),
        (r#"["const",1,2]"#, 1),
        (r#"["const",-2147483649]"#, 3),
        (r#"["const",01]"#, 1),
        (r#"["const",1e]"#, 1),
        (r#"["const",1.]"#, 1),
    ] {
        verify(&module(inst), Some(reason));
    }
    for literal in [
        "-2147483648",
        "-8193",
        "-65",
        "-64",
        "-1",
        "0",
        "63",
        "64",
        "8192",
        "2147483647",
        "-0",
        "100e-2",
        "2.147483647e9",
    ] {
        verify(&module(&format!(r#"["const",{literal}]"#)), None);
    }
    verify(&module(r#"["sub",0,0]"#), None);
}

#[test]
fn forward_calls_and_closed_records() {
    let mutual = r#"{"functions":[{"name":"a","args":0,"ret":0,"body":[["call","b"]]},
        {"name":"b","args":0,"ret":0,"body":[["call","a"]]}],"exports":["\u0061"],"version":0}"#;
    verify(mutual, None);
    verify(&mutual.replacen(r#""args":0"#, r#""args":1"#, 1), Some(6));
    verify(
        &mutual.replace(r#""version":0"#, r#""version":0,"version":0"#),
        Some(4),
    );
    verify(&format!("{mutual} null"), Some(1));
    let recursive = module(r#"["call","main",0]"#);
    verify(&recursive, None);
    verify(&recursive.replace("main", &"a".repeat(96)), None);
    verify(&recursive.replace("main", &"a".repeat(97)), Some(2));
    verify(&recursive.replace("main", "_bad"), Some(2));
    verify(&recursive.replace(r#""name":"main","#, ""), Some(4));
    verify(&recursive.replace(r#""args":1"#, r#""args":129"#), Some(6));
}

#[test]
#[ignore = "wire v0 instruction and function limits"]
fn maximum_modules() {
    for n in [10000, 10001] {
        let body = vec![r#"["const",0]"#; n].join(",");
        let functions = (0..n)
            .map(|i| format!(r#"{{"name":"f{i}","args":1,"body":[],"ret":0}}"#))
            .collect::<Vec<_>>()
            .join(",");
        let expected = (n > 10000).then_some(9);
        verify(&module(&body), expected);
        verify(
            &format!(r#"{{"version":0,"exports":["f0"],"functions":[{functions}]}}"#),
            expected,
        );
    }
}
