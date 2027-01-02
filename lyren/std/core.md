# What a core library needs

[Plan of the standard library](surface.md)

The [plan](surface.md) lists every module and what each one waits for. This page is about
the part of it that ordinary programs reach for first: what the core libraries of Go, Rust
and MoonBit have, what `lyren/std` has of that today, and in which order the rest comes.
Each step ends with programs that measure the new module against these three languages, and
what makes Lyren slow there is repaired before the next step.

Read on 2026-12-26: the standard library of go1.27.5, `core`, `alloc` and `std` of Rust
1.100.1, and `moonbitlang/core` of moon 0.1.20261218.

## Order

| Step | Module | Go | Rust | MoonBit | Why it stands there | State |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | [`vec`](vec.md): search, sort, retain, remove | `slices`, `sort` | `slice`, `Vec` | `array` | Every program keeps items in a row, and the steps below are built on one | done |
| 2 | [`hash_map` and `hash_set`](hash_map.md) that change in place | `map` | `HashMap`, `HashSet` | `hashmap`, `hashset` | The [map](map.md) is a tree, so each look takes a walk of comparisons and each change new nodes | done |
| 3 | [`text.builder`](builder.md) | `strings.Builder`, `bytes.Buffer` | `String` | `StringBuilder`, `buffer` | A text of many parts copies the first ones again and again | done |
| 4 | [`heap`](heap.md) | `container/heap` | `BinaryHeap` | `priority_queue` | Schedulers and searches for the shortest way need the least item over and over | done |
| 5 | [`deque`](deque.md) | `container/ring` | `VecDeque` | `deque` | The [queue](queue.md) makes a cell for each item and takes from one end alone | done |
| 6 | [`checksum`](checksum/README.md), [`encoding.base64`](encoding.md#base64), [`encoding.csv`](encoding/csv/README.md), [`encoding.json`](json.md) | `encoding/...`, `hash/crc32` | none | `encoding/...`, `json` | Programs trade data with others | done |
| 7 | [`num.big`](big.md) | `math/big` | none | `bigint` | [Exact numbers](exact.md) stop at 128 bits | done |
| 8 | [`testing.sample`](sample.md), [`testing.bench`](bench.md) | `testing/quick`, `testing.B` | none | `quickcheck`, `bench` | The programs that measure the steps above keep their own clocks | done |
| 9 | Groups: a vec or a map of vecs, [`hash_map.push` and `change`](hash_map.md), [`look_chunks`, `look_runs` and `grow`](vec.md) | `slices.Chunk`, `slices.Grow` | `Entry`, `chunks`, `chunk_by` | `chunks`, `chunk_by`, `makei` of `array` | The neighbors of a place, the rows under a key and the cells of a row are lists in a list | done |
| 10 | [`text.scan`](scan.md): the lines and words of a file and of the standard input, one after another, and [`fs.open`](fs/README.md#a-file-piece-by-piece) | `bufio.Scanner` | `BufRead::lines` | `lexbuf`, `async/io` | Most programs read their data by lines, and one that read a file went without the passes of Coda | done |
| 11 | [`sorted_map` and `sorted_set`](sorted_map.md): a map in the order of its keys that changes in place, with the next key and all between two | none | `BTreeMap`, `BTreeSet` | `sorted_map`, `sorted_set` | `hash_map` has no order, and the [map](map.md) that has one makes new nodes for each change | done |
| 12 | [`vec`](vec.md): `insert`, `split_off`, `extend` for items that move | `slices.Insert` | `Vec` | `insert`, `drain` of `array` | The rest of step 1 | done |
| 13 | [`regex`](regex/README.md) | `regexp` | none | `Regex` in `string` | A search that `find` and `matches` of a [text](text.md) cannot say | done |
| 14 | [`net.url`](url.md) | `net/url` | none | `net/url` | Programs need the parts of a link to follow it | done |
| 15 | `compress.deflate` | `compress/gzip` | none | `compress/gzip` | Files and answers of servers come packed, and the [checksums](checksum/README.md) of both formats are here | unpacking, the frames of zlib and gzip, and packing with fixed or fitted codes or none, also into both frames, done |
| 16 | `text.diff` | none for programs | none | `diff` | A test that misses could show the lines that differ | changes and unified done |

Steps 9 to 16 came on 2026-12-27, when the first eight were done. A step stands before
another one if more programs need it or if it shows more of what makes Lyren slow.
Cryptography stays [an interface](surface.md#cryptography), although Go and MoonBit have
it.

What the three have and `lyren/std` has too: options and results, orders, lists, sets and
maps in order, queues, texts with `split`, `trim` and `replace`, reading and writing of
numbers, bits, mathematics, random numbers, times, paths and files. The
[index of the modules](modules.md) names them.

What stays out: a type of its own for shared cells (`Rc`, `Ref`), since a loan does most of
that, and `lazy`, which [functional.md](functional.md) decides.

## Where to pick up

Steps 1 to 14 are on main. Steps 15 and 16 have begun. The
[library in S0](README.md) has a part of each, whose cases show what the answers are:

| Step | In S0 | To decide or to write |
| --- | --- | --- |
| 14, `net.url` | [`url` and `query`](../bootstrap/wire/README.md#urls): `parse`, `join`, `resolve`, the target and the host of a request, and the pairs of a query | [`parse`](url.md) lends the parts from the text in a record with an `option str` for each, evaluated and native. `join` writes them as one text again, `resolve` follows a link, and three functions tell the target, the host and the port of a request. [`query`](url.md#query-pairs) reads and writes the pairs of a query |
| 15, `compress.deflate` | [Unpacking](compress/README.md) a stream of RFC 1951 with a limit for its size | [`zlib`](compress/README.md#the-frame-of-zlib) reads the frame of RFC 1950 and [`gzip`](compress/README.md#the-members-of-gzip) the members of RFC 1952, and both check the sums. [`pack`](compress/README.md#packing) writes a stream with the fixed codes, codes that fit the data, or blocks without codes, and `zlib.write` and `gzip.write` put the frames around it. A choice between copies is to write |
| 16, `text.diff` | [`changes` and `unified`](../bootstrap/text/diff.lyr), by the search of Myers | [`changes`](diff.md) gives a list of the lines that go and come and `unified` the format of `diff -u`, evaluated and native. `line_changes` does the same on slices of lines. Whether `expect` of [testing](testing.md) shows it is to decide |

Four repairs come next in Lyren itself, those that more programs would notice first:

1. Room for [long programs](#what-the-language-lacks). `regex` and `sorted_map` do not fit
   in one program, and each module that grows makes more of such pairs.
2. A pass of Coda that moves loads out of a loop. The search in `sorted_map` waits for it,
   see [Speed](#speed).
3. The upper 64 bits of a product in Coda, for `num.big`.
4. Destructors that run, so that a file closes itself. That is
   [issue 3114](https://github.com/lyren-lang/lyren/issues/3114).

A step ends with a page, laws and a transcript for the module, as the
[skill for the library](../../.agents/skills/lyren-stdlib/SKILL.md) says. Then a program in
[.x/bench/std](../../.x/bench/std/README.md) runs beside the other languages. What it shows
to be slow or refused gets a repair with a regression, and the new times go into the table
below.

## Speed

### Lyren on 31 December 2026

Both revisions ran the [library programs](../../.x/bench/std/README.md) on the
[same VM](../../.x/bench/awfy/README.md#results-on-31-december-2026) as Are We Fast Yet.
Each cell gives the minimum and (median) whole-process time in milliseconds
for 15 runs after one warmup. To repeat the measurement, run each revision's
report with `taskset -c 6`, a run count of 15 and no external programs.

The 15 programs common to both revisions printed identical output. A dash
marks a program absent from the earlier suite. Both the compiler and the
programs changed between revisions.

| Program | `feb1d410d4` (27 Dec) | `b272570bdf` (31 Dec) |
| --- | ---: | ---: |
| `sort` | 163.5 (163.8) | 32.2 (32.3) |
| `stable` | 199.0 (199.3) | 74.0 (74.1) |
| `search` | 209.5 (209.8) | 160.1 (160.4) |
| `sweep` | 55.7 (56.5) | 23.0 (23.2) |
| `tally` | 285.9 (287.9) | 167.3 (168.5) |
| `names` | 532.6 (540.0) | 268.0 (268.9) |
| `lines` | 120.1 (124.0) | 56.9 (57.5) |
| `timers` | 188.1 (189.0) | 199.3 (199.6) |
| `window` | 120.8 (121.3) | 53.0 (53.3) |
| `sums` | 124.3 (124.6) | 48.0 (48.6) |
| `letters` | 170.2 (172.0) | 58.1 (58.3) |
| `rows` | 290.5 (292.5) | 98.9 (99.9) |
| `documents` | 254.1 (257.9) | 99.8 (104.2) |
| `digits` | 470.6 (474.8) | 138.1 (138.1) |
| `powers` | 307.9 (309.2) | 34.0 (34.1) |
| `samples` | — | 242.1 (242.8) |
| `groups` | — | 172.1 (174.0) |
| `roads` | — | 235.6 (243.2) |
| `reads` | — | 238.0 (239.5) |
| `spans` | — | 692.6 (693.7) |
| `shelf` | — | 259.0 (259.1) |
| `finds` | — | 99.5 (100.2) |
| `nodes` | — | 207.1 (209.2) |
| `fresh` | — | 56.1 (57.0) |
| `reuse` | — | 22.4 (23.1) |

Only `timers` took longer at the median. In a second run of 15 pairs with
alternating execution order, the newer binary took longer in every pair
(medians of 188 and 200 ms).

### Earlier comparison with Go, Rust and MoonBit

The external programs were unavailable for the 31 December run. The following
table preserves the results from a different machine.

The [programs](../../.x/bench/std/README.md) do the same work in each language and have to
print the same line. The times are for a whole process on Linux x86-64, the lowest of 9 and
in brackets the median, in milliseconds.

| Program | Lyren | Go | Rust | MoonBit |
| --- | ---: | ---: | ---: | ---: |
| `sort`: `sort_unstable` of 1,000,000 numbers | 179.5 (180.7) | 163.6 (166.1) | 19.5 (20.7) | 105.4 (106.3) |
| `stable`: `sort` of 500,000 records by a key | 188.4 (189.7) | 156.2 (165.1) | 9.7 (10.3) | 95.3 (99.5) |
| `search`: 2,000,000 searches in 100,000 numbers | 225.5 (226.1) | 227.0 (228.7) | 33.2 (33.3) | 257.0 (257.8) |
| `sweep`: `retain`, `reverse`, `rotate` and `dedup` of 3,000,000 numbers | 61.6 (61.9) | 139.0 (162.6) | 22.1 (22.4) | 33.6 (34.2) |
| `tally`: 4,000,000 counts of 500,000 numbers in a map, then looks and removals | 291.4 (305.3) | 234.7 (239.6) | 159.3 (164.1) | 260.3 (272.8) |
| `names`: 3,000,000 looks for texts in a map of 200,000 | 618.8 (657.4) | 325.5 (338.1) | 407.6 (542.0) | 558.1 (588.8) |
| `lines`: a text of 1,500,000 lines of words and a number | 130.1 (132.6) | 299.0 (490.3) | 44.4 (44.9) | 196.1 (198.3) |
| `timers`: 2,000,000 times the first of 100,000 numbers out of a heap and a later one in | 201.1 (201.4) | 403.5 (409.2) | 93.6 (95.9) | 672.7 (678.2) |
| `window`: the greatest of each 1,000 neighbors among 4,000,000 numbers, then 4,000,000 times the first of 100,000 to the end | 128.0 (128.4) | 50.0 (50.7) | 45.0 (45.1) | 95.4 (96.9) |
| `sums`: the CRC-32 and the Adler-32 of 64,000,000 bytes | 131.2 (131.9) | 28.8 (29.3) | 158.9 (159.3) | 166.5 (167.0) |
| `letters`: 3,000,000 bytes as Base64 and back, 16 times | 172.6 (173.9) | 67.3 (86.2) | | 936.3 (940.8) |
| `rows`: a CSV table of 500,000 rows with five cells, written and read | 284.0 (285.7) | 301.7 (383.9) | | 317.1 (321.2) |
| `documents`: a JSON text of 100,000 objects, read, added up and written again | 261.8 (265.3) | 512.1 (552.7) | | 236.7 (240.1) |
| `digits`: the first 3,000 digits of pi, on numbers of up to 50,000 bits | 188.9 (202.7) | 166.7 (175.0) | | 128.6 (131.5) |
| `powers`: 3^200,000 as a decimal text and back, then 24 powers of numbers of 2,048 bits, divided by a third one | 169.5 (172.0) | 29.2 (31.0) | | 56.4 (57.4) |
| `samples`: 1,000,000 rows of up to 20 numbers that a test draws, then 1,000,000 pairs | 527.8 (530.7) | 596.9 (606.8) | | 413.3 (419.8) |
| `groups`: 3,000,000 numbers under 200,000 keys, each group in order | 461.7 (491.0) | 358.4 (364.4) | 227.2 (230.0) | 334.5 (344.1) |
| `roads`: 1,000,000 places with 6,000,000 neighbors in vecs of their own, and a walk to all of them | 910.9 (956.8) | 458.6 (515.8) | 494.9 (540.7) | 638.3 (686.4) |
| `reads`: a file of 1,500,000 lines, written, then read four times by lines and once by words | 530.0 (534.5) | 634.6 (710.5) | 324.6 (328.5) | |
| `spans`: 2,000,000 counts of 500,000 numbers in a map in order, then removals, 1,000,000 next keys, 200,000 sums between two keys and the first 100,000 keys out | 964.0 (1,019.7) | | 513.8 (520.5) | 3,255.4 (3,347.7) |
| `shelf`: 2,000 records in order, 1,000,000 times one in and one out, and every 1,000 times half of them to another row and back | 323.8 (326.2) | 304.9 (306.9) | 115.5 (116.4) | 1,922.2 (2,040.0) |
| `finds`: a log of 7,000,000 bytes searched with four expressions, one of them to write its 100,000 dates anew | 196.5 (198.0) | 1,595.3 (1,626.0) | | 192.5 (195.6) |

The library of Rust has no checksums, no encodings, no long numbers, no samples and no
regular expressions, that of MoonBit no checksums and no files, and that of Go no map in
order. Their `sums` are loops with a table of 256 numbers. All times are from one session on
a shared machine, but those of `digits` and `powers`, which ran again after a later
[change][halves]. Where the median stands far above the lowest time, other work took the
memory or the processor.

Before step 1 the first four took 1,409, 2,153, 2,297 and 276 ms. The reports on
[step 1](../../.x/bench/containers.md#a-vec-in-place--2026-12-26),
[step 2](../../.x/bench/containers.md#a-map-in-place--2026-12-26),
[step 3](../../.x/bench/containers.md#a-text-that-grows--2026-12-26),
[step 4](../../.x/bench/optimizer.md#the-first-of-many--2026-12-26),
[step 5](../../.x/bench/optimizer.md#a-row-with-two-ends--2026-12-26),
[step 6](../../.x/bench/optimizer.md#data-for-others--2026-12-26),
[step 7](../../.x/bench/optimizer.md#words-of-64-bits--2026-12-27),
[step 8](../../.x/bench/performance.md#tests-that-draw-values--2026-12-27),
[step 9](../../.x/bench/containers.md#vecs-in-a-vec--2026-12-27),
[step 10](../../.x/bench/performance.md#a-file-by-lines--2026-12-27),
[step 11](../../.x/bench/containers.md#a-map-in-order-in-place--2026-12-27),
[step 12](../../.x/bench/containers.md#items-that-move--2026-12-27) and
[step 13](../../.x/bench/performance.md#searches-with-an-expression--2026-12-27) say what
changed.

What is left, in the order of what it costs:

- Coda has no instruction for the upper 64 bits of a product, which each of its
  processors of 64 bits has. So the product of two digits of a long number is made of
  four products of 32 bits. `powers` takes six times as long as Go.
- A vec is the number of a block, which has its length and leads to its items. So
  `xs[i][j]` reads the number, the block and the item, one after another, where the other
  three have the length and the place of the inner row in the outer one. `roads` takes
  twice the time of Go, most of it for the memory.
- A search in a node of `sorted_map` reads for each item where the slots lie and how
  many there are, since Coda moves no load out of a loop. Rust has both in registers.
  Child links are passed as a slice, but native code has no slice of items that own a
  box or a vec. The table has the time of `spans` from before a search began at the
  eighth slot of a node.
- Each access to the memory compares the address with its end, and a function asks whether
  the stack has room unless that [is sure](../../coda/graph/frames.md#room-that-surely-is-there).
- `deque` keeps its first slot and its size in the memory, as each record behind a `mut` is
  kept, and reads and writes both for each push and pop.
- The order is a function that the sort calls for each pair. Coda writes only functions of
  a few blocks in place of a call, and a comparison of two loans has more.
- `sort` turns neighbors round in place, where the other three merge through a second
  array.
- `heap` lets two items trade places on each level. Rust keeps the one that moves aside and
  writes it once, at its place.
- `view` of a builder reads the whole text to see that it is UTF-8, although nothing else
  can be in there. A million bytes of ASCII take 0.1 ms.
- A number from a table takes a shift, an addition and a load, where the processor has one
  instruction for all three. `sums` reads eight of them for each four bytes. Go has the
  processor multiply polynomials there.
- A word of a file goes through four small functions, each with a loop or a check, for the
  five letters that it has. `scan.word` takes twice the time of Rust, which looks for the
  words in a line that it knows to be UTF-8.
- A program that starts others, talks over a network or has workers goes [without the
  passes](../generate/program.md) of Coda. Its own work takes two to ten times as long.
- `draw` is an operation, so each number of a sample goes to a handler and back, through
  a call of a function that nobody knows before the program runs.
- A hash of a text asks for each byte by its number, and each of these calls looks up where
  the text stands and how long it is.

## What the language lacks

- **A name for `alloc_error`.** `vec.push` gives an element back with its cause when
  storage is refused, and no type in a program can say that. So `vec.insert` gives back
  the item alone, and the maps of step 2 drop what does not fit and fail with `oom`.
- **More of a vec in a vec.** Since step 9 an item may be a vec or have one in
  it. `xs[i][j][k] := e;` and a range `xs[i][a..b]` are not checked yet, and no guard
  proves the `j` of `xs[i][j]`. A function that takes `xs[i]` does all three. No
  [slice](../elaborate/slices.md) holds vecs, so `look_chunks` cannot cut a row of rows.
- **More loans in a value.** An `option` holds a shared loan of a box, but no run has one
  that holds a `mut` loan, nor a `result` with a loan of a box. `deque` has `replace` and
  no `update`. A pattern such as `some (x : mut a)` could give it one now.
- **A row of loans.** `vec.push line all` for a line of a scanner is an unsupported
  region. A program that keeps lines makes a text of each.
- **A value that closes itself.** A file is on loan to a function while it is open, since
  no [destructor](../.x/spec/26-destruction.md) of a program runs yet. If the function fails
  in a way that `fs.open` does not know, nothing closes the file.
- **A part of a field.** `p.xs[a..b]` is not checked yet, as a range takes a name in
  front. A `let` for `vec.view p.xs` gives it one.
- **A row of its own.** A generic function that makes an arena and a vec in it cannot
  give that vec on to another generic function, which is an `unsupported region`. So
  [json](encoding/json.lyr) makes the vec where the type of its items is known.
- **`none` for the evaluator.** A generic function that pushes `none` into an empty vec
  gives the evaluator no size for the slot if the program names `attempt`. It answers
  "Not evaluated yet", and [btree_edit](btree_edit.lyr) puts the first item in at once.
- **A constructor as a function.** `f 3` with `round` for `f`, a constructor with a payload,
  runs in the evaluator alone. A native program needs `(| n -> round n)`.
- **A text with a hole as a `str`.** `parse "${n}"` is unsupported where `parse` takes a
  `str`, since nothing would own the text. A `let` gives it a name, and `string.view` lends
  it.
- **A value that has to be made.** Nothing takes a value of any type and keeps the compiler
  from leaving out the work behind it. So `bench.run` wants a `u64` that depends on the work.
- **An end to one case.** A `missed` returns to the test that said it. A test that goes on
  misses more, and `sample` runs each body to its end.
- **An empty slice.** `[]` is an array of no elements and is not checked yet where a slice
  is expected. `none[0..0]` gives one of an `array u32 0` with the name `none`.
- **A name for a pair.** `let place := (u32, u32)` is an unsupported type where a signature
  names it. A record with labels takes a name.
- **A wide record behind a `mut`.** A function gets the number of a place for each of its
  words, and all names of a function together have room for 57. So a `regex` holds its parts
  in a vec of one item, which is one word.
- **A deeper stack.** The frames of all calls [share 64,512
  bytes](../generate/program.md). A reader that calls itself for each level takes some
  hundred of them, so `regex` stops at 64 groups in one another and `json` at 128 levels.
- **Long programs.** A unit has at most 65,520 [nodes](../syntax/README.md#limits-and-cost).
  It had 32,760 until December 2026, and `regex` beside `text.scan` had more. A long unit goes
  [without what it does not name](../build/commands.md#modules-and-files), and since step 13 a
  word counts there only where it can mean something of another module. So these two fit,
  see [waits.lyr](../../tests/stdlib/regex/waits.lyr), and so do `regex` and `hash_map`.
- **Long chains.** The checker reads a declaration where it is first used, at most 16 within
  one another. `lyr lint` wants each function below its first caller, so a module can have
  no longer chain of calls. A check in the order of the
  [groups](../elaborate/recursion.md) would need no limit.

[halves]: ../../.x/bench/performance.md#long-numbers-by-halves--2026-12-27
