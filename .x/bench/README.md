# Benchmarks

The [package](.config.lyr) lets the packed driver build and run probes
without command-line dialect options. The [report hosts](reports/),
[import experiment](imports/) and [specialization driver](specialization/)
still join sources for the bootstrap compiler.

The proposed [Optimization Coverage Benchmark](../../coda/optimizations/coverage.md)
compares native runtime across eight families and tests whether gains reach
three programs outside the score. Run it with [the coverage runner](coverage/README.md)
(`lyr run bench_coverage` for a 40-program A/A screen, `lyr run bench_coverage_check`
for the synthetic scoring checks, or `compare.lyr -- OLD NEW WORK` to compare two
compilers).

[Autograd](autograd.md) compares forward and backward passes with portable,
SIMD and Apple Accelerate kernels against [performance KPIs](autograd.md#performance-kpis),
and measures [training on the GPU](autograd.md#training-on-the-gpu).

[Cross-module imports](imports/README.md) compares local optimization, importing
small functions and optimizing the whole linked program on Apple silicon.

The [independent reader](replay/README.md) checks a fragment of
`lyren export 1` and measures what survives normalization.

The [translation experiment](finite.md) compares dependent
definitions with evaluation at every finite input and on a sample of
natural numbers before checking a law.

[Syntax limits](syntax_limits.md) runs one unit at the source, token and node
limits through the checker, evaluator and both code generators.

For incremental builds, see the [synthetic DAG](scale.md) and the
[real workspace probe](workspace.md). The latter runs the packed CLI
against generated packages and checks cache reuse and failure behavior.
The [lowering probe](retries.md) counts retries per match and the bytes
restored or cleared before each new pass. On 3 January 2027 collecting
[checked widths](retries.md#independent-matches) reduced the 17-match
four-word example from 18 passes to two. With drafts the generator median
fell from 23.34 to 13.84 ms, without drafts from 21.76 to 14.30 ms.
Three words still take one pass.
The [dependent conversion probe](conversion.md) counts comparisons,
substitutions and peak records for nested pairs and shared path bodies.
[Proof growth](proof_growth.md) measures dependent checking in one file and
across four imports, including an edit behind previously checked modules.
The [library probe](std/README.md) times programs that use `lyren/std`.
The [succinct benchmarks](succinct.md) time packed sets, rank and select,
packed fields, Elias–Fano and wavelet matrix queries.
The [UTF benchmarks](utf-transcode.md) time UTF-8 and UTF-16 conversion in
both byte orders. [Position queries](succinct-indexes.md#utf-16-positions)
compare an index with scanning the same text.
The [index benchmarks](succinct-indexes.md) compare dense and sparse queries,
union counts and text positions, and measure transitive closure.
The [sparse queries](sparse-queries.md) cover regular positions, uneven
groups and runs of consecutive ones.
The [word scans](word_scans.md) measure bit counts and the CLI's line feed
count alongside a Tono workload.
The [JSON Lines probe](json_lines.md) reads a stream of usage records and sums
two counters with the scanner, JSON reader and JSON Pointer lookup.
[Are We Fast Yet](awfy/README.md) compares compilers by the same 12 programs in each language.
On 3 January 2027 the [NBody and Bounce profile](awfy/bodies.md) separated
startup from repeated work and counted the instructions on each loop path.
The [key comparison study](std/probes.md) on the same day measured
stable sorting and binary search with matching probes in Rust and Lyren.
[Leaving finished pieces in place](std/probes.md#leave-each-finished-piece-in-place)
then cut stable sort time by a median 2.59% across 72 pairs.
On 3 January 2027, [comparisons through memory](float_stores.md) cut
the Wasm size of nine functions from 613 to 567 bytes. The same page
measures the compiler pass and checks when the bits must remain visible.
What each [newer pass](optimizer.md) of the optimizer brings has two pages, of which
[passes.md](passes.md) has the latest, and so have
[fewer calls](calls.md), the [time that the passes take](optimize.md), the [time of a check](checker.md) and the
[time of lyr itself](driver.md).
Another one has a loop that takes [four items a round](window.md).
[Commands for WebAssembly](commands.md) are held against those of MoonBit and Wado, in bytes and
in milliseconds.
[Split functions or a second stack](continuations/README.md) times tasks that wait at the
bottom of 0 to 64 calls, with states of the compiler and with WebAssembly stack switching.
[Checking the words of a lowered function](selection/README.md) proves with a solver that
small functions of Coda keep their meaning on AArch64.
[Promise callbacks and Worker startup](wasm_async.md) compares poll, JSPI
and Workers on the same Lyren programs in Node.
[Branches that follow a training run](training/README.md) compares the guesses of the lowerer
with counts, also on inputs of another kind.
What changed for [containers in place](containers.md) and for programs with
[other workers](workers.md) stands on pages of their own.

## Planning frames

On 2 January 2027, [framing](../../coda/machine/framing.lyr) stopped looking
for a recursive call when knowing the answer would not change the plan.
The entry dominates every reachable return, so if the entry needs the whole
frame, every return does too. Otherwise, when nonrecursive functions qualify,
a plan with a late opening works for either kind. Only a plan without an
opening still needs the search. Compare `plain` and `before_branch` in the
[frame tests](../../tests/compiler/coda/graph/modules/framing.coda).

On an Apple M2 Max we compared the lowerers at `5710dddd6e` and with
the change for `aarch64_macos` and `x64_linux`. All 24 objects for the
[twelve programs](awfy/programs.tsv) matched byte for byte. The host was
busy. Repeat the measurements only when its load average is below 20.

To repeat, save stdin to `aarch64_macos` in a private copy of the boot of
`c518f9195e` during `lyr build .x/bench/awfy/NAME.lyr --out PROGRAM`.
Keep the request suffix `[1152000000,0]`. Build each lowerer on the same
host with the [boot pipeline](../../.x/coda_tools.lyr), using `MP4096` and
LF before its B0 image, `wide all` and LF before the lifted module and
`[1152000000]` after the optimized module. Link with the system linker.
Run each lowerer once per saved input, compare the objects, then take turns
with `/usr/bin/time -l LOWERER < REQUEST > OBJECT`, one process at a time.
Reverse the order each round. Check each object again before counting it.

## Surveying edges

On 2 January 2027 [thread](../../coda/graph/thread.md#when-to-look-for-a-bypass)
started skipping the bypass walk when no join can use it. Run the two
optimizers on identical copies of the optimizer itself. Use the same M2 Max
and boot pipeline as in [planning frames](#planning-frames), building
[coda/graph/optimize.files](../../coda/graph/optimize.files) from
`09c2307680` and with the change. Save the base module just after lifting
and again after `wide all`. Prefix each with `wide write thread` and LF.
Compare output bytes after warmup and on each of seven alternating pairs.

Both outputs matched their respective baseline. As with frame planning,
repeat the measurements on a quiet host before reporting performance.

## Clearing optimizer tables

On 3 January 2027 we changed how much memory the optimizer clears before
reusing its tables. Each pass clears the entries it can read.

- [Register pressure](../../coda/graph/lifetimes.lyr) needs two bytes per
  value for its reader and one for the number of outstanding reads.
  Start this count at zero even for the first block since other passes
  share this space. Reordering instructions introduces no new values.
- [Loop guards](../../coda/graph/assured.lyr) use a block number plus one
  as a loop stamp. The index after removing the tag can reach the last
  block even if some earlier blocks are unreachable. Use the full block
  count, rounding each byte array up to a whole two-byte cell.
- [Call arguments](../../coda/graph/given.lyr) need one four-byte link
  head per input. Wait until the last import has a row. Clear the reader
  flags earlier because the imports themselves set those flags. The
  [pass test](../../tests/compiler/coda/graph/passes.txt)
  `imports_given_forwarded` checks that an unknown argument passed on to
  foreign code stays in the call.

On an Apple M2 Max we replayed the same [stable sort](std/stable.lyr)
request with the optimizer at `f6b68edb54` and with the change.

| Table | Resets | Bytes before | Bytes after |
| --- | ---: | ---: | ---: |
| Readers and outstanding reads | 20 | 655,360 | 4,946 |
| Link heads | 3 | 393,216 | 784 |
| Loop stamps and flags | 51 | 835,584 | 3,584 |

To reproduce, save the request starting with
`wide memo core bare lanes aarch64` and a newline on the way to the
optimizer when building the sort at `ed0c8783fa` as in the
[merge experiment](std/probes.md). The request had 9,466 bytes. Keep the same
request for both tools. In a separate diagnostic build record the value
count in `lifetimes.function`, the row count in `given.choose` and the
block count at each call of `assured.clear_loops`. Count only the bytes
passed to the affected clears. Compare the complete response, including
the memo log, with the unmodified tool.

Build both optimizers with the same [boot](../coda_tools.lyr) as for
[frame planning](#planning-frames), using `MRP8192` and LF before the
optimizer's B0 image. Warm each once and alternate pairs in groups of
four (AB, BA, BA, AB). Check the bytes of every response. In 32 pairs
with `/usr/bin/time -l` at a one-minute load of 16.65 the median paired
change in retired instructions was −0.69%. The elapsed times showed no
clear difference.

## Timing the library and Are We Fast Yet

The [heading writer](core/headings.lyr) supplies both timing tables, the
native Markdown introduction and all three native and specialization CSV
headers. The host copies each complete heading from byte 16 of its transfer
window into one record. Run
`"$(cat .work/boot-path)" exec .x/bench/core/check_headings.lyr`
to check tool order, units, newlines, exact fits and clipped output.
It also passes a native heading and one sample row through log selection,
the saved file check and Markdown conversion.

The [driver](core/driver.lyr) selects the heading, reads manifest rows
and decides whether to compare a first line or read a harness runtime.
The [native host](reports/host.lyr) keeps both streams as bytes. A bad
UTF-8 sequence on a later line cannot invalidate the first line, and
compiler errors reach stderr unchanged. Keep the [imports](reports/report_imports.lyr)
first after `--` in both builds.

The library captures the answer before the final clock tick. AWFY opens
the request after the first tick and stops the clock as soon as the child
exits. Both reports use [the same clock conversion](core/timing.lyr).
Check the driver with fixed clocks, including a crash or wrong answer
at the hour limit. No benchmark process runs during this check.

```bash
lyr=$(cat .work/boot-path)
scratch=$(mktemp -d .work/driver.XXXXXX)
cp .x/bench/core/.config.lyr "$scratch/"
bash .x/join.sh --raw -- .x/bench/core/check_driver.lyr > "$scratch/check.lyr"
"$lyr" exec --interpret "$scratch/check.lyr"
"$lyr" exec --native "$scratch/check.lyr"
```

Both reports prepare the command and destination prefixes once. The
[command planner](core/programs.lyr) puts the Lyren source before
`--out` and the Go, Rust or C++ source after the destination. The host
creates a port destination only after finding its source. Run
`"$(cat .work/boot-path)" exec .x/bench/core/check_ports.lyr`
to check the record order, reuse across names and missing sources.

Both reports require a successful Lyren build before using its output
path, even if an executable already exists there. For the library's
optional Go, Rust, C++ and MoonBit builds, status 127 skips that compiler.
Other nonzero statuses fail the report. The [program checks](core/check_programs.lyr)
cover both cases.

After boot, run `"$(cat .work/boot-path)" exec .x/bench/core/check.lyr`
from the root. The [check](core/check.lyr) exits silently with status zero.
It covers decimal prefixes, the second colon in an upstream timing line,
a tick across a second boundary and the one-hour limit.

Both reports [check the whole run count](core/buffers.lyr) before
building a program. RUNS must be a positive decimal u32. Leading zeros
are fine. Signs, whitespace, extra bytes and overflow fail. A valid count
too large for the table still fails when the first row needs its storage.

The [sample table](core/samples.lyr) reserves each row's first word for
the executable and keeps measured times in ascending order after it.
Run `"$(cat .work/boot-path)" exec .x/bench/core/check_samples.lyr`
to check the warmup, ascending and descending values, ties and a short row.
The [test](core/check_samples.lyr) reads the words with the binary library
and checks the bytes beside the row as well. The library report checks
that the whole table fits before placing Lyren, Go, Rust and MoonBit
handles and the [optional C++ column](std/README.md#comparing-with-c). An unavailable tool still occupies a column with a zero handle.
The writer inserts each time after earlier ties. A run of identical
measurements takes one word write per sample and keeps every copy.
The launcher and both writers require whole rows. A column is checked
before multiplication, and a measured round must fit its own row even
when the table has room for more words.

Both reports rotate the starting column once per round. An unavailable
tool keeps its place in that rotation. The next slot is one past the
turn just launched. Before writing a result, the selector checks that
the turn belongs to the supplied row and the program is present.
For example, with A, a missing program and C, round one skips the
missing program, runs C and wraps to A. A cursor just past C cannot
write to A even though both rows fit. The row stride includes one
handle and one word per measured round, so the selector can recover
the number of rounds from it. Both reports reject a table size that
would wrap a 32-bit word before allocating the table.
Run `"$(cat .work/boot-path)" exec .x/bench/core/check_launches.lyr`
to check sparse columns, the warmup, the last launch and size limits.

For a populated column the [cell writer](core/cells.lyr) needs a 24-byte
buffer. It truncates both times to tenths of a millisecond and uses the
upper middle sample for an even run count. A missing program gives ` |`.
The reader requires a stride of whole words. Only the requested row
has to fit, so a partial following row does not hide a complete one.
The reports pass readings by value to a single output buffer. The
library needs 96 bytes for four cells or 120 with C++. AWFY needs 168 for seven.
Each cell starts at the previous end. An invalid cell makes the whole
write return zero before any timing cells are published.
Run `"$(cat .work/boot-path)" exec .x/bench/core/check_cells.lyr`
to check the exact text, sample selection and short buffers.

Both reports keep the [same buffers](core/buffers.lyr) across programs.
For one through four measured rounds the table is too short to hold
the widest row, so the first program reserves a separate output buffer.
From five rounds on, the writer can overwrite the completed table.
Each report copies the text before the next program clears the handles.
Check both sides of that boundary and reuse with a short table.

```bash
bash .x/join.sh --raw -- .x/bench/core/check_buffers.lyr > .work/check-buffers.lyr
"$(cat .work/boot-path)" exec --interpret .work/check-buffers.lyr
```

The AWFY report reads [one row per program](awfy/programs.tsv) in run order.
The [reader](core/programs.lyr) takes the source stem, three tab-separated
harness arguments and the expected first line. Keep the answer independent
of the iteration count. For example, CD runs 250 iterations and expects
`CD 10830`. The report requires twelve rows and a final LF.
Run `"$(cat .work/boot-path)" exec .x/bench/core/check_programs.lyr`
to check field boundaries and rejection of malformed rows. The same reader
checks the end after 12 AWFY or 25 library programs. A missing row is
invalid. Any bytes before the host's trailing NUL after the last row
mean an extra program.

Both reports [compare the first line](core/answers.lyr) after stopping
the timer. The comparison ends at LF, NUL or the end of the buffer.
Later lines can contain timing output. A CR before LF still counts.
The library keeps only its reference answer's first line in a separate
buffer across rounds. The AWFY manifest already supplies one line.
For a three-byte answer like `abc`, the reports need at most four bytes
from a local capture to tell `abc` from `abcd`. All library columns use
this comparison. External AWFY harnesses can report a time on a later
line. After timing, the [runtime reader](core/timing.lyr) scans their
records in the same 32 KiB transfer window used for version output.
Only the position in the grammar and the partial number carry over
between windows. Process capture stays unchanged.

For warmup and measured launches, the [host](reports/host.lyr) reads
the local answer in windows of at most 32 KiB. The [comparison](core/answers.lyr)
keeps just the offset into the reference between reads. A window ending
exactly at the last expected byte still needs the next byte if the record
continues. Bytes outside the occupied span never count. Neither report
allocates or copies a second buffer for the sample.

AWFY keeps the path to `request.json` across rows. Every timed launch
opens it again and transfers the descriptor to the process launcher.
A harness time may straddle two windows. An embedded NUL ends the
input. Bytes left in the window from a previous read never count.
AWFY version commands use the same first-line boundary. The host scans
the captured record in windows of up to 32 KiB, stopping at LF or NUL.
It keeps a preceding CR and uses the entire record if neither delimiter
occurs. It no longer allocates an arena buffer for the complete output.
The
[shared harness selector](core/programs.lyr) visits the same columns for
versions and timing, keeping Node in column 6 even without the ports.
The version list ends with the original checkout and its optional ports.
The selector also gives the tool label, directory and the bytes around
the path in each command. The host keeps the path as one record. A tab
after the harness name separates it from the benchmark arguments.
Run `"$lyr" exec .x/bench/core/check_programs.lyr` to check
the six layouts, launch prefixes and version probes.
For each configured tool the [native host](reports/host.lyr) saves two
[record handles](core/samples.lyr) during the version pass. One runs
the availability check and the other starts the benchmark command.
Every row repeats the check before appending its own harness arguments.
A tool can disappear or return without moving the other columns.
Run `"$lyr" exec .x/bench/core/check_paths.lyr` to check
the first and last pairs, missing handles and clipped storage.
A specialization verifier row must end at its first delimiter, before the host buffer's
extra NUL.
Run `"$(cat .work/boot-path)" exec .x/bench/core/check_answers.lyr`
to check line endings, unequal lengths and raw bytes.

The [time selectors](core/runs.lyr) use elapsed wall time for all
library programs and for Lyren in AWFY. The library report rejects
a different answer before checking the hour limit. AWFY uses the
harness time for external columns. The [six harnesses](awfy/README.md)
put one ASCII space after the second colon. The reader requires that
space followed by one or more decimal digits fitting a u32. A bare
number and a number followed by `us` both work. Zero is a valid time.
Missing or overflowing digits fail the run.
To use the report's module names, join the [test](core/check_runs.lyr)
as the entry after `--` and keep its dependencies in Lyren.

```bash
bash .x/join.sh --raw -- .x/bench/core/check_runs.lyr > .work/check-runs.lyr
"$(cat .work/boot-path)" exec --interpret .work/check-runs.lyr
```

## Native process probe

The [native report](reports/native.lyr) uses the [baseline recipes](core/compare.lyr)
in the same child process as the specialization benchmarks. That process first
[builds and checks a standalone Linux lyr](../standalone.lyr).
That compiler builds [mix.lyr](mix.lyr) and its independent
[reference](reference.lyr) in S0. The packed driver also builds
[mix_full.lyr](mix_full.lyr) in Lyren. The only external-language sources in this
probe are three short [comparison inputs](../../tests/bench/).
An unavailable tool is listed as skipped. A present tool that fails
to compile or produces the wrong bytes fails the probe.

The plain probes driver does not need the baseline recipes. The native
child imports the version and build arguments in Lyren and inserts
the destination path from the record store only for an available tool.
Native and specialization samples share a single-run Hyperfine recipe.
The jq filter expects one reading in seconds and rounds it to nanoseconds.
The host supplies both commands with the same indexed export path.
Check the flags, argument boundaries and destination positions with
`"$(cat .work/boot-path)" exec .x/bench/core/check_compare.lyr`.

Run from the workspace root on Linux x86-64 with GNU time, Hyperfine
1.18 or later, jq and the existing CI transport. Use a fresh absolute
temporary directory without spaces for the Hyperfine command.

```
# Build "$work/probes" with the commands of .x/checks.md.
mkdir -p reports
"$work/probes" native "$work"
```

The fixture reads a one-byte seed. For n from one million down to one,
update h to the low 32 bits of 1664525 times h plus n plus floor(h / 65536).
Write the final value as four little-endian bytes. The oracle computes the
low and high halves separately with carry. Each of its eight answers must
match the fixed little-endian bytes before measuring the native programs.

One warmup (42) precedes seven seeds (0, 1, 17, 98, 128, 203, 255).
The [selector](core/samples.lyr) uses the same schedule for seed files
and launches. Check the order and end with
`"$lyr" exec .x/bench/core/check_launches.lyr`.
The starting slot rotates each round. The selector skips unavailable
tools and stops at each seed boundary. During warmup the driver saves
the command handles for each available executable in a separate 36-byte
row. Measured rounds select the row by its timing slot and check the
executable handle before reuse. The [sample writer](core/samples.lyr)
checks the round, rotation and handle again before storing a time
and peak together. It returns the next launch or seed request.
Only the path of `reports/seed` stays
fixed. The driver replaces the file contents and checks
the next seed against both split-word references and the fixed answer
before another launch.
Run `"$lyr" exec .x/bench/core/check_probes.lyr` to check
skipped columns, clipped command rows and stale handles.
Each timed run uses Hyperfine
without a shell, with a file for stdin and a fresh empty output file.
The [filename writer](core/csv.lyr) appends `-<index>.json` to
`reports/<executable name>` using the record store's transfer window.
The [specialization report](specialization/report.lyr) reuses the command
arguments for its five repetitions and gives each export its own index.
Run `"$lyr" exec .x/bench/core/check_csv.lyr` to check
the suffix, including a ten-digit index and a clipped window.

The driver checks the four bytes after every run. A separate checked
launch under GNU time records peak RSS for each seed. The native and
specialization probes store the time and peak together after both
launches return the expected bytes. An invalid timing slot cannot raise
the peak. NA means that the OS reported zero for every sample.
Compilation is outside the timer.

The native and specialization probes [read decimal measurements](core/timing.lyr)
from GNU time, jq and du. A byte below 33 ends the number. Any other
non-digit fails the probe. The [report driver's limit](../report.lyr)
allows another digit only when the value so far is at most 429496728.
The reader uses the [record store](../../lyren/build/native/records.lyr)'s
32 KiB transfer window. It carries the value across window boundaries
until a delimiter or the end of the record. Only then does a zero wall
time fail. A disk or RSS reading must start with a digit. An explicit
zero is valid, even if the delimiter starts the next window. An empty
record or leading whitespace fails before the report can use the value.
Run `"$(cat .work/boot-path)" exec .x/bench/core/check_measurements.lyr`
to check delimiters, split digits, clipped windows and the exact overflow boundary.

The [probe driver](../probes.lyr) joins the [native imports](reports/native_imports.lyr)
before the host, outside all measurements. The [sample reader](core/samples.lyr)
reads a 36-byte slot for each tool. The handle and peak RSS precede seven
sorted times. The CSV row reports the fourth, first and seventh times,
in that order. A zero handle skips the slot.
The [path writer](core/samples.lyr) checks the entire five-slot layout
before storing the S0, Rust, Go, Zig and Lyren handles in that order.
Run `"$(cat .work/boot-path)" exec .x/bench/core/check_paths.lyr`
to check the handle bytes, skipped tools and untouched measurements.
The CSV reader walks all five slots in tool order. A clipped slot fails
the report even when its handle is zero.
Run `"$(cat .work/boot-path)" exec .x/bench/core/check_native.lyr`
to check sparse slots, zero RSS and a truncated final slot. The same
check exercises the specialization report's five timings. Its 28-byte
row leaves the first word unused and keeps peak RSS in the second word.
Insertion starts after those two words. The third timing is the median.
The native writer accepts measured rounds 1 to 7. The specialization
writer takes indices 0 to 4. Both check the row before insertion so an
extra measurement cannot overwrite the next executable handle.

After the executable name the [native CSV writer](core/csv.lyr) needs
at most 58 bytes for the five measured fields, sample count and LF.
Only a zero RSS becomes `NA`. Run
`"$(cat .work/boot-path)" exec .x/bench/core/check_csv.lyr`
to check field order, zero values, full-width numbers and short buffers.
The same test covers selecting CSV lines and `SKIP ` notes from compare.log
in their original order, including a last line without LF. Linux rereads
the saved CSV before Markdown conversion and requires a line beginning
with `lyr,`. It reads the initial extent through the same 32 KiB transfer
window as the executable size check. The [reader](core/csv.lyr) remembers
the matching bytes of the prefix across reads. Once a row matches it
stops comparing, but the driver still reads every remaining byte to
detect a short file. No second copy of the saved file stays in the
record store or the arena. The CSV tests split each prefix at every byte.

Native fields have no quoting or embedded commas. The driver
converts only the data rows of a copy, leaving the saved CSV and the bytes
after its last row untouched.

See reports/native.md for the table, native.csv for machine-readable
results and the per-language JSON files for the individual measurements.
compare.log lists baseline versions and skips. The earlier Rust harness
timed pipes and measured memory in the same launch. Avoid combining
samples collected by the two methods into one time series.

### Check both recurrences in Lyren

The [probe](reports/native.lyr) uses the packed `$work/lyr` to build the
[direct recurrence](mix_full.lyr) and [split-word oracle](reference_full.lyr)
once in `$work/native-probes`. The [compiler policy](core/programs.lyr)
requires both builds to succeed, even if a destination already exists.
Before each round both split-word oracles must give the four fixed bytes
for that seed. The direct full build now runs in the same rotation as S0.
It gets one warmup, seven timed launches and seven separate RSS launches.
Every output must match the verified bytes. There is no extra untimed
launch of the full build before each measurement.

The CSV keeps `lyr` for S0 and appends `mix_full` for Lyren.
The [dashboard](../progress/README.md#performance) compares the full build
with its peers and tracks the two implementations separately.
The [standalone Linux driver](../../lyren/build/native.lyr)
still builds only S0. The [layout tests](../../tests/compiler/native/layout.lyr)
also need the S0 image of [mix.lyr](mix.lyr).

From the root after boot, compare every seed in Bash. Seed 42 must give
`3d 3c 0b 46` in hex, one of the [eight fixed answers](core/samples.lyr).
On empty input the oracle must exit with status 1 and write nothing to
standard output. The direct recurrence uses the S0 end-of-input word
`0xffffffff` as its seed in that case.

```bash
set -euo pipefail
lyr=${LYREN:-$(cat .work/boot-path)}
dir=$(mktemp -d)
cp .x/bench/{reference_full,mix_full}.lyr "$dir/"
"$lyr" build "$dir/reference_full.lyr" --out "$dir/oracle"
"$lyr" build "$dir/mix_full.lyr" --out "$dir/mix"
for seed in {0..255}; do
  printf -v octal '%03o' "$seed"
  printf '%b' "\\0$octal" > "$dir/seed"
  "$lyr" exec --dialect s0 .x/bench/reference.lyr < "$dir/seed" > "$dir/s0"
  "$dir/oracle" < "$dir/seed" > "$dir/full"
  "$dir/mix" < "$dir/seed" > "$dir/direct"
  test "$(wc -c < "$dir/full")" -eq 4
  cmp "$dir/s0" "$dir/full"
  cmp "$dir/full" "$dir/direct"
done
printf '*\x00\xff' | "$dir/oracle" > "$dir/warmup"
printf '\x3d\x3c\x0b\x46' | cmp - "$dir/warmup"
printf '*\x00\xff' | "$dir/mix" | cmp - "$dir/warmup"
"$lyr" exec --dialect s0 .x/bench/mix.lyr < /dev/null > "$dir/eof"
"$dir/mix" < /dev/null | cmp - "$dir/eof"
status=0
"$dir/oracle" < /dev/null > "$dir/empty" || status=$?
test "$status" = 1
test ! -s "$dir/empty"
```
