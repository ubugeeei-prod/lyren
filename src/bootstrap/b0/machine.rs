use crate::image::Op;

const DEPTH: usize = 4096;

#[derive(Debug, PartialEq, Eq)]
pub enum Trap {
    End,
    Fuel,
    Underflow,
    Overflow,
    DivideByZero,
    MissingReturn,
    Unsupported,
}

pub fn run(code: &[Op], fuel: u64) -> Result<Vec<u32>, Trap> {
    use Op::*;
    let mut data = Vec::new();
    let mut calls = Vec::new();
    let mut pc = 0;
    for _ in 0..fuel {
        let op = *code.get(pc).ok_or(Trap::End)?;
        pc += 1;
        match op {
            Halt => return Ok(data),
            Const(n) => data.push(n),
            Drop => {
                data.pop().ok_or(Trap::Underflow)?;
            }
            Dup => data.push(*data.last().ok_or(Trap::Underflow)?),
            Swap => {
                let n = data.len();
                if n < 2 {
                    return Err(Trap::Underflow);
                }
                data.swap(n - 1, n - 2);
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
            Load | Store | Read | Write => return Err(Trap::Unsupported),
        }
        if data.len() > DEPTH || calls.len() > DEPTH {
            return Err(Trap::Overflow);
        }
    }
    Err(Trap::Fuel)
}

#[cfg(test)]
mod tests {
    use super::*;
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
