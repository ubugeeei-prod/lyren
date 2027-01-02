# Memory

[Contents](README.md) · [Instructions](instructions.md) · [Types](types.md) · [Verification](verification.md) · [Targets](machine.md)

Status: proposed. Covers memory spaces, cross-thread ordering, stack capacity and budgets; replaces chapters 09, 11, 12 and memory parts of chapter 43 (sections 5–8).

Flat memory, `enter`, `leave`, `room` and `spend` exist in [coda/graph][graph]. The [owned-memory verifier](../../graph/owned.md), interpreter, `coda_asm` and `coda_dis` implement sections 2–7 and [section 9](#9-pointers-in-memory) shapes; no tool implements section 8 yet. F1–F4, M2 and M3 refer to [overview.md](overview.md); instruction forms are in [instructions.md](instructions.md#6-owned-memory).

## 1. Two memories

| Property | Flat memory (main) | Owned memory (proposed, F2) |
| --- | --- | --- |
| Model & address | Single zero-initialized byte array; `i32` offset | Separate uninitialized objects; `ptr` (no int->ptr) |
| Access & safety | Any function; runtime bounds check -> trap | Requires matching grant; unproven access refused |

The two spaces are disjoint (`addr` cannot feed `ld32`). First lowerings use flat memory (steps F0/F3 cover nearly all Lyren data incl. [threads and C](host.md); exceptions in [gaps](overview.md#10-what-is-missing-for-all-of-lyren)). Data lacking static proofs stays in flat memory ([ADR-074](decisions.md#adr-074)) — owned memory adds zero runtime tables, bitmaps or pointer tags.

## 2. Objects

Each object has size, alignment and unique identity (never conflated with an earlier freed object at the same address).
- **Storage:** Heap (`alloc` with failure edge, ended by `free`), frame (`slot` of constant size, `free`d before frame exit — inner scopes `free` inline without splitting functions), arena (library `split`s one object, resets after merging all parts), constants/globals (flat [start data](host.md#12-data); owned globals [open](instructions.md#12-open-points)), TLS (foreign calls), device registers (declared [mapping](#8-volatile-and-device-access)).
- **Pointers:** `ptr` carries address + object provenance, is copyable, holds no permission (permissions live in `state`), and is never null (`alloc` branches; `option` tags). `off` preserves provenance without checking (only accesses require proof). `addr` yields an integer for comparison (equal addresses do not prove same object) with no inverse. [Lyren][l23] `with_address p a` lowers to bounds-checked `offset p (a - address p)`; `map_address p f` evaluates `f (address p)` once, preserving effects even if the bounds check fails.

## 3. Grants, states and owners

A **grant** authorizes a byte range of one object (`w` uninitialized writable; `rw` initialized read/write; `r` initialized read-only; `shared.r`/`shared.rw` initialized [atomic-only](#7-sharing-and-atomic-access)). `state` is a grant set; `own` is the linear duty to end an object; both erase at runtime. `alloc`/`slot` yield `w` for the whole object; writes promote written bytes to `rw`. Across all states, ranges never overlap (except `r` inputs during a [call](#6-lending-to-a-call)), proving non-aliasing without certificates.

`state` and `own` are [linear](types.md#51-linear-values) (used once per path; branch edges pass the same `state`). `state` exits via `return`/`tail`; `own` ends via `free` (or a releasing import), which also requires full `w`/`rw` write grants for the entire object (`r` is insufficient because aliases may exist). `free` also takes the pointer (since `own` is erased) and only ends `alloc`/`slot` objects (`slot` `own` never leaves its function). Instructions chained on one `state` execute in chain order; functions without `state` cannot touch owned memory.

```text
coda 2 {
  type #0 := fn(i32, state[]) → (i32, i32, state[])
  type #1 := ptr(8)
  export @cell
  @cell(%0: i32, %1: state[]) → (i32, i32, state[]) {
  ^0:
    alloc 8:i64@8, %1 { ok ↦ ^1, err ↦ ^2 }
  ^1(%2: #1, %3: own, %4: state):
    %5 := st.i32@4 [%2], %0, %4
    %6, %7 := ld.i32@4 [%2], %5
    %8 := free %2, %3, %7
    ← 0:i32, %6, %8
  ^2(%9: state):
    ← 1:i32, 0:i32, %9
  }
}
```

(Returns `(0, val)` or `(1, 0)` on `fail oom`.)

## 4. What the verifier proves

Every access must prove from `state`: (1) object liveness (`own` not `free`d on path), (2) range in-bounds and granted ([rules below](#how-a-bound-is-shown)), (3) bytes initialized on all paths for reads, and (4) alignment from object + offset (or `1` if unaligned).
- Zero-byte ranges allow `0 <= offset <= size` on a live object (`alloc(0)`/`slot(0)` keep a liveness marker until `free`). Zero-byte accesses touch nothing at runtime, though the verifier may lack proof that `m == 8`.
- `cpy_at` requires all read bytes initialized (including padding). Any bit pattern is valid for scalar words/floats; reading a `ptr` requires provenance tracking (step F4 shapes), never raw integer bits.

### How a bound is shown

Deterministic, search-free rules so all verifiers agree:

| Step | Rule |
| --- | --- |
| Sums | `c + k₁·v₁ + k₂·v₂ + …` from literals, `+`, `-`, `zext`, and constant `×`/`≪` when exact non-wrapping fits width; else fresh unknown `v`. A `ptr` is `(object, sum)` |
| Facts | `x ≤ y + c` (or vs `0`); `k·x ≤ k·y + c` (`k > 0`) divides by `k` rounded safely. Sources: `i32` width; `?` edges on `<u`, `=`, `≠` (edge 0 of `x ≠ y` -> `x = y`; edge 1 of `x ≠ 0` -> `1 ≤ x`); received grants (`from ≤ to ≤ 2^63 - 1`); `alloc` ok edge (`size ≤ 2^63 - 1`) |
| Chains & queries | Transitivity (`x ≤ y + a`, `y ≤ z + b` -> `x ≤ z + a + b`) uses exact/checked arithmetic (negative cycles on unreachable edges stop cleanly). To check `A ≤ B`, write `B - A` sorted by value ID, greedily pair first positive and negative terms of equal `k`, apply best fact, compare remainder with `0` |
| Ranges & alignment | Adjacent same-mode ranges coalesce (empty ranges preserve liveness); accesses/`split`/calls may span adjacent sufficient ranges. Alignment = `gcd(ptr_align, sum constants/coefficients)` |

At multi-predecessor blocks, facts come from the immediate dominator plus listed block grants (no loop inference; producers annotate loop-head ranges). Example: `i < n` -> `i ≤ n - 1` -> `8i + 8 ≤ 8n` (no overflow since grant bounds `8n ≤ 2^63 - 1`). For Lyren `xs[i]`, the comparison stays (`fail bounds` or unreachable `⊥` if Lyren proved it outside Coda). The reference interpreter tracks objects/grants/initialization as an oracle against verifier bugs.

## 5. Splitting, merging and joins

- `split s p n` yields `[p, p+n)` (must be granted) and the complement without disjointness proofs; the two states are unordered relative to each other (observable events remain ordered; sending a `state` across threads waits on [gap #5](overview.md#10-what-is-missing-for-all-of-lyren)).
- `merge s t` forms the disjoint union (inputs need not share a `split`).
- **Joins:** Every incoming edge must supply the exact grants listed on the block (if unlisted, identical grants referencing only in-scope values). Joins neither add nor drop grants (no asymmetric `free` or partial init; pad with `fill_at` if needed).
- **Loop `slot` safety:** Verifier refuses any module where a `slot` `S` is reachable while an `own` from `S` is still live (back edges must `free` `S` first).

```text
coda 2 {
  type #0 := ptr(8)
  type #1 := state[%0: 0..%1 × 8 w]
  type #2 := state[in(%0): 0..in(%1) × 8 rw]
  export @zeros
  @zeros(%0: #0, %1: i64, %2: #1) → #2 {
  ^0:
    → ^1(0:i64, %2)
  ^1(%3: i64, %4: state[%0: 0..%3 × 8 rw, %0: %3 × 8..%1 × 8 w]):
    %5 := %3 <u %1
    ? %5 { 0 ↦ ^3, _ ↦ ^2 }
  ^2:
    %6 := %3 × 8:i64
    %7 := off %0, %6
    %8 := st.i64@8 [%7], 0:i64, %4
    %9 := %3 + 1:i64
    → ^1(%9, %8)
  ^3:
    ← %4
  }
}
```

## 6. Lending to a call

Callee inputs list needed grants and results list returned grants ([notation](types.md#31-grants-in-a-type)). Callers retain unmentioned grants (the "rest"), returned alongside state result `k` (for multi-outcome calls, every outcome maps its `state` results positionally to input `state` indices; omitted results require an empty rest). All input grants must hold before results apply; tail calls check like call+return; callees cannot retain grants; `alloc` cannot be reordered past observable providers.

| Callee lists | Caller needs | Caller has after call |
| --- | --- | --- |
| `rw` / `w` | `rw` / (`w` or `rw`) | Result list |
| `r` returned whole / not whole | `r` or `rw` | Original mode (`rw` stays `rw`) / result list as `r` |

```text
coda 2 {
  type #0 := fn(state[]) → (i64, state[])
  type #1 := ptr(8)
  type #2 := own(%0, 8, alloc)
  type #3 := state[%0: 0..8 r]
  type #4 := state[%0: 0..8 rw]
  type #5 := state[in(%0): 0..8 r]
  type #6 := fn(#1, #3) → (i64, #5)
  type #7 := (#1, #2, #4) | (state[])
  export @use
  @box(%0: i64, %1: state[]) → #7 {
  ^0:
    alloc 8:i64@8, %1 { ok ↦ ^1, err ↦ ^2 }
  ^1(%2: #1, %3: own, %4: state):
    %5 := st.i64@8 [%2], %0, %4
    ← #0 %2, %3, %5
  ^2(%6: state):
    ← #1 %6
  }
  @get(%0: #1, %1: #3) → (i64, #5) {
  ^0:
    %2, %3 := ld.i64@8 [%0], %1
    ← %2, %3
  }
  @use(%0: state[]) → (i64, state[]) {
  ^0:
    invoke @box(7:i64, %0) { 0 ↦ ^1, 1 ↦ ^2 }
  ^1(%1: #1, %2: own, %3: state):
    %4, %5 := @get(%1, %3)
    %6 := free %1, %2, %5
    ← %4, %6
  ^2(%7: state):
    ← 0:i64, %7
  }
}
```

### Two names for the same bytes

Function inputs may alias two ranges only if both are `r` and each returns whole under its own `in(%k)` name (results and block inputs may never overlap even for `r`). Empty ranges share no bytes; 0-byte objects travel solely with their `own`.

### What the caller knows

Because imports have no body, returned grants/owns only take effect where consistent with caller knowledge:
- Returned ranges cannot overlap caller-retained states, must fit known object sizes (or equal the passed range), and `r`/`shared.r` inputs stay `r`/`shared.r`.
- Grants and `own` return only under the pointer name passed in (passing `p` never authorizes `q`, even if aliased).
- A returned `own` must start at object base, match known size, and be unique; omitting an input `own` requires passing full write grants (or `shared.rw` for functions) as in `free`. Foreign-held `own`s may return later; locally freed ones cannot.

**Returning a loan:** Return slice offsets `(start, end)` splitting `in(%0)` into three `r` ranges (`0..%0`, `%0..%1`, `%1..in(%1)`) so the caller learns `start ≤ end ≤ length` and recovers its full right; choosing between two inputs uses two outcomes.

**Pass facts (re-verified; see [semantics.md](semantics.md), [verification.md](verification.md)):** May reorder non-atomic/non-volatile accesses if both read or ranges are disjoint; forward loads without intervening writes; drop unused `ld` (never traps) and dead stores (overwritten or object freed); hoist reads/values across calls that do not take those bytes as `w`/`rw`. May never widen stores beyond granted bytes or drop atomics/volatiles/fences.

## 7. Sharing and atomic access

Uses [Lyren's memory model][l22] unchanged (forms/orders in [instructions.md](instructions.md#7-atomic-volatile-and-device-access)). A module may contain both owned memory and [flat threads](host.md#4-threads).
The restriction applies at the thread boundary. Flat `spawn` cannot pass
[any F2 or F4 value](wire-v2-records.md#blocks-and-operands), including a bare
pointer. Joining a thread transfers no grant.
A future extension must identify the grants transferred at a successful start,
retain them with the parent when no thread starts, and account for their return
or consumption at join. It must prevent reclaiming an object while a child can
still use it. A flat thread handle alone proves none of these facts.

- **Modes:** `share` converts `r`/`rw` (never uninitialized `w`, `F10`) to `shared.r`/`shared.rw` (split first to share a part); `unshare` reverses it. `ald_at` requires `shared.r`/`shared.rw`; other atomics require `shared.rw`; wrong modes give `F12`, `free` on shared gives `F15`. Shared ranges never overlap other ranges; concurrent atomics to one location must match address and width; waiting/time/volatile do not synchronize threads.
- **Semantics:** `armw_at` wraps mod width; Lyren `compare_exchange_weak` may lower to `acas`/`acas_at`; targets lacking lock-free ops report unsupported (critical-section fallback is explicit opt-in, never default, disabling cores/interrupts and restoring on every exit); retry loops have no time bound; foreign shared-memory code must match layout/width/align/lifetime/orders/thread-set (access helpers preferred).

### Protocols

Acquire orders alone do not mint exclusive grants; locks declare a **protocol** (`name`, `kind` [`mutex`|`rwlock`|`semaphore`|`atomic`|`external`], `order`, `scope` [`thread`|`process`|`device`], `grants`). Verifier checks declaration and grant uses (not implementation soundness); humans review the lock code; interpreter checks a simple model (or marks inconclusive); cache keys invalidate on declaration change. A broken protocol voids guarantees without granting optimizer UB license.

## 8. Volatile and device access

Modules declare mappings `(address, size, permitted widths)`, reachable only via `vld`/`vst` (no target has a device yet): every access executes once at exact width (never dropped, merged, split, duplicated or reordered past observables), requires the mapping (owned pointers do not substitute), forbids plain/atomic accesses, preserves volatile order (no cross-thread sync), traps on device fault, and requires an external contract for DMA, register direction/order and cache maintenance.

## 9. Pointers in memory

A `ptr` addresses an object. A grant and an owner cannot be stored in its
bytes. Wire v2 therefore excludes `ptr` as the value width of any load, store
or atomic access. An integer load, byte copy or successful compare-exchange
cannot produce a grant or reconstruct provenance.

For owned links use [F4 shapes](wire-v2-records.md#shapes). Whole-node `pack`
consumes the object and child roots. `unpack` exposes the fields and children
with fresh access rights. No program reads a child link as bytes. See the
[verifier](../../graph/roots.md), [tree](../../../tests/compiler/coda/wire/tree.txt)
and [reversed](../../../tests/compiler/coda/wire/reversed.txt).

## 10. Stack capacity

[Lyren][l31] accepts static bounds or pre-growth checks using [main's actions][actions] ([ADR-073](decisions.md#adr-073)): `room` sets total frame budget, recursive cycles compare `room` before `enter`/`leave` (covering the failure path and destructors; tail calls charge 0; `enter` traps only if unchecked; `slot` counts toward real frames). Producers choose charges (passes never alter them except [main's charge-joining rules][charges]).

```text
coda 2 {
  room 4096
  export @sum
  @sum(%0: i32) → (i32, i32) {
  ^0:
    ? %0 { 0 ↦ ^1, _ ↦ ^2 }
  ^1:
    ← 0:i32, 0:i32
  ^2:
    %1 := room
    %2 := %1 <u 64:i32
    ? %2 { 0 ↦ ^3, _ ↦ ^4 }
  ^3:
    enter 64
    %3 := %0 - 1:i32
    %4, %5 := @sum(%3)
    leave 64
    %6 := %0 + %5
    ← %4, %6
  ^4:
    ← 1:i32, 0:i32
  }
}
```

(`sum(64)` returns `0 2080`; `sum(65)` returns failure `1 0`.) Reserve computation: for each charge find max stack growth before the next charge (incl. tail-call max frame), take `max(depth / charge) * room`, add pre-charge frames + foreign-call allowance/bounds + interrupts; fail build if target cannot provide it or a call cycle lacks charge and bound. Modules without `room` (and all boards) use a *checked stack* ([caller-sized](../../machine/README.md#the-size-of-the-stack)) whose overflow ends *inconclusive* (not a trap).

## 11. Budgets

`spend` deducts deterministic run budget (not emitted by Lyren programs; used by compile-time evaluation, ending *exhausted*, distinct from traps; interpreter fuel stays external). Work/allocation/byte bounds stay outside modules ([checked beside them](types.md#7-resource-bounds)).

## 12. Open points

| Question | State |
| --- | --- |
| Two threads reading the same bytes | Calls can lend twice, but `spawn` cannot take `state` (same gap as [shared grants](instructions.md#12-open-points)) |
| Unprovable bounds | Products of two unknowns (`row * width + col`) and indices behind `remu`/`&` keep runtime checks or await [certificates](optimization.md#7-decisions-that-are-needed) |
| Aliasing of two pointers into one object | Callees treat distinct pointer params as distinct objects and cannot coalesce adjacent ranges (callers can) |
| Protocols and mappings | [Wire v2 records](wire-v2-records.md#other-sections) exist. [Mappings](types.md#22-device-mappings) specify direction and bus order, and no target has one yet. A protocol is `unsupported profile`. Cache maintenance belongs to the platform contract |

[graph]: ../../graph/README.md
[actions]: semantics.md#actions
[charges]: semantics.md#charges
[l22]: ../../../lyren/.x/spec/22-memory.md
[l23]: ../../../lyren/.x/spec/23-provenance.md#one-derivation-rule
[l31]: ../../../lyren/.x/spec/31-cost.md#stack-capacity
