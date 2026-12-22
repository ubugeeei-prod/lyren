# Memory model 1

[21 · Effects, resources and concurrency](21-resources.md) · [Contents](README.md) · [23 · Addresses and access authority](23-provenance.md)

## Executions

Use the access-based interpretation of [Rust atomics](https://doc.rust-lang.org/std/sync/atomic/)
with the C++20 draft N4861 rules for [races and coherence](https://timsong-cpp.github.io/cppwp/n4861/intro.races),
[ordering](https://timsong-cpp.github.io/cppwp/n4861/atomics.order) and
[fences](https://timsong-cpp.github.io/cppwp/n4861/atomics.fences).
Use those relations on Lyren events with the following bindings.
No consume or dependency ordering. No blanket adoption of foreign object
lifetimes or alias rules. [Loans](18-interfaces.md), [provenance](23-provenance.md)
and initialization must hold independently.

An execution records thread, sequenced-before edges, live origin, byte
interval, operation, order, value, reads-from source and per-location
modification order. Initialization precedes sharing. Different threads
include foreign threads accessing shared RAM. Treat potentially preempting
interrupts as concurrent unless the board proves exclusion and ordering.
Happens-before is the transitive closure of sequencing and synchronizes-with.
Spawn publishes to child entry. Child completion synchronizes with successful
observation of completion by join. Unlock publishes to the next acquisition
of that lock. Channel transfer publishes to the corresponding receive.
Scheduling, wall time and volatile access alone add no such edges.

Overlapping accesses conflict if at least one writes. Lifetime start,
end and storage reuse also conflict with overlapping accesses. Unordered
by happens-before, a cross-thread conflict with any ordinary access is
a data race. Conflicting unordered atomic accesses
must cover exactly the same bytes. Both violations are invalid executions
under [checked execution](30-execution.md). Two reads,
including a mixed ordinary and atomic pair, introduce no race by themselves.
Reject statically known violations. Safe abstractions must exclude every
such execution. An unsafe boundary carries the remaining proof obligations.
Do not widen a store into adjacent independently accessible storage.

Each atomic location has a total modification order consistent with
happens-before. An RMW reads its immediate predecessor. Reads respect
write-read, read-read, read-write and write-write coherence. An acquire
reading a release or its contiguous sequence of following RMWs synchronizes
with the head release. A plain store, even by the same writer, breaks the
sequence. Equal values alone do not establish reads-from. Sequentially
consistent operations and fences participate in a single total order
subject to N4861 constraints, including when mixed with weaker operations.
Forbid self-justifying values supported only by a cycle of reads and
dependent writes. Never speculate a visible store onto an untaken path.

## Operations

Use env.core.sync.atomic, available through the standard facade. Follow
[Zig's typed operations](https://ziglang.org/documentation/0.15.2/#Atomics)
with ordinary inferred type arguments and comptime order arguments.
No runtime order dispatch or new keyword. An explicit match may choose
between specialized calls. Use one spelling per order. relaxed corresponds
to Zig monotonic. There is no unordered access mode. Effects include sync
even on a failed comparison or a relaxed read. No pure conversion may read
a live atomic. Profile 1 supports naturally aligned 8, 16, 32 and 64 bit
integer cells where the target provides the operation. Alignment must
also meet the target atomic requirement. Expose pointer operations only
with certified provenance-preserving lowering. No arithmetic on pointer
cells or implicit reinterpretation of an aggregate.

| Operation | Legal orders |
| --- | --- |
| load | relaxed, acquire, seq_cst |
| store | relaxed, release, seq_cst |
| swap, fetch_add, fetch_sub, fetch_and, fetch_or, fetch_xor, fetch_min, fetch_max | all five |
| fence | acquire, release, acq_rel, seq_cst |

Swap and fetch return the previous value. Arithmetic wraps at the cell
width. Min and max use the declared signedness. RMW acquire orders the
read half, release the write half, acq_rel both. A fence requires the
corresponding atomic communication specified by N4861 to publish data.

Comparison uses storage identity of the supported scalar, independent of
overloaded equality. compare_exchange and compare_exchange_weak take the
cell, expected, desired, success order and failure order. Return the old
value tagged success or failure. Success is one RMW. Failure reads only.
Only weak may fail on equality. No ABA protection is implied. Use this
portable subset even if a backend accepts stronger failure orders.

| Success | Valid failure |
| --- | --- |
| relaxed | relaxed |
| acquire | relaxed, acquire |
| release | relaxed |
| acq_rel | relaxed, acquire |
| seq_cst | relaxed, acquire, seq_cst |

## Authority and targets

A shared atomic loan authorizes atomic operations on its cell only.
Ordinary mutation needs exclusive access after all overlapping uses end.
An acquire can import an invariant only through a checked protocol tying
the observed publication to that invariant. Repeated readers cannot
duplicate linear ownership. In particular, a flag cannot protect a second
write to a published ordinary payload until readers relinquish access.

Resolve availability by target, address space, width, alignment, operation
and progress guarantee at specialization. Require a lock-free implementation
for core operations. Report unsupported otherwise. A separately selected
critical section provider must prove exclusion across all participating
cores and interrupts, restoration on exits and compiler and device ordering.
It cannot advertise lock freedom. A retry loop gives no hard latency bound.
Never lower a device register to a RAM atomic. DMA and MMIO need an explicit
[board contract](36-freestanding.md) including visibility and cache maintenance.

Foreign atomic sharing requires matching layout, alignment, access width,
lifetime, ordering semantics and synchronization domain. Prefer exported
access functions over exposing foreign atomic objects. Reject unverified
direct sharing. A C-layout declaration alone proves none of these.
Coda must preserve observable executions and progress obligations through
inlining and linking. Do not introduce races, infer immutability from a
shared cell or discard synchronization from an unused return value.

[Scenarios](../tests/memory.jsonl) distinguish permitted outcomes, forbidden
outcomes, invalid executions and static rejection. An allowed outcome need
not occur on every CPU. Test forbidden outcomes by model enumeration.
Hardware stress tests supplement this check.
