# Sizes in bytes

[Standard library modules](modules.md)

`env.std.size` turns 64 MiB into bytes and bytes into 64 MiB. A size is a `u64` that
counts bytes, as the length of a file does.

```text
$ cat upload.lyr
let env.std.size

let fits : u64 -> str -> string :=
  | length most -> match size.read most with
    | err size.malformed    -> "no size"
    | err size.unknown_unit -> "no such unit"
    | err size.too_large    -> "too large to count"
    | ok n when length ≤ n  -> "yes, ${size.show size.binary n} at most"
    | ok _ -> "no"

let main :=
  | () -> (fits 5000000 "5 MiB", fits 6000000 "5 MiB", fits 1 "5 MIB")
$ lyr exec upload.lyr
value ("yes, 5 MiB at most", "no", "no such unit")
```

| Function | Answer |
| --- | --- |
| `of unit n` | The bytes of `n` of a unit, or `none` from 2^64 on |
| `parts unit size` | How many whole units a size has, and the bytes that are left |
| `show family size` | The text in the largest unit of `decimal` or `binary` that leaves no rest |
| `read text` | The bytes in a text such as `64 MiB`, or `malformed`, `unknown_unit` or `too_large` |

The units are `bytes`, `kilobytes` to `exabytes` with steps of 1,000 (kB, MB, GB, TB,
PB, EB) and `kibibytes` to `exbibytes` with steps of 1,024 (KiB, MiB, GiB, TiB, PiB,
EiB), as the standard IEC 80000-13 names them.

- **Nothing rounds.** `show size.binary 1536` is `1536 B`, since 1.5 KiB is no whole
  number. A program that wants a short text for people takes `parts` and says what it
  leaves out.
- **Capital letters count.** Some programs write KB for 1,000 bytes and some for 1,024.
  So `read` knows `kB` and `KiB` and refuses `KB`.
- **One space.** A text has a whole number, one space or none, and the unit.

## Evidence

Python's powers of 1,000 and 1,024 gave the expected lines.
[units.lyr](../../tests/stdlib/size/units.lyr) asks each unit in three functions,
[shown.lyr](../../tests/stdlib/size/shown.lyr) shows sizes around the steps,
[boundaries.lyr](../../tests/stdlib/size/boundaries.lyr) pins every unit boundary and
intermediate multiple, [limits.lyr](../../tests/stdlib/size/limits.lyr) tests `of` and
`parts` at the edges of `u64`, [texts.lyr](../../tests/stdlib/size/texts.lyr) and
[reading.lyr](../../tests/stdlib/size/reading.lyr) read texts with and without a size,
and [laws.lyr](../../tests/stdlib/size/laws.lyr) checks on 6,000 sizes that `read`
undoes `show` and that the parts make the size again. The
[transcript](../../tests/stdlib/size/transcript.txt) runs them as native programs, and
all but the last one in the reference evaluator. Then it shows the error for a text in
the place of a unit.
