# The speed of the library

[Benchmarks](../README.md) · [XML character validation](xml.md) · [Byte quoting](quote.md) · [Text blocks](text_blocks.md) · [HTTP heads](http.md)

Each program here makes its input itself, does its work with
[env.std.vec](../../../lyren/std/vec.md),
[env.std.hash_map](../../../lyren/std/hash_map.md),
[env.std.text.builder](../../../lyren/std/builder.md),
[env.std.sorted_map](../../../lyren/std/sorted_map.md),
[env.std.heap](../../../lyren/std/heap.md),
[env.std.deque](../../../lyren/std/deque.md),
[env.std.checksum](../../../lyren/std/checksum/README.md),
[env.std.encoding](../../../lyren/std/encoding.md),
[env.std.num.big](../../../lyren/std/big.md),
[env.std.testing.sample](../../../lyren/std/sample.md),
[env.std.text.scan](../../../lyren/std/scan.md) or
[env.std.regex](../../../lyren/std/regex/README.md) and prints a line that depends
on every item. The report times them alone or beside ports in
Go, Rust, MoonBit and C++. It stops if two programs of one name print
different lines. The numbers of `samples` are the ones that each library draws, so
its line only says that all of them passed.

| Program | Work | Lyren | Go | Rust | MoonBit |
| --- | --- | --- | --- | --- | --- |
| `sort` | 1,000,000 numbers in no order | `sort_unstable` | `slices.SortFunc` | `sort_unstable_by` | `sort_by` |
| `stable` | 500,000 records by a key that many share | `sort` | `slices.SortStableFunc` | `sort_by` | `stable_sort_by` |
| `search` | 2,000,000 searches in 100,000 numbers | `search` | `slices.BinarySearchFunc` | `binary_search_by` | `binary_search_by` |
| `sweep` | 3,000,000 numbers: keep some, turn round, rotate, drop neighbors | `retain`, `reverse`, `rotate`, `dedup` | `slices`, three `Reverse` to rotate | `Vec` | `Array`, a loop to rotate |
| `tally` | 4,000,000 counts of 500,000 numbers, 1,000,000 looks, every third key out, 1,000,000 more counts | `update`, `get`, `remove` | `map` | `HashMap` | `HashMap` |
| `names` | 3,000,000 looks for texts among 200,000 that are there and as many that are not | `insert`, `get` | `map` | `HashMap` | `HashMap` |
| `lines` | 1,500,000 lines of words and a number in one text, then a search from its end | `add`, `add_u64`, `text.cut_last` | `strings.Builder`, `strconv` | `String`, `write!` | `StringBuilder` |
| `timers` | 100,000 numbers in a heap, 2,000,000 times the first one out and a later one in, then all out | `push`, `pop` | `container/heap` | `BinaryHeap` of `Reverse` | `PriorityQueue` |
| `window` | The greatest of each 1,000 neighbors among 4,000,000 numbers, then 4,000,000 times the first of 100,000 waiting numbers to the end | `push_back`, `pop_front`, `pop_back`, `first`, `last` | a ring in a slice, written out | `VecDeque` | `Deque` |
| `sums` | The CRC-32 and the Adler-32 of 64,000,000 bytes, 4,000,000 at a time | `crc32.add`, `adler32.add` | `hash/crc32`, `hash/adler32` | loops of its own | loops of its own |
| `letters` | 3,000,000 bytes as Base64 and back, 16 times | `base64.add`, `base64.into` | `encoding/base64` | | `encoding/base64` |
| `rows` | A table of 500,000 rows with five cells as CSV, then the bytes and the numbers of all cells | `csv.add`, `csv.fold` | `encoding/csv` | | `encoding/csv` |
| `documents` | A JSON text of 100,000 objects as a value, the sum of a number in each, and the value as a text | `json.parse`, `json.member`, `json.encode` | `encoding/json` | | `json` |
| `digits` | The first 3,000 digits of pi by the series of Gibbons, on numbers that grow to 50,000 bits | `times`, `plus`, `less`, `over` | `math/big` | | `bigint` |
| `powers` | 3^200,000 as a decimal text and back, then 24 powers of a number of 2,048 bits, each divided by a third number | `power`, `shown`, `parse`, `power_in` | `math/big` | | `bigint` |
| `samples` | 1,000,000 rows of up to 20 numbers that a test draws and turns round twice, then 1,000,000 pairs of numbers | `sample.each`, `sample.fill`, `sample.draw` | `testing/quick` | | `quickcheck` |
| `groups` | 3,000,000 numbers under 200,000 keys, each group in order, then the one in its middle | `hash_map.push`, `change`, `look`, `sort_unstable` | `map` of slices, `slices.SortFunc` | `HashMap` of `Vec` | `HashMap` of `Array` |
| `roads` | 1,000,000 places with 6,000,000 neighbors, then all of them in the order of their distance from the first | `vec` of vecs, `grow`, `push` | slices of slices | `Vec` of `Vec` | `Array` of `Array` |
| `reads` | The 1,500,000 lines of `lines` in a file, its lines four times and its words once | `scan.lines`, `scan.word`, `fs.open` | `bufio.Scanner` | `BufReader`, `read_line`, `split_ascii_whitespace` | |
| `spans` | 2,000,000 counts of 500,000 numbers in a map in order, every third key out, 1,000,000 looks for the next key, 200,000 sums between two keys, then the first 100,000 keys out | `update`, `remove`, `first_from`, `look_between`, `pop_first`, `look` | | `BTreeMap` | `sorted_map` |
| `shelf` | 2,000 records in order, 1,000,000 times one more in its place and one out from anywhere, and every 1,000 times half of them to another row and back | `bound`, `insert`, `remove`, `split_off`, `extend` | `slices.BinarySearchFunc`, `Insert`, `Delete`, `append` | `partition_point`, `insert`, `remove`, `drain`, `extend` | `binary_search_by`, `insert`, `remove`, `drain`, `append` |
| `finds` | A log of 100,000 lines and 7,000,000 bytes: the parts of its dates, the words that end with ed, the addresses, something that is not there, and every date in another order | `parse_in`, `first`, `after`, `groups_of`, `fold`, `occurs`, `replace` | `regexp` | | `Regex` |
| `nodes` | A DAG of 8,192 six-word nodes in one `vec u32`: 2,000 evaluation sweeps, 1,600 structural hash sweeps, and 1,600 read-only verification sweeps through small bounds-guarded accessors | `vec`, `push`, bounds-guarded indexing | slice indexing | `Vec` indexing | `Array` indexing |
| `fresh` | 1,000,000 new vecs of 16 words, each filled and read in order | `empty_in`, `push`, `look` | | `Vec::new`, `push`, `fold` | |
| `reuse` | The same words in one vec, cleared between batches | `truncate`, `push`, `look` | | `clear`, `push`, `fold` | |

