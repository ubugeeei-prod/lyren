# Named operators in the next-dialect checker

What the [checker](README.md) asks of an operator that `(_ - _)` names, beside
the [other rules](rules.md). [parse.lyr](parse.lyr) reads the name and
[operators.lyr](operators.lyr) checks it.
[INF.OP](../.x/tests/inference/operators/names.lyr) and
[Suite 45](../../tests/compiler/judgments/) show the rules.

`(_ - _)` names the subtraction with both inputs open, as
[chapter 02](../.x/spec/02-language.md#operators-as-functions) says. The
parse filter makes it the clause `| x y -> x - y`, which keeps the operator as
its detail, so a signature types it like any other clause. An input is named by
the source from its hole to the closing parenthesis, `_ - _)` or `_)`, which no
unit can spell and which starts where a message about the input belongs. More
parentheses around the name change nothing, but braces do not name an operator.

With both inputs `(_ - _) x y` is `x - y`, for every operator. With one,
`(_ - _) (u8 7)` is the function `u8 -> u8` that subtracts its input from 7:
the operand gives the type of both, and a numeral leaves it open.
`y |> (_ - _) x` is `x - y` too, but `y` runs first. A product as the first
input is a type error at the operator.

One operand is enough for the operators that compute a number from two of one
type or order them. For `∧`, `∨`, `<<` and `>>` it is unsupported, since the
first two delay their second input and a shift needs its count. So are more
than two inputs, and `(_ - _)` where no signature types it, as an argument or
a value.

`(_ ∧ _)` and `(_ ∨ _)` are unsupported under a signature too:
`bool -> bool -> bool` runs both inputs before the call, while the operator
keeps the delay when it is saved.

`(_ = _)`, `(_ → _)` and `(_ |> _)` name nothing, since these keep their own
judgments, and neither does `(_ - 1)`: a lone `_` is an unknown name there.

In a type a call of an operator is unsupported, also `(_ / _) u8 log`, which
names no effects. The parse filter makes it an infix expression, which starts
before its operands. That tells it from the type `u8 / log`.

## Faulty operands

An operator reports a mismatch at the operand, past its parentheses, so
`u8 1 + (u16 2)` is a type error at `u16 2` and `true ∧ (u8 1)` one at `u8 1`.
So does one with a name, as `checked.add` and `bits.equal`. The call of a
function and the conditions of a guard report theirs at the parenthesis.
