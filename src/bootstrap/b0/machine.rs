use crate::image::Op;
#[cfg(test)]
use std::io::{self, Read as Input, Write as Output};

pub const DEPTH: usize = 4096;

#[cfg(test)]
type IoError = io::ErrorKind;
#[cfg(not(test))]
type IoError = i32;

struct Stack<'a, T> {
    slots: &'a mut [T; DEPTH],
    len: usize,
}

impl<T: Copy> Stack<'_, T> {
    fn push(&mut self, value: T) {
        // Growing instructions check capacity before any side effects.
        self.slots[self.len] = value;
        self.len += 1;
    }

    fn pop(&mut self) -> Option<T> {
        self.len = self.len.checked_sub(1)?;
        Some(self.slots[self.len])
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum Trap {
    End,
    Fuel,
    Underflow,
    Overflow,
    DivideByZero,
    MissingReturn,
    Address,
    Byte,
    Io(IoError),
}

#[cfg(test)]
pub fn execute(
    code: &[Op],
    fuel: u64,
    memory: &mut [u8],
    mut input: impl Input,
    mut output: impl Output,
) -> Result<Vec<u32>, Trap> {
    let mut operands = [0; DEPTH];
    run_vm(
        code,
        fuel,
        memory,
        &mut operands,
        &mut [0; DEPTH],
        || {
            let mut byte = [0];
            match input.read(&mut byte) {
                Ok(0) => Ok(u32::MAX),
                Ok(_) => Ok(u32::from(byte[0])),
                Err(e) => Err(e.kind()),
            }
        },
        |byte| output.write_all(&[byte]).map_err(|e| e.kind()),
    )
    .map(|words| words.to_vec())
}

pub fn run_vm<'a>(
    code: &[Op],
    fuel: u64,
    memory: &mut [u8],
    operands: &'a mut [u32; DEPTH],
    returns: &mut [usize; DEPTH],
    mut read: impl FnMut() -> Result<u32, IoError>,
    mut write: impl FnMut(u8) -> Result<(), IoError>,
) -> Result<&'a [u32], Trap> {
    use Op::*;
    let mut data = Stack {
        slots: operands,
        len: 0,
    };
    let mut calls = Stack {
        slots: returns,
        len: 0,
    };
    let mut pc = 0;
    for _ in 0..fuel {
        let op = *code.get(pc).ok_or(Trap::End)?;
        pc += 1;
        if (matches!(op, Const(_) | Dup | Read) && data.len == DEPTH)
            || (matches!(op, Call(_)) && calls.len == DEPTH)
        {
            return Err(Trap::Overflow);
        }
        match op {
            Halt => return Ok(&data.slots[..data.len]),
            Const(n) => data.push(n),
            Drop => {
                data.pop().ok_or(Trap::Underflow)?;
            }
            Dup => data.push(*data.slots[..data.len].last().ok_or(Trap::Underflow)?),
            Swap => {
                let n = data.len;
                if n < 2 {
                    return Err(Trap::Underflow);
                }
                data.slots.swap(n - 1, n - 2);
            }
            Add | Sub | Mul | Div | Rem | Eq | Lt => {
                let b = data.pop().ok_or(Trap::Underflow)?;
                let a = data.pop().ok_or(Trap::Underflow)?;
                data.push(match op {
                    Add => a.wrapping_add(b),
                    Sub => a.wrapping_sub(b),
                    Mul => a.wrapping_mul(b),
                    Div => a.checked_div(b).ok_or(Trap::DivideByZero)?,
                    Rem => a.checked_rem(b).ok_or(Trap::DivideByZero)?,
                    Eq => u32::from(a == b),
                    Lt => u32::from(a < b),
                    _ => unreachable!(),
                });
            }
            Jump(to) => pc = to,
            Zero(to) => {
                if data.pop().ok_or(Trap::Underflow)? == 0 {
                    pc = to;
                }
            }
            Call(to) => {
                calls.push(pc);
                pc = to;
            }
            Return => pc = calls.pop().ok_or(Trap::MissingReturn)?,
            Load => {
                let address = data.pop().ok_or(Trap::Underflow)? as usize;
                data.push(u32::from(*memory.get(address).ok_or(Trap::Address)?));
            }
            Store => {
                let value =
                    u8::try_from(data.pop().ok_or(Trap::Underflow)?).map_err(|_| Trap::Byte)?;
                let address = data.pop().ok_or(Trap::Underflow)? as usize;
                *memory.get_mut(address).ok_or(Trap::Address)? = value;
            }
            Read => data.push(read().map_err(Trap::Io)?),
            Write => {
                let value =
                    u8::try_from(data.pop().ok_or(Trap::Underflow)?).map_err(|_| Trap::Byte)?;
                write(value).map_err(Trap::Io)?;
            }
        }
    }
    Err(Trap::Fuel)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn run(code: &[Op], fuel: u64) -> Result<Vec<u32>, Trap> {
        execute(code, fuel, &mut [], io::empty(), io::sink())
    }
    use Op::*;
    #[test]
    fn countdown_and_call() {
        let code = [
            Const(2),
            Dup,
            Zero(6),
            Const(1),
            Sub,
            Jump(1),
            Call(8),
            Halt,
            Drop,
            Const(42),
            Return,
        ];
        assert_eq!(run(&code, 18), Ok(vec![42]));
        assert_eq!(run(&code, 17), Err(Trap::Fuel));
        assert_eq!(run(&[Jump(0)], 100), Err(Trap::Fuel));
        assert_eq!(run(&[Halt], 0), Err(Trap::Fuel));
    }
    #[test]
    fn word_arithmetic() {
        for (op, a, b, out) in [
            (Add, u32::MAX, 1, 0),
            (Sub, 0, 1, u32::MAX),
            (Mul, 1 << 31, 2, 0),
            (Div, 7, 3, 2),
            (Rem, 7, 3, 1),
            (Lt, 1, 3, 1),
            (Eq, 7, 7, 1),
        ] {
            assert_eq!(run(&[Const(b), Const(a), Swap, op, Halt], 5), Ok(vec![out]));
        }
        for op in [Div, Rem] {
            assert_eq!(run(&[Const(3), Const(0), op], 3), Err(Trap::DivideByZero));
        }
    }
    #[test]
    fn bounded_stacks() {
        for op in [Drop, Dup, Swap, Zero(0), Add] {
            assert_eq!(run(&[op], 1), Err(Trap::Underflow));
        }
        assert_eq!(run(&[Return], 1), Err(Trap::MissingReturn));
        assert_eq!(run(&[Const(1)], 2), Err(Trap::End));
        assert_eq!(run(&[Call(0)], DEPTH as u64 + 1), Err(Trap::Overflow));
        assert_eq!(
            run(&[Const(1), Jump(0)], 2 * DEPTH as u64 + 1),
            Err(Trap::Overflow)
        );
    }
}