Programs that compare or test items take the order or test as a function. The
maps of the other languages hash as they do by default. Run the report
from the repository root on Linux x86-64 or Apple silicon. `reads` writes `.work/reads.txt` there and
removes it again.

The [entry point](../reports/std_host.lyr) selects the comparison ports
and the [shared driver](../core/driver.lyr) chooses the table and checks
the answers. The [native host](../reports/host.lyr) captures raw streams.
Join the imports first.

```sh
work=$(mktemp -d)
tools=$(dirname "$(cat .work/boot-path)")
bash .x/join.sh --tools "$tools/workspace-tools" -- \
  .x/bench/reports/report_imports.lyr lyren/build/native/records.lyr \
  .x/native_host.lyr .x/bench/reports/host.lyr .x/bench/reports/std_host.lyr |
  "$tools/bind" | "$tools/link" > "$work/report"
if [ "$(uname -s)" = Darwin ]; then
  mv "$work/report" "$work/report.o"
  /usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$(xcrun --sdk macosx --show-sdk-path)" -lSystem \
    -o "$work/report" "$work/report.o"
fi
chmod 700 "$work/report"
"$work/report" "$tools/lyr" "$work" 7
```

Run `"$tools/lyr" exec .x/bench/std/check_report.lyr` to check buffer reuse,
separate output and shared storage independently of the host.

The last number is how many times each program runs. In each round every program runs
once, and the first one in the round changes. One round more comes first and does not
count. A cell has the
lowest time in milliseconds and in brackets the median, from the start of the process to
its end.

