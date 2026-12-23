# Numbers and text

[13 · Independent proof solver](13-solver.md) · [Contents](README.md) · [15 · Numeric profile 1](15-numeric.md)

[Specification](README.md) · Book pp. 38, 45, 78–79, 290–294 · R096–R141, R189–R228

## Literal elaboration

Parse the sign-sensitive value before checking the destination range. Retain the spelling separately for edits. A numeral supplies an exact coefficient, radix and exponent until the destination is chosen. Hexadecimal `0x1.8p+1` denotes 24 times two to the power −3, hence 3. Decimal `1.25e-2` denotes 1/80. A range `0..10` has no fractional part. Reject token suffixes such as `42u32`. Use `u32 42` or an expected type. Accept `-128` at `i8` and reject positive 128 there. Never truncate an out-of-range literal.

Solve constraints before defaulting. Unconstrained whole numbers default to arbitrary precision integers and unconstrained decimals to `rational`. A generalizable pure `1 / 3` can instantiate independently at exact and floating types. A resolved rational needs explicit approximation. A resolved machine type cannot silently widen. A type-directed constructor such as `uint 64 3` selects the width and checks the value. The short name `u64` denotes that specialization. Use target index width for indexing and explicit widths for persistent data. Cross-compilation must never substitute the host width.

## Arithmetic

Apply [operation preconditions](30-execution.md#operation-preconditions)
to shifts and explicit range-restricted conversions. Range checking never
permits implicit narrowing or changes an explicitly wrapping operation.

See the [division contract](16-division.md) for stage boundaries, signed overflow and proof-directed failure handling.

| Expression or condition | Required observation |
| --- | --- |
| `u8 255 + 1` | Zero. Unsigned operations reduce modulo two to the width. |
| `div (-7) 3` and `mod (-7) 3` | −3 and 2. Round the quotient down. |
| `quot (-7) 3` and `rem (-7) 3` | −2 and −1. Truncate toward zero. |
| Minimum `i8` divided by −1 | −128 at that width. |
| `/` on resolved integers | Reject in full Lyren. [S0 revision 7](s0/) has a distinct unsigned instruction [#64](https://github.com/ubugeeei-prod/lyren/issues/64). |
| `0.1 + 0.2` | 3/10 at `rational` and 0.30000000000000004 at `f64`. |
| Fixed-width shift by the width | Reject a known invalid count. Require a bound or a check for dynamic input. |

Keep these results across optimization levels and `comptime`. For both integer division pairs, reconstruct the dividend from quotient, divisor and remainder in the applicable arithmetic. Reject a statically zero rational denominator. Keep a possible failure for a dynamic exact divisor until nonzero evidence is available. IEEE division follows floating rules. Normalize rational values to coprime numerator and positive denominator. An immediate integer sum and rational normalization whose intermediates fit the immediate representation need no heap. Account for possible storage growth in arbitrary precision operations.

Boolean operations use `&&`, `||`, `^^` and `!`. Express NAND and NOR by negating conjunction or disjunction. Fixed-width addition wraps. Use `checked.add` for a result, `overflowing.add` for an overflow flag or `saturating.add` to clamp.

Use `&`, `|`, `^` and `~` for strict bit operations and `**` for power. Keep logical demand separate from bit selection. Vectorization must preserve the scalar contract, including overflow, evaluation of active lanes, strict floating order and tail bounds. See [resources](21-resources.md) for memory access.

## Approximation and mathematical evidence

Round literals directly to their destination. Strict binary32 and binary64 round after each operation, with nearest ties to even. Thus 16777217 rounds to 16777216 at `f32`. Preserve the sign of zero even in constant pools. Reciprocals can observe it. IEEE comparison with NaN differs from path reflexivity. A finite float converted back to a rational yields its stored binary value.

```lr
let x = f32 4097

let separate = x * x - 16785408

let fused = fma x x (-16785408)
```

The exact product is 16785409. The separate result is zero and the fused result is one. A strict backend cannot silently contract, reassociate or reorder reductions. Relaxations require an explicit contract such as `fast f32`. See the [numeric profile](15-numeric.md).

Generate constants at the requested precision. Do not round through `f64`. Fixed decimal output respects the requested scale independent of sink. For a computable real, supply an approximation function from natural precision to rational and evidence that the absolute distance is at most `1 / (2 ** n)`. Erase the evidence after checking. Arbitrary mathematical reals need no such function. An algebraic FFT identity and a floating implementation error bound are separate obligations.

Library constructions carry their own laws. Complex numbers use the component arithmetic. Interval products must account for all endpoint sign combinations. Dual multiplication propagates the product rule. Forward and reverse differentiation must agree on the same polynomial. Symbolic multiplication constructs terms without evaluating free variables. Reject incompatible units and mismatched matrix dimensions. Multiplying a 2 by 3 matrix by a 3 by 5 matrix produces a 2 by 5 matrix.

## Text representations

- `char` holds one Unicode scalar. Reject surrogates and multi-scalar literals. An emoji can be one scalar encoded in four bytes. ASCII-restricted views reject non-ASCII data.
- `bytes` may contain any octet. `str` borrows valid UTF-8. `string` owns storage. Borrow a literal without per-use allocation. Copying to mutable storage can allocate. A view cannot outlive its owner.
- Project UTF-8 to bytes without re-encoding. Validate the complete sequence before constructing a text view. Distinguish malformed source, invalid escapes and failed runtime decoding. Reject interior zeros when constructing a zero-terminated C string. Use separate OS path and native string boundaries.
- Reject `s[i]`. A byte range `s[i..j]` requires ordered in-bounds endpoints at scalar boundaries. Choose `byte_len`, `chars` or `graphemes` explicitly. Precomposed é has two bytes and one scalar. An e followed by combining acute has three bytes and two scalars. Both have one grapheme. Ordinary text comparison distinguishes them. Explicit `nfc` makes them equal. Identifier resolution applies NFC while retaining original spelling.

## Quotation and interpolation

Decode `\u{1f600}` as a scalar and `\xff` in bytes as one octet. Reject unknown ordinary escapes. Empty quotes produce empty text. `raw` preserves backslashes and interpolation markers. Multiline quotes preserve interior line breaks and strip the closing delimiter's indentation, retaining relative indentation. Four quotes can enclose three consecutive quotes. Retain source spans through decoding.

```lr
let price = "x=${1.5 |> fixed 2}"

let query = sql "select ${id}"
```

Parse holes as expressions with ordinary inference, including nested strings. Preserve fragment order and separators. Combine static fragments at compile time. A writer may render into bounded storage without creating an intermediate owned string. SQL interpolation carries values as parameters separate from syntax. See [lexical profiles and expansion contracts][lex].

[lex]: https://github.com/ubugeeei-prod/lyren/issues/77
