use super::*;

fn backend() -> &'static [u8] {
    static IMAGE: std::sync::OnceLock<Vec<u8>> = std::sync::OnceLock::new();
    IMAGE.get_or_init(|| {
        compile(concat!(
            include_str!("../../lyren/compiler/backends/wasm/lower.lr"),
            "\n",
            include_str!("../../lyren/compiler/backends/wasm/wasm1.lr")
        ))
    })
}

fn wasi_backend() -> &'static [u8] {
    static IMAGE: std::sync::OnceLock<Vec<u8>> = std::sync::OnceLock::new();
    IMAGE.get_or_init(|| {
        compile(concat!(
            include_str!("../../lyren/compiler/backends/wasm/lower.lr"),
            "\n",
            include_str!("../../lyren/compiler/backends/wasm/wasi1.lr")
        ))
    })
}

fn image_for(ops: &[(u8, u32)]) -> Vec<u8> {
    let mut buf = b"LB0\x01".to_vec();
    for (op, arg) in ops {
        buf.push(*op);
        buf.extend(arg.to_le_bytes());
    }
    buf
}

fn leb(input: &mut &[u8]) -> usize {
    let mut n = 0;
    for shift in (0..35).step_by(7) {
        let byte = input[0];
        *input = &input[1..];
        n |= usize::from(byte & 127) << shift;
        if byte < 128 {
            return n;
        }
    }
    panic!("unterminated LEB")
}

// Read framing independently of the lowerer. Element indices and section
// lengths can cross a LEB boundary at different instruction counts.
fn check_module(module: &[u8], count: usize, wasi: bool) {
    let helpers = if wasi { 9 } else { 7 };
    let mut buf = module.strip_prefix(b"\0asm\x01\0\0\0").unwrap();
    for id in [1, 2, 3, 4, 5, 6, 7, 9, 10] {
        assert_eq!(buf[0], id);
        buf = &buf[1..];
        let len = leb(&mut buf);
        let (mut section, rest) = buf.split_at(len);
        buf = rest;
        match id {
            2 if wasi => assert_eq!(section, b"\x02\x16wasi_snapshot_preview1\x07fd_read\x00\x04\x16wasi_snapshot_preview1\x08fd_write\x00\x04"),
            3 => {
                assert_eq!(leb(&mut section), count + helpers);
                assert_eq!(&section[..7], &[1, 0, 1, 0, 3, 3, 2]);
                if wasi {assert_eq!(&section[7..9], &[0,1]);}
                assert_eq!(section.len(), count + helpers);
                assert!(section[helpers..].iter().all(|&n| n == 2));
            }
            4 => {
                assert_eq!(&section[..3], &[1, 0x70, 0]);
                section = &section[3..];
                assert_eq!(leb(&mut section), count);
                assert!(section.is_empty());
            }
            5 if wasi => assert_eq!(section, &[1, 1, 17, 32]),
            5 => assert_eq!(section, &[1, 1, 17, 17]),
            7 if wasi => assert_eq!(section, b"\x02\x06_start\x00\x08\x06memory\x02\x00"),
            7 => assert_eq!(section, b"\x01\x03run\x00\x08"),
            9 => {
                assert_eq!(&section[..5], &[1, 0, 0x41, 0, 0x0b]);
                section = &section[5..];
                assert_eq!(leb(&mut section), count);
                for pc in 0..count {
                    assert_eq!(leb(&mut section), pc + 2 + helpers)
                }
                assert!(section.is_empty());
            }
            10 => {
                assert_eq!(leb(&mut section), count + helpers);
                for _ in 0..count + helpers {
                    let len = leb(&mut section);
                    let (body, tail) = section.split_at(len);
                    assert_eq!(body.last(), Some(&0x0b));
                    section = tail;
                }
                assert!(section.is_empty());
            }
            _ => {}
        }
    }
    if wasi {
        assert_eq!(
            buf,
            b"\x0b\x11\x01\x00\x41\x80\x80\xc2\x00\x0b\x08\x0c\x80\x10\x00\x01\x00\x00\x00"
        );
        return;
    }
    assert!(buf.is_empty());
}

#[test]
fn all_instructions_and_leb_boundaries() {
    let mut ops: Vec<_> = (0..20).map(|op| (op, 0)).collect();
    for k in [0, 63, 64, 127, 128, 0x7fff_ffff, 0x8000_0000, u32::MAX] {
        ops.push((1, k));
    }
    for n in [ops.len(), 117, 118, 119, 120, 121, 127, 128] {
        ops.resize(n, (0, 0));
        let module = success(backend(), &image_for(&ops));
        check_module(&module, n, false);
        check_module(&success(wasi_backend(), &image_for(&ops)), n, true);
    }
    let tree = compile(include_str!("../../lyren/compiler/examples/tree.lr"));
    let first = success(backend(), &tree);
    assert_eq!(first, success(backend(), &tree));
    check_module(&first, (tree.len() - 4) / 5, false);
}

#[test]
fn reject_before_emitting_even_unreachable_code() {
    let mut cases = vec![
        vec![],
        b"LB0\x01".to_vec(),
        b"LB0\x02\0\0\0\0\0".to_vec(),
        b"LB0\x01\0\0\0\0\0\0".to_vec(),
    ];
    for bad in [
        (20, 0),
        (255, 0),
        (0, 1),
        (12, 2),
        (13, u32::MAX),
        (14, 2),
        (19, 7),
    ] {
        cases.push(image_for(&[(0, 0), bad]));
    }
    cases.push(image_for(&vec![(0, 0); 65537]));
    for case in cases {
        assert!(image::decode(&case).is_err());
        for target in [backend(), wasi_backend()] {
            let (status, out) = run(target, &case);
            assert!(status.is_err());
            assert!(out.is_empty());
        }
    }
}

#[test]
#[ignore = "full B0 size limit"]
fn maximum_table() {
    let ops = vec![(0, 0); 65536];
    check_module(&success(backend(), &image_for(&ops)), ops.len(), false);
    check_module(&success(wasi_backend(), &image_for(&ops)), ops.len(), true);
}

#[test]
fn user_memory_limit_uses_signed_constant() {
    let module = success(backend(), &image_for(&[(1, 1 << 20), (16, 0), (0, 0)]));
    // 80 80 40 is unsigned 1 MiB but the i32.const immediate is signed.
    // Preserve the positive sign before the unsigned address comparison.
    let check = b"\x20\x00\x41\x80\x80\xc0\x00\x4f\x04\x40\x00\x0b";
    assert!(module.windows(check.len()).any(|w| w == check));
}
