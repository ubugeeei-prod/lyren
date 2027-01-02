# Whole numbers of any length

[Standard library modules](modules.md)

`env.std.num.big` counts with whole numbers that no machine type holds. Nothing
overflows and nothing is rounded but a quotient, a root and an `f64`, as the tables
below say.

```text
$ cat primes.lyr
// The number of Fermat after 65537 is no prime, although nobody saw it for 90 years. A
// prime p gives 1 for 3 to the power p - 1, divided by p.
let env.std.(num.big, num.big.(big))

let main :=
  | () -> (
    log "F4 = ${told (above_power 16)}";
    log "F5 = ${told (above_power 32)}";
    let factor := big.of 641;
    let split  := above_power 32 |> big.over factor;
    log "F5 = 641 * ${big.shown split.whole} + ${big.shown split.rest}"
  )

// 2^n + 1.
let above_power : u32 -> big / alloc, fail oom :=
  | n -> (
    let one := big.of 1;
    one
      |> big.doubled n
      |> big.plus one
  )

let told : ref big -> string / alloc, fail oom, fail zero_divisor :=
  | p -> match passes p with
    | true  -> "${big.shown p} may be a prime"
    | false -> "${big.shown p} is none"

let passes : ref big -> bool / alloc, fail oom, fail zero_divisor :=
  | p -> (
    let one   := big.of 1;
    let three := big.of 3;
    match three |> big.power_in p (p |> big.less one) with
      | some rest -> is_one (big.to_i64 rest)
      | none      -> false
  )

let is_one : option i64 -> bool :=
  | (some 1) -> true
  | _        -> false
$ lyr exec primes.lyr
F4 = 65537 may be a prime
F5 = 4294967297 is none
F5 = 641 * 6700417 + 0
value ()
```

A `big` is a sign and a vec of digits of 64 bits, the lowest one first. The last
digit is above 0 and 0 is positive, so equal numbers have equal parts. A `big` owns its
digits and moves. Each function lends its inputs, changes none of them and makes a new
number, so `let` can name what a step gives and the next steps can read it more than
once.

| Function | Answer |
| --- | --- |
| `of n`, `of_u64 n` | The number of an `i64` or a `u64` |
| `copy x` | Another number with the same digits |
| `plus y x`, `less y x`, `times y x` | `x + y`, `x - y` and `x * y` |
| `negated x`, `absolute x` | `-x` and `x` without its sign |
| `over y x` | A `division` with `whole` and `rest`, where `whole` is `x / y` rounded down, as `div` and `mod` give them. The rest has the sign of `y` |
| `cut y x` | The same with `x / y` rounded toward zero, as `quot` and `rem` do. The rest has the sign of `x` |
| `power n x` | `x` to the power `n`, a `u32`. That of 0 is 1 |
| `power_in m n x` | The rest of `x` to the power `n` over `m`, where `n` is a `big`. `none` for an `n` below 0 |
| `gcd y x` | The greatest number that divides both. That of 0 and 0 is 0 |
| `root x` | The greatest `r` with `r * r` at most `x`, or `none` below 0 |
| `doubled n x`, `halved n x` | `x * 2^n`, and `x / 2^n` rounded down |
| `width x` | How many bits `x` needs without its sign |
| `order x y`, `is_zero x` | What `x` is to `y`, as an [`ordering`](cmp.lyr), and whether `x` is 0 |
| `to_i64 x`, `to_u64 x` | The same number in 64 bits, or `none` if it has no room there |
| `near x` | The nearest `f64`, of two the even one, and an infinite one past the greatest |
| `parse text`, `parse_in base text` | The number of a text, or the [`problem`](parse.md) with it |
| `shown x`, `shown_in base x` | The text, as `"-15"` and `"-f"` |

- **Causes.** `over`, `cut` and `power_in` fail with `zero_divisor` for a 0. Every
  function that makes a number may fail with `oom`.
- **Texts.** A text has one `-` or `+` at most and then digits alone. The
  [bases](num.lyr) are `binary`, `octal`, `decimal` and `hexadecimal`. `parse_in` takes
  a digit above 9 in either case, and `shown_in` writes small letters. A problem is
  `unfinished` for a text without digits or `stray at` for the byte that is none.
- **Order of the inputs.** The number that a step starts from comes last, so
  `x |> big.less y` is `x - y`. `order` reads as it stands: it tells what the first one
  is to the second one.

## Cost

n and m are the digits of 64 bits of the two inputs, the longer one first.

