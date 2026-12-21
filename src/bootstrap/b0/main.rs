pub mod image;
pub mod machine;

use std::{
    env,
    fs::File,
    io::{self, Read, Write},
    process::ExitCode,
};

fn run() -> Result<(), String> {
    let mut args = env::args_os().skip(1);
    let usage = "usage: b0 IMAGE [FUEL]";
    let path = args.next().ok_or(usage)?;
    let fuel = match args.next() {
        Some(n) => n
            .to_str()
            .and_then(|s| s.parse::<u64>().ok())
            .ok_or(usage)?,
        None => 10_000_000,
    };
    if args.next().is_some() {
        return Err(usage.into());
    }

    let limit = image::HEADER.len() + image::LIMIT * image::WIDTH;
    let mut bytes = Vec::new();
    File::open(path)
        .and_then(|f| f.take(limit as u64 + 1).read_to_end(&mut bytes))
        .map_err(|e| format!("image read: {}", e.kind()))?;
    let code = image::decode(&bytes).map_err(|e| format!("invalid image: {e:?}"))?;
    let mut memory = vec![0; 1024 * 1024];
    let mut output = io::stdout().lock();
    machine::execute(&code, fuel, &mut memory, io::stdin().lock(), &mut output)
        .map_err(|e| format!("trap: {e:?}"))?;
    output.flush().map_err(|e| format!("flush: {}", e.kind()))
}

fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("b0: {e}");
            ExitCode::FAILURE
        }
    }
}

#[test]
fn hand_translated_digit_probe() {
    let code = image::decode(include_bytes!("../c0/digit.b0")).unwrap();
    for input in (0..=u8::MAX).map(Some).chain([None]) {
        let mut output = Vec::new();
        let bytes: Vec<u8> = input.into_iter().collect();
        machine::execute(&code, 7, &mut [], bytes.as_slice(), &mut output).unwrap();
        let expected = input.is_some_and(|byte| byte.is_ascii_digit());
        assert_eq!(output, [u8::from(expected)], "input {input:?}");
    }
}
