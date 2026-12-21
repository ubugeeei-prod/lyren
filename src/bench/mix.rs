use std::io::{Read, Write};

fn main() -> std::io::Result<()> {
    let mut input = [0];
    std::io::stdin().read_exact(&mut input)?;
    let mut h = u32::from(input[0]);
    for n in (1..=1_000_000).rev() {
        h = h
            .wrapping_mul(1_664_525)
            .wrapping_add(n)
            .wrapping_add(h / 65536);
    }
    std::io::stdout().write_all(&h.to_le_bytes())
}
