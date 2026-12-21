use super::*;
use std::sync::OnceLock;

fn optimizer() -> &'static [u8] {
    static PASS: OnceLock<Vec<u8>> = OnceLock::new();
    PASS.get_or_init(|| compile(include_str!("../../../../lyren/compiler/opt/fold.lr")))
}

fn image(records: &[(u8, u32)]) -> Vec<u8> {
    let mut bytes = image::HEADER.to_vec();
    for (op, arg) in records {
        bytes.push(*op);
        bytes.extend(arg.to_le_bytes());
    }
    bytes
}

fn folded(original: &[u8]) -> Vec<u8> {
    let result = success(optimizer(), original);
    image::decode(&result).unwrap();
    assert_eq!(result.len(), original.len());
    result
}

#[test]
fn nested_and_unsigned() {
    for (op, x, y, result) in [
        (5, u32::MAX, 1, 0),
        (6, 0, 1, u32::MAX),
        (7, u32::MAX, 2, u32::MAX - 1),
        (8, u32::MAX, 2, 2147483647),
        (9, u32::MAX, 2, 1),
        (10, 7, 7, 1),
        (11, u32::MAX, 7, 0),
    ] {
        let before = image(&[(1, x), (1, y), (op, 0), (0, 0)]);
        let after = folded(&before);
        assert_eq!(after, image(&[(1, result), (3, 0), (2, 0), (0, 0)]));
        assert_eq!(run(&before, b""), run(&after, b""));
    }
    let before = image(&[
        (1, 4),
        (1, 3),
        (5, 0),
        (1, 8),
        (1, 2),
        (8, 0),
        (6, 0),
        (0, 0),
    ]);
    let after = folded(&before);
    assert_eq!(
        after,
        image(&[
            (1, 3),
            (3, 0),
            (2, 0),
            (3, 0),
            (3, 0),
            (2, 0),
            (2, 0),
            (0, 0)
        ])
    );
    assert_eq!(folded(&after), after);
}

#[test]
fn branch_entries_and_traps() {
    for op in 12..=14 {
        for target in 1..=2 {
            let bytes = image(&[(1, 5), (1, 3), (6, 0), (0, 0), (op, target)]);
            assert_eq!(folded(&bytes), bytes);
        }
    }
    for op in [8, 9] {
        let bytes = image(&[(1, 7), (1, 0), (op, 0), (0, 0)]);
        assert_eq!(folded(&bytes), bytes);
        assert_eq!(run(&bytes, b"").0, Err(Trap::DivideByZero));
    }
    let mut code = vec![(1, 0); 4095];
    code.extend([(1, 5), (1, 3), (6, 0), (0, 0)]);
    let bytes = image(&code);
    let output = folded(&bytes);
    assert_ne!(bytes, output);
    assert_eq!(run(&output, b"").0, Err(Trap::Overflow));
}

#[test]
fn same_io_memory_and_fuel() {
    // Read a byte, store it, call a function, write the result then load it back.
    let before = image(&[
        (1, 3),
        (18, 0),
        (17, 0),
        (14, 9),
        (19, 0),
        (1, 3),
        (16, 0),
        (19, 0),
        (0, 0),
        (1, 6),
        (1, 7),
        (7, 0),
        (15, 0),
    ]);
    let after = folded(&before);
    assert_ne!(before, after);
    assert_eq!(success(&after, b"X"), b"*X");
    let observe = |bytes: &[u8], fuel| {
        let mut input = &b"X"[..];
        let mut out = Vec::new();
        let mut memory = [0; 4];
        let status = execute(
            &image::decode(bytes).unwrap(),
            fuel,
            &mut memory,
            &mut input,
            &mut out,
        );
        (status, memory, input, out)
    };
    for fuel in 0..=14 {
        assert_eq!(observe(&before, fuel), observe(&after, fuel));
    }
}

#[test]
fn validates_before_output() {
    let mut partial = image(&[(0, 0)]);
    partial.push(0);
    for bytes in [
        b"LB0\x02".to_vec(),
        image(&[]),
        partial,
        image(&[(0, 0), (20, 0)]),
        image(&[(0, 0), (5, 1)]),
        image(&[(0, 0), (12, 2)]),
        image(&[(0, 0), (13, 3)]),
        image(&[(0, 0), (14, u32::MAX)]),
        image(&vec![(0, 0); 65537]),
    ] {
        assert_eq!(run(optimizer(), &bytes), (Err(Trap::Byte), Vec::new()));
    }
}

#[test]
fn compiled_program() {
    let before = compile("let main : u32 -> u32 = | _ -> write ((6 * 7) + (read 0))");
    let after = folded(&before);
    assert_ne!(before, after);
    for input in [b"\0", b"!", b"\xff"] {
        assert_eq!(run(&before, input), run(&after, input));
    }
}

#[test]
#[ignore = "timing report, no performance assertion"]
fn measure() {
    use std::time::Instant;
    let _ = optimizer();
    let mut arithmetic = [(1, 65537), (1, 42), (8, 0), (1, 231), (9, 0), (2, 0)].repeat(8192);
    arithmetic.push((0, 0));
    let decimal = concat!(
        include_str!("../../c0/digit.lr"),
        "\n",
        include_str!("../../c0/decimal.lr")
    );
    let loop_source = "
let countdown : u32 -> u32 =
  | n -> match n with
    | 0 -> write 42
    | _ -> countdown (n - ((500 / 100) - 4))

let main : u32 -> u32 =
  | _ -> countdown 20000";
    for (name, original, input) in [
        ("arithmetic", image(&arithmetic), &b""[..]),
        ("countdown", compile(loop_source), b""),
        ("compile-decimal", COMPILER.to_vec(), decimal.as_bytes()),
    ] {
        let started = Instant::now();
        let optimized = folded(&original);
        let cost = started.elapsed();
        let a = image::decode(&original).unwrap();
        let b = image::decode(&optimized).unwrap();
        let count = a
            .iter()
            .zip(&b)
            .filter(|(before, after)| before != after && **after == image::Op::Drop)
            .count();
        let expected = success(&original, input);
        assert_eq!(success(&optimized, input), expected);
        let time = |ops: &[image::Op]| {
            let mut memory = vec![0; 1 << 20];
            let mut out = Vec::with_capacity(expected.len());
            let start = Instant::now();
            let result = execute(ops, FUEL, &mut memory, input, &mut out);
            let elapsed = start.elapsed();
            assert_eq!(result, Ok(vec![]));
            assert_eq!(out, expected);
            elapsed
        };
        let mut before = Vec::new();
        let mut after = Vec::new();
        for i in 0..21 {
            if i % 2 == 0 {
                before.push(time(&a));
                after.push(time(&b));
            } else {
                after.push(time(&b));
                before.push(time(&a));
            }
        }
        before.sort();
        after.sort();
        println!(
            "{name}: {} -> {} bytes, {count} folds, pass {cost:?}, median {:?} -> {:?}",
            original.len(),
            optimized.len(),
            before[10],
            after[10]
        );
    }
}

#[test]
#[ignore = "full B0 image and maximum candidate stack"]
fn largest_image() {
    let original = image(&vec![(1, u32::MAX); image::LIMIT]);
    assert!(folded(&original) == original);
}
