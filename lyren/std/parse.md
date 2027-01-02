# Numbers from texts

[Standard library modules](modules.md)

`env.std.parse` reads a number from a text and says what is wrong with a text that is
none. The bounds are a part of the question, so a port or a percentage needs no second
check.

```text
$ cat ports.lyr
let env.std.(parse, text)

let main :=
  | () -> text.split "," told () "80, 8080, 80a, 65536,"

let told : () -> str -> () / log :=
  | _ part -> (
    let port := text.trim part;
    match parse.natural 65535 port with
      | ok n     -> log "listen on ${n}"
      | err what -> log "[${port}] ${parse.message what}"
  )
$ lyr exec ports.lyr
listen on 80
listen on 8080
[80a] has no digit at offset 2
[65536] is too large
[] ends without a digit
value ()
```

| Function | Answer |
| --- | --- |
| `natural highest` | The number from 0 to `highest`, without a sign, as a `u64` |
| `whole lowest highest` | The number between two bounds, with or without a sign, as an `i64` |
| `based base highest` | The number from 0 to `highest` in a base of `env.std.num`: `binary`, `octal`, `decimal` or `hexadecimal` |
| `message` | What a problem is in words |

| Problem | Text |
| --- | --- |
| `unfinished` | It ends where a digit has to stand, as `""` and `"-"` do |
| `stray at` | The byte at the offset `at` is no digit. The first one counts. |
| `outside too_large`, `outside too_small` | It is a number beyond one of the bounds, however long it is |

- All of the text has to be the number. A blank, an underscore, a point or a prefix such
  as `0x` is stray. `text.trim` and `text.drop_start "0x"` take them off before.
- A text with a stray byte is no number, so it is `stray` even where its digits are too
  many. A zero in front changes nothing, and `-0` is 0.
- `natural` refuses `+1` and `-1`, which are `stray 0`. Digits above 9 are letters in
  either case.
- The answer is a `result`, and the checker refuses it where a number is asked for. So
  nobody computes with a number that was not there.
- An arm with a guard takes the number to a smaller type, as in
  `| ok n when n < 65536 -> ok (u16 n)`. The checker does not take `u16 n` without the guard,
  whatever bound the call had.

```text
natural n "n" = ok n
natural (n - 1) "n" = err (outside too_large), if n is not 0
natural h (s + "x") = err (stray (str.len s)), if s is a number
whole n n "n" = ok n
```

Here `"n"` is the text of the hole `${n}`. The [programs](../../tests/stdlib/parse/) try
these laws on a thousand numbers from all over `u64` and `i64`. Python's `int` gives the
lines of their [transcript](../../tests/stdlib/parse/transcript.txt), which has both
sides of each bound.

## The numbers of a type

`u8.parse` to `u64.parse`, `i8.parse` to `i64.parse` and `f64.parse` read any number of
their type, as [chapter 15](../.x/spec/15-numeric.md#one-module-for-each-type) lists
them. The problems are the same type, `problem` of `env.std.num`, which `env.std.parse`
gives on. The floating grammar and its [round-trip law](../.x/spec/15-numeric.md#reading-the-digits)
apply to finite values, including signed zero.

```text
$ cat scale.lyr
let env.std.(num.f64, num.i8, parse)

let main :=
  | () -> (
    match i8.parse "-129" with
      | ok n     -> log "${n}"
      | err what -> log "-129 ${parse.message what}";
    f64.parse "2.5e-3"
  )
$ lyr exec scale.lyr
-129 is too small
value ok 0x1.47ae147ae147bp-9
```

- The integers have the spelling of `natural` and `whole` above: digits alone, and for a
  type with a sign also `-` or `+` in front.
- An `f64` has an optional sign, digits, an optional point with digits on both sides and
  an optional exponent, as `1e23`, `1E+23` or `2.5e-3`. `.5`, `5.`, `nan`, `inf` and
  hexadecimal numbers are refused.
- `f64.parse` (and `f64.parse_bytes` for an ASCII byte slice without a UTF-8 check) gives
  the nearest number, and the even one of two that are as near. It reads as many digits as
  the text has and rounds once. Overflow gives a signed infinity, as in `1e999`.
  Values just beyond the greatest finite number can still round to it.
  A value that rounds to zero keeps its sign. So `f64.parse` never says `outside`.
- For up to 19 digits without a point or exponent, `f64.parse` can take a magnitude
  below 2^52 straight to an `f64`. It puts the value in the low 52 bits of the number
  2^52 and subtracts 2^52 before applying the sign.
- Otherwise a number whose digits make at most 2^53, with a power of ten from -22
  to 22 behind them, takes one product or quotient. Any other one with up to 19
  digits takes a product with a power of five. Only a text with more digits that
  lies very close to halfway between two numbers needs whole numbers of many words.

The programs try both ends of the types
[without](../../tests/stdlib/parse/parse_unsigned.lyr) and
[with a sign](../../tests/stdlib/parse/parse_signed.lyr), the
[edges of f64](../../tests/stdlib/parse/parse_f64.lyr) and two
[ties](../../tests/stdlib/parse/parse_ties.lyr) that need more than 300 and 700 digits.
The evaluator stops at its limit on steps in the last one, so the
[transcript](../../tests/stdlib/parse/transcript.txt) runs it natively.
The [width cases](../../tests/stdlib/parse/widths/transcript.txt) also run natively.
They compare the bits of the parsed values around powers of two, including
[inputs](../../tests/stdlib/parse/widths/texts.txt) on both sides of 2^52 and 2^53.
