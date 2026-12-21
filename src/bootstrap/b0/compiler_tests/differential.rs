//! Independent arithmetic observations for an opt-in, reproducible long run.
use super::{run, success, Trap, COMPILER, SOURCE};
use std::time::Instant;

fn generate(state: &mut u64) -> u32 {
    *state = state.wrapping_mul(6364136223846793005).wrapping_add(1);
    (*state >> 32) as u32
}

fn expression(state: &mut u64, depth: u32) -> (String, u32) {
    if depth == 0 {
        let n = generate(state);
        return (n.to_string(), n);
    }
    let (a, x) = expression(state, depth - 1);
    let (b, y) = expression(state, depth - 1);
    match generate(state) % 7 {
        0 => (format!("({a} + {b})"), x.wrapping_add(y)),
        1 => (format!("({a} - {b})"), x.wrapping_sub(y)),
        2 => (format!("({a} * {b})"), x.wrapping_mul(y)),
        3 if y != 0 => (format!("({a} / {b})"), x / y),
        4 if y != 0 => (format!("({a} % {b})"), x % y),
        5 => (
            format!("(match {a} < {b} with | false -> 4294967295 | true -> 0)"),
            if x < y { 0 } else { u32::MAX },
        ),
        _ => (
            format!("(match {a} == {b} with | true -> 1 | false -> 0)"),
            u32::from(x == y),
        ),
    }
}

fn check(seed: u64, next: &[u8]) {
    let mut state = seed;
    let (term, expected) = expression(&mut state, 1 + (seed % 4) as u32);
    let divider = if seed % 2 == 0 { "\r\n" } else { "\n" };
    let prefix = format!("// {seed}{divider}let main : u32 -> u32 = | _ -> ");
    let src = format!("{prefix}(let n = {term}; let a = write (n % 256); let b = write ((n / 256) % 256); let c = write ((n / 65536) % 256); write (n / 16777216))");
    let (status, image) = run(COMPILER, src.as_bytes());
    assert_eq!(
        status,
        Ok(vec![]),
        "seed {seed}, source {src}, output {image:?}"
    );
    let (other, rebuilt) = run(next, src.as_bytes());
    assert_eq!(other, Ok(vec![]), "seed {seed}, source {src}");
    assert!(
        image == rebuilt,
        "different image at seed {seed}, source {src}"
    );
    let (result, bytes) = run(&image, &[]);
    assert_eq!(result, Ok(vec![]), "seed {seed}, source {src}");
    assert_eq!(bytes, expected.to_le_bytes(), "seed {seed}, source {src}");

    let (suffix, code) = match seed % 4 {
        0 => (" + true", 11),
        1 => (" + 4294967296", 4),
        2 => (" + missing", 19),
        _ => (" + )", 10),
    };
    let bad = format!("{prefix}{term}{suffix}");
    let first = run(COMPILER, bad.as_bytes());
    assert_eq!(
        first,
        run(next, bad.as_bytes()),
        "seed {seed}, source {bad}"
    );
    assert_eq!(first.0, Err(Trap::Byte), "seed {seed}, source {bad}");
    let text = String::from_utf8(first.1).unwrap();
    let offset = text
        .strip_prefix(&format!("E{code}@"))
        .and_then(|s| s.strip_suffix('\n'))
        .and_then(|s| s.parse::<usize>().ok());
    assert!(
        offset.is_some_and(|n| n <= bad.len()),
        "seed {seed}, source {bad}, diagnostic {text}"
    );
}

#[test]
#[ignore = "long run; set LYREN_START and LYREN_CASES to replay an interval"]
fn generated_programs() {
    let number = |key, default| {
        std::env::var(key)
            .map(|s| s.parse::<u64>().unwrap())
            .unwrap_or(default)
    };
    let start = number("LYREN_START", 0);
    let count = number("LYREN_CASES", 64);
    assert!(count > 0);
    let begin = Instant::now();
    let next = success(COMPILER, SOURCE);
    assert!(next == COMPILER);
    let workers = number("LYREN_JOBS", 1).min(count);
    assert!((1..=64).contains(&workers));
    let last = start.checked_add(count - 1).expect("seed range overflow");
    eprintln!("checking {start}..={last} on {workers} workers");
    std::thread::scope(|scope| {
        for worker in 0..workers {
            let compiler = &next;
            scope.spawn(move || {
                for index in (worker..count).step_by(workers as usize) {
                    let seed = start + index;
                    check(seed, compiler);
                    if workers == 1 && index % 100 == 99 {
                        eprintln!(
                            "{} pairs passed, last seed {}, {:.1}s",
                            index + 1,
                            seed,
                            begin.elapsed().as_secs_f64()
                        );
                    }
                }
            });
        }
    });
    eprintln!(
        "{count} pairs passed, last seed {last}, {:.1}s",
        begin.elapsed().as_secs_f64()
    );
}
