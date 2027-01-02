# Floats

[Coda graphs](README.md)

The types `f32` and `f64` are binary32 and binary64 of IEEE 754. A value of one is any
pattern of 32 or 64 bits, every NaN included. This is the profile
[F1](../.x/spec/extensions.md#f1) as far as the package has it. The verifier, the
interpreter, the passes, the [compilers for WebAssembly](#in-webassembly) and the lowerers
for all [processors](../arch/README.md) but the Cortex-M3 know floats.

```text
coda 2 {
  export @mean
  @mean(%0: f64, %1: f64) → f64 {
  ^0:
    %2 := %0 +. %1
    %3 := %2 ÷. 2.0:f64
    ← %3
  }
}
```

## Instructions

A type stands where `i32` and `i64` can: for inputs, results, blocks and literals, and at
the boundary to [foreign code](imports.md). A literal is a decimal number or `+inf` or
`-inf` with the type behind it, as in `2.0:f64`, or gives the bits, as in
`f32#0x7fc00001`. `coda_dis` prints the bits for every NaN and for every value that its
decimal form would not give back.

| Instruction | Inputs | Result |
| --- | --- | --- |
| `a +. b`, `-.`, `×.`, `÷.` | Two floats of one type | The exact result, rounded once |
| `√ a` | A float | The exact root, rounded once |
| `a =. b`, `<.`, `≤.` | Two floats of one type | 1 or 0 as an `i32`, and 0 if one is a NaN |
| `bits a` | An `f32` or an `f64` | The same bits as an `i32` or an `i64` |
| `fbits a` | An `i32` or an `i64` | The same bits as an `f32` or an `f64` |
| `u2f.F a`, `s2f.F` | A word | The nearest F to its unsigned or signed number. F is `f32` or `f64` |
| `widen a` | An `f32` | The same number as an `f64` |
| `narrow a` | An `f64` | The nearest `f32` |
| `f2u.T a`, `f2s.T` | A float | The number without its fraction as an unsigned or signed T, which is `i32` or `i64` |

- The nearest float is the one that the exact result is closest to, and in a tie the one
  whose last bit is 0. What is too large becomes an infinity. Subnormal numbers are inputs
  and results like any other.
- A NaN as the result of `+.`, `-.`, `×.`, `÷.`, `√`, `widen` or `narrow` has the
  bits `7fc00000` or `7ff8000000000000`, whatever NaN went in. Nothing else changes a NaN:
  a literal, `bits`, `fbits`, an edge, a call and a store keep each bit.
- 0 and -0 are equal, and a NaN equals nothing, not even itself. Two values are unequal
  where `=.` gives 0.
- `f2u` and `f2s` always round toward zero. They trap for a NaN, an infinity, or a
  number that T cannot hold after rounding. So `f2u` gives 0 for -0.75 and traps for -1.
  The [front end](../.x/spec/extensions.md#f1) handles other rounding directions.
  No other operation on floats traps, even a division by 0.

A load or a store moves words, so a float goes through `bits` and `fbits`. A switch, the
other operations and every action take words too, and a float is a refusal `G2` there. So
are two floats of different types. A type that an instruction cannot name is T4, as in
`u2f.i32`.

## What is not there

- The [proposed `fma`](../.x/spec/instructions.md#3-floats). The current
  contract has no three-input operation. A separate product always rounds.

## In the interpreter

A request gives a float as its bits, like a word: `100 mean 0 1072693248 0 1074266112` is the
mean of 1 and 3 and answers `return 0 1073741824`. The language of the tools has no floats, so
[floats.lyr](floats.lyr) computes each operation with words. That takes longer than a
transition, and so more [steps](README.md#run-a-module):

| Transition | Steps |
| --- | --- |
| `+.`, `-.`, `×.` | 2 |
| `÷.`, `√` | 8 |
| `=.`, `<.`, `≤.`, `u2f`, `s2f`, `widen`, `narrow`, `f2u`, `f2s` | 1 |
| `bits`, `fbits`, a literal | 1 |

## In the passes

An operation keeps its rounding point. Adding zero can change the sign of
zero, subtracting a value from itself can give a NaN and another order of a
sum can round elsewhere.

| Pass | With floats |
| --- | --- |
| `fold` | [Computes](#a-float-from-literals) an operation on literals, and [doubles](#twice-a-float) by addition when one factor is exactly 2 |
| `share` | Keeps the first of two operations with the same operands in the same order, and the same types |
| `dead` | Drops an operation that nothing uses, but not `f2u` and `f2s`, which may trap |
| `charges` | Joins no charges over an `f2u` or `f2s` |
| `hoist` | Moves invariant float operations except `f2u` and `f2s` |

All others move or copy a float as they do a word.

### A float from literals

[real_folds.lyr](real_folds.lyr) computes each of the sixteen operations once all of its
inputs are literals. It asks [floats.lyr](floats.lyr), as the interpreter does, so the
result has the same bits: it is rounded once to the type of the operation, and a NaN is the
one NaN of Coda. A `f2u` or `f2s` that has to trap stays where it is. See
[real_literals](../../tests/compiler/coda/graph/modules/real_literals.coda).

### Twice a float

For either width, `x × 2`, `2 × x` and `x + x` round the same exact result
once. This includes subnormal results and overflow. Both operations keep the
sign of zero and of infinity and produce the same canonical NaN for any NaN.
They take the same two interpreter steps.

[The same module](real_folds.lyr) recognises the bits of positive 2, including the zero low
word for `f64`. The writer names the other value twice. Its definition runs
once. The next pass waits for the new code so [share](share.lyr) can see
equal sums and [dead](dead.lyr) can drop a literal with no other use.
See [twice](../../tests/compiler/coda/graph/modules/twice.coda).

### A number computed once per loop

[Hoist](hoist.lyr) uses the types checked on the instruction. Even on a path
that skips the loop body, a square root or float division can only give a value.
The order of operands and every rounding step stay the same. A comparison next
to the check or switch that reads it stays there so the processor can use its
flags.

The loop needs one outside predecessor that jumps straight to its header.
Each operand must dominate that jump or move there first. A call in the loop
prevents the move. Each pass moves at most twelve instructions per loop,
including the literals that they need. The [cases](../../tests/compiler/coda/graph/README.md#passes)
compare results, traps and units spent. Loads still need a proof that they can
move safely ([L2](../optimizations/loops.md), [#3829](https://github.com/lyren-lang/lyren/issues/3829)).

## In WebAssembly

`compile` and `compile_wasi` give each operation the instruction that does the same, such as
`f32.add`, `f64.promote_f32` for `widen` and `i32.reinterpret_f32` for `bits`. `f2u` and `f2s`
become `trunc`, which traps for the same inputs. `trunc_sat` would give a number instead.

An engine can choose the sign and the lower bits of a NaN that an operation makes. On x86-64
0 / 0 has a sign, for example. So behind each operation that can make one, the compiled code
compares the result with itself and selects `7fc00000` or `7ff8000000000000` if they differ.
It does so only where [something reads the bits](vectors.md#one-nan). Locals, literals, calls
and `bits` keep every bit.

A [covered store](../../tests/compiler/coda/graph/forward.md#a-comparison-through-memory)
can disappear even across a disjoint literal read. When a load forwards
the stored value, `fold` can cancel `fbits (bits x)`. If only a comparison
uses `x`, `dead` removes the last conversion to bits and the emitter can
omit the NaN check. A raw result or a copy into visible memory keeps the
conversion and the check. The arithmetic itself stays in the same order,
including for signed zeros.

An export or an [import](imports.md) takes and gives floats as `f32` and `f64`. A host can
change the bits of a NaN there. JavaScript may do so for each number that it reads. A
module that needs them passes `bits`.

## In SPIR-V

The [Vulkan backend](../spirv/README.md#binary32-arithmetic) computes `f32`
arithmetic and comparisons on the device. It also supports `bits`, `fbits`
and signed and unsigned conversions from `i32` to `f32`. An integer helper
per arithmetic operation keeps each rounding point even in a fused map.

## The other tools

| Tool | Answer |
| --- | --- |
| `aarch64_macos`, `exports` and the lowerers for Linux, such as `x64_linux` | Code that computes what the interpreter says, also each bit of a NaN |
| `narrow` and `thumbv7m_board` | `unsupported type` for a module that names `f32` or `f64` in a list of types or a literal, or `unsupported instruction` for an operation on floats, whichever comes first |

Those of the last row ask [kinds.lyr](kinds.lyr) once, behind the verifier. It reads every function, also one
that nothing calls. A module with imports gets `unsupported imports` before that.

`narrow` cannot take all of them as it is. `bits` of an `f64` gives an `i64`, and no operation
gives its halves.

The board has [no instruction for floats](../arch/thumbv7m/README.md#floats). Whoever teaches
one of them floats drops this question there and gives the form
`words.on_floats` an answer in its code. A lowerer asks its processor, in the module
[`floats`](../arch/README.md#what-a-processor-does-for-itself). The upper byte of such a cell has the type of the
inputs and that of the result, see `code.input_type` and `code.result_type`.
