# Numbers

The standard module [env.std.num.arithmetic](arithmetic.lyr)
provides `plus`, `less` and `times`. They compose in a pipeline and report
overflow with `fail overflow`.

The bootstrap package [`//bootstrap/int`](../../bootstrap/int/.config.lyr) provides `division`, `bits` and `digits`.
See [module names](../../build/packages.md#modules) for how to import them.

## Integer operations

Import [the general names](integer.lyr) once. The same expression works
at each unsigned width. The argument fixes the width even when the result
is always a `u32`, as it is for `digits`.

```lyren
let env.core.num.(i8, u16, u64)
let env.std.num.integer.(digits, gcd, power, root)

let main :=
  | () -> (
    u16 625
      |> root
      |> digits,
    u64 48 |> gcd 18,
    i8 (-2) |> power 7,
  )
```

The answers are `2`, `6` and `ok -128`. The `unsigned` dictionary provides
`root`, `digits`, `gcd` and `lcm`. The `powered` dictionary provides `power`
for signed integers too. Both `lcm` and `power` report overflow in the result.
For instance, `u16 2 |> power 16` gives `err too_large`.

A bare numeral cannot choose a dictionary. Write `digits (u16 40)` or call
the implementation directly as `u16.digits 40` after importing `env.std.num.u16`.

## Bits across widths

[env.std.num.bits](bits.lyr) selects the `word` dictionary for the argument.
The bit counts include `width` (zero for zero), `count_ones`, `leading_zeros`
and `trailing_zeros`. Each gives a `u32`. Both zero counts give the full
width on zero. Rotations take a `u32` count. They keep the word's width,
as do `reverse_bits` and `reverse_bytes`.

```lyren
let env.core.num.(u8, u16, u32, u64)
let env.std.num.bits.(leading_zeros, reverse_bytes, rotate_left, trailing_zeros)

let main :=
  | () -> (
    u8 128 |> rotate_left 1,
    u16 1 |> reverse_bytes,
    u32 40 |> trailing_zeros,
    u64 0 |> leading_zeros,
  )
```

The answers are `1`, `256`, `3` and `64`. A rotation wraps within the
width of its input, even when the count exceeds that width.

## Checked arithmetic

The [operations](shifts/operations.lyr) module adapts
`checked.add`, `checked.sub` and `checked.mul` to callers that need
`exact n` or `overflow`. The shifts `checked_shl word count` and
`checked_shr word count` discard bits beyond the word and give `shifted n`.
A count of 32 or more gives `invalid_shift`, even when the word is zero.

The suites `//bootstrap/int:spec` and `//bootstrap:libraries` and the traversal libraries
depend directly on `//std/num/shifts:operations`. Run `lyr test //bootstrap/int:spec`
to check the boundary cases.

## Bits of a word

In Lyren, [`env.std.num.bits`](../bits.md) selects the operation by the
width of the word. Save this as `demo.lyr` outside a workspace. Both
`lyr exec --interpret demo.lyr` and `lyr exec --native demo.lyr` give
`value 67`. Rotating 32 left by one gives 64 and seven has three set bits.

```lyren
let env.core.num.(u32)
let env.std.num.bits.(count_ones, rotate_left)

let main :=
  | () -> (u32 32 |> rotate_left 1) + (u32 7 |> count_ones)
```

The [bootstrap module](../../bootstrap/int/bits.lyr) works on a single
word. Its [S0 callers](../../bootstrap/int/spec.lyr) use `bits.count`
for the same count. The word comes last, as in `word |> bits.shift_left 3`.
The table below describes that module.

| Function | Answer |
| --- | --- |
| `count` | How many bits are 1 |
| `width` | How many bits the word needs, 0 for zero |
| `leading_zeros`, `trailing_zeros` | Zeros above the highest 1 and below the lowest 1, 32 for zero |
| `shift_left by`, `shift_right by` | The bits moved by any count. Bits past an end are lost. |
| `rotate_left by`, `rotate_right by` | The bits moved in a circle, by any count |
| `bit index` | The word whose only 1 is that bit, zero from index 32 on |
| `reverse`, `reverse_bytes` | The bits or the bytes in the other order |
| `and a`, `or a`, `xor a`, `not` | Two words, or one, bit by bit |
| `has index`, `set index`, `clear index` | Whether that bit is 1, and the word where it is 1 or 0 |
| `within outer` | Whether the outer word has every bit of this one |

The last two rows make a word a set of numbers below 32. Then `or a` joins two
sets, `and a` keeps what both have and `count` gives the size.

No function fails. `checked_shl` of `operations` is the shift that refuses
a count of 32 or more.

[Word operations](shifts/shifts.lyr) supply shifts,
rotations, width, leading zeros and both reversals. Width tests the upper
half at each step, down to two bits. Bit reversal reads each byte in
reverse and exchanges its position with the opposite byte. A guard
limits each shift to a count below 32. A rotation takes the count modulo
32 as a `u5`. Negating it in the same type gives the distance the other way.

The [settling filter](../../elaborate/settle.files) checks a Lyren
module before the writer can lower it. Tono needs only the
[masks](../../bootstrap/int/masks.lyr) during this step. The filter selects
[bits.bootstrap.lyr](../../bootstrap/int/bits.bootstrap.lyr) to read those same S0 functions
without depending on the writer.

## Numerals

[words/words.lyr](words/words.lyr) (`env.std.num.words`) holds
the pure word and byte-slice operations: `places`, `symbol`, `digit_value`,
`hex_value`, `value`, `read_*`, `parse_*`, `decimal_span` and `decimal_at`.
[digits.lyr](../../bootstrap/int/digits.lyr) (`env.deps.bootstrap.int.digits`) passes them on and adds the
allocating and in-place spelling functions, like the unsigned integers of
`strtoul` and Go's `strconv`. Each function exists for `binary`, `decimal`
and `hexadecimal`.

[words/hex.lyr](words/hex.lyr) shares `hex_digit : u32 -> option u4` with
the [generator](../../generate/README.md). Only ASCII digits and letters
A to F in either case give a value. The internal readers keep each digit
in four bits until they add it to the word. The byte interface `hex_value`
still returns `option u8`.

The bootstrap checks `words` with the source of `hex` before it. Run
`bash .x/join.sh lyren/bootstrap/int/digits.lyr` after a boot to see the two
modules lowered in order before the S0 spelling functions.

| Function | Answer |
| --- | --- |
| `decimal word` | A new text without zeros in front |
| `fixed_decimal count word` | A new text of the last `count` digits |
| `put_decimal text word at` | Writes the digits from an index on and returns the index after them. There is no binary form. |
| `read_decimal text at` | The longest numeral that starts at an index |
| `parse_decimal text` | The numeral that the whole text is |
| `decimal_at text at` | What the digits from an index on spell, modulo 2^32, and 0 for no digit. There is no other base. |

Reading answers with one of three variants.

- `spells (word := 42, stop := 3)`: the word, and the index after its last
  digit.
- `no_digit 5`: the index that needs a digit. For `parse_decimal` this is the
  first character that is none, also behind some digits.
- `too_large 12`: no word holds the number. The index is after its last digit.

`decimal_at` is for rows that a program wrote itself, whose numerals are known
to fit. It takes no storage, while each `spells` keeps its two words until the
program ends. `scan.past_digits text at` has the index after the digits.

`symbol` gives the character of a digit below 16, and `value` the digit
of a character, as `digit 10` for `a` and `A` or `other`.

### Writing into a slice

`words.write_digits text base count word at` borrows a `mut (slice u8)` and
returns `option u32` with the `state` effect. It writes exactly `count` digits
from `at`, keeping the least significant digits, padding on the left with
zeros and using lowercase letters. Success gives `some (at + count)`.
A base outside 2 through 16, a sum that overflows or a span outside the
slice gives `none` without changing the buffer. A zero count at the end is valid.

The S0 functions `fixed_*` allocate the output first. `put_decimal` and
`put_hexadecimal` request the number of places the word needs. They retain
the bounds trap of `put` if the text is too short.

## Integer division

For signed operands, `div` rounds down and `mod` gives the corresponding
remainder. The result below is `(-3, 2)` because `-3 * 3 + 2 = -7`.
The pair `quot` and `rem` uses truncation toward zero.

```lyren
let env.core.(arith.(div, mod), num.(i8))

let main :=
  | () -> (
    let debt : i8 := -7;
    (div debt 3, mod debt 3)
  )
```

The [bootstrap implementation](../../bootstrap/int/division.lyr) of the
[division contract](../../.x/spec/16-division.md) represents an integer
as a word. `int w` and `uint w` select widths from 1 through 32. For
`int 8`, the input -7 has bits 249 and the quotient -3 has bits 253.
See the [rounding tests](../../bootstrap/int/spec.lyr) for both pairs.

[Word arithmetic](words/magnitudes.lyr) checks widths and literals,
splits words into signed magnitudes and returns both pairs together.
The S0 interface retains the evidence wrapper and traps when the module returns
no result for a width or operand. The minimum divided by
-1 gives the minimum and remainder zero for both pairs, without a
trapping division.

`check_divisor` reads the word once. It returns `zero_divisor` or
`nonzero` with a `divisor`. The four operations take that evidence. A
later read of a changed place needs its own check.

[The helper](words/magnitudes.lyr) checks the format bound
on the divisor magnitude `y`. The test `y - 1 < limit` admits 1 through
`limit`, including the largest word when the format permits it. Zero wraps
to the largest word on subtraction and fails even at that limit. A forged
S0 `divisor 0` thus takes the same trap as a word outside the format.

In the successful arm the checker proves that adding one back gives a
[positive word](../../elaborate/refinements.md). Both unsigned operations
use that refined value. The proof adds no runtime check. Run
`lyr test //bootstrap:libraries` for the range and `lyr test //bootstrap/int:spec` for the
S0 interface and rounding.

`literal_word` elaborates a sign and a magnitude, as `minus` and 128 for
-128, returning `in_range` or `out_of_range` and never wrapping.
`word_parts` gives the sign, `plus` or `minus`, and the magnitude of a
word. An operand with a bit above its width, or a width outside 1
through 32, traps by a zero division, so `//compiler:cost` reports no
effect and no allocation for any of these functions. The
[division programs](../../.x/tests/division/README.md) check every pair of
each format up to width 8 against an independent oracle, and the
boundary words and literals of every wider format against closed forms.
