# Verifying, running, compiling and optimizing Coda graphs

Modules in these tables are [Wire v2 texts](../../../../coda/graph/asm.md) (e.g.,
[scattered](modules/scattered.coda)), assembled once per suite by
[modules.lyr](modules.lyr). Three come from [examples](../../../../coda/examples/README.md):
`sum`, `poly`, `save`. [Suite 86](../wire/README.md#the-way-back) requires every text to
match `coda_dis`, so keep its output when adding a module. Oversized modules are emitted
by [limits.lyr](limits.lyr) (sharing [lines.lyr](lines.lyr)) and the generators in
[generated.md](generated.md).

## Verifier cases

[Suite 3](verify.lyr) feeds [cases.txt](cases.txt) rows (`NAME | MODULE | EDIT | ANSWER`)
to the [verifier](../../../../coda/graph/README.md) and checks exact output (silent exit
0 for `valid`, or exact refusal line and exit 1). `MODULE` is a [modules/](modules/)
stem or `sum` ([sum.coda](../../../../coda/examples/sum.coda)); `\n` is a newline, and a
missing `OLD` fails the suite:

| EDIT | Effect |
| --- | --- |
| `-` / `OLD => NEW` | Unchanged / replace first `OLD` |
| `in @f: OLD => NEW` | Replace first `OLD` from function `f` onward |
| `cw OLD => NEW` | Hex byte edit (unique `OLD`, equal-length `NEW`) |

- **`G`, `D`, other codes**: tool refusals. The unchecked assembler infers call-ref
  result counts from LHS names ([references.md](../../../../coda/graph/references.md));
  unprintable bugs use `cw` (e.g., `7d` counting before the first value).
- **`T` and `unsupported`**: assembler refusals (`T8` for forward value references,
  [asm.md#answers](../../../../coda/graph/asm.md#answers)); size-budget rejections reach
  the tool (`unsupported size`). Unknown words colliding in
  [asm_words.lyr](../../../../coda/graph/asm_words.lyr) (e.g., `wuae` vs `wrap`) continue
  probing and fail cleanly.

Generated stress modules:
- `limit` ([limits.lyr](limits.lyr)): exact-fit and +1 overflow cases for every limit and
  budget (including multi-thousand-block rows).
- `turns` ([turns.lyr](turns.lyr) via [builder.lyr](../wire/builder.lyr)): `N` functions
  with alternating loads that exhaust naive last-access scans (bypassing assembler budget).
- `stretched` ([stretched.lyr](stretched.lyr)): sums/bytes bracketing pass limits,
  overflowing tables that could corrupt `dead` across functions (`~ TEXT` checks
  retention), `eN` (`fold` grows by 2; `e65533` fills function space; `<= e65529`
  [plain.lyr](../../../../coda/graph/plain.lyr) allocates once per row), and `h`/`v`
  (full caller `wholes` hitting code or Wire v2 value limits).
- `apart` ([apart.lyr](apart.lyr)): `qN` (4,095 divs vs 4,096 rems, same hash incl. entry
  div), `iN` (entry-chain block inputs; naive scans exhaust at 3,200), `jN` (3,000-input
  chains into 1,024-copy final block; [inputs.lyr](../../../../coda/graph/inputs.lyr)
  dedups to pass `j8` dropping 3,001 inputs/fn), `rN` (reverse-order chain; `r4094` hits
  4,096 blocks, only first block gains literal), `sN` (63-block [quick dominator](../../../../coda/graph/flow.lyr)
  path to 1,024-case switch -> blocks 2/3; `s240` keeps 4,354 cells/fn), `nN` (128-input
  3-call chain -> 7; [given.lyr](../../../../coda/graph/given.lyr) stores one
  link for three identical destinations. At `n256`, 255 steps need 32,640
  links. Replacing inputs and call arguments with literals in all 256
  functions saves 32,512 cells. The middle call of `d256` rotates the inputs
  by one. Checking the last two destinations also lets four alternating
  calls in `e256` fit in 65,280 links. With four distinct destinations,
  `f256` needs 130,560 links and exercises the 94,207-link fallback.
  The input table still
  ends between `n256` and `n257`), `gN` (references to 64
  functions behind 17,920 links; each link has to stay as it is), `cN` (up to 128 charged instructions inlined),
  `lN` (7,900-number pass slots; `l7900` sum must not become 7,901), `bN` (`b60` -> 96
  blocks, `b61` keeps largest), `oN` (10,000-charge fns;
  [move](../../../../coda/graph/tails.md#what-a-move-costs) writes 30, 10 behind `share`,
  12/16 behind 10 passes), `eN` (`rank` promotes at `e121`, not `e120`), `hN` (128 of
  3,000 same-hash [constants](../../../../coda/graph/locals.lyr); `h100` bounds `compile`).

| Modules | Coverage |
| --- | --- |
| [joins](modules/joins.coda), [late_parents](modules/late_parents.coda), [crossing](modules/crossing.coda), [entries](modules/entries.coda) | Diamond/halfway joins, unreachable blocks, two-entry loops |
| [cycle_flags](modules/cycle_flags.coda), [function_places](modules/function_places.coda), [literal_slots](modules/literal_slots.coda), [names](modules/names.coda) | [Function flags & ordering](../wire/README.md#the-way-back), void callee between values, hash-colliding names |
| [calls](modules/calls.coda), [across_words](modules/across_words.coda), [moves](modules/moves.coda), [basics](modules/basics.coda), [late](modules/late.coda), [passing](modules/passing.coda), [spread](modules/spread.coda), [costly](modules/costly.coda) | Multi-result/tail calls, switches, [both-input ops](../machine/README.md), edge swaps, recursion, div, 17 inputs/results, AArch64 register spill, endless costly loops |
| [literals](modules/literals.coda), [longer](modules/longer.coda), [products](modules/products.coda), [scaled](modules/scaled.coda), [cleared](modules/cleared.coda), [masked](modules/masked.coda), [summed_flags](modules/summed_flags.coda), [constants](modules/constants.coda) | Wasm literal boundaries, `extend_u` (`checks_halves`), 64-bit `mul_high_u`, 2/4/8-scaled sums, right-shift/mask narrowing, comparison sums (`<u`, `= 0`), shared/NaN/bit-aliased constants |
| [memory](modules/memory.coda), [effects](modules/effects.coda), [room](modules/room.coda), [shared_room](modules/shared_room.coda), [sends](modules/sends.coda), [flat](modules/flat.coda), [few_copies](modules/few_copies.coda), [ranges](modules/ranges.coda) | Memory-end loads/stores, I/O/units, [frame room](../../../../coda/graph/webassembly.md#room) (80/16/15 B -> leaf 16 B), streams/status, 2/8-byte & `copy`/`fill` overlaps |
| [data](modules/data.coda), [scattered](modules/scattered.coda), [unread](modules/unread.coda), [imports](modules/imports.coda), [frameworks](modules/frameworks.coda), [most](modules/most.coda), [top](modules/top.coda), [top_long](modules/top_long.coda), [top_data](modules/top_data.coda), [top_send](modules/top_send.coda), [fullest](modules/fullest.coda) | [Start data](../../../../coda/system/README.md#start-data) gaps/boundaries, unread data, all import origins/types, 1 GiB and 2^32-byte memories (accesses, `copy`/`fill`, 2^31 boundary, 64-bit, streams) |
| [floats](modules/floats.coda), [float_branches](modules/float_branches.coda), [float_guards](modules/float_guards.coda), [numerals](modules/numerals.coda), [twice](modules/twice.coda), [twice_less](modules/twice_less.coda), [short_floats](modules/short_floats.coda), [scalars](modules/scalars.coda), [untouched](modules/untouched.coda), [made](modules/made.coda), [rounded](modules/rounded.coda) | [Float ops](../../../../coda/graph/floats.md), NaN bit preservation, float branches (±0/Inf/NaN), [x64 large literals](../../../../coda/arch/x64/README.md#large-literals), ×2 folds, 32 short floats in loops, C-export floats, float moves/untyped, rounding/subnormals/unit-end conversions |
| [weighed](modules/weighed.coda), [weights_reset](modules/weights_reset.coda), [exit_weight](modules/exit_weight.coda), [carried_weight](modules/carried_weight.coda), [lightest](modules/lightest.coda), [restored](modules/restored.coda), [kept_free](modules/kept_free.coda), [kept_counting](modules/kept_counting.coda) | Register allocation weights, AArch64 spill selection, live values across trapping calls/recursion, x64 [counting register](../../../../coda/arch/x64/README.md#registers) |
| [retested](modules/retested.coda), [retested_floats](modules/retested_floats.coda), [flagged](modules/flagged.coda), [flagged_program](modules/flagged_program.coda), [shifts_between](modules/shifts_between.coda), [count_masks](modules/count_masks.coda), [zero_scans](modules/zero_scans.coda), [count_downs](modules/count_downs.coda), [settled](modules/settled.coda), [switch_bounds](modules/switch_bounds.coda), [trailing_across](modules/trailing_across.coda) | [Repeated back-edge tests](../../../../coda/machine/README.md), zero-flag reuse (`chk`/streaks), literal-settled loops, [Suite 55](../machine/README.md#wrong-lowerers) switch-comparison motion, [trailing zeros](../../../../coda/arch/x64/README.md) whose mask comes from other blocks |
| [bits_carried](modules/bits_carried.coda), [bits_words](modules/bits_words.coda), [packed_lanes](modules/packed_lanes.coda), [repaired_lanes](modules/repaired_lanes.coda), [batched_floats](modules/batched_floats.coda), [vectors_carried](modules/vectors_carried.coda), [vectors_behind](modules/vectors_behind.coda), [vector_pages](modules/vector_pages.coda), [twos](modules/twos.coda), [literal_counts](modules/literal_counts.coda), [features](modules/features.coda), [sha256](modules/sha256.coda) (gives the known digest without the feature), [undone_shuffles](modules/undone_shuffles.coda), [undone_shuffles_less](modules/undone_shuffles_less.coda) | [Float-bit words](../../../../coda/machine/README.md#words-that-are-bits-of-floats) (`later` [call](../linux/README.md#mistakes)), vector spills, [x64 vector literals](../../../../coda/arch/x64/README.md#large-literals), [single-test NaN repair](../../../../coda/graph/vectors.md#one-nan), [interpreter page cap](../../../../coda/graph/vectors.md#in-the-interpreter), [AVX2 pairs](../../../../coda/arch/x64/README.md#avx2) (also of shifts by literal counts), [feature guards](../../../../coda/graph/features.md) |
| [system](modules/system.coda), [process](modules/process.coda), [workers](modules/workers.coda), [worker_pages](modules/worker_pages.coda), [callbacks](modules/callbacks.coda), [system_far](modules/system_far.coda), [system_half](modules/system_half.coda), [contended](modules/contended.coda), [together](modules/together.coda), [called](modules/called.coda) | Linux syscalls (2^31/2^32 bounds, reach `"all"`), [process services](../../../../coda/graph/imports.md#services-of-the-process), [workers](../../../../coda/arch/x64/README.md#workers) ([Linux](../linux/README.md)), multi-process/C/native [atomics](../../../../coda/graph/atomics.md) ([Mac/host](../../../../lyren/build/tests/README.md)) |
| [references](modules/references.coda), [referred](modules/referred.coda), [pointed](modules/pointed.coda), [through](modules/through.coda), [indirect](modules/indirect.coda), [atomics](modules/atomics.coda), [atomic_each](modules/atomic_each.coda), [ordered](modules/ordered.coda), [threads](modules/threads.coda), [thread_orders](modules/thread_orders.coda), [threads_ask](modules/threads_ask.coda), [crews](modules/crews.coda) | [References](../../../../coda/graph/references.md) (edges, tail/indirect calls, unbounded cycles, untyped; `referred` & `ordered` in [passes](#passes)), [atomics/fences](../../../../coda/graph/atomics.md) (RMW/CAS all widths), [threads](../../../../coda/graph/threads.md) (handles, races, joins, streams, a call of the system beside each byte, overflow) |
| [distant](modules/distant.coda), [reached](modules/reached.coda), [rounds](modules/rounds.coda), [inside](modules/inside.coda), [reckoned](modules/reckoned.coda), [covered](modules/covered.coda), [bounded](modules/bounded.coda), [segments](modules/segments.coda), [segment_lanes](modules/segment_lanes.coda) | [x64 distances](../../../../coda/arch/x64/README.md#distances), counter wrap (`leaves`/`wraps`/`fits`), [omitted bounds checks](../../../../coda/machine/README.md#accesses-that-are-inside), fault-covered checks on [x86-64](../../../../coda/arch/x64/README.md#checks-that-an-access-makes) and [aarch64](../../../../coda/arch/aarch64/outside.md), masked/bounded address wrap |
| [made_once](modules/made_once.coda), [loop_literals](modules/loop_literals.coda), [loop_literals_checked](modules/loop_literals_checked.coda), [loop_short_words](modules/loop_short_words.coda), [wide_literals](modules/wide_literals.coda), [loops_beside_calls](modules/loops_beside_calls.coda), [compared](modules/compared.coda), [compared_floats](modules/compared_floats.coda), [compared_vectors](modules/compared_vectors.coda) | Literal hoisting/sharing/pooling around calls and loops, [comparison sinking](../../../../coda/machine/README.md#where-values-live) past literals |
| [stacked](modules/stacked.coda), [stacked_floats](modules/stacked_floats.coda), [brief](modules/brief.coda), [result_bits](modules/result_bits.coda), [placed](modules/placed.coda), [items](modules/items.coda), [nearby](modules/nearby.coda), [pooled](modules/pooled.coda), [awaited](modules/awaited.coda), [highest_bit](modules/highest_bit.coda), [two_sides](modules/two_sides.coda), [low_words](modules/low_words.coda) | [Wasm stack](../../../../coda/graph/webassembly.md) and [short forms](../../../../coda/graph/webassembly.md#shorter-instructions) (`carried`/`backwards` -> 19 not 11; 8-result tail call `12`/`21` not `11`), [texts](../../../../coda/graph/webassembly.md#texts) and [arrays](../../../../coda/graph/webassembly.md#checks-that-the-engine-makes), pooled literals, awaited atomics; the highest bit of a word from the exponent of a float (`odd_factor`, `even_rest` and `odd_sum` can be 0, so they keep the float), and what a comparison says on each of its sides about a distance |
| [lengths](modules/lengths.coda), [distances](modules/distances.coda), [shifted](modules/shifted.coda), [shown](modules/shown.coda), [shown_sums](modules/shown_sums.coda), [shown_peek](modules/shown_peek.coda), [shown_chosen](modules/shown_chosen.coda), [shown_step](modules/shown_step.coda), [texts](modules/texts.coda), [texts_echo](modules/texts_echo.coda), [texts_title](modules/texts_title.coda), [texts_count](modules/texts_count.coda), [http_answer](modules/http_answer.coda) | `copy` up to 136 B and 3,001 B (16-way unaligned), [component trimming](../component/README.md#what-stays) (hand-reduced expected subsets) |
| [frames](modules/frames.coda), [frames_chain](modules/frames_chain.coda), [unlike](modules/unlike.coda), [tilted](modules/tilted.coda), [nested](modules/nested.coda), [wide](modules/wide.coda), [charges](modules/charges.coda), [places](modules/places.coda), [spent](modules/spent.coda), [pages](modules/pages.coda), [streaks](modules/streaks.coda), [deep](modules/deep.coda), [long](modules/long.coda) | [Frame room](../../../../coda/graph/frames.md) (65,535/300/100 B, >8 MiB stack, AArch64 charge sizes), literal addresses, 0/17-page unit budgets, I/O byte streaks, deep calls, long output |

Every module has a `-` valid control row; breaking a rule in
[check.lyr](../../../../coda/graph/check.lyr) or [flow.lyr](../../../../coda/graph/flow.lyr)
must fail at least one row. [paths.lyr](paths.lyr) independently validates
[dominators.lyr](../../../../coda/graph/dominators.lyr) and `flow.lyr` quick search across
300 random graphs (<= 31 blocks, multi-entry loops), single-block reset, postorder
reordering, `two_entries` (3->2 seen before 0->3), `crowded` (61 children of 1, 30,814
switch edges preserving the word past 32 KiB visits; 99 children need the general search),
both searches on 200 random graphs of 32 to 271 blocks, finished-sibling edges, 4,096-block
cycle + shortcut edge (idom 4,094 -> 0), and repeated-edge checks
([same_target_unseen](cases.txt) -> `G1`).

[compile.txt](compile.txt) tests [Wasm](../../../../coda/graph/README.md#compile-a-module),
and [spirv.txt](spirv.txt) / [kernels.txt](kernels.txt) test
[SPIR-V](../../../../coda/spirv/README.md#tests) (both verify first). `functions_most`
fills all 8,192 function slots; [wasi_late_ref](wasi.txt) takes a late reference to
function 0 and writes final `B`.

## Operand places

[operand_places.lyr](operand_places.lyr) tests every low byte at both type parities:
[lists](../../../../coda/graph/code.lyr) at offsets 2/4/6 end at 6/12/16 (3 at offset 4:
1 jump edge ending at 12, 4 switch edges); owned memory/trees (1- or 2-outcome calls);
16-byte shuffle skip. [operands.lyr](../../../../coda/machine/operands.lyr) skips
literals, stops at terminators, reads `call_ref`/`tail_ref` ref at offset 2 even with
empty offset-8 list (owned `free` starts at 8 with no ref); only `call`, `call_ref`,
`spawn`, `join` report their number. The [witness](../../../../coda/machine/README.md#witness)
groups `words.is_plain` (literal/unary/binary word ops incl. `mul_high_u`, 1 result, no
vector pair; fixed length matches general walk; non-literal operands start at 2).

## Runs

See [runs.md](runs.md) for [runs.txt](runs.txt), [arithmetic.txt](arithmetic.txt), and
the other execution tables.

## Passes

[Suite 66](../../requests/README.md) shares [scaled.txt](scaled.txt); for `x / n < k`,
[suite 52](scaled.lyr) checks exact `fold dead` graphs and [scales.lyr](scales/scales.lyr)
checks literals/decisions/quotients at 0, 2, 13, 14, last 3 words, `k * n`, and `k * n - 1`
(at `k * n`, `x < k * n` -> 0, `zero` traps, `overflow` -> 1; [#3987](https://github.com/lyren-lang/lyren/issues/3987)).

[Suite 52](passes.lyr) runs [passes.txt](passes.txt), [bounds.txt](bounds.txt),
[remaining.txt](remaining.txt), [forwarding.txt](forwarding.txt),
[store_passes.txt](store_passes.txt), [frame_accesses.txt](frame_accesses.txt), [result_paths.txt](result_paths.txt)
and [subranges.txt](subranges.txt) on the
[optimizer](../../../../coda/graph/README.md#optimize-a-module) ([runs.lyr](runs.lyr)
reuses action rows; `NAME | MODULE | EDIT | REQUEST | ANSWER`; for `stretched`, `d` =
chain length reading block 0, `p` = scaled sum near value limit; `window` uses
[windows.lyr](windows.lyr) / [windows.md](windows.md)):
`ANSWER` is `= MODULE` (exact text), `! LINE` (line + exit 1), `~ TEXT` (substring),
`LINE; LINE` (report), `> LINE` (report suffix), or `< LINE` (next-request prefix + `{`).

In [frame_rounds](modules/frame_rounds.coda), each visit sees 16 of
48 bytes left. Input 5 visits the header with 5, 3, 1 and 0, for a sum
of 64. [frame_held](modules/frame_held.coda) takes the same 32 bytes
once. [field_actions.txt](field_actions.txt) also tries callers that
leave exactly 32 bytes or only 31. [remaining.txt](remaining.txt)
checks [the rewrite](../../../../coda/graph/frames.md#one-frame-for-a-loop)
and cases with a conditional edge, a different charge, an intervening
`room` or `spend`, or an unbalanced function elsewhere in the module.

In [pending_turns](modules/pending_turns.coda) the first five functions have
an operation [behind the call to themselves](../../../../coda/graph/tails.md#work-behind-a-call-to-itself)
and become the loops of [pending_turns_loop](modules/pending_turns_loop.coda).
Each of the others has one reason to keep the call, and a row of
[passes.txt](passes.txt) takes that reason away from most of them.
[slot_actions.txt](slot_actions.txt) runs both modules with the same
requests. `sum 50` is the deepest that fits in the room and `sum 51` writes
`!` and traps. `bits 10` traps at the first of two charges and `product 10`
after 11 letters. `masks 22` needs 69 units. With 68 it is exhausted, and
`masks 23` traps with 72 units but is exhausted with 71.
In [pending_calls](modules/pending_calls.coda) each turn calls an import.
With the reach `!all` that could come back and see the room.

The ways in [endings](modules/endings.coda) end alike, and `meet` gives
them [one block](../../../../coda/graph/webassembly.md#one-block-for-equal-endings)
in [endings_shared](modules/endings_shared.coda). In `three` a second run
has one for all three ways, see [endings_again](modules/endings_again.coda).
In `crossed` the two loads stay where they are, since the call behind
them has them in the other order. The small ending in the loop of `turned`
stays twice, and that in `large_turns` does not. In `around` the first
block dominates the loop, which returns the value that the block loaded.
[slot_actions.txt](slot_actions.txt) runs all three modules with the same
requests.

In [middle_reads](modules/middle_reads.coda) the last of four words
holds `0x12345678` at base zero and −2 at base 65,520. Starting one
byte later must trap. In [middle_reads_less](modules/middle_reads_less.coda)
the first and last word still enforce both ends of the record. At
base 65,524 the eight bytes in `tail` end at 65,536, just like the last
two. Shortening the last read by one byte breaks that proof.
[bounds.txt](bounds.txt) also varies the scale, effects and memory size.
[slot_actions.txt](slot_actions.txt) runs both versions of the
[field test](../../../../coda/graph/checks.md#unread-fields-between-two-accesses).

In [appends](modules/appends.coda) the buffer describes its pointer,
length and capacity in three words. [appended](modules/appended.coda)
can [fill several words](../../../../coda/graph/checks.md#filling-the-available-part-of-a-buffer)
with byte 1 at once. [remaining.txt](remaining.txt) checks the whole
graph, shared constants and rejected variants. [slot_actions.txt](slot_actions.txt)
reads a chosen word and adds the final length. A full buffer writes the
remaining count at zero. For example, eight appends with length two and
capacity seven leave three outstanding, giving ten. In the growth
variant, the slow arm instead sets capacity to thirteen after recording
the three and rejoins the pointer load. All eight stores must run and
the length must reach ten. A store over the pointer can make the next
address trap. The last legal four-word fill starts at 65,520 and a
start one byte later must still trap.

In [displaced](modules/displaced.coda), check the sign of each offset
in a [difference](../../../../coda/graph/shorter.md#offsets-on-opposite-sides-of-a-difference).
The two wide constants straddle 2^32. Their difference is two.
[The result](modules/displaced_less.coda) keeps the comparison that can
trap, a shared term and the sum that would need a larger immediate.

In [collected](modules/collected.coda), `pairs` turns four products into
two. At 10, 2, 3, 5, 7, 11, 13 the result is
`10 + 2*(3+11) - 5*(7+13) = -62`. [remaining.txt](remaining.txt)
checks both product lifetimes and a partial sum on an edge.
[arithmetic.txt](arithmetic.txt) also crosses the signed limits in
both orders of the [coefficient difference](../../../../coda/graph/shorter.md#common-factors-in-sums).

| Modules | Pass coverage |
| --- | --- |
| [targets](modules/targets.coda), [byte_forward](forward.md), [divmod](modules/divmod.coda), [divrem](modules/divrem.coda), [divrem_less](modules/divrem_less.coda), [triangle](modules/triangle.coda), [triangle_closed](modules/triangle_closed.coda), [byte_sum](modules/byte_sum.coda), [byte_sum_grouped](modules/byte_sum_grouped.coda) | Call/ref/thread/tail targets, stored-word -> byte-load forwarding, divmod sharing/signs/pow2 (both orders, i32/i64), closed-form triangular numbers, grouped byte sums |
| [sought](modules/sought.coda), [sought_words](modules/sought_words.coda), [sought_sixteen](modules/sought_sixteen.coda), [sought_ascii](modules/sought_ascii.coda), [sought_ascii_a64](modules/sought_ascii_a64.coda), [sought_bare](modules/sought_bare.coda), [sought_bare_words](modules/sought_bare_words.coda), [sought_bare_a64](modules/sought_bare_a64.coda), [sought_plain](modules/sought_plain.coda), [sought_plain_words](modules/sought_plain_words.coda), [sought_plain_sixteen](modules/sought_plain_sixteen.coda), [sought_plain_a64](modules/sought_plain_a64.coda), [sought_frame](modules/sought_frame.coda), [sought_frame_a64](modules/sought_frame_a64.coda), [sought_arms](modules/sought_arms.coda), [sought_beside](modules/sought_beside.coda) | `seek` word-at-a-time byte search, `seek_x64` and `seek_a64` 16-byte search (runs of `sought_sixteen` in vector_loops.txt end at each of 16 bytes, around both limits and at the memory end), scans without a check of the address (`sought_bare`, and `sought_plain` with the three tests of a JSON string, up to the memory end and past it), frame restoration on direct returns, arm/side-effect guards, [cross-thread](../../../../coda/graph/threads.md) race guard |
| [fitting](modules/fitting.coda), [fitting_assured](modules/fitting_assured.coda), [fitting_placed](modules/fitting_placed.coda), [fitting_nests](modules/fitting_nests.coda), [fitting_nests_assured](modules/fitting_nests_assured.coda), [counted_past](modules/counted_past.coda), [wide_steps](modules/wide_steps.coda) | [Pre-loop bounds guards](../../../../coda/graph/assured.md) ([crowded.lyr](crowded.lyr)), [nested loops](../../../../coda/graph/assured.md#loops-inside-of-the-loop) (3–4 levels), 64-bit counter wrap (`left`), wide stride guards |
| [ahead](modules/ahead.coda), [ahead_twice](modules/ahead_twice.coda), [thresholds](modules/thresholds.coda), [thresholds_less](modules/thresholds_less.coda), [peeled](modules/peeled.coda), [peeled_less](modules/peeled_less.coda), [crowded_sums](modules/crowded_sums.coda), [crowded_sums_less](modules/crowded_sums_less.coda), [abreast](modules/abreast.coda), [abreast_twice](modules/abreast_twice.coda), [lane_limits](modules/lane_limits.coda), [across](modules/across.coda), [across_twice](modules/across_twice.coda), [lanes_next](modules/lanes_next.coda), [lane_totals](modules/lane_totals.coda), [lane_totals_kept](modules/lane_totals_kept.coda), [lane_totals_less](modules/lane_totals_less.coda), [loop_moves](modules/loop_moves.coda), [loop_moves_less](modules/loop_moves_less.coda) | Loops [split at a number](../../../../coda/graph/checks.md#two-loops-for-two-sides-of-a-number) (`thresholds`), a [first or last round](../../../../coda/graph/checks.md#a-first-or-last-round-apart) apart (`peeled`), [values in front of their readers](../../../../coda/graph/lifetimes.md) (`crowded_sums`), unrolling/vectorization (`ahead`, `abreast`, `across`, min 9/4294967295 limits, overlap/NaN tests in `vectors.txt`, sequential loops, checked vector copies) |
| [rules](modules/rules.coda), [rules_folded](modules/rules_folded.coda), [bit_facts](modules/bit_facts.coda), [bit_facts_less](modules/bit_facts_less.coda), [bit_edges](modules/bit_edges.coda), [offsets](modules/offsets.coda), [offsets_less](modules/offsets_less.coda), [field_words](modules/field_words.coda), [field_words_less](modules/field_words_less.coda), [turned](modules/turned.coda), [turned_less](modules/turned_less.coda), [ones](modules/ones.coda), [ones_less](modules/ones_less.coda), [patterns](modules/patterns.coda), [wide_masks](modules/wide_masks.coda), [wide_masks_less](modules/wide_masks_less.coda), [wide_facts](modules/wide_facts.coda), [wide_facts_less](modules/wide_facts_less.coda), [wide_guards](modules/wide_guards.coda), [wide_guards_less](modules/wide_guards_less.coda), [wide_loops](modules/wide_loops.coda), [wide_loops_less](modules/wide_loops_less.coda), [wide_arguments](modules/wide_arguments.coda), [wide_arguments_less](modules/wide_arguments_less.coda) | `fold` rules, bit prefixes/masks (−4/−2 edges), offset cancellation/aliasing (offset-1 store -> 256), switch canonicalization (`=0`/`=1`/`<>1`/`xor 1`), masked 64-bit shift guards (`ranges`), [64-bit bounds](../../../../coda/graph/bounds.md#words-of-64-bits) of operations, branches, loops and call arguments, [AArch64 logical immediates](../../../../coda/arch/aarch64/README.md) |
| [fused](modules/fused.coda), [fused_less](modules/fused_less.coda), [swaps](modules/swaps.coda), [swaps_less](modules/swaps_less.coda), [chained](modules/chained.coda), [chained_less](modules/chained_less.coda), [no_feq](modules/no_feq.coda), [no_feq_ranges](modules/no_feq_ranges.coda) | Multi-pass interaction (`fold`/`share`/`ranges`/`dead`), sharing across 2-result atomics, writer-elided literals/divisors, 563-byte `no_feq` hash collision |
| [quotients](modules/quotients.coda), [quotients_less](modules/quotients_less.coda), [known](modules/known.coda), [known_used](modules/known_used.coda), [windows](modules/windows.coda), [windows_less](modules/windows_less.coda), [between](modules/between.coda), [between_less](modules/between_less.coda), [checked](modules/checked.coda), [checked_less](modules/checked_less.coda), [actions](modules/actions.coda), [actions_kept](modules/actions_kept.coda) | Strength-reduced quotients, `ranges` decisions/windows (`x < n - 3`), bracketed intervals, dominated checks, side-effect preservation |
| [gathered](modules/gathered.coda), [gathered_less](modules/gathered_less.coda), [ungathered](modules/ungathered.coda), [scattered_number](modules/scattered_number.coda) (a split word with a literal source stays in two stores), [ungathered_pairs](modules/ungathered_pairs.coda), [gathered_words](modules/gathered_words.coda), [gathered_words_less](modules/gathered_words_less.coda), [gathered_halves](modules/gathered_halves.coda), [gathered_halves_less](modules/gathered_halves_less.coda), [worded](modules/worded.coda), [worded_less](modules/worded_less.coda), [halved](modules/halved.coda), [halved_less](modules/halved_less.coda), [store_cells](modules/store_cells.coda), [store_cells_less](modules/store_cells_less.coda), [wide_cells](modules/wide_cells.coda), [wide_cells_less](modules/wide_cells_less.coda), [masked_cells](modules/masked_cells.coda), [masked_cells_less](modules/masked_cells_less.coda), [literal_cells](modules/literal_cells.coda), [literal_cells_less](modules/literal_cells_less.coda) (the lower half of a literal is one store of its `wrap`), [literal_stores](modules/literal_stores.coda), [literal_stores_less](modules/literal_stores_less.coda) (two literal halves join where the upper address value number has one use), [matched_bytes](modules/matched_bytes.coda), [matched_bytes_less](modules/matched_bytes_less.coda), [unmatched_bytes](modules/unmatched_bytes.coda), [matched_wide](modules/matched_wide.coda), [matched_wide_less](modules/matched_wide_less.coda) | [Byte-to-word load combining](../../../../coda/graph/checks.md#bytes-that-make-a-word) (8182/8183/8184/8185 load cap), [byte-by-byte comparisons](../../../../coda/graph/checks.md#bytes-that-a-program-compares-with-a-word) and [byte-by-byte store combining](../../../../coda/graph/checks.md#words-that-a-program-writes-byte-by-byte) (`4294967295` joins, `65535` stays, `spend` barrier) |
| [regrouped](modules/regrouped.coda), [regrouped_shared](modules/regrouped_shared.coda), [regrouped_again](modules/regrouped_again.coda), [use_counts](modules/use_counts.coda), [use_counts_less](modules/use_counts_less.coda), [repeated](modules/repeated.coda), [repeated_shared](modules/repeated_shared.coda), [viewed](modules/viewed.coda), [viewed_less](modules/viewed_less.coda) | [Inner-sum regrouping](../../../../coda/graph/shorter.md#sums-of-an-inner-sum), use-count barriers, dominated CSE, [float block-input conversion](../../../../coda/graph/shorter.md#floats-that-a-block-gets) |
| [carried](modules/carried.coda), [carried_dropped](modules/carried_dropped.coda), [forwarded_inputs](modules/forwarded_inputs.coda), [join_inputs](modules/join_inputs.coda), [queued_inputs](modules/queued_inputs.coda), [paired_prefix](modules/paired_prefix.coda), [later_literal](modules/later_literal.coda), [chain](modules/chain.coda), [chain_straight](modules/chain_straight.coda), [arms](modules/arms.coda), [arms_alike](modules/arms_alike.coda), [arms_apart](modules/arms_apart.coda) (0 and 2^32 - 1 are not a comparison), [leading_products](modules/leading_products.coda), [leading_products_less](modules/leading_products_less.coda) (two products with one factor), [handed_on](modules/handed_on.coda), [handed_on_less](modules/handed_on_less.coda), [apart_result](modules/apart_result.coda), [apart_result_less](modules/apart_result_less.coda) (a stored word goes to the next turn), [lone_bits](modules/lone_bits.coda), [lone_bits_less](modules/lone_bits_less.coda) (one bit decides and is the answer, two bits, a sign and the opposite are not), [either](modules/either.coda), [either_less](modules/either_less.coda) | Loop/block-input simplification, block chaining, equivalent-arm merging, `x < y`/`y < x` merging |
| [joined](modules/joined.coda), [joined_less](modules/joined_less.coda), [waiting](modules/waiting.coda), [waiting_less](modules/waiting_less.coda), [shallow](modules/shallow.coda), [shallow_less](modules/shallow_less.coda), [uneven](modules/uneven.coda), [uneven_less](modules/uneven_less.coda), [shrinking](modules/shrinking.coda), [shrinking_less](modules/shrinking_less.coda), [callable](modules/callable.coda), [asking](modules/asking.coda), [asked](modules/asked.coda) | Charge coalescing (`2147483647` cap), deferred/elided frame room (`waiting_*`, call depths, threads, `line`+`frames`, imports), hoisting room checks |
| [loads](modules/loads.coda), [loads_after](modules/loads_after.coda), [copy_opt](modules/copy_opt.coda), [copy_opt_less](modules/copy_opt_less.coda), [filled_loops](modules/filled_loops.coda), [filled_loops_less](modules/filled_loops_less.coda), [followed](modules/followed.coda), [followed_less](modules/followed_less.coda), [behind](modules/behind.coda), [behind_less](modules/behind_less.coda), [reread](modules/reread.coda), [reread_less](modules/reread_less.coda), [rechecked](modules/rechecked.coda), [rechecked_less](modules/rechecked_less.coda), [unread_loads](modules/unread_loads.coda), [unread_loads_less](modules/unread_loads_less.coda), [visited](modules/visited.coda), [visited_less](modules/visited_less.coda), [read_pair](modules/read_pair.coda), [read_pair_less](modules/read_pair_less.coda), [flat_loads](modules/flat_loads.coda), [flat_loads_less](modules/flat_loads_less.coda), [brought](modules/brought.coda), [brought_less](modules/brought_less.coda) | Store-to-load forwarding, `copies` (`mcpy`/`mfill` elimination, fill forwarding, scalarization, dead copy/fill), predecessor/dominator load tracking, [shifted-field](../../../../coda/graph/checks.md#shifted-fields) & [dominating](../../../../coda/graph/checks.md#dominating-checks) check elimination, [unused-load](../../../../coda/graph/checks.md#a-load-that-nobody-reads) & [five-width](forward.md#five-widths) elision, [join/mul_high knowledge](../../../../coda/graph/checks.md#what-a-load-knows) |
| [hoisted](modules/hoisted.coda), [hoisted_after](modules/hoisted_after.coda), [hoist_actions](modules/hoist_actions.coda), [hoist_actions_after](modules/hoist_actions_after.coda), [scaled_return](modules/scaled_return.coda), [scaled_return_after](modules/scaled_return_after.coda), [scaled_bases](modules/scaled_bases.coda), [scaled_bases_after](modules/scaled_bases_after.coda), [offset_bases](modules/offset_bases.coda), [offset_bases_after](modules/offset_bases_after.coda), [sunk](modules/sunk.coda), [sunk_after](modules/sunk_after.coda), [sunk_not](modules/sunk_not.coda), [sunk_entries](modules/sunk_entries.coda), [dead_loops](modules/dead_loops.coda), [dead_loops_after](modules/dead_loops_after.coda), [rare_calls](modules/rare_calls.coda), [rare_calls_less](modules/rare_calls_less.coda), [rare_reals](modules/rare_reals.coda), [rare_reals_less](modules/rare_reals_less.coda), [asked_twice](modules/asked_twice.coda), [asked_twice_less](modules/asked_twice_less.coda), [fresh_words](modules/fresh_words.coda), [fresh_words_less](modules/fresh_words_less.coda), [second_try](modules/second_try.coda), [second_try_apart](modules/second_try_apart.coda) | LICM (`dead hoist` vs `hoist dead` at cell 18), [loop base scaling/offsetting](../../../../coda/graph/reduction.md#a-base-that-a-loop-scales), [sinking](../../../../coda/graph/reduction.md#a-value-that-few-ways-read), [dead-loop deletion](../../../../coda/graph/prune.lyr), [names of their own beside a rare call](../../../../coda/graph/tails.md#values-beside-a-rare-call) |
| [left_over](modules/left_over.coda) | Results that go straight to the next call, a loop whose sum starts as 0, and a join with two inputs for [the last look at the code](../../../../coda/graph/webassembly.md#a-last-look-at-the-code) |
| [around_calls](modules/around_calls.coda), [around_floats](modules/around_floats.coda), [around_references](modules/around_references.coda), [around_lanes](modules/around_lanes.coda) | Many values of each kind across direct, tail, circular and indirect calls, whose targets [leave different registers alone](../../../../coda/machine/README.md#what-a-call-leaves-alone) |
| [series](modules/series.coda), [series_loop](modules/series_loop.coda), [series_dropped](modules/series_dropped.coda), [unused](modules/unused.coda), [unused_gone](modules/unused_gone.coda), [pure_calls](modules/pure_calls.coda), [pure_calls_dead](modules/pure_calls_dead.coda), [pure_calls_shared](modules/pure_calls_shared.coda), [pure_effects](modules/pure_effects.coda), [pure_effects_dead](modules/pure_effects_dead.coda), [pure_effects_shared](modules/pure_effects_shared.coda), [turned_pure](modules/turned_pure.coda), [turned_pure_less](modules/turned_pure_less.coda), [hash](modules/hash.coda), [hash_joined](modules/hash_joined.coda) | Tail-call loop conversion, dead inputs/`semantics_dead`, pure/total call elimination & CSE (incl. post-`fold` purity), helper inlining |
| [moved](modules/moved.coda), [moved_less](modules/moved_less.coda), [moved_call](modules/moved_call.coda), [moved_call_less](modules/moved_call_less.coda), [stayed](modules/stayed.coda), [stayed_less](modules/stayed_less.coda), [moved_room](modules/moved_room.coda), [moved_chain](modules/moved_chain.coda), [moved_chain_less](modules/moved_chain_less.coda), [parted](modules/parted.coda) | Single-caller tail/call moving (`bring`), [Suite 86](../wire/README.md#the-way-back) budget, 8-function tail cycle, chunked passes |
| [joined_bits](modules/joined_bits.coda), [joined_bits_less](modules/joined_bits_less.coda), [powers](modules/powers.coda), [powers_less](modules/powers_less.coda), [products](modules/products.coda), [products_less](modules/products_less.coda), [factors](modules/factors.coda), [factors_less](modules/factors_less.coda), [reassoc](modules/reassoc.coda), [reassoc_less](modules/reassoc_less.coda), [packed](modules/packed.coda), [packed_less](modules/packed_less.coda), [woven](modules/woven.coda), [paired](modules/paired.coda), [paired_less](modules/paired_less.coda) | Bit-sum -> `or`/`xor`, `1 shl n`, `mul_high_u`, chained factors and associative reassociation (`*`/`&`/`|`/`^`/`±` in i32/i64), 64-bit half reassembly/loops (`woven` 64-block cycle guard), paired block inputs |
| [embedded](modules/embedded.coda), [embedded_calls](modules/embedded_calls.coda), [hosted](modules/hosted.coda), [measured](modules/measured.coda), [measured_calls](modules/measured_calls.coda), [measured_bounds](modules/measured_bounds.coda), [measured_bounds_calls](modules/measured_bounds_calls.coda), [growth](modules/growth.coda), [detours](modules/detours.coda), [detours_taken](modules/detours_taken.coda), [threaded](modules/threaded.coda), [threaded_after](modules/threaded_after.coda), [thread_actions](modules/thread_actions.coda), [latched](modules/latched.coda), [latched_after](modules/latched_after.coda), [spared](modules/spared.coda), [spared_less](modules/spared_less.coda), [spared_vectors](modules/spared_vectors.coda), [doubled](modules/doubled.coda), [bit_leaves](modules/bit_leaves.coda) | `embed`/`absorb` limits (weight 16/11 -> 6/8 calls, 20 blocks, 120 insts, 50% growth), jump threading (<= 8 ops / 32 insts), [`spare`](../../../../coda/graph/embed.md#a-module-that-stays-short), exponential-DAG guard (`doubled`: 262,144 steps), [leaves that count bits](../../../../coda/graph/embed.md) beside two that nearly do (`bit_leaves`) |
| [ignored](modules/ignored.coda), [ignored_less](modules/ignored_less.coda), [unheard](modules/unheard.coda), [unheard_less](modules/unheard_less.coda), [foreign](modules/foreign.coda), [foreign_local](modules/foreign_local.coda), [inexact](modules/inexact.coda), [inexact_less](modules/inexact_less.coda), [coefficients](modules/coefficients.coda), [coefficients_once](modules/coefficients_once.coda), [referred](modules/referred.coda), [referred_less](modules/referred_less.coda), [ordered](modules/ordered.coda), [ordered_less](modules/ordered_less.coda), [started](modules/started.coda), [started_less](modules/started_less.coda), [started_given](modules/started_given.coda), [real_literals](modules/real_literals.coda), [real_literals_less](modules/real_literals_less.coda) | `given`/`unread`, import/ref/atomic/thread barriers (`imports_given*`, `references_direct`, `handed_*`), strict float CSE & hoisting (`coefficients_fit`/`coefficients_full`); float operations on literals, which `fold` computes, but for those that trap |
| [answers](modules/answers.coda), [answers_less](modules/answers_less.coda), [sized](modules/sized.coda), [sized_less](modules/sized_less.coda), [merged](modules/merged.coda), [merged_less](modules/merged_less.coda), [modes](modules/modes.coda), [modes_less](modules/modes_less.coda), [modes_once](modules/modes_once.coda), [modes_once_less](modules/modes_once_less.coda), [modes_apart](modules/modes_apart.coda), [halted](modules/halted.coda), [halted_less](modules/halted_less.coda), [summed](modules/summed.coda), [summed_less](modules/summed_less.coda), [handed](modules/handed.coda), [handed_less](modules/handed_less.coda), [handed_far](modules/handed_far.coda) (12 calls, one input read at the end), [halves_given](modules/halves_given.coda), [halves_given_less](modules/halves_given_less.coda), [halves_late](modules/halves_late.coda), [halves_named](modules/halves_named.coda), [halves_named_less](modules/halves_named_less.coda) | Constant return propagation, [copies for a constant mode](../../../../coda/graph/modes.md) (`modes`, incl. recursion, a reference, a budget that ends, calls that run once and a block whose input has the number of a literal elsewhere), duplicate internal function merging (`merge`, incl. self-recursion, tail-call chains, exports, `&@f`, signatures and `!need`), dead code after non-returning calls, post-`embed` constants, IPA constants & [cross-call word halves](../../../../coda/graph/wholes.md) |

The [comparison chains](../../../../coda/graph/chains.lyr) in `line` also
combine the two ways out of [literal](modules/either.coda) as an unsigned
test of the distance from 7. The result is zero only at 7. Two loaded words
that both have to be 0 join with a bitwise OR, as in
[pair_zero](modules/cmp_chains.coda). The results of two comparisons do not:
as words they take more steps than the branch that would go, and a later pass
could not see what holds behind the first one. So `same_order`, `other_sign`
and `other_value` of [either](modules/either.coda), `nonzero` in
[signed_bounds](modules/signed_bounds.coda) and the guard in `bypassed` of
[later_tests](modules/later_tests.coda) keep both branches.

In [floats.txt](floats.txt), `scale_four` adds `2 × √9 / 2` four times (`/-0` -> `-Inf`,
`0/0` -> canonical NaN); in `checked`, `-1` traps after 2 units, `2^32` spends 5 units,
and 0 turns skip conversions. Three differential checks guard against wrong numbers
(first and third run the longest pass order): (1) completed runs across `runs.txt`,
`arithmetic.txt`, `machine_forms.txt`, `brief.txt`, `actions.txt`, `remaining_actions.txt`,
`access_actions.txt`, `loop_actions.txt`, `slot_actions.txt`, `field_actions.txt`,
`sends.txt`, `flat.txt`, `rewrites.txt`, `data.txt`, `floats.txt`, `references.txt`,
`atomics.txt`, `threads.txt`, `vectors.txt`, `matrix_loops.txt`, `features.txt`, and 532 `numbers.json`
results keep output and units; (2) [sweep.lyr](sweep.lyr) ([sweep.txt](sweep.txt), with
negative last line) checks all 8-bit `x` ± 8 values on literal vs input ops for both
types; (3) every generated module runs before and after.

[Cache hints](modules/cache_hints.coda) have no memory effect. The
[loop actions](loop_actions.txt) pass a dynamic address that can become
a literal after inlining. A hint at the last byte needs no following
bytes, and a hint outside the mapping cannot trap. A real load at the
same address must still trap.

[Gather with an early exit](modules/gather_exit.coda) reads at most one
index when its last argument is one. A seventeenth four-byte index at
base 65472 would start at 65536. [The guarded copy](modules/gather_checked.coda)
must return 7 when the early exit skips that index and trap when the loop
actually reads it. At 65468 the last word fits. [Passes](passes.txt) checks
the exact rewrite and [loop actions](loop_actions.txt) run both versions.

At base 32 the first index is 1 and the index 16 places ahead is 3.
The first turn must add 23 to the initial 7, even if the hint fetches
the entry holding 45. All 17 turns add 23, 34, fourteen copies of 12
and 45. The result is 277 on either side of the 8 MiB threshold.

[Complete rows](modules/complete_rows.coda) checks that `ahead` produces
[one loop](modules/flat_rows.coda) when only the combined index matters.
The second reduction adds the column and must restart it on each row.
[Loop actions](loop_actions.txt) cover a partial final row, a starting row
whose scaled index wraps, the last complete row below the word limit and
a load crossing the end of memory.

[Runtime strides](modules/stride_version.coda) check the [entry switch](modules/stride_version_less.coda)
for a reduction and an in-place map. [The loaded bound](modules/stride_bound.coda)
checks both trap boundaries. The length is read even for an empty range, but
the first data word is read only when the range has an element. The ordinary
loop still wraps a negative step as an unsigned word.

[Stride effects](modules/stride_effects.coda) in [loop_actions.txt](loop_actions.txt)
keep a fill visible to the next iteration and charge the header once per test,
including the final one. A unit step must still skip the load on an empty range.
The first address beyond a complete word traps only when the loop runs.

The [stepped store](modules/stepped_store.coda) starts at `2*x + 3` and
advances by `x + 2` below 19. With `x = 0`, bases 5 and -3 both put 42
in bytes 8 and 10 of memory, so a little-endian word at 8 reads 2752554.
At 65518 the last write just fits. At 65519 it traps. With `x = 8`
there are no writes even at 65536. [Loop actions](loop_actions.txt)
run both forms. [Forwarding](forwarding.txt) checks the [exact result](modules/stepped_after.coda),
the bounds of the [signed distance](../../../../coda/graph/reduction.md#a-store-indexed-from-the-limit)
and extra uses of either index.

In [two loops](modules/stepped_rows.coda), `paint` writes the even bytes
from a literal base of -1 and writes again from a supplied base.
Base 0 interleaves the two fills. Base 1 overwrites even bytes starting
at 2. In `scan` a later byte search takes the shared rows. The store
keeps its unsigned test and can still trap before the search starts.

Each lane of suite 52 keeps the result of the full pass order beside each
fixed `of.NAME.cw` in its own directory. The run and step tables can reuse
that result. The step checks also keep the two Wasm files, one for each
version of the module. Every request still runs and checks its own answer.
Generated modules and edits can change at the same path and are rebuilt.

The last group in [remaining.txt](remaining.txt) pairs exact rewrites
with edits that invalidate their proofs. [rewrites.txt](rewrites.txt)
runs [conditional increments](modules/tally.coda), [filtered loops](modules/filtered.coda),
[tagged words](modules/tagged_parts.coda), [multiple latches](modules/several_steps.coda),
[split addresses](modules/split_index.coda), [leaf loops](modules/nested_calls.coda),
[shifted call grants](modules/shifted_calls.coda), [load scheduling](modules/branch_load.coda)
and [early returns](modules/early_return.coda). The last example checks a store
after the join, a nested guard with both branch orders and a division that
must still trap even when the caller would otherwise return immediately.
[Program mutations](../machine/wrong_programs.txt) break renumbering and
branch polarity independently. The exported `checked` function traps if
either result changes. Use the whole-program model for these cases
because the C export path excludes memory.

The `b64` and `b65` cases from [crowded](crowded.lyr) put each
[repeated switch](../../../../coda/graph/tails.md#a-comparison-for-two-switches)
on a separate path. All 64 switches get their own comparison. With 65 the
pass must leave the whole group alone, without a refusal from the verifier.
The `p` cases leave four, three or no values free. The two copies need four
values when read back, since each comparison gets its own literal. Only
`p16373` fits.

The `u` and `v` cases from [crowded](crowded.lyr) test the
[leaf loop pressure bound](../../../../coda/graph/embed.md#leaf-loops)
in [forwarding.txt](forwarding.txt). Each input byte stays live until the exit.
The loop counter crosses a block boundary and the local peak adds one
more place. Export `extra` to keep its body even after inlining it.
With 150 bytes, only `down` fits the cost without a bonus
and the caller leaves exactly 48 places. One more byte rules it out.
A vector elsewhere in the module lowers that boundary to 50 bytes.

The `c` cases in [crowded](crowded.lyr) keep two words live across a call on
one arm. The parameters, call result and final sum take four value numbers.
With 16,378, 16,379 or 16,380 earlier sums, [aside](../../../../coda/graph/tails.md)
can give the arm two, one or no new inputs. None should make the writer
exceed the function limit.

In the `d` cases two arms call the same function and meet at the same
block. Both want to rename a float that the block reads. Three free
numbers suffice for both arms because the exit takes the float once.
Two suffice for one arm. With just one number the old name would still
live across the call, so neither arm gets a new input.

[guarded_calls](modules/guarded_calls.coda) checks the
[return path](../../../../coda/graph/embed.md#guarded-return-paths)
of a loop that calls out before retrying. Compare the
[copy](modules/guarded_calls_less.coda) both directly and after another
`nest`. Keep the call outside the loop. The execution cases exercise
both results, an unsigned index, a wrapping address and a counter that
aliases the written field. The second load can trap after a successful
store. Edits add effects before the guard and change its edges, the
comparison, the retry or an argument known to force the fallback.

[Shared update](modules/shared_update.coda) takes a short path to the
same return as a refill. The [copy](modules/shared_update_less.coda)
must skip a two-result call and two block arguments when numbering
the final load. Check the refill counter, aliased source, zero length,
early failure and faults on both arms. [Reserve](modules/reserve_result.coda)
returns only a tag. Its [rewrite](modules/reserve_result_less.coda)
passes the success test and keeps just one fallback after a second
`nest`. See the [rules](../../../../coda/graph/embed.md#shared-returns),
[edits](result_paths.txt) and [execution cases](rewrites.txt).

[joined_calls](modules/joined_calls.coda) bypasses a call on one
edge and passes both results into the join on the other. Compare
[the copy](modules/joined_calls_less.coda) after one and two passes
and after assembling it again. [Edits](forwarding.txt) change the
case value, arm order, edge arguments and destination. Execution
checks cover a skipped trap, retries, charges and aliased memory.

[loop_sites](modules/loop_sites.coda) has two backward edges and
weight 13. One or two ordinary calls give a weight of 7 per site.
Three give 9, exactly the call weight. Check the [copy after removing
the definition](modules/loop_sites_less.coda), a cold call that keeps
it, exports, references, tail calls, a single backward edge and two
copies that exceed the budget. The [runs](rewrites.txt) cover both
edges and a second load that can trap after a successful first one.

[single_roll](modules/single_roll.coda) folds words in an inner loop
called from a second loop. At one call, check the exact
[splice](modules/single_roll_less.coda) and removal of the definition.
In [result_paths.txt](result_paths.txt), another regular call, an
export, a tail call or a reference keeps the original price. The
[runs](rewrites.txt) test zero trips in either loop, two full runs,
wrapping arithmetic and a trap on the second read at the page limit.

[lookup_paths](modules/lookup_paths.coda) walks a short chain, skipping
nodes on a tag or key mismatch. At 12 blocks and weight 28 it fits
the [shared cost](../../../../coda/graph/embed.md#leaf-loops) exactly.
The [edits](forwarding.txt) add one block at equal weight, add one
instruction, export the search or change the number of calls. Exercise
all three result formats, a wrapped offset and a skipped invalid load.

[probe_results](modules/probe_results.coda) returns a tag, slot and
payload. Two keys, 1 and 257, have the same low hash byte. A mismatch
on either the hash or the full key skips the payload read. At weight
34, the sole call costs 17 against a price of 18. The
[edits](forwarding.txt) cover both extensions, weight 35, a public
callee, a single retry and three call sites. The [runs](rewrites.txt)
check a collision, a missing key, and faults on the selected arm.

[result_paths.txt](result_paths.txt) checks the probe before and after
`nest`. Compare [a switch on a tag](modules/result_paths.coda) with
[the redirected miss](modules/result_paths_less.coda). The edits vary
the tag, the selected edge, uses of both parameters, loop headers and
effects in the join. The runs cover both arms and a faulting initial store.

[Two known tags](modules/tagged_choice.coda) arrive from a switch and
a private block. Compare [the two jumps](modules/tagged_choice_less.coda).
Use [rewrites.txt](rewrites.txt) to check the old and new values across
a store, a skipped bad address and the last valid and first invalid
four-byte reads. The [edits](result_paths.txt) also keep the switch
when a later edge needs the payload or a third edge can reach the join.

### Ordered word folds

The [ordered word fold](../../../../coda/graph/vectors.md#ordered-word-folds)
changes the [inlined loop](modules/single_roll_less.coda) to
[groups of four or eight](modules/ordered_fold.coda).
[A larger function](modules/ordered_words.coda) fills 28 distinct words and
[groups four or sixteen](modules/ordered_words_less.coda). Check exact Wire
and a second pass in [result_paths.txt](result_paths.txt). Exclude a changing
bound or base, extra load, charge, check, write, wrong stride and other targets.
In [rewrites.txt](rewrites.txt) compare both forms to the word recurrence,
including the last valid word, a fault in each part and a scalar tail.
Starting at `-17` with a bound of `-1` consumes sixteen words. Base 68 puts
the first address at zero by wrapping. Base 67 faults on that first read.

### Cascades

[cascades](modules/cascades.coda) tests one word several times. Compare
[the switches](modules/cascades_less.coda) that `cases` makes of the first six functions.
`equal` has unsorted and extreme signed numbers with other arguments on each edge.
`mixed` has `=` and `≠`, both operand orders and a last switch on the word itself. In
`again` the first test of 4 and of 6 has to win. `loop` gives the arms of a turn
another word each time, and `dense` becomes a table. The others have to stay: a
load, check, division, store or charge between the tests, another word, a comparison
that an edge hands on, `<u`, a second way in, a block input, i64 words and only
two tests. The edits in [passes.txt](passes.txt) turn some of these into the other
kind. The [runs](rewrites.txt) check each edge and the traps behind a miss.

### Paired loop inputs

In [rank](modules/paired_inputs.coda), each comparison keeps either
the lower or the upper half of an interval. The next lower bound is
the midpoint plus one on the nonempty arm. Run `hoist hoist line` in
[subranges.txt](subranges.txt) to see the update move out once and
stay out. Either ordering of the arms must remove the forwarding
block. Check both argument lists. A division, a remainder by zero,
a check, an explicit charge or two additions must keep the switch
and the update in their original blocks.

### Scaled results

[tagged_scale](modules/tagged_scale.coda) has a guarded load and two
different payloads. Check [the combined result](modules/tagged_scale_less.coda)
with [result_paths.txt](result_paths.txt). Vary the comparison, bypass,
payloads, arm effects and later readers. The [runs](rewrites.txt) check
a hit, both misses, wraparound and a bad address on each path. See the
[proof](../../../../coda/graph/README.md#a-scaled-result).

### One more round

[late_chain](modules/late_chain.coda) hands a number through three functions and
[longer_chain](modules/longer_chain.coda) through four. After `all` the first one has
[nothing left](modules/late_chain_after.coda), and the last function of the second one keeps
its input, see [the round](../../../../coda/graph/late_round.md).

### Loop entries

[loop_entries](modules/loop_entries.coda) has one loop behind a block and behind a switch,
see [the reasons](../../../../coda/graph/reduction.md#a-loop-that-a-switch-can-skip). Compare
[the new blocks](modules/loop_entries_after.coda), which a second run leaves alone. The
`loop_entry_` runs of [slot_actions.txt](slot_actions.txt) have no turn, several ways out, a
charge and output in each turn, and an address that only traps if the loop runs.

### Steady reads

[steady_reads](modules/steady_reads.coda) checks the
[entry edge](../../../../coda/graph/reduction.md#a-read-on-the-entry-edge).
Compare [the split edges](modules/steady_reads_less.coda) after one and
two passes. The run cases skip a bad address, take the same edge and
trap, wrap an offset to zero and exercise two latches. Edits in
[bounds.txt](bounds.txt) vary the incoming edges, the source
of the address, the length of the prefix and which paths change memory.

[repeated_guards](modules/repeated_guards.coda) exercises
[a guard repeated after a join](../../../../coda/graph/thread.md#a-guard-repeated-after-a-join).
Compare [both copies](modules/repeated_guards_less.coda) after one and
two `retest` passes. The fallback can skip an invalid lookup. A hit
still checks the last field before returning the middle one. The second
function swaps the incoming arms and stores only on the case path.
[Edits](bounds.txt) vary incoming edges, case labels, escaping values,
traps, effects and the number of switch cases.

[searching](modules/searching.coda) and its [rewrite](modules/searched.coda)
exercise [full unrolling](../../../../coda/graph/assured.md#a-short-search).
Compare calls, charges, memory and early exits when a turn skips a call,
returns a match or traps. [Edits](bounds.txt) vary the trip count, the
two increments, escaping values and header effects. The second function
wraps on the final increment unless the bound is lowered by one.

[arguments](modules/arguments.coda) and its [rewrite](modules/arguments_less.coda)
test [bounds from callers](../../../../coda/graph/bounds.md#bounds-from-callers).
The recursion spends three units per call and stores every visited value.
The two calls of `probe` constrain its first argument to 8 through 15.
Its second argument still needs a check. The [edits](bounds.txt) include
wraparound, a wider step, an export, a reference and a [thread start](modules/argument_worker.coda).
On `r60` the three requests start at functions 0, 21 and 41. The first
walk still covers every caller each time.

### Divisibility

[Multiples](modules/multiples.coda) checks both a branch on the nonzero
remainder by 3 and a returned bit for the largest unsigned divisor.
[The rewrite](modules/multiples_less.coda) maps multiples to an initial
unsigned interval. [subranges.txt](subranges.txt) checks the two shapes,
the sense of each comparison, a direct switch with one or more cases,
other readers including edge arguments,
signed operations and divisors that are zero, one, even or unknown.
[rewrites.txt](rewrites.txt) exercises both sides at 0, the high bit and
the last words. The [rule](../../../../coda/graph/reduction.md#divisibility)
only changes single-use unsigned remainders.

### Ordered indices

[Two updates](modules/ordered_indices.coda) either advance both indices
or advance only the second. [Both jumps](modules/ordered_indices_less.coda)
can skip the next comparison. The side exit must still pass the latest
indices and the comparison bit. [rewrites.txt](rewrites.txt) checks ties,
reverse order, both updates and unsigned limits. [subranges.txt](subranges.txt)
varies one latch at a time, the seed, the guarding edge, the signedness,
a second entry and charges. See the [proof](../../../../coda/graph/assured.md#ordered-indices).

### Adjacent reads

[Three fields](modules/guarded_fields.coda) contribute decimal digits
to the result, with the last index added on a hit. The [new join](modules/guarded_fields_less.coda)
takes the three values together. [flat.txt](flat.txt) runs both forms
on every prefix, including a pointer into the length slot, address
wrap and traps in each row. [subranges.txt](subranges.txt) checks
the largest safe row bound, both forms of the first address, shared
literals, external uses, extra predecessors, writes and charges.
See the [proof](../../../../coda/graph/assured.md#adjacent-reads).

### Shrinking intervals

[subranges](modules/subranges.coda) searches the ordered sequence
from zero up to a length without allocating an array. The answer is
the unsigned minimum of the length and the key. Compare [the two
decisions](modules/subranges_less.coda) with the original using
[rewrites.txt](rewrites.txt), including lengths near 2³². The
[edits](subranges.txt) vary the four updates, the seed, the guards
for small lengths and the comparison bound. In particular, a change
in one residue class invalidates an [interval proof](../../../../coda/graph/assured.md#a-shrinking-interval)
even if both probes still fit on the first turn.

### Bounds, masks, switches, lanes, shelf, and work budgets

- **Interval & bit-fact exhaustive tests**: [bounds.lyr](bounds.lyr) checks
  [bounds.lyr](../../../../coda/graph/bounds.lyr) across [ten endpoints](samples.lyr),
  [wide_bounds.lyr](wide_bounds.lyr) does so for [64-bit words](../../../../coda/graph/bounds.md#words-of-64-bits)
  with twelve endpoints, one operation in each run,
  [distances.lyr](distances.lyr) checks [strided gaps](loops.md#strided-gaps), and
  [bit facts](../../../../coda/graph/bounds.md#bits-of-a-word) checks 4,096 3-bit-repeated
  pairs (add/sub/mul/and/or/xor/squares/joins/shifts/pow2-div), 81 4-bit masks (±2^i,
  sums/diffs, ×3/7/11/15/33, 8^4 affine products), 11,016 masked 4-bit intervals
  (`capacity`/`ceiling`), [stretched](stretched.lyr) (`b4095`/`b4096`/`y4095`/`z4095`, and
  `x2047`/`x2048` for the rows of 64-bit words),
  and 0–15 + top-of-word loop bounds.
- **Mask/switch/lane modules**: [mask_conflicts](modules/mask_conflicts.coda),
  [masked_switches](modules/masked_switches.coda) (`9`->`10` restores check),
  [covered_switches](modules/covered_switches.coda) (`full` width 2^32 must not wrap),
  [clipped_switches](modules/clipped_switches.coda) (`x & 1025`),
  [exhaustive_switches](modules/exhaustive_switches.coda) (F15 default-trap elision),
  [single_keys](modules/single_keys.coda) (`alone` vs `either`),
  [masked_bounds](modules/masked_bounds.coda) (mask 1027 / 1-elem array),
  [path_math](modules/path_math.coda) (`unit` vs `divide`), [loops.md](loops.md),
  [lane_pairs](modules/lane_pairs.coda) (16 B vector, 4 B scalar, `fork`),
  [lane_residues](modules/lane_residues.coda) / [lane_residues_less](modules/lane_residues_less.coda)
  (mod 16/32 gaps, [equal starts](loops.md#equal-starts), `eleven` 55 pairs -> 0 at ×16 or
  8 tests at ×4, [shared tests](loops.md#shared-tests)), plus [apart](apart.lyr) `x23`
  (23 × 15,000 addresses) and [aligned_indices](modules/aligned_indices.coda),
  [aligned_shifts](modules/aligned_shifts.coda), [scaled_indices](modules/scaled_indices.coda),
  [record_parts](modules/record_parts.coda).
- **Shelf, pricing & `apart` caps**: [kept.lyr](kept.lyr) tests the 66-byte
  [shelf](../../../../coda/graph/files.md) on [calls](modules/calls.coda) (`even`
  restored, 66-byte `odd` off-shelf, missing-value refusal, 48-function eviction).
  [priced.lyr](priced.lyr) checks [work.lyr](../../../../coda/graph/work.lyr) counts on
  [pointed](modules/pointed.coda), [references](modules/references.coda), `r2` (2×128
  calls × 128 results), and `apart` `p` cases (`p46` = 26,622 words fits, `p47`/`p48`
  spill; work = `82,912 + 3N`). Other `apart` caps: `k30`/`k31` (96-block `embed` cap),
  `m` (single-call weight + light calls), `absorb` 126/127 (384 blocks), `a` (26,628
  charges < 80,000 units), `L` (large-module loop-only inlining of high-fanout leaves and
  fast-path memory stores with a cold fallback call in CFG and tail-recursive loops, while
  rejecting dispatchers and non-memory base cases), `w` (4,096 vs 4,097 stores hitting 8,192-value Wire v2 cap in
  [wire.md](../../../../coda/graph/wire.md#the-way-back)).
- **21 planted mistakes & chunked requests**: sweep (`x - 0 -> 0`), wrong new-value count,
  mismatched input-drop, 2 in `thread` (wrong arm, value escaping edge), 3 in `frames`
  (forgotten `enter`, caller room, >60 B skip), 1 in `once` (escaping block-0 value), 2 in
  `ranges` ([remaining-length](runs.md#remaining-length) `short 0 15` -> 18/'A',
  [shortened-length](runs.md#shortened-length) `short 0 16` -> 1), 2 in `loads` (loop
  entry, across call), `checks` (2-for-1), `ahead` (forgotten addend), `abreast` (close
  store), `across` (missing last-lane test), `hoist` (cross-factor base sharing), 3 in
  `wholes` (dup low half, tail-call mismatch, full caller keeping old code). Two reduced-work
  checks test [signature word pricing](../../../../coda/graph/README.md#size-of-a-request)
  and [multi-request passes](../../../../coda/graph/groups.md#a-pass-in-several-requests)
  via [parts.txt](parts.txt) (`NAME | MODULE | PASS | REQUESTS | ANSWER`; `waiting_inline`
  > 663 cells, `parted_move` 562 vs 557 cells, `large_function` too large).

### Imports behind the passes

[roam.lyr](roam.lyr) generates random load/store modules interleaved with an
[import](../../../../coda/graph/imports.md#what-a-module-promises); `passes.lyr` inlines
a model before and after optimization and compares interpreter output (20 modules per
reach; 1,000 each showed 0 diffs, while ignoring calls in `loads` fails 51/60):
`args` mutates its range; `memory` also mutates elsewhere; `all` also calls an export.

### Steps

[steps.txt](steps.txt) and [remaining_steps.txt](remaining_steps.txt) track
machine-independent interpreter step counts (`NAME | MODULE | REQUEST | STEPS BEFORE |
STEPS AFTER`; update when compiler/passes change). In [moves](modules/moves.coda),
`swap_stays`/`down_stays` hold, `turn_stays` saves 124 steps, `moved_once` drops 15 -> 11;
for [series](modules/series.coda), the [closed form](forward.md#runtime-starts) takes 29
steps at 50/5/0 iterations (saving 877 and 67, costing 23 on empty).

## Modules without words of 64 bits

[Suite 80](halves.lyr) tests [halves.md](../../../../coda/graph/halves.md) via
[halves.txt](halves.txt) (`NAME | MODULE | EDIT | ANSWER`: `= MODULE`, `! LINE`, `valid`):
[split](modules/split.coda) -> [split_halves](modules/split_halves.coda) covers every
`i64` position; completed pure/action/sends/flat/data runs and 532 `numbers.json` results
keep output and units; 40 modules per [generated kind](generated.md) run before/after
passes (tame/wild also in engine; crowded exceeds engine); [halves.wrong.txt](halves.wrong.txt)
(`NAME | OLD => NEW | MODULE | REQUEST`) plants carry/sign bugs; [taken](modules/taken.coda)
tests reserved-name collisions.

## Generated modules

[Try more seeds](generated.md) for each kind of module drawn by [grow.lyr](grow.lyr).
