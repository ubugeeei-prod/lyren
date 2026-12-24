# Checksums

Sums that find damage in stored or sent bytes. Nobody has to guess anything
to change the bytes and keep the sum, so they protect no data from people.
The [plan](../surface.md#cryptography) says what does.

| Module | Sum | `empty` |
| --- | --- | --- |
| [crc32](crc32.lyr) | CRC-32 of ZIP, gzip, PNG and Ethernet, Go's `crc32.IEEE` | 0 |
| [adler32](adler32.lyr) | Adler-32 of zlib | 1 |
| [fnv](fnv.lyr) | FNV-1a with 32 bits, a hash for tables | 2166136261 |

Each module has the same functions. Those of `crc32` take its tables first,
which `crc32.prepare 0` makes once for all sums of a program.

- `of data` is the sum of a whole region.
- `extend data start stop sum` adds the bytes from `start` up to `stop` to a
  sum. `empty` is the sum of no bytes, so a file can arrive in pieces.
