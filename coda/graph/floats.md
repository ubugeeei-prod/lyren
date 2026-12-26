# Floats

[Wire v1](README.md)

The types `f32` and `f64` are binary32 and binary64 of IEEE 754. A value of one is any
pattern of 32 or 64 bits, every NaN included. This is the profile
[F1](../.x/spec/extensions.md#f1) as far as the package has it. The verifier, the
interpreter, the passes, the [compilers for WebAssembly](#in-webassembly) and the lowerers
for all [processors](../arch/README.md) but the Cortex-M3 know floats.

```json
{"version":1,"exports":["mean"],"functions":[
  {"name":"mean","results":["f64"],"blocks":[
    {"args":["f64","f64"],"body":[["fadd",0,1],["const","f64",0,1073741824],["fdiv",2,3]],"end":["return",4]}
  ]}
]}
```

## Instructions

A type stands where `i32` and `i64` can: for inputs, results, blocks and literals, and at
the boundary to [foreign code](imports.md). No text has a number with a fraction. A literal
gives the bits, for `f64` as two halves, each written as for `i32`. So `[...,0,1073741824]`
above is 2.

| Instruction | Inputs | Result |
| --- | --- | --- |
| `["const","f32",n]` | | The float with the bits of n |
| `["const","f64",low,high]` | | The float with these halves |
| `["fadd",a,b]`, `fsub`, `fmul`, `fdiv` | Two floats of one type | The exact result, rounded once |
| `["fsqrt",a]` | A float | The exact root, rounded once |
| `["feq",a,b]`, `flt`, `fle` | Two floats of one type | 1 or 0 as an `i32`, and 0 if one is a NaN |
| `["bits",a]` | An `f32` or an `f64` | The same bits as an `i32` or an `i64` |
| `["from_bits",a]` | An `i32` or an `i64` | The same bits as an `f32` or an `f64` |
| `["from_u",F,a]`, `from_s` | A word | The nearest F to its unsigned or signed number. F is `"f32"` or `"f64"` |
| `["widen",a]` | An `f32` | The same number as an `f64` |
| `["narrow",a]` | An `f64` | The nearest `f32` |
| `["to_u",T,a]`, `to_s` | A float | The number without its fraction as an unsigned or signed T, which is `"i32"` or `"i64"` |

- The nearest float is the one that the exact result is closest to, and in a tie the one
  whose last bit is 0. What is too large becomes an infinity. Subnormal numbers are inputs
  and results like any other.
- A NaN as the result of `fadd`, `fsub`, `fmul`, `fdiv`, `fsqrt`, `widen` or `narrow` has the
  bits `7fc00000` or `7ff8000000000000`, whatever NaN went in. Nothing else changes a NaN:
  a literal, `bits`, `from_bits`, an edge, a call and a store keep each bit.
- 0 and -0 are equal, and a NaN equals nothing, not even itself. Two values are unequal
  where `feq` gives 0.
- `to_u` and `to_s` trap for a NaN, an infinity, and a number that T does not have after its
  fraction is gone. So `to_u` gives 0 for -0.5 and traps for -1. No other operation on
  floats traps, also not a division by 0.

A `load` or a `store` moves words, so a float goes through `bits` and `from_bits`. `switch`,
the other operations and every action take words too, and a float is a refusal `G2` there. So
are two floats of different types. A type that an instruction cannot name is `P8`, as in
`["from_u","i32",0]`. An older tool refuses all of this with `P8`.

## What is not there

- `fma` and `fmuladd` of the [proposed table](../.x/spec/instructions.md#3-floats). The
  contract names no operation with three inputs, and forbids that a target chooses whether
  a product is rounded.
- A `to_u` or `to_s` that rounds in another direction than toward zero. The contract wants
  the direction that the source asks for. This stays open.

## In the interpreter

A request gives a float as its bits, like a word: `100 mean 0 1072693248 0 1074266112` is the
mean of 1 and 3 and answers `return 0 1073741824`. The language of the tools has no floats, so
[floats.lyr](floats.lyr) computes each operation with words. That takes longer than a
transition, and so more [steps](README.md#run-a-module):

| Transition | Steps |
| --- | --- |
| `fadd`, `fsub`, `fmul` | 2 |
| `fdiv`, `fsqrt` | 8 |
| `feq`, `flt`, `fle`, `from_u`, `from_s`, `widen`, `narrow`, `to_u`, `to_s` | 1 |
| `bits`, `from_bits`, `const` | 1 |

## In the passes

The passes compute nothing with floats and use no law for them. x + 0 is not x for -0, x - x
is not 0 for an infinity, and another order of a sum rounds elsewhere.

| Pass | With floats |
| --- | --- |
| `fold` | Leaves each operation, also on literals |
| `share` | Keeps the first of two operations with the same operands in the same order, and the same types |
| `dead` | Drops an operation that nothing uses, but not `to_u` and `to_s`, which may trap |
| `charges` | Joins no charges over a `to_u` or `to_s` |
| `hoist` | Moves none |

All others move or copy a float as they do a word.

## In WebAssembly

`compile` and `compile_wasi` give each operation the instruction that does the same, such as
`f32.add`, `f64.promote_f32` for `widen` and `i32.reinterpret_f32` for `bits`. `to_u` and `to_s`
become `trunc`, which traps for the same inputs. `trunc_sat` would give a number instead.

An engine can choose the sign and the lower bits of a NaN that an operation makes. On x86-64
0 / 0 has a sign, for example. So behind each operation that can make one, the compiled code
compares the result with itself and selects `7fc00000` or `7ff8000000000000` if they differ.
Locals, literals, calls and `bits` keep every bit.

An export or an [import](imports.md) takes and gives floats as `f32` and `f64`. A host can
change the bits of a NaN there. JavaScript may do so for each number that it reads. A
module that needs them passes `bits`.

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
