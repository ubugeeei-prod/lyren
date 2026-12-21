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

#[cfg(test)]
mod decimal_probe {
    use super::{image, machine};
    use image::Op;

    fn compile(source: &[u8]) -> Vec<u8> {
        let seed = image::decode(include_bytes!("../c0/decimal.b0")).unwrap();
        let mut out = Vec::new();
        machine::execute(&seed, 10000, &mut [0], source, &mut out).unwrap();
        out
    }

    #[test]
    fn hand_listing_matches_image() {
        let code = image::decode(include_bytes!("../c0/decimal.b0")).unwrap();
        let listing = code
            .iter()
            .map(|op| format!("{op:?}").replace('(', " ").replace(')', ""))
            .collect::<Vec<_>>()
            .join("\n");
        assert_eq!(listing, include_str!("../c0/decimal.b0.txt").trim_end());
    }

    #[test]
    fn emitted_image_runs() {
        for n in (0..=255u32).chain([256, 65535, 65536, 16777216, 429496729, 4294967290, u32::MAX])
        {
            let compiled = compile(n.to_string().as_bytes());
            let code = image::decode(&compiled).unwrap();
            assert_eq!(code, [Op::Const(n), Op::Halt]);
            assert_eq!(
                machine::execute(&code, 2, &mut [], &[][..], Vec::new()),
                Ok(vec![n])
            );
        }
        assert_eq!(compile(b"000042"), compile(b"42"));
    }

    #[test]
    fn malformed_or_overflowing_inputs_emit_nothing() {
        for input in [
            "",
            "-1",
            " 1",
            "1\n",
            "12a",
            "4294967296",
            "4294967299",
            "4294967300",
            "99999999999",
        ] {
            assert!(compile(input.as_bytes()).is_empty(), "{input:?}");
        }
        for byte in 0..=255u8 {
            if !byte.is_ascii_digit() {
                assert!(compile(&[b'9', byte]).is_empty());
            }
        }
    }
}

#[cfg(test)]
mod pack_probe {
    use super::{image, machine};
    const PACK: &[u8] = include_bytes!("../c0/pack.b0");

    fn pack(seed: &[u8], listing: &[u8]) -> Result<Vec<u8>, machine::Trap> {
        let mut output = Vec::new();
        let program = image::decode(seed).unwrap();
        machine::execute(&program, 100_000, &mut [0], listing, &mut output)?;
        Ok(output)
    }

    #[test]
    fn rebuild_from_words() {
        let rebuilt = pack(PACK, include_bytes!("../c0/pack.words")).unwrap();
        assert_eq!(rebuilt, PACK);
        assert_eq!(
            pack(&rebuilt, include_bytes!("../c0/digit.words")).unwrap(),
            include_bytes!("../c0/digit.b0")
        );
        assert_eq!(
            pack(&rebuilt, include_bytes!("../c0/decimal.words")).unwrap(),
            include_bytes!("../c0/decimal.b0")
        );
        assert_eq!(
            pack(PACK, b"1\n4294967295\n").unwrap(),
            b"LB0\x01\x01\xff\xff\xff\xff"
        );
    }

    #[test]
    fn reject_partial_and_out_of_range_pairs() {
        for bad in [
            "\n",
            "0",
            "0\n",
            "0\n0",
            "256\n0\n",
            "1\n4294967296\n",
            "1\n-1\n",
            "1\n+1\n",
            "1\n1\r\n",
        ] {
            assert_eq!(
                pack(PACK, bad.as_bytes()),
                Err(machine::Trap::Byte),
                "{bad:?}"
            );
        }
    }
}