#[cfg(test)]
mod stream_tests {
    use super::*;
    use Op::*;

    #[test]
    fn binary_stream_and_eof() {
        let mut out = Vec::new();
        let code = [
            Read,
            Write,
            Const(1),
            Read,
            Store,
            Const(1),
            Load,
            Write,
            Read,
            Halt,
        ];
        let mut memory = [0; 2];
        let result = execute(&code, 10, &mut memory, &[0, 255][..], &mut out);
        assert_eq!(result, Ok(vec![u32::MAX]));
        assert_eq!(out, [0, 255]);
        assert_eq!(memory, [0, 255]);
    }

    #[test]
    fn invalid_access_preserves_memory() {
        let mut memory = [42];
        for (op, error) in [
            (vec![Const(1), Load], Trap::Address),
            (vec![Const(u32::MAX), Const(0), Store], Trap::Address),
            (vec![Const(0), Const(256), Store], Trap::Byte),
            (vec![Const(256), Write], Trap::Byte),
            (vec![Const(1), Write], Trap::Io(io::ErrorKind::WriteZero)),
        ] {
            assert_eq!(
                execute(&op, 4, &mut memory, io::empty(), &mut [][..]),
                Err(error)
            );
            assert_eq!(memory, [42]);
        }
    }

    #[test]
    fn read_error_is_distinct_from_eof() {
        struct Broken;
        impl Input for Broken {
            fn read(&mut self, _buf: &mut [u8]) -> io::Result<usize> {
                Err(io::ErrorKind::BrokenPipe.into())
            }
        }
        assert_eq!(
            execute(&[Read, Halt], 2, &mut [], Broken, io::sink()),
            Err(Trap::Io(io::ErrorKind::BrokenPipe))
        );
    }
}
