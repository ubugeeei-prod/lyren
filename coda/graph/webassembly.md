# Values in WebAssembly

[Compile a module](README.md#compile-a-module) · [Vectors](vectors.md#in-webassembly) · [Floats](floats.md#in-webassembly)

`compile`, `compile_wasi`, and `compile_component` map numbered Coda values to WebAssembly's operand stack and locals to shrink bytecode and reduce baseline-compiler local traffic. One function lives in tables at a time: after verification, [wasm.lyr](wasm.lyr) rescans blocks and [restore.lyr](restore.lyr) rebuilds dominators and types (components first pack kept functions in [live.lyr](../component/live.lyr)).

Example loop lowering:

```text
b2:  v6 = const 63; v7 = and v3 v6          local.get 1  i32.const 63  i32.and
     v8 = const 4;  v9 = mul v7 v8          i32.const 2  i32.shl
     v10 = const 16; v11 = add v9 v10       f32.load offset=16
     v12 = load32 v11; v13 = from_bits v12
     v14 = fadd v4 v13                      f32.add
     jump b1 v16 v14                        local.set 2
```

## Where a value waits

[uses.lyr](uses.lyr) counts uses, [trees.lyr](trees.lyr) walks blocks backward, and [slots.lyr](slots.lyr) records placements:

| Value | Placement |
| --- | --- |
| Single use in defining block | Stack, if movable to use or past stack-neutral instructions |
| Multi-use in defining block, first use stack-eligible | Local via `local.tee` |
| Literal | Re-emitted inline, or shared in an initialized [constant local](wire.md#constants-in-webassembly) |
| Cross-block / other used value / block input | Local |
| Unused pure value | Omitted |

Common [word ops](words.lyr) produce 1 result and read all cells after the opcode; if [short_ops.lyr](short_ops.lyr) replaces a literal, that use does not count toward localizing the original constant. Other ops use [operand lists](code.lyr) (indirect calls add a callee operand; narrow stores may drop a mask).

Motion rules (switch edges move pure ops only):
- **Pure ops** (`add`, `fmul`, etc.): pass everything.
- **Loads, `room`, trapping ops:** pass each other, never stores, calls, or charges.
- **Calls:** pass pure ops and `leave` (usually no-op).
- **Stores or charges:** pass pure ops only.

## Locals

Dead locals recycle to same-type values; cross-block values stay live across their dominated subtree while disjoint subtrees share locals. Results free their local before operands claim theirs (keeping loop counters in place). [locals.lyr](locals.lyr) reserves the first locals of each type for pooled constants. Edges push all arguments before setting targets, skipping self-moves.

## Values with one local

Before assigning locals, [mates.lyr](mates.lyr) coalesces edge values with target block inputs (loop back-edges first) when neither is live at the other's definition (liveness extends to the last possible stack-sunk reader):

```text
b1: k          t = lt_u k n; switch t ...
b2:            k2 = add k 1; p = mul k k2; s2 = add s p; jump b1 k2 s2
```

Here `mul` reads `k` after `k2` is defined, so they stay distinct; without `mul` they merge. Coalesced classes merge pairwise; skipped if the 2-bit-per-(value, block) table exceeds 256 KiB or function work budget.

## A block with a result

[carried.lyr](carried.lyr) keeps one join-block input on the stack as a typed `block (result ...)` when net code-size savings beat costs (e.g., turning a clean `br_if` into `if`):

```text
block (result i32)
  ...  i32.const 1  br 0
  ...  local.get 2
end
```

## Shorter instructions

[instructions.lyr](instructions.lyr) and [short_ops.lyr](short_ops.lyr) fold stack patterns:

| Coda pattern | WebAssembly |
| --- | --- |
| Load/store at `x + n` proven `< 2^32` by [reach.lyr](reach.lyr)/[spans.lyr](spans.lyr), also by the comparison that leads to the block | `x` with `offset=n` (avoids 33-bit Wasm offset mismatch) |
| Load/store at a literal, such as 64 to 127 or 8,192 to 16,383, whose signed LEB128 has a byte more than the unsigned one | `i32.const 0` with the literal in the `offset`, see [addresses.lyr](addresses.lyr) |
| `from_bits(ld32/ld64)` / `st32/st64(bits)` | `f32.load`, `f64.load`, `f32.store`, `f64.store` |
| `zext`/`sext` of load; store of `wrap` | Narrow `i64` load/store |
| `wrap (x & 0xffffffff)` | `wrap x`, or a narrow store of `x` |
| `st8 p (x & 255)`, `st16 p (x & 65535)` / `write x` (`x < 256` per `spans.lyr`) | Unmasked store / `write` |
| `x = 0` / `x = 1` (boolean) / `switch`/`chk` on nonzero | `eqz` / no-op (or `eqz` for `x = 0`) / word directly |
| `× 2^k`, `÷u 2^k`, `remu 2^k` / `(x >> k) << k`, `(x / 2^k) * 2^k` | `shl`, `shr_u`, `and` / single `and` |
| `x + 64`, `x - -64`, `x < 64` (7-bit signed LEB128 boundary) | `x - -64`, `x + -64`, `x <= 63` |
| `wrap (bits (u2f.f64 x) ≫u 52) - 1025`, where `x` is an `i32` that is not 0: `y \| n`, or `y × m ± n` with an even `m` and an odd `n` | `29 - clz x`: the exponent of a float says which bit is the highest, and Coda has no count of zeros |
| `x mul_high_u y` | A call of one function of 61 bytes, see [below](#the-upper-half-of-a-product) |
| The same, `≪ k`, plus a literal `n`, as the place in a table | `(n + (29 ≪ k)) - (clz x ≪ k)` |

Signed division by any literal `≠ -1` skips overflow guards. [truths.lyr](truths.lyr) propagates `{0, 1}` boolean facts module-wide for up to 16 rounds (local-only on [long modules](#a-module-that-is-long) or non-convergence; tracks first 8 results as bitmasks, skipping cleared functions via their [address](#one-place-for-many-functions); self tail calls preserve bits; re-sweeps a function only when a backward edge changes an input, since [verified operands](sight.lyr) precede uses).

## The upper half of a product

WebAssembly has no upper half of a product of two `i64`. [upper_product.lyr](upper_product.lyr) writes a function that adds it up from four half-products, as the last one of the module's own functions. A module without `mul_high_u` does not get it. Written in place, each `mul_high_u` takes 78 bytes and six multiplications. The function with its type and entry takes 69 and four, and a call 2 or 3, so it is shorter from the first use on. On 2027-01-01 a loop that hashes with it took 28% less time than in place in Node 22 and 9% less in Wasmtime, and a program that only prints floats took 1 to 2% more in both.

## A last look at the code

[wasm.lyr](wasm.lyr) writes one instruction after the other, so it can give a local what nobody reads behind it. [finish.lyr](finish.lyr) goes through the finished code of a function from its end, with a byte for each local that says if it is still read, and repeats loops until their heads have no more:

| Code | Becomes |
| --- | --- |
| `local.tee a`, `a` not read again | Nothing |
| `x`, `local.set a`, `a` not read again | `drop`, or nothing if `x` only pushes a local or a literal |
| `local.set a`, `local.get a` (also a run, as `set b`, `set a`, `get a`, `get b`) | `local.tee a`, or nothing |
| `T.const 0`, `local.set a` outside a loop, `a` not set before | Nothing, since a local starts as 0 |

Code of 262,144 bytes or more, with an instruction that it does not know, or with more locals and open blocks than its tables hold stays as it is. On 2027-01-01 this took 392 of 51,005 bytes off 12 [benchmarks](../../.x/bench/awfy/README.md) as WASI commands, and 591 of 68,537 off 25 short commands.

## Function names

Prefixing `compile` input with `N` (78, before optional `M`) appends a `name` custom section for [profiling](../../lyren/build/web/core.md#profile-internal-functions) defined graph functions after optimization/ranking (excluding imports and backend wrappers). [core_module.lyr](core_module.lyr) saves names from [`setting.scan`](setting.lyr) before sizes overwrite addresses, and [`function_types`](room_inputs.lyr) assigns final post-import indices.

## Core libraries

The internal `core` prefix ([Lyren core library builder](../../lyren/build/web/core.md) and `next_coda` native programs) promises every non-atomic load is in bounds (single-threaded modules only), letting `summary`, `dead`, `pure`, and `hoist` treat plain loads and load-only callees as non-trapping (live loads, checks, stores, atomics stay). Persists across chunked requests and works with `memo` (keyed in the setting) and `crew`.

## Imported memory

Prefixing Wire v2 with `M` (77) requests an unshared `env.memory` import (min = module pages, no max; exports memory 0; records min as little-endian `u32` in `lyren.memory` custom section) for [host-supplied/growable memory](../../lyren/build/web/core.md#supply-memory-at-instantiation). Keeps [fixed-end checks](#checks-that-the-engine-makes). Use [`growing`](wanted.lyr) instead of `bare` (omits `checks`, `gather`, `seek`; keeps `loads` whose literal bounds stay valid). See [host_pages.coda](../../tests/compiler/coda/graph/modules/host_pages.coda) (`i` vs `2i` across 1 vs 2 pages).

## A memory that grows

A module can ask its engine for more pages. The import `wasm "lyren:memory" "grow" (i32) → i64`
is no import in the output but a function of 62 bytes around `memory.grow`, see
[growth.lyr](growth.lyr). It takes the pages that are needed and answers with the address where
the new ones begin below and where they end above, or 0. The module states the pages at its
start. As with imported memory, a request has to be `growing` or `small growing`, since an
access can succeed behind the stated pages.

The memory of the module itself gets a maximum of 2 GiB (4 if it starts with more than that).
The compiler goes by this, so an access that did not trap still bounds its address, and sums
with small numbers go into `offset`. `next_coda` uses it for the
[heap of a core library](../../lyren/coda/grown_heap.lyr).

## Checks that the engine makes

Wasm traps out-of-bounds accesses natively (only [host-paged commands](#what-a-host-needs-in-the-memory) bounds-check). [engine_checks.lyr](engine_checks.lyr) drops a `check` on an array index when the array's end aligns with memory end (enabled by `lift` flag `E`), allowing sums of sums and intervening stores (post-trap memory is [unobservable](../.x/spec/semantics.md#joined-checks)), blocking writes/calls:

```text
v2 = const 97; v3 = lt_u v0 v2; check v3
v4 = const 65436; v5 = add v0 v4; v6 = load32 v5   ==>   local.get 0  i32.load offset=65436
```

Remaining checks branch via 2-byte `br_if` to one shared `unreachable` block ([escape.lyr](escape.lyr)).

## Addresses that lie close together

[near.lyr](near.lyr) scans 200 instructions ahead and keeps a base+offset sum in a local (`local.tee`) when subsequent accesses shrink to 1-byte offsets (and inherits in-bounds / no-wrap proof across dominated blocks; bounded `check` sums qualify too):

```text
v2 = add v0 465544; store32 v2 v5     local.get 0  i32.const 465544  i32.add  local.tee 2
v3 = add v0 465548; store32 v3 v6 ==> local.get 2  local.get 6  i32.store offset=4
```

## Branches

| Coda | WebAssembly |
| --- | --- |
| Switch/`check` on comparison | Comparison (or inverted for word) |
| Move-free switch edge | `br_if` |
| Fallthrough jump; trailing `return` | Omitted |
| Function ending inside a loop | Typed loop (no trailing `return`/`unreachable`) |
| 2-way switch to private blocks | `if`/`else` (non-`eqz` arm first) |
| Dense literal switch chain, or one switch with dense cases ([branches.lyr](branches.lyr)) | Single `br_table` |

## Texts

[texts.lyr](texts.lyr) coalesces adjacent literal stores into wider stores (allowing overlapping tail writes):

```text
store32 p "hell"; store32 (p+4) "o wo"; store16 (p+8) "rl"; store8 (p+10) "d"
==>  i64.store "hello wo"; i32.store offset=7 "orld"
```

## Room

[room_inputs.lyr](room_inputs.lyr) passes remaining `room` as a parameter instead of a global whenever [levels.lyr](levels.lyr) proves every block's depth is statically level (stores `depth + 1 ≤ 2,147,483,647`, shared with [`once`](level.lyr)): `leave` disappears and `enter 24` becomes `lt_u` + `br_if` (constant-room callees use [literal](room_code.lyr)). Falls back to a global if references exist, exports asking for room are called internally, a function is unbalanced, or 16 propagation rounds don't converge (skipping already-marked functions via saved addresses).

## One place for many functions

[setting.lyr](setting.lyr) records function addresses (later overwritten with byte lengths by [wasm.lyr](wasm.lyr)), so [room_inputs.lyr](room_inputs.lyr) numbers functions and emits deduplicated [types](wasm_types.lyr) without rescanning bodies. `rank` ([rank.lyr](rank.lyr)) puts hot functions first for 1-byte indices. [pool.lyr](pool.lyr) hoists multi-function `i64`/`f32`/`f64`/`v128` literals (1 count per function if localized) into up to 112 immutable globals when `N*(L - 2) - (L + 3) > 0` (doubling cutoff from 2 B until ≤ 112 qualify; `i32` stays inline).

## What a host needs in the memory

[wasi_streams.lyr](wasi_streams.lyr) temporarily borrows 16 bytes at offset 0 (or adjacent to `send` payload) and restores them, avoiding an extra host page and per-access bounds checks. A write that would block does the same with the first 32 bytes for `poll_oneoff` and needs 106 bytes of code for that. If the module itself has one of `fd_read`, `fd_write` and `poll_oneoff` as an [import](imports.md), both uses share one entry ([host_type.lyr](host_type.lyr)). A host page is added only for [start services](imports.md#services-of-the-process) (`next_coda` imports `args_get` directly, [host.md](../../lyren/coda/host.md#arguments)) or `adapter` (+15 stack pages), which re-enables bounds checks unless `reach.lyr` elides them. With `front`, bytes `0..47` belong to the host and nothing has to come back, see [sends.lyr](sends.lyr). Each `send` calls the function that waits (66 bytes), which calls `fd_write` and polls after `EAGAIN` (`-1` on another error). The only `send` of a module has that loop in its place, which saves 14 bytes in `hello`. An input of the loop says whether it can still wait, so the next answer after a failed wait counts, as in the function. Only `_start` and `memory` are exported.

## A module that is long

Size optimizations double per-work cost against the [tool budget](README.md#refusals). Above the full-opt cutoff, coalescing, room params, cross-fn booleans, near addresses, and text merging are skipped (~10% larger output):

| Tool | Full optimizations up to | Max accepted work |
| --- | ---: | ---: |
| `compile` | 650,000 | 1,900,000 |
| `compile_component` | 600,000 | 780,000 |
| `compile_wasi` | 400,000 | 520,000 |

Playground's full-dialect checker has more than 1,600,000 work since January 2027, so `compile` asks for 15 MiB and the steps of that; this lowerer has 344,000.

## A program that stays short

`lyr build` (`optimize`) uses `small` instead of [`all`](README.md#optimize-a-module): `spare` ([smaller inline limits](embed.md#a-module-that-stays-short)), `unread`, `given`, `bring` ([below](#a-loop-that-stays-a-function)), and `meet` ([below](#one-block-for-equal-endings)), ordered by a search (2027-01-02) for the fewest bytes over 28 programs and 160 modules of tests, with 22 programs, both [physics](../../lyren/examples/realworld/physics/README.md) engines among them, that may not get slower. [lift](../lift/README.md) puts the first allocation at memory end for [engine checks](#checks-that-the-engine-makes) and drops `spend` ([host enforces timeouts](../../lyren/build/wasm.md)).

## One block for equal endings

Two ways often end alike: the same stores and calls, then the same jump, return or tail call, where a few values differ. `meet` ([endings.lyr](endings.lyr)) gives them one block for that, with an input for each value that differs, and [endings_code.lyr](endings_code.lyr) writes it behind the others:

```text
^1: %2 := %1 × 5                 ^1: %2 := %1 × 5;  → ^3(%2)
    st32 [8], %2                 ^2: %3 := %1 - %0; → ^3(%3)
    st32 [12], %0; ← %1          ^3(%4): st32 [8], %4
^2: %3 := %1 - %0                        st32 [12], %0; ← %1
    st32 [8], %3
    st32 [12], %0; ← %1
```

It compares a block with up to 16 others that end like it, goes back step by step while both do the same, and starts the new block where the most bytes go away. A step counts as the bytes that its instruction takes in Wasm. The two jumps cost four, and an input five. A literal never is an input if both have the same one. A value that the common part makes must be the same one on both sides, so `note(a, b)` and `note(b, a)` stay apart behind `a` and `b`. A block takes part in one share per run. `small` has the pass three times, and a new block can be shared again.

A shared block brings no speed: one way takes a jump more. So a share in a loop has to bring 22 bytes, and one with a tail call 40, since that can close a loop over several functions. A block that dominates the target of its jump stays as it is, because values of its ending can be in use there, and the other way would change them. Modules with [owned memory](owned.md) or [features of the processor](features.md) are left alone.

On 2027-01-02 this and the order that goes with it took 1,627 of 104,647 bytes off 37 commands, 1,024 of them off the 15,804 of [CD](../../.x/bench/awfy/README.md), and 3.2 % off 718 modules of tests. 12 benchmarks took 0.999 of the time in Wasmtime 52 and 0.997 in Node.js 22.

## A loop that stays a function

V8 only tiers up at function calls, not mid-loop. [stays.lyr](stays.lyr) makes `bring` keep a function separate when: its sole call is inside a loop, its caller starts once (exported or solely called outside loops from a start-once caller), and the callee (or code moved into it) contains a loop. On 2026-12-29 this sped up 5/11 V8 benchmarks (sieve `73 → 25 ms`) for `+1.1%` bytes.

## What it brings

**2026-12-28 vs `e46fd71e3`** (no `spend`; bytes and geometric-mean time ratio; rows 1–2 in Node.js 22.24 with `write` loop, max slowdown 1.5%; tools as Wasmtime 52 components):

| Programs | Before | Now | Gzip before | Gzip now | Time vs before |
| --- | ---: | ---: | ---: | ---: | ---: |
| 11 [AWFY](../../.x/bench/awfy/README.md) | 324,235 | 129,268 | 105,317 | 62,885 | 0.74 |
| 18 [library](../../.x/bench/std/README.md) | 551,376 | 225,355 | 179,867 | 109,675 | 0.87 |
| [verifier](README.md#refusals) | 220,508 | 122,285 | 73,353 | 54,047 | 1.01 |
| [disassembler](dis.md) | 284,368 | 156,713 | 91,829 | 68,612 | 1.00 |
| [lowerer](README.md#compile-a-module) | 300,468 | 195,973 | 97,329 | 79,425 | 1.04 |
| [lifter](../lift/README.md) | 140,407 | 81,855 | 44,408 | 33,805 | 1.01 |
| [Physics](../../lyren/examples/realworld/physics/README.md#speed-and-size-as-wasm) (plane / space) | 30,220 / 61,376 | 25,784 / 51,896 | 12,740 / 24,586 | 11,392 / 21,680 | 1.00 / 0.97 |

`compile_wasi` gained 6× work capacity; `compile_component` on verifier rose `17 → 29 ms` (passes `221 → 247 ms`).

**Later 2026-12-28 vs `6eeeaf000`** (removing [test-only checks](../../lyren/generate/program.md), [infallible call statuses](../../lyren/generate/lowering.md), and [dead functions](../../lyren/coda/README.md)):

| Programs | Before | Now | Gzip before | Gzip now | Time vs before |
| --- | ---: | ---: | ---: | ---: | ---: |
| 7 AWFY + 15 library, lifted (Node.js + Wasmtime) | 417,592 | 383,907 | 194,913 | 185,222 | 0.99 |
| 15 of both as [components](../component/README.md) (Wasmtime) | 52,073 | 48,741 | 28,806 | 27,871 | 0.96 |

Outliers with identical hot-loop instructions: `finds` `+15%` in Wasmtime (regalloc spilled loop index), `groups` `+5%` in Node.js (2–7% depending on flags).

**2026-12-29 vs `21a2e05c4`** (wider [engine checks](#checks-that-the-engine-makes) across sums of sums and intervening stores; same 22 lifted programs; components unchanged; max slowdown 2%): `382,248 → 367,043` B (gzip `185,013 → 178,871` B, time `0.97`). Remaining checks keep comparisons (1-byte loads would save 889 B but slowed `permute` +3% in Wasmtime and `towers` +4% in Node.js). [Near addresses](#addresses-that-lie-close-together) save 789 B on these 22 (mainly targeting memory-frame programs like [poll.md](poll.md#what-it-brings)).
