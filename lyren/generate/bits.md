# Bits

How the [generator](README.md) lowers the operators on bits of two words,
in [bits.lr](bits.lr). S0 has no operator on bits, so they become its
arithmetic.

| Source | S0 |
| --- | --- |
| `~a` | `4294967295 - a` |
| `a << 3` | `a * 8` |
| `a >> 3` | `a / 8` |
| `a & 255`, a mask of low bits | `a % 256` |
| `a & b` | `word_and a b` |
| `(a \| b)` | `word_or a b`, which is `a + b - word_and a b` |
| `a ^ b` | `word_xor a b`, which takes the shared bits off twice |

Only a program that joins bits ends with the three helpers. `word_and`
adds sixteen digits of two bits: digits `a` and `b` have the product 0, 1,
2, 3, 4, 6 or 9, and `177 % (a * b + 1) % 4` is the digit of `a & b` for
each.

A count of 32 or more is a type error, as in the checker. A count that is
no numeral is unsupported: it needs the check of
[chapter 30](../.x/spec/30-execution.md#operation-preconditions), whose
failure this generator does not raise yet.

## Cost

A shift, `~` and a low mask take two B0 instructions beside the read of
their operand. A call of `word_and` takes 1,516 and one of `word_or` or
`word_xor` about 1,790, where an addition takes 34, because C0 reads a
word from memory in some 30 and each digit reads both. A loop of 1,000,000
calls took about 2.4 µs for each on Linux x86-64, a shared machine. A
table of 256 nibble pairs in the machine took as long, and a loop over the
32 bits more than ten times as many instructions. So a format that packs
disjoint fields is much cheaper with `+` than with `|`. The three helpers
take 1.2 KB of the output, and `word_and` 371 B0 instructions of a program
that calls it.
