# Vectors and masks in the Lyren checker

What the [checker](README.md) asks of fixed-width vectors, beside the
[other rules](rules.md). [lane_words.lyr](lane_words.lyr) knows the names of the
operations and [lanes.lyr](lanes.lyr) checks them. The evaluator runs them
[lane by lane](../interpret/operators.md#lanes), and
[`next_coda`](../coda/README.md#vectors-of-lanes) makes instructions on whole vectors of
them.

`simd t n` is a value of `n` lanes of the scalar `t`, and both are part of the
type. The growable `vector t` of [chapter 43](../.x/spec/43-operations.md) is
another type. A lane is an integer of 8, 16, 32, 64 or 128 bits or a floating
number, and the count is a positive decimal numeral. Every other scalar, a
count of zero and one that a letter names are unsupported. `let quad := simd f32 4`
gives such a type another name, as for [other types](fragment.md).

| Form | Rule | Source |
| --- | --- | --- |
| `simd.splat n x` | Repeat `x` in all `n` lanes. See [how a numeral gets its type](#splatted-numerals) | `simd.splat 16 key` in the book |
| `v + w`, `v - w`, `v * w` | Two vectors of one type give a third, and each lane is what the operator gives two scalars. Integers wrap | R085 |
| `v & w`, `v \| w`, `v ^ w` | Two integer vectors of one type give that type. Masks use `simd.and` and `simd.or` | [chapter 35](../.x/spec/35-abi.md#lane-operations) |
| `v << n`, `v >> n` | Shift each integer lane by the same count, which must be below the width of a lane: a numeral that is not is refused, and another count needs a proof or fails with `invalid_shift`. A signed right shift copies the sign bit | [chapter 35](../.x/spec/35-abi.md#integer-lane-shifts) |
| `v / w` | The same for floating lanes. Integers have no `/` in a lane either | R085, R127 |
| `simd.min v w`, `simd.max v w` | In each lane that of `w` if it is less, or greater, than that of `v`, and else that of `v`. So if one of the two is a NaN, or if they are `0` and `-0`, the lane is that of `v` | this page |
| `simd.sqrt v` | The root of each floating lane, rounded once. That of a number below zero is a NaN | this page |
| `simd.eq v w` | A mask of `n` lanes, for integers | the book |
| `simd.lt_u v w` | The same for unsigned integers | the book |
| `simd.lt v w`, `simd.le v w` | A mask, as `<` and `<=` on two scalars, for all numbers. A NaN gives `false` | this page |
| `simd.or m k`, `simd.and m k` | A mask, true where one of two masks of `n` lanes is, or where both are | the book, this page |
| `simd.any m`, `simd.all m` | A `bool`: whether a lane of the mask is true, or each | this page |
| `simd.bitmask m` | A `u32` for up to 32 mask lanes, lane zero in the low bit | [chapter 35](../.x/spec/35-abi.md#packing-a-mask) |
| `simd.lane k v` | Lane `k` as one scalar, for a decimal numeral below `n` | this page |
| `simd.shuffle (k, ...) v w` | A vector with as many lanes as the tuple has numerals. Each names a lane of `v`, from 0 to `n - 1`, or one of `w` behind them, up to `2 * n - 1` | this page |
| `simd.bits v`, `simd.from_bits v` | The lanes of a `simd f32 n` as a `simd u32 n` with the same bits, of an `f64` as `u64`, and back | this page |
| `simd.lanes t v` | The bits of a `simd s n` as lanes of `t`, as many as fill them: `simd.lanes u32 v` of a `simd u8 16` is a `simd u32 4`. Lane zero of either has the lowest bits | [Lanes of another width](#lanes-of-another-width) |
| `simd.of_bytes_le v`, `simd.of_bytes_be v` | The octets of a `simd u8 (k * n)` as a `simd t n`, where `t` is an integer of `k` octets. Lane `i` takes the octets from `k * i` on, in `_le` the lowest first and in `_be` the highest. The expected type or a later use tells `t` | [chapter 35](../.x/spec/35-abi.md#byte-order-of-lanes) |
| `simd.bytes_le v`, `simd.bytes_be v` | The octets of a `simd t n` in the same order | [chapter 35](../.x/spec/35-abi.md#byte-order-of-lanes) |
| `simd.load xs`, `simd.load_unaligned xs` | For a `slice t n` or a loan of one a `simd t n` whose lane `i` is `xs[i]`. It reads those `n` elements and nothing else | chapter 43, the book |
| `simd.store v xs` | Writes lane `i` of a `simd t n` to `xs[i]`, for a `mut (slice t n)`, and gives `()` | chapter 43 |
| `simd.count_true m` | How many lanes of a mask are true, a `nat` | the book |
| `select_lanes m v w` | Lane by lane `v` where `m` is true and `w` elsewhere, for a mask and two vectors of `n` lanes | R086 |

The rows that name this page have no source in the book or in a chapter before
[chapter 43](../.x/spec/43-operations.md) took them over. The two-body examples in
[physics](../examples/realworld/physics/README.md) need each of them.

Lane counts or scalars that differ are a type error at the later operand, and
so is a number beside a vector. So is a lane that the vector does not have. `simd (fast f32) 2` and `simd f32 2` differ as
`fast f32` and `f32` [do](rules.md). No chapter writes the type of a mask, so only
an expression has it. Vectors and masks copy and need no effect.

Rule R086 does not say which vector a true lane takes. The checker and the
evaluator follow the select that the [crosswalk](../.x/spec/20-std-crosswalk.md)
maps from Rust, where it is the first.

## Rotating integer lanes

For an unsigned vector `v` with 32-bit lanes and a count `n` from 1 to 31, rotate
right with `((v >> n) | (v << (32 - n)))`. Exchange the shift directions to rotate
left. Each shift needs a count below 32, as [chapter 35](../.x/spec/35-abi.md#integer-lane-shifts)
says. A literal count in that range passes without a check and gives one shift
instruction for each register. For a count that is no literal, a rotation by zero
would shift by 32, which the program has to exclude, as for a
[scalar rotation](../.x/tests/evaluation/numbers/shifts.lyr). Bind an effectful input
or count once before using it twice.
[RUN.LANE.078](../.x/tests/evaluation/lanes/bits.lyr) rotates by 16, 12, 8 and 7 and
checks all eight lanes after one BLAKE3 G round.

## Lanes of another width

A hash reads words from bytes. `simd.lanes u32 (simd.load xs[i..i + 16])` takes sixteen bytes
of a `slice u8` with one load and gives the four words that `xs[i] | xs[i + 1] << 8 | ...`
would give. The order is part of the language and not of the processor: the first narrow
lane holds the lowest bits of the first wide one, on each target. It costs no instruction.

The first argument names the scalar, as in `stack.array u32 256`, so no annotation is
needed, and the count follows from the size. Both scalars are integers of 8, 16, 32 or 64
bits or a strict `f32` or `f64`. Any other is unsupported, and a vector whose bits do not
fill whole lanes of the new scalar is a type error. `simd.bits` and `simd.from_bits` stay
the short forms for lanes of one width.

## Loads and stores

The evidence that a load or a store stays inside its owner is the length in the type
of the [slice](slices.md), so a slice that hides its length is unsupported and a
range past the end is a type error. A block at a running place is `xs[i..i + 16]`,
whose length is 16, after a guard that proves its end, as `i < slice.len xs ∧ 16 ≤
slice.len xs - i`, or where the row allows `fail bounds`. `simd.store` is a call that borrows its slice alone: loans of the
same elements end, a shared slice is a type error, and a write through a loan of the
caller has the state of its region.

[Chapter 35](../.x/spec/35-abi.md#portable-lane-access) asks for the alignment of the
element alone, which a slice promises, and for no separate unaligned operation. So
`simd.load` takes what `simd.load_unaligned` does, and code for either load or for the
store must not assume more.

A block of octets becomes wider lanes without a copy. This reads 32 octets at once and
gives eight words, in two loads of 128 bits or one of 256.

```lyren
let block : ref (slice u8 32) -> simd u32 8 :=
  | xs -> simd.of_bytes_le (simd.load xs)
```

No load or store takes a mask. A loop over a slice of any length takes whole blocks
behind the guard above and the elements behind the last block one by one, as
[chapter 43](../.x/spec/43-operations.md#partition-parallel-execution-and-simd) says. If
the rest has a known length, a shorter vector such as `simd u8 3` reads just that.

`simd.count_true` gives a `nat` because the book adds it to a count that ends as
the result of `iter.count`, which chapter 43 types as a `nat`.

## Splatted numerals

For `v : simd u8 2`, the sum `v + simd.splat 2 1` checks the numeral `1` as a
`u8`. Parentheses keep that context. The checker rejects `256` because it exceeds
the range of `u8`. An input with a type of its own keeps that type, so
`v + simd.splat 2 (u16 1)` fails even though the value fits.

A lone `simd.splat 2 1` gives no lane type. Write `simd.splat 2 (u8 1)` to supply
one. See [RUN.LANE.133–135](../.x/tests/evaluation/lanes/vectors.lyr).

## Where vectors run

One source with vectors serves every target that has them. `next_coda` divides one into
[parts of 128 bits](../coda/README.md#vectors-of-lanes), so its number of lanes need not
be that of a register.

| Route | Vectors |
| --- | --- |
| `lyr run --interpret` | The evaluator goes lane by lane, for every form above |
| `lyr build --world` | [128-bit SIMD](../../coda/graph/vectors.md#in-webassembly) of WebAssembly. An engine without it refuses the module |
| `lyr build` on Linux x86-64 | [SSE2](../../coda/graph/vectors.md#on-x86-64-and-aarch64), and AVX2 in a function that takes [`has avx2`](features.md) |
| `lyr build` on Apple silicon | The vector registers that each aarch64 processor has. `cpu.find avx2` gives `none` |
| Coda for aarch64 on Linux or for C | The same registers, but `lyr build` does not choose these lowerers |
| Coda for riscv64, loongarch64, ppc64le, s390x or a board | [`unsupported vector`](../../coda/graph/vectors.md#the-other-tools) |

Compiled code has no scalar form to fall back on. `next_coda` refuses
[some forms](../coda/README.md#vectors-of-lanes), including a stored count and lanes
of 128 bits. Direct comparisons of `simd.count_true` can run in Coda when the
other side is another count or a natural literal that fits in 32 bits.
On refusal `lyr build` tries the [generator](../generate/README.md), which has no
vectors, and answers `N38`. With `--generator` it asks the generator alone. A suite with
[env.std.testing](../std/src/testing.md) needs the generator too, so `lyr test` gives
`N38` for one with a vector.

Nothing chooses wider instructions while the program runs, unless the source asks with
`cpu.find avx2` and has a function for either answer.

## What is missing

- A vector from an array without a range, since chapter 10 withholds that view.
- A vector with one lane changed.
- Sums over the lanes, which have names in the crosswalk but no contract. Shuffles and
  `simd.lane` write one in the order that the program wants.
- `<`, `=` and a prefix `-` on vectors, a mask turned round, `simd.eq` on
  floating lanes and `simd.lt_u` on signed ones wait for a rule.
- A conversion between lanes of integers and floating lanes.
- A write such as `xs[1] := v` to an array whose elements are vectors, which the
  evaluator does not run yet. `simd.store` writes to an array of scalars.
- Vectors in the [generator](../generate/README.md) and on
  [some processors](#where-vectors-run).

[RUN.LANE](../.x/tests/evaluation/lanes/vectors.lyr) shows the rules, also those of
[loads and stores](../.x/tests/evaluation/lanes/memory.lyr), of
[masks](../.x/tests/evaluation/lanes/masks.lyr),
[integer bits](../.x/tests/evaluation/lanes/bits.lyr) and of the words that
[move lanes](../.x/tests/evaluation/lanes/parts.lyr), and the
[judgment cases](../../tests/compiler/judgments/README.md) what is unsupported.
