# What profiles by function found

The [tools for profiles](../profile/README.md) name the functions of a program that Coda
wrote. This page has what the first round with them changed in Lyren, Coda and Tono.

## A build of a program · 2026-12-28

WSL2 with Linux x86-64 on a Core Ultra 7 155H, valgrind 3.22. `d75e91870` stands alone
and with these changes on top. The inputs are what each filter read in `lyr build` of
[havlak](awfy/havlak.lyr), so both versions got the same bytes. All gave the same output.
Instructions are millions of one run.

| Filter | Input, SHA-256 | Instructions | Change |
| --- | --- | ---: | ---: |
| `optimize`, first request | `4bd57dd7c6e5` | 316.0 → 316.0 | 0.0 % |
| `lift` | `8c916ac0be77` | 72.7 → 72.7 | 0.0 % |
| `x64_linux` | `43f83cfc1d6d` | 66.6 → 66.6 | 0.0 % |
| `next_generate` | `7664ea1522a4` | 55.4 → 50.3 | −9.3 % |
| `optimize`, second request | `3b1967631714` | 29.6 → 29.6 | 0.0 % |
| `bind` | `eb55be3b239f` | 29.1 → 29.1 | 0.0 % |
| `lsp_check` | `88c4335c2dc9` | 24.3 → 24.3 | 0.0 % |
| Six others | | 42.1 → 42.1 | 0.0 % |
| All | | 635.8 → 630.6 | −0.8 % |

`next_generate` went through the whole tree for each clause that is a value, to find the
locals that it holds. [closures.lyr](../../lyren/generate/closures.lyr) now looks only at
the nodes of the declaration around the clause and at those that the checker added. The
shortest of 100 runs in turn took 18.2 ms before and 18.6 ms after, and the medians 38.5
and 37.8 ms, so on this busy host the gain does not show in the time.

The rows without a change are what is left to do. `optimize` has half of all instructions,
and its profile is flat: no function has more than 7 % of them.

### A `main` that made each function slower

A version of `optimize` on the way here took 28 % more instructions, though its output was
the same and no pass had changed. Each function cost more. Its `main` had grown past the 20
blocks that [embed](../../coda/graph/embed.md) takes, so the place of the memory was no
literal in the functions behind it. They had 4,028 inputs in place of 2,148 and 4,972
checks in place of 2,976. A smaller `main` brought all of it back. Only the comparison of
every filter showed this.

## Imports in the lifter · 2026-12-28

Before `lift` writes a program that calls the system, it asks for each jump and call whether
its target is the body of an import. It compared the target with each of the 41 rows of the
table, and so it did later for the head of each function. For havlak that made 693,587
steps, 22 % of the work, most of them for 15,872 targets of which 7 are imports.
[imports.lyr](../../coda/lift/imports.lyr) now keeps the least and the greatest record of
the table and searches only between them.

`c5d017ac5` alone and with this change, valgrind 3.19 in a container on an Apple M5 Max. The
input is the one that `lyr build` of [havlak](awfy/havlak.lyr) gives `lift`.

| Input, SHA-256 | Instructions, millions | Change |
| --- | ---: | ---: |
| `52529d2bda57` | 51.8 → 40.6 | −21.6 % |

## The solver · 2026-12-28

The same host. Both inputs are sessions of the [second client](../../tests/solver/README.md)
in one stream, made from `solver.jsonl` and `adjacent.jsonl`. The outputs are the same.
The times are the least of 200 runs in turn, on a host that other work shared: the medians
were twice as long, so the times only show that nothing became slower.

| Phase | Input, SHA-256 | Instructions, millions | Change | Shortest time (ms) |
| --- | --- | ---: | ---: | ---: |
| W | `8416a3ea59f2` | 9.71 → 9.57 | −1.4 % | 2.0 → 2.0 |
| A | `9b16269f5887` | 49.46 → 47.21 | −4.5 % | 8.4 → 7.7 |

`fuse`, which writes a * b + c * d, had 32 % of phase A with all that it calls.

1. If all four numbers have one limb, both products and their sum fit a word, so
   [numbers.lyr](../../tono/problem/numbers.lyr) computes them there.
