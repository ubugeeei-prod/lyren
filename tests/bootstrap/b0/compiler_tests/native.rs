//! Object structure checks can run on any host. Native execution is separate.
use super::{compile, run, success, Trap};

fn field(file: &[u8], pos: usize) -> u64 {
    u64::from_le_bytes(file[pos..pos + 8].try_into().unwrap())
}

fn lowerer() -> Vec<u8> {
    compile(concat!(
        include_str!("../../../../lyren/compiler/backends/native/linux_x64.lr"),
        "\n",
        include_str!("../../../../lyren/compiler/backends/native/lower_entry.lr")
    ))
}

#[test]
fn slot_sequences_preserve_fuel_targets_and_stack_peaks() {
    let backend = lowerer();
    let cases = compile(concat!(
        include_str!("../../../../lyren/bootstrap/c0/core/compiler.lr"),
        "\n",
        include_str!("../../../../lyren/compiler/backends/native/slot_cases.lr")
    ));
    let program = success(&cases, &[0]);
    assert_eq!(success(&program, b""), b"X\x01");
    let file = success(&backend, &program);
    assert_eq!(file, success(&backend, &program));
    for (pc, span) in [(3, 18), (21, 18), (39, 18), (57, 18), (81, 61)] {
        let start = 320 + pc * 64;
        let block = &file[start..start + 64];
        assert_eq!(&block[..4], &[0x49, 0x83, 0xe8, span as u8]);
        let room = if span == 18 { 20 } else { 9 };
        assert_eq!(
            &block[room..room + 7],
            &[0x81, 0xfb, 0xf0, 0x3f, 0x10, 1, 0x76]
        );
        let jump = block.iter().rposition(|&x| x == 0xe9).unwrap();
        let rel = u32::from_le_bytes(block[jump + 1..jump + 5].try_into().unwrap());
        assert_eq!(jump + 5 + rel as usize, span * 64);
        for i in 1..span {
            let entry = start + 64 * i;
            assert_eq!(&file[entry..entry + 4], &[0x49, 0x83, 0xe8, 1]);
        }
    }
    // Truncating either span must keep its first instruction generic.
    for (pc, end) in [(3, 20), (81, 141)] {
        let short = success(&backend, &program[..4 + end * 5]);
        assert_eq!(short[320 + pc * 64 + 3], 1);
    }
    // A high byte in the offset or a changed final Add invalidates the match.
    let mut changed = program;
    changed[4 + 13 * 5 + 4] = 1;
    changed[4 + 141 * 5] = 6;
    let generic = success(&backend, &changed);
    for pc in [3, 81] {
        assert_eq!(generic[320 + pc * 64 + 3], 1);
    }
    let (result, output) = run(&success(&cases, &[1]), b"");
    assert_eq!(result.unwrap().len(), 4091);
    assert_eq!(output, b"X\x01");
    for (mode, trap) in [(2, Trap::Overflow), (3, Trap::Underflow)] {
        let probe = success(&cases, &[mode]);
        assert_eq!(run(&probe, b""), (Err(trap), b"X".to_vec()));
    }
}

#[test]
fn current_slots_in_mix() {
    let backend = lowerer();
    let program = compile(include_str!("../../../../.x/bench/mix.lr"));
    let file = success(&backend, &program);
    let fused: Vec<_> = file[320..]
        .chunks_exact(64)
        .enumerate()
        .filter_map(|(pc, block)| (block[3] != 1).then_some((pc, block[3] as usize)))
        .collect();
    assert_eq!(fused, [(7, 14), (21, 16), (37, 16), (53, 11), (65, 30)]);
    for (pc, span) in fused {
        let start = 320 + pc * 64;
        let block = &file[start..start + 64];
        assert_eq!(&block[..4], &[0x49, 0x83, 0xe8, span as u8]);
        let jump = block.iter().rposition(|&x| x == 0xe9).unwrap();
        let rel = u32::from_le_bytes(block[jump + 1..jump + 5].try_into().unwrap());
        assert_eq!(jump + 5 + rel as usize, span * 64);

        // Isolate the span so truncating it cannot invalidate unrelated calls.
        let mut fragment = program[..4].to_vec();
        fragment.extend(&program[4 + pc * 5..4 + (pc + span) * 5]);
        assert_eq!(success(&backend, &fragment)[323] as usize, span);
        assert_eq!(success(&backend, &fragment[..fragment.len() - 5])[323], 1);
        let last = fragment.len() - 5;
        let opcode = fragment[last];
        fragment[last] = 6;
        assert_eq!(success(&backend, &fragment)[323], 1);
        fragment[last] = opcode;
        let literal = fragment[4..]
            .chunks_exact_mut(5)
            .rev()
            .find(|r| r[0] == 1)
            .unwrap();
        literal[4] = 1;
        assert_eq!(success(&backend, &fragment)[323], 1);
    }
}

#[test]
fn static_elf_layout_and_record_validation() {
    let backend = lowerer();
    let mut image = b"LB0\x01".to_vec();
    for op in 0..20 {
        image.extend([op, 0, 0, 0, 0]);
    }
    let file = success(&backend, &image);
    assert_eq!(&file[..7], b"\x7fELF\x02\x01\x01");
    assert_eq!(&file[16..20], &[2, 0, 62, 0]);
    assert_eq!(field(&file, 24), 0x400120);
    assert_eq!(field(&file, 32), 64);
    assert_eq!(field(&file, 40), 0);
    assert_eq!(&file[52..58], &[64, 0, 56, 0, 3, 0]);
    assert_eq!(field(&file, 64), 1 | (5 << 32)); // RX
    assert_eq!(field(&file, 80), 0x400000);
    assert_eq!(field(&file, 96), file.len() as u64);
    assert_eq!(field(&file, 104), file.len() as u64);
    assert_eq!(field(&file, 120), 1 | (6 << 32)); // RW
    assert_eq!(field(&file, 136), 0x1000000);
    assert_eq!(field(&file, 152), 0);
    assert_eq!(field(&file, 160), 0x108000);
    assert_eq!(field(&file, 176), 0x6474e551 | (6 << 32)); // non-executable stack
    assert_eq!(file.len(), 323 + 20 * 64);
    for i in 0..20 {
        let offset = 320 + i * 64;
        assert_eq!(&file[offset..offset + 4], &[0x49, 0x83, 0xe8, 1]);
    }
    for bad in [
        &b""[..],
        b"LB0\x01",
        b"LB0\x01\0",
        b"LB0\x02\0\0\0\0\0",
        b"LB0\x01\0\0\0\0\0\x14\0\0\0\0",
        b"LB0\x01\x0c\x01\0\0\0",
        b"LB0\x01\x10\x01\0\0\0",
    ] {
        assert_eq!(run(&backend, bad), (Err(Trap::Byte), vec![]));
    }
}
