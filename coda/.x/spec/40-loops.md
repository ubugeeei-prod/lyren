# Memory, loops and vectors

[← 39-scalars](39-scalars.md) · [Contents](README.md) · [41-functions →](41-functions.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 1 of 1

Status: informative. This chapter assigns the 45 rows of the upstream pages on
[memory][memory] and [loops][loops] to the passes of this proposal. The pages
name the pass in each project and link its source.
[Chapter 37](37-plan.md#4-how-to-read-a-row) explains the columns, and F1 to F15
are the [facts](38-facts.md). The upstream state is that of `a12ed0e2`. It says
nothing about an implementation of this proposal. A mark † names a
[candidate pass](37-plan.md#5-pipeline). Its rows wait for the
[decisions](42-order.md#5-decisions-that-are-needed) in chapter 42.


Upstream has no loads or stores yet, so its memory rows wait. This proposal
specifies a [memory model](09-memory.md) with origins, generations and
permissions, and the facts connect to it. A loop row needs control flow and
then a trip count. A row with `arrays` also needs indexed storage, which is
`coda.v1.collections` here.

## 1. Memory

| # | Optimization | Needs | Owner | Assumption and its replacement | Upstream | Size |
| --- | --- | --- | --- | --- | --- | --- |
| M1 | Slots become values: stack slots to block parameters | SSA, state | `sroa-and-slot-reuse`† | LLVM gives `undef` for a read before the first write. Here such a load is V610 or traps T7. | Partial: Darwin segments keep operands in registers | M |
| M2 | Aggregates split into fields: one value per field | state, types | `sroa-and-slot-reuse`† | None. | Missing | M |
| M3 | Allocations that never escape: removed or kept in registers | state, summary | `sroa-and-slot-reuse`† | None. Escape is inferred there. Here ownership and regions state it (F12). | Missing | M |
| M4 | Allocation sunk to the path that needs it: partial escape | state | on hold (Q9) | None. Moving a request may move `fail oom`, see Q9. | Missing | M |
| M5 | One request for several allocations: folding of neighbours | state | on hold (Q9) | None. The provider can see the difference, see Q9. | Missing | M |
| M6 | Repeated loads, loads after stores: value taken from the last access | state, facts | `load-elimination` | LLVM trusts `noalias` and type tags. Cranelift trusts the alias regions of its producer. Coda compares origins, intervals and loans (F2). | Partial: Darwin frame access joins four byte loads | M |
| M7 | Dead stores: overwritten before a read | state, facts | `store-and-copy-opt`† | The same assumptions as M6. Stores that a provider, a device or another thread can see stay. | Missing | S |
| M8 | Wider and paired accesses: neighbouring loads and stores | state, target | `store-and-copy-opt`† | The joined access must cover exactly the bytes of its parts. | Partial: Darwin frame access and its Linux twin | S |
| M9 | Copies: forwarded, merged, turned into fills | state, facts | `store-and-copy-opt`† | LLVM needs `noalias` or an alias query. A move ends the source, so its copy can go (F1). | Missing | M |
| M10 | Results built in place: the caller gives the address | state, summary | `sroa-and-slot-reuse`† | None. Chapter 25 of the Lyren specification requires it for some forms. | Partial: the generator moves fields straight into their slot | M |
| M11 | Shared stack and buffer slots: by disjoint lifetimes | state | `sroa-and-slot-reuse`† | LLVM trusts lifetime markers. Coda derives lifetimes from owners and loans. | Missing | S |
| M12 | Buffers out of loops, early release: shorter or shared lifetimes | state, loops | `sroa-and-slot-reuse`† | None. The drop order is fixed when a program can see it. | Missing | M |
| M13 | Release derived from ownership: no collector, no counts | state | adapter | None. | Partial: the generator drops owners on every exit | S |
| M14 | Reference counts cancelled: pairs of retain and release | – | – | None. | No subject: Lyren inserts no counts. `rc` is a library type | – |
| M15 | Write barriers: removed, grouped | – | – | None. | No subject: Lyren has no tracing collector. This proposal has `coda.v1.gc`, but a pass may not drop a barrier | – |
| M16 | Values carried to the next iteration: store, then load one step later | loops, state | `loop-opt`† | LLVM adds a run-time overlap test. Loans remove most of them (F2). | Missing | M |
| M17 | Field order and array layout: smaller or closer data | types | on hold (Q11) | None. A layout that outside code sees is fixed. | Partial: the layout engine finds spare codes but keeps field order (F8) | M |
| M18 | Software prefetch: ahead of a stride | loops, target | `loop-opt`† | None. A prefetch reads no value. This proposal has no such instruction yet. | Missing | S |
| M19 | Alias facts: which accesses are independent | state, facts | `load-elimination` | Type tags, `noalias` and regions are trusted there. Coda proves disjoint intervals per access (F2). | Missing | M |
| M20 | Alignment: known low zero bits | types | `load-elimination` | LLVM reads `assume`. Coda reads the layout and the checked offset. | Partial: the layout engine computes it, no producer yet | S |
| M21 | Zeroing that nobody reads: moved or dropped | state | `store-and-copy-opt`† | None. A read of a byte that is not initialized is V610 or traps T7. | Missing | S |

## 2. Loops

| # | Optimization | Needs | Owner | Assumption and its replacement | Upstream | Size |
| --- | --- | --- | --- | --- | --- | --- |
| L1 | Loop form and trip count: one entry, one latch, a known count | SSA, loops | `loop-opt`† | LLVM reads counts from `nsw`, and assumes progress under `mustprogress`. Coda reads them from `fin n`, a range or a termination measure (F13). | Missing | M |
| L2 | Invariant code out of a loop: values, then loads | loops, state | `loop-opt`† | LLVM hoists a load that is marked `dereferenceable`. Coda needs the origin live and initialized at the loop entry. | Missing | S |
| L3 | Code into colder paths: the opposite direction | loops | `loop-opt`† | None. Fixed guesses stand in until there is a profile. | Missing | S |
| L4 | Fewer and cheaper counters: strength reduction, exit test on another counter | loops, target | `loop-opt`† | LLVM drops or proves `nsw` on the new counter. Coda proves that the new counter visits each address once. | Missing | M |
| L5 | Unrolling: full, partial, with jam | loops | `loop-opt`† | None. | Missing | M |
| L6 | Peeling: first or last steps apart | loops | `loop-opt`† | None. | Missing | S |
| L7 | Unswitching: an invariant test outside, two loops inside | loops | `loop-opt`† | LLVM freezes the condition because it may be `poison`. Not needed in Coda. | Missing | S |
| L8 | Loops without results: deleted | loops, summary | `loop-opt`† | LLVM deletes a loop that may run forever if it is marked `mustprogress`. Coda deletes only a loop that is certified to end (F13). | Missing | S |
| L9 | Fusion: one loop for several passes | loops, state, arrays | `loop-opt`† | None. Dependences decide. Lyren fuses earlier, on iterators (F10). | Partial: the word traversals pull one item at a time | M |
| L10 | Distribution and split bounds: several loops for one | loops, state, arrays | `loop-opt`† | LLVM may add an overlap test. Loans remove most of them (F2). | Missing | M |
| L11 | Interchange and flattening: order and number of nested loops | loops, state, arrays | `loop-opt`† | Flattening needs `n * m` not to wrap. LLVM widens the counter or tests it. Coda can also take a lemma (F5). | Missing | M |
| L12 | Tiling and packing: blocks that fit a cache | loops, state, arrays, target | `loop-opt`† | None. | Missing | L |
| L13 | Loop idioms: fill, copy, search, count | loops, state | `loop-opt`† | None. | Missing | S |
| L14 | Two loops behind an overlap test: the fast copy knows more | loops, state | `loop-opt`† | The test is real, so nothing is assumed. In Coda the fast copy receives the interval that the test proved. | Missing | M |

## 3. Vectors and parallel work

| # | Optimization | Needs | Owner | Assumption and its replacement | Upstream | Size |
| --- | --- | --- | --- | --- | --- | --- |
| V1 | Vector loops: reductions, tails, early exits | loops, state, arrays, target | `vectorize`† | LLVM tests overlap at run time and regroups floats under a flag. Coda uses loans (F2) and laws (F11), keeps the order of floats and never reads past the last element. | Missing | L |
| V2 | Vectors from straight lines: equal operations side by side | SSA, state, target | `vectorize`† | As above for the loads. | Missing | M |
| V3 | Interleaved and complex data: one shuffle for several fields | loops, state, arrays, target | `vectorize`† | Gaps between the fields may be padding that holds no value. They must not be written. | Missing | M |
| V4 | Masks, reductions, missing vector types: lowered for the target | types, target | `vectorize`† | None. | Missing | M |
| V5 | Vector mathematics: a library call per lane group | types, target | `vectorize`† | The library may round differently. Coda needs the result that the numeric profile fixes. | Missing | M |
| V6 | Matrix operations: blocks of vector code | loops, state, arrays, target | `vectorize`† | None for the layout. A float sum keeps its order. | Missing | L |
| V7 | Parallel loops: found by the compiler | loops, state, arrays, summary | on hold (Q1) | OpenMP takes independence from the programmer. Rows and loans prove it (F7), but the specification wants explicit tasks, see Q1. | Missing | L |
| V8 | Loops over sparse data: only stored elements | – | – | None. | No subject: Lyren has no sparse type | – |
| V9 | Kernels for a device: split, fuse, fewer barriers | – | – | None. | No subject: there is no GPU target | – |
| V10 | Loop hardware: counted branch instructions | – | – | None. | No subject: LLVM asks for it on Arm and PowerPC, not on x86-64, AArch64 or Wasm | – |

## 4. Contract in this proposal

**The present contract refuses a rewrite that removes an allocation.** The
[origin injection](15-validation.md#12-origin-injection) forbids a pass to drop
a live source origin, and to create an origin that is not an image. M1 turns a
stack slot into a value and M2 splits an aggregate, so both violate it. Before
`sroa-and-slot-reuse`† can be adopted, chapter 15 needs a condition that takes
origins without an observer out of the domain of the injection.

These requirements cover the other rows.

- **Checks stay (M6).** A load is checked. It goes only when T4 to T9 are
  shown not to happen (O-LOAD-4). An earlier access to the same range that
  succeeded is such evidence.
- **Reuse inside one provider (M10, M11, F1).** A slot is reused only for the
  same provider (Q13). A request disappears only where the Lyren specification
  promises [direct construction][placement] (Q9).
- **Independence from loans (M7, M16, L10, V1).** `state_split` and
  `cert_disjoint` give the disjoint intervals that replace an overlap test at
  run time. `load-elimination` does not cross a split or a merge (O-LOAD-3),
  so forwarding across one needs a wider contract.
- **Termination (L8).** A loop can go if the row of its body has no
  `diverge`. Without a proof of that row it stays. A loop that never ends is an
  observable behavior.
- **Vectors (V1–V6).** Lanes and strict floats keep their order (O-FEAT-9).
  No load passes the last element.
- **Modules with a collector.** Barriers, roots and safepoints stay (O-FEAT-7).

The examples are fragments without a module or a function around them.

### 4.1 A load forwarded under a split state (M6)

`%sa` and `%sb` come from one `state_split`. The store to `%q` uses `%sb`.

```text
%c = cert_disjoint %p, %len, %q, %len
%sa, %sb = state_split %s0, %c
%v1, %sa1 = load i32, %p, align 4, state %sa
%sb1 = store i32, %x, %q, align 4, state %sb
%v2, %sa2 = load i32, %p, align 4, state %sa1
%s1 = state_merge %sa2, %sb1
```

The loads have the same origin, range and type, and no write is on the chain
of `%sa`. `load-elimination` replaces `%v2` by `%v1` and uses of `%sa2` by
`%sa1`. The second load cannot trap, since the first one succeeded on the same
range. The verifier sees that the store is on another chain, so no overlap test
runs.

### 4.2 A loop without a result (L8)

A loop without state whose result is unused still stays if the effect row of
its function contains `diverge`. `loop-opt`† may delete it only if the verifier
can recheck that it ends, for example by a counter of type `fin<N>` that grows
in each step. That rule is not specified.

### 4.3 A vector loop and its tail (V1)

The main loop handles 16 bytes at a time in a 128-bit register, and a second
loop handles the rest one element at a time. The main loop runs while at least
16 bytes are left, so it issues no load past the last element.

[memory]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/coda/optimizations/memory.md
[loops]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/coda/optimizations/loops.md
[placement]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/.x/spec/25-placement.md#destination-passing
