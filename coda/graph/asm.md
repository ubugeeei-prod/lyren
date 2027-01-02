# Reading the text of Wire v2

[Coda graphs](README.md) · [Wire v2](wire.md) · [Printing the text](dis.md) ·
[Text notation](../.x/spec/wire-v2-text.md)

`coda_asm` reads a module as `.coda` from its input and writes it as a `.cw` module.

```sh
./x build //coda/graph:coda_asm --profile release
./x build //coda/graph:coda_dis --profile release
P=.work/release/coda+graph
"$P/coda_asm" < module.coda > module.cw
"$P/coda_dis" < module.cw
```

The text becomes the same graph that [the reader of `.cw`](wire.md) makes. So
[check.lyr](check.lyr), with [owned_check.lyr](owned_check.lyr) for owned memory, decides whether the module means anything, and
[the writer](wire.md#the-way-back) makes the bytes. One module has one form there, however
its text is written. What `coda_dis` prints comes back as it was, with the names of values
and blocks, and the bytes are those that it had read if this writer made them.

| File | Contents |
| --- | --- |
| [asm_main.lyr](asm_main.lyr) | The order of reading, checking and writing |
| [asm.lyr](asm.lyr) | The module, its declarations and exports |
| [asm_blocks.lyr](asm_blocks.lyr) | Functions, blocks and endings |
| [asm_code.lyr](asm_code.lyr), [asm_owned.lyr](asm_owned.lyr) | Instructions, without and with owned memory |
| [asm_devices.lyr](asm_devices.lyr) | The `map` lines, and [volatile access](#device-mappings) |
| [asm_roots.lyr](asm_roots.lyr) | The `shape` lines for [trees](roots.md#in-the-text) |
| [asm_operands.lyr](asm_operands.lyr) | Operands and their lists |
| [asm_lanes.lyr](asm_lanes.lyr) | Shapes, lanes, the literals of [vectors](vectors.md), and features |
| [asm_imports.lyr](asm_imports.lyr) | The `imp` lines |
| [asm_exports.lyr](asm_exports.lyr) | What an `export` line says [for C](c_exports.md) |
| [asm_types.lyr](asm_types.lyr) | Types and the `type` lines |
| [asm_grants.lyr](asm_grants.lyr) | Pointers, owners and states |
| [asm_names.lyr](asm_names.lyr), [asm_named.lyr](asm_named.lyr) | The names of functions, values and blocks, and the section for the last two |
| [asm_numbers.lyr](asm_numbers.lyr), [asm_floats.lyr](asm_floats.lyr) | Literals, and decimal fractions as floats |
| [asm_strings.lyr](asm_strings.lyr) | Strings and start data |
| [asm_words.lyr](asm_words.lyr), [notation.lyr](notation.lyr) | The words of the text, which `coda_dis` has too |
| [asm_text.lyr](asm_text.lyr) | Characters, spaces, lines and refusals |
| [asm_cost.lyr](asm_cost.lyr) | What a text costs |
| [asm_places.lyr](asm_places.lyr) | Where the tables stand |

## What it takes

Where the [specification](../.x/spec/wire-v2-text.md) leaves a choice, the tool takes these:

- Each symbol in Unicode or in ASCII, also both in one text.
- Spaces and tabs around any token. A line ends with LF or CRLF, and a CR alone is refused.
  Empty lines and comments can stand anywhere between two lines. No instruction or
  declaration goes over the end of its line.
- An integer in decimal, or its bits behind `0x`, in small or large digits: `0xffffffff:i32`
  is `-1:i32`. There is no sign in front of `0x` and no zero in front of a decimal number.
- A decimal fraction rounds to the nearest float, and to the even one of two. One that
  rounds to an infinity, or to zero although it is none, is out of range.
- Each number of `v128(1, 2, 3, 0x9)` in decimal or behind `0x`, without a sign. The numbers of
  lanes and those in the list of a `shuffle` are decimal.
- `(i32) → (i32)` for `(i32) → i32`.
- A value or block with a name has only that. Its number in the place of the name is
  refused, and so is a number at a definition that is not the next one.
- The same name can stand in several functions, and for a value and a block.
- The cases of a `switch` in ascending order, as in the module.

A name has letters, digits and `_` of ASCII. The specification permits the letters of all
scripts in the form NFC. To decide about them needs the tables of Unicode, which the tools of
this folder do not have, so any other one is `unsupported names`, also a name that is right.
[The reader](wire.md) says the same about a module with such a name.

## Owned memory

Where the specification leaves a choice, the tool takes these:

- A place names an item of its own list by name or number, also one further on. So
  `(%s: state[%p: 0..8 r], %p: ptr)` is fine. In a block it can also name a value in front.
- A result of a function or an import can have a name for the types beside it, as in
  `(%p: ptr(8), own(%p, 8, alloc))`. Each outcome has its own names. They get lost, since a
  module has no place for them. A number has to be that of the result.
- `in(%n)` stands in results alone. `n` is the name of an input of the function, or its
  number if it has none.
- Neither a `type` line nor a function type has names inside, only numbers.
- `own` and `state` without a list stand in the inputs of a block and nowhere else.
- The grants of a state can have any order. Two `type` lines whose states only differ in
  that are the same type, which is `T7`.
- A `#k` for several outcomes stands right behind an arrow, without parentheses.
- The edges of an `invoke` have the numbers of the outcomes, from 0 on, without a gap.

## Device mappings

A `map` line stands behind the exports and in front of the functions:

```text
  map $port = 4096 + 8 align 4 [8, 16] both big
```

- The mappings ascend by their addresses, and none reaches into the next one (`T10`).
- `8`, `16`, `32` and `64` are the widths. They ascend, and there is at least one. Another
  number or order is `T5`. So is a size of 0, an alignment that is no power of two of 32 bits,
  a base that is not a multiple of it and of the widest access, and a range that ends at 2^64
  or behind it.
- The address, the size, the alignment and the offset of an access are unsigned, in decimal or
  behind `0x`. The widths are decimal.
- A name begins with a small letter and goes on with small letters, digits and `_`. One with
  more than 96 letters is `T4`. Functions have names of their own, so `@port` and `$port` can
  both be there.

## Answers

A refusal is one line with status 1, and nothing else is written. `T5@58` is code 5 at byte 58
of the text, which counts from 0.

| Code | Reason |
| --- | --- |
| `T1` | The bytes are not UTF-8 |
| `T2` | A character that changes the direction of the text, or one in a name that nobody sees. The line names it, as in `T2@12 U+202E \u{202E}` |
| `T3` | Something else has to stand here |
| `T4` | Not a word, or not one for this place |
| `T5` | A number in a wrong form or out of range |
| `T6` | A definition has another number than this one |
| `T7` | A second definition, a second line for one type, or a symbol that another export has |
| `T8` | Nothing defines this up to here, or nowhere in the case of a function |
| `T9` | No type of the module is that of this `type` line, or nothing uses this shape |
| `T10` | Something in the wrong order, an edge of `invoke` with another number than its outcome, start data outside of the memory, or a module without exports or functions |
| `T11` | A string that does not end in its line, with a wrong escape, or empty start data |
| `T12` | A call gives another number of results than names stand in front of it |
| `T13` | An import against [the rules](imports.md), a signature [for C](c_exports.md#the-signature) against the same rules, an import as an export, or an owner that ends with a function that is no import |
| `T14` | More than 128 inputs, results, outcomes, grants or children of a shape, or more than 1,024 cases |

A text with a fault can also have bytes for `T1` or a character for `T2` further on. Then
the line says that instead. An [escape](../.x/spec/wire-v2-text.md#3-literals) in start data
can name such a character. Only the check finds the type of a function behind a reference,
so for such a call `T12` has the place that the rules of the graph name, as in
`T12@main.0.1`.

The verifier answers for all other rules, with [its codes](README.md#refusals). A block in
front of one that dominates it is `G1`. The writer would move it, but its number in the text
would then be wrong.

These are no verdicts about a text:

| Answer | Reason |
| --- | --- |
| `unsupported profile` | A `proto` line |
| `unsupported feature` | A feature in `cpu` or `!need` that the graph does not have |
| `unsupported import`, `unsupported export` | A form that the [graph does not have](wire.md#answers), as `as irq` |
| `unsupported names` | See above |
| `unsupported size` | A module beyond the [limits of the graph](README.md#refusals), 16,384 strings where each import counts as three, a function as one and seven more are for features, a text of more than 10 MiB, more than 65,535 names or 1 MiB of them, 200,000 definitions with one, 1,024 bytes in one, more than 256 mappings, 4,096 digits in a number, 128 KiB for the grants in one list, 4,096 places in one, or too much work in all |

The [cost](asm_cost.lyr) of a text is known before the tool writes its first byte, and it
leaves enough of the budget for the output. A module of 4 MiB as text takes half of it.
Names that want the same slot of a table count for each other, so a few hundred of them can
be too much. The module then gets as much work as `verify` has for one, so what this tool
writes is never too large to be checked. Behind 10 MiB, after too much work, or when the code of the graph is full, the
tool stops at once. It then has not looked at the rest for `T1` and `T2`.

[Suite 2](../../tests/compiler/coda/wire/README.md#the-text) has the cases.
