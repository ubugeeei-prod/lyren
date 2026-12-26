# Numeric profile 1

[14 · Numbers and text](14-data.md) · [Contents](README.md) · [16 · Integer division](16-division.md)

Width is a checked natural index. Admit fixed signed and unsigned widths
1 through 65535 inclusive. Zero is not a storage type. Use unit for no
payload. A generic fixed width carries a proof of both bounds. Exact int,
nat and rational have no fixed mathematical ceiling. Use arbitrary
precision for literal checking before range conversion. Failure to fit a
compiler budget is inconclusive, never silent wrapping. Store fixed
integers in the least whole number of bytes, little-endian on the initial
targets. Unused high bits are zero on serialization. Interpret signed
values by two's complement at the declared width. No portable C ABI for
odd widths. See [division](16-division.md) for exceptional cases.

## Floating semantics

Use binary16, binary32, binary64 and binary128 with exponent/fraction
widths 5/10, 8/23, 11/52 and 15/112. No host extended precision.
A target may supply software operations with the same observations.
Reject a requested format when the target cannot realize its reachable
operations within the chosen profile. BF16 and target-specific tensor
formats require an explicit library contract and no implicit conversions.

Parse the source as an exact signed rational including a separate sign
for literal zero. Convert directly once to the expected destination.
Use nearest with ties to even by default. Explicit rounding operations
also offer nearest ties away, toward zero, toward negative infinity and
toward positive infinity. Each operation takes its mode explicitly.
No ambient rounding state. Integer conversions reject nonfinite values
and check bounds after explicit rounding. Fallible dynamic conversions
return an error. Exact finite float-to-rational conversion loses the zero
sign by design. Preserve the original bits for representation queries.

A number and its bits are two values that `bits` joins. `bits.u64 x` is the
word that holds the `f64` `x`, and `bits.f64 n` the number that the word `n`
holds. `bits.u32` and `bits.f32` do the same with 32 bits. Both directions are
total and pure, and they invert each other, for a NaN too.

Retain subnormals. Round overflow to infinity or maximal finite according
to direction and sign. Strict arithmetic producing NaN returns positive
quiet NaN with only the high fraction bit set. Raw loads, stores, bit
copies and reinterpretation preserve all payloads and signs. A bitwise
sign operation changes only its specified bits. Numeric comparison is
unordered on NaN. Keep path equality separate. No ambient exception flags
or traps. Explicit checked operations report invalid, division by zero,
overflow, underflow and inexact as applicable, testing tininess after
rounding, with underflow only for tiny inexact results.

Strict mode forbids reassociation and implicit contraction. Explicit fma
rounds once. The fast profile permits only contraction of a single-use
multiply into its immediately consuming add of the same binary format,
with no observed intermediate, checked flags or effect boundary. No
reordering, reciprocal substitution, flushing or assumption of finite
inputs. Proofs about fast results must cover both permitted outcomes.
Record contraction decisions for reproducibility.

## Decimal and storage

Use exact rational defaults for fractional syntax. The fixed decimal
library form decimal p s represents a signed coefficient c times 10^(-s),
1 <= p <= 38, 0 <= s <= p and abs(c) < 10^p. No NaN or signed zero.
Use an exact intermediate and one explicit rounding at the requested
scale. Reject implicit loss of precision. Check coefficient overflow
after rounding. Do not identify fixed decimal with IEEE decimal floating
point. The latter is outside this profile.

In no_alloc admit fixed storage, compile-time materialization or a proven
bound on all scratch and result sizes. Reject possible dynamic growth,
including intermediate growth before rational normalization. Explicit
bounded operations on caller storage can return capacity failure without
allocating. No transparent heap fallback or wrapping exact arithmetic.

## One module for each type

All that a type of numbers can do stands in the module with its name under env.std.num,
as `u32.gcd` and `f64.scale`. An operation of several types has a
[general name](18-interfaces.md#one-operation-one-name) as well. Beside the
[integer operations](43-operations.md#integers) T has these, where T is one of the eight
integer types and f64, unless the table says less:

| Path | Inputs | Result | Types |
| --- | --- | --- | --- |
| num.T.count_ones | T | u32 | without a sign |
| num.T.width | T | u32, the bits that the number needs | without a sign |
| num.T.leading_zeros, trailing_zeros | T | u32, the width of T for zero | without a sign |
| num.T.rotate_left, rotate_right | u32, T | T | without a sign |
| num.T.reverse_bits, reverse_bytes | T | T | without a sign |
| num.T.parse | str | result T problem | all |
| num.T.bytes_le, bytes_be | T | array of its octets | all |
| num.T.of_bytes_le, of_bytes_be | array of its octets | T | all |

`u32.leading_zeros 40` is 26 and `u64.leading_zeros 40` is 58. `f64.parse` gives the
nearest number, and the even one of two. `f64.bytes_le 1.5` is
`[0, 0, 0, 0, 0, 0, 248, 63]`. The hole of `"${n}"` writes the digits of a number, so no
function is needed for that.

## Shifts and numeric conversions

After the [count check](30-execution.md#operation-preconditions), right
shift fills with the sign bit for signed widths and zero otherwise.
Thus -3 shifted right by one is -2. For logical shift reinterpret the
bits at the same unsigned width first. Left shift discards high bits and
fills with zeros at either signedness. Count zero is identity even at
width one. Never mask an invalid count.

Use the destination's module under `env.std.num`. A bare conversion from
a typed integer to a float requires exact coverage of the source type
including exponent range. For p significant bits this permits unsigned
widths through p and signed widths through p + 1 when the extremes fit.
A literal is checked directly. Floating widening is direct, preserving
signed zero and infinities. Numeric NaNs follow the arithmetic rule.
Use `T.round x` for a possibly inexact integer-to-float or float-to-float
conversion, nearest with ties to even, once at T, with overflow to the
signed infinity. No intermediate f64 step.

For an integer destination use `T.trunc`, `T.floor`, `T.ceil` or
`T.nearest` (ties to even). Round first, then require finiteness and
range, with `fail out_of_range` on an unresolved check. Both zeros give
zero. No implicit truncation. A constant known to violate a precondition
uses the same static rejection as other checked operations.

## Exact numbers at run time

Keep nat and int exact on every backend. Their value semantics permit
repeated uses. A copy must not duplicate a release duty or require a
hidden allocation. Borrow immutable digits for reads, transfer at last
use and account for independent escaping materializations explicitly.
Represent a bounded value inline when its range supplies a fixed layout.
Check every intermediate and every live copy, including a result that
outlives an input. A small final answer alone proves no storage bound.

At runtime infer `alloc, fail oom` wherever construction, arithmetic or
materialization may request dynamic digits. Use the active provider,
clean up partial results on failure and never wrap or silently switch
providers. In a no-allocation context require a proved request-free
path, including scratch space. Reject a written pure signature if a
request remains possible. A generic contract cannot be narrowed from
one small call. Erased arithmetic and mathematical conversion have no
runtime storage effect. A compiler budget limit establishes no equation.
