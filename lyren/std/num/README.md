# Numbers

This package is `//std/num`. Its library `arithmetic` checks sums,
differences, products and shifts of words. Its library `division` divides
fixed-width integers by checked evidence.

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

`literal_word` elaborates a sign and a magnitude, returning `in_range`
or `out_of_range` and never wrapping. `word_parts` gives the sign and
magnitude of a word. An operand with a bit above its width, or a width
outside 1 through 32, traps by a zero division, so `//compiler:cost`
reports no effect and no allocation for any of these functions. The
[division programs](../../.x/tests/division/README.md) check every pair of
each format up to width 8 against an independent oracle, and the
boundary words and literals of every wider format against closed forms.
