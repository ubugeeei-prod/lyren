#![cfg_attr(not(test), no_std, no_main)]

#[path = "../../../lyren/compiler/b0/image.rs"]
pub mod image;
#[path = "../../../lyren/compiler/b0/machine.rs"]
pub mod machine;

#[cfg(all(
    not(test),
    target_os = "linux",
    target_arch = "x86_64",
    target_pointer_width = "64"
))]
mod linux;

#[cfg(not(any(
    test,
    all(
        target_os = "linux",
        target_arch = "x86_64",
        target_pointer_width = "64"
    )
)))]
compile_error!("B0 currently requires Linux x86-64");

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

#[cfg(test)]
mod compiler_tests;
