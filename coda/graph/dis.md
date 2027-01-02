# Printing the text of Wire v2

[Coda graphs](README.md) · [Reading Wire v2](wire.md) ·
[Reading the text](asm.md) · [Text notation](../.x/spec/wire-v2-text.md)

`coda_dis` reads a module from its input and prints it as `.coda`. It takes a `.cw` module
of [Wire v2](wire.md), and it checks the module as `verify` does before it prints anything.

```sh
./x build //coda/graph:coda_dis --profile release
.work/release/coda+graph/coda_dis < module.cw
```

A line `ascii` in front of the module asks for the ASCII spellings:

```sh
{ echo ascii; cat module.cw; } | .work/release/coda+graph/coda_dis
```

The specification names a `--ascii` flag. A tool that Coda builds cannot read its
arguments, so the request is part of the input. Another line that begins with `a` answers
`unsupported request`.

| File | Contents |
| --- | --- |
| [dis_main.lyr](dis_main.lyr) | The request, the checks and the two passes |
| [dis.lyr](dis.lyr) | The module, its data, exports, functions and blocks |
| [dis_code.lyr](dis_code.lyr), [dis_owned.lyr](dis_owned.lyr) | Instructions and endings, without and with owned memory |
| [dis_devices.lyr](dis_devices.lyr) | The `map` lines, and the instructions for [mappings](wire.md#device-mappings) |
| [dis_roots.lyr](dis_roots.lyr) | Shapes, and the instructions and endings for [trees](roots.md#in-the-text) |
| [dis_lists.lyr](dis_lists.lyr) | Operands, their lists and edges |
| [dis_imports.lyr](dis_imports.lyr) | The `imp` lines |
| [dis_exports.lyr](dis_exports.lyr) | The `export` lines |
| [dis_types.lyr](dis_types.lyr) | The types and the `type` lines, in the order that [wire_entries.lyr](wire_entries.lyr) finds |
| [dis_grants.lyr](dis_grants.lyr) | Pointers, owners and states |
| [dis_names.lyr](dis_names.lyr) | The names of values and blocks |
| [dis_numbers.lyr](dis_numbers.lyr) | Integer and float literals |
| [dis_out.lyr](dis_out.lyr) | Output and its limit |
| [notation.lyr](notation.lyr) | The words of the text |
| [dis_places.lyr](dis_places.lyr) | Where the tables stand |

## What the text looks like

Where the [specification](../.x/spec/wire-v2-text.md) leaves a choice, the tool takes these.
A reader of the text can rely on them.

- A declaration or instruction stands on its own line. The module has two spaces in front
  of a declaration, a label and the `}` of a function, and four in front of an instruction.
  There are no blank lines and no comments.
- `memory` and `room` only show if they are not 0. A segment of data is
  `data ADDRESS = x"HEX"` with a decimal address.
- A `map` line has its address, its size and its alignment in decimal, and its widths as in
  `[8, 16]`. The offset of a volatile access stands there even if it is 0.
- The `type` lines number the types in the order of the TYPETAB, from 0 up to the last
  one that the text names. A type that only signatures of functions have gets no line unless
  a later one is named, so vector CW01 has none.
- Without the NAMES section, `%n` and `^n` are the numbers of the module. A block or value
  with a name keeps it.
- An integer literal is a signed decimal with `:i32` or `:i64`.
- A float literal is the shortest decimal that reads back as the same bits, without an
  exponent, so it can have hundreds of digits. It has a `.`, as in `2.0:f64`. Infinities
  are `+inf` and `-inf`. A NaN and the negative zero are written with their bits, as in
  `f32#0x80000000`.
- A vector is `v128(0x00000001, 0x00000002, 0x00000003, 0x00000009)`, the lowest 32 bits first
  and always with eight digits.
- A function that needs features has them in front of its `{`, as in
  `@wide(%0: v128) → i32 !need(x64.avx2) {`.

## Owned memory

- A `type` line has an alignment, an owner, a state or outcomes too, and the places in it
  are numbers: `%0` is an item of the same list and `in(%0)` an input of the function. So a
  function with outcomes ends in `→ #7`, and no result gets a name.
- `ptr`, `own`, `state` and `state[]` are words. `ptr(1)` is printed as `ptr`.
- In the inputs of a block, a type that names a value in front of the block stands where it
  is used, since no line can have it. Its places have the names of the values:
  `^1(%4: state[%0: 0..%3 × 8 rw])`.
- The grants of a state stand in the order of the module, see
  [its grants](../.x/spec/wire-v2-records.md#types-and-grants). Two equal ones are one.
- An `imp` line has its outcomes in place, since they stand beside `choose`.
- The names of a module take at most 2.2 MiB, where they have 3.6 MiB without owned memory. More
  is `unsupported size`. The tables of the check stand where the rest would be.

## Answers

A refusal is one line with status 1, as of [the reader](wire.md#answers) and the verifier.
The tool prints nothing else then. It adds these:

| Answer | Reason |
| --- | --- |
| `unsupported profile` | A profile that the reader does not take |
| `unsupported request` | See above |
| `unsupported size` | More work than the [limit](#the-limit) allows, or types that take more than 1.5 MiB in the module |

The tool goes over a module once without output and then again with it, so this answer
never follows a part of the text.

## The limit

A pass has at most 32 Mi units, where a byte of output is seven and a step of the
arithmetic for a float is four. So about 4.8 million bytes of text fit. Thousands of
ordinary floats fit, but only a few hundred different ones near the ends of the
exponents of `f64`.

The limit keeps the two passes inside the budget of the tool, 70 billion units of its
own [fuel](../../lyren/compiler/backends/native/README.md), which also pays for the
reader and the check. In a pass, modules near their limits cost up to 4,300 units for
each byte and up to 3,600 for each step of a float. Without the limit, a module whose
text is mostly types of 128 inputs and results ran out at about 6 MB, and one of calls
with many results at about 9 MB. Measure again after
a change that makes a pass or the check take more work. Suite 85 holds a text of 4.7 MB to
fit, and one of 4.9 MB to be refused.

[Suite 85](../../tests/compiler/coda/wire/README.md) has the expected texts.
