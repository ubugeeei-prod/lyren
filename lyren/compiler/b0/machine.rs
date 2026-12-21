use crate::image::Op;

pub const DEPTH: usize = 4096;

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
