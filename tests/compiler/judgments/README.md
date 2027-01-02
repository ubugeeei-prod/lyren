# Judgment scenario replay

Suite 45 replays the [judgment scenarios](../../../lyren/.x/tests/judgments.jsonl) of [formal judgments and evidence](../../../lyren/.x/spec/41-semantics.md) through the [Lyren checker](../../../lyren/elaborate/) and [reference evaluator](../../../lyren/interpret/). [replay.lyr](replay.lyr) builds the parse filter, the checker's two filters, the evaluator's two filters, and a comparator (parser + [rows.lyr](../guards/rows.lyr) + [check.lyr](check.lyr)).

For every [scenario program](../../../lyren/.x/tests/judgments/) and [adjacent program](cases/), the suite parses (`I`), checks (`C`), and runs accepted programs (`L`) with ordered logs:

```text
judgments_select accepted entries 0 body - drops - logs right value 2
```

Comparator output must match [rows.txt](rows.txt). It never dispatches by id, pins rejection offsets by source token (`rejected type at true`), and preserves whole runs.

[listed.lyr](listed.lyr) reads the adjacent programs from [cases.jsonl](cases.jsonl)
in file order. Each row begins with `{"id": "name"`, where the name contains
lowercase letters, digits and underscores. The same list drives both execution
and the sources sent to the comparator. Adding a case needs no change to the
runner. The expected output stays in [rows.txt](rows.txt).

## Readings

[readings.jsonl](readings.jsonl) maps each scenario's prose expectation (`scenario` and `says`, cited verbatim so upstream edits fail replay) to a checker-fragment verdict. Missing readings stay `pending`; orphan programs fail.

| Row | Program | Reading |
| --- | --- | --- |
| `judgments_max` | `let largest : u8 := 255` returned by `main` | Accepted; returns `255` |
| `judgments_range` | `let beyond : u8 := 256` | Type error (outside `u8`) |
| `judgments_bad_add` | `let sum := true + 2` | Type error at `true` |
| `judgments_guard` | Match on `u8` with `true`/`false` arms | Type error at `true` |
| `judgments_sort` | Match on `true` with `u8` and `bool` arms | Type error at second arm |
| `judgments_wrap` | `u8 255 + u8 1` returned by `main` | Accepted; wraps to `0` mod 256 |
| `judgments_select` | Match on `false` logging `left`/`right` | Accepted; logs only `right` |

Rejections must cite `type` (recovered trees, missing features, and limits never pass). `judgments_path`, `judgments_cycle`, `judgments_ledger`, and `judgments_dependency` concern conversion and the [kernel ledger](../../../lyren/.x/spec/12-kernel.md) outside this checker. Accepted programs must complete unless the case specifies `"run": "unsupported"` (completing then also fails).

## Adjacent cases

[adjacent.md](adjacent.md) lists all adjacent programs and what each tests.

## Types of `target`, linear storage, indices, and marks

