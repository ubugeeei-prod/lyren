//! B0 v1. No native pointers, host endianness or implicit instruction lengths.

pub const HEADER: &[u8; 4] = b"LB0\x01";
pub const LIMIT: usize = 65_536;
pub const WIDTH: usize = 5;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Op {
    Halt,
    Const(u32),
    Drop,
    Dup,
    Swap,
    Add,
    Sub,
    Mul,
    Div,
    Rem,
    Eq,
    Lt,
    Jump(usize),
    Zero(usize),
    Call(usize),
    Return,
    Load,
    Store,
    Read,
    Write,
}

#[derive(Debug, PartialEq, Eq)]
pub enum Invalid {
    Header,
    Size,
    Opcode(usize),
    Operand(usize),
    Target(usize),
}

#[cfg(test)]
pub fn decode(bytes: &[u8]) -> Result<Vec<Op>, Invalid> {
    let mut ops = vec![Op::Halt; LIMIT];
    let len = decode_into(bytes, &mut ops)?.len();
    ops.truncate(len);
    Ok(ops)
}

pub fn decode_into<'a>(bytes: &[u8], ops: &'a mut [Op]) -> Result<&'a [Op], Invalid> {
    use Op::*;
    let code = bytes.strip_prefix(HEADER).ok_or(Invalid::Header)?;
    let count = code.len() / WIDTH;
    if !(1..=LIMIT).contains(&count) || code.len() % WIDTH != 0 {
        return Err(Invalid::Size);
    }
    let ops = ops.get_mut(..count).ok_or(Invalid::Size)?;
    for (pc, record) in code.chunks_exact(WIDTH).enumerate() {
        let arg = u32::from_le_bytes([record[1], record[2], record[3], record[4]]);
        let target = arg as usize;
        ops[pc] = match record[0] {
            1 => Const(arg),
            12..=14 if target >= count => return Err(Invalid::Target(pc)),
            12 => Jump(target),
            13 => Zero(target),
            14 => Call(target),
            20.. => return Err(Invalid::Opcode(pc)),
            _ if arg != 0 => return Err(Invalid::Operand(pc)),
            0 => Halt,
            2 => Drop,
            3 => Dup,
            4 => Swap,
            5 => Add,
            6 => Sub,
            7 => Mul,
            8 => Div,
            9 => Rem,
            10 => Eq,
            11 => Lt,
            15 => Return,
            16 => Load,
            17 => Store,
            18 => Read,
            19 => Write,
        };
    }
    Ok(ops)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn little_endian_and_absolute_targets() {
        assert_eq!(
            decode(b"LB0\x01\x01\x78\x56\x34\x12\x0c\0\0\0\0"),
            Ok(vec![Op::Const(0x12345678), Op::Jump(0)])
        );
    }
    #[test]
    fn rejects_even_unreachable_errors() {
        for (tag, arg, error) in [
            (20, 0, Invalid::Opcode(1)),
            (0, 1, Invalid::Operand(1)),
            (12, 2, Invalid::Target(1)),
            (13, 2, Invalid::Target(1)),
            (14, 2, Invalid::Target(1)),
        ] {
            let mut bytes = b"LB0\x01\0\0\0\0\0".to_vec();
            bytes.extend([tag, arg, 0, 0, 0]);
            assert_eq!(decode(&bytes), Err(error));
        }
    }
    #[test]
    fn framing() {
        assert_eq!(decode(b"LB0\x02"), Err(Invalid::Header));
        let mut bytes = HEADER.to_vec();
        for len in [0, 1, 4, 6, LIMIT * WIDTH + WIDTH] {
            bytes.resize(HEADER.len() + len, 0);
            assert_eq!(decode(&bytes), Err(Invalid::Size));
        }
        bytes.truncate(HEADER.len() + LIMIT * WIDTH);
        assert_eq!(decode(&bytes).unwrap().len(), LIMIT);
    }
}
