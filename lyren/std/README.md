# Standard library

This package exercises the same manifest and test runner as application
packages. Run `lr test //std:spec` at the workspace root or in a member.
The suite links the local utf8, arithmetic and division libraries before
evaluating its named cases. It is also a dependency of the workspace
check task.

| Function | Contract |
| --- | --- |
| utf8_valid_prefix | Returns the byte length of the longest well-formed UTF-8 prefix. Compare with the input length to check a whole buffer. |
| checked_add, checked_sub, checked_mul | Return exact n on success or overflow when the unsigned 32-bit result is out of range. |
| checked_shl, checked_shr | Return shifted n for a count below 32 or invalid_shift for any other count. Bits moved past either end are discarded. |
| check_divisor | Returns nonzero d, the evidence for a nonzero divisor word, or zero_divisor. |
| div, mod, quot, rem | Divide a word of an `int w` or `uint w` format by checked evidence with floor or truncation. Never fail. See [integer division](#integer-division). |

The UTF-8 scanner accepts embedded NUL. It stops at the leading byte of a
truncated or invalid sequence. It rejects overlong encodings, surrogates,
standalone continuation bytes and values above U+10FFFF. This API does
not normalize text or count grapheme clusters.

## Integer division

[division.lr](division.lr) implements the
[division contract](../.x/spec/16-division.md) for fixed-width integers
held in a word. `int w` and `uint w` make a format for widths 1 through
32. A value keeps its two's complement bits in the low `w` bits and zero
above them. Bind a format once, since making it doubles a weight per bit.

```lr
let main :=
  | (_ : u32) -> (
    let byte := int 8;
    match check_divisor 3 with
      | nonzero divisor3 -> write (div byte 249 divisor3)
      | zero_divisor     -> write 90
  )
```

Here 249 is the word of -7, so this writes 253, the word of -3.
`div` and `mod` round the quotient down, `quot` and `rem` truncate it.
Signed and unsigned formats share one definition: the library divides
magnitudes, then gives the results their signs. The minimum divided by
-1 gives the minimum and remainder zero for both pairs, without a
trapping division.

`check_divisor` is the one zero test. It reads the word once and
returns `zero_divisor`, where full Lyren infers `fail zero_divisor`, or
`nonzero` with a `divisor`. The four operations take that evidence, so
none tests the divisor again or can fail, and each divides by exactly
the checked word. A later read of a changed place needs its own check.
S0 cannot seal the `divisor` wrapper: a forged `divisor 0` reaches the
machine division, which traps.

`literal_word` elaborates a sign and a magnitude, returning `in_range`
or `out_of_range` and never wrapping. `word_parts` gives the sign and
magnitude of a word. An operand with a bit above its width, or a width
outside 1 through 32, traps by a zero division, so `//compiler:cost`
reports no effect and no allocation for any of these functions. The
[division programs](../.x/tests/division/README.md) check every pair of
each format up to width 8 against an independent oracle, and the
boundary words and literals of every wider format against closed forms.

## Atomic orders

[sync/atomic.lr](sync/atomic.lr) states the order rules of
[memory model 1](../.x/spec/22-memory.md#operations) as types for the
[dependent checker](../compiler/dependent/). The package build skips it.
Each operation type asks for evidence that a table permits its order:
`load_order`, `store_order`, `fence_order`, or `exchange_orders` for the
success and failure orders of a comparison. A permitted order reduces
its table to `unit`, which `trivial` inhabits. A forbidden order reduces
it to `empty`, and an order unknown at the call leaves it unreduced.
Both reject `trivial` with E37. A generic definition can take
`(legal : load_order o)` and leave the obligation to a caller that
knows `o`.

The fragment has no imports, so put the library before the program.

```
cat lyren/std/sync/atomic.lr tests/dependent/atomic/memory_cas_release.lr > unit.lr
lr check --dependent unit.lr
```

This reports E37 at `trivial`. Diagnostics print reduced tables, so
`forall (p : type 0) -> p` stands for `empty`.

The checked definition receives the operations as parameters, since the
fragment has no primitives, effects or sealed modules. A definition that
declares a weaker operation type of its own escapes the tables. Cells
hold u32 and evidence stays explicit until the checker inserts implicit
arguments. Only order legality is checked. Executions, races, progress
and target support are not. See the
[memory rows](../../tests/compiler/evidence/README.md#memory-rows).
