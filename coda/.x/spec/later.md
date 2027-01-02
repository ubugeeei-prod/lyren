# Later features, caches and artifacts

[Contents](README.md) · [Overview](overview.md) · [Instructions](instructions.md) · [Decisions](decisions.md) · [Verification](verification.md)

Status: proposed. Records decisions for 23 deferred features plus sessions, caches and artifacts, replacing chapters 24, 25, 30–33 and feature sections elsewhere (full legacy designs in the [old text][old]).

## 1. Rules for a return

[ADR-075](decisions.md#adr-075) orders features. Returning a feature requires:

1. A measurement or unexpressible program (legacy existence is not a reason).
2. New format forms refused by older readers — no feature list in modules ([ADR-069](decisions.md#adr-069)).
3. Verifier rules, interpreter semantics, per-pass obligations, and one refused module per reason.
4. Deterministic result or trap per input; recoverable failures are values or edges, never traps.
5. Targets lacking support refuse the module rather than altering semantics.
6. Duty handles (e.g., joinable threads) are linear (used once per path, never stored in flat memory).
7. Passes preserve action order; cleanup runs once on every exit.

Legacy trap/refusal codes no longer apply; contradictions in the old text are noted under *Settle first*.

## 2. Written by the lowering

Front ends lower these 16 Lyren features onto current forms ([overview](overview.md#4-how-lyren-reaches-words-calls-and-branches)); dedicated forms only optimize or simplify checking.

### 2.1 Numbers

| Feature | Adds | Decided | Settle first |
| --- | --- | --- | --- |
| `wideint` | `int<N>`, `uint<N>` (`N` = 1..65,535) | Sign is part of type (`int<32>` != `i32`); arithmetic mod 2^N, shifts mod N, only `/0` traps. Size `ceil(N/8)` bytes, aligned to largest power-of-2 divisor up to target max; unused high bits must be 0 | Measured loss of word sequences (a carry op may suffice) |
| `f128` | `binary128` (`f64` ops) | 16 bytes, aligned to `min(16, target max)`; round-to-nearest-even, canonical NaN ([ADR-076](decisions.md#adr-076)); no implicit narrowing; foreign calls only if target ABI has it | Hardware target or slow soft-float (old text kept NaN payloads, overruled by ADR-076) |
| `fin` | `fin<N>` (`0..N-1`), `range<T,L,H>` | `N` in `0..2^64` (`fin 0` uninhabited, 0 bytes; `fin n` uses smallest whole byte count covering `n` codes, per `24-layout.md`); exact widening, checked entry/ops | Likely a verifiable range-fact table beside `blocks` instead of a type (old text had 3 conflicting traps) |

### 2.2 Memory and data

| Feature | Adds | Decided | Settle first |
| --- | --- | --- | --- |
| `cert` | Linear disjointness proof | Zero runtime cost (`split` needs none since part 1 is an interval, [ADR-016](decisions.md#adr-016)) | Unprovable bound plus a small certificate checker (does not exist yet) |
| `state_regions` | Named state region (`create`/`split`/`join`) | Single-thread, unstored, all parts joined before object end | Nothing — `split`, `merge` and typed grants already cover it |
| `arena` | Bulk-freed objects | Library splits one large object; reset requires all grants back; inner reservation counts as allocation | Merging a non-constant count of parts back to one state |
| `collections` | Slice/span/owned-span/vec/tuple types | 5 view properties ([ADR-062](decisions.md#adr-062)), read-only default; boundary rules in [machine.md](machine.md) | A loop where separate pointer/length values hide facts |
| `mutable_views` | Distinct writable views | Writable -> read-only only | Nothing — grant modes already express it |
| `niche` | Tagless sums | One payload arm; others use unused codes ([types.md](types.md#43-sums); non-null `0` where Lyren promises it); unused codes route to last match edge | A pass that needs to recognize niche values |

### 2.3 Threads

Lyren's [memory model][l22] and [structured concurrency][l29] define semantics; Coda supplies [three forms and atomics](host.md#4-threads) and the rest is library code.

| Feature | Adds | Decided |
| --- | --- | --- |
| `threads` | Structured child join/await/race + handle | Linear handle holds child's final state until join (no detached tasks per [Lyren][l29]) |
| `tls` | Per-thread object | Constant-initialized at thread start, destroyed at thread end, no `free`; unsupported targets refuse |
| `channels` | Bounded FIFO queue | Capacity 0 = rendezvous; copyable handles; close affects all handles |

Rules if added:
- **Threads:** Child `state` comes from `split` and merges at `join` (never creates grants). Spawn synchronizes parent writes to child; end synchronizes child writes to joiner (time/`yield`/scheduling/volatile do not). Race cancels and awaits losers; every child joins before scope exit; child failures arrive as values; interpreter round-robins by thread ID with reproducible schedule input.
- **Channels:** Never transfer `state`, but may transfer `own` + full grants when scope allows ([Lyren][l21]). Send happens-before matching receive. Close drains queued items before returning *closed*; send on closed is an error (not a trap, per section 1 rule 4); try-send reports whether space existed.
- **Settle first:** Sharing grants across two threads (also open today), and what happens to an element on a failed try-send (old text dropped it).

### 2.4 Control

| Feature | Adds | Settle first |
| --- | --- | --- |
| `async` | Futures/tasks, `suspend`, wakers, cancellation | Measurement showing front-end state machines lose on size/speed |
| `handlers` | Install, `perform`, `resume`, `abort` | A source that needs a stored or passed `k`. The representation is [chosen below](#representation-of-a-continuation) |
| `effect_rows` | Effect list + row variable in function types | Evidence that function [summaries](optimization.md) miss optimizer facts |
| `fail` | `fail` ending, failure-edge call | Measurement vs tag + `switch` (likely 2-edge ending like `alloc`) |

Decided rules:
- **`async`:** Lazy creation; single owner returned by poll; `state` passes in/out of poll (never stored in future); no linear value crosses `suspend` except `state` or an async-close resource owned by future cleanup ([Lyren][l28]); cancellation arrives only at `suspend` or explicit checks (prior effects persist); uncancelable LIFO cleanup with failure/batch/16-event rules per [Lyren][l29]; waking a finished future is a no-op; suspension count is finite or *unknown*.
- **`handlers`:** Linear continuation (resumed or aborted once while installed, same thread only); `abort` / `never` clause runs abandoned cleanup and returns handler result ([Lyren D72][l28]); handles operations only (not traps/cancellation); per-thread handler stack; unhandled operations are compile-time errors in Lyren.
- **`effect_rows`:** May over-approximate, never under-approximate; handlers strip only named ops (not hidden behind row variables); amounts are [resource bounds](types.md#7-resource-bounds); legacy limits: 20 tokens, 1,024 entries/row, 64 row vars/function.
- **`fail`:** Typed value without stack unwinding; cleanup runs before caller sees failure (`state` passes on); unhandled failure ends the program distinctly from a trap.

#### Representation of a continuation

*(Proposed)* The compiler splits functions on every target. No target gets a second stack.

| Case | Representation |
| --- | --- |
| Handler whose operations come back or never do | A [link](../../../lyren/coda/suspension.md#links), without a continuation |
| Tasks, futures and a later stored `k`, native and WASI | A [state](../../../lyren/coda/suspension.md#3-the-state-of-a-computation) of finite size |
| The same on the Web | The same state through [poll](../../graph/poll.md) |
| One computation that waits for numeric callbacks on the Web | The stack of the host, through [JSPI](../../../lyren/build/web/jspi.md) |

A waiting state has a [finite size](../../../lyren/.x/spec/28-computation.md#recursive-suspension)
known to the compiler, so its storage can be charged. A second stack has a size that no
program states, and its host makes it outside of every provider. [Measurements](../../../.x/bench/continuations/README.md)
show what that costs: a split turn grows by about 16 ns for each call above the stop, and
WebAssembly stack switching is faster from about four calls on. It is off by default in every
host that we tried. That page says when to ask again. Native programs are not measured.

## 3. Later

### 3.1 Relaxed floats (`fastmath`)

Lyren's [`fast` profile][l15] permits the [producer](instructions.md#3-floats)
to contract a product and an addition. Wire v2 has no general fast-math mode.
The flags `nnan` and `ninf` would admit undefined behavior, `nsz` would lose the
sign of zero, and Lyren forbids `arcp`, `reassoc` and `afn`. Any further relaxation
must name a source permission and a finite result set per input, preserving
traps and memory order.

### 3.2 Debug data (`debug`)

Carries function/block/value -> file/line/column/source name with zero codegen effect; formats are DWARF 5 (ELF/Mach-O/boards), CodeView (Windows), `name` section (Wasm); non-loaded sections whose stripping leaves loaded bytes unchanged (raw flash keeps debug data separate). Settle first: in-module vs sidecar records, value-name propagation across passes, and display of eliminated values.

### 3.3 Dynamic linking (`dynamic`)

Startup imports/exports use symbol (+ ELF version) resolved before entry; runtime load/lookup/unload return error values; loader is a named assumption checking target and ABI version; visibility covers *hidden*, *protected* (exported, non-interposable) and ELF *default*; unload ends library objects; uses ELF PLT/GOT, Mach-O stubs, Windows import tables, Wasm imports. Lyren bindings follow [36-freestanding.md](../../../lyren/.x/spec/36-freestanding.md#dynamic-linking-and-plugins) (checked signature identifies a slot; callable retains its image through final call/cleanup; static selection needs no loader).

### 3.4 Component Model (`component`)

Follows [Lyren][l35] (version-locked worlds, Canonical ABI, no silent Preview 1):
- **Target & identity:** `wasm32_component` (legacy `wasm32-component`); target identity includes world, version, world digest and Canonical ABI revision.
- **Output & ABI:** Component (`0d 00 01 00`) wrapping one core module (with small adapter modules); `foo_bar` -> `foo-bar` (collisions refused); boundary specifies WIT integer signedness for `i32` (replacing legacy `s32`-only table); `record`, `variant`, ptr+len lists; ≤16 flat inputs and ≤1 flat result else memory 0 pointer; validates UTF-8, lengths, tags, chars, alignment, handles before constructing values; `borrow` lives for call, `own` drops once; adapter provides `realloc` and non-trapping `post-return`.
- **Refused:** 64-bit memory, async functions, unversioned worlds, `state`/`own`/refs in interface values.
- **Main status:** [coda/component](../../component/README.md) and [`lyr build --world`](../../../lyren/build/commands.md#components) handle versioned worlds, scalars, exported text, WASI 0.2 stdio and dead-code pruning; records/sums/lists/handles/imported text/world digest remain open. Legacy limits: 64 type depth, 16,777,216-byte strings/lists, 65,536 handles. Settle first: working [Core Wasm](wasm.md) with memory and pinned test host.

### 3.5 Boards (`board`)

Extends [Lyren's Cortex-M3 board contract][l36]:
- **Spec:** Flash/RAM base & size, initial SP, vector table (16 system + ≤240 interrupt 4-byte entries; entry 0 = SP, entry 1 = reset), reset function, output ELF32 / raw flash / both. Handlers take/return nothing, never suspend, follow AAPCS32. No imports, TLS, general heap or loader. Stack is 8-byte aligned, sized from [charges](memory.md).
- **Settle first:** 32-bit `ptr` (`address` returns `i64`); vector-table alignment uses Lyren's rule (`max(128, next_pow2(table_size))`, overriding legacy 16); target name `thumbv7m-none-eabi` (legacy `thumbv7m-unknown-none-eabi`; `coda/arch/thumbv7m` already has Thumb-2 encoding/branches on `main`); 64-byte `CODAFLSH` raw-flash header needs a real user.

### 3.6 Targets without an operating system

`x64_none` (`x86_64-unknown-none`) and `aarch64_none` (`aarch64-unknown-none`): ELF64, static linking, Linux C convention and baseline feature ([machine.md](machine.md#12-targets)), sharing [board](#35-boards-board) rules: no imports (even behind C boundary), `slot` + flat memory only (`alloc` refused), no libc/OS start/loader/TLS/`read`/`write`, C-convention exports, caller- or module-supplied release for owned bytes, image-defined stack bounds. Settle first: entry convention/stack setup and trap behavior (old text used `coda_entry` and trapped on stack overflow).

## 4. Not used

- **4.1 Garbage collection (`gc`):** For non-Lyren front ends. Distinct `gc` ref (no arithmetic or word conversion so objects can move), no `own`/`free`, safepoint-only collection over roots (live values, marked slots, globals, TLS, channels), same-block write barrier without intervening safepoint, handles/pins for FFI, mark-sweep by object ID in interpreter. Settle first: a needing front end, plus two legacy conflicts (strict non-offset access rule chosen here; post-store vs pre-store barrier).
- **4.2 Exceptions (`exceptions`):** For non-Lyren front ends. Module-declared tag + typed payload, throw/invoke-edge/rethrow forms, cleanup before frame destruction, never crosses unprepared foreign frames, distinct from uncatchable traps, terminates at thread start and arrives at join as a value; Itanium/SEH/Wasm EH/ARM EHABI. Settle first: a needing front end, and cleanup-throws semantics (replace vs terminate).

## 5. Sessions

Wire v0 sessions were removed upstream at `21b7b071`. Any replacement follows Lyren's [storage/leases][storage] and: (1) one published accepted generation + results; (2) atomic publish leaving prior state intact on failure; (3) no stale generation overwrites a newer one; (4) reader leases pin their generation until released; (5) byte-identical to a fresh process; (6) distinct *done*, *refused*, *too large*, *missing* outcomes. Legacy ops: open, update, query, lease, release, publish, evict, close.

## 6. Artifacts

- **6.1 Keys ([Lyren form][query]):** Include query kind/version, tool revisions (reader, verifier, pass, checker, codegen), subject name/signature/digest + callee digests, target/ABI/limits/mappings/protocols, build profile/pass order/budgets/positions flag, ordered observations (incl. misses), and read summaries (distinct from copied bodies). Exclude timestamps, worker counts and checkout paths (logical relative paths only). Empty vs unknown observation lists differ; mutually recursive functions share one key; identical-semantics non-address-taken bodies and same-layout types may share code (Lyren names stay in interface keys); cached outputs are [re-verified](verification.md); whole-program LTO is opt-in ([ADR-059](decisions.md#adr-059)).
- **6.2 Eviction ([Lyren rules][storage]):** Recomputable outputs (optimized modules, machine code, summaries, positions) evict first; public contracts (checked interfaces, released outputs) stay (overriding legacy text that evicted interfaces last). Full caches continue without storing.
- **6.3 Container ([Lyren container][container], [ADR-046](decisions.md#adr-046)):** Section kinds: `3` pass-check records ([verification.md](verification.md)), `4` module (`.cw` without `0x80 NAMES`), `5` object/Wasm, `6` positions, `7` key observations. Reader validates header/order/bounds/digests before decoding, then verifies the module; digests prove byte equality, not validity/provenance; target digest uses Lyren's field list (not legacy extended list); never enters executables. Legacy kinds 8–14 (GC, unwind, debug, components, boards, dynamic, ABI) are unassigned until features return.
- **6.4 Positions:** Sorted deduplicated claims `(fn, block, instr [ending = last+1], relative UTF-8 path + digest, module/file byte offset+len, 1-based line/col [0=unknown], kind [instruction/operand/ending/block head/type/fn head/name])` bound to module digest; never trusted by checks/passes (legacy binary `CSM1`).

## 7. Security and versions

- **Security:** Lower tool limits refuse cleanly (never truncate); all external modules/caches/containers are untrusted (bounds checked before allocation); remote caches off by default (require policy + pin + digest + verification); isolated fresh process per request, private output until exit 0; undeclared host capabilities do not exist; SHA-256 digests everywhere; static pinned crypto tested against published vectors and a second implementation.
- **Versions:** Independent versions for module format, container, section codec, target, ABI, library, compiler and source edition. Stronger result promises are compatible; stricter input demands are not; unknown versions are refused; pre-1.0 format replacements drop old caches.

## 8. Refused modules

[refusals.jsonl](../tests/refusals.jsonl) contains 108 distinct Wire v1 IDs.
For each ID record either a runnable Wire v2 case, a link to an existing
case covering the same obligation, or the reason the old rule has no
counterpart. Check the 30 formerly implemented cases first. For each of
the other 78, distinguish a current rule from a proposal. A proposal can
remain a documented scenario until its profile exists.

For a live rule reproduce the fault in the [current suites](../../../tests/compiler/coda/graph/README.md)
and check the [current diagnostic](instructions.md#9-what-is-refused) at the
responsible stage. A blanket `D1@0` for JSON exercises only framing. Remove
the archive once all 108 IDs are accounted for and all live cases pass.

## 9. Open points

Module digests hash `.cw` without `0x80 NAMES`, matching container section 4 ([ADR-046](decisions.md#adr-046), [ADR-084](decisions.md#adr-084)).

| Question | State |
| --- | --- |
| Do upstream sessions return? | Unknown; nothing here requires them |
| When is a section 2 feature dropped permanently? | No rule; suggested: once lowering is complete and measurements show no loss |

[old]: https://github.com/lyren-lang/lyren/tree/683260f6e/coda/.x/spec
[l15]: ../../../lyren/.x/spec/15-numeric.md#floating-semantics
[l21]: ../../../lyren/.x/spec/21-resources.md
[l22]: ../../../lyren/.x/spec/22-memory.md#operations
[l28]: ../../../lyren/.x/spec/28-computation.md
[l29]: ../../../lyren/.x/spec/29-concurrency.md
[l35]: ../../../lyren/.x/spec/35-abi.md#webassembly
[l36]: ../../../lyren/.x/spec/36-freestanding.md#board-contract
[container]: ../../../lyren/.x/spec/34-artifacts.md#container-10
[query]: ../../../lyren/.x/spec/34-artifacts.md#query-identity
[storage]: ../../../lyren/.x/spec/34-artifacts.md#storage-pressure