2. The search for a countermodel asks at each assignment only whether a sum is negative. If
   none of its terms is, [models.lyr](../../tono/search/models.lyr) needs no product.

What is left is flat as well, with 9 % in `fuse` and at most 4 % in any other function.

## Fresh storage in `next_collect` · 2026-12-28

For each complete unit with declarations, the
[reachability walk](../../lyren/generate/reach.lyr) gets 66,576 fresh bytes.
[S0](../../lyren/.x/spec/s0/README.md#evaluation) guarantees that `alloc`
sets every byte to zero. Clearing the counters, buckets and marks again
cost 8,452 word stores even for a single declaration.

Callgrind 3.19 counted x86-64 Linux instructions in Docker on an Apple M5 Max.
The same compiler built `59327b8db` with and without the two clears. The first
four requests came from cold `lyr build --dialect full` runs. The last two
were the parser images of `let main := | () -> 42` followed by a newline
and of an empty source. The latter skips the walk. Three serial pairs with
alternating order gave identical counts per version, and exit status and both
output streams agreed across versions.

| Input | Request SHA-256 | Instructions | Change |
| --- | --- | ---: | ---: |
| [JSON numbers](../../tests/stdlib/encoding/json/numbers.lyr) | `55b2c486b58a` | 31,595,962 → 31,483,084 | −0.36 % |
| [Map, few entries](../../tests/stdlib/map/few.lyr) | `6fd98668068b` | 3,810,693 → 3,700,791 | −2.88 % |
| [Heap walks](../../tests/stdlib/heaps/walks.lyr) | `7fa7fe678e97` | 4,863,408 → 4,752,774 | −2.27 % |
| [Regex captures](../../tests/stdlib/regex/captured.lyr) | `8006dfb33dbb` | 72,324,908 → 72,212,590 | −0.16 % |
| Return 42 | `28d989fe03b5` | 122,197 → 12,295 | −89.94 % |
| Empty source | `797a57f78f18` | 7,086 → 7,086 | 0 % |

## Parentheses in the two generator filters · 2026-12-28

Both filters [look through parentheses](../../lyren/generate/declarations.lyr)
when reading expressions and written types. Most nodes need no work. Matching
the kind directly lets the common case return without calling `opposite`.
Only parentheses around a single child require another step.

Callgrind 3.19 counted instructions on x86-64 Linux in Docker on an Apple M5 Max.
The same compiler built both filters from `107eb1640` with and without this
change. The first nine pairs of requests came from cold builds with
`lyr build --dialect full`. The rest used the parser image for collection.
For these last ten inputs the generator read `V` for the cycle and `P` with
16 MiB for the [programs](../../tests/compiler/program/replay.lyr) and
`let main := | () -> 42`. Each count was the same in three serial pairs with
alternating order. Exit status and both streams matched, including the
generator's refusal of Hello.

| Input | SHA-256 of requests, collect / generate | `next_collect` instructions | `next_generate` instructions |
| --- | --- | ---: | ---: |
| [JSON numbers](../../tests/stdlib/encoding/json/numbers.lyr) | `55b2c486b58a` / `7d3ad6cd36c0` | 31,779,626 → 31,595,864 (−0.58 %) | 186,638,425 → 181,333,925 (−2.84 %) |
| [Hash groups](../../tests/stdlib/hash_maps/groups.lyr) | `9074efe18d09` / `a0f3dff2ded5` | 16,740,921 → 16,664,337 (−0.46 %) | 53,584,572 → 51,448,219 (−3.99 %) |
| [Map, few entries](../../tests/stdlib/map/few.lyr) | `6fd98668068b` / `ad8a7735d783` | 3,831,531 → 3,810,617 (−0.55 %) | 60,631,532 → 57,858,703 (−4.57 %) |
| [Heap walks](../../tests/stdlib/heaps/walks.lyr) | `7fa7fe678e97` / `684f391ae644` | 4,887,962 → 4,863,370 (−0.50 %) | 12,429,685 → 12,010,094 (−3.38 %) |
| [Regex captures](../../tests/stdlib/regex/captured.lyr) | `8006dfb33dbb` / `596c6457388d` | 72,608,936 → 72,324,558 (−0.39 %) | 386,197,136 → 377,068,710 (−2.36 %) |
| [Map, many entries](../../tests/stdlib/map/many.lyr) | `9d20950dade5` / `230d4cba9834` | 4,146,565 → 4,121,962 (−0.59 %) | 62,843,427 → 59,977,591 (−4.56 %) |
| [Heap laws](../../tests/stdlib/heaps/laws.lyr) | `c7d3ac0a5efb` / `f5af1c2aaacb` | 10,196,721 → 10,148,229 (−0.48 %) | 26,927,659 → 25,955,097 (−3.61 %) |
| [Nested hash maps](../../tests/stdlib/hash_maps/nested.lyr) | `a66624c3029f` / `f2b28a3eaf56` | 13,416,779 → 13,357,617 (−0.44 %) | 32,915,083 → 31,861,643 (−3.20 %) |
| [Hello, refused](../../tests/cli/hello.lyr) | `4bda6f0415d2` / `2661c678bf87` | 168,542 → 168,205 (−0.20 %) | 353,356 → 351,047 (−0.65 %) |
| [drafts](../../tests/compiler/program/drafts.lyr) | `c3ddbf15f0cf` / `f0b21b0531e5` | 894,914 → 888,752 (−0.69 %) | 5,167,476 → 5,051,759 (−2.24 %) |
| [spread](../../tests/compiler/program/spread.lyr) | `2590b094cb00` / `c4e8d415a61c` | 1,003,443 → 994,473 (−0.89 %) | 5,692,823 → 5,578,244 (−2.01 %) |
| [placed](../../tests/compiler/program/placed.lyr) | `e33170a9487a` / `d29fcf0c5ccf` | 628,708 → 622,644 (−0.96 %) | 2,939,499 → 2,859,467 (−2.72 %) |
| [constants](../../tests/compiler/program/constants.lyr) | `f819435eeb91` / `c3192dc927cc` | 234,511 → 233,185 (−0.57 %) | 1,001,080 → 976,735 (−2.43 %) |
| [placed_vecs](../../tests/compiler/program/placed_vecs.lyr) | `91ededb0170d` / `2caf34ea6d8b` | 1,758,316 → 1,743,550 (−0.84 %) | 6,468,634 → 6,339,373 (−2.00 %) |
| [levels](../../tests/compiler/program/levels.lyr) | `689224cdca2e` / `899753fb207d` | 731,339 → 726,031 (−0.73 %) | 2,868,866 → 2,775,881 (−3.24 %) |
| [fitting](../../tests/compiler/program/fitting.lyr) | `7d98f274d7b5` / `ebc76e9f6730` | 246,801 → 245,641 (−0.47 %) | 1,068,602 → 1,054,195 (−1.35 %) |
| [refined](../../tests/compiler/program/refined.lyr) | `26bc327d183d` / `263c908a9023` | 289,245 → 286,995 (−0.78 %) | 644,854 → 635,779 (−1.41 %) |
| Return 42 | `28d989fe03b5` / `ddf6fb15be30` | 122,245 → 122,197 (−0.039 %) | 260,939 → 260,841 (−0.038 %) |
| [Recursive cycle](../../tests/compiler/placement/values/cycle_nine.lyr) | `ee8a05f64aa3` / `e6d561812202` | 222,592 → 221,397 (−0.54 %) | 832,771 → 815,230 (−2.11 %) |

The x86-64 executable grew by 128 bytes for generation and shrank by 96
bytes for collection. Each unit lost two C0 instructions before compaction
and 17 tokens.

## Moving the output of `next_generate` · 2026-12-28

A draft saves text in the arena for a second pass. An array literal can put a
binding before the text of its elements. A part of a function waits at the far
end of the output until the function is complete. Each of these used to copy
text a byte or a word at a time.

[The forward copy](../../lyren/generate/emit.lyr) now takes up to four words
per step and handles the last one to three bytes separately. For a move
to a higher address, [the reverse copy](../../lyren/generate/parts.lyr)
starts at the end so it cannot overwrite any bytes still to be read.

Callgrind 3.19 counted instructions on x86-64 Linux in Docker on an Apple M5 Max.
The same compiler built `66ce87a8b` with and without this change. The first
nine requests came from cold `lyr build --dialect full` runs. The next
eight and the function `let main := | () -> 42` used `P` with 16 MiB, as in the
[program replay](../../tests/compiler/program/replay.lyr). The cycle used `V`.
Each count was the same in three serial pairs with alternating order. Exit
status and both streams matched on every request.

| Input | Request SHA-256 | Instructions | Change |
| --- | --- | ---: | ---: |
| [JSON numbers](../../tests/stdlib/encoding/json/numbers.lyr) | `7d3ad6cd36c0` | 198,939,213 → 196,858,461 | −1.05 % |
| [Hash groups](../../tests/stdlib/hash_maps/groups.lyr) | `a0f3dff2ded5` | 55,145,178 → 54,727,235 | −0.76 % |
| [Map, few entries](../../tests/stdlib/map/few.lyr) | `ad8a7735d783` | 60,854,730 → 60,784,610 | −0.12 % |
| [Heap walks](../../tests/stdlib/heaps/walks.lyr) | `684f391ae644` | 12,578,768 → 12,498,199 | −0.64 % |
| [Regex captures](../../tests/stdlib/regex/captured.lyr) | `596c6457388d` | 407,259,831 → 401,244,918 | −1.48 % |
| [Map, many entries](../../tests/stdlib/map/many.lyr) | `230d4cba9834` | 63,136,103 → 63,060,619 | −0.12 % |
| [Heap laws](../../tests/stdlib/heaps/laws.lyr) | `f5af1c2aaacb` | 27,268,543 → 27,093,260 | −0.64 % |
| [Nested hash maps](../../tests/stdlib/hash_maps/nested.lyr) | `f2b28a3eaf56` | 33,855,476 → 33,578,526 | −0.82 % |
| [Hello, refused](../../tests/cli/hello.lyr) | `2661c678bf87` | 355,826 → 353,406 | −0.68 % |
| [drafts](../../tests/compiler/program/drafts.lyr) | `f0b21b0531e5` | 5,384,259 → 5,170,346 | −3.97 % |
| [spread](../../tests/compiler/program/spread.lyr) | `c4e8d415a61c` | 5,821,892 → 5,739,777 | −1.41 % |
| [placed](../../tests/compiler/program/placed.lyr) | `d29fcf0c5ccf` | 3,045,612 → 2,940,654 | −3.45 % |
| [constants](../../tests/compiler/program/constants.lyr) | `c3192dc927cc` | 1,019,402 → 1,000,568 | −1.85 % |
| [placed_vecs](../../tests/compiler/program/placed_vecs.lyr) | `2caf34ea6d8b` | 6,794,301 → 6,481,395 | −4.61 % |
| [levels](../../tests/compiler/program/levels.lyr) | `899753fb207d` | 2,926,990 → 2,868,322 | −2.00 % |
| [fitting](../../tests/compiler/program/fitting.lyr) | `ebc76e9f6730` | 1,094,343 → 1,067,914 | −2.42 % |
| [refined](../../tests/compiler/program/refined.lyr) | `263c908a9023` | 648,421 → 644,909 | −0.54 % |
| Return 42 | `ddf6fb15be30` | 261,067 → 260,888 | −0.069 % |
| [Recursive cycle](../../tests/compiler/placement/values/cycle_nine.lyr) | `e6d561812202` | 836,227 → 836,247 | +0.0024 % |

## The tree scan of `next_coda` · 2026-12-28

Callgrind of valgrind 3.19 in Docker on an Apple M5 Max, with the filter as x86-64 Linux
code. `6eed6d35c` stands alone and with the change of
[frame_scan.lyr](../../lyren/coda/frame_scan.lyr) on top. The first two inputs are what
the filter read in a build. It refuses havlak. The others are requests `2P` for programs
of `tests/cli` and `2` or `2P` for programs of
[suite 75](../../tests/compiler/coda/next/README.md). All gave the same output.

| Input | Instructions | Change |
| --- | ---: | ---: |
| A physics engine, SHA-256 `25597233cec3` | 76,573,569 → 62,107,926 | −18.9 % |
| havlak, SHA-256 `7bae5126eec2` | 4,900,573 → 4,486,799 | −8.4 % |
| `tests/cli/bindings.lyr` | 566,923 → 564,668 | −0.40 % |
| `records` | 731,570 → 729,717 | −0.25 % |
| `tests/cli/stage.lyr` | 111,734 → 111,780 | +0.04 % |
| `frame_arrays`, the worst of 20 small programs | 848,571 → 849,094 | +0.06 % |

The scan went through 187,884 expressions of a tree with 29,719 nodes. It was neither once
for each instance nor for each caller: a name from another module has the declaration as its
child, see `link_to` in [link.lyr](../../lyren/elaborate/link.lyr), so each use led through
the whole function and through all that this one uses. Now the scan goes there once and
copies the edges that it added. That leaves 37,342 expressions.

The edges of each use still count, since the limit on them and the depth of a use decide
what is refused. Leaving them out would be faster and would accept more.

## Reading the call marks of `next_generate` · 2026-12-28

When a function changes, the generator may have to lower its callers again. It
used to search each row of call marks for a stale read, even when nothing had
changed. [passes.lyr](../../lyren/generate/passes.lyr) now keeps one byte per
reader in a gap in the arena. It clears the byte before lowering the function,
so a change during that pass can mark the same reader again.

Reachability, pauses and drafts still need to know which functions a reader called.
[recursion.lyr](../../lyren/generate/recursion.lyr) skips four marks at a time only
when all four are zero. It leaves the last one to three bytes to the usual tests.

Callgrind 3.19, x86-64 Linux in Docker on an Apple M5 Max, `9a397f2a4` with and
without this change. The first seven inputs are the bytes that `lyr build` sent to
the [generator](../../lyren/generate/README.md) for each file, with request `P` and
the default 256 MiB. Each pair ran three times in turn. All three counts agreed
for each version. The status and both output streams matched, including the
refusal of hello. The host was busy, so the table gives only instruction counts.

| Input | Request SHA-256 | Instructions | Change |
| --- | --- | ---: | ---: |
| [JSON numbers](../../tests/stdlib/encoding/json/numbers.lyr) | `7d3ad6cd36c0` | 198,904,685 → 188,523,013 | −5.22 % |
| [havlak](awfy/havlak.lyr) | `e9c2f0254263` | 58,870,905 → 57,174,522 | −2.88 % |
| [groups](../../tests/stdlib/hash_maps/groups.lyr) | `a0f3dff2ded5` | 55,142,081 → 53,964,815 | −2.13 % |
| [map](../../tests/stdlib/map/few.lyr) | `ad8a7735d783` | 60,855,650 → 60,657,936 | −0.32 % |
| [walks](../../tests/stdlib/heaps/walks.lyr) | `684f391ae644` | 12,576,541 → 12,491,375 | −0.68 % |
| [mandelbrot](awfy/mandelbrot.lyr) | `4565ef28d7fa` | 1,520,587 → 1,521,091 | +0.033 % |
| [hello, refused](../../tests/cli/hello.lyr) | `2661c678bf87` | 355,786 → 355,722 | −0.018 % |
| main returning 42 | `ddf6fb15be30` | 261,054 → 261,101 | +0.018 % |
| Tree with 256 declarations | `98a87246a0df` | 13,993,148 → 10,624,021 | −24.08 % |
| Tree with 1,024 declarations | `031147e20730` | 104,374,194 → 48,825,995 | −53.22 % |

The small control used `P` with 16 MiB for `let main := | () -> 42`. The last
two rows used `G` on a tree of functions of type `u32 -> u32`, numbered from
zero. The last declaration in each count is `main`, which logs the result of
`f0 4`. Function `i` calls its children `2i + 1` and `2i + 2`, passing the result
of the second to the first. A single child gets the input directly. A leaf adds
its number to the input. This keeps every declaration reachable with only one or
two calls in each internal row.