The repository takes [no more sources](../../languages/README.md#where-it-runs) in other
languages, so the programs to compare with stand elsewhere. Give their folder behind the
number, and the names of some programs behind that, as in `7 "$others" sort stable`. The
folder has `go/sort.go`, `rust/sort.rs` and `moonbit/sort/main.mbt`, and the same for the
other names. Each has the numbers of the Lyren program, the seeds and the steps of the
generator included, and uses what the table above names. A column stays empty without a
folder, without the compiler or where the folder has no file for a name, since the library
of that language has nothing to compare. The earlier table uses `go build` of go1.27.5,
`rustc -O` 1.100.1 and `moon build --target native --release` of moon 0.1.20261218.

### Comparing with C++

Since 2 January 2027, a directory named `cpp` under `OTHERS` adds C++ after
MoonBit. Without that directory the four original columns stay as they were.
Put each port in `cpp/NAME.cpp`. The report runs `g++ -O3 -o DIR/cpp-NAME
OTHERS/cpp/NAME.cpp`. Check the compiler on PATH before recording results.
For example, on a Mac the command named `g++` can run Apple Clang.

```sh
g++ --version
rustc --version
"$work/report" "$tools/lyr" "$work" 7 "$others" fresh reuse search
```

For `fresh` and `reuse`, start with an empty `std::vector<uint32_t>` and use
`push_back` for every word. Create a new vector per batch in `fresh` and call
`clear` on the same vector in `reuse`. For `search`, use `std::lower_bound`,
then check whether the element at that position equals the key. Keep the
same generators, wrapping word arithmetic and order of reads as in
[batches.lyr](batches.lyr) and [search.lyr](search.lyr).

Check the report with just `fresh.cpp` and `search.cpp` in the C++ directory.
The middle C++ cell must be empty even if a previous run left a binary there.
A missing `moonbit` directory leaves that column empty too. A project that
exists but fails to build stops the report. To check output rejection, change
the final sum in one port by one and expect `Two programs differ.`

[core.md](../../../lyren/std/core.md#speed) has the Lyren results and the earlier comparison.
The reports tell what changed it for
[vecs](../containers.md#a-vec-in-place--2026-12-26), for
[maps](../containers.md#a-map-in-place--2026-12-26) and
[their keys](../containers.md#a-row-of-texts-in-place--2026-12-26), for
[texts](../containers.md#a-text-that-grows--2026-12-26), for
[heaps](../optimizer.md#the-first-of-many--2026-12-26), for
[deques](../optimizer.md#a-row-with-two-ends--2026-12-26), for
[checksums and encodings](../optimizer.md#data-for-others--2026-12-26), for
[long numbers](../optimizer.md#words-of-64-bits--2026-12-27), for
[tests](../performance.md#tests-that-draw-values--2026-12-27), for
[vecs of vecs](../containers.md#vecs-in-a-vec--2026-12-27), for
[files](../performance.md#a-file-by-lines--2026-12-27), for
[maps in order](../containers.md#a-map-in-order-in-place--2026-12-27), for
[items that move](../containers.md#items-that-move--2026-12-27) and for
[regular expressions](../performance.md#searches-with-an-expression--2026-12-27).

The [build plans](../core/programs.lyr) give the driver the fixed arguments
and paths. The driver keeps the output directory and program names as
records, so their length does not depend on a command buffer. Go, Rust and
C++ build one source at a time. MoonBit builds the directory once, then the
report looks for each program under `native/release/build/NAME/NAME.exe`.

The report checks Go, Rust and C++ source paths and built MoonBit executables
with [standing_kind](../../../lyren/build/native/records.lyr). This follows
links without launching a process for each path. A missing target leaves
an empty cell. An existing target still goes to the compiler or launcher.
Check this distinction with
`"$(cat .work/boot-path)" exec .x/bench/core/check_ports.lyr`.

The default report reads [programs.txt](programs.txt) in order. Explicit
names bypass the list and keep their order, including repeats. To add a
program, write it here, append its lowercase source stem followed by LF
to the list and update the count in [library_entry](../core/programs.lyr).
Check the [reader](../core/programs.lyr) from the root after boot with
`"$(cat .work/boot-path)" exec .x/bench/core/check_programs.lyr`.

## Seven library workloads on 2 January 2027

On an Apple M2 Max with macOS 26.6.2, we built Lyren at `a6a017bb0c`,
the Rust ports with rustc 1.98.1 `-O` and the C++ ports with Homebrew
g++ 13.2.0 `-O3` and the macOS 13.3 SDK. All seven used local ports
with the generators and operations in the table above. For C++ use
`std::sort`, `std::stable_sort` by key, the vector operations in order
for `sweep` and a min-heap with `std::priority_queue` for `timers`.
The workloads match. Library implementations can use different algorithms.

Time whole processes in milliseconds with the
[rotation and load checks of awfy](../awfy/README.md#results-on-2-january-2027).
Take the median of nine rounds after one warmup. Require exit zero and the
same output, removing the final `value ()` line only for Lyren programs that
return unit. Both `fresh` and `reuse` return an exit status.

| Program | Lyren | Rust | C++ | Lyren / Rust |
| --- | ---: | ---: | ---: | ---: |
| `sort` | 50.06 | 24.91 | 96.07 | 2.01 |
| `stable` | 91.33 | 14.42 | 56.46 | 6.33 |
| `search` | 228.76 | 45.95 | 225.16 | 4.98 |
| `sweep` | 37.16 | 31.21 | 45.06 | 1.19 |
| `timers` | 206.95 | 142.06 | 171.26 | 1.46 |
| `fresh` | 70.76 | 166.17 | 319.22 | 0.43 |
| `reuse` | 26.76 | 27.37 | 37.24 | 0.98 |

The largest gaps to Rust were stable sorting by key and binary search.
Creating short vectors took less time in Lyren than in either port.
Reusing the vector brought the Lyren and Rust times within 3%.

The [3 January comparison](probes.md) holds the probes and rotations
fixed between languages. It also tests six query distributions where
replacing the comparison branch with selects made search slower.

## The cost of growing a short vec

[Fresh](fresh.lyr) and [reuse](reuse.lyr) share [one loop](batches.lyr)
that pushes 16 consecutive words and folds them in order. Fresh starts
each batch with zero capacity. Reuse truncates to zero length and keeps
the previous capacity. The difference includes growth, copying, releasing
storage and resetting the vec. It does not count calls to the allocator.

Independently of the batches, start at 7 and replace the sum by
`31 * sum + i` modulo 2^32 for each `i` from 0 through 15,999,999.
Both programs require `1690210823` before printing a line. A short batch
or a wrong sum ends the program with status 1, even with no other language
in the report. [Check](check_batches.lyr) the empty input, one batch, two
batches and a rejected sum with the first command below. The second command
uses the report built above and a folder of optional ports.

```sh
"$tools/lyr" exec .x/bench/std/check_batches.lyr
"$work/report" "$tools/lyr" "$work" 7 "$others" lines fresh reuse search sweep
```

To time Lyren alone, build each program with
`"$tools/lyr" build .x/bench/std/fresh.lyr --out "$work/fresh"`,
changing both names. Check the build log for `through Coda` before
attributing a result to that backend. [The measurements](../containers.md#short-vecs)
also compare text construction, search and filtering on the same host.

## Finding a byte in a NEON mask

The [AArch64 scan](../../../coda/graph/reduction.md#sixteen-bytes-in-a-vector)
for one test moves both halves of a comparison mask to integer registers. The common
no-match path tests their union. Only a hit needs a byte index.

On Apple M2 Max, replay the same Full `reads` input to `optimize` with
`wide bare lanes aarch64`, verify, lower with `aarch64_macos` and link
with Apple clang 21. Compare the packed mask in e77a74bb33 with the two
halves. Run in a private checkout without an existing `.work/reads.txt`.
Include launch, file creation, four line scans, the word scan and removal.
Check the two output lines on every run, followed by `value ()`.

```text
6000000 162620160
8068390 34086650
```

After two warmup pairs, 25 pairs alternated which ran first. Elapsed
times in milliseconds (minimum, median, maximum) went from
537 / 580 / 690 to 493 / 539 / 803. Time fell in 16 pairs and cycles
in all 25. The median paired changes were −6.3% time, −6.3% cycles and
−1.2% instructions. The median peak footprint from `/usr/bin/time -l`
was 68,600,264 bytes for both. The object shrank from 51,571 to 51,539
bytes and both programs occupied 83,544 bytes.

The [JSON Lines](../json_lines.md#unsigned-byte-scans-on-apple-silicon)
control was noisy. Paired times varied from −9.4% for the standard
input to +9.0% for 256-byte strings, with cycles changing by +0.4%
and −1.2% respectively. These runs do not establish a JSON speedup.

### Packed ASCII checks in `str.from_utf8`

[The UTF-8 helper](../../../lyren/coda/text_rt.lyr) checks the high
bits of two eight-byte loads together. When two to fifteen bytes remain,
a pair of loads from the ends covers the rest. Both loads fit, even
when they overlap. A high bit sends the original position to the
character decoder. Adjacent multibyte characters stay there until an
ASCII byte leaves room for sixteen more bytes.

On Apple M2 Max, build [reads.lyr](reads.lyr) with
`lyr build .x/bench/std/reads.lyr --out PROGRAM`.
Compare 0cc4f55ef2 with this helper using the same packed driver and
native backend, rebuilding only `coda_finish`. Use the output and file
precautions above. After two warmup pairs, alternate the order for 25
pairs. Include launch and file work. Both binaries were 50,536 bytes.

| Measure | Eight-byte loop | Paired loads | Median paired change |
| --- | ---: | ---: | ---: |
| Elapsed ms, min / median / max | 395 / 423 / 2,773 | 351 / 413 / 1,724 | −6.4% |
| Median cycles, millions | 959 | 838 | −12.4% |
| Median retired instructions, millions | 3,221 | 2,860 | −11.2% |
| Median peak footprint, bytes | 43,417,960 | 43,401,576 | −0.04% |

The host was busy. Elapsed time fell in 16 pairs, cycles and instructions
in all 25. Keep the timing outliers. Counters and footprint come from
`/usr/bin/time -l`. The [slice tests](../../../tests/stdlib/text/utf8/windows.lyr)
check short tails, malformed bytes and the first error after a full block.

### Single-byte searches in directory listings

A single byte can match at the very end of a slice. The [text
library](../../../lyren/std/text.lyr) uses that one bound in
`seek_byte` for a cut, the next field and a one-byte count. Longer
needles keep their own last possible starting position. On AArch64
the loop still uses a guarded vector load and `cmeq.16b`.

Compare fffb54627d and this change with the same Full driver built at
808a2ea926 on Apple M2 Max. Use `git ls-tree --name-only -rz 6534ca267a`
for 22,031 paths in order. For names take the bytes after the last slash
in each path. Build each probe with `lyr build`.

- For `cut_ascii`, use one item per line, repeat the input 50 times,
  read with `scan.line` and cut at the first dot or slash. Check the
  number of lines, the number of hits and the sum of prefix lengths,
  using the whole length on a miss.
- For `split_ascii` and `count`, read the NUL-terminated items once with
  `gather_input` and decode them with `str.from_utf8`. Repeat the scan
  100 times. Check the number of fields including the terminal empty one
  and the sum of their byte lengths, or the counts of NUL and slash.

Run two warmup pairs and 25 measured pairs alternating the first program.
Include launch and input. Times are process medians in milliseconds.
Changes are medians of paired percentages. Counters use `/usr/bin/time -l`.

| Operation | Input | Before | After | Time | Cycles | Instructions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Cut at dot | Names | 36.81 | 33.34 | −10.1% | −11.1% | −10.8% |
| Cut at dot | Paths | 47.80 | 43.63 | −8.7% | −9.4% | −9.8% |
| Cut at slash | Names | 42.54 | 38.11 | −10.3% | −11.3% | −13.3% |
| Cut at slash | Paths | 39.38 | 38.95 | −1.3% | −1.7% | −6.0% |
| Split at NUL | Names | 38.78 | 37.15 | −4.2% | −4.7% | −20.0% |
| Split at NUL | Paths | 42.77 | 40.55 | −5.2% | −5.6% | −18.6% |
| Count both | Names | 40.97 | 38.97 | −4.9% | −5.3% | −25.6% |
| Count both | Paths | 143.93 | 138.60 | −3.7% | −3.9% | −29.5% |

All executables occupied 33,896 bytes. Median peak footprint grew by
16,384 bytes for split and count, fell by that much for the dot cut and
stayed unchanged for the slash cut. The [ASCII tests](../../../tests/stdlib/text/search/ascii.lyr)
cover the last byte, NULs, empty fields and multibyte input.

### Counting Unicode scalars

The [utf8.count](../../../lyren/std/text/utf8.lyr) loop marked continuation
bytes of two eight-byte words, added corresponding byte lanes, then summed
those lanes once. On Apple M2 Max the loop used two guarded 64-bit loads
and one multiply per sixteen bytes. See [64-byte blocks](text_blocks.md)
for the subsequent change. The same Full code runs on the
interpreter. A [test](../../../tests/stdlib/text/utf8/points.lyr) checks
an exact block multiple and an offset slice with a split character.

Compare 084bd48c13 with this change using the same packed driver from
808a2ea926 and `lyr build`. Repeat each input as many
whole times as fit in 850,000 bytes for a buffer or 16,000,000 bytes
for lines. Use `lyren/std/text.lyr` from 084bd48c13 as source.
For mixed and ASCII use one line each, with a final LF.

```text
日本語の文、élève 👩‍💻.
word_count = count_chars (input)
```

Read the buffer with `gather_input`, decode once and sum 128 counts.
For lines, call `scan.line` until EOF and sum one count per line.
Check against the length of the decoded input in Python, excluding
line feeds for the second probe. Include process startup and input.
After two warmup pairs run 25 pairs in alternating order. Times are
medians in ms. Changes are medians of the paired percentages.

| Probe | Input | Before | After | Time | Cycles | Instructions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Buffer | Source | 23.03 | 15.96 | −30.6% | −36.5% | −36.9% |
| Buffer | Mixed | 25.09 | 17.83 | −28.7% | −34.0% | −35.3% |
| Buffer | ASCII | 23.92 | 16.46 | −31.1% | −36.7% | −36.9% |
| Lines | Source | 16.15 | 15.14 | −5.9% | −9.0% | −8.9% |
| Lines | Mixed | 41.99 | 41.23 | −1.9% | −2.0% | −3.2% |
| Lines | ASCII | 15.78 | 15.11 | −3.1% | −4.1% | −8.5% |

All executables occupied 33,896 bytes. Median peak footprint from
`/usr/bin/time -l` stayed unchanged. On lines of eight ASCII letters,
time rose 0.8% and cycles rose 1.5%. Lines of three and seven letters
changed by less than 0.5% in both measures.

### Short remainders in text comparisons

After the eight-byte loop, [the string helper](../../../lyren/coda/str_rt.lyr)
can compare four more bytes at once. A mismatch returns to the original
byte position so the first differing byte still decides the order.
[The word tests](../../../tests/compiler/coda/next/string_programs.txt)
include texts that would compare in the opposite order as integers.

On Apple M2 Max, build [names.lyr](names.lyr) with
`lyr build .x/bench/std/names.lyr --out PROGRAM`.
Compare f9bcf62cb5 with this change using the packed driver from
70e8234d63 and rebuilding only `coda_finish`. Check `200000 2326677007`
on every run. Use two warmup pairs and 31 measured pairs alternating
the first program. Elapsed time includes launch, counters come from
`/usr/bin/time -l`, and changes are medians of paired percentages.

| Measure | Before | After | Change |
| --- | ---: | ---: | ---: |
| Elapsed ms, min / median / max | 232 / 265 / 342 | 223 / 254 / 347 | −3.8% |
| Median cycles, millions | 621 | 598 | −1.5% |
| Median retired instructions, millions | 839 | 814 | −2.9% |

Time and cycles fell in 21 pairs, retired instructions in all 31.
Median peak footprint fell by 16 KiB. Both executables were 33,896 bytes.

For the controls, read two texts separated by NUL with `gather_input`
and `text.cut_ascii`. Compare for equality three million times, swapping
operands each time. Check the number of matches. With identical ASCII
letters, four and twelve bytes took 32% and 29% less time respectively.
Eight, sixteen and 128 bytes stayed within 1%. Nine bytes took 8% longer,
as did a twelve-byte pair differing only at the last byte. One to three
remaining bytes pay for an extra check, and a differing four-byte word
still needs the byte loop.

### ASCII case comparisons in MIME field lookup

Build both versions with the same Full compiler (here `406252ef68` on
an M2 Max). The baseline is `b5050056ba`. Read a search key, a NUL and
a CRLF header block via `gather_input`. Use `fields.parse fields.joined`
once, then `fields.value_of` 750,000 times. In order, the headers are
From, To, Subject, Date, Message-ID, MIME-Version, Content-Type,
Content-Disposition and Content-Transfer-Encoding. Each has a colon,
a space and a five-byte value (`v1vvv` through `v9vvv`). Finish with
an empty line. Check the total value length, 3,750,000 on a hit and
zero on a miss.

After two warm-up pairs, alternate order for 25 process pairs per key.
Times include launch and input. Columns show medians in milliseconds
and median paired changes using a monotonic clock and
`/usr/bin/time -l`. Both executables were 33,896 bytes. Median peak
footprint was unchanged.

| Key | Before | After | Time | Cycles | Instructions |
| --- | ---: | ---: | ---: | ---: | ---: |
| to | 14.24 | 14.76 | +3.4% | +3.7% | +3.5% |
| from | 15.70 | 14.02 | −10.3% | −13.7% | −6.1% |
| subject | 19.43 | 18.38 | −5.7% | −6.7% | −0.4% |
| message-id | 23.96 | 18.17 | −24.0% | −28.3% | −9.0% |
| mime-version | 27.83 | 18.46 | −33.8% | −38.8% | −25.7% |
| Content-Type | 29.13 | 22.03 | −24.3% | −27.7% | −14.9% |
| content-type | 29.35 | 22.68 | −22.4% | −26.1% | −12.1% |
| CONTENT-TYPE | 31.17 | 22.47 | −27.9% | −31.6% | −23.4% |
| content-disposition | 31.30 | 24.00 | −23.4% | −26.7% | −17.3% |
| content-transfer-encoding | 36.23 | 23.04 | −36.4% | −41.0% | −25.8% |
| Content-Base (miss) | 23.61 | 17.85 | −24.4% | −28.9% | −8.0% |
| Content-Length (miss) | 12.93 | 14.02 | +8.6% | +12.8% | +11.7% |

A miss without any equal length cannot benefit from the packed loop.
For a direct control, compare two input strings three million times
with `ascii.same`, swapping the arguments and checking the hit count.
Repeating x against X took 33%, 49%, 57% and 76% less time at 4, 8, 12
and 64 bytes. At 1, 2 and 3 bytes time rose 11%, 3% and 6%. Replacing
the first X with y cost 11% more at 12 bytes. Replacing the last X
instead saved 62%. Median peak footprint fell by 16 KiB in this control.

### Seeking the first byte of a text capture

Use the NUL-terminated output of `git ls-tree -rz --name-only bec9336ad2`
(22,066 paths) and a second input containing only the last component of
each path. Gather once and run `text.split_ascii 0` 100 times. Count
matches and sum the byte lengths of the accepted parts. Check both totals
against an independent byte search. The segment case uses
`http.message.segment`. For the two searches, capture the part before
the first literal with `"${part}.${_}"` or `"${part}.ly${_}"`. For the
anchor, capture the part before the suffix with `"${part}.lyr"`.

Build Full native programs with the same tools on each side, changing
only `coda_finish` from the baseline at `bec9336ad2`. The AArch64
search now contains `ldr q` and `cmeq.16b`. After two warm-up pairs,
alternate process order for 25 pairs on an M2 Max. The first two
columns of measurements show median wall milliseconds including startup
and input. Changes are medians of paired differences in percent. Measure
cycles, instructions and peak footprint with `/usr/bin/time -l`.

| Case | Input | Before | After | Time | Cycles | Instructions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Segment | Names | 94.02 | 63.14 | −32.8% | −34.2% | −44.4% |
| Segment | Paths | 55.57 | 44.03 | −21.2% | −22.7% | −14.3% |
| First dot | Names | 83.48 | 51.67 | −38.2% | −40.2% | −40.9% |
| First dot | Paths | 157.17 | 63.50 | −59.6% | −61.2% | −63.3% |
| First .ly | Names | 96.65 | 64.35 | −33.3% | −34.8% | −36.9% |
| First .ly | Paths | 177.20 | 84.11 | −52.5% | −53.7% | −57.0% |
| Anchor | Names | 40.70 | 40.49 | −0.6% | −0.4% | +0.0% |
| Anchor | Paths | 44.38 | 44.52 | +0.1% | +0.2% | −0.0% |

All executables were 33,896 bytes. Median peak footprint fell by 16 KiB
for first-dot searches and stayed unchanged for the other rows. With
22,066 copies of `.lyr`, the first byte already matches and the extra
setup raised time by 4.7% for the dot and 6.1% for `.ly`. With sixteen
repetitions of `.l` per name, a search for `.ly` cost 3.4% more. The
border matcher still handles all candidates after the first.

### Last separator in a directory listing

Use the same 100 passes over NUL-separated names and paths as in the
capture benchmark, here at `746ffa8dcd` with 22,072 entries. For
`text.cut_last`, count hits and sum the byte lengths before the last
separator. For `text.find_last`, sum the offsets instead. Check both
totals independently with a split from the right. Build both versions
with the Full compiler at `1502d7d2a2`. After two warm-up pairs,
alternate order for 25 process pairs on an M2 Max. Times are median
wall milliseconds including startup and input. Report median paired
percentage changes and use `/usr/bin/time -l` for counters and peak
footprint.

| Operation | Input | Before | After | Time | Cycles | Instructions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Cut at / | Names | 81.66 | 44.70 | −45.5% | −48.0% | −31.5% |
| Cut at / | Paths | 95.77 | 52.27 | −45.4% | −47.6% | −20.2% |
| Find . | Names | 38.54 | 39.43 | +2.5% | +2.5% | +10.1% |
| Find . | Paths | 42.32 | 41.70 | −1.3% | −1.4% | +8.1% |
| Cut at < | Paths | 159.27 | 59.24 | −62.6% | −64.4% | −46.1% |
| Find .ly | Paths | 63.29 | 63.02 | −0.4% | −0.3% | 0.0% |

The less-than sign is an absent-byte control. The three-byte needle
still used the scalar search in this comparison. All programs occupied 33,896 bytes with no
change in median peak footprint on the directory inputs. With 22,072
identical 16-byte strings, a slash at the beginning took 36.7% less
time, a slash at the end took 4.1% more, and all slashes took 6.1%
more. Near the end a scalar search can stop after one byte.

For multi-byte `find_last`, repeat this procedure at `477a9a6abb`
with 22,148 entries and the same packed Full compiler for both
libraries. After two terminal probes the new search combines
first and last byte masks for eight possible starting positions.

| Needle | Input | Before | After | Time | Cycles | Instructions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| tests/ | Paths | 159.57 | 113.66 | −28.7% | −29.6% | −9.8% |
| tests/ | Names | 84.78 | 71.77 | −15.4% | −16.6% | −3.2% |
| .lyr | Paths | 61.77 | 60.42 | −2.2% | −2.6% | +1.6% |
| .lyr | Names | 46.29 | 46.21 | −0.4% | −0.1% | +3.5% |
| .ly | Paths | 61.77 | 59.54 | −3.5% | −3.9% | +0.9% |
| .ly | Names | 46.67 | 48.98 | +5.2% | +5.6% | +3.9% |

Median peak footprint stayed flat. Searching for `.ly` in 128
copies of `x` per field took 45.6% less time. On 32 dots it took
0.9% more, and on 16 copies of `.l` it took 2.4% less.

### Forward substring search in a directory listing

Use the 22,168 paths from `git ls-tree -rz --name-only 46bd66b755`,
without the final NUL. For names take only the final path component.
For 48 passes use `text.split_ascii 0` and `text.find` to count the
hits and sum their byte offsets. Check both totals against splitting
each matching byte string once from the left in Python.

Build a minimal Full package with `lyr build --release`, the packed
compiler including #9344 and the library at `46bd66b755` before and
after changing the first-byte scan. Keep the candidate bound outside
the loop so a NEON load only needs room in the slice. Use the M2 Max
procedure above with two warm-up pairs and 25 alternating pairs.

| Needle | Input | Before | After | Time | Cycles | Instructions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| .ly | Paths | 44.73 | 37.05 | −17.0% | −19.5% | −17.0% |
| .ly | Names | 39.07 | 29.07 | −25.4% | −27.9% | −17.7% |
| .lyr | Paths | 45.18 | 36.86 | −18.2% | −20.2% | −18.5% |
| .lyr | Names | 38.99 | 29.14 | −25.0% | −27.7% | −19.0% |
| tests/ | Paths | 31.00 | 29.73 | −4.1% | −4.8% | −7.5% |
| tests/ | Names | 46.81 | 42.35 | −9.2% | −9.4% | −15.3% |

Each executable was 33,896 bytes. Median peak footprint changed
by at most 16 KiB. A miss may now scan the final bytes that cannot
begin a full match. The first hit beyond the last valid start ends
the search without comparing the rest of the needle.

### Converting ASCII case eight bytes at a time

On M2 Max, use the Full compiler at `1502d7d2a2` with the library at
`a1242c6b99` before and after the packed conversion. In each process
read the source, a NUL and the expected output with `gather_input`.
Split once with `text.cut_ascii 0`. Compare the view of each result
with the expected text and check the total number of matches.
Use Python byte strings for the reference conversion.

Run 300,000 conversions for a header (`Content-Transfer-Encoding`)
or a short name (`From`), and 5,000 for the whole file
`lyren/std/text/utf8.lyr` (8,798 bytes) or 1,024 copies of
`AbCdEfGh`. For MIME, call `media.parse` 300,000 times and check
`name` against the lowercased bytes before the semicolon. The long
type is `application/vnd.openxmlformats-officedocument.wordprocessingml.document; charset=UTF-8`.
For mixed case use
`Application/Vnd.Openxmlformats-Officedocument.Wordprocessingml.Document; Charset=UTF-8`.

Alternate 25 pairs after two warm-up pairs. Below are median process
times in milliseconds, including input and verification, and median
paired changes from a monotonic clock and `/usr/bin/time -l`.

| Operation | Input | Before | After | Time | Cycles | Instructions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| lower | Short | 13.23 | 13.62 | +2.1% | +4.3% | +5.8% |
| upper | Short | 15.83 | 16.62 | +4.6% | +6.3% | +4.8% |
| lower | Header | 21.54 | 15.89 | −26.3% | −31.8% | −27.6% |
| upper | Header | 23.52 | 20.11 | −14.8% | −17.7% | −26.7% |
| lower | Source | 75.70 | 42.28 | −44.3% | −46.6% | −50.6% |
| upper | Source | 87.07 | 43.65 | −50.0% | −52.4% | −53.1% |
| lower | Mixed letters | 74.98 | 37.89 | −49.7% | −52.5% | −53.8% |
| upper | Mixed letters | 77.07 | 39.03 | −49.5% | −52.2% | −53.7% |
| MIME | text/plain | 26.80 | 27.40 | +2.2% | +1.4% | +0.8% |
| MIME | Long | 145.01 | 129.36 | −10.8% | −11.1% | −7.3% |
| MIME | Mixed case | 153.76 | 142.50 | −7.3% | −7.5% | −7.8% |

Unchanged 8 KiB of a single letter took about 62% less time in
either direction. An already normalized header took about 2% more.
Median peak footprint grew 16 KiB for upper and stayed flat for
lower and MIME. Executable sizes held at 33,896 bytes for conversion
and 50,408 for MIME. The AArch64 loop uses a 64-bit load and store,
with masking and addition on eight independent bytes.

### Scanning CSV cells before quoting

Use the NUL-terminated paths from `git ls-tree -rz --name-only 811145c5d8`
(22,085 files) as one column, or use only their leaf names. Compare
the CSV writer at that revision with the long scan, using the same Full
compiler (here a single-job boot at `ef29317539` with the compact S0
bindings). Gather the input once. Clear a builder and traverse the input
with `text.cut_ascii 0`, calling `csv.add csv.comma` and `csv.end_row` for
each path. Repeat 32 times, summing the lengths of the 32 tables. Check
the total against Python's `csv.writer` with one cell per row. For paths
a single table has 941,636 bytes.

On M2 Max, alternate 25 pairs of native processes after two warm-up pairs.
Medians in milliseconds include input and launch. Changes are medians
of paired differences relative to the baseline. Use a monotonic clock
and `/usr/bin/time -l`. For controls replace each path by the given
number of copies of a, or repeat `ab,c` 32 times for an early comma.

| Cells | Before | After | Time | Cycles | Instructions |
| --- | ---: | ---: | ---: | ---: | ---: |
| Paths | 41.58 | 35.43 | −14.6% | −15.7% | −24.1% |
| Leaf names | 31.79 | 32.10 | +1.1% | +1.7% | −1.0% |
| 4 bytes | 18.17 | 19.27 | +8.2% | +9.1% | +4.7% |
| 16 bytes | 22.48 | 23.73 | +5.5% | +7.1% | +3.5% |
| 23 bytes | 25.01 | 26.13 | +4.9% | +5.7% | +3.1% |
| 24 bytes | 25.36 | 20.91 | −17.3% | −20.6% | −20.3% |
| 32 bytes | 28.86 | 23.02 | −20.4% | −23.6% | −26.9% |
| 128 bytes | 76.36 | 32.31 | −57.6% | −60.9% | −50.1% |
| Early comma | 39.93 | 43.13 | +8.2% | +9.5% | +4.7% |

Short cells pay for the length test. An early match gives the vector
loop little work. The writer kept its median peak footprint and its
33,896-byte executable. The mixed `rows` benchmark stayed close at
133.29 and 132.63 ms (−0.5% paired, −0.6% cycles, −0.9% instructions).
Its median peak grew by 16 KiB and the executable stayed at 50,408 bytes.

## Comparing text prefixes and suffixes in words

Use the Full library at 65248a2555 and with the change to
[`text.starts` and `text.ends`](../../../lyren/std/text.lyr).
On Apple M2 Max the scalar loop loads two bytes and checks both limits
on each turn. The new loop compares four bytes with two `ldr w` loads.
Its three-byte tail uses `ldrh` and `ldrb` per slice and a shifted `orr`.
It never needs a fourth byte. The two-byte and single-byte tails use
`ldrh` and `ldrb` respectively.

For the [editor decoder](../../../lyren/examples/editor/key.lyr), take the
15 escape sequences accepted by `sequence` in declaration order. Repeat
the list 1,000 times. Join with NUL without a final separator. Read stdin
once with `gather_input`, validate UTF-8 and call `text.split_ascii 0`
50 times. Run `key.first` on each field. Number up, down, right, left,
home, end, delete, page up and page down from 1 through 9. Check the sum
of the numbers (3,900,000) and the total width (2,600,000 bytes).
Also measure just the first four and just the last seven sequences.

For file filters, join all 22,100 names from `git ls-tree -rz --name-only
65248a2555` the same way. Split 100 times, counting matching names and
their total byte length. Expect 1,726,600 matches and 70,583,700 bytes for
the suffix `.lyr`, or 156,700 matches and 7,342,200 bytes for the prefix
`tests/compiler/coda/`. Check all results independently with byte-string
prefix and suffix comparisons.

Build both versions with the same packed compiler and `lyr build --dialect
full`. Include process launch and input. After two warmup pairs alternate
order for 25 pairs, using `/usr/bin/time -l` for counters. Times are medians
in milliseconds. Percentages are medians of paired changes.

| Input | Before | After | Time | Cycles | Instructions |
| --- | ---: | ---: | ---: | ---: | ---: |
| All 15 keys | 33.98 | 27.53 | −18.9% | −21.6% | −27.6% |
| First four keys | 9.54 | 8.81 | −6.7% | −11.6% | −18.1% |
| Last seven keys | 24.28 | 19.43 | −19.6% | −23.2% | −30.0% |
| Suffix `.lyr` | 44.89 | 42.39 | −4.8% | −5.1% | −20.2% |
| Prefix `tests/compiler/coda/` | 42.22 | 40.16 | −5.1% | −5.8% | −27.2% |
| Prefix `lyren/` | 39.98 | 39.85 | +0.0% | −0.2% | −5.5% |
| Prefix `l` | 39.89 | 39.48 | −1.1% | −1.1% | +0.1% |

All 25 pairs favored the change on the full key list. Replacing each path
with `a` made the `.lyr` filter take 1.1% longer. The suffix executable
kept its size of 33,896 bytes and median peak footprint grew by 16 KiB.
The key decoder stayed at 33,896 bytes with median peak 1,130,808 bytes.

## Counting single-byte matches in source files

The [goal feedback tool](../../../tests/experiments/goals/feedback.lyr)
counts newlines to locate a goal. Compare the Full library at 9786f69def
with the [packed count](../../../lyren/std/text.lyr) on Apple M2 Max.
Build both with the same packed compiler and `lyr build`.
The original calls the byte search once per match. The new code seeks
twice before counting blocks. A missing or unique delimiter therefore
still benefits from the NEON search (`cmeq.16b`). The 32-byte loop uses
four `ldr x` loads, exact byte masks, shifted adds, a multiply and a shift
by 56. This loop uses portable integer operations.

Read stdin with `gather_input` and check UTF-8 once. Sum 2,048 calls
to `text.count "\n"` on the same input. Verify every sum independently
by counting bytes equal to 10 and multiplying by 2,048. Include process
startup and output. After two warmup pairs alternate order for 25 pairs.
Report median elapsed milliseconds and median paired changes, with cycles
from `/usr/bin/time -l`. The first two files are in `tests/experiments/goals`
and the others in `lyren/std`.

| Input | Before | After | Time | Cycles |
| --- | ---: | ---: | ---: | ---: |
| feedback.lyr | 14.74 | 8.22 | −44.5% | −59.3% |
| report.lyr | 16.97 | 8.92 | −47.3% | −61.3% |
| encoding/json.lyr | 23.36 | 10.73 | −54.3% | −64.4% |
| net/url.lyr | 23.29 | 10.88 | −53.3% | −63.6% |
| 16 KiB without LF | 7.84 | 7.83 | −0.8% | +0.8% |
| 16 KiB with LF every 256 bytes | 8.52 | 9.11 | +7.0% | +11.0% |
| 16 KiB with LF every 8 bytes | 17.30 | 9.29 | −47.5% | −60.5% |
| 16 KiB of LF | 98.85 | 9.80 | −90.1% | −93.8% |

For the controls fill all other bytes with `x`. Both executables were
33,896 bytes with the same median peak footprint. The search alone can
still be faster on sparse repeated matches.

For a shorter workload, take the prefixes of `feedback.lyr` of lengths
0 through 719. Terminate each with NUL. Use `text.split_ascii 0` for
100 rounds, counting LF in every field. Check the number of fields and
the sum of the counts. The prefix run fell from 18.50 to 12.69 ms
(−31.5% paired). With 44,444 copies of seven `x` bytes and one LF,
each followed by NUL, the run took 4.9% longer. With 779 copies of
one LF followed by 511 `x` bytes and NUL, time changed by −0.1%.
The median peak footprint for this driver fell by 16 KiB.

## Searching for HTML entities

Compare the Full library at 14a8c021a2 with the fixed byte sets in
[the encoder](../../../lyren/std/encoding/html.lyr) on Apple M2 Max.
The old scan combined four table lookups at a time. Now the content
search checks for ampersands and both angle brackets. Attribute values
also check for both quotes. After each entity in a chunk, check the next
byte directly. A scan inside the chunk can only see the remaining room.
The native loops use `ldr q` and three or five `cmeq.16b` instructions.
The eight-byte tail duplicates one bounded load with `dup.2d`.

Build separate drivers with the same `lyr build`. Read the
original and its expected output separated by NUL. Use the base revision
for all input files. Check each result from `html.encode` or
`html.encode_value` against Python's `xml.sax.saxutils.escape`, adding
`&quot;` and `&#39;` for the quotes in values only. Repeat 512 times for
files, 25,000 for inputs over 100 bytes and 200,000 for shorter ones.
Check the final count. After two warmup pairs, alternate process order
for 25 pairs. These are median paired changes including process startup,
with cycles from `/usr/bin/time -l`.

| Input | Content time | Content cycles | Value time | Value cycles |
| --- | ---: | ---: | ---: | ---: |
| lyren/std/README.md | −27.0% | −45.1% | −24.9% | −40.1% |
| lyren/syntax/lexer.lyr | −19.3% | −21.9% | −16.7% | −19.2% |
| lyren/std/encoding/html.lyr | −18.4% | −23.2% | −15.7% | −19.9% |
| `class-identifier` | −15.2% | −23.4% | −13.2% | −22.0% |
| 512 copies of `x` | −43.6% | −59.3% | −41.6% | −56.3% |
| Eight copies of `<a x='y'>&"</a>` | −9.5% | −11.9% | −3.0% | −4.3% |
| `a&b` | −1.3% | −1.7% | −1.3% | +0.3% |

Both drivers stayed at 33,896 bytes. Median peak footprint fell by
16 KiB. The three-byte control shows little difference.
