# Source correspondence for generated code

[Inspection](../../.x/spec/45-inspection.md) maps emitted B0 instructions to source declarations, reports removed ranges instead of shifting to the next statement, and rejects mismatched sidecars. The tools below operate on C0 images per declared function; a sidecar never alters its image and can be kept, shipped, or dropped independently.

| Tool | Standard input | Standard output |
| --- | --- | --- |
| [origins.lyr](origins.lyr) | S0 unit | Sidecar for the image C0 emits |
| [inline.lyr](inline.lyr) | Request, sidecar, image | Inlined image or its sidecar |
| [lookup.lyr](lookup.lyr) | Query, sidecar, image | Subject records or refusal |
| [sizes.lyr](sizes.lyr) | Roots, sidecar, image | Ranges retained per root, counted once |
| [profile.lyr](profile.lyr) | Request, sidecar, image | Instrumented image or its sidecar |
| [report.lyr](report.lyr) | Request, sidecar, image, run output | Entry counts or program's own bytes |
| [arms.lyr](arms.lyr) | Request, S0 unit | Probed unit, arm table, mutant list, or switched unit |
| [cover](cover/main.lyr) | Request, probed image or run output | Traced image, hit arms, own bytes, or switch-placed image |
| [next_arms.lyr](next_arms.lyr) | Request, full-dialect unit (with/without [evaluator](../../interpret/README.md) marks) | Arm table with hits, or mutant list |
| [coverage](coverage/main.lyr) | Request, per-run records | [`lyr test --coverage`](../../test/coverage.md) report or `lcov` facts |
| [mutation](mutation/main.lyr) | Request, prior results, run record + changes | Pending mutants or [`lyr test --mutate`](../../test/mutation.md) report |
| [session.lyr](session.lyr) | Program input (args: tools, source, output file) | Run profile and exit status |

## Example

C0 compiles [scale.lyr](../../../tests/compiler/inspection/scale.lyr) (`double` called twice from `main`, `unused` never) to a 1,399-byte image. C0's reachability pass relocates removed records to the next survivor (`main`), so `origins` checks the pass's live byte and emits `removed`:

```text
lyren-inspect 1
target b0
image 1399 605493901
runtime 0 246
subject 137 double
span 133 175
body 246 258
subject 181 unused
span 177 223
removed
subject 229 main
span 225 333
body 258 279
end
```

A lookup passes a source byte offset (e.g. `{ printf '181\n'; cat scale.sidecar scale.b0; } | lookup`) and outputs `image 1399 605493901`, `subject 181 unused`, `span 177 223`, `removed`.

## Sidecar revision 1

Sidecars are LF-terminated ASCII lines. Numbers are decimal without leading zeros (`<= 4294967295`); ranges are half-open B0 record indices.

| Line | Meaning |
| --- | --- |
| `lyren-inspect 1` / `target b0` | Format revision 1; ranges count B0 image records. |
| `image BYTES CHECKSUM` | Image identity (byte length + RFC 1950 Adler-32 over all bytes, header included). |
| `runtime 0 STOP` | Code before the first function, owned by no declaration. |
| `subject OFFSET NAME` | Declared function: name byte offset and spelling. |
| `span START STOP` | Declaration from `let` to end of last token. |
| `body START STOP` | Records of one clause group of the subject. |
| `inlined START STOP CALLER` | Copy of a group inside the subject at `CALLER`. |
| `removed` | Clause group with no body of its own. |
| `end` | Final line. |

Subjects follow declaration order with non-overlapping, ascending spans (`span` immediately follows `subject` and contains its name offset). `origins` rescans names, keywords, and numbers from C0's token rows; strings are decoded in place so a trailing string counts only its opening quote, and C0's synthetic closing parenthesis of a [block](../../.x/spec/s0/blocks.md) has no source byte so the span ends at the last block token. Each clause group produces one `body` or `removed` row; ranges come first ordered by start (one may contain the next if inlined into a sibling group of the same name), followed by `removed`.

