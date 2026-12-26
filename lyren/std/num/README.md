# Numbers

This package is `//std/num`. Its library `arithmetic` checks sums,
differences, products and shifts of words. Its library `division` divides
fixed-width integers by checked evidence.

The libraries `bits` and `digits` are
[modules](../../build/packages.md#modules) with short names,
`env.std.num.bits` and `env.std.num.digits`.

## Bits of a word

[bits.lyr](bits.lyr) has the operations of C's `stdbit.h` and Go's `math/bits`
that need one word. The next dialect has its [own module](../next/README.md#bits-of-a-word)
of this name. A module imports it and writes `bits.count`.

```lyren
let env.std.num.bits

let main :=
  | (_ : u32) -> write (bits.rotate_left 1 32 + bits.count 7)
```

This writes C. The word comes last, so `word |> bits.shift_left 3` works
too.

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

No function fails. `checked_shl` of `arithmetic` is the shift that refuses
a count of 32 or more.

## Numerals

[words/words.lyr](words/words.lyr) (`env.std.num.words`, full dialect) holds
the pure word and byte-slice operations: `places`, `symbol`, `digit_value`,
`hex_value`, `value`, `read_*`, `parse_*`, `decimal_span` and `decimal_at`.
[digits.lyr](digits.lyr) (`env.std.num.digits`) passes them on and adds the
allocating and in-place spelling functions, like the unsigned integers of
`strtoul` and Go's `strconv`. Each function exists for `binary`, `decimal`
and `hexadecimal`.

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

## Integer division

[division.lyr](division.lyr) implements the
[division contract](../../.x/spec/16-division.md) for fixed-width integers
held in a word. `int w` and `uint w` make a format for widths 1 through
32. A value keeps its two's complement bits in the low `w` bits and zero
above them. Bind a format once, since making it doubles a weight per bit.

```lyren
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

`literal_word` elaborates a sign and a magnitude, as `minus` and 128 for
-128, returning `in_range` or `out_of_range` and never wrapping.
`word_parts` gives the sign, `plus` or `minus`, and the magnitude of a
word. An operand with a bit above its width, or a width outside 1
through 32, traps by a zero division, so `//compiler:cost` reports no
effect and no allocation for any of these functions. The
[division programs](../../.x/tests/division/README.md) check every pair of
each format up to width 8 against an independent oracle, and the
boundary words and literals of every wider format against closed forms.
