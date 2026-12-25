# Effects and concurrency

[← 11-state-03](11-state-03.md) · [Contents](README.md) · [12-effects-02 →](12-effects-02.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 1 of 5

This chapter continues in the following files.

- [12 · 7. Memory profiles](12-effects-02.md)
- [12 · 12. Examples](12-effects-03.md)
- [12 · 15. Threads, thread-local storage, channels, and blocking](12-effects-04.md)
- [12 · 21. Exceptions and unwinding](12-effects-05.md)

Status: normative for Wire v1. This file fixes the effect tokens, the
function effect rules, atomic operations and orderings, fences, volatile
and MMIO behavior, external trace, sync declarations, memory profiles,
resource contracts, concurrent split and merge, and the ownership and
resource boundary. It also fixes the complete v1 effect system: general
effect rows and effect polymorphism, threads and thread-local storage,
channels and blocking, async and futures with cancellation, effect
handlers and one-shot continuations, recoverable failure and attempt,
state regions, garbage collection, exceptions and unwinding, dynamic
linking, core debug, and runtime feature dispatch. It uses the names,
types, instructions, effects, trap codes, verifier error codes, targets,
and limits fixed by
`../36-registry.md`. The memory facts are defined in `memory-model.md`.
The state token and linearity rules are defined in
`state-tokens-and-linearity.md`. The instruction reference is in
`instructions-memory.md`. The pass obligations are in
`../semantics.md` and `../15-validation.md`.

## 1. Scope

Coda separates two kinds of effect:

- a **state effect** is an effect that consumes the state token and
  changes or observes memory, allocation, synchronization, atomics,
  volatile or device storage, the external boundary, the trace, the
  handler stack, thread or task progress, a state region, the collector,
  or a dynamic loader;
- a **control effect** is an effect on control flow: `trap` and `diverge`.
  With the v1 feature set, `fail` (recoverable failure) and `throw`
  (exception unwinding) are also control effects.

The effect set of a function is a declared contract. The verifier checks
that the declaration is a superset of every instruction and call effect in
the body. The memory profile is a module contract that fixes which
effects are allowed and how interthread visibility is interpreted. A sync
declaration is an external synchronization assumption. A resource
contract is a function attribute that bounds allocation, stack, work, and
suspension quantities.

This file also fixes the boundary between a source frontend and Coda.
Ownership, borrowing, and source-language linearity are frontend concerns.
Coda enforces runtime state, access authority, trap order, and resource
limits (ADR-035). The Coda state token orders effects; it is not an
object-ownership token. The Coda `cert` token proves disjointness; it is
not an ownership token.

### 1.1 Module feature requirements

The module feature set is the closed set fixed by the master ledger and
`17-wire.md`. A feature is required when the module uses a
construct in its row:

| Feature | Required when the module uses |
| --- | --- |
| `coda.v1.core` | always; every module requires this feature |
| `coda.v1.memory` | `ptr<AS>`, any pointer instruction, `state`, any state effect, any memory instruction, any global, `trace`, or `cert_disjoint` |
| `coda.v1.atomics` | `atomic_load`, `atomic_store`, `atomic_rmw`, `cmpxchg`, or `fence` |
| `coda.v1.sync` | any `sync` declaration, `state_split`, `state_split_sync`, or `state_merge` |
| `coda.v1.cert` | `cert`, `cert_disjoint`, or `state_split` |
| `coda.v1.fnptr` | `fn` type, function reference, `addr_of` of a function, `call_indirect`, or `tailcall_indirect` |
| `coda.v1.simd` | any `vector<T, N>` or `mask<N>` type or any vector or mask instruction |
| `coda.v1.wideint` | `int<N>` or `uint<N>` with `N` outside the closed `8`/`16`/`32`/`64`/`128` set or any instruction on such a type |
| `coda.v1.f128` | `f128` or any `f128` operation |
| `coda.v1.fin` | `fin<N>`, `range<T, L, H>`, `range_from_int`, or `range_to_int` |
| `coda.v1.threads` | `thread_spawn`, `thread_join`, `thread_await`, `thread_race`, `thread_detach`, `thread_yield`, `blocking_point`, a thread handle, or the `blocking` effect |
| `coda.v1.tls` | a `ptr<6>` type, a thread-local access, a `thread_local` declaration, `tls_get`, or `tls_set` |
| `coda.v1.channels` | a `channel<T>` type, `channel_new`, `channel_send`, `channel_try_send`, `channel_recv`, `channel_try_recv`, or `channel_close` |
| `coda.v1.async` | a `future` or `task` type, `future_new`, `future_poll`, `future_take`, `future_submit`, `future_waker`, `wake`, `future_cancel`, `future_drop`, `task_await`, `task_cancel`, `task_drop`, `suspend`, `cancel_checkpoint`, or the `async` effect |
| `coda.v1.handlers` | a `handler` or `cont` type, `handler_new`, `handler_install`, `handler_remove`, `perform`, `resume`, `abort`, or the `handler` effect |
| `coda.v1.effect_rows` | an effect row with a row variable or allowance, a declared `effect` operation, or a parameterized operation item |
| `coda.v1.gc` | a `gc<AS>` type, `gc_alloc`, `gc_root`, `gc_unroot`, `gc_barrier`, `gc_collect`, `gc_safepoint`, or the `gc` effect |
| `coda.v1.fail` | `fail`, `try`, `alloc_try`, a failure handler, or the `fail` effect |
| `coda.v1.state_regions` | a `region` declaration, a `region<@r>` type, `region_create`, `region_split`, `region_merge`, `region_join`, or the `region` effect |
| `coda.v1.exceptions` | an `exception` declaration, an `exception` type, `throw`, `try_exc`, `landingpad`, `resume_unwind`, `exception_tag`, `exception_payload`, or the `throw` effect |
| `coda.v1.dynamic` | a dynamic import or export, `dynamic_load`, `dynamic_resolve`, `dynamic_unload`, or the `dynamic` effect |
| `coda.v1.niche` | an `enum niche` type or a niche layout |
| `coda.v1.fastmath` | a fast-math attribute |
| `coda.v1.debug` | a core debug record |
| `coda.v1.board` | a board, Thumb, or AAPCS32 target profile |
| `coda.v1.component` | a Wasm Component, WIT world, or Canonical ABI profile |
| `coda.v1.mutable_views` | `mut slice<T>` or `mut span` |
| `coda.v1.feature_dispatch` | `feature_test`, a `requires` attribute, a dispatch table, or a per-function feature variant |
| `coda.v1.arena` | an `alloc` with kind `arena` or a stack/arena scope lowering |
| `coda.v1.collections` | a `slice<T>`, `mut slice<T>`, `span`, `mut span`, `owned_span`, `vec<T>`, or `tuple<...>` type or any of their instructions |

`state_split` requires `coda.v1.sync`, `coda.v1.cert`, and `coda.v1.memory`;
`state_split_sync` and `state_merge` require `coda.v1.sync` and
`coda.v1.memory`; `cert_disjoint` requires `coda.v1.cert` and
`coda.v1.memory`. A module that uses a construct without declaring its feature
is rejected with V116.
Declaring address space 6 in the target descriptor does not by itself require
`coda.v1.tls`; a `ptr<6>` type, a thread-local access, a `thread_local`
declaration, `tls_get`, or `tls_set` does.

## 2. Effect tokens

The effect token set is closed:

| Effect | Kind | Meaning |
| --- | --- | --- |
| `read` | state | reads memory |
| `write` | state | writes memory |
| `alloc` | state | creates an allocation |
| `free` | state | destroys an allocation |
| `external` | state | calls an external function or observes an external boundary |
| `sync` | state | synchronizes or splits or merges state |
| `atomic` | state | performs an atomic operation or fence |
| `volatile` | state | performs a volatile operation |
| `mmio` | state | performs a memory-mapped device operation |
| `trace` | state | emits an external trace event |
| `blocking` | state | may block the executing thread |
| `async` | state | suspends, resumes, polls, wakes, or cancels a task or future |
| `gc` | state | creates, roots, barriers, or collects a garbage-collected origin |
| `region` | state | uses, splits, merges, or joins a state region token |
| `dynamic` | state | resolves, loads, or unloads a dynamic symbol or library |
| `handler` | state | installs, removes, performs, resumes, or aborts an effect handler |
| `trap` | control | can trap |
| `diverge` | control | can diverge or not return |
| `fail` | control | can raise a recoverable failure |
| `throw` | control | can raise an exception and unwind |

The terminology is fixed:

- **state-pure**: the effect set contains no state effect. It may contain
  `trap`, `diverge`, `fail`, and `throw`.
- **total**: the effect set contains none of `trap`, `diverge`, `fail`,
  and `throw`.
- **pure**: the effect set is empty.

A pure function is state-pure and total. A state-pure function may trap or
diverge, fail, or throw. A total function may have state effects. The terms
describe the declared effect set. T19 (`stack_overflow`) and T20
(`fuel_exhausted`) are run-contract traps and are not effect tokens; a pure
or total function has no `trap` effect, but a run contract can still stop
its execution with T19 or T20.
The effect set describes the program's declared control effects; the run
contract describes the bounded execution environment. Coda's `total` and
`pure` are properties of the declared effect set. The `trap` effect is
syntactic: an instruction with a non-empty Traps column contributes `trap`
even when the verifier proves the trap unreachable. A Lyren total or pure
function can therefore lower to a Coda function whose declared effect set
contains `trap`. Coda does not prove source total/pure; the adapter's
validation record carries that claim. A function with one or more
non-region state effects has exactly one `state` parameter (first) and
exactly one `state` result (last). A function with region effects has a
`region<@r>` parameter and result for each region effect (section 19); a
function with only region state effects has the region tokens as its state
tokens. A function with no state effect has no `state` parameter and no
`state` result. A call to a function with state effects consumes one state
operand and produces one state result, plus the region tokens of a callee
with region effects. A call to a state-pure function consumes no state and
produces no state result.

The effect of an instruction is fixed by its opcode and attributes. The
table lists the state effects and the control effects separately.

| Instruction | State effects | Control effects |
| --- | --- | --- |
| `const`, `addr_of`, `select`, `bitcast` | none | none |
| integer, float, bit, comparison, and conversion instructions whose Traps column is empty | none | none |
| `udiv`, `sdiv`, `urem`, `srem`, `shl`, `lshr` and `ashr` on a range type, `fptoui`, `fptosi`, `addrspacecast`, `ptr_add`, `ptr_sub`, `ptr_diff` | none | `trap` |
| `struct_make`, `struct_extract`, `struct_insert`, `array_make`, `array_extract`, `array_insert`, `enum_make`, `enum_tag` | none | none |
| `enum_payload` | none | `trap` |
| `call` | the callee's state effects | the callee's control effects |
| `call_indirect` | the callee's state effects | the callee's control effects, and `trap` (T13, T8) |
| `alloc` | `alloc` | `trap` |
| `free` | `free` | `trap` |
| `load` | `read`, plus `volatile` and `mmio` when set | `trap` |
| `store` | `write`, plus `volatile` and `mmio` when set | `trap` |
| `copy` | `read`, `write` | `trap` |
| `fill` | `write` | `trap` |
| `atomic_load` | `atomic`, `read` | `trap` |
| `atomic_store` | `atomic`, `write` | `trap` |
| `atomic_rmw` | `atomic`, `read`, `write` | `trap` |
| `cmpxchg` | `atomic`, `read`, `write` | `trap` |
| `fence` | `atomic`, `sync` | none |
| `trace` | `trace` | none |
| `cert_disjoint` | none | none |
| `state_split` | `sync` | none |
| `state_split_sync` | `sync` | `trap` |
| `state_merge` | `sync` | `trap` |
| `br`, `jmp`, `switch`, `return` | none | none |
| `trap`, `unreachable` | none | `trap` |
| `diverge` | none | `diverge` |
| `tailcall` | the callee's state effects | the callee's control effects |
| `tailcall_indirect` | the callee's state effects | the callee's control effects, and `trap` (T8, T13) |
| `alloc_try` | `alloc` | `trap` |
| `tls_get` | `read` | `trap` |
| `tls_set` | `write` | `trap` |
| `gc_alloc` | `alloc`, `gc` | `trap` |
| `gc_root`, `gc_unroot` | `gc` | `trap` |
| `gc_barrier` | `gc` | `trap` |
| `gc_collect`, `gc_safepoint` | `gc` | none |
| `region_create` | `region` | `trap` |
| `region_join` | `region` | `trap` |
| `region_split`, `region_merge` | `region`, `sync` | `trap` |
| `thread_spawn` | `sync`, `alloc` | `trap` |
| `thread_join` | `sync`, `blocking`, and the child's state effects | the child's control effects and `trap` |
| `thread_await` | `sync`, `blocking`, `async`, and the child's state effects | the child's control effects and `trap` |
| `thread_race` | `sync`, `blocking`, and both children's state effects | both children's control effects and `trap` |
| `thread_detach` | `sync` | `trap` |
| `thread_yield` | `sync` | none |
| `blocking_point` | `blocking` | none |
| `channel_new` | `alloc`, `sync` | `trap` |
| `channel_send`, `channel_recv` | `sync`, `blocking` | `trap` |
| `channel_try_send`, `channel_try_recv`, `channel_close` | `sync` | `trap` |
| `future_new` | `alloc`, `async` | `trap` |
| `future_poll` | `async`, plus the body's state effects | the body's control effects and `trap` |
| `future_take`, `future_cancel`, `future_drop` | `async` | `trap` |
| `future_waker`, `wake` | `async` | none |
| `future_submit` | `async`, `sync`, `alloc` | `trap` |
| `task_await`, `task_cancel`, `task_drop` | `async`, `blocking` for `task_await`, plus the task's state effects | the task's control effects and `trap` |
| `suspend`, `cancel_checkpoint` | `async` | none |
| `handler_new` | none | none |
| `handler_install` | `handler` | none |
| `handler_remove` | `handler` | the cleanup's control effects |
| `resume`, `abort` | `handler` | `trap` |
| `perform` | `handler`, plus the performed operation item | `trap` |
| `try` | the residual callee state effects and the handler state effects | the residual callee control effects and the handler control effects |
| `try_exc` | the residual callee state effects and the handler state effects | the residual callee control effects and the handler control effects |
| `landingpad` | none | none |
| `exception_tag`, `exception_payload` | none | `trap` |
| `dynamic_load`, `dynamic_resolve`, `dynamic_unload` | `dynamic`, `external` | `trap` |
| `feature_test` | none | none |
| `fail` (terminator) | none | `fail` |
| `throw` (terminator) | none | `throw` |
| `resume_unwind` (terminator) | none | `throw` |

A function's declared effect set must be a superset of the state effects
and control effects of every instruction and every call in its body. The
verifier reports V624 when the declaration does not cover an instruction
or call effect or when a required effect token is absent. A non-volatile,
non-MMIO effect token that the memory or target profile does not allow is
V625. An unknown or inconsistent token is V316. An inconsistent
combination is V628.

With `coda.v1.effect_rows`, the declared effect is a general row of
built-in tokens, parameterized operation items, and an optional tail
variable. The row's token image is the union of the token images of its
items. The verifier checks the token image against the body and the
profile, and checks the item row against the body, calls, handlers, and
allowances. A row that does not cover the body's items is V631; a
malformed row is V630; an allowance violation is V632. Section 14 defines
the row algebra and the relation between rows and runtime tokens.

Effect sets combine by union. Duplicate tokens are idempotent. A `trap`
effect and a `diverge` effect are independent. A function that can both
trap and diverge declares both. A function that returns normally on some
paths and diverges on others declares `diverge` and, if any path can trap,
declares `trap`. A state effect does not imply a control effect, and a
control effect does not imply a state effect. A function with a `read`
effect does not necessarily allocate. A function with an `alloc` effect
does not necessarily free. An effect is a possibility; a resource bound
is a quantity.

The `trap` control effect is contributed by every instruction whose Traps
column is non-empty and by the `trap` and `unreachable` terminators. The
`diverge` control effect is contributed only by the `diverge` terminator
and by a call or tail call to a callee that declares `diverge`. A call or
tail call to a callee that declares `trap` contributes `trap`. A function
may declare `trap` or `diverge` more widely than its body requires; the
verifier checks that the body's effects are covered by the declaration,
not that every declared token is reachable. A declared `diverge` may
therefore record a frontend termination-check result that the body does
not exhibit on every path. The `total` terminology refers to the declared
effect set, and T19 and T20 are run-contract traps outside that set.

The state token orders the effects of one path. The memory profile fixes
the cross-thread visibility and the allowed effects. A function effect
set is checked against the body and against the memory profile. An instruction whose non-volatile, non-MMIO effect is not allowed by the memory or target profile is rejected with V625; a volatile or MMIO access that the profile,
address space, or access type does not allow is rejected with V618. An
import whose effect the memory or target profile does not allow is rejected
with V625, or with V618 for `volatile` or `mmio`. The stage 7 V625 check
precedes the stage 8 V618 check.

## 3. Atomic operations

### 3.1 Memory model

Coda v1 uses the access-based interpretation of Rust atomics with the
C++20 draft N4861 rules for races, coherence, ordering, and fences, as
fixed by the Lyren memory model. There is no consume ordering and no
dependency ordering. Foreign object lifetime and alias rules are not
adopted by default. Loans, provenance, and initialization hold
independently of the atomic rules.

An execution records the thread, the sequenced-before edges, the live
origin, the byte interval, the operation, the ordering, the value, the
reads-from source, and the per-location modification order.
Initialization precedes sharing. Different threads include foreign
threads that access shared RAM. A potentially preempting interrupt is
treated as concurrent unless the board proves exclusion and ordering.

Happens-before is the transitive closure of sequencing and
synchronizes-with. The following events create synchronizes-with edges:

- a spawn publishes to the child entry;
- a child completion synchronizes with a successful observation of that
  completion by a join;
- an unlock publishes to the next acquisition of the same lock;
- a channel transfer publishes to the corresponding receive.

Scheduling, wall time, and volatile access alone add no happens-before
edge. A volatile access is observable and ordered by the state token, but
it is not a synchronization primitive.

Overlapping accesses conflict when at least one access writes. Lifetime
start, lifetime end, and storage reuse also conflict with overlapping
accesses. An access pair that is unordered by happens-before and conflicts
across threads, with at least one ordinary access, is a data race.
Conflicting unordered atomic accesses must cover exactly the same bytes.
Both conditions are invalid executions. Two reads, including a mixed
ordinary and atomic pair, introduce no race by themselves. A statically
known violation is rejected. A safe abstraction must exclude every such
execution. An unsafe boundary carries the remaining proof obligations. A
store is not widened into adjacent independently accessible storage.

Each atomic location has a total modification order consistent with
happens-before. A read-modify-write reads its immediate predecessor.
Reads respect write-read, read-read, read-write, and write-write
coherence. An acquire that reads a release, or a contiguous sequence of
read-modify-writes following that release, synchronizes with the head
release. A plain store breaks the sequence even when it is performed by
the same writer. Equal values alone do not establish reads-from.
Sequentially consistent operations and fences participate in a single
total order subject to the N4861 constraints, including when they are
mixed with weaker operations. A self-justifying value supported only by a
cycle of reads and dependent writes is forbidden. A visible store is not
speculated onto an untaken path.

### 3.2 Operations and orderings

The atomic operations are:

- `atomic_load`: an atomic read;
- `atomic_store`: an atomic write;
- `atomic_rmw` with `add`, `sub`, `and`, `or`, `xor`, `xchg`, `min`,
  `max`, `umin`, or `umax`: an atomic read-modify-write that returns the
  previous value;
- `cmpxchg`: an atomic compare-and-swap that returns the old value and a
  success flag;
- `fence`: a memory fence with no memory operand.

The allowed orderings are:

| Instruction | Allowed orderings |
| --- | --- |
| `atomic_load` | `relaxed`, `acquire`, `seq_cst` |
| `atomic_store` | `relaxed`, `release`, `seq_cst` |
| `atomic_rmw` | `relaxed`, `acquire`, `release`, `acq_rel`, `seq_cst` |
| `cmpxchg` success | `relaxed`, `acquire`, `release`, `acq_rel`, `seq_cst` |
| `cmpxchg` failure | `relaxed`, `acquire`, `seq_cst` |
| `fence` | `acquire`, `release`, `acq_rel`, `seq_cst` |

An invalid ordering is V619. The failure ordering of `cmpxchg` must be
allowed for failure and must not be stronger than the success ordering.
The valid success and failure pairs are:

| Success | Valid failure |
| --- | --- |
| `relaxed` | `relaxed` |
| `acquire` | `relaxed`, `acquire` |
| `release` | `relaxed` |
| `acq_rel` | `relaxed`, `acquire` |
| `seq_cst` | `relaxed`, `acquire`, `seq_cst` |

A relaxed access corresponds to a monotonic access. There is no unordered
access mode. The effect set of an atomic instruction includes `atomic`
even on a failed comparison and even for a relaxed read. A pure
conversion does not read a live atomic. An unused atomic result does not
justify removing the atomic event. Synchronization is not discarded
because the return value is unused.

`atomic_rmw` arithmetic wraps at the width of the type. `min`, `max`,
`umin`, and `umax` use the signed or unsigned interpretation named by the
operation. `xchg` returns the previous value and stores the replacement.
A pointer `xchg` preserves provenance. A pointer `cmpxchg` compares the
storage representation and preserves provenance of the returned old
pointer and the stored replacement.

`cmpxchg` is a strong compare-and-swap: it succeeds whenever the current
value compares equal to the expected value. It does not fail spuriously.
A source operation that permits spurious failure can be lowered to
`cmpxchg`; the resulting execution is a subset of the weak operation's
allowed executions. A source operation that requires spurious failure
behavior cannot assume it. No ABA protection is implied. A `cmpxchg`
success is one read-modify-write; a failure is a read only. The
instruction effect still includes `atomic`, `read`, and `write`.

`compare_exchange_weak` of [Lyren](https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/.x/spec/22-memory.md) may
fail although the values are equal, and a replay records such failures.
`cmpxchg` never produces one. A replay that contains one needs a model that
supplies it. Without that, a run shows only part of the permitted executions.

A fence orders memory operations according to its ordering. An acquire
fence pairs with a release operation. A release fence pairs with an
acquire operation. An `acq_rel` fence has both roles. A `seq_cst` fence
participates in the single total order of the sequentially consistent
profile. A fence has no memory operand and no state mutation beyond the
state result. A fence is an observable atomic event and is not removed.

### 3.3 Atomic types and availability

The atomic type set is `i8`, `i16`, `i32`, `i64`, `i128`, and `ptr<AS>`
for `atomic_load`, `atomic_store`, and `cmpxchg`. For `atomic_rmw`, `add`,
`sub`, `and`, `or`, `xor`, `min`, `max`, `umin`, and `umax` operate on
`i8`, `i16`, `i32`, `i64`, and `i128`; `xchg` operates on those integer
types and on `ptr<AS>`. An invalid type is V620. An invalid operation is
V621. All atomic operations require an address aligned to the access size
and to the target atomic alignment. A misaligned atomic access traps with
T5; another atomic violation traps with T14.

Atomic availability is resolved at specialization by the target, the
address space, the width, the alignment, the operation, and the progress
guarantee. A core atomic operation requires a lock-free implementation on
the selected target. A target that cannot provide a lock-free
implementation reports the operation as unsupported with V706 or V620;
the module must not lower a device register to a RAM atomic.

A separately selected critical-section provider must prove exclusion
across all participating cores and interrupts, restoration on every exit,
and compiler and device ordering. A critical-section provider cannot
advertise lock freedom. A retry loop gives no hard latency bound. DMA and
MMIO require an explicit device contract that states visibility and cache
maintenance. A device register is not lowered to a RAM atomic.

Foreign atomic sharing requires matching layout, alignment, access width,
lifetime, ordering semantics, and synchronization domain. An exported
access function is preferred to exposing a foreign atomic object. An
unverified direct sharing is rejected. A C-layout declaration alone
proves none of these conditions. Coda preserves observable executions and
progress obligations through inlining and linking. It does not introduce
a race, infer immutability from a shared cell, or discard synchronization
from an unused return value.

## 4. Volatile and MMIO

### 4.1 Volatile

A `load` or `store` may carry the `volatile` attribute. The instruction
then has the `volatile` effect in addition to `read` or `write`. The
access requires the `volatile` authority. The module's memory profile must
set `allow_volatile` to true. A volatile access in a profile that does
not allow it is rejected with V618. An invalid attribute is also V618.
A volatile access fault traps with T16.

A volatile access is observable. It is not removed, merged, split,
duplicated, or reordered across another volatile access or across another
observable event. An unused volatile load still executes. A volatile
store still executes. A volatile access does not add a happens-before
edge. A volatile access does not grant permission, atomicity, or
synchronization. The memory profile and the target contract determine the
ordering and the observable behavior.

### 4.2 MMIO

A `load` or `store` may carry the `mmio` attribute. The access requires:

- address space 7, the device address space;
- the `mmio` authority;
- the module's `allow_mmio` flag;
- a target device contract that states the legal width, the access
  direction, the alignment, the ordering, and the cache maintenance;
- the `mmio` effect in the function's effect set.

An access in address space 7 that lacks the `mmio` and `volatile` attribute
is rejected with V618 when the profile allows address space 7; a profile
that does not allow address space 7 is rejected with V607, which is the
first failure in stage 8. An MMIO access with the attribute in an address
space other than 7 is rejected with V618; when the address space itself is
not allowed for the operation, the stage 8 V607 check is the first failure.
An ordinary RAM pointer with the same
numeric address is not a substitute for a device mapping. A volatile
access alone does not grant `mmio` authority, atomicity, or
synchronization. An MMIO access fault traps with T16. A device register is
not lowered to a RAM atomic. The device contract is an external
assumption; a violation voids the guarantee at that boundary.

The `volatile` and `mmio` attributes may both be present. The effect set
then includes `read` or `write`, `volatile`, and `mmio`. The verifier
checks both permissions and both profile flags. The runtime check order
is the access check order of `memory-model.md` with the volatile and MMIO
checks after the authority check and before the value check.

## 5. External trace

A `trace` instruction emits an external trace event with an unsigned
32-bit event identifier. It has the `trace` effect and consumes and
produces the state token. It has no memory operand and no memory mutation.
The event is ordered by the state token relative to the other effects on
the path. The event is observable and is not removed by dead-code
elimination. The event is not a function call and does not imply the
`external` effect. An `external` effect is a call to an external function
or an observation of an external boundary. A trace event is a separate
observable boundary.

The verifier checks that the event identifier is an unsigned 32-bit
literal and that the target and memory profile support external trace.
A malformed event or an unsupported trace is V626. A freestanding target
that does not provide a trace sink rejects the module with V626 or V706.
A target that cannot emit the event must not drop it. The reference
interpreter records the trace prefix set in the state. Translation
validation preserves the trace events and their order.

An external function call has the `external` effect. The verifier checks
the import signature and effect set. An import with an unsupported effect
is rejected with V625, or with V618 for `volatile` or `mmio`. The stage 7
V625 check precedes the stage 8 V618 check. The state is consumed and
returned; the
verifier does not assume that the external call leaves memory unchanged.
An external call may observe or mutate memory, allocate, free, or
synchronize according to its declared effects. An external call with a
narrower effect declaration is trusted only to the extent of that
declaration; a violation voids the guarantee at the boundary.

## 6. Sync declarations

A sync declaration has the form:

```
sync @name {
  kind <kind>
  ordering <ordering>
  scope <scope>
}
```

The closed `kind` set is `mutex`, `rwlock`, `semaphore`, `atomic`, and
`external`. The closed `ordering` set is `relaxed`, `acquire`, `release`,
`acq_rel`, and `seq_cst`. The closed `scope` set is `thread`, `process`,
and `device`.

A sync declaration is an external synchronization assumption. The
verifier checks its syntax, kind, ordering, and scope, and records it in
the module contract. The verifier does not prove that the implementation
of the named protocol is correct. A `state_split_sync` using the sync
symbol inherits that assumption. The assumption is part of the
translation-validation record.

The verifier checks:

- the declaration name is unique and matches the identifier rule;
  otherwise V200, V201, or V217;
- the kind is one of the five names; otherwise V216;
- the ordering is one of the five orderings; otherwise V216 or V317;
- the scope is one of the three scopes; otherwise V216;
- the declaration's scope does not exceed the module's `thread_scope`;
  otherwise V623;
- the memory profile allows synchronization; otherwise V625;
- a declaration of kind `atomic` is compatible with the target's atomic
  support and the profile's `allow_atomics`; otherwise V623 or V706;
- a declaration of kind `external` is compatible with the target's
  external boundary; otherwise V623 or V706.

A sync declaration with kind `atomic` may name a target atomic provider.
A provider that implements core operations with a lock-free algorithm can
be used for atomic instructions. A provider that uses a critical section
cannot advertise lock freedom; its progress guarantee is reported as
unsupported. A retry loop gives no hard latency bound. A declaration with
kind `external` names an external synchronization protocol whose
implementation is outside the verifier's trust boundary. The verifier
checks the declaration and records the assumption; it does not inspect
the external implementation.

The reference interpreter models a minimal synchronization protocol for
each declaration kind, such as matching acquire and release pairs for a
mutex-like declaration. A violation of that modeled protocol traps with
T15. A run that depends on a protocol the interpreter does not model is
`Inconclusive(unsupported_model)`, not a trap and not a successful
execution. The verifier does not prove that the implementation of the
named protocol is correct; the modeled protocol is only the interpreter's
checkable fragment of the external assumption.

The trust boundary is:

- **Inside the boundary:** the Coda module, its state tokens, its
  certificates, its declared effects, its memory profile, its sync
  declarations, and its resource contracts.
- **Outside the boundary:** the implementation of the named protocol, the
  scheduler, the target's atomic instructions, the platform's memory
  consistency, the device contract, and the external environment.
- **The assumption:** the named protocol provides the declared exclusion
  and ordering for its declared scope. A violation voids the guarantee at
  that boundary. The verifier does not infer the assumption from a
  C-layout declaration, a comment, a test, or a passed interpreter run.

The module's memory profile and sync declarations are part of the module
identity and every cache key. A change to a sync declaration invalidates
a cached result that depends on it. A verification failure caused by a
sync declaration is reported before execution and has no execution trace.
