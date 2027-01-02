# JSON Lines

[Benchmarks](README.md)

[json_lines.lyr](json_lines.lyr) reads one UTF-8 line at a time from standard
input. It passes each line through [the JSON reader](../../lyren/std/json.md)
and looks up `/message/usage`. The two totals count the integer fields
`input_tokens` and `output_tokens`. An absent or non-integer field contributes
zero. A malformed record or a missing path adds one to the skipped count.
The scanner lends each line until the next read. Only the four counters pass
from one record to the next.

## Make the input

Run from the root after [boot](../setup.md). Use `jq` to make 100,000 synthetic
lines. In each group of 40, the first has no usage, the second is malformed
and the other 38 carry two counters and some unrelated fields.

```sh
jq -nr '
  range(100000) as $i |
  if $i % 40 == 0 then
    {"type":"user","message":{"role":"user","content":"ping"}} | tojson
  elif $i % 40 == 1 then "{invalid"
  else
    {type:"assistant", timestamp:"2026-12-25T14:01:30.037Z", message:{
      id:"msg_\($i)", model:"sample", role:"assistant",
      content:[{type:"text", text:"An example with UTF-8 日本語"}],
      usage:{
        input_tokens:(13 + $i % 300), output_tokens:(3 + $i % 60),
        cache_creation_input_tokens:2, cache_read_input_tokens:130
      }
    }} | tojson
  end
' > .work/usage.jsonl
```

The file has 29,002,059 bytes. The expected counts come from the generator.
Each included index `i` contributes `13 + i % 300` and `3 + i % 60`.

```sh
lyr=$(cat .work/boot-path)
"$lyr" build --dialect full .x/bench/json_lines.lyr --out .work/json_lines
printf 'rows=95000 input=15472900 output=3132140 skipped=5000\nvalue ()\n' > .work/want
.work/json_lines < .work/usage.jsonl > .work/got
cmp .work/want .work/got
```

## Read input through Coda on a Mac · 27 December 2026

