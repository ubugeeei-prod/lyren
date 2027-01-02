# Words of 32 bits

[Coda graphs](README.md) · [Processors](../arch/README.md)

A processor with registers of 32 bits has no place for an `i64`. `//coda/graph:narrow` writes a
module again without any: each `i64` becomes two `i32`, the low half and then the high
half, wherever it stands. That is the only rule for wide words, so what comes behind needs
no case for them.

```sh
lyr build //coda/graph:narrow --profile release
"$P/narrow" < module.cw > narrow.cw
```

The other targets do not use this tool and carry nothing of it.

## What stays

- **Answers.** The [interpreter](README.md#run-a-module) reads and prints an `i64` as its
  two halves. So the same line runs both modules and gives the same answer.
- **Order.** Every block, call and action stays, and so does the order in which a run meets
  them. Only `load64` and `store64` become several [actions](#the-operations). A division
  by zero traps where it did.
- **Units.** Each `spend` is copied and none is added. A program ends at the same place on
  every target, however many instructions its processor needs. The same holds for `enter`
  and `leave`.
- **Devices.** Each [mapping](wire.md#device-mappings) and each access of
  up to 32 bits stays as it is.
- **Names.** The exports keep theirs. If the module has a name that a new function wants,
  the new one gets a line behind it.

A run takes more [fuel](README.md#run-a-module), since that counts instructions.

## The operations

[wide.lyr](wide.lyr) writes most of them where they stand and without a branch.

| Operation | Written as |
| --- | --- |
| `add`, `sub` | The low halves first. A comparison finds the carry, and the high halves take it |
| `and`, `or`, `xor` | One operation for each half |
| `mul_high_u` | Four calls of `product_i64`, one for each two halves, and three sums |
| `eq`, `ne` | The differences of both halves are joined and compared with 0 |
| `lt_u`, `lt_s` | The high halves decide. If they are equal, the low ones do, which never have a sign |
| `shl`, `shr_u`, `shr_s` | A shift by the count modulo 32, then bit 5 of the count chooses whether a half moves to the other one |
| `wrap` | Nothing. The low half is there already |
| `extend_u`, `extend_s` | A high half of 0, or of copies of the sign |
| `load64` | A `load32` for each half, the low one first. In a memory of 65,536 pages a `check` stands between them |
| `store64` | A `load32` of the high half, then a `store32` for each. The load traps before anything is written, since a store that traps may change no byte |

The lines for `shr_s` and `extend_s` have a [proof](../rules/README.md#proved), which has to
change with them.

If the address of a high half goes over 2^32, the low half ends at 2^32 or behind it. In a
memory below 65,536 pages it is outside then, and its load or store traps. In the largest one
the low half can be the last word. The high one would then be at 0, where a `load32` finds a
byte. So its address goes through a `check`, which traps for 0. The other three addresses that
go over 2^32 still trap at the low half.

Products and divisions are functions behind the others, which a module gets if it needs
them. [helpers.lyr](helpers.lyr) writes them.

| Function | Contents |
| --- | --- |
| `product_i64` | Four products of 16 by 16 bits for the low halves, and two for the others. Coda has no operation for the upper half of a product of `i32` words |
| `quotient_u64` | One division if both numbers have 32 bits, and else 64 turns that give one bit each. The result is the quotient and the remainder |
| `quotient_i64` | The same for numbers with a sign |

The usual passes can run behind it, and then `inline` may put a product in the place of its
calls.

## Refusals

The tool verifies the module first, and prints the same lines as the
[verifier](README.md#refusals) for one that is not valid. It verifies the new module too,
before it prints anything of it. A module with more than 700,000 units of work,
of which 40 bytes of [start data](data.md) count as one, is an `unsupported
size`. So is one with more start data than the tool can keep, and one that would pass a limit of the format, such as a function
with more than 64 inputs of 64 bits. A module with [imports](imports.md) is
`unsupported imports`, since foreign code wants its words of 64 bits whole. One with
[floats](floats.md#the-other-tools), [references](references.md#the-other-tools) or
[atomic forms](atomics.md#the-other-tools) is refused, too. So is an access of 64 bits to a
[device](wire.md#device-mappings), with `unsupported i64`, since a device would see two.