**Image identity** distinguishes builds via Adler-32 (chosen because `origins` shares C0's arena and S0 lacks XOR; the suite verifies against the published example and a closed form). It is not an authenticator; checksums can be forged, so trust sidecars only beside trusted images.

## Lookup

Input is a 1–5 digit source byte offset line, then an optional sidecar (leading `l`) and B0 image (leading `L`). Checks run before any output in order: query, sidecar framing/bounds, image framing, identity, declaration. Blank lines and comments between declarations refuse rather than picking a neighbor.

| Output / refusal | Exit | When |
| --- | --- | --- |
| `image`, `subject`, `span`, rows | 0 | Identity matches and a declaration spans the position. |
| `unavailable` | 0 | Input has an image without a sidecar. |
| `malformed query@N` | 1 | Query is empty, padded, or > 5 digits. |
| `malformed sidecar@N` / `sidecar limit@N` | 1 | Line malformed/out of order/out of range/missing, or exceeds table limits. |
| `rejected target` | 1 | Sidecar describes another target. |
| `malformed image` / `image limit` | 1 | Not a whole B0 image, or exceeds 327,684 bytes. |
| `rejected identity` | 1 | Image differs in length or checksum. |
| `no declaration at N` / `missing image` | 1 | Position `N` outside declarations, or nothing follows query. |

`N` is the input byte offset of the offending line's start (except in `no declaration at N`).

## Inlining

C0 [copies small functions](../../bootstrap/c0/core/calling-convention.md#copies-of-small-functions) without sidecar rows (functions with only copies answer `removed`). The inlining pass handles remaining functions.

Input: request byte (`i` for image, `s` for sidecar), `origins` sidecar, and image. A function is inlined at every call if it has <= 48 records, calls only the runtime, branches only internally, and is entered only by calls to its first record from other functions.

Each copy omits the final `Return`, shifts internal branches (branches to `Return` target the next record), and skips `Call`, `Return`, and one return-stack entry; fuel and return-stack depth shrink while output stays identical. A tail-position `Jump` copy ends with a `Jump` to the caller's `Return` (same cost as the two skipped records). A fully inlined function loses its own body. Both `i` and `s` check and plan before emitting through one emitter (`s` hashes output into Adler-32). For `scale.lyr`, output is 1,439 bytes (`image 1439 3316195158`), with `double` (`subject 137 double`, `span 133 175`) becoming `inlined 251 262 229`, `inlined 266 277 229` (11 records each inside `main` at 229), and `removed`.

| Refusal | When |
| --- | --- |
| `malformed request@0` | First byte is neither `i` nor `s`. |
| Lookup refusals (`malformed sidecar@N`, `sidecar limit@N`, `rejected target`, `image limit`, `rejected identity`) | Same as lookup. |
| `malformed image` | Bad framing, invalid opcode, reserved operand, or invalid target. |
| `unexpected function layout` | Bodies do not tile post-runtime records, each ending in its sole `Return`. |
| `unsupported sidecar` | Sidecar already has `inlined` rows (pass runs once). |
| `function limit` / `inline limit` | > 4,096 functions, > 4,096 sites, or > 65,536 output records. |

On Apple silicon, the pass inlined 17 calls of 7 functions in C0's image (including 4 calls of lexer's `letter`): `i` took 0.33 s (80,119 bytes), `s` 0.20 s. Inlined C0 reproduced the checked-in image identically in 0.31 s vs 0.48 s over three alternating runs (single workload, no performance claim).

## Size view

Input: a line of 1–16 distinct root name offsets, sidecar, and image. A root retains its subject's functions and transitively every function they call or branch into. The runtime counts as one range (`main` retains nothing for a root). Retention follows the image, so post-inlining copies belong to their caller.

For [shared.lyr](../../../tests/compiler/inspection/shared.lyr) (`left` and `right` call `step`, `image 1539 2547983891`), bytes equal `records * 5` (no B0 padding): `runtime 0 246` = 1,230 (`left right`), `step` `246..261` = 75 (`left right`), `left` `261..273` = 60, `right` `273..285` = 60; `union 1425`, `shared 1305`, `unique left 60`, `unique right 60`. After inlining `step` into both callers, `shared` drops to 1,230 and `union` grows to 1,480.

Checks match lookup plus inlining's layout check; invalid roots refuse with `unknown subject N` or `malformed roots@N` (malformed, padded, repeated, or 17th offset).

## Entry traces

`profile` takes the same input as `inline` and uses [emit.lyr](emit.lyr). Because B0 has one output stream, [codes.lyr](codes.lyr) multiplexes program bytes and function entries:

| Run bytes | Meaning |
| --- | --- |
| `b < 128` | Program wrote `b`. |
| `255`, `y < 128` | Program wrote `128 + y`. |
| `128 + k` (up to 254) | Function `k` (first 127 functions) entered. |
| `255`, `128 + j / 128`, `j % 128` | Function `127 + j` entered. |

A 16-record escape routine follows the runtime, and every `Write` becomes a `Call` to it (values >= 256 trap at its plain `Write` before emitting). Each function `k` gains `Const`/`Write` entry bytes before record 0, reached by all calls and cross-function tail-call branches. C0's small-function copies and self-tail-call jumps past record 0 do not count as entries: in [fib.lyr](../../../tests/compiler/inspection/fib.lyr), `fib 10` enters `fib` 177 times (`2 * fib 11 - 1`), and `count_down 5` enters once. Instrumented [escape.lyr](../../../tests/compiler/inspection/escape.lyr) (writing 127, 128, 200, 255, LF via `emit`, fn 0) outputs `129 128 127 128 255 0 128 255 72 128 255 127 128 10`.

The instrumented image has a new identity; its sidecar includes the routine in `runtime` and shifts/grows each body (e.g. `double` -> `body 262 276`). Uninstrumented sidecars refuse with `rejected identity`. Refusals match `inline`, plus `unexpected function layout` if runtime can fall through into the routine, and `trace limit` if records exceed 65,536.

### Report

Input: request byte (`p` profile, `o` own bytes, `t` expanded [suite](../../test/README.md#function-entries)), instrumented sidecar, exact image bytes, and run output. Before reading the run, `report` verifies the pair, escape routine, entry codes, and that no other `Write` or branch enters them.

- `unit entries` reports exact function entries per run (no clock, sampling, or drops; distinct from `lyr build --profile NAME`).
- Each subject reports `entered M of N` or `removed`; `own` counts program bytes; `hot` lists up to 10 most-entered subjects (descending count, then declaration order). For `scale.lyr` (`image 1499 3041140825`): `entries 3`, `own 2`, `double` 2/3, `unused` removed, `main` 1/3.
- Run `p` before `o` (`p` validates the whole run before emitting; `o` streams decoded bytes).
- Request `t` separates `main` and `suite_*` into a `runner` count outside hotspots and appends `@OFFSET` to hotspot lines (e.g. `hot 15 of 16 fib @9668`); `lyr test --profile` replaces offsets with file, line, and column.

Refusals (exit 1): `malformed request@0` (not `p`/`o`/`t`), lookup/pass refusals (including truncated image), `not instrumented`, `malformed trace@N` (truncated code or byte >= 128 where < 128 expected), `unexpected trace@N` (unknown function index), and `run limit` (> 4 MiB). Traces carry no identity of their own.

### Profiling C0 and overhead

[Suite 50](../../../tests/compiler/profile/) profiles C0 compiling `scale.lyr`: `o` returns the exact 1,604 bytes and `p` counts 7,046 entries (top 10: `word` 2288, `save` 1590, `position` 567, `pc` 356, `emit` 339, `patch` 322, `peek` 294, `ins` 199, `take` 198, `letter` 164).

Each entry adds 2 records (6 past 127 functions); each write adds 6 records (14 for bytes >= 128), 1 return-stack entry, and 2 operand entries, so near-limit programs can trap only when instrumented. On Apple silicon with the seed lowerer (one byte per call), instrumented C0 compiling itself wrote 1,098,138 bytes in 3.2 s vs 0.5 s uninstrumented; `o` recovered checked-in [compiler.b0](../../bootstrap/c0/core/compiler.b0) in 1.9 s. Short entry codes exhausted 1 MiB fuel between 2.5 MB and 3 MB, so [memory.lyr](memory.lyr) gives `report` 2 MiB (2x fuel); C0 self-compilation produces a 2.1 MB run.

### Session

`lyr profile FILE [OUTPUT]` ([driver](../../cli/profile.lyr)) uses packaged `origins`, `profile`, and `report`, printing the `p` report followed by `run completed` or `run trapped`, and writing program bytes to `OUTPUT`. Dependent programs are counted after [specialization](../dependent/specialize.md), and [imported](../../build/packages.md#one-file) programs after joining.

[session.lyr](session.lyr) runs all steps manually: `session TOOLS FILE OUTPUT < input > profile`. `TOOLS` holds native `c0`, `origins`, `profile`, `report`, `lower`, and intermediate files (use a separate directory per concurrent session). On Linux `lower` writes an executable; on Darwin it writes a Mach-O object linked via `/usr/bin/ld` against `xcrun`'s SDK. It runs `p` then `o`, writing own bytes to `OUTPUT`, profile to stdout, and `exit 0` or `exit 1`. A trapping program (e.g. [trap.lyr](../../../tests/compiler/inspection/trap.lyr), writing `A` before divide-by-zero) succeeds with `exit 1` in the profile; a failing step stops with exit 1 before output and names the step on stderr (e.g. `session: c0 failed`, `E19@29`). Report run limits apply.

Build `origins`, `profile`, and `report` per the [Build](#build) table, `c0` by lowering [compiler.b0](../../bootstrap/c0/core/compiler.b0) with the seed, `lower` from [native backends](../backends/native/) (`linux_x64.lyr` + `lower_entry.lyr` on Linux; the [Darwin source list](../backends/native/darwin_arm64.md) on Darwin), and `session` by binding `process.lyr`, `host_process.lyr`, `lyren/build/native/host.lyr`, and `session.lyr` with the host process linker ([native replay](../../../.github/workflows/check.yml), [Suite 50](../../../tests/compiler/profile/)). On Apple silicon, a C0 session on `scale.lyr` took 2.9 s (matching plain C0 byte for byte), and a [lint filter](../../lint/lint.lyr) session on `report.lyr` counted 16,088 entries (9,255 in `name_part`) with empty output.

## Coverage arms

An arm is a `match` case or function clause. `arms` request `s` inserts `suite_arm N` before arm `N`; request `t` emits a table of functions (`f LINE COL NAME`) and arms (`a LINE COL LIST PARENT_PLUS_1`, line/col at the bar, following C0's match-end rules rather than indentation, omitting `main`). For `clamp` (`let clamp : u32 -> u32 := | n -> match n < 9 with | true -> n | false -> 9`): `f 0 5 clamp`, `a 1 3 0 0`, `a 2 5 1 1`, `a 3 5 1 1`.

`suite_arm` multiplies by `3052874387`. `cover` request `i` rewrites each such multiply into a call to a trailing routine with one byte per arm that emits an arm hit once using [entry-trace](#entry-traces) escapes; `h` and `o` split output into `h N` lines and own bytes. Existing records stay in place; memory grows by 1 MiB (a 15 MiB image stays at 15 MiB with allocations ending 16 KiB earlier). `coverage` reads `map`, file lines, tables, and `h` lines ([coverage](coverage/main.lyr)) and merges suites by file, line, and column; [tests/coverage](../../../tests/coverage/) replays via `lyr test`.

## Changes of the code

`arms` request `m` lists [mutation test](../../test/mutation.md) edits ([mutants.lyr](mutants.lyr)):

```text
x 1 30 0 0 147 153 true	condition becomes true
x 1 30 0 0 147 153 false	condition becomes false
x 1 32 0 0 149 150 < 1 +	< becomes <=
x 1 34 0 0 151 152 10	9 becomes 10
x 3 16 2 0 239 240 10	9 becomes 10
```

Fields: line, column, arm, `1` if in pattern/condition else `0` in body, byte range `[start, stop)` in `s` output, replacement text, tab, and report label.

Request `g` takes `x START STOP NEW` rows, `.`, and the unit, emitting a header line `//` with one sign per row (`+` switched via `match suite_chosen ()`, `-` needs standalone program, `=` sole row applied directly; [switches.lyr](switches.lyr), [switched.lyr](switched.lyr)). Switched runs read a 5-byte input prefix: mutant index (`0` = none) and 4-byte little-endian turn budget. Self- or upward-recursive functions spend a turn on entry; exhausting turns writes `255 0` and stops; normal completion appends 4 remaining-turn bytes. Both counters sit at the start of the arena via a sentinel memory size: `cover` `p` keeps C0 accesses for the [lifter](../../../coda/lift/README.md), while `q` emits direct accesses for record-by-record lowerers ([turns.lyr](cover/turns.lyr)).

`next_arms` handles the full dialect on the [parser](../../syntax/) tree: `t` reads evaluator `T` marks + source to emit table + `h` lines directly; `m` emits mutants ([next_changes.lyr](next_changes.lyr), omitting parameterized types and `main`). `mutation` `c` filters unrun mutants from prior results, `.`, and suite changes; `r` writes the report ([mutation](mutation/main.lyr)).

## Bounded traces

[trace.lyr](trace.lyr) records events into caller-provided storage (capacity, stored count, lost count, then one word per event) for non-allocating, non-blocking code such as interrupt handlers. `trace.record` returns `1` when stored or `0` when full, saturating the lost count at `4294967295`; reports show e.g. `kept 4 of 10, lost 6`. The [cost report](../README.md#effects-and-arena-cost) lists `record` with no effect, allocation, or arena bytes, and it neither reads nor writes. S0 has no interrupts, so the suite calls it directly.

## Limits and cost

| Bound | Value |
| --- | --- |
| Line before LF / Name | 320 bytes / 1–255 printable non-space bytes |
| Subjects / Rows / Name bytes | 4,096 / 8,192 / 65,536 |
| Image | 4 header bytes + 1–65,536 records |

`lookup` reads each byte once into fixed tables, bisects subjects, and checksums once. `origins` supports C0 executable units up to 512 functions / 4,096 name bytes (or 5,659 / 86,448 with the wide limits, used in packaged `origins` alongside `c0_wide` for `lyr profile`), reserving 16,000 bytes of C0's arena (excess triggers C0 `E56`). A leading byte `2` indicates `bind` compilation (sidecar differs only in header memory size and checksum). `origins` failures print one line starting with `origins:`.

On Apple silicon, `origins` processed C0's 62,603-byte source + entry in 0.19 s into a 6,121-byte sidecar of 156 subjects matching [compiler.b0](../../bootstrap/c0/core/compiler.b0) (vs C0's 0.55–0.66 s for 78,679 bytes).

## Build

The packer builds [cover](cover/main.lyr) with the newly linked driver.
Reproduce it with `lyr build --frame-room 256 lyren/compiler/inspect/cover/main.lyr --out cover`.
It shares the [escape routine](cover/escapes.lyr) with the profiler and report.
The output for a malformed run keeps the bytes before the error.
An incomplete escape refuses the run, except that the third byte of an arm
code still reads as the EOF word when missing.

The driver also builds [coverage](coverage/main.lyr) directly with
`lyr build --frame-room 256 lyren/compiler/inspect/coverage/main.lyr --out coverage`.
Its [reader](coverage/hits.lyr) keeps the file and arm identities across suites.
A new map resets the local numbering. A function contributes to the totals only
when an arm at a new source position first appears. Both reports use byte order
for paths, including paths that first appeared in a hidden file.

Build [mutation](mutation/main.lyr) with
`lyr build --frame-room 256 lyren/compiler/inspect/mutation/main.lyr --out mutation`.
It uses the same reader and [output routines](coverage/output.lyr) as coverage.
After the first `x` it reads changes using the last suite's file and arm indices.
A later hit in the same list reaches the guards of earlier arms.

For the remaining tools, join modules and main file via [join.sh](../../../.x/join.sh), compile with C0, and lower. Below, `reader` = `words identity say meta sidecar`, `C0` = [core.files](../../bootstrap/c0/core.files) or [wide.files](../../bootstrap/c0/wide.files), and the trailing files follow `--`. `origins` and `arms` are too long for the plain C0, so compile them with the [wide one](../../bootstrap/c0/core/README.md#units-with-more-tokens).

| Tool | Modules | Trailing files |
| --- | --- | --- |
| `origins` | `identity`, `C0` | `origins.lyr` |
| Traced program | `trace` | Program |
| `inline` | `reader`, `functions emit inline` | `inline_main.lyr` |
| `lookup` | `reader` | `lookup.lyr` |
| `size` | `reader`, `functions` | `sizes.lyr` |
| `profile` | `reader`, `functions emit cover/escapes codes` | `profile.lyr` |
| `report` | `reader`, `memory functions cover/escapes codes` | `report.lyr` |
| `arms` | `C0` | `arms.lyr`, `mutants.lyr`, `switches.lyr`, `switched.lyr` |
| `next_arms` | — | Files in [next_arms.files](next_arms.files) |
| `session` | — | `process.lyr`, `host_process.lyr`, `lyren/build/native/host.lyr`, `session.lyr` (bound and linked) |

[Suite 42](../../../tests/compiler/inspection/) builds all tools and replays [inspection scenarios](../../.x/tests/inspection.jsonl); [Suite 50](../../../tests/compiler/profile/) tests escaped output, recursion, and C0 profiling.

## Open gaps

- Breakpoints map to whole declarations; C0 records no per-instruction source offsets.
- Inlining runs once on leaf functions; specialization and suspension states do not preserve correspondence yet.
- Ranges count B0 records; native lowering, load bias, DWARF 5, and Wasm source maps are not connected.
- Variable locations, value reconstruction, `lyr inspect`, editor integration, sampling, clocks, interrupts for bounded traces, and trace self-identity are missing.
