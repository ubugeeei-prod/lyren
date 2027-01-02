# Bits of a word

Import [env.std.num.bits](../num/README.md#bits-across-widths) for the same
operations on `u8`, `u16`, `u32` and `u64`. An explicit width on the word
selects the implementation, as in `u32 40 |> trailing_zeros`.

These functions of `env.std.num.u32` answer for every word and request no effect. The
word comes last, as in the [S0 module](../num/README.md#bits-of-a-word).

```text
$ cat turn.lyr
let env.std.num.u32

let main :=
  | () -> u32.rotate_left 1 2147483648 + u32.count_ones 7
$ lyr exec turn.lyr
value 4
```

| Function | Answer |
| --- | --- |
| `count_ones` | How many bits are 1 |
| `width` | How many bits the word needs, 0 for zero |
| `leading_zeros`, `trailing_zeros` | Zeros above the highest 1 and below the lowest 1, 32 for zero |
| `rotate_left by`, `rotate_right by` | The bits moved in a circle, by any count |
| `reverse_bits`, `reverse_bytes` | The bits or the bytes in the other order |

The operators `&`, `|`, `^`, `~`, `<<` and `>>` are the rest of the S0 module. The count
of a shift has to be below the width, as `by & 31` is.

[u32.lyr](../../../tests/full/bits/u32.lyr) calls each function on edge words. Its
[transcript](../../../tests/full/bits/transcript.txt) has what the reference evaluator
and the native program print.

`env.std.num.u8`, `u16` and `u64` have the same functions with 8, 16 or 64 in the place
of 32. They work on the halves or the word around the number, so
[num/u32.lyr](../num/u32.lyr) stands before them. For a byte `reverse_bytes` changes
nothing.

```text
$ cat rook.lyr
let env.std.num.u64
// The squares of a chessboard that a rook on a1 attacks: its file and its rank.
let rook : u64 :=
  72340172838076673 ^ 255

let main :=
  | () -> (
    u64.count_ones rook,
    u64.trailing_zeros rook,
    u64.reverse_bits rook |> u64.leading_zeros,
    rook |> u64.rotate_left 1 |> u64.count_ones
  )
$ lyr exec rook.lyr
value (14, 1, 1, 14)
```

Python's integers give the lines of their [programs](../../../tests/full/bits/). One
more tries six laws on every `u16`.

## The bits of a number with a sign

`env.std.num.i8` to `i64` go to the word of the same width and back. Both functions
answer for every input, and each undoes the other.

| Function | Answer |
| --- | --- |
| `bits x` | The `u8` to `u64` with the bits of `x`, as `i8.bits (-1)` is 255 |
| `of_bits n` | The number with the bits of `n`, as `i8.of_bits 128` is -128 |

A conversion such as `u64 x` keeps the number instead, so it needs a proof that the number
fits. [signed.lyr](../../../tests/full/bits/signed.lyr) tries the ends of each type and
every `i8`.

All these modules, `i8` to `i64` and `f64` also give the [bytes of a number](bytes.md)
and [read one from a text](parse.md#the-numbers-of-a-type).
