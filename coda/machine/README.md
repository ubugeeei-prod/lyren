# Machine code

Coda lowers [graphs](../graph/README.md) to processor instructions one function at a time. This directory holds the target-independent layer: value placement, placement witness verification, parallel-move ordering, branch patching, stack bounding, and bounds-check elimination.

The [arch layer](../arch/README.md) emits processor instructions and the [system layer](../system/README.md) handles OS interfaces, targeting macOS on [aarch64](../arch/aarch64/README.md) (including [Mac boot workspace filters](../../lyren/build/native_darwin.md#filters-through-coda)) and Linux on [x86-64](../arch/x64/README.md) and other architectures.

## Where values live

Each value occupies one *spot* for its entire lifetime: a register or an 8-byte frame slot. Where a loop calls in one arm only, the passes [split its values](../graph/tails.md#values-beside-a-rare-call) before that. The target defines available and caller-saved registers. Wide registers for [floats](../graph/floats.md) and [vectors](../graph/vectors.md) are all caller-saved, unless the caller [knows more](#what-a-call-leaves-alone) about its callee; a vector slot is 16 bytes (allocated from the top down), and slot width is fixed per function. [x86-64](../arch/x64/README.md#floats-and-vectors) and [aarch64](../arch/aarch64/README.md#floats-and-vectors) provide wide registers; other targets import [wideless.lyr](wideless.lyr) (floats as words, vectors refused). [seats.lyr](seats.lyr) defines spot encodings and [passing.lyr](passing.lyr) defines call conventions (words and wide values each take the leading registers of their bank).

[operands.lyr](operands.lyr) reads operand offsets from [graph tables](../graph/measures.lyr). Consecutive operand cells come last so iteration resumes after them; literals have an empty range, and `at_end` reads block terminators. `call_ref` and `tail_ref` also read a callee reference before the argument list (op, ref, signature, length take 4 cells, so even empty lists start 8 bytes after the op; the allocator probes this offset, whereas `witness.lyr` checks `called` directly to avoid colliding with 8-byte instructions like [`free`](../graph/owned_code.lyr)).

### Words that are bits of floats

On [aarch64](../arch/aarch64/README.md#words-that-are-the-bits-of-a-float) and [x86-64](../arch/x64/README.md#words-that-are-the-bits-of-a-float), [carried.lyr](carried.lyr) promotes word values originating only from `bits`, `load32`, `load64`, or edges and flowing only to `from_bits`, `store32`, `store64`, or edges into float registers, and [wishes.lyr](wishes.lyr) hints matching spots across `bits`/`from_bits`. Any other use (including 32-bit edge values whose upper bits may be arbitrary) keeps the value in a word register. Both lowerers skip the search when [`marks.begin`](../graph/marks.lyr) reports zero floats/vectors, and use live-in lists to detect call-crossing values. Values produced by instructions that cross calls stay in callee-saved word registers; carried block inputs (e.g., loop-carried sums) and their incoming edges may still live in float registers.

Two value kinds need no spot on any target: literals representable directly in instructions or moves, and comparisons consumed solely by the immediately following switch or `check` (held in flags). On x86-64 without AVX2 a vector literal needs none where a vector operation reads it, since it stands [behind the function](../arch/x64/README.md#large-literals). Because [Wire v2](../graph/wire.md) places literals next to uses, [tests.lyr](tests.lyr) sinks eligible comparisons past intervening literals (and single-value, non-trapping, non-reading word ops) when the target can branch on them (all targets for words, aarch64 for floats, x86-64 for `flt`/`fle`), while [upward.lyr](upward.lyr) hoists loop literals above them. A scan is needed only when a switch tests value `v` in `first <= v` and `v + 2 <= stop` (block value-number bounds from [flow.lyr](../graph/flow.lyr), shared with [weights.lyr](weights.lyr)).

## How a spot is chosen

Allocation assigns one fixed spot per value without splitting ([row G9](../optimizations/machine.md)):

1. **Liveness ([needs.lyr](needs.lyr), [lasts.lyr](lasts.lyr)):** Compute per-block live-in lists (sharing storage across identical lists; values below the last block's first value qualify, and block 0 still contributes outgoing edges) and clear `lasts` once per function to mark each value's last use or live-out status (unused defs remain 0).
2. **Hints and call crossings ([wishes.lyr](wishes.lyr)):** Record preferred spots (ABI registers, matching block-input/edge spots, and two-address first-operand reuse). A value that goes back to the first block of a loop wishes the spot of the input there, which has one already. A wish for a value without a spot goes on to the wish of that value, over up to three of them. So an arm writes its result where the loop keeps it ([loop_joins](../../tests/compiler/coda/graph/modules/loop_joins.coda)). Pass 1 records the first `call`, `call_ref`, `spawn`, or `join` per block (reusing 32 KiB of incoming-edge scratch space before `weights` uses it). Pass 2 ([survivors.lyr](survivors.lyr)) starts there and marks values defined before a call and read after it as call-crossing, each with the registers that [all those calls leave alone](#what-a-call-leaves-alone).
3. **Assignment order ([spots.lyr](spots.lyr)):** Visit blocks in definition-before-use order, avoiding live spots at each definition.
4. **Register selection:** Prefer a free wished register (if call-safe), else the last free caller-saved register ([free.lyr](free.lyr)). For call-crossing values take the last free one that the calls leave alone, or else the first free callee-saved register. On [two-address targets](../arch/x64/bank.lyr), prefer a dying first operand's register (or dying second operand's if commutative; otherwise avoid the second operand's register).
5. **Spilling ([weights.lyr](weights.lyr)):** On the first spill search, compute weighted use/def counts (block 0's loop count stores the function address beforehand): each enclosing loop multiplies weight by 3 up to 81 (blocks between header and back-edge that cannot reach a back-edge count as outside), and loop-header inputs start at 9x weight. In a loop, what a block defines counts a sixth if the block calls and some turn goes around it, as it is probably rare ([rare_names](../../tests/compiler/coda/graph/modules/rare_names.coda)). Dividing weight by estimated instruction lifetime, a new value displaces the live value with lowest weight/length (if lower than its own) into a never-used slot; otherwise the new value spills. On x86-64 the lifetime counts at most 64 instructions behind, and 128 ahead for a value that a later block needs. What ends in the same block counts in full, so in a long block the values that wait longest move first ([long_block](../../tests/compiler/coda/graph/modules/long_block.coda)). Counting density instead of raw uses cut hot-block spills on x86-64 `nbody` from 17 accesses and helps vector-heavy solvers.

On [x86-64 AVX2](../arch/x64/README.md#avx2), [pairs.lyr](pairs.lyr) joins two vector ops into one 256-bit register or two adjacent slots before block allocation. Without pairs, each spot has one holder and dying operands release in one pass (handling 0/1/N results and releasing `call_ref` references even with 0 results). With pairs, the lower half inherits the combined lifetime and max requirement mark (`0` = none, `1` = any, `2` = call-saved).

## Witness

[witness.lyr](witness.lyr) independently replays each function, tracking which value occupies every spot and clearing caller-saved registers across calls, but for those that the same [set](#what-a-call-leaves-alone) names. For literals and unary/binary word ops, the first cell gives length and each defines one value ([Suite 3](../../tests/compiler/coda/graph/README.md#operand-places) checks these shapes). For multi-result definitions (block inputs, vector pairs), the witness records all values before checking the first `n - 1` against clobbering, verifying paired upper/lower halves and frame bounds. Using step-1 live-in lists lets one linear pass verify loops without hiding errors (missing live-ins fail at uses). Failures report `W<rule>@<function>.<block>.<instruction>` (tested by the [machine suite](../../tests/compiler/coda/machine/)):

| Code | Meaning (always a lowerer bug, never a module error) |
| --- | --- |
| `W1` | Operand missing from its spot, or an unspotted operand without a literal or a live base |
| `W2` | Simultaneously defined values share a spot |
| `W3` | Invalid register, undeclared frame register, or out-of-frame slot |
| `W4` | Edge fails to deliver a value expected by target block's live-in list |
| `W5` | [Parallel move ordering](#moves) delivers the wrong value |

For a word that [remat.lyr](remat.lyr) can rebuild from a register and
a literal, the witness checks the base register at each use. It checks
the same condition for an [x86-64 index](../arch/x64/scales.lyr) kept
across a call. Only the memory operand can use that index in place of
the product.

## What a call leaves alone

A call may change every caller-saved register. Two sources know more about the callee of a
direct call (row [G14](../optimizations/machine.md)), and a value across the call then stays in a
register that is left alone, such as a sum of floats around a helper that only computes words:

- On [x86-64](../arch/x64/README.md#registers-that-a-function-leaves-alone) (`bank.spares`) the
  code of the callee says which registers for words and which wide ones it changes.
- On the other processors [clobbers.lyr](clobbers.lyr) looks at the graph. A function is free of
  wide registers if it and all that it calls have no float, no vector, no routine and no unknown
  callee. A call of such a function leaves all wide registers alone, and none for words.
  After [reading](../graph/work.lyr), the last 8,192 bytes of the call slots
  hold one byte per function. The
  [simulator](../../tests/compiler/coda/machine/simulate.lyr) checks that
  even the longest [signature lists](calls_out.lyr) fit before those bytes
  and that the table fits in the reader's region.

What follows is about the first one:

- **From the code itself.** Nothing is guessed in front of the callee. Its set comes from the
  instructions that its final code names, so it exists only once the callee has its code.
- **Callees first.** [callees.lyr](callees.lyr) orders the functions so that each one follows
  those it calls by name. The code has this order, too. The chain of the next functions and then
  the sets stand in the rows of the names, which one [run](#several-runs) hands to the next. So
  the bytes do not depend on the number of runs.
- **Everything else changes all of them:** an import, a call through a reference, `spawn`,
  `join`, a routine of the program, and a callee without code yet. That last case is a circle of
  functions: the one that gets its code first knows nothing about the others. A function that
  calls itself treats that call in the same way for its own values. But the call adds nothing to
  its set, since each of its activations runs the same code.
- **Passing counts.** A set never has the registers of the inputs and results of the callee,
  since the caller writes those. A tail call adds the set of its target.
- **Two ranges.** [spared.lyr](spared.lyr) keeps one range of spots for words and one for wide
  registers, both in two bytes, also for the other processors. Two calls together leave the
  common part alone. Values take their registers from the upper end and inputs from the lower
  one, so the free ones are in the middle.

[survivors.lyr](survivors.lyr) keeps the narrowest range for each value across calls. One whose
calls leave all registers of its kind alone counts as a value without a call. Another one can
displace a lighter value within its range, see [spots.lyr](spots.lyr). The witness clears what
the same set does not name, at each call on its own. See
[around_calls](../../tests/compiler/coda/graph/modules/around_calls.coda) and, for vectors,
[around_lanes](../../tests/compiler/coda/graph/modules/around_lanes.coda).

## Print the spots

[spots_main.lyr](../targets/spots_main.lyr) prints per-function spot maps (see [build instructions](../README.md#try-it)):

```sh
lyr build //coda/targets:spots --profile release
P=.work/release/coda+targets
.work/release/coda+graph/coda_asm < coda/examples/sum.coda | "$P/spots"
# sum 0:x0 2:x0 3:x14 4:x14 6:x0
```

Shown for aarch64 (`s0` = slot; unspotted literals `1` and `5` are omitted; `%1` of [`sum.coda`](../examples/sum.coda) is value `2`). Earlier lines may precede a refusal:

| Output | Exit | Meaning |
| --- | --- | --- |
| Spot lines | `0` | Witness accepted all functions |
| `P...`, `G...` / `W...` | `1` | [Module refusal](../graph/README.md#refusals) / witness refusal |
| `unsupported size` | `1` | Module [costs](#several-runs) > 33,000,000 or exceeds table limits |
| `unsupported live-in lists` | `1` | Function needs >= 12,288 distinct nonempty lists (entry 0 is empty -> 12,287 max); prints needed count and limit |
| `unsupported number of slots` | `1` | > 200 simultaneous slots (vectors count as 2); non-wide targets allow 222 slots |

The standalone `spots` command checks allocation on the supplied graph.
Native AArch64 [preparation](../arch/aarch64/lower.lyr) can also move
loop literals and comparisons or share constants before allocation.
Check the final object when measuring stack traffic. A spot count alone
cannot tell how often a load executes.

## Block profiles

Use the **same final module** for training and allocation, after any
optimization. The evaluator counts each function entry and each taken
edge into a block. This example trains the second arm of a high-pressure
branch. Run it with the release graph and target tools from the repository root.

```bash
G=.work/release/coda+graph
T=.work/release/coda+targets
D=$(mktemp -d .work/profile.XXXXXXXX)
"$G/coda_asm" < tests/compiler/coda/graph/modules/pressure_arms.coda > "$D/arms.cw"
{ echo 'P 1000 main'; cat "$D/arms.cw"; printf Z; } | "$G/evaluate" > "$D/run"
tail -n 1 "$D/run" > "$D/counts"
"$T/spots" < "$D/arms.cw"
cat "$D/arms.cw" "$D/counts" | "$T/spots"
cat "$D/arms.cw" "$D/counts" | "$T/aarch64_macos" > "$D/arms.o"
```

[heat.lyr](../graph/heat.lyr) prints `P1 STAMP N C0 ...` after the
result, before any `spent` line. Take that line only. Check the result
first, since a run that stops early counts only its prefix. Here the four
counts are `1 1 0 1`. The order is function order, then block number.
One profile may follow the wire module in a single lowering request.
The reader checks the code-cell checksum and block count, accepts
0 to 3,000,000 visits per block and refuses trailing input. The checksum
catches stale code, but does not identify input data or prove correctness.
Training requires a flat, single-threaded module without imports, at most
8,192 blocks, code ending before the interpreter block table and the
usual evaluator limits. Continuation requests cannot carry a profile.

For [native training](../../lyren/build/commands.md#native-block-profiles)
append a lone `T` to a single `aarch64_macos` wire request. Use the
same flat, single-threaded layout, without owned values or roots, and
at most 8,192 blocks. Imports contribute to the checksum and have no
counters. The stamp is taken before target-specific substitutions.
A training executable reserves 64 KiB for 64-bit visit counters next
to the stream buffers. It keeps all entries visible to the counter,
including repeated loop headers and calls otherwise expanded in place.
After a normal return and stream flush it writes `N1 STAMP N C0 ...`
to descriptor 3. A failed write fails training. Keep only a complete
line from a successful run.

Supply that line in place of `T` for the guided build. The native
format caps each printed count at 477,218,588, the largest value
that can safely be multiplied by nine in a word. The reader rejects
larger counts, extra or missing fields and stale modules. Neither
ordinary nor guided executables reserve the counter space.

On a spill search the weight of a visited function's block becomes
`clamp(floor(9 × visits / entries), 1, 81)`. The loop-input bonus,
lifetime divisor, register constraints and witness checks stay in force.
Without counts or with zero entries the static estimate still applies.
The profile is never evidence for a memory or control-flow rewrite.
[Suite 55](../../tests/compiler/coda/machine/profiles.txt) checks the
counts, the chosen slots and rejection of stale or malformed counts.

## Branches

Blocks emit in [flow.lyr](../graph/flow.lyr) order to maximize fall-through; functions without a short latch or a chain of loop corrections put [rare arms](#rare-arms) last, and x86-64 always does. [jumps.lyr](jumps.lyr) chains unresolved forward branches until the target address is known. For targets with short conditional/forward branches, [nearby.lyr](nearby.lyr) lowers each function twice: pass 1 uses long branches to record conservative block positions, and pass 2 narrows branches whose targets fit (shrinking cannot invalidate reach). Targets without short branches emit once.

### Rare arms

[rare.lyr](rare.lyr) picks the arms of two-way switches that stand behind all other blocks
of their function. The writers of all targets follow its list, `rare.after`. Such an arm
has at most 32 blocks and leaves only to the other way of its switch. It is rare if it

- traps and never returns,
- stores behind an unlikely comparison, or contains a call or unlikely multi-block path
  when clearing the way to its join,
- is the cold or heavy arm of a diamond whose other arm is a single simple block jumping
  to a common merge block (first arm with a trap, call, or unlikely heavy path; or second
  arm with a trap, call, multiple blocks, unlikely store, or cold return, eliminating the
  fast arm's unconditional jump to the merge block; see
  [cold_diamonds.coda](../../tests/compiler/coda/graph/modules/cold_diamonds.coda)), or
- returns or ends in a tail call, and either leaves a loop that the other way stays in or
  stands behind an unlikely equality with a literal.

A returning arm moves only where that saves the common way a jump: the other way has to
come next in the order, and the edge to the arm needs no moves. With moves the common way
would jump around those instead. An equality of two values, or a comparison such as
`0 < n`, says nothing about a return outside of a loop, so those arms stay in line.

All of this is a guess. A build with the [counts of a training run](training.md) follows
those wherever it has one.

In `search` of [cold_returns.coda](../../tests/compiler/coda/graph/modules/cold_returns.coda)
the return for a match stood between the test and the next step of the loop. Each turn
jumped over it. Now a turn has only the jump that closes the loop.

## Moves

Parallel edge/call/return moves are serialized by [order.lyr](order.lyr): non-conflicting destinations execute first, and cycles break via a dedicated lowerer scratch register (word or wide). `order.lyr` simulates moves on symbolic names before emitting and fails with `W5` on any mismatch.

## Several runs

To avoid exhausting [native unit budgets](../graph/README.md#refusals) silently, lowerers prepay work via [prices.lyr](prices.lyr) (in thousands of units) for module intake and per-function lowering, [stopping before any function that would exceed remaining budget](turns.lyr). Each run re-verifies the module; pass 1 ([revisit.lyr](revisit.lyr)) caches block boundaries during pricing, and [restore.lyr](../graph/restore.lyr) computes dominators before value numbering (sharing a block field). Later runs replay name rows from the previous *rest* and re-check functions.

An unfinished run emits a *rest* starting with `[` to append behind the same module on the next run; final output bytes are identical regardless of split count:

```text
[TURN,STACK,PLACE,CODE,TABLE,MODULE]BYTES
```

| Field | Meaning |
| --- | --- |
| `TURN` / `STACK` | Per-run function budget cap (`0` = all remaining) / [stack size](#the-size-of-the-stack) (`0` = default). First run may pass `[TURN]` (`[1]` = one function/run) or `[TURN,STACK]`. |
| `PLACE` / `CODE` / `TABLE` | Cells in front of the next function in the [order](#what-a-call-leaves-alone) (all cells = finalization only) / code bytes / x86-64 [debt table](../arch/x64/README.md#units) bytes |
| `MODULE` / `BYTES` | Digest of module and [start data](../graph/data.md) / emitted code and state ([rest.lyr](rest.lyr)) |

### A wide turn

Default runs budget 72,000,000 (out of 75,000 million units for 15 MiB memory). Passing `TURN` above 72,000,000 scales the allowance up to 16x (`[1152000000]`), letting every repository tool lower in one run instead of three. Boot lifts lowerers with [4,096 pages](../lift/README.md) (1,280 billion units) and [`optimize`](../graph/groups.md#a-wide-request) with 8,192 pages (2x):

| Caller | Requests wide turn | Lowerer budget |
| --- | --- | --- |
| `./x boot` (workspace filters, not initial Coda programs) / `lyr build` | Yes | 1,280 billion |
| `lyr build` after [boot without Coda](../arch/x64/README.md#the-tools-of-a-boot) | Yes (retries without request on `Out of fuel`) | 75 billion |
| [named.lyr](../../.x/profile/named.lyr) and tests building own lowerers | No | 75 billion |

Mismatched or malformed rests return `unsupported rest` (treat rests as trusted like the output binary). Single-run tools (e.g., `spots`) or single functions exceeding a run's budget return `unsupported size`.

### Prices

Operation prices were calibrated in December 2026 across all 7 targets using 47 single-feature stress modules, 12 graph shapes up to 4,000 blocks, 300 generated modules, and all repository tools, set ~3% above the worst-case maximum (subsequent speedups added extra headroom). On repository tools, prices are ~1.3x reading+lowering and ~1.8x x86-64 spot selection:

- **Memory/stream ops:** `send` with 3 spilled operands peaked at 99% of price (15–450 live values); `copy` matched within 1%; `fill` and wide loads/stores cost less.
- **Imports, floats, threads:** Boundary-type stress tests on x86-64/aarch64 peaked at 92% of [import work prices](../graph/imports.md#what-each-tool-does). [Float ops](../graph/floats.md) (800 ops, <= 200 live values) reached 111% of word prices and got a separate price; trapping float-to-word conversions (up to 3x instructions) got their own price (<= 98%, closest: riscv64 `f64 -> i32`). `spawn`/`join` pay call price.
- **x86-64 distances:** Adding [distance checks](../arch/x64/README.md#distances) raised word op price from 172 to 205 (<= 97% on stress tests; 200-spill divisions/shifts hit 1.36x and 1.02x, but fill code space at 38,000 and 57,000 million units before `Out of fuel`).
- **Wire v2 unpacking:** Priced by bytes plus `unpacking` graph items (<= 100% on [`limits.lyr`/`literals.lyr`](../../tests/compiler/coda/wire/README.md), <= 84% on tools; many 100-type signatures add <= 380 million units covered by run margin). Byte-only pricing caused `next_generate` to hit `Out of fuel` on loongarch64, ppc64le, and riscv64, so [`coda_tools.lyr`](../../lyren/build/tests/coda_tools.lyr) tests every tool on every Linux lowerer.
- **x86-64 groups.** [debts.lyr](../arch/x64/debts.lyr) uses the block rows
  found while pricing each function. It pays before joining tail calls and
  looking for references. The later walk still computes the order for
  choosing debts and checking frame charges. The price per block for these
  choices fell from 428 to 320. On 36 modules from
  [limits](../../tests/compiler/coda/graph/limits.lyr) and
  [apart](../../tests/compiler/coda/graph/apart.lyr), the work between
  `frame.must_fit` and the end of `lower.begin` took at most 52% of the new
  price, measured by the direct Darwin linker's fuel counter. For
  [`tests_many`](../../tests/compiler/coda/linux/programs.txt) with 61,500
  tests, intake and choices together fell from 72,348,115 to 65,702,551.
  The first run must fit both before it can hand on a rest.

## The bound of the stack

When a module declares frame [`room`](../graph/README.md#actions), [bound.lyr](bound.lyr) computes the worst-case native stack bytes admitted by `enter`/`leave` charges (charges remain unchanged at runtime). A function's *stretch* is its frame plus the deepest uncharged call path (tail calls add nothing). For acyclic call graphs, the deepest path is the bound; otherwise the bound is `stretch(main) + room * max(stretch / charge)`.

Indirect [`ref`](../graph/references.md) targets are approximated per signature as frameless functions tail-calling every `ref`-taken function with that signature reachable from `main`, which can induce conservative cycles. [calls_out.lyr](calls_out.lyr) refuses unbounded modules:

| Refusal | Reason |
| --- | --- |
| `unsupported recursion without a charge` | Non-tail call cycle holds 0 room (e.g., `enter 0`) |
| `unsupported recursion with an uneven charge` | Cycle has a function that leaks, over-releases, or has mismatched block charges |
| `unsupported import that can call back` | Reachable `!all` import could re-enter exports without accounting |
| `unsupported size of the stack` | Computed bound exceeds system stack limit |

Bounding runs last with prices of its own (`bounding`): of 51 kinds of modules with much of one thing none spends more than 91% of them, and `next_generate` spends 37%. A cycle with thousands of imports would exceed the price of `choosing` by 6%. A [`spawn`](../graph/threads.md) thread starts with full room and an empty stack like `main`; all threads share the maximum bound. `!args`/`!memory` [imports](../system/README.md#imports) cannot call back; [C imports](../system/README.md#functions-of-c) run on a separate stack and must declare [`stack` usage](../graph/imports.md#the-stack-of-a-function-of-c) (checked at startup and required under `room` on Linux/macOS). [Linux](../system/README.md#linux) and [macOS](../system/README.md#macos) request bounds when `room` is present; modules without `room` check stack limits dynamically.

## The size of the stack

Without a static bound, non-leaf functions compare against the stack limit before writing frames, unless a bound shows that the frame fits (on aarch64 for macOS a `room` bound does for a frame of at most the page, see [frame.lyr](../arch/aarch64/frame.lyr); on x86-64, an unmapped guard page [faults](../arch/x64/faults.lyr) instead), exiting with `inconclusive room` (never trapping or corrupting, satisfying [checked stack capacity](../.x/spec/memory.md#10-stack-capacity)):

| Target / module | Stack size | Enforced by |
| --- | --- | --- |
| Linux / macOS with `room` | Computed bound | Lowerer |
| Linux / macOS without `room` | 8 MiB | Runtime check / guard |
| [Board](../system/README.md#a-board) (even with `room`) | 64 KiB (board default) | Runtime check |

Append `[0,STACK]` to override stack size in bytes (does not affect semantics):

```sh
{ .work/release/coda+graph/coda_asm < coda/examples/reverse.coda; printf '[0,67108864]'; } | "$P/x64_linux" > reverse
```

Sizes round up to 64 KiB (Linux), 16 KiB (macOS), or 8 bytes (board). Dynamically checked stacks reserve exit margin (32 KiB on OS, 1,280 bytes on board); requests below `2 * reserve`, above OS/board limits, or below a `room` bound fail with `unsupported size of the stack` or `unsupported memory for this board`.

## Registers only

Load/store architectures share [lower.lyr](lower.lyr), [compute.lyr](compute.lyr), and [actions.lyr](actions.lyr), delegating instruction encoding to the [processor module](../arch/README.md#with-the-shared-lowerer), plus optional shared [links.lyr](links.lyr), [frame.lyr](frame.lyr), [streams.lyr](streams.lyr) (querying `decide` for branches), and Linux [steps.lyr](../system/linux/steps.lyr). x86-64 uses its own lowerer for memory operands and two-address ops.

[Switch scheduling](tests.lyr) can sink a comparison past an ordinary
scalar load whose address does not use the result. Leave the load in
effect order, carry its bounds information and renumber all uses.

### Bounded doubling

[doubling.lyr](doubling.lyr) recognizes a unary i32 leaf that finds the
least k with `n <= 2^(s+k)`, or returns `last + 1` if none of the
exponents from s through `s + last` suffice. For example, a pool with
sizes 8, 16, 32 and 64 assigns 16 to class 1 and 17 to class 2.

The entry supplies zero and a power of two. The header uses an unsigned
comparison, the second test checks k against a constant and the back
edge adds one to k and doubles the threshold. The six blocks must contain
exactly these operations and the two returns, with no charges or effects.
The matcher follows block targets and accepts either polarity of each
Boolean switch. It rejects `last > 31 - s` before adding one to the limit.
Otherwise each threshold fits in a word, including the last one.

For n above zero, `2^(s+k) < n` exactly when `(n - 1) >> s` still has
a set bit at or above position k. Its bit length therefore counts the
doublings. For zero use length zero. The result is the smaller of that
length and `last + 1`. [AArch64](../arch/aarch64/README.md#bounded-doubling)
consumes the exponent and cap. Other targets keep the original graph.

### Branch placement

A filter may skip several blocks on zero. If both paths take no
arguments and the zero arm jumps back to a strict dominator after at most
12 bytes of instructions, [lower](lower.lyr) can place that arm right
after the test. Require the test to be its immediate dominator and at
least two blocks to lie between them. The other arm still starts at
the old successor. This is a layout heuristic, independent of the
relative frequency of the two paths. A jump straight back to the filter
itself stays in place. In [dispatch](../../tests/compiler/coda/graph/modules/settled.coda),
this lets a known header input settle a second test already emitted on
the other arm.

Keep the original flow order for allocation, charge planning and the
witness. While writing the reordered interval, skip the old position of
the latch. The physical successor determines every fallthrough, including
the one before the skipped position. The interval cannot overlap another
such move. See [filtered](../../tests/compiler/coda/graph/modules/filtered.coda).

Two to four consecutive tests can each skip a correction of two to
four blocks and reach a common loop latch. Predict that a signed i32
value usually stays in bounds when the correction starts by storing
the tested limit to the same field. Recognize a load or a value stored
in the first 24 instructions of the test block. This prediction never
permits eliminating a memory operation. Keep one-block corrections in
the old order since even a constant step can trigger them on every turn.

Each test immediately dominates its join and both edges take no
arguments. The last correction block jumps to that join. The last join
jumps to a strict dominator of the first test. Emit the tests together,
then the latch, then the corrections in reverse group order. Preserve
the order inside each correction. The tests and corrections partition
one contiguous interval, so both branch sizing passes visit every block
exactly once. [Clipping](../../tests/compiler/coda/graph/modules/clipping.coda)
exercises both corrections, wrapping addition and overlapping fields.
See the [measurements](../../.x/bench/passes.md#consecutive-bounds-tests).

When neither successor follows, [heads](heads.lyr) prefers a conditional
branch to the edge that needs no moves. This saves the extra jump
around the other edge's moves. [Branch cases](../../tests/compiler/coda/graph/modules/branch_load.coda)
exercise both outcomes, a dependent address and a trapping load.

When a back-edge targets a header containing only a 2-way `switch` (at most one fused comparison, <= 8 unspotted literals, no fuel charges) with one move-free back-to-body edge, [heads.lyr](heads.lyr) duplicates the test after incoming edge moves so each iteration ends with a conditional branch back into the body (skipped if exit moves exceed 8, counting x86-64 NaN repairs; literal inputs fold directly to the taken edge).
If this edge takes no arguments and reaches another such header, the same
literal can also decide an equality between that input and a known i32.
The lowerer looks through at most one extra test and emits the moves on
the selected exit. [Examples](../../tests/compiler/coda/graph/modules/settled.coda)
include a different input, a dynamic comparison and an edge that passes a value.

When the result of a comparison has another reader, a two-way switch
on that value can test for zero and invert the branch for case 1.
AArch64 can use a single `cbnz`. Keep the original test if both edges
go to the same block so a conditional move can use the flags.
[Edge moves](../../tests/compiler/coda/graph/modules/edge_moves.coda)
checks both results, a value of 2, case 0 and a three-way switch.

For a literal zero and a default that go to the same block, AArch64
[compares against zero](../arch/aarch64/operations.lyr) so `csel` can use
the flags. A plain `cbz` leaves no flags for a select. This applies to
[masked tags](../graph/README.md#selecting-a-word-by-a-masked-tag) too.
The `zero_value_choice` [test](../../tests/compiler/coda/machine/wrong.txt)
swaps the inputs of the select to check that it ran.

### Two conditional moves

When both edges have the same target and both of its arguments
differ, [lower](lower.lyr) can reuse the flags for two AArch64
conditional selects. Require both destinations and all four sources
in integer registers. Leave spills, inline literals and other cases
to the ordinary edge moves. The comparison has already consumed its
inputs. The selects preserve its flags.

Treat the writes as a parallel assignment. Write the first destination
if the second choice reads neither source from that register. Otherwise
try the reverse order. If neither order works, select the first result
into the spare, select the second, then copy from the spare. See the
[register cases](../../tests/compiler/coda/machine/README.md#paired-inputs)
and [measurements](../../.x/bench/paired.md).

## Without flags

Flagless targets (riscv64, loongarch64) share [flagless/](flagless/):
- `i32` values are sign-extended in 64-bit registers/slots (`extend_s` is a move; one comparison handles both widths).
- Comparisons fused into a switch/`check` become conditional branches; standalone comparisons take 1–2 instructions.
- Unsigned/signed division guards against divisor `0` (trapping).
- Unsigned address comparisons reject `>= 2 GiB` directly for memories `<= 2 GiB` (larger memories zero-extend first; offsets are never added before bounds checks).
- Fuel decrements before comparing against 0; frame room compares first. Out-of-range conditional branches invert around an unconditional jump.
- Calls and frames follow [aarch64](../arch/aarch64/README.md#calls-and-frames). Each target supplies `encoder`, `access`, `distances`, `linux`, and syscall register lists in `bank`.

## Accesses that are inside

[within.lyr](within.lyr) runs pre-allocation to eliminate redundant memory bounds checks when a dominating `check`, switch, or non-trapping access proves `addr + offset` stays in bounds without wraparound (checking <= 8 facts/value). [uppers.lyr](uppers.lyr) collects loop incoming edges and comparison bounds for both `within.lyr` and [x86-64 distances](../arch/x64/README.md#distances) (only `within.lyr` adds facts from non-trapping accesses).

Fixed-base tables also bound indices from `load8` (<= 255), `load16` (<= 65535), masks, unsigned rem/div, and logical right shifts, propagating through non-wrapping adds, muls, and left shifts ([`flat.txt`](../../tests/compiler/coda/graph/flat.txt) tests wrapping-stride traps). In [CRC-32](../../lyren/std/checksum/crc32.lyr), all 8 table-lookup bounds checks per 4 bytes disappear (`% 16` and `/ 2^28`); to verify [#3829](https://github.com/lyren-lang/lyren/issues/3829) on Apple silicon, run `./x boot` and `"$(cat .work/boot-path)" build .x/bench/std/sums.lyr --out .work/sums`, then compare `otool -tv .work/sums` and `/usr/bin/time -l .work/sums` (M2 Max, 10 warm pairs: median 3,153M vs 2,641M instructions).

Otherwise `upper` bounds components via: (1) literals, comparison/op bounds, and non-wrapping sums/products; (2) loop-header inputs from entry edges and loop-exit guards; (3) `x + base` (or matching multiples + non-wrapping literal) where `base < end - m` and `x <= m`. [spans.lyr](spans.lyr) also [reuses loop last-address bounds](../graph/checks.md#reusing-a-loop-bound) when the loop exit reaches neither access nor back-edge (benefiting [assured loop copies](../graph/assured.md)). Proof search is budgeted to 64 visits, depth 8, reserving 2 visits per switch arm (including default); exhaustion keeps the check.

Lifted programs already compare addresses against their own memory, so currently only aarch64 queries `within.lyr` (for budgeted modules; unbudgeted aarch64 and all x86-64 [omit checks via guard pages](../arch/aarch64/outside.md)). Unread loads still trap if out of bounds (`access.unread`: aarch64 loads into the zero register; others pre-check).

## Ranges of the memory

`load16`/`load64`/`store16`/`store64` use [widths.lyr](widths.lyr) (splitting ends up to `2^32` into two halves) and target `access`. `copy` and `fill` call a shared trailing helper routine using `ranges` registers (spilling count via `keep_count` when only 2 registers exist; clobbering only lowerer scratch registers). The helper checks all bounds before writing, copies/fills by words then bytes, and copies backward on overlapping target-inside-source ranges. riscv64, loongarch64, and ppc64le share [ranges.lyr](ranges.lyr); aarch64, s390x, and Cortex-M3 have dedicated files, and [x86-64](../arch/x64/README.md#wide-accesses-and-ranges) uses native instructions.

## Files

Each file is a target-independent [package module](../../lyren/build/packages.md#modules); some import `bank`, `branches`, or `forms` from [arch](../arch/README.md#what-the-shared-code-needs) and [system](../system/README.md#what-a-system-provides).

| File(s) | Contents |
| --- | --- |
| [registers/registers.lyr](registers/registers.lyr), [seats.lyr](seats.lyr), [passing.lyr](passing.lyr), [wideless.lyr](wideless.lyr) | Lyren register/slot sums, spot encodings, call ABI placement, non-wide stub |
| [operands.lyr](operands.lyr), [tables.lyr](tables.lyr), [constants.lyr](constants.lyr), [needs.lyr](needs.lyr), [lasts.lyr](lasts.lyr) | Operand iteration, allocator state, def/literal map, live-in lists, last uses |
| [carried.lyr](carried.lyr), [wishes.lyr](wishes.lyr), [counts.lyr](counts.lyr), [weights.lyr](weights.lyr), [pairs.lyr](pairs.lyr), [spots.lyr](spots.lyr), [free.lyr](free.lyr), [witness.lyr](witness.lyr) | [Float-bit words](#words-that-are-bits-of-floats), hints, spill weights, vector pairs, spot allocation, free spots, witness verifier |
| [survivors.lyr](survivors.lyr), [spared.lyr](spared.lyr), [callees.lyr](callees.lyr), [clobbers.lyr](clobbers.lyr) | Values across calls, [what calls leave alone](#what-a-call-leaves-alone), callees before callers |
| [sizes.lyr](sizes.lyr), [calls_out.lyr](calls_out.lyr), [bound.lyr](bound.lyr), [frame.lyr](frame.lyr), [framing.lyr](framing.lyr) | Frame sizes, call/ref charge graph, static [stack bound](#the-bound-of-the-stack), stack frame emission, blocks of an aarch64 or x86-64 function that need the frame, if it calls itself or is acyclic, and the registers that x86-64 saves before |
| [jumps.lyr](jumps.lyr), [nearby.lyr](nearby.lyr), [links.lyr](links.lyr), [kinds.lyr](kinds.lyr), [order.lyr](order.lyr), [moves.lyr](moves.lyr) | Forward-branch patching, short-branch sizing, conditional-branch veneers, [parallel moves](#moves) |
| [bring.lyr](bring.lyr), [compute.lyr](compute.lyr), [room.lyr](room.lyr), [actions.lyr](actions.lyr), [floats.lyr](floats.lyr), [limits.lyr](limits.lyr) | Shared operand loading, word/float/room ops, memory/stream/check/fuel actions, float-to-word bounds |
| [widths.lyr](widths.lyr), [uppers.lyr](uppers.lyr), [spans.lyr](spans.lyr), [within.lyr](within.lyr), [wide_guard.lyr](wide_guard.lyr), [wide_terms.lyr](wide_terms.lyr), [tests.lyr](tests.lyr), [upward.lyr](upward.lyr), [ranges.lyr](ranges.lyr) | Access widths, value bounds, loop-span reuse, [bounds check elimination](#accesses-that-are-inside), comparison sinking, literal hoisting, shared `copy`/`fill` |
| [lower.lyr](lower.lyr), [heads.lyr](heads.lyr), [late.lyr](late.lyr), [turns.lyr](turns.lyr), [prices.lyr](prices.lyr), [allowance.lyr](allowance.lyr), [rest.lyr](rest.lyr) | Function lowering, loop-header test duplication, [multi-run](#several-runs) budgeting, prices, rest serialization |
| [workerless.lyr](workerless.lyr), [foreign.lyr](foreign.lyr), [bridgeless.lyr](bridgeless.lyr), [floatless.lyr](floatless.lyr), [referenceless.lyr](referenceless.lyr), [atomicless.lyr](atomicless.lyr), [deviceless.lyr](deviceless.lyr), [threadless.lyr](threadless.lyr), [linkless.lyr](linkless.lyr) | Foreign ABI marshaling and target capability stubs (workers, imports, floats, refs, atomics, threads, linker) |
| [streams.lyr](streams.lyr), [main.lyr](main.lyr), [run.lyr](run.lyr), [budget.lyr](budget.lyr), [texts.lyr](texts.lyr), [whole.lyr](whole.lyr) | I/O buffers, entry startup, driver loop, unit budget runtime, data sections, full program assembly |
