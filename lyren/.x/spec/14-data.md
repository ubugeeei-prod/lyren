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

Boolean operations use `∧`, `∨`, `^^` and `¬`. Express NAND and NOR by negating conjunction or disjunction. Fixed-width addition wraps. Use `checked.add` for a result, `overflowing.add` for an overflow flag or `saturating.add` to clamp.

The same three words before `.sub` and `.mul` bound `-` and `*`. On two operands of a fixed-width type `t` each form asks whether the exact result fits `t`. `checked` gives an `option t`, which is `none` when it does not. `overflowing` gives the flag alone, a `bool` that is `true` then. `saturating` gives a `t`, which is then the end of the range that the result passed: `saturating.sub (u8 3) 4` is 0 and `saturating.mul (i8 64) (-3)` is −128.

Use `&`, `|`, `^` and `~` for strict bit operations and `**` for power. Keep logical demand separate from bit selection. Vectorization must preserve the scalar contract, including overflow, evaluation of active lanes, strict floating order and tail bounds. See [resources](21-resources.md) for memory access.

## Approximation and mathematical evidence

Round literals directly to their destination. Strict binary32 and binary64 round after each operation, with nearest ties to even. Thus 16777217 rounds to 16777216 at `f32`. Preserve the sign of zero even in constant pools. Reciprocals can observe it. IEEE comparison with NaN differs from path reflexivity. A finite float converted back to a rational yields its stored binary value.

```lyren
let x        := f32 4097

let separate := x * x - 16785408

let fused    := fma x x (-16785408)
```

The exact product is 16785409. The separate result is zero and the fused result is one. A strict backend cannot silently contract, reassociate or reorder reductions. Relaxations require an explicit contract such as `fast f32`. See the [numeric profile](15-numeric.md).

Generate constants at the requested precision. Do not round through `f64`. Fixed decimal output respects the requested scale independent of sink. For a computable real, supply an approximation function from natural precision to rational and evidence that the absolute distance is at most `1 / (2 ** n)`. Erase the evidence after checking. Arbitrary mathematical reals need no such function. An algebraic FFT identity and a floating implementation error bound are separate obligations.

Library constructions carry their own laws. Complex numbers use the component arithmetic. Interval products must account for all endpoint sign combinations. Dual multiplication propagates the product rule. Forward and reverse differentiation must agree on the same polynomial. Symbolic multiplication constructs terms without evaluating free variables. Reject incompatible units and mismatched matrix dimensions. Multiplying a 2 by 3 matrix by a 3 by 5 matrix produces a 2 by 5 matrix.

## Text representations

