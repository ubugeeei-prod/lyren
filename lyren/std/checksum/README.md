# Checksums

[crc32.lyr](crc32.lyr) · [adler32.lyr](adler32.lyr) · [fnv.lyr](fnv.lyr) · [Suite](spec.lyr) · [Standard library](../README.md)

A checksum is a number that goes along with data. Who gets the data takes the sum again,
and another number tells that some of it was damaged on the way. ZIP, gzip, PNG and
Ethernet have CRC-32 for that, and zlib has Adler-32.

```text
$ cat read.lyr
let env.std.(checksum.adler32, checksum.crc32, fmt.(based, zeros), num.(hexadecimal))

let main :=
  | () -> (
    let whole := str.bytes "The quick brown fox";
    log "crc32   ${shown (crc32.of whole)}";
    log "adler32 ${shown (adler32.of whole)}";
    let first := crc32.of (str.bytes "The quick ");
    log "parts   ${shown (crc32.add (str.bytes "brown fox") first)}"
  )

let shown : u32 -> string :=
  | sum -> zeros 8 (based hexadecimal (u64 sum))
$ lyr exec read.lyr
crc32   b74574de
adler32 452e0714
parts   b74574de
value ()
```

| Module | Sum | Of no bytes |
| --- | --- | ---: |
| [`env.std.checksum.crc32`](crc32.lyr) | CRC-32 with the polynomial `0xedb88320`, as Go's `crc32.IEEE` | 0 |
| [`env.std.checksum.adler32`](adler32.lyr) | Adler-32 of RFC 1950 | 1 |
| [`env.std.checksum.fnv`](fnv.lyr) | FNV-1a with 32 bits, a hash for tables | 2166136261 |

All have the same three names:

| Name | Answer |
| --- | --- |
| `of data` | The sum of some `bytes` |
| `add data sum` | The sum of all bytes so far, for the one before `data` and `data` |
| `start` | The sum of no bytes, from which `add` can begin |

```text
of data = add data start
add y (of x) = of (x ++ y)
```

- A sum finds an accident and no fraud. Whoever changes data on purpose can choose it so
  that the sum stays.
- Adler-32 is the quicker one but weak for short data, since its two halves stay small
  there. For less than a few hundred bytes take CRC-32.
- `fnv` is no checksum for files. It finds the slot of a key in a table of the tools of
  this repository, and `fnv.byte b h` adds a single byte. The key of a map in a program
  wants a [hash](../hash.md) of 64 bits.

`crc32` takes seven bytes at a time. The first four combine with the
incoming sum. The last three can contribute independently. Each byte
uses two tables of 16 words, one per group of four bits. Fewer than
seven bytes go through the single-byte update. This keeps the
[WASI command](../../build/wasm.md) within its size bounds.
[The streaming test](../../../tests/stdlib/checksum/eights.lyr) checks
every table index in an unaligned group, a group plus one byte and
two consecutive groups against updates of at most six bytes.

`adler32` adds 5,552 bytes before it takes a remainder,
the most for which no sum passes 32 bits. A step borrows a slice of 64
bytes. It reads each group of four as a little-endian word and keeps
even and odd positions in separate pairs of 16-bit lanes. The high sum
counts a byte once for each low sum that includes it, from 64 times down
to once. Each group counts the groups that follow it. Their contributions
fit in each lane separately, so add the two halves in a full word.
A shorter tail can still take 32, 16 and 8 bytes at a time.
[The boundary test](../../../tests/stdlib/checksum/lanes.lyr) checks every
weight for 16, 32 and 64 bytes, starts both halves at 65,520 and checks
continuation after a full run.

The [suite](spec.lyr) compares both sums with Python's `zlib`,
from each of the first places of a row to each one behind, and joins the sums of two
parts at every place. It takes rows of 257, 258, 5,552 and 5,553 bytes with every bit
set, where a sum of Adler-32 first passes 65,521 and where the first remainder is
taken. More rows stop the evaluator of `lyr test --mutate`, which leaves three changes:
each moves the place where a loop gives the last bytes to the loop for single ones.
[long.lyr](../../../tests/stdlib/checksum/long.lyr) takes 300,000
bytes with every bit set. The [transcript](../../../tests/stdlib/checksum/transcript.txt)
runs them.
