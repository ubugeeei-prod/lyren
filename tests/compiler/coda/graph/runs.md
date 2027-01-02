# Runs of a module

[Suite 51](runs.lyr) reads [runs.txt](runs.txt), [arithmetic.txt](arithmetic.txt) and [machine_forms.txt](machine_forms.txt) via `pure_runs` in [requests.lyr](requests.lyr). Each line is `NAME | MODULE | REQUEST | ANSWER`, a [request](../../../../coda/graph/README.md#run-a-module) to the interpreter with hand-computed answers including fuel (`sum 5`: 2 transitions before loop, 5 per round, 2 after).

[beside.lyr](beside.lyr) prepares tools once: a private copy runs pure, short, action, and send tables plus scenario coverage on the same action rows; the original directory runs memory/host checks and eight altered compilers, reading the flat table once and verifying equal row counts across passes. Each row runs in its own child, and the parent prints the private copy's reports together at the end. Compare two runs by counts in both groups, the scenario coverage line, and the eight wrong compilers; compare fresh runs only (reused passes have zero runtime).

For fixed fixtures, `compiled_fixture` in [modules.lyr](modules.lyr) caches the compiled WebAssembly module beside `of.NAME.cw` in the private run directory and starts the engine fresh per request; generated modules, refusals, WASI programs, and altered compilers recompile per case. Put new pure arithmetic cases in [arithmetic.txt](arithmetic.txt) (both pure tables share passes, word splitting, machine model, and program suites, with separate row counts; C entries in the machine model provide no `chk` budget—use `loop` in [packed_fields.coda](modules/packed_fields.coda) for a trapping-edge control). Keep action tables ordered for [replay](modules.lyr) and scenario audit (exact name match; prefixes do not count).

## Run tables and fixtures

[pages.txt](pages.txt) edits a module before running it in the interpreter.
Each line gives the name, module, edit, request and answer. It checks
the 16-page limit for threads and the 240-page declaration limit for
scalar modules that touch only the first 214 pages. The 225-page
`large` module touches none, so the interpreter completes it while the
reference Wasm engine still reports its memory limit.

[wide_runs.txt](wide_runs.txt) runs [wide_addresses](modules/wide_addresses.coda)
in the interpreter and again after the passes in [suite 52](passes.lyr).
Keep these runs separate from the flat tables. The WASI wrapper and
the pass that splits 64-bit words accept only 32-bit memory addresses.
Each line gives a name, module, request and answer. Each `i64` input
has its low word first, so `first 8 2` reads at 8,589,934,600.

- **Actions**: [actions.txt](actions.txt), [remaining_actions.txt](remaining_actions.txt), [access_actions.txt](access_actions.txt), [loop_actions.txt](loop_actions.txt), [slot_actions.txt](slot_actions.txt), and [field_actions.txt](field_actions.txt) run [action modules](../../../../coda/graph/README.md#actions) in the interpreter, Wasm engine (except custom-budget rows), and [suite 64](../machine/README.md#programs). Requests may end with `< TEXT` (stdin) and `> TEXT` (stdout); spent units follow `; `:
  `pay_exact | effects | 100/40 pay 3 > ABC | return 3; spent 40`
  A module with `chk` belongs here even when it uses no memory or streams.
  For example, [slice_guard.coda](modules/slice_guard.coda) exercises range
  checks in [slot_actions.txt](slot_actions.txt). The C entries used by
  [suite 55](../machine/README.md) reject actions throughout the module.
  [around_calls](modules/around_calls.coda) belongs in the same table.
  Its `notes` function stores two words. Even a request for `words`, which
  never calls `notes`, must [fail as a C entry](../machine/runs.txt).
  This is why [divrem](modules/divrem.coda) keeps its arithmetic separate from
  [divrem_trap](modules/divrem_trap.coda). The latter must write only `A` before
  trapping, even after [sharing the quotient](modules/divrem_trap_less.coda).
- **Sends**: [sends.txt](sends.txt) ([sends.coda](modules/sends.coda), using `send`/`stop`) runs only in the interpreter (also after passes and `halves`) and [suite 69](../linux/README.md).
- **Flat memory & rewrites**: [flat.txt](flat.txt) ([flat.coda](modules/flat.coda) with `load16`/`load64`/`store16`/`store64`/`copy`/`fill`, plus pure exports of [use_counts.coda](modules/use_counts.coda)) [rewrites.txt](rewrites.txt) and [copies.txt](copies.txt) run in interpreter, Wasm engine, and WASI wrapper (machine-model C entries cannot supply memory to sibling exports). `adapter` allows memory growth with self-checked range ends; altered compilers add 1 byte past a grown page or forget to [return lent bytes](../../../../coda/graph/wasi_streams.lyr). [flat.lyr](flat.lyr) checks byte-level write rules (all 65,536 bytes unchanged after trap) and catches an overlapping-copy mutation.
- **Start data & limits**: [data.txt](data.txt) ([data.coda](modules/data.coda), [scattered.coda](modules/scattered.coda), [byte_sum.coda](modules/byte_sum.coda)) tests [start data](../../../../coda/graph/data.md) including max segment length and `+1` byte (runs on [Linux](../linux/README.md) and [macOS](../machine/README.md); refused on [board](../board/README.md), which seeds bytes via stores as in [guarded_window.coda](modules/guarded_window.coda)). [limits.lyr](limits.lyr) tests three boundaries.
  - `Q33281` returns with 999,888 code cells and seven blocks. Its 1,000,000
    units of work fit exactly. One more charge in `Q33282` adds three cells
    and gives `unsupported size`.
  - A single segment of 341,248 bytes fits (`A341248`). One more byte gives
    `inconclusive room`. With 1,216 owned states, the same boundary holds.
    `S341248` reads back `7` and `S341249` gives `inconclusive room`.
  - Each caller in `r` adds 390 cells, one block and 128 calls with 128 results each.
    At 990,759 work `r59` reaches the trap in the export. At 1,007,549 work `r60` exceeds
    the interpreter's share of the step budget and gives `unsupported size`.
- **Floats & NaN repair**: [floats.txt](floats.txt) ([floats.md](../../../../coda/graph/floats.md), bits from exact integer/fraction Python arithmetic like [floats.json](floats.json)) runs like `flat.txt` plus passes, with an altered compiler preserving raw engine NaN signs. `not_fused` catches FMA, `ruled` catches reassociation, and `repair_*` ([repairs.coda](modules/repairs.coda)) checks [NaN canonicalization](../../../../coda/graph/vectors.md#one-nan) across blocks, loops, and swaps. `batched_*` ([batched_floats.coda](modules/batched_floats.coda)) stores several NaNs at once, also over one another, and reads them as words, floats and halves. Refusal tables cover compilers, `narrow`, [board](../board/README.md), and floatless [Linux](../linux/README.md) targets.
- **References**: [references.txt](references.txt) ([references.md](../../../../coda/graph/references.md)) runs like `floats.txt` (`ref_identity_fuel`/`ref_identity_less_fuel` show call cost; `ref_tail_in_table` exceeds engine frames, catching a non-tail-call compiler mutation; refusal tables cover `narrow` and lowerers).
- **Atomics & threads**: [atomics.txt](atomics.txt) ([atomics.md](../../../../coda/graph/atomics.md), single-threaded Python byte oracle; [atomics.lyr](atomics.lyr) checks byte rules and unaligned traps) and [atomic_cases.txt](atomic_cases.txt) (all orderings/pairs). Suite 51 also tests all five narrow `cmpxchg` instructions (four `ff` bytes -> `0`, expected `-1` hits, `-2` misses, checking zero-extended old word, all 4 bytes, and a byte-mask mutation changing flag `1` to `0`). [threads.txt](threads.txt) ([threads.md](../../../../coda/graph/threads.md)) runs like `sends.txt` plus passes and [macOS programs](../../darwin/README.md#programs-with-threads) (16 pages and `+1`); [races.lyr](races.lyr) tests 6,000 random rounds (≤ 60 ops) against a happens-before table and catches three order-bug mutations (relaxed load acquiring, relaxed store releasing, release chain propagation).
- **Vectors & features**: [vectors.txt](vectors.txt) ([vectors](../../../../coda/graph/vectors.md): [vectors.coda](modules/vectors.coda), [vector_masks.coda](modules/vector_masks.coda), [vector_lanes.coda](modules/vector_lanes.coda); Python lane/struct oracle) runs in interpreter before/after passes; [vector_rows.coda](modules/vector_rows.coda) and [repaired_lanes.coda](modules/repaired_lanes.coda) run `every_row` via [lane_tests.lyr](../../../../.x/lane_tests.lyr) in Wasmtime. Put new vector loops in [vector_loops.txt](vector_loops.txt) (read via `vector_runs` in [requests.lyr](requests.lyr), separate row counts); `abreast_*`/`across_*` test [loop vectorization](../../../../coda/graph/vectors.md#loops-in-lanes). [lane_traps.coda](modules/lane_traps.coda) keeps unused div/rem-by-zero loops unvectorized ([passes.txt](passes.txt)); on 65,536 pages, `clear(-4, 8, 1)` folds 640 bytes with multiplier 31 to `2021960035`. [features.txt](features.txt) ([features.md](../../../../coda/graph/features.md)) sends `+x86_64.avx2` to capable targets and others like `floats.txt`.
- **Imports, host & WASI**: Interpreter refuses [imports](../../../../coda/graph/imports.md) before writing (`import_unresolved`, `import_uncalled`, `import_service` in [runs.txt](runs.txt); lowerer refusal tables). [host.txt](host.txt) (format of [wasi.txt](wasi.txt), `*` runs twice in one instance) uses [`host`](../../wasm/README.md#execution-in-the-reference-engine) ([library.coda](modules/library.coda), [host.coda](modules/host.coda), [host_floats.coda](modules/host_floats.coda), [spans.coda](modules/spans.coda); engine stops on export trap). [wasi.txt](wasi.txt) tests [wasi_main.lyr](../../../../coda/graph/wasi_main.lyr) (`//coda/graph:compile_wasi`) for `read`/`write`/`send`/`stop`/`memory` (traps at `M * 65536`), `room`/`spend`/loops/exports, refusals (missing/bad `main`, `"memory"` collision, no arg page), `wasi_host` (`fd_write`/`proc_exit`), `wasi_shared` (imports that `read` and `write` need too; the module may name each of them once), `wasi_upper_product` (the [function](../../../../coda/graph/webassembly.md#the-upper-half-of-a-product) behind those of the program), and `wasi_send` (end/borrowed/wrapping addresses; engine has stream 1 only; Wasmtime runs the rest in [command_tests.lyr](../../../../.x/command_tests.lyr)).

## Numeric oracles and WebAssembly checks

- **Tables**: [numbers.json](numbers.json) (532 unbounded Python integer rows; [numbers.lyr](numbers.lyr)), [floats.json](floats.json) (464 exact integer/fraction rows on [floats.lyr](../../../../coda/graph/floats.lyr)), and [conversions.json](conversions.json) (336 rows; [floats.lyr](floats.lyr)) run in suite 3 plus a single-row corruption check. For each `run` in [kernels.txt](kernels.txt), [shader_math.lyr](shader_math.lyr) checks matching 32-bit rows across table, interpreter, and [SPIR-V shader](../../../../coda/spirv/README.md#binary32-arithmetic); [gpu_facts.coda](modules/gpu_facts.coda) returns `0` (div-by-zero) or `42` (invalid float conversion) and rejects executed signed `INT_MIN / -1` even though Coda defines it.
- **Reference Wasm engine**: Results/traps must match the independent [Wasm engine](../../wasm/README.md#execution-in-the-reference-engine); an optional fifth column gives `limit` (engine run/depth/memory cap), `trap` (default budget -> `unreachable`), or `unsupported ...`. [rows.lyr](rows.lyr) ([rows.txt](rows.txt)) compiles `numbers` and corrupted `wrong` modules. Three mutated compilers swap sub for add, [alias live locals](../../../../coda/graph/webassembly.md#values-with-one-local), and treat every value as [0 or 1](../../../../coda/graph/webassembly.md#shorter-instructions).
- **Code compactness & pooling**: [brief.txt](brief.txt), `placed_*` ([data.txt](data.txt)), `pooled_*` ([floats.txt](floats.txt)), and `awaited_*` ([atomics.txt](atomics.txt)) check compact Wasm output. In [brief.coda](modules/brief.coda), `operands` uses both differences (`9, 4` -> high half `4`, `4*2*64 + 5 = 517`; reversed -> `0`; `2,147,483,647, -1` wrap to equal 32 bits, testing duplicate-operand [use counts](../../../../coda/graph/webassembly.md#where-a-value-waits)). [literal_lengths.lyr](literal_lengths.lyr) verifies [predicted byte counts](../../../../coda/graph/wire.md#constants-in-webassembly) for `2^k`, `2^k - 1`, and complements (`k ≤ 63`, `i64`/low word), floats, and vectors. Suite 51 checks [immutable globals](../../../../coda/graph/webassembly.md#one-place-for-many-functions) in [pooled.coda](modules/pooled.coda) (`i64`, `f32`; `0.7:f32` appears 4× across 3 functions, omitted when a local reduces copies to 3) and [packed_lanes.coda](modules/packed_lanes.coda) (vector `0, 1, 2, 3`).

## Covered bytes

In [covered_bytes.coda](modules/covered_bytes.coda), a dominating `4*x < 65536` implies max start `65532` (and `4*x + 3` covers all 4 bytes, whereas `4*x + 4` wraps at `0xfffffffc`); [`gather`](../../../../coda/graph/gather.lyr) reuses [affine_gaps.lyr](../../../../coda/graph/affine_gaps.lyr) from [check removal](../../../../coda/graph/checks.md#scaled-fields). `triple` (`6*x < 21846`, max even `21844`, leaves 4 bytes; `further` admits `21846` and traps); `half` (`x + 2^30` fixes `4*x` while shifting `2*x`); `read` moves 4 loads across a charge while `before` traps before it (with 1 unit left, `-1` traps and `0` exhausts budget). See [result](modules/covered_bytes_less.coda), [calls](data.txt), [edits](remaining.txt), and [steps](steps.txt).

## Tagged products

In [tagged_products.coda](modules/tagged_products.coda), `odd` multiplies `4*(x | 0x40000000) + 1` and `4*x + 3` (`16*x*(x+1) + 3 mod 2^32`, low 5 bits `3`; `more` varies bit 5 at `0, 1`; `joined` gives `2 mod 4` -> low 6 bits `35`). [affine.lyr](../../../../coda/graph/affine.lyr) aligns forms before checking [fixed product bits](../../../../coda/graph/bounds.md#products-of-affine-forms): `pair` projects both bases, `low` clears bit 0 and `distinct` uses independent inputs (both admit ending `4`), and `divide` keeps its trapping division. See [result](modules/tagged_products_less.coda), [calls](arithmetic.txt), [edits](remaining.txt), and [steps](steps.txt).

## Covering masks

[`ranges`](../../../../coda/graph/ranges.lyr) folds `x & y -> y` and `x | y -> x` when every bit `y` may set is one `x` must set (witnessed by min `x`, max `y`; verified in [bounds.lyr](bounds.lyr)). In [covering_masks.coda](modules/covering_masks.coda), `joined` (`85` or `127` covers `85`; `missing` uses `126`, losing bit 0); `sides` (`130`/`40` ORed into `170`, left covers right; `outside` uses `41`); `larger` (`128 > 85`, disjoint bits); `merge` (right covers left; `170, 3` gives `0` vs. `87`). See [result](modules/covering_masks_less.coda), [calls](arithmetic.txt), [edits](forwarding.txt), and [steps](steps.txt).

## Guarded parts

When unsigned `x < n` holds, `n != 0`, `x /u n == 0`, and `x %u n == x`; [`ranges`](../../../../coda/graph/ranges.lyr) uses [windows](../../../../coda/graph/bounds.md#items-of-a-window) or comparison chains. In [guarded_parts.coda](modules/guarded_parts.coda), `again` (loop skipped at 0), `via` (`x < m < n` -> `x + 1 < n`; `near` allows `x + 2 == n`), `start` (halfword `n` -> `x + 3 < n + 3`; `short` allows `x + 4 == n + 3`; `wrap` allows `n + 3 == 0`), `loose` (failed cmp), `merge` (bypassed edge), `order` (signed `-1 < 0`), and `signed` (unsigned test allows `9 /s -1 = -9`). See [result](modules/guarded_parts_less.coda), [edits](forwarding.txt), [calls](arithmetic.txt), and [steps](steps.txt).

## Checked orders

[notes.lyr](../../../../coda/graph/notes.lyr) records the condition and implied facts for a successful `chk`, linking the last checked unsigned comparison in 2 bytes per note (copied on add, pointed to the condition after the group, preserving earlier links when out of budget) so [window.lyr](../../../../coda/graph/window.lyr) tries both comparisons even past 32 blocks. In [checked_orders.coda](modules/checked_orders.coda), `inside` (1 check), `via` (2 checks), `branch` (switch + check), `again` (pre-loop check), `safe` (halfword), `near` (`8 + 2 = 10`), `wrap` (`+3` gives 0), `unchecked`, `signed`, `late` (div before check), `sibling` (undoes notes/links on block exit), and `merge` (bypass returns `7 % 4` or traps on `/ 0`). Runs as actions in [field_actions.txt](field_actions.txt); see [result](modules/checked_orders_less.coda), [edits](forwarding.txt), and [counts](remaining_steps.txt).

## Earlier items

In [earlier.coda](modules/earlier.coda), checked `a < c` with `x = a + step`, `y = c + back` (mod `2^32`), `y ≥ back` (so `c ≤ y`), and `step > back` proves `x < y` if `x < step` or `a > 2^32 - 1 - step` (proving `x` wrapped, so `x < a < c ≤ y`). `prefix` adds before guarding input; `prior` subtracts before guarding later index. [Edits](forwarding.txt) relax each guard by 1; `wrap -3 1`, `both 8 -1`, and `later 8 12` must trap. See [result](modules/earlier_less.coda), [calls](field_actions.txt), and [counts](remaining_steps.txt).

## Mixed orders

In [mixed_order.coda](modules/mixed_order.coda) (index, limit, length, like [`skipped`](../../../../lyren/std/vec/stable.lyr)), `upper 4 5 5` allows 4 and rejects 5; `lower` allows a tie at the other end; `first`/`last` reverse guard order; `checked` uses a check for strict order. Keep the final check if both allow ties, the second is signed (`signed 0 -1 0` passes guards then traps), or a path bypasses it. See [result](modules/mixed_order_less.coda), [edits](forwarding.txt), [calls](field_actions.txt), and [counts](remaining_steps.txt).

In [inclusive_span.coda](modules/inclusive_span.coda), `four 7 11` checks the last 4-byte read position (like [`u32_at`](../../../../lyren/std/encoding/binary.lyr)); the length guard prevents wrap so first and last byte fit while the next index stays checked (without it, `short 0 3` traps and `short -1 3` wraps to `2`).

## Remaining length

In [guarded_window.coda](modules/guarded_window.coda), dominating `x <u n` and `15 <u n - x` prove `x + 0..15 < n` without wrap (`pair`, and `reverse` with subtraction first). [guarded_window_less.coda](modules/guarded_window_less.coda) keeps both guards; after `ranges` and `line`, [`gather`](../../../../coda/graph/checks.md#bytes-that-make-a-word) merges reads into one `ld16` (still trapping on base: `pair 0 16 65521` traps at 65536; length 15 skips). `used` keeps another low-byte reader; `short 0 15` stores and outputs `A` before trapping. [Edits](forwarding.txt) and [runs](field_actions.txt) test guard/start changes, wrapped sub/sum, signed start, and different end. In [window_edges.coda](modules/window_edges.coda), `bypass` skips the length check, `dynamic` checks 14 for offset 15, and `observed` fits at base `65520`, traps on load 2 after `A` at `65521`, and traps on load 1 before output at `65522`.

## Shortened length

In [shortened_window.coda](modules/shortened_window.coda) ([runs](access_actions.txt)), `last` and `reverse` check `15 < n` and `x < n - 15` in either order so `x + 15 < n` (signed `x` or mismatched end breaks proof). In `outer`, both subtractions precede guards; at reads, `n ≥ 113` gives `n - 15 ≥ 98`, and `x < n - 112` drops the seven comparisons at `0, 16, ..., 96` and six checks ([edit](forwarding.txt) at `98` keeps the last comparison). In `short`, `n ≥ 1` cannot prevent `n - 15` wrap (`short 0 16` returns `0`).

## Guards that wrap

In [guard_pairs.coda](modules/guard_pairs.coda), the callee checks
`7 < n` and `i < n - 7`. Both checks fold in `fitted` and `snug`. The
[pass reports](forwarding.txt) also test weaker caller guards and signed order.

The caller in `wrapped` compares the wrapping sum `i + 8` with `n`.
The [runs](slot_actions.txt) for `wrapped -4 5` and `wrapped -8 -1` pass
that check but return zero at different callee checks, before and after
optimization. [Bounds](../../../../coda/graph/bounds.md#guards-that-wrap)
works through both examples.

## Split points

In [split_points](modules/split_points.coda) the first probe checks
the midpoint and the next checks the quarter point against the array
length. Both [disappear](modules/split_points_less.coda) even when
the midpoint check no longer supplies a bound. The third-point case
also drops a quotient and a remainder after checking that the interval
is nonempty. See the [proof](../../../../coda/graph/bounds.md#points-inside-an-interval).

The [pass tests](subranges.txt) vary the guard, numerator, operation
and divisor. The [runs](rewrites.txt) cover the full unsigned span and
a one-element interval next to the largest word. Equal endpoints under
weak guards, a shift by 32, reversed subtraction and unrelated middle
words can still trap.
In `early`, the branch fixes the divisor to three only after the division.
Keep the original operation so that a zero divisor still traps before
the switch.
