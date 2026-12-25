# Bytes of a number

[Library modules of the next dialect](README.md)

The modules `u8` to `u64`, `i8` to `i64` and `f64` take a number to an array of its bytes
and back, as [chapter 15](../../.x/spec/15-numeric.md#one-module-for-each-type) lists them.

```text
$ cat header.lyr
let env.std.num.u32

let main :=
  | () -> (
    let size := u32.bytes_be 1000;
    log "${size[0]} ${size[1]} ${size[2]} ${size[3]}";
    u32.of_bytes_le [232, 3, 0, 0]
  )
$ lyren exec lyren/std/next/num.lyr lyren/std/next/num/u32.lyr header.lyr
0 0 3 232
value 1000
```

| Function | Answer |
| --- | --- |
| `bytes_le x`, `bytes_be x` | The bytes, the lowest one first or the highest one first |
| `of_bytes_le b`, `of_bytes_be b` | The number with these bytes |

- `of_bytes_le (bytes_le x)` is `x` for every number, and the same for `be`. An `f64`
  keeps the sign of a zero and the payload of a NaN.
- The length is a part of the type, so three bytes for a `u32` are a
  [type error](../../../tests/next/bits/bytes_short.lyr). To read from a longer text take
  the bytes one by one.
- A number with a sign has the bytes of the word with the same bits: `i8.bytes_le (-1)`
  is `[255]`.

Python's `struct` gives the bytes in the programs for the numbers
[without](../../../tests/next/bits/bytes_unsigned.lyr) and
[with a sign](../../../tests/next/bits/bytes_signed.lyr) and for
[f64](../../../tests/next/bits/bytes_f64.lyr). One more keeps them
[in a vector and in an array](../../../tests/next/bits/bytes_stored.lyr) that changes.
