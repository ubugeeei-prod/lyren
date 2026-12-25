# Numbers from texts

[Library modules of the next dialect](README.md)

`env.std.parse` reads a number from a text and says what is wrong with a text that is
none. The bounds are a part of the question, so a port or a percentage needs no second
check.

```text
$ cat ports.lyr
let env.std.parse
let env.std.text

let main :=
  | () -> text.split "," told () "80, 8080, 80a, 65536,"

let told : () -> str -> () / log :=
  | _ part -> (
    let port := text.trim part;
    match parse.natural 65535 port with
      | ok n     -> log "listen on ${n}"
      | err what -> log "[${port}] ${parse.message what}"
  )
$ lyren exec --next lyren/std/next/text.lyr lyren/std/next/num.lyr lyren/std/next/parse.lyr ports.lyr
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

Here `"n"` is the text of the hole `${n}`. The [programs](../../../tests/next/parse/) try
these laws on a thousand numbers from all over `u64` and `i64`. Python's `int` gives the
lines of their [transcript](../../../tests/next/parse/transcript.txt), which has both
sides of each bound.

## The numbers of a type

`u8.parse` to `u64.parse`, `i8.parse` to `i64.parse` and `f64.parse` read any number of
their type, as [chapter 15](../../.x/spec/15-numeric.md#one-module-for-each-type) lists
them. The problems are the same type, `problem` of `env.std.num`, which `env.std.parse`
gives on. The chapter names neither the problems nor the spellings, so these are choices
of the library.

```text
$ cat scale.lyr
let env.std.num.f64
let env.std.num.i8
let env.std.parse

let main :=
  | () -> (
    match i8.parse "-129" with
      | ok n     -> log "${n}"
      | err what -> log "-129 ${parse.message what}";
    f64.parse "2.5e-3"
  )
$ cd lyren/std/next
$ lyren exec --next num.lyr num/i8.lyr num/f64.lyr parse.lyr scale.lyr
-129 is too small
value ok 0x1.47ae147ae147bp-9
```

- The integers have the spelling of `natural` and `whole` above: digits alone, and for a
  type with a sign also `-` or `+` in front.
- An `f64` has an optional sign, digits, an optional point with digits on both sides and
  an optional exponent, as `1e23`, `1E+23` or `2.5e-3`. `.5`, `5.`, `nan`, `inf` and
  hexadecimal numbers are refused.
- `f64.parse` gives the nearest number, and the even one of two that are as near. It
  reads as many digits as the text has and rounds once. A number past the greatest one is
  infinite, and one too close to zero is a zero, both with their sign, as the literal
  `1e999` is. So `f64.parse` never says `outside`.
- A number with up to 18 digits and a power of ten from -27 to 27 behind them takes one
  division. Any other one takes several passes over its digits.

The programs try both ends of the types
[without](../../../tests/next/parse/parse_unsigned.lyr) and
[with a sign](../../../tests/next/parse/parse_signed.lyr), the
[edges of f64](../../../tests/next/parse/parse_f64.lyr) and two
[ties](../../../tests/next/parse/parse_ties.lyr) that need more than 300 and 700 digits.
The evaluator stops at its limit on steps in the last one, so the
[transcript](../../../tests/next/parse/transcript.txt) runs it natively.