A program that reads stdin used to miss Coda on Apple silicon, since the lifter only
wrote calls of Linux. It now
[calls the library of macOS](../../coda/lift/README.md#on-macos). Both columns are
`a6e6e5cbb`, the second one with that change. Three pairs alternated which ran first on
an Apple M3 Pro running macOS 27.2.1, with the input above and the expected output each
time.

| Median of 3 | Through `link` | Through Coda |
| --- | ---: | ---: |
| Elapsed time | 3.30 s | 0.16 s |
| Instructions retired | 52.93 billion | 4.46 billion |
| Cycles | 12.26 billion | 0.63 billion |
| Peak memory footprint | 1,606,064 bytes | 1,606,064 bytes |
| Executable size | 679,816 bytes | 116,408 bytes |

## Borrow plain pointer names · 27 December 2026

The JSON reader used to run two replacements for every part of a pointer.
It now notices a tilde as it finds the next slash. With no tilde it passes the
slice straight to the lookup. The [pointer tests](../../tests/stdlib/encoding/json/find.lyr)
include a path with both kinds of escape and a multibyte key.

The same compiler built the program twice with the default native profile on
an Apple M3 Pro running macOS 27.2.1. Only `std/encoding/json.lyr` in the
installed library differed. The first build used that file from `8cca8aa0f`.
After one warm-up per binary, seven pairs alternated which ran first.
`/usr/bin/time -l` measured one process at a time with the same cached input.
Every run matched the expected output above.

| Measurement | Before | Borrowing plain names |
| --- | ---: | ---: |
| Median elapsed time | 4.29 s | 3.92 s |
| Range | 4.25–4.32 s | 3.89–3.93 s |
| Median instructions retired | 61.60 billion | 56.62 billion |
| Executable size | 679,816 bytes | 679,816 bytes |

The timing covers reading, parsing, lookup, addition and printing the totals.
It excludes input generation, compilation and any discovery of files.

## Append each member once, through Coda · 28 December 2026

The reader used to put the items of an array and the members of an object in front of a
list and then turn it round, so it made each cell twice. It now writes each one where
the list ends, through a loan of that place.

`lyr build` made each program twice through Coda on an Apple M3 Pro running macOS
27.2.1. Only `std/encoding/json.lyr` in the installed library differed, and the first
build used the one of `c5cb7a96c`. After one warm-up per binary, nine pairs alternated
which ran first. The host was busy, with a load average from 168 to 188, so the
instructions say more than the cycles. Every run printed the same text.
[documents.lyr](std/documents.lyr) reads one text with 100,000 objects and writes it
again.

| Median of 9 | Before | Appending |
| --- | ---: | ---: |
| `json_lines`, instructions retired | 4.709 billion | 4.207 billion |
| `json_lines`, cycles | 771 million | 670 million |
| `json_lines`, maximum resident set | 2,195,456 bytes | 2,211,840 bytes |
| `documents`, instructions retired | 3.994 billion | 3.744 billion |
| `documents`, cycles | 740 million | 688 million |

The executables have as many bytes as before.

## Read each digit once and ask less for blanks · 28 December 2026

The reader found the end of a number and then had `f64.parse` read the digits of a
fraction again. Now one loop makes a whole number of the digits on both sides of the
point, and the nearest `f64` comes from that. A name brings its mark and the place of its
value along, and only a place with a blank costs a call that skips blanks.

`lyr build` made each program twice through Coda on an Apple M3 Pro running macOS
27.2.1. Only `std/encoding/json.lyr` and `std/encoding/json/names.lyr` differed, and the
first build used those of `b5774a04d`. Nine pairs alternated which ran first, and every
run printed the same text. The load average was above 200, so the instructions say more
than the cycles. [documents.lyr](std/documents.lyr) reads one text with 100,000 objects
and writes it again.

| Median of 9 | Before | After |
| --- | ---: | ---: |
| `json_lines`, instructions retired | 3.489 billion | 3.317 billion |
| `json_lines`, cycles | 556 million | 522 million |
| `documents`, instructions retired | 3.071 billion | 2.977 billion |
| `documents`, cycles | 569 million | 546 million |

An array of 30,000 fractions takes 12 % fewer instructions to read and write, and one of
60,000 whole numbers 4 % fewer. The executables have as many bytes as before.

A program and what it needs of the library share
[65,520 nodes](../../lyren/syntax/README.md#limits-and-cost). The reader takes about 1 %
of them more than before.

## Sixteen bytes at a time · 30 December 2026

The reader looks for the end of a string byte by byte, and `seek` already let that loop
[ask for eight of them](../../coda/graph/reduction.md#a-byte-that-a-loop-looks-for). For
x86-64 `seek_x64` now
[asks for sixteen first](../../coda/graph/reduction.md#sixteen-bytes-in-a-vector). The
idea comes from
[SIMD lexer pipelines](https://gist.github.com/mizchi/1ba06e646dbc6396a50798a2f9678d15),
where long strings gain and short ones do not.

`lyr build` made each program with `seek` and with `seek_x64` from the same sources. The
machine was an Intel Xeon at 2.6 GHz with Linux and four processors. Fifteen pairs
alternated which ran first, valgrind counted the instructions, and both programs printed
the same text. An array of strings with plain letters is parsed again and again:

| Strings | Instructions | Median before (ms) | After (ms) | Time |
| --- | ---: | ---: | ---: | ---: |
| 4 bytes | +1.5 % | 34.5 | 34.6 | +0.3 % |
| 16 bytes | −2.5 % | 38.7 | 37.6 | −2.7 % |
| 64 bytes | −8.4 % | 22.5 | 20.7 | −8.0 % |
| 256 bytes | −22.0 % | 14.4 | 11.0 | −23.5 % |
| 1,000 bytes | −29.8 % | 21.5 | 15.1 | −30.0 % |
| 0 to 15 bytes, drawn | −0.8 % | 41.3 | 39.8 | −3.7 % |
| 0 to 63 bytes, drawn | −5.3 % | 64.7 | 61.8 | −4.4 % |
| 0 to 255 bytes, drawn | −12.0 % | 128.6 | 119.0 | −7.4 % |

| Program | Instructions | Median before (ms) | After (ms) | Time |
| --- | ---: | ---: | ---: | ---: |
| `json_lines` | −3.4 % | 147.3 | 135.7 | −7.9 % |
| `documents` | +0.2 % | 181.2 | 179.6 | −0.9 % |
| [`rows`](std/README.md) | −0.6 % | 148.1 | 146.1 | −1.4 % |
| `reads` | −5.1 % | 390.1 | 389.3 | −0.2 % |

Less than 3 percent says nothing here. `samples` took 3 percent less time with the same
number of instructions, only because its code stands elsewhere. For `json_lines` the
instructions are those for its first 20,000 lines. The executables grow by 160 to 960
bytes.

## Test vectors behind the function · 30 December 2026

The loop above still made its four test vectors again on every turn, with three
instructions each. Now they stand
[behind the function](../../coda/arch/x64/README.md#large-literals), and each comparison
reads its own from there. A turn takes 27 instructions instead of 37.

Both compilers are `903b4501c`, the second one with that change. The machine and the way
to measure are those of the last section, so these times come on top of the ones there:

| Strings | Instructions | Median before (ms) | After (ms) | Time |
| --- | ---: | ---: | ---: | ---: |
| 4 bytes | −1.4 % | 33.0 | 33.8 | +2.4 % |
| 16 bytes | −2.4 % | 37.4 | 36.8 | −1.4 % |
| 64 bytes | −3.9 % | 19.9 | 19.5 | −1.8 % |
| 256 bytes | −9.5 % | 10.8 | 9.9 | −8.8 % |
| 1,000 bytes | −13.0 % | 14.7 | 13.2 | −10.3 % |
| 0 to 15 bytes, drawn | −1.4 % | 38.6 | 38.5 | −0.4 % |
| 0 to 63 bytes, drawn | −2.6 % | 61.1 | 59.6 | −2.5 % |
| 0 to 255 bytes, drawn | −4.7 % | 37.7 | 36.2 | −3.9 % |

| Program | Instructions | Median before (ms) | After (ms) | Time |
| --- | ---: | ---: | ---: | ---: |
| `json_lines` | −1.7 % | 134.2 | 130.8 | −2.5 % |
| `documents` | −0.7 % | 185.2 | 186.4 | +0.6 % |
| [`rows`](std/README.md) | −0.2 % | 147.2 | 147.2 | 0.0 % |
| `reads` | −39.2 % | 395.0 | 394.6 | −0.1 % |

Less than 3 percent says nothing here either. A second run of the strings of 4 bytes had
−2.7 percent, and 80 pairs of `json_lines` had −2.0 percent. Executables grow by up to 32
bytes.

The strings and `documents` were built with `--memory 512`, which leads through the
generator. Without it `lyr build` takes the direct way to Coda, which is the next section.

## Without a check of the address · 30 December 2026

`next_coda` writes no bounds check for `data[at]` behind `at < slice.len data`. So nothing
in the loop over a string said how far it may read ahead, and both passes left it alone:
they compared the address with the end of the memory for a scan with one comparison, but
not for one with several tests or with a `match` over the byte. Now they do so for
[every scan](../../coda/graph/reduction.md#a-byte-that-a-loop-looks-for).

`lyr build` made each program without `--memory`, at `3770ced4` and with this change. The
machine and the way to measure are those of the last two sections:

| Strings | Instructions | Median before (ms) | After (ms) | Time |
| --- | ---: | ---: | ---: | ---: |
| empty | +12.2 % | 16.1 | 17.1 | +6.4 % |
| 4 bytes | −0.2 % | 21.3 | 18.4 | −13.9 % |
| 16 bytes | −15.8 % | 38.7 | 26.9 | −30.5 % |
| 64 bytes | −36.4 % | 42.7 | 22.1 | −48.3 % |
| 256 bytes | −63.6 % | 40.5 | 10.2 | −74.7 % |
| 1,000 bytes | −71.0 % | 72.8 | 14.6 | −80.0 % |
| 0 to 15 bytes, drawn | −7.6 % | 33.9 | 31.7 | −6.6 % |
| 0 to 63 bytes, drawn | −27.6 % | 69.8 | 47.6 | −31.8 % |
| 0 to 255 bytes, drawn | −44.7 % | 75.5 | 36.1 | −52.2 % |

| Program | Instructions | Median before (ms) | After (ms) | Time |
| --- | ---: | ---: | ---: | ---: |
| `json_lines` | −9.7 % | 120.3 | 100.2 | −16.7 % |
| `documents` | −3.0 % | 165.5 | 157.6 | −4.8 % |
| [`finds`](std/README.md) | +0.2 % | 150.3 | 151.8 | +1.0 % |

Only a scan that ends at its first byte or two loses time. `rows` and `reads` have no such
loop, and their executables stay the same. The others grow by 512 to 704 bytes. With
`seek` in place of `seek_x64`, as for processors without a cheap `vbits.i8`, strings of
4 bytes took 14 percent less time as well, and those of 1,000 bytes 71 percent less.

Commands for WebAssembly get `seek` too. In V8 of Node 22, with arenas of 60 MB, they
printed the same text and took:

| Program | Median before (ms) | After (ms) | Time |
| --- | ---: | ---: | ---: |
| Strings, empty | 22.1 | 24.2 | +9.2 % |
| Strings of 4 bytes | 24.7 | 25.4 | +2.5 % |
| Strings of 64 bytes | 29.9 | 24.3 | −18.6 % |
| Strings of 1,000 bytes | 38.9 | 19.6 | −49.6 % |
| `json_lines`, 20,000 lines | 27.5 | 25.5 | −7.5 % |

Such a command grows by about 180 bytes.

## Unsigned byte scans on Apple silicon

On an Apple M2 Max, [the 16-byte scan](../../coda/graph/reduction.md#sixteen-bytes-in-a-vector)
helps longer strings. The 100,000 records above show no clear time change.
For the other inputs repeat the following compact line 18,000 times, replacing
the single `q` with the number of copies in the table. Expect 18,000 rows,
234,000 input tokens, 54,000 output tokens and no skipped lines.

```json
{"message":{"usage":{"input_tokens":13,"output_tokens":3},"content":"q"}}
```

The Full program above went through the same frontend once. Replay its Coda
module with `wide bare lanes aarch64` on 5d5750dd06 and with `seek_a64`
in that profile. Verify both modules, lower with the same `aarch64_macos`
and link with `cc`. Run one process at a time with stdin from a file and
check the counters on every run. After two warmup pairs, 25 pairs alternated
which ran first. Times include launch. Changes are medians of paired differences
relative to the old run. Cycles come from `/usr/bin/time -l`.

| Input | Median before (ms) | Median after (ms) | Time | Cycles |
| --- | ---: | ---: | ---: | ---: |
| 100,000 records | 134.47 | 137.34 | +0.6% | +0.3% |
| 4 bytes | 16.10 | 15.20 | −4.2% | +1.8% |
| 16 bytes | 14.53 | 14.48 | −0.1% | +0.4% |
| 64 bytes | 14.96 | 14.74 | −1.3% | −1.3% |
| 256 bytes | 16.91 | 16.24 | −4.2% | −6.2% |
| 1,000 bytes | 24.69 | 20.55 | −16.4% | −20.4% |

For four bytes elapsed time and cycles disagree. At 1,000 bytes 24 of 25
pairs took less time and all took fewer cycles. The executable grew from
99,920 to 116,432 bytes (object from 80,022 to 81,718 bytes). The median
peak footprint stayed at 1,425,816 bytes.

### Several tests in the last eight bytes

The [AArch64 scan](../../coda/graph/reduction.md#sixteen-bytes-in-a-vector)
uses the same NEON predicates on a duplicated eight-byte tail. It reads
only eight bytes with `ldr x`, then uses `dup.2d`. The smaller tail also
leaves room to test the two halves of the sixteen-byte mask directly.

On Apple M2 Max, compare c3732251d2 with this change using the same
procedure above. The JSON Lines object shrank from 79,182 to 79,118
bytes. The executable stayed at 99,928 bytes and median peak footprint
at 1,425,816 bytes. Over 25 pairs, retired instructions fell 0.5% on
100,000 records and 2.3% with 1,000 bytes of content. Time fell in only
14 and 15 pairs respectively. The host was busy and the twelve-byte
control took 7.7% longer. There is no clear overall time result.

To isolate the scan, call [plain](../../tests/compiler/coda/graph/modules/sought_plain.coda)
3,000,001 times on bytes of value 65 starting at offset 256 plus the low
four bits of the call number. Use zero as the first index. Check the low
byte of the sum of the results, equal to the low byte of the length times
3,000,001. Use `write seek_a64`, the same lowerer and 25 alternating pairs.
The table gives the median of paired changes. Each length is a miss.

| Length | Time | Cycles | Instructions |
| ---: | ---: | ---: | ---: |
| 7 | +0.1% | −0.1% | +0.0% |
| 8 | −7.5% | −9.5% | −12.5% |
| 12 | −4.7% | −5.6% | −7.0% |
| 15 | −0.3% | +0.0% | −5.3% |
| 16 | +0.9% | +0.1% | −5.7% |
| 24 | −7.0% | −9.0% | −12.3% |
| 32 | −3.4% | +0.3% | −8.2% |
| 80 | −1.1% | −1.5% | −11.2% |
| 128 | −10.9% | −10.9% | −12.4% |

### Returning the index of a matching byte on AArch64 · 31 December 2026

Compare 1216abd416 with the [mask and return changes](../../coda/graph/reduction.md)
on Apple M2 Max using the same Full module, profile, inputs and 25 alternating
pairs above. The JSON scan uses `cmhi.16b`, two `cmeq.16b` and two `orr.16b`.
On a hit, `neg`, `and`, `mul` and `lsr #56` locate a byte within its half.
The return restores 40 bytes of frame space without reloading the byte.
Using the lowerer from ef29317539, the object shrank from 79,118 to
79,062 bytes. The executable stayed at
99,928 bytes. Median peak footprint rose from 1,409,432 to 1,425,816 bytes.

| Input | Median before (ms) | Median after (ms) | Time | Cycles | Instructions |
| --- | ---: | ---: | ---: | ---: | ---: |
| 100,000 records | 125.57 | 122.54 | −2.59% | −2.57% | −1.48% |
| 8 bytes | 13.67 | 13.53 | −0.85% | −1.12% | −0.93% |
| 16 bytes | 13.54 | 13.46 | −0.96% | −1.38% | −0.97% |
| 24 bytes | 14.03 | 13.88 | −0.26% | −0.24% | −0.92% |
| 256 bytes | 14.92 | 14.89 | +0.65% | −0.10% | −0.83% |
| 1,000 bytes | 19.51 | 19.23 | −0.07% | −0.50% | −0.59% |

The 100,000 records finished sooner in 22 pairs. The long repeated strings
show little change. To isolate hits, repeat the 3,000,001 calls above with
byte 34 at the chosen offset. Restore byte 65 after each call and check
the sum using that offset in place of the length. Time fell 11.9–13.1%
at offsets 0 and 7 of eight bytes and 8.2–9.0% at offsets 0, 7, 8 and 15
of sixteen bytes. At offset 94 of 96 bytes it fell 4.2%.

With the newer lowerer at 16890ad919, replaying the same two optimized
modules for 25 more pairs gave 123.81 and 120.95 ms on 100,000 records.
Paired time fell 2.13% (23 pairs faster), cycles 2.39% (all 25) and
instructions 1.48%. The object grew from 79,030 to 79,038 bytes.
Executable size and median peak footprint were unchanged at 99,928 and
1,425,816 bytes. The 256-byte control took 1.57% longer with 0.14%
fewer cycles. Short runs varied with host load.

## Looking up JSON pointers

For the [pointer scan](../../lyren/std/encoding/json/names.lyr)
compare `d3319904b4` with the change using the same packed compiler and
`lyr build --dialect full`. The new loop tests slash and tilde together,
then validates escapes from the first tilde. On M2 Max the two
`cmeq.16b` comparisons feed an `orr.16b`. The empty pointer check now
uses length. [Tests](../../tests/stdlib/encoding/json/find.lyr) include
a NUL, an escaped slash and an invalid tilde at a block boundary.

For a lookup process read the object and pointer separated by NUL.
Parse once and sum 400,000 calls to `json.find`, counting a miss as
zero. Check the sum and include startup. Use this member order.

```json
{"message":{"usage":{"input_tokens":13,"output_tokens":3}},"foo":[19],"a/b":21,"a~b":22,"k":16,"":5}
```

For the length series append one member with a key of repeated `x`
and value 9. For the miss leave it out. Warm up with two pairs, then
alternate order for 25 pairs. The columns give median process times
and median paired changes. Counters are from `/usr/bin/time -l`.

| Pointer | Before (ms) | After (ms) | Time | Cycles | Retired |
| --- | ---: | ---: | ---: | ---: | ---: |
| /message/usage/input_tokens | 28.02 | 25.56 | −8.8% | −10.3% | −13.0% |
| /message/usage/output_tokens | 30.15 | 26.89 | −10.7% | −12.2% | −12.0% |
| /foo/0 | 20.45 | 20.28 | −3.5% | −6.5% | −0.2% |
| /a~1b | 41.04 | 39.85 | −2.9% | −3.4% | +1.2% |
| /a~2b | 10.84 | 9.20 | −15.2% | −24.7% | −20.9% |
| / and 16 x | 27.00 | 21.75 | −19.4% | −22.7% | −21.0% |
| / and 128 x | 64.92 | 27.62 | −57.5% | −61.2% | −56.5% |
| / and 128 x, miss | 58.97 | 22.01 | −62.6% | −66.9% | −64.9% |

Median peak footprint stayed flat. In the full JSON Lines driver,
25 pairs on the first 20,000 records from a file took 0.9% less time.
Five pairs on all 100,000 records piped to stdin took 1.9% more.
Both produced the expected totals. There was no clear overall gain.
