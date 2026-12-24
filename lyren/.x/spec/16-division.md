# Integer division

[15 · Numeric profile 1](15-numeric.md) · [Contents](README.md) · [17 · Modules and library contracts](17-library.md)

This resolves [#64](https://github.com/ubugeeei-prod/lyren/issues/64)
for [S0](s0/) and the [full language](14-data.md).
The compilation unit selects its dialect before parsing. Never infer the
dialect from a token, operand type, file location or failed check.

## Arithmetic

For integers x and nonzero y, compute both pairs in the mathematical
integers before encoding the results.

| Pair | Quotient q | Remainder r |
| --- | --- | --- |
| div, mod | floor of x / y | x − qy, zero or the sign of y |
| quot, rem | truncate x / y toward zero | x − qy, zero or the sign of x |

Both satisfy abs(r) < abs(y). For (7, −3) the pairs are (−3, −2) and
(−2, 1). Unsigned operands give identical pairs. No implicit widening or
mixed-sign conversion occurs. In particular, computing floor by adjusting
a truncating quotient requires a nonzero remainder and opposite operand
signs.

Fixed-width results wrap to their original width. Signed minimum divided
by −1 gives minimum and remainder zero for both pairs. Reconstruction
then holds modulo the width's power of two. A theorem in mathematical
integers about the decoded quotient must exclude that overflow or widen
first. Lowering must avoid a trapping machine division or an undefined
intermediate even when only the remainder is requested.

## Failure and evidence

S0 revision 7 uses unsigned u32 slash and percent for truncating quotient
and remainder. Either traps on an evaluated zero divisor. An unselected
arm never traps. Keep the seed and its sources on their declared stage.

The following rules specialize [operation preconditions](30-execution.md#operation-preconditions).
In full Lyren use div, mod, quot and rem. Reject built-in slash and percent
on resolved integers. Keep [exact and IEEE division](14-data.md)
separate. Do not default an unresolved fraction to integer division.

- Reject a divisor definitionally equal to zero at checking time for
  integer and rational division. This includes a transparent pure zero.
  Checking covers every arm. Optimization cannot introduce a new source
  error by discovering a runtime zero later.
- A checked nonzero witness discharges the zero obligation. Include
  branch evidence after excluding zero. Bind both operands once, in source
  order. Evidence must describe the exact divisor value, never an earlier
  load of a mutable place. Emit no redundant zero test. Keep any required
  signed overflow handling and unrelated effects.
- Otherwise infer the ordinary failure effect `fail zero_divisor`. Check
  once before the operation. A runtime zero requests that failure.
  [attempt](21-resources.md) can capture it. A pure boundary
  must discharge or handle it. Failed search supplies no evidence.
  At comptime an unhandled failure prevents producing a constant.
  A runtime guard cannot prove a theorem by conversion.

## Bootstrap transition

Use an internal build-stage boundary. Ship no compatibility switch.
Port known S0 arithmetic sites to quot and rem on u32. Where the seed
relied on a trap, retain an explicit failure boundary or prove nonzero.
Resolve names hygienically and preserve operand grouping, evaluation
order and source spans. Do not rewrite comments, strings, effect rows
or full-language fractions. A textual replacement is insufficient.
Compare [decimal emission](../../../tests/bootstrap/c0/decimal.lyr) byte
for byte before replacing a bootstrap input. The
[migrated emitter](../tests/division/README.md#migrated-emitter) divides by
checked words, and its suite makes this comparison.

## Acceptance

[Cases](../tests/division.jsonl) use independent inputs. S0 expressions
run inside a u32 entry point writing one byte. Pair rows supply decimal
operands and expect [div, mod, quot, rem] in that order. Scenario rows
give a typed context and semantic observation. Check all four operations
where the context says integer operation. Compare folded and runtime
values at every optimization level. [Programs](../tests/division/) run many
of the rows in S0. In the next dialect the
[quotients](../tests/evaluation/numbers/quotients.lyr) check the operations and
their failure effect. The [checker](../../elaborate/rules.md) says which
evidence it reads.
Exhaust all i8 and u8 pairs against the mathematical definition, checking
every zero divisor separately. Diagnostic spelling is irrelevant.
