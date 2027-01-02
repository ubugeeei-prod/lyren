# HTTP heads on Apple M2 Max

The [grammar](../../../lyren/std/http/grammar.lyr) scans a field value
up to DEL or a byte below space. Only a tab may restart the scan. A target
must consist of visible ASCII other than `#`. Below eight bytes it uses a
single unsigned range test and the fragment check. Otherwise the scan
compares against both ends of the range separately.

On Darwin arm64, inspected the guarded 16-byte loads, `cmhi.16b` and
`cmeq.16b` masks and the eight-byte `dup.2d` tails. The same Full source
works without NEON. [Boundary cases](../../../tests/stdlib/http/head_edges.lyr)
exercise tabs followed by another stop, high bytes, controls and fragments.

## Grammar measurements

Build separate Full drivers with the same packed compiler using
`lyr build --dialect full` on `c2013de549` and with just the grammar change.
Read each input from a local file on standard input once per process.
Alternate AB and BA for two warmup pairs then 25 measured pairs per input.
Use the median elapsed time per build including startup, and the median
paired change for time and cycles (`/usr/bin/time -l`). Check every sum.

For targets, prepend a slash to each of the 22,156 paths from
`git ls-tree -rz --name-only c2013de549` or use only the last component.
Keep NULs including the final separator. For fixed inputs, repeat the
NUL-terminated field as many times as fit in 950,000 bytes. Call
`text.split_ascii 0` 64 times, counting accepted fields including the
empty final field and summing their byte lengths. For repository paths
the expected totals are 1,417,920 fields and 59,013,184 bytes.

For complete heads, call `reader.news_of 0` 50,000 times on the same bytes.
Require `asked` and sum the consumed lengths. Use GET, HTTP/1.1, CRLF, a
`Host: example.org` field and an empty final line. The short case requests
`/`. The ordinary case requests `/lyren/std/encoding/json/names.lyr`
and adds an Accept field with the MIME value below. For the long cases
either replace that target with `/docs/guide/` and 128 copies of `example/`
or append an `X-Example` field of 1,024 lowercase x bytes. Each colon is
followed by one space.

The MIME value is `application/vnd.openxmlformats-officedocument.wordprocessingml.document; charset=UTF-8`.

| Work per process | Before ms | After ms | Time | Cycles |
| --- | ---: | ---: | ---: | ---: |
| Target, paths | 79.55 | 47.02 | -41.1% | -43.1% |
| Target, last components | 47.42 | 39.41 | -17.1% | -18.8% |
| Target, GET | 129.54 | 136.22 | +4.9% | +5.2% |
| Value, MIME | 45.99 | 22.96 | -50.1% | -54.8% |
| Value, `text/plain; charset=utf-8` | 53.75 | 38.29 | -28.8% | -31.3% |
| Value, 32 tabs | 129.94 | 74.23 | -42.7% | -44.1% |
| Complete head, short | 16.67 | 16.37 | -1.0% | -1.4% |
| Complete head, ordinary | 31.21 | 28.36 | -8.9% | -10.4% |
| Complete head, long target | 162.22 | 121.00 | -25.5% | -26.2% |
| Complete head, long field | 85.34 | 56.83 | -33.4% | -34.1% |

The short target still pays for dispatch. Consuming a leading tab
directly avoids restarting the vector scan for each byte of a tab run.
All three driver executable sizes were unchanged.

## Plain path and query prefixes

With the grammar change already on `ff5d0d5705`, repeat the complete-head
measurement above with just the [reader](../../../lyren/std/http/reader.lyr)
changed. For a part of eight bytes or more it skips the initial span up to
a percent sign, plus, DEL or byte below space. The original rules then
resume at that byte. This keeps a path plus literal and turns a query plus
into a space. Disassembly shows one `ldr q`, three `cmeq.16b` and one
`cmhi.16b` for each full block, then a `dup.2d` word tail when applicable.

Use the ordinary fields for the query cases. The long query is
`/search?key=` followed by 1,024 x bytes. The mixed query is
`/search?q=lyren+full&lang=en&file=lyren%2Fstd%2Fnext%2Fencoding%2Fjson%2Fnames.lyr`.
The tiny fields repeat `key=x&arg=y&` eight times after `/search?`.

| 50,000 complete heads | Before ms | After ms | Time | Cycles |
| --- | ---: | ---: | ---: | ---: |
| Short | 17.29 | 17.04 | -2.0% | +0.3% |
| Ordinary | 28.15 | 26.64 | -5.0% | -6.2% |
| Long target | 120.41 | 58.79 | -51.1% | -52.9% |
| Long query | 145.69 | 63.26 | -56.8% | -58.5% |
| Mixed query | 51.47 | 50.99 | -0.7% | -0.9% |
| Tiny fields | 68.59 | 69.29 | +0.8% | +1.2% |

The executable stayed at 66,920 bytes. Median peak footprint grew by
16 KiB. The short and mixed cases give little evidence of a speedup.