| Function | Time |
| --- | --- |
| `plus`, `less`, `order`, `doubled`, `halved`, `copy` | n |
| `times` | n * m, and from 48 digits on n * m^0.59, by Karatsuba's three products of halves |
| `power` | Squares, with about half of the products of digits that `times` takes |
| `over`, `cut` | (n - m) * m. [Long ones](#long-numbers) take less |
| `gcd` | n * n, by Lehmer's method, which goes through the digits once for about 37 steps of Euclid's |
| `root` | A division for each of Newton's steps. Each of these doubles the digits that are right |
| `power_in` | A square and a reduction for each bit, and a [table](#long-numbers) |
| `parse`, `shown` in decimal | n * n. [Long ones](#long-numbers) take less |
| `parse_in`, `shown_in` in the other bases | n |

The digits lie in [limbs.lyr](num/limbs.lyr), the loops over them in
[rows.lyr](num/rows.lyr) and their texts in [numerals.lyr](num/numerals.lyr). All rows
of digits come from one arena, which can
[give no digit twice](../elaborate/vecs.md). A number that ends hands its memory
back, but a program that made 4,294,967,295 digits in all, 34 GB of them, gets `oom` for
the next one. Texts and the lists of powers below have arenas of their own.
[Two programs](../../.x/bench/std/README.md) measure long numbers beside Go and
MoonBit.

The module and what it is made of have about 13,400 of the 65,536
[tokens](../syntax/README.md) that the parser takes for one program.

### Long numbers

- **Division.** Knuth's algorithm D finds the quotient digit by digit. If the divisor
  has at least 96 digits and the dividend-divisor length difference is at least 96
  digits, products of halves do most of the work, as Burnikel and Ziegler divide.
- **Decimal texts.** A power of ten cuts the number or its text in two, and each half
  again, until a piece has at most 32 parts of 19 decimal digits. That makes O(log n)
  levels, and each one takes products and divisions of all n digits together. The powers
  are made once for all levels. A power `10^k` has exactly k low zero bits. Squares,
  products and divisions skip the whole 64-bit digits among them. For example, a cut
  at `10^323` leaves the lowest five digits of the number in the remainder unchanged.
  Zeros in front of a text are only read.
- **Powers over a number.** For odd moduli of `2` to `67,108,863` digits (`2 <= len <
  2^26`), `power_in` runs in Montgomery form when the unreduced power can reach `m`,
  using a reused scratch buffer to replace per-step division with word products and
  sliding a window of up to 7 bits over a table of odd powers (up to 64 entries).
  Single-digit, even and longer moduli, as well as small powers guaranteed to fit
  below `m`, use the plain division path, taking up to 6 bits at once with up to 63
  powers of `x`. Short exponents skip the table, and long `m` gets smaller windows so
  that no table has more than 65,536 digits.

This is no arithmetic for secrets. The time of a step depends on the numbers, and a
number that ends stays in the memory until something else takes its place.

## Laws

```text
x + y - y = x                       (x + y) * z = x * z + y * z
x = whole * y + rest, for over and cut and any y but 0
parse_in b (shown_in b x) = ok x    to_i64 (of n) = some n
halved n (doubled n x) = x          gcd (x * z) (y * z) = gcd x y * |z|
```

The [cases](../../tests/stdlib/num/big/cases.lyr) have each sign, each kind of digit
that a division corrects and each damage of a text, and the
[numbers](../../tests/stdlib/num/big/numbers.lyr) the powers, roots and conversions.
[many.lyr](../../tests/stdlib/num/big/many.lyr) compares 2,820 answers on numbers of up
to 8,000 bits with those of Python, and
[long.lyr](../../tests/stdlib/num/big/long.lyr) 748 on numbers of up to 32,704 bits,
with exponents on both sides of each size of a group, and the texts of 3,900 numbers
beside a power of ten. [space.lyr](../../tests/stdlib/num/big/space.lyr) runs in 16 MB,
where a table of long powers of 1 or one for the zeros in front of a text would not fit,
and checks that small powers below a huge odd modulus avoid unnecessary full-width
Montgomery work. [montgomery.lyr](../../tests/stdlib/num/big/montgomery.lyr) covers
Montgomery edge cases, the 47/48/49-digit threshold and the `widest_odd` window widths.
[texts.lyr](../../tests/stdlib/num/big/texts.lyr) reads and writes numbers beside the
ends of a digit of 64 bits against their hexadecimal digits, and reports each kind of
stray byte. [cuts.lyr](../../tests/stdlib/num/big/cuts.lyr) has numbers on both sides
of the lengths at which `shown` and `parse` cut a text once more. The
[transcript](../../tests/stdlib/num/big/transcript.txt) runs them, half of them also in
the evaluator, and shows the error for a bare number in the place of a `big`.
