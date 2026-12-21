//! Object structure checks can run on any host. Native execution is separate.
use super::{compile, run, success, Trap};

fn field(file: &[u8], pos: usize) -> u64 {
    u64::from_le_bytes(file[pos..pos + 8].try_into().unwrap())
}

#[test]
fn static_elf_layout_and_record_validation() {
    let backend = compile(concat!(
        include_str!("../../native/linux_x64.lr"),
        "\n",
        include_str!("../../native/lower_entry.lr")
    ));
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