- **`target` types** ([spelled.lyr](spelled.lyr), request `T`): checks 62 units—37 spell full types (e.g. `accepted : (u8 -> bool) -> u8 -> bool`); 19 accept without a spelled type (two effects or `alloc`, effect/type param, region, unknown, overload set, layout, slice length, float format, type value, redeclared prelude word, or missing `target`); 6 refuse with request `C`'s line (including an empty array where a slice is expected, which previously looped forever).
- **Storage in linear values** (`linear_matrix` in [spelled.lyr](spelled.lyr), [#3949](https://github.com/lyren-lang/lyren/issues/3949)): checks `drop (linear v)` for `u32`, `box u32`, and `vec u32` directly and in 17 containers (on `08072f579`, a record with a second `box u32` field wrongly passed). Request `W` must report `unsupported region` at `v` with reason `linear_arena` for boxes and vecs ([rules.md](../../../lyren/elaborate/rules.md)). `u32` passes wherever the container is allowed; outer boxes own storage; capturing clauses hit `unsupported generic`; recursive sums place self-reference before payload; [loan_types.lyr](../../../lyren/elaborate/loan_types.lyr) separates field/payload answers from per-use type arguments (one record is used at `bool` first). Remaining rules of #3949 still need expectations.
- **Index values** ([spelled.lyr](spelled.lyr)): checks [request `I` index rows](../../../lyren/elaborate/indices.md#reading-the-index-of-a-use) (length 16 -> side 4, 15 refuses; two calls fix binder at 0 and 2; later refusal suppresses rows; second arg fixes factor of 12; braced product preserves grouped sums), `M`+`J` [argument equations](../../../lyren/elaborate/indices.md#reading-the-argument-equations) (both factors, two calls, explicit index, literal, `fin`, duplicate binder names; later refusal leaves verdict only), `K`+`J` [equation roles](../../../lyren/elaborate/indices.md#which-argument-fixed-the-index) (deferred identical products, two sums solving unknown, conflicting final input, braced index row), and [matrix dimensions](../../../lyren/elaborate/indices.md#matrix-dimensions) (result/array-driven dims, square literal inner-before-outer, deferred area).
- **Marks** ([marked.lyr](marked.lyr), request `M`, [marks.lyr](../../../lyren/elaborate/marks.lyr)): [names.txt](marks/names.txt) lists every denoting name in [names.lyr](marks/names.lyr) with binder/decl and type; settling filter must read marked images, and verdicted units emit no marks.

## Walks

Checker walks stamp types with an 8-bit counter that wraps after 255 ([kinds.lyr](../../../lyren/elaborate/kinds.lyr)). [numbered.lyr](numbered.lyr) builds the checker with [walked.lyr](walked.lyr), running 1,200 walks while allocating/reclaiming types, checking literal arena offset/size equations (kept literal so C0's one-function-per-computed-value stays within the Coda lifter's function table), and testing both [kind guards](../../../lyren/elaborate/kind_guards.lyr) against mismatched detail codes. [places.lyr](places.lyr) compares the literal places of the [tables behind them](../../../lyren/coda/state.lyr) with their sums.
When the [output arena](../../../lyren/coda/output.lyr) grows, the export table
moves with it. Move the constant table, the store and the end of the
[Wire arena](../../../lyren/coda/wire2.lyr) together. Otherwise the last
exports can occupy the first constant even when the later checks still agree.

## Numeral matrix

37 numeral spellings × 3 contexts (`u8`, `u32`, untyped) × 4 forms (value `let n : u8 := 0255`, parenthesized, clause result `| () : u8 -> 0255`, and RHS of addition `u8 0 + 0255`) = 444 programs, verified against an independent digit-string model in [numerals.lyr](numerals.lyr) ([Ch. 14](../../../lyren/.x/spec/14-data.md)):
- Integers fit by leading-zero-stripped digit comparison; dotted numerals are integers iff all fractional digits are zero. Without a written type, a bare whole numeral outside `u32` is still unsupported, while the same numeral in an untyped sum (`let n := 0 + 4294967296`) gives an exact `int` (or `rational` when the right operand has a point).
- Required verdicts: `accepted`, `rejected type@6` (colon), `rejected type` (clause/addition numeral), or `unsupported expression` (first digit). Hand count: 14 (`u8`), 28 (`u32`), 29 (untyped non-add) + 37 (untyped sum) = 292/444 accepted (`444 numerals, 292 of them accepted, agree with the model`).
- Integer edge suite: all 10 types (`u8`–`u128`, `i8`–`i128`) × 4 edges (max, max+1, min/`-0`, min−1) × 2 forms (decimal + hex), plus 22 alternating `u8` hex forms (`160 programs at the integer types' edges, 44 in hex forms, agree`).

Each runs in a child process (as in [destruction](../destruction/README.md)). Mutations caught by the matrix: wrapping `bound < ((value * 10) + digit)` (accepted `u32 := 4294967296`), bad length/tie handling in `within_limit`, wrong negative/unsigned bounds (`-128` at `i8`), `hex_fits` regressions (fractional bits, exponent wrap, signed min width, leading-zero bits), `numeral_size` regressions (fraction as int, exponent sign), default-`u32` untyped numerals, bare-only `check_value` (`(0)` rejected), unifying clause result after body (`| () : u8 -> 0`), and synthesizing addition RHS (`u8 0 + 0`).

## Cyclic tree images, numeral images, and dense units

- **Cyclic tree images** (must produce verdicts without trapping):
  - `chosen`: arm linking to match -> `limit depth`; ring of arms -> `unsupported tree` (formerly exhausted native fuel).
  - `left`: self-linked call arg `"left"` -> `type` error. Linking the log step back to itself excludes the octet result and reaches `limit types`.
  - `holed` / `rendered`: self-linked hole with `true` -> `type` error; ring of 3 rendered holes -> `unsupported tree` (formerly `limit types@0`, or native fuel exhaustion on `"count=${count ()}"`).
- **Numeral images**: forged 1-bit size on `1e1000000000` (`pattern_image`) and `1e-1000000000` (`pattern_image_small`) -> `unsupported tree` (formerly trapped); 40 numerals sharing one 50,000-byte span (>=64 bytes costs 1 step/byte) -> `limit steps`.
- **Dense units** (regression stress checks):
  - `3000 conversions under 64 comparisons are accepted, and under 65 / 1200 different proofs reach the proof limit` (64-comparison guard cache; 65th delegates to [prover](../../../lyren/prove/README.md#limits); formerly exhausted fuel at 40×3,000).
    Under the same guard `n < 256`, four divisions by distinct positive constants
    fit in `u8`. Converting `n + 1` needs a check at run time and the row forbids
    it. The larger batch exhausts the proof budget and reports `limit proofs`
    because the search did not finish. See [proof limits](../../../lyren/elaborate/limits.md).
  - `a literal of 2001 open numerals is accepted` (union to first numeral; formerly failed at 900).
  - `400 calls that give a sum of nested sums are accepted` (5 deep × 6 wide, memoized; formerly <40) and `a call that gives a record of nested records is accepted` (6 deep × 8 wide).
  - [Implicit dictionaries](images.lyr) use all 1,024 resolutions. The next call
    stops at `limit resolutions`.
  - `a growing loop passes every limit of tasks that is counted` ([request `L`](tasks.lyr)):
    65,533 is rejected like a small limit. From 65,534 on the count is full and ends in
    `limit tasks`, also where the limit has more digits than a word.
  - `a box that escapes after 1000 other writes is rejected` ([surely escapes](../../../lyren/elaborate/regions.md#a-write-that-surely-escapes) into vec/cell, single pass; formerly failed at 250).
  - Constant-alias divisor chains: `8` constants accepted, `119` unsupported (formerly ran out of native frames).
  - Unsupported type behind 120..151 constants ends cleanly with its verdict (formerly trapped at 128, 132, 148).

## Text, sequence, call, local, and region verdicts

- **Quotation and interpolation** ([Ch. 14](../../../lyren/.x/spec/14-data.md#quotation-and-interpolation)): `flag_hole` (`"ready=${true}"` accepted), `borrowed_hole` (hole at `str` -> type error), `late_escape` (`\q` after hole -> literal error at backslash), `field_hole` (`"${r.id}: ${r.limit} columns"` reads fields via shared loan in place), `owner_hole` (handle field in hole -> type error, since it has no rendering).
- **Sequences & calls in checking position**: `sequence_end` (`255` under `: u8 / log` accepted), `sequence_wide` (`256` type error at byte 169); `payload_end` (`some 88` as `option u8` field accepted), `payload_wide` (`some 256` type error at byte 160); `typed_values` propagates top-level value types into `(let _ := 1; 255)` and `some 3`.
- **Locals in sequences**: `local_text` (`let line := "hello ${name}"; let count : u8 := 3;` in scope), `local_wide` (`256` type error at byte 180), `local_itself` (`let x := x;` unknown name at byte 154), `local_numeral` (`let n := 3;` typed by uses), `local_loan` (`same k` escaping sequence -> ownership error at byte 315), `local_mut` (`let z := mut 4;` mutable place), and a ring of the two `local_text` bindings reaching the 512-binding limit.
- **Regions**: boxes that may outlive their arena are covered in [regions.md](regions.md) (`a value of unknown region out of an arena's scope is unsupported`).

## Controls

Mutations verified to fail the comparator:
- Base-10 hex digits (`hex`: `did not complete`), accepting any letter as hex (`hex_power`: `differs from the case`), or dropping >2-word values (`longer_word` differs in `rows.txt`).
- Misreading `judgments_range` as accepted (`verdict: differs from the status`), wrong citation for `judgments_max` (`reading: cites another row`), dropping `judgments_select`'s reading (`fixture: has no reading`).
- Synthesizing checked matches (`chosen`), omitting top-level value matches (`chosen_value`), letting `true + 2` fall to unsupported (`judgments_bad_add`), not checking add RHS against LHS (`plus_truth`), computing `plus_numerals` at `u32` (loses carry; expected `4294967296`).
- Skipping mod-256 wrap (`judgments_wrap` gives `value 256`), marking completing `zero` as `"run": "unsupported"` (or omitting it on `plus`), or omitting match depth increment (traps on first cyclic image with `judgments-check exit 1`).

## Run one program

Run the [packed filters](../../../lyren/elaborate/README.md#run-the-filters-by-hand):

```bash
t=$(dirname "$(cat .work/boot-path)")/workspace-tools
printf I | cat - lyren/.x/tests/judgments/judgments_select.lyr | "$t/lsp_parse" > image
printf C | cat - image | "$t/lsp_check" > checked
printf C | cat - checked image | "$t/lsp_settle"
printf E | cat - checked image | "$t/lsp_settle" > solved
printf L | cat - image solved | "$t/next_run" | "$t/next_observe"
```

## Run the suite on a Mac

Build the [Darwin replay](../darwin/README.md#run-it), then select `judgments`.

```bash
"$run/replay" "$work" "$(mktemp -d)" judgments
```