- `char` holds one Unicode scalar. Reject surrogates and multi-scalar literals. An emoji can be one scalar encoded in four bytes. ASCII-restricted views reject non-ASCII data.
- `bytes` may contain any octet. It is the type `slice u8`, a shared loan of octets that knows how many they are, so it copies as `str` does and every rule on [slices](30-execution.md#indexing) holds for it. `str` borrows valid UTF-8. `string` owns storage. Borrow a literal without per-use allocation. Copying to mutable storage can allocate. A view cannot outlive its owner.
- Project UTF-8 to bytes without re-encoding. Validate the complete sequence before constructing a text view. Distinguish malformed source, invalid escapes and failed runtime decoding. Reject interior zeros when constructing a zero-terminated C string. Use separate OS path and native string boundaries.
- A literal without holes is a pattern. It matches a text with the same bytes, so `"é"` and `"\u{e9}"` are one pattern, and `"e\u{301}"` is another. It borrows the text to compare it, and a value beside it moves only if the whole pattern matches and its [guard](06-guards.md) holds. No list of literals takes every text, so a match on one needs a name or `_`.
- Reject `s[i]`. A byte range `s[i..j]` requires ordered in-bounds endpoints at scalar boundaries. Choose `byte_len`, `chars` or `graphemes` explicitly. Precomposed é has two bytes and one scalar. An e followed by combining acute has three bytes and two scalars. Both have one grapheme. Ordinary text comparison distinguishes them. Explicit `nfc` makes them equal. Identifier resolution applies NFC while retaining original spelling.

### Text operations

Use the [edition's Unicode profile](03-syntax.md) for runtime, compile
time, constant folding and editor previews. Profile 1 pins Unicode
17.0.0. The profile participates in table, artifact and proof identity.
Do not inherit host locale or operating system segmentation.

```lyren
let env.std.text.(byte_len, chars, graphemes, slice, cut)
let env.std.iter.(count)

let s        := "か\u{3099}"
let octets   := byte_len s
let scalars  := s |> chars     |> count
let clusters := s |> graphemes |> count

let base   := cut 0 3 s
let suffix := slice 3 6 s
```

The counts are 6, 2 and 1. Both ranges select whole scalars, yet both
split the same grapheme. Use the slices emitted by graphemes when a user
operation must keep each cluster together. A cluster count does not give
terminal width, glyph count or a safe cursor position in rendered text.

The following signatures extend the [operation families](43-operations.md#storage-text-and-services).
Import the allocation-free operations through `env.core.text`, the
provider-dependent extension through `env.alloc.text` or the same
bindings through `env.std.text`. All input text views retain their
original storage dependencies.

| Operation | Inputs | Result |
| --- | --- | --- |
| byte_len | ref str | index in constant time |
| as_bytes | ref str | shared slice of the same octets |
| boundary | index, ref str | decision for a scalar boundary in this view |
| cut | start, end, ref str, inferred range proof | ref str |
| equal | ref str, ref str | bool, exact octets |
| compare | ref str, ref str | ordering, lexicographic unsigned octets |
| is_nfc | ref str | bool, exact NFC check |
| canonical_equal | ref str, ref str | bool, canonical equivalence |
| nfc | ref str | normalized / alloc, fail oom |
| nfc_in | provider R, ref str | normalized in R / provider effects and failure |
| as_str | ref normalized | ref str |

### Views and evidence

Validate the entire supplied region under [RFC 3629](https://www.rfc-editor.org/rfc/rfc3629#section-4).
An isolated continuation, overlong form, surrogate encoding, scalar above
U+10FFFF or truncated final sequence fails at its first byte. Report the
lead offset even when a later byte establishes the error. Keep embedded
NUL, initial U+FEFF, noncharacters and original line endings. The source
lexer has its own BOM and recovery rules. A streaming decoder may carry
at most three unfinished bytes plus their origin across chunks. Only a
final close turns an otherwise valid incomplete prefix into truncation.
A contiguous borrowed result requires contiguous live backing storage.

For n bytes, boundary i holds at zero, n and each scalar start. At an
interior offset check that the octet is outside 0x80 through 0xBF.
Use view-relative half-open byte offsets throughout. Check `slice i j s`
and its range spelling in the following order, stopping at the first error.

1. If j exceeds n, report j.
2. If i exceeds j, report i.
3. Check i then j for a scalar boundary and report the failing offset.
4. Return a subview sharing the origin, advanced by i with length j minus i.

Even an empty interval must start at a boundary. No endpoint is clamped.
Compute differences only after ordering and bounds checks. Nested slices
use the new view as their origin for diagnostics. Validation and slicing
transfer no ownership. No safe mutation, relocation, reset or release
may invalidate a live view. A mutable byte edit must restore validity by
construction or return to the bytes domain until validation succeeds.

`cut i j s` takes the same terms and requires checked evidence of order,
bounds and both endpoints. Infer it from literals, successful decisions
and iterator boundaries. An unknown obligation rejects the call. Use
slice for runtime failure. A proof names the exact view, offsets and live
revision. Equal lengths, addresses or normalized spellings cannot transfer
it. Rebase by checked offset arithmetic through a known subview. Erase
proofs and redundant checks after verification. No mandatory revision
word, scalar index, allocation or UTF-8 rescan accompanies a cut.

### Literal ownership

A text literal with no holes defaults to `str` over immutable program
storage. This also applies to empty, raw and multiline literals. A known
`string` expectation at construction instead builds an owner. Binding a
literal fixes its type before later uses. Never promote a named view to
an owner implicitly. A hole makes the result a `string`, even for a
single hole or a folded expression. Preserve the type after folding.

Use `string.copy : str -> string / alloc, fail oom` for independent
ownership. Copy an owner with `string.copy (string.view s)`. An owned
literal or interpolation accounts for the same possible construction
effects. Elide a request only under the ordinary allocation contract.

The standard log operation, text patterns, comparisons and rendering a
hole read an owner by shared loan. End the loan after the read. A buffered
logger must consume the bytes or secure its own storage before returning.
An explicit consuming call inside a hole still consumes. Returning,
passing by value, capturing by move and extracting a field follow
[copying](21-resources.md#copying) after generic instantiation.

### Operations of the prelude

Six operations need no import. They are total and allocate nothing, and the
library's operations on texts are written with them. A value of type `str` is a
loan already, so they take it as it is, and the text comes last, for a pipeline.
Offsets and lengths have the index type.

| Operation | Type | Answer |
| --- | --- | --- |
| str.len | `str -> index` | the bytes of the text, in constant time |
| str.get | `index -> str -> option u8` | the byte at an offset, or `none` past the last one |
| str.slice | `index -> index -> str -> result str index` | the part between two offsets, or the offset that breaks the first of the rules above |
| str.bytes | `str -> bytes` | the octets of the text, in constant time |
| str.from_utf8 | `bytes -> result str index` | the same octets as a text, or the offset where they stop being UTF-8, as [above](#views-and-evidence) |
| string.view | `ref string -> str` | the same text as a loan of its owner |

Two values of type `str`, or two of type `string`, are equal, and ordered by `<`,
`<=`, `>` and `>=`, as [exact equality and compare](#comparison-and-normalization)
say. An equality is a proposition that a guard or `decide_bool` decides. A literal
beside a `str` is a `str`, on either side of the operator. A `str` beside a `string`
is a type error.

`str.get 0 s` reads a byte, and [bracket indexing](30-execution.md#indexing) of a
text stays rejected. No operation lends an owned `string` where a `str` is
needed unless the program says so with `string.view`. A `str` that one of them
gives lives no longer than the text or the octets it was read from. A local or a declaration
named `str` or `string` hides the operations as it hides the type.

### Traversal and chunking

Chars emits Unicode scalars. Graphemes emits nonempty borrowed subviews
under the [default extended rules of UAX 29](https://www.unicode.org/reports/tr29/tr29-47.html#Grapheme_Cluster_Boundaries).
Both cover the input in order, preserving exact octets. Empty input
emits nothing. Each grapheme view borrows the original stable text and
may coexist with later views. A recycling buffer instead requires the
[lending protocol](43-operations.md#one-traversal-protocol) or an explicit copy.

A fresh traversal treats its view as a complete text. A chunk boundary
within one traversal has no such meaning. Preserve CR/LF, Hangul, Indic
linker context, pictographic joiner context and regional indicator
parity. Never emit an unfinished cluster merely because a chunk ended.
A cluster may have unbounded byte length. A streaming producer unable
to retain its backing must offer fragments or request explicit storage.
A parallel split needs a proved break with sufficient incoming state,
or a summary and reconciliation step equivalent to sequential scanning.
For example three regional indicators group as two then one. Starting a
new traversal at the second groups the last two together.

### Comparison and normalization

Exact equality compares lengths and octets. Compare uses the first
different unsigned octet, with a proper prefix ordered first. An exact
key hashes the same octets. No implicit normalization, case folding,
locale collation or trailing zero handling. Canonical equality compares
the NFC sequences under [UAX 15](https://www.unicode.org/reports/tr15/).
Its key dictionary hashes that same canonical form. A proof of canonical
equivalence cannot replace a Path between the original byte sequences
or authorize sharing offsets. Keep dictionary identity in lookup and
optimization. Compatibility folding and case folding require separate
named operations.

Preserve equal combining classes in stable order, apply composition
blocking and include algorithmic Hangul composition. A quick check
returning Maybe must be resolved before making a Boolean decision.
Allocation-free tests may revisit immutable input to handle unbounded
combining sequences. Do not promise a constant buffer and a single pass
for arbitrary normalization. Never insert separators or truncate marks.

A normalized result carries NFC evidence and either a source loan or an
owned string. If already NFC, return the original view without a provider
request. Otherwise construct a complete owned result, discharging scratch
and partial output on failure. The caller retains its input. The joined
result type conservatively retains the loan until the owned alternative
is established. Charge provider effects unless the borrowing path is
proved. Appending two NFC texts can create a new composition, as with
`"か"` and `"\u{3099}"`. Recheck the join with sufficient context or
invalidate the evidence. No fixed lookbehind suffices in general.

A byte fast path must preserve the first error offset and avoid
overreads at every tail. ASCII suffices for scalar counting and NFC,
but CR followed by LF still forms one grapheme. Link the normalization
and segmentation tables only for reachable operations. Their production
acceptance requires the pinned [normalization vectors](https://www.unicode.org/Public/17.0.0/ucd/NormalizationTest.txt)
and [break vectors](https://www.unicode.org/Public/17.0.0/ucd/auxiliary/GraphemeBreakTest.txt).
The [bounded model](../tests/models.md#grapheme-model) covers a smaller
alphabet and makes no claim of complete Unicode conformance.

## Quotation and interpolation

Decode `\u{1f600}` as a scalar and `\xff` in bytes as one octet. Reject unknown ordinary escapes. Empty quotes produce empty text. `raw` preserves backslashes and interpolation markers. Multiline quotes preserve interior line breaks and strip the closing delimiter's indentation, retaining relative indentation. Four quotes can enclose three consecutive quotes. Retain source spans through decoding.

```lyren
let price := "x=${1.5 |> fixed 2}"

let query := sql "select ${id}"
```

Parse holes as expressions with ordinary inference, including nested strings. Preserve fragment order and separators. Combine static fragments at compile time. A writer may render into bounded storage without creating an intermediate owned string. SQL interpolation carries values as parameters separate from syntax. See [lexical profiles and expansion contracts][lex].

[lex]: https://github.com/ubugeeei-prod/lyren/issues/77
