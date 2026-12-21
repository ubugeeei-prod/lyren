//! Only the test harness uses std. Every compile and execution runs in B0.
use crate::{
    image,
    machine::{execute, Trap},
};

const COMPILER: &[u8] = include_bytes!("../../../lyren/bootstrap/c0/core/compiler.b0");
const FUEL: u64 = 5_000_000_000;

fn run(image: &[u8], input: &[u8]) -> (Result<Vec<u32>, Trap>, Vec<u8>) {
    let mut out = Vec::new();
    let ops = image::decode(image).unwrap();
    let result = execute(&ops, FUEL, &mut vec![0; 1 << 20], input, &mut out);
    (result, out)
}

fn success(image: &[u8], input: &[u8]) -> Vec<u8> {
    let (result, out) = run(image, input);
    assert_eq!(
        result,
        Ok(vec![]),
        "output prefix {:?}",
        &out[..out.len().min(24)]
    );
    out
}

fn compile(src: &str) -> Vec<u8> {
    let image = success(COMPILER, src.as_bytes());
    image::decode(&image).unwrap();
    image
}

fn rejected(src: &[u8], code: u8) {
    let (status, text) = run(COMPILER, src);
    assert_eq!(status, Err(Trap::Byte));
    let diag = std::str::from_utf8(&text).unwrap();
    let pos = diag
        .strip_prefix(&format!("E{code}@"))
        .unwrap()
        .strip_suffix('\n')
        .unwrap();
    assert!(pos.parse::<usize>().unwrap() <= src.len());
}

mod workspace;

mod fold;
