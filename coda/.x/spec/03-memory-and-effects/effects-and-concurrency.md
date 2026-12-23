# Effects and concurrency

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
`../MASTER-LEDGER.md`. The memory facts are defined in `memory-model.md`.
The state token and linearity rules are defined in
`state-tokens-and-linearity.md`. The instruction reference is in
`instructions-memory.md`. The pass obligations are in
`../semantics.md` and `../04-verification/translation-validation.md`.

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
`02-ir-v1/wire-format.md`. A feature is required when the module uses a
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
| `udiv`, `sdiv`, `urem`, `srem`, `shl`, `lshr`, `ashr`, `fptoui`, `fptosi`, `addrspacecast`, `ptr_add`, `ptr_sub`, `ptr_diff` | none | `trap` |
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

## 7. Memory profiles

A module contains exactly one memory profile:

```
memory_profile @single_thread {
  model single_thread
  allow_atomics false
  allow_mmio false
  allow_volatile false
  thread_scope thread
}
```

The closed model set is:

| Model | Meaning |
| --- | --- |
| `single_thread` | no interthread visibility; atomics, sync split and merge, and MMIO are rejected |
| `release_acquire` | explicit acquire and release orderings; atomics allowed; no `seq_cst` requirement |
| `sequentially_consistent` | all atomics and fences are sequentially consistent |
| `device` | device and MMIO ordering; volatile and MMIO allowed |

`allow_atomics`, `allow_mmio`, and `allow_volatile` are booleans.
`thread_scope` is `thread`, `process`, or `device`. An instruction whose non-volatile, non-MMIO effect is not allowed by the memory or target profile is rejected with V625. A volatile or MMIO access that the profile, address space, or access
type does not allow is rejected with V618.
The `atomic` and `volatile` permission atoms granted to ordinary
allocations do not by themselves permit the `atomic` or `volatile`
effects; `allow_atomics` and `allow_volatile` still control the effect
permission.

The model constrains the flags and the scope:

- `single_thread` requires `allow_atomics` false, `allow_mmio` false,
  `allow_volatile` false, and `thread_scope` `thread`. Any instruction
  with an `atomic`, `sync`, `volatile`, or `mmio` effect is rejected.
  A profile that contradicts these requirements is V628.
- `release_acquire` requires `allow_atomics` true when the module uses an
  atomic instruction. It permits the orderings of the atomic table. It
  does not require `seq_cst`. It may set `allow_volatile` or `allow_mmio`
  true only when the corresponding effects are declared and the target
  supports them. Its `thread_scope` is `thread` or `process`. A scope that
  exceeds the target or operating environment is V623 or V706.
- `sequentially_consistent` requires `allow_atomics` true when the module
  uses an atomic instruction. Every atomic operation and fence is
  sequentially consistent. A declared weaker ordering is strengthened to
  `seq_cst` by the profile. The verifier still checks that the declared
  ordering is legal for the instruction. Its `thread_scope` is `thread`
  or `process`.
- `device` requires `allow_mmio` true and `allow_volatile` true for
  device access, and `thread_scope` `device`. It permits volatile and MMIO
  accesses subject to the device contract. It permits atomic operations
  subject to the target's atomic support and the `allow_atomics` flag.
  A device access without the `mmio` attribute is rejected.

The profile determines interthread visibility. A token orders effects
within a path; the profile determines the cross-thread rules. The
`single_thread` profile has no interthread visibility. The
`release_acquire` profile uses the access-based rules with explicit
acquire and release orderings. The `sequentially_consistent` profile adds
a single total order for all atomic operations and fences. The `device`
profile uses the device contract for MMIO ordering and visibility.

A profile is part of the module identity and every cache key. A change to
the profile invalidates a cached result that depends on it. A profile
that contradicts the module's effects, sync declarations, or target
capabilities is rejected before execution. A generic client must specify
the target byte order, the scalar layouts, the synchronization profile,
the trap policy, and the imported effects. Unknown required semantics are
rejected before optimization.

The `single_thread` profile permits cooperative `async` tasks, effect
handlers, recoverable failure, state regions, garbage collection,
exceptions, dynamic linking, runtime feature dispatch, and thread-local
storage for its one thread, because those features do not require
interthread visibility. It rejects `thread_spawn`, channel operations, and
every instruction with the `sync`, `atomic`, `volatile`, or `mmio` effect.
`thread_spawn` and the thread operations require a `thread_scope` of
`process` or `device` and a profile that allows `sync`.

## 8. Resource contracts

A function may carry a resource contract:

```
resource {
  max_alloc_calls 0
  max_alloc_bytes 4096
  max_stack_bytes 128
  max_work 1000
  max_ops 1000
  max_live_heap 4096
  max_suspensions 0
}
```

The fields are optional unsigned 64-bit values. An absent field means
unbounded. The resource checker verifies the declared bounds after
lowering and after register allocation. A required resource contract that
is not met blocks publication. A resource contract is not a type; it is a
function attribute checked by the resource checker. A malformed contract
is V627. A statically exceeded budget is V815. A source bound that does
not fit an unsigned 64-bit field is rejected by the adapter; Coda does
not silently truncate it or treat it as unbounded.

The fields mean:

- `max_alloc_calls` bounds the number of allocation instructions executed
  by the function and the threads and tasks it joins or awaits. An
  attempted allocation counts even when it fails. The count includes
  heap, arena, stack, GC, channel, future, thread, task, exception-object,
  and dynamic loader allocations. Exceeding the bound traps with T18.
- `max_alloc_bytes` bounds the cumulative number of requested allocation
  bytes over the same set of allocations. An attempted allocation counts
  even when it fails. Exceeding the bound traps with T18. This is a
  cumulative quantity; the cost model's `heap_bytes` is a live high-water
  mark and is a different quantity.
- `max_stack_bytes` bounds the stack storage used by the function,
  including stack allocations and the target frame. The bound is per
  thread: a spawned thread's stack is bounded by its entry function's
  contract, not by the parent's. Exceeding the bound traps with T19 or
  T18.
- `max_work` bounds the abstract work units executed by the function.
  The unit is the Coda work unit defined by the target cost table; it is
  not the Lyren `cost nat` operation count. An adapter converts a source
  cost bound with the target cost table and records the conversion in the
  lowering record. Exceeding the bound traps with T20 `fuel_exhausted`.
  The reference interpreter's fuel is a separate run budget, not this
  quantity.
- `max_ops` bounds the effect operation count of the function. Each
  instruction with a state or control effect counts one operation; a call
  adds the callee's operation count; a `par` composition sums. A Lyren
  `cost n` flow maps to `max_ops` when the adapter preserves the
  operation count. Exceeding the bound traps with T35 `operation_limit`.
  `max_work` is the target-weighted quantity; `max_ops` is the operation
  count; both are resource bounds and are checked independently.
- `max_live_heap` bounds the maximum live heap bytes of the function,
  including heap, arena, and GC-managed bytes but not stack bytes.
  Exceeding the bound traps with T18.
- `max_suspensions` bounds the number of `suspend` instructions executed
  by the function and the threads and tasks it joins or awaits. A
  function that uses `coda.v1.async` may declare a nonzero bound; the
  resource checker requires a finite static bound on every path and
  rejects an unbounded suspension loop with V815. Exceeding the bound
  traps with T34 `suspension_limit`. A module that uses `suspend` without
  `coda.v1.async` is rejected with V116. The earlier rule that
  `max_suspensions` must be 0 is superseded by ADR-064.

The resource contract is separate from the effect set. An effect row
states what a computation may request. A bound limits a quantity. An
effect does not imply a bound, and a bound does not imply an effect. The
resource checker counts attempted allocations, including failed ones,
separately from successful reservations. It counts arena reservations
even when the general heap is absent. It uses exact natural arithmetic and
does not wrap a budget. An exhausted analysis is not success.

Lyren's `par (l, r)` executes both flows, so its bound is
`bound l + bound r`. Coda v1 has thread, channel, future, task, and state
region instructions, so a source `par` is represented by the v1
operations that execute both sides. The parallel composition rule is:

- work, operation count, allocation calls, allocation bytes, live heap,
  copy bytes, and suspension counts add;
- latency is the maximum of the two sides;
- stack is per thread and is bounded by each thread's own contract;
- a detached thread or task is not included in the parent's work,
  operation, allocation, or suspension bounds; its own entry contract
  applies;
- a joined, awaited, or raced child is included in the parent's bounds
  and is summed with the parent's own work;
- a `state_split` treats both result states as concurrent and sums their
  work, copy, allocation, operation, and suspension quantities.

The effect amount of a source flow is a `flow` value: `cost n`, `seq l r`,
`alt l r`, or `par l r`. Its `bound` is `n`, `bound l + bound r`,
`max (bound l) (bound r)`, or `bound l + bound r`, respectively. The
effect amount is a quantity; the effect row is the set of possible
operations. A flow does not add effects to a row, and a row does not imply
a bound.

The hard limits of the ledger are normative:

| Limit | Value |
| --- | ---: |
| Encoded or decoded module size | 67,108,864 bytes |
| Types per module | 65,536 |
| Functions per module | 65,536 |
| Globals per module | 65,536 |
| Sync declarations per module | 65,536 |
| Imports per module | 65,536 |
| Exports per module | 65,536 |
| Blocks per function | 65,536 |
| Instructions per function | 1,000,000 |
| Instructions per module | 16,777,216 |
| Block parameters per block | 1,024 |
| Function parameters | 1,024 |
| Function results | 1,024 |
| Struct fields per struct | 4,096 |
| Enum variants per enum | 4,096 |
| Type nesting depth | 64 |
| Identifier bytes | 96 |
| String or constant data bytes | 16,777,216 |
| Address spaces | 256 |
| Target features | 1,024 |
| Sections per container | 4,096 |
| Array length | 4,294,967,295 |

A module that exceeds a hard limit is rejected with the corresponding V8xx
code. An implementation may impose a lower limit for a local resource, but
it must reject with a V8xx code and must not silently truncate or
reinterpret the input. A lowering may improve a physical bound but cannot
legalize a disallowed source effect. There is no implicit fallback
allocation. A semantic no-allocation contract is distinct from an observed
zero allocator call count after optimization.

## 9. Concurrency, split, and merge

A concurrent access requires either a verified disjointness certificate
or a declared synchronization protocol. The certificate is produced by
`cert_disjoint` and consumed by `state_split`. The protocol is named by a
sync declaration and used by `state_split_sync`. A `state_merge` joins the
two states. The state token rules are in
`state-tokens-and-linearity.md`.

The concurrency rules are:

- **Disjoint split.** `state_split` consumes a state and a certificate. It
  produces two states that are treated as concurrent. The certificate
  proves that two byte ranges are disjoint. The verifier requires that
  every concurrent write, atomic, volatile, and MMIO access is confined to
  the certified ranges or is otherwise proven disjoint, and that a `free`
  or invalidation covers only an origin whose full range lies within its
  result's certified range. Read access may
  overlap. The split partitions the `write`, `atomic`, `volatile`, and
  `mmio` grants according to the two certified ranges and may duplicate
  `read` grants. The split has no runtime trap. The certificate has no
  runtime representation. The `cert_disjoint` result is consumed by the
  `state_split` in the same block with no state-consuming or
  state-producing instruction between them.
- **Protocol split.** `state_split_sync` consumes a state and a sync
  symbol. It produces two states that are treated as concurrent. The
  declared protocol is the justification for overlapping access. The
  verifier checks the declaration, the scope, the ordering, and the
  profile. The implementation of the protocol is outside the verifier's
  trust boundary. The reference interpreter models a minimal protocol and
  traps with T15 on a violation of that model; a run that depends on an
  unmodeled protocol is `Inconclusive(unsupported_model)`.
- **Merge.** `state_merge` consumes the two states and produces one. The
  result authority grant set is the union of the two input grant sets. A
  matching certificate split supplies disjoint grants; a matching sync
  split supplies identical grants that merge idempotently. Overlapping
  grants that are not the same grant are rejected with V606 and trap with
  T15 at run time. An origin present in only one input is not carried
  into the result; the merge is valid only when that origin is not live.
  The result
  initialized bytes are the union. The result provenance fragments are the
  union for disjoint pointer cells. The result trace prefix set is the
  union. The merge cannot mint authority. A merge violation traps with
  T15.

A control-flow join is not a concurrent merge. At a control-flow join, the
authority is the intersection of the incoming paths, an origin is
definitely live only when it is live on every path, and a byte is
definitely initialized only when it is initialized on every path. The
trace prefix set is the union. The join cannot mint authority. The
difference between a control-flow join and a concurrent merge is fixed by
the state token rules.

The memory profile must allow `sync` for a split, a sync split, or a
merge. The `single_thread` profile rejects every `sync` effect. A module
that uses a split or a merge under `single_thread` is rejected with V625.
A module that uses an atomic instruction under `single_thread`
is rejected. A module that uses volatile or MMIO access under a profile
that does not allow it is rejected.

## 10. Ownership and resource handling

Ownership, borrowing, and source-language linearity are frontend
concerns. Coda enforces runtime state and access authority (ADR-035). The
boundary is:

- A frontend proves its ownership, borrow, move, partial-initialization,
  destruction, and linearity obligations. It lowers the remaining
  obligations into Coda state discipline, checked guards, and declared
  external assumptions.
- Coda verifies the resulting state linearity, origin liveness,
  initialized byte ranges, authority, alignment, trap order, atomic
  ordering, sync declarations, memory profile, and resource contracts.
- Coda does not accept a source-level borrow proof as a Coda proof. A
  frontend that erases an ownership check must discharge the obligation in
  its own system and must not rely on Coda to enforce it.
- The core Coda linear types are `state` and `cert`. The v1 feature set
  adds the linear handle types `region<@r>`, `future<R, T>`, `task<R, T>`,
  `thread<R, T>`, `cont<A, B>`, `handler<H>`, and `handler_scope` (section
  12 of `state-tokens-and-linearity.md`). The state token orders effects;
  it is not an object-ownership token. The certificate token proves
  disjointness; it is not an ownership token. The owner capability used
  by `free` is a runtime capability recorded by `alloc`.
- Coda does not require every heap or arena allocation to be freed. An
  allocation that remains live at the end of an execution is a leak, not
  an invalid operation. The reference interpreter reports reachable
  retained owners and unreachable allocations separately. A resource
  contract may bound allocation calls or bytes; an unmet bound is a
  resource failure.
- Coda does not enforce a destructor schedule, a move checker, or a
  borrowing discipline. The frontend must lower the required destruction
  and release operations into explicit `free` instructions and state
  uses, or into a declared external boundary.
- A stack allocation is released by the return of the allocating
  function. A global, constant, or function origin has module lifetime.
  A thread-local origin has thread lifetime. An arena origin is released
  by `free` or by an arena reset. An external origin is released by its
  contract. A `free` of a non-freeable origin, including a stack or
  thread-local origin, is invalid.
- Core `alloc` is terminal on failure and never returns a failure value.
  A frontend that must recover an allocation failure lowers the allocation
  to an imported external allocator whose contract returns a pointer and a
  status, and branches on the status in ordinary control flow, or uses
  `alloc_try`, which returns a pointer, a success flag, and the state
  without trapping on resource exhaustion. The `fail` control effect and
  the `try` instruction carry the source failure value; a Coda trap is
  never used for a recoverable source failure. The `coda.v1.fail` feature
  provides `alloc_try`, `fail`, and `try`.
- An arena context is established and reset by the external runtime under
  an `external` contract, with an explicit cleanup path for a reset. Coda
  has no core instruction to create, select, or reset an arena context.
- A lexical stack scope is lowered by outlining the scope as a function,
  so that the return ends the stack origin, or by lowering the allocation
  to `heap` or `arena` with an explicit `free`. Coda has no instruction
  that ends a stack origin at a lexical scope boundary.
- A garbage-collected origin is managed by the collector, not by `free`.
  Its lifetime ends when the collector reclaims it; `free` of a GC origin
  is rejected with V615 and traps with T11. GC references are non-linear
  and are tracked by roots and write barriers (section 20).
- A thread has its own state token, stack, TLS instances, and handler
  stack. A thread-local origin has thread lifetime; a stack origin has the
  lifetime of its thread's frame. A heap, arena, GC, global, or external
  origin may be shared between threads subject to the memory profile and
  the happens-before rules (section 15).
- A state region token is a linear state token restricted to a region's
  origins. A region effect is discharged when the token is joined; local
  state is eliminated at the function boundary (section 19).
- An exception object is owned by the unwinding runtime, not by a user
  allocation. Its lifetime is the dynamic extent of the handler that
  catches it. A recoverable failure is a control effect with a value; it
  is not an exception object and not a trap (sections 18 and 21).

A resource contract is the Coda-level quantitative contract. A frontend's
resource row maps to Coda effects and resource attributes. The Coda
resource checker validates the declared bounds after lowering and after
register allocation. A required bound that is not met blocks publication.
A lowering may improve a physical bound but cannot legalize a disallowed
source effect. The cost model and the pass obligations are in
`../04-verification/pass-interface.md` and
`../04-verification/translation-validation.md`.

## 11. Verifier error codes

The following V6xx codes are normative for this file.

| Code | Name | Condition |
| --- | --- | --- |
| V600 | `missing_state_operand` | an effectful instruction lacks a state operand |
| V601 | `unexpected_state_operand` | a state operand appears where none is allowed |
| V602 | `state_type_mismatch` | a state operand or result is not `state` |
| V603 | `state_linearity_violation` | a linear value is not used exactly once on a path |
| V604 | `state_used_twice` | a linear value is used twice on one path |
| V605 | `state_missing_on_path` | a path reaches a terminator without consuming its state |
| V606 | `invalid_state_split_merge` | a split or merge operand or result is malformed, including an overlapping non-identical grant at a merge and a certificate use outside the same-block split |
| V607 | `invalid_address_space_access` | an access address space is not declared or not allowed |
| V608 | `invalid_access_alignment` | an access alignment is invalid or too small |
| V609 | `invalid_access_type` | a load or store type is not memory-storable |
| V610 | `uninitialized_access` | an access may read an uninitialized byte |
| V611 | `out_of_bounds_access` | an access may be outside the live allocation |
| V612 | `invalid_permission` | an access may lack the required authority |
| V613 | `invalid_origin` | a pointer may have no live origin |
| V614 | `double_free` | a free may target an already-freed origin |
| V615 | `invalid_free` | a free target is not an allocation owner |
| V616 | `allocation_size_overflow` | an allocation size or offset overflows |
| V617 | `invalid_pointer_conversion` | a pointer conversion is not allowed by the target |
| V618 | `invalid_volatile_mmio` | a volatile or MMIO attribute is invalid or not allowed by the memory profile, address space, or access type |
| V619 | `invalid_atomic_ordering` | an atomic ordering is invalid for the instruction |
| V620 | `invalid_atomic_type` | an atomic type or width is not allowed |
| V621 | `invalid_atomic_operation` | an atomic operation is not allowed for the type |
| V622 | `invalid_disjointness_certificate` | a certificate is malformed or does not prove disjointness |
| V623 | `invalid_sync_protocol` | a sync symbol or scope is invalid |
| V624 | `effect_signature_mismatch` | a function effect set does not cover an instruction or call |
| V625 | `effect_not_allowed_by_profile` | a non-volatile, non-MMIO effect token (such as `atomic`, `sync`, or `trace`) is not allowed by the memory or target profile |
| V626 | `invalid_external_trace` | a trace event or external effect is malformed |
| V627 | `invalid_resource_attribute` | a resource contract is malformed, including an invalid field value or an unsupported field combination |
| V628 | `invalid_effect_combination` | an effect combination is inconsistent |
| V629 | `linear_type_in_memory_or_aggregate` | `state` or `cert` is placed in memory or an aggregate |
| V630 | `invalid_effect_row` | an effect row, row variable, allowance, or declared operation is malformed |
| V631 | `effect_row_mismatch` | a declared row does not cover an instruction, call, handler, or fail/throw contribution |
| V632 | `invalid_allowance` | an instantiation violates a row variable allowance |
| V633 | `invalid_handler` | a handler type, installation, removal, perform, resume, or abort is malformed |
| V634 | `invalid_continuation` | a continuation type, one-shot use, or escape is invalid |
| V635 | `invalid_fail` | a `fail`, `try`, `alloc_try`, or failure handler is malformed |
| V636 | `invalid_thread` | a thread instruction, handle, entry signature, or ownership transfer is invalid |
| V637 | `invalid_channel` | a channel type or channel operation is invalid |
| V638 | `invalid_future` | a future or task instruction, handle, suspension, or linear capture is invalid |
| V639 | `invalid_exception` | an exception declaration, throw, catch, landing pad, or unwind is invalid |
| V640 | `invalid_gc` | a GC reference, root, barrier, or collection is invalid |
| V641 | `invalid_region` | a region declaration, token, effect, or authority is invalid |
| V642 | `invalid_dynamic` | a dynamic import, export, loader operation, or symbol is invalid |
| V643 | `invalid_feature_dispatch` | a `feature_test` or `requires` attribute is invalid |
| V644 | `invalid_debug_record` | a core debug record is malformed or would alter execution semantics |

The following V7xx codes are normative for target and ABI conditions
relevant to this file.

| Code | Name | Condition |
| --- | --- | --- |
| V700 | `unknown_target_triple` | the target triple is not in the closed v1 set |
| V701 | `unsupported_endianness` | the endianness is not supported by the target |
| V702 | `invalid_pointer_width` | the pointer width is not 32 or 64 or does not match the target |
| V703 | `unknown_target_feature` | a feature is not in the target's recognized set |
| V704 | `unsupported_calling_convention` | a calling convention is not supported by the target |
| V705 | `abi_mismatch` | a function or import ABI does not match the target profile |
| V706 | `unsupported_target_operation` | an operation is not supported by the target |
| V707 | `invalid_address_space_mapping` | an address space mapping is malformed or unsupported |
| V708 | `invalid_stack_alignment` | the stack alignment is not valid for the target |
| V709 | `invalid_linkage_for_target` | the linkage or visibility is not supported by the object format |
| V710 | `freestanding_violation` | the module violates the freestanding target contract |
| V711 | `target_feature_mismatch` | the module uses a feature not declared by the target |
| V712 | `invalid_target_descriptor_field` | a target descriptor field is invalid |
| V713 | `unsupported_wasm_profile` | the Wasm profile is not supported |
| V714 | `unsupported_object_format` | the object format is not supported by the target |
| V715 | `invalid_relocation_model` | the relocation model is not supported in v1 |
| V716 | `invalid_code_model` | the code model is not supported in v1 |
| V717 | `invalid_symbol_decoration` | the symbol decoration violates the target ABI |
| V718 | `invalid_target_abi` | the internal ABI version, wire version, or target descriptor digest differs from the consumer, the ABI version record is malformed, or an explicit convention is inconsistent with the target |
| V719 | `target_layout_mismatch` | the layout does not match the target descriptor |
| V720 | `unsupported_thread_model` | the target or operating environment cannot support the declared thread model |
| V721 | `invalid_dynamic_linkage` | a dynamic import, export, relocation, or loader declaration is invalid |
| V722 | `unsupported_dynamic_linking` | the target cannot support dynamic linking |
| V723 | `unsupported_gc` | the target cannot support garbage-collected references |
| V724 | `unsupported_exceptions` | the target cannot support exception unwinding |
| V725 | `unsupported_feature_dispatch` | the target cannot support runtime feature detection |
| V726 | `invalid_unwind_abi` | the unwinding ABI or exception table is inconsistent with the target |
| V727 | `invalid_thread_abi` | the thread entry or thread ABI is inconsistent with the target |

The verifier reports the first unproved condition. A verifier rejection
has no execution trace and is reported before execution. A runtime trap
is an observable termination with the listed trap code.

## 12. Examples

### 12.1 Effect declaration and coverage

```
fn @reader(%s0: state, %p: ptr<2>) -> (i32, state) cc coda effects { read, trap } {
  ^entry(%s0: state, %p: ptr<2>):
    %v, %s1 = load i32, %p, align 4, state %s0
    return %v, %s1
}
```

The function declares `read` and `trap`, which cover the load. If the
function declared `effects { }`, the load would leave the `read` and
`trap` effects uncovered and the verifier would report V624.

```
fn @writer(%s0: state, %p: ptr<2>, %v: i32) -> (state) cc coda effects { read, write, trap } {
  ^entry(%s0: state, %p: ptr<2>, %v: i32):
    %s1 = store i32, %v, %p, align 4, state %s0
    return %s1
}
```

The declared `read` is allowed even though the body does not read, and
the declared `trap` covers the store's trapping checks. A declared effect
may be wider than the body. The reverse is not allowed: a body effect
must be covered by the declaration.

### 12.2 State-pure, total, and pure

```
fn @pure_add(%a: i32, %b: i32) -> (i32) cc coda effects { } {
  ^entry(%a: i32, %b: i32):
    %r = add i32 %a, %b
    return %r
}
```

The function is pure: its effect set is empty. It is state-pure and total.

```
fn @may_trap(%a: i32, %b: i32) -> (i32) cc coda effects { trap } {
  ^entry(%a: i32, %b: i32):
    %r = udiv i32 %a, %b
    return %r
}
```

The function is state-pure but not total. It has no state parameter and no
state result. It may trap on division by zero.

### 12.3 Atomic load, store, and fence

```
fn @atomics(%s0: state, %p: ptr<2>) -> (i32, state) cc coda effects { atomic, read, write, sync, trap } {
  ^entry(%s0: state, %p: ptr<2>):
    %v, %s1 = atomic_load i32, %p, acquire, align 4, state %s0
    %s2 = atomic_store i32, %v, %p, release, align 4, state %s1
    %s3 = fence seq_cst, state %s2
    return %v, %s3
}
```

The function declares `atomic`, `read`, `write`, `sync`, and `trap`. The
`fence` requires `sync`; omitting it would make the verifier report V624.

### 12.4 Invalid atomic ordering

```
%v, %s1 = atomic_load i32, %p, release, align 4, state %s0
```

`release` is not allowed for `atomic_load`. The verifier reports V619.

### 12.5 Invalid atomic type and operation

```
%v, %s1 = atomic_load f32, %p, relaxed, align 4, state %s0
```

`f32` is not an atomic type. The verifier reports V620.

```
%old, %s1 = atomic_rmw min, ptr<2>, %q, %p, relaxed, align 8, state %s0
```

`min` is not allowed for a pointer type. The verifier reports V621.

### 12.6 Invalid compare-and-swap ordering pair

```
%old, %ok, %s1 = cmpxchg i32, %e, %r, %p, relaxed, acquire, align 4, state %s0
```

The failure ordering `acquire` is stronger than the success ordering
`relaxed`. The verifier reports V619.

### 12.7 Atomics under a single-thread profile

```
memory_profile @single_thread {
  model single_thread
  allow_atomics false
  allow_mmio false
  allow_volatile false
  thread_scope thread
}
```

A module with an `atomic_load` under this profile is rejected with V625. The
profile has no interthread visibility.

### 12.8 Volatile and MMIO

```
fn @device(%s0: state, %p: ptr<7>) -> (i32, state) cc coda effects { read, volatile, mmio, trap } {
  ^entry(%s0: state, %p: ptr<7>):
    %v, %s1 = load i32, %p, align 4, state %s0, volatile, mmio
    return %v, %s1
}
```

The access requires address space 7, the `mmio` authority, a device
contract, the `allow_mmio` flag, and the `allow_volatile` flag. An access
in address space 7 that lacks the `mmio` and `volatile` attribute is
rejected with V618 when the profile allows address space 7; a profile that
does not allow address space 7 is rejected with V607, which is the first
failure in stage 8.

### 12.9 Trace

```
fn @emit(%s0: state) -> (state) cc coda effects { trace } {
  ^entry(%s0: state):
    %s1 = trace 7, state %s0
    return %s1
}
```

The trace event is observable and is not removed. The event identifier is
an unsigned 32-bit literal.

### 12.10 Sync declaration and trust boundary

```
sync @mutex {
  kind mutex
  ordering acq_rel
  scope process
}

fn @shared(%s0: state, %p: ptr<2>) -> (i32, state) cc coda effects { read, write, sync, trap } {
  ^entry(%s0: state, %p: ptr<2>):
    %sa, %sb = state_split_sync %s0, @mutex
    %x, %s1 = load i32, %p, align 4, state %sa
    %s2 = store i32, %x, %p, align 4, state %sb
    %sm = state_merge %s1, %s2
    return %x, %sm
}
```

The verifier checks the declaration, the scope, the ordering, and the
profile. It does not prove the mutex implementation. The assumption is
recorded in the module contract and the translation-validation record. A
violation of the protocol that the reference interpreter models traps with
T15; a run that depends on an unmodeled protocol is
`Inconclusive(unsupported_model)`.

### 12.11 Invalid sync scope

```
memory_profile @st {
  model single_thread
  allow_atomics false
  allow_mmio false
  allow_volatile false
  thread_scope thread
}

sync @mutex {
  kind mutex
  ordering acq_rel
  scope process
}
```

The sync scope `process` exceeds the profile's `thread_scope` `thread`.
The verifier reports V623. The profile also rejects the `sync` effect.

### 12.12 Resource contract

```
fn @bounded(%s0: state, %p: ptr<2>) -> (state) cc coda effects { alloc, free, trap }
  resource {
    max_alloc_calls 0
    max_alloc_bytes 4096
    max_stack_bytes 128
    max_work 1000
    max_suspensions 0
  } {
  ^entry(%s0: state, %p: ptr<2>):
    %q, %s1 = alloc ptr<2>, 16, align 8, kind heap, state %s0
    %s2 = free %q, state %s1
    return %s2
}
```

The function declares `max_alloc_calls 0` but executes one `alloc`. The
resource checker reports the unmet bound with V815, and the runtime would
trap with T18 if the check were reached. The function must either remove
the allocation or raise the bound. A malformed resource field is V627.

### 12.13 Concurrent split and merge

```
fn @concurrent(%s0: state, %a: ptr<2>, %b: ptr<2>, %v: i32, %w: i32) -> (state) cc coda effects { read, write, sync, trap } {
  ^entry(%s0: state, %a: ptr<2>, %b: ptr<2>, %v: i32, %w: i32):
    %c = cert_disjoint %a, 16, %b, 16
    %sa, %sb = state_split %s0, %c
    %s1 = store i32, %v, %a, align 4, state %sa
    %s2 = store i32, %w, %b, align 4, state %sb
    %sm = state_merge %s1, %s2
    return %sm
}
```

The certificate proves the two 16-byte ranges disjoint. The two stores
write the certified ranges. The merge unions the disjoint grants from the
matching split. The merge is valid because both states have the same
liveness for the origins.

### 12.14 Ownership boundary

```
fn @owner(%s0: state) -> (state) cc coda effects { alloc, write, free, trap } {
  ^entry(%s0: state):
    %p, %s1 = alloc ptr<2>, 16, align 8, kind heap, state %s0
    %s2 = free %p, state %s1
    return %s2
}
```

Coda verifies that the allocation is fresh, the store or other access has
authority, and the free consumes the owner. Coda does not verify a
source-level move or borrow proof. The frontend must ensure that the
owner is freed exactly once if its contract requires it. A leaked owner
is reported by the reference interpreter; it is not an invalid operation.

## 13. Pass obligations

A pass must preserve the entry ABI, returns, externally observable
memory, traps, calls, volatile and device events, atomic events, trace
events, synchronization, divergence, thread creation and completion,
channel transfers, thread-local accesses, blocking events, suspension and
resumption, wake and cancellation, handler installation and removal,
operation performance, continuation resumption and abort, recoverable
failure, state region boundaries, GC roots, write barriers, collection
safepoints, exception throws, landing pads, unwinding, dynamic symbol
resolution, and feature tests. In a nondeterministic profile,
each target trace must be admitted by the source and required progress
must survive. Internal origins are matched up to a lifetime-preserving
injection. Every replacement is validated against the module revision,
input facts, target features, and memory profile. Structure is rechecked
after rewriting.

The pass obligations of `../semantics.md` apply. A dead instruction may be
removed only when it has no effect, no failure, and no divergence. A load
may be removed only when the same live origin, the same interval, the same
decoding, the same state, and a non-observable access are proven, with no
intervening invalidation, write, call, volatile access, atomic event,
trace event, or synchronization. Block fusion must preserve the
simultaneous edge moves and the exclusive state transfer. A register
allocation witness maps each live SSA value to a register or an
initialized spill at every boundary. Instruction selection must simulate
each transition or a finite sequence with a decreasing stutter measure.
Unsupported target semantics are rejected. An optional rejected rewrite
retains the last checked body; a required failed validation blocks
publication.

A pass must preserve cleanup exactly once on every normal, failure,
exception, cancellation, and trap path. A pass must preserve the
cancellation commit order and the boundary that cleanup is not cancelled.
A pass must preserve the state region partition, the GC root set, the
write barriers, and the collection safepoints. A pass must preserve the
exception landing pads, the unwind tables, and the rule that unwinding
does not cross an unprepared external frame. A pass must preserve the
thread model, the happens-before edges, and the per-thread state token.
A pass must preserve the effect row and its allowance; it may strengthen
a resource bound but may not weaken one, and it may not legalize a
disallowed effect. A pass may fold `feature_test` to a constant only when
the target descriptor fixes the feature for the whole program; otherwise
the test and its guarded call remain.

A proof record names the input, the output, the rule, the side conditions,
the simulation relation, and the checker revision. Obligations are
recomputed from both bodies. Optimizer assertions and passing samples are
not proofs. Evidence is kept outside the emitted program. Wire v0
verification alone establishes none of the v1 lowering claims. The
translation-validation record includes the sync assumptions, the memory
profile, the thread model, the effect rows and allowances, the handler
stack contract, the state region partition, the GC root and barrier
contract, the exception tables and unwinding ABI, the dynamic loader
assumptions, the resource bounds, the target descriptor, and the checker
revision. The record is kept with the artifact, not inside the executable
program.

## 14. General effect rows and effect polymorphism

This section defines the complete v1 effect system. The core token set of
section 2 remains the closed set of runtime effect tokens. With
`coda.v1.effect_rows`, a function or function type may declare a general
effect row instead of a bare token set. A module that uses only built-in
tokens and no row variable or declared operation does not need the feature.

### 14.1 Row syntax and meaning

An effect row is written:

```
row ::= { } | { item ("," item)* ("|" tail)? }
tail ::= variable | tail "∪" tail
item ::= token | operation-item
operation-item ::= fail < type > | throw < type >
                 | state < @region-name >
                 | @operation-name ( < type (, type)* > )?
```

A row is a finite set of items plus an optional tail. Duplicate items are
idempotent. The canonical writer sorts items by their canonical name and
flattens tails. A row variable is bound by a function signature or by a
`handler<H>` type. A row variable may carry an allowance:

```
fn @name<e <= { read, write }>(...) -> (...) cc coda effects { read | e }
```

An allowance is an upper bound on the row variable: every instantiation R
of `e` must satisfy `R <= allowance`. An unconstrained variable ranges over
all rows. The empty row `{}` is the pure row. A function with a row
variable is effect-polymorphic; the variable is universally quantified at
the function type.

The built-in parameterized operation items are:

- `fail<T>`: a recoverable failure carrying a value of type `T`. Its token
  image is `fail`.
- `throw<T>`: an exception carrying a value of type `T`. Its token image
  is `throw`.
- `state<@r>`: a state region effect for the declared region `@r`. Its
  token image is `region`.

A module-level operation declaration is:

```
effect @fs.read {
  kind state
  token external
  params { @path: ptr<0> }
  result unit
}
```

`kind` is `state` or `control`. `token` is a non-empty list of built-in
tokens from section 2; it is the token image of the operation. `params` is
the ordered parameter list; `result` is one type or `unit`. The operation
identity is nominal and is a module symbol. An operation item `@fs.read`
in a row means the computation may perform that operation. A module that
declares or uses a user operation requires `coda.v1.effect_rows`.

A row's **token image** is the union of the token images of its explicit
items. The token image of a tail variable is the union of the token images
of its allowance's items; an unconstrained variable has an unknown token
image, so the function must declare an allowance that covers the tokens it
may perform. The verifier uses the token image for the memory profile
check and for the state and control effect coverage. It uses the item row
for handler matching, failure and exception typing, and effect
polymorphism.

### 14.2 Composition, subtyping, and allowance

Effect rows combine by union. Sequential composition `;`, choice
(`match`, branch, or switch), and parallel composition all union the rows
of their parts. The union of `{ A | e }` and `{ B | f }` is
`{ A ∪ B | e ∪ f }`; the canonical form flattens the tail. A row variable
may be instantiated with any row that satisfies its allowance and whose
items are built-in tokens or operations declared in the module.

Effect subtyping is:

- for closed rows, `R1 <= R2` when every item of `R1` is an item of `R2`;
- for rows with variables, `R1 <= R2` when there is a substitution for the
  variables of `R1` and `R2` that makes the explicit items of `R1` a
  subset of the items of `R2` and satisfies every allowance constraint;
- function types are covariant in the effect row: `fn<cc, R1, P -> Q>` is
  a subtype of `fn<cc, R2, P -> Q>` when `R1 <= R2`. Parameter and result
  types remain invariant.

The subtype rule is what lets a pure function be used where an
effect-polymorphic `e` is expected: the call site instantiates `e` with
`{}`. A function that passes a callee's row through its own tail must
declare an allowance that covers the tail. A call to a callee whose row
contains a variable instantiates the variable with the caller's row or a
fresh variable; the caller's declared row must cover the instantiated row.

An **allowance** expresses a source obligation such as `no_alloc`,
`no_block`, `no_async`, `no_fail`, `no_throw`, `no_gc`, or `no_dynamic`.
For example, `e <= { read, write }` excludes `alloc`, `blocking`, `async`,
`fail`, `throw`, `gc`, `region`, `dynamic`, and `handler`. A function with
that allowance may not call a function whose instantiated row contains an
excluded token. A function that is required to be total has an allowance
that excludes `trap`, `diverge`, `fail`, and `throw`.

### 14.3 Coverage and row subtraction

The verifier checks that the function's declared row covers the union of
the rows contributed by its instructions and calls. An instruction
contributes its own row as fixed by its opcode and attributes. A call
contributes the callee's row after instantiation. A `try` or `try_exc`
contributes the residual row of the callee after discharging the handled
control effect, plus the handler's row. A handler installation contributes
the residual ambient row after subtracting the handled items, plus the
handler clause row.

Row subtraction is defined only for explicit items. If `R` is
`{ A | T }` and `H` is a set of explicit items contained in `A`, then
`R \ H` is `{ A \ H | T }`. An operation hidden in a tail variable cannot
be subtracted by a handler. A handler installation therefore requires
every handled operation to be an explicit item of the ambient row; the
frontend instantiates an effect-polymorphic function before installing a
handler for an operation that would otherwise be in the tail. A handler
whose `H` contains an item that is not in the ambient row is rejected with
V633.

A function that handles all of its own `fail<T>` or `throw<T>`
contributions does not declare the corresponding control effect in its
residual row. A function that lets a failure or exception escape declares
it. A function whose row has a variable may declare the variable with an
allowance that excludes the handled items; the residual row keeps the
variable.

### 14.4 Relation to runtime tokens

The adapter maps a source effect row to a Coda row. The Coda row's token
image must be a superset of the runtime effects that the lowered body can
perform. The adapter records the source row and the Coda row in the
lowering record. Coda checks the Coda row, not the source row. A source
effect that has no direct Coda token is represented by an operation item
whose token image is the runtime token that the lowered operation uses;
for example, a file read operation may declare token `external`. The
adapter must not add `trace` for a source operation that does not emit a
trace event.

An effect row does not replace the memory profile. The token image of the
residual row must be allowed by the profile. A handled operation's token
image is not performed when the handler handles it without performing it;
the verifier computes the residual token image after handler discharge
and checks that image against the profile and the handler clauses.

### 14.5 Verifier codes and examples

The effect-row codes are V630 (malformed row, variable, allowance, or
operation declaration), V631 (coverage mismatch), and V632 (allowance
violation). A function type with a free row variable in a value position
is rejected with V630 unless the variable is bound by the type. A handler
whose handled row contains a tail variable is rejected with V633.

```
effect @clock.now {
  kind state
  token external
  params { }
  result i64
}

fn @stamp(%s: state) -> (i64, state) cc coda effects { external, @clock.now } {
  ^entry(%s: state):
    %t, %s1 = perform @clock.now(), state %s
    return %t, %s1
}
```

The function declares the operation item and its token image `external`.
The handler that handles `@clock.now` discharges the item and contributes
its own row.

```
fn @call_pure<e <= { read, write }>(
    %f: fn<cc coda, effects { | e }, (i32) -> (i32)>, %x: i32) -> (i32) cc coda effects { read, write, trap }
```

The function is effect-polymorphic over `e` with an allowance that excludes
`alloc`, `blocking`, `async`, `fail`, `throw`, `gc`, `region`, `dynamic`,
and `handler`. A caller that instantiates `e` with `{ alloc }` is rejected
with V632.

## 15. Threads, thread-local storage, channels, and blocking

### 15.1 Thread model and per-thread state

A module that uses `coda.v1.threads` executes on a set of threads. Each
thread has a thread identity, its own state token, its own stack, its own
thread-local instances, and its own handler stack. The state token is
per thread: a state token belongs to one thread and is not shared with
another thread except through the explicit thread operations below.

A function executed by a thread has the thread's state token as its first
parameter and last result when it has state effects. A function with no
state effects has no state token. A state token cannot be passed to a
child thread as an ordinary argument; the child's state token is created by
`thread_spawn` from a state that the parent produced with `state_split` or
`state_split_sync`. The parent passes the child state as the entry
function's state argument. The parent's state token and the child's state
token are concurrent after the spawn.

The thread instructions are:

- `thread_spawn`: consumes the child state and the parent state, publishes
  the parent state to the child, starts the child, and returns the parent
  state and a linear thread handle.
- `thread_join`: consumes the thread handle and the parent state, blocks
  until the child completes, synchronizes with the completion, merges the
  child's final state into the parent state, and returns the child's result
  and the merged parent state.
- `thread_await`: the cooperative await for a thread handle in an async
  context; it has the `sync`, `blocking`, and `async` effects and the same
  state merge as `thread_join`.
- `thread_race`: consumes two thread handles and the parent state, waits
  for the first completion, cancels the other, merges the winner's state,
  discards the loser's state after cancellation, and returns the winner's
  result and the merged parent state.
- `thread_detach`: consumes the thread handle and the parent state,
  detaches the child, discards the child's final state, and returns the
  parent state.
- `thread_yield`: a scheduling point with the `sync` effect and no
  happens-before edge.
- `blocking_point`: an explicit blocking point with the `blocking` effect.

A thread handle `thread<R, T>` is a linear handle; `R` is the child
entry's effect row and `T` is its single result type. A child entry with
multiple results wraps them in a struct. The child entry signature is
`(state, args...) -> (T, state)` when it has state effects. The handle
holds the child's final state until join, await, race, or detach. A
detached thread's handle is consumed and its final state is discarded.

The spawn publishes the parent state to the child: every write in the
parent state before the spawn happens-before the child entry. The join
synchronizes the child's completion with the parent's observation. The
parent must not use the child state after the spawn and must not use the
parent state concurrently with the spawn. The child's private origins
(stack and thread-local) are invalidated at thread exit; the child's
shared origins (heap, arena, GC, global, external) are merged into the
parent state at join or await. A merge of overlapping non-identical grants
is V606 and traps with T15.

`thread_detach` requires the child entry to be detached-safe: every
argument and every origin the child can reach must be owned by the child or
have a lifetime that outlives the child. A pointer to a parent-local stack
or thread-local origin passed to a detached child is rejected with V636.
The child's uncaught failure, exception, or trap is an uncaught thread
termination; it is not delivered to the parent. A joined or awaited child's
uncaught failure, exception, or trap is delivered to the parent through the
join or await, and the parent's row includes the child's corresponding
control effect.

Ownership transfer: the arguments to `thread_spawn` are moved to the
child. A linear argument is consumed by the spawn and is not available in
the parent. A child that receives a heap or arena owner becomes the owner
for the purposes of the state; the frontend ensures the parent does not use
the value. The verifier checks the linear use and the thread affinity; the
reference interpreter detects a use of an invalidated parent-local origin.

The memory profile must allow the `sync` effect and must have a
`thread_scope` of `process` or `device` for a module that uses
`thread_spawn`. The `single_thread` profile rejects `thread_spawn` with
V625. A module that uses a thread instruction without `coda.v1.threads` is
rejected with V116.

### 15.2 Thread-local storage

Address space 6 is thread-local. A module may declare:

```
thread_local @counter : i64 = const i64 0
```

A `thread_local` declaration creates one origin for each thread at thread
start. The origin has thread lifetime and the initial authority `read`,
`write`, `atomic`, and `volatile`. The initializer is a constant
expression and is evaluated per thread at thread start. The declaration
requires `coda.v1.tls` and a target descriptor that declares address space
6.

`tls_get @name, state` returns a `ptr<6>` to the current thread's
instance; `tls_set @name, %value, state` stores a value of the declared
type into the current thread's instance. `tls_get` has the `read` effect;
`tls_set` has the `write` effect. A TLS access from a thread other than
the owner is rejected with V607 and traps with T6. A thread exit
invalidates its thread-local origins. A `thread_local` origin cannot be
freed by `free`; a `free` of it is V615 and traps with T11. The
`single_thread` profile allows TLS for the one thread; a multi-thread
profile checks the owner.

A GC reference stored in a thread-local instance is a root; the thread
exit unroots it. A thread-local instance is initialized at thread start and
is not shared. A target that does not provide thread-local storage rejects
the module with V707 or V720.

### 15.3 Channels

`channel<T>` is a non-linear runtime handle; `T` is a first-class
non-linear type. A linear type cannot be a channel element. `channel_new
capacity, state` creates a channel with the given capacity; capacity 0 is a
rendezvous channel. The channel owns values in transit.

- `channel_send %ch, %value, state` blocks while the channel is full,
  transfers ownership of the value into the channel, and returns the state.
- `channel_try_send %ch, %value, state` does not block. It returns `i1`
  (1 when the value was sent, 0 when the channel was full) and the state.
  The value is consumed; on failure it is discarded.
- `channel_recv %ch, state` blocks while the channel is empty and not
  closed. It returns `(channel_result<T>, state)`. The result is `value(T)`
  for a received value or `closed` when the channel is closed and empty.
- `channel_try_recv %ch, state` is the non-blocking receive with the same
  result type.
- `channel_close %ch, state` closes the channel. Buffered values remain
  receivable; after the buffer is empty, receive returns `closed`. A send
  on a closed channel traps with T25.

The blocking variants contribute the `blocking` effect in addition to
`sync`. A send happens-before the corresponding receive. The channel handle
may be copied; closing it closes the channel for all copies. The channel
object is not freed by `free`; its runtime lifetime ends when the channel is
closed and unreachable. The `coda.v1.channels` feature is required.

A channel transfer does not transfer a state token. The element type is
non-linear, so a state, certificate, region token, future, task, thread
handle, continuation, or handler cannot be sent through a channel. A
channel element that is a GC reference is allowed; the collector treats
the channel buffer as a root while the channel is live.

### 15.4 Blocking and happens-before

The `blocking` state effect means that the operation may block the
executing thread. A function that can block has a state token and declares
`blocking`. `thread_join`, `thread_await`, `channel_send`,
`channel_recv`, `blocking_point`, and imported blocking calls contribute
`blocking`. A `no_block` allowance rejects a call to a function whose row
contains `blocking`. An async task that blocks a worker thread has
`blocking` in its row; the executor contract records whether a worker may
block.

The happens-before edges of section 3.1 are extended:

- a spawn publishes the parent state to the child entry;
- a child completion synchronizes with the parent's observation in join,
  await, or race;
- a channel send synchronizes with the corresponding receive;
- a mutex unlock synchronizes with the next acquisition of the same lock;
- an atomic release synchronizes with an acquire that reads it;
- a detached thread's completion publishes its shared writes, but the
  parent has no join edge and observes them only through another
  synchronization operation.

Scheduling, wall time, `thread_yield`, and a volatile access alone add no
happens-before edge. A data race is an invalid execution. The reference
interpreter detects a data race and reports it as an invalid execution, not
as a trap.

### 15.5 Reference interpreter thread model

The interpreter executes a set of threads with an explicit scheduler. The
scheduler is an input to the run; the default schedule is deterministic
round-robin over ready threads. A run whose result depends on a schedule
not covered by the input is `Inconclusive(unsupported_model)`. The
interpreter tracks per-thread state, thread identities, the happens-before
relation, channel buffers, thread handles, thread-local instances, and the
handler stack. It reports a data race as an invalid execution. It models
blocking as a wait with the scheduler; a blocking operation with no
modeled waiter is `Inconclusive(unsupported_model)`. A thread that traps,
fails, or throws follows the delivery rules of section 15.1. The
interpreter does not model an OS thread scheduler or a real-time guarantee.

### 15.6 Interpreter fuel, stack, determinism, and unsupported models

The reference interpreter charges fuel for every executed instruction. The
charge is the instruction's target work unit plus one; an instruction with
a size- or length-dependent cost charges the target cost table's amount.
`thread_spawn`, `thread_join`, `channel_send`, `channel_recv`,
`future_poll`, `suspend`, `handler_install`, `perform`, `resume`, `throw`,
`landingpad`, `gc_collect`, and `dynamic_resolve` each charge their
instruction cost and any work they perform. Fuel exhaustion stops the run
with T20 `fuel_exhausted`. Fuel is a run budget separate from `max_work`,
`max_ops`, and `max_suspensions`; an execution engine may stop before a
declared resource bound is reached.

Each thread has its own stack. A stack overflow stops the thread with T19;
a joined or awaited child's T19 is delivered to the parent, and a detached
child's T19 is an uncaught thread termination. Stack origins are
invalidated at frame return, thread exit, or unwinding after the landing
pad runs.

The interpreter is deterministic for a fixed input, fixed target
descriptor, fixed feature set, and fixed schedule. The schedule, the
initial thread set, and any executor configuration are declared inputs. A
run whose result depends on an input not declared, or on a feature the
interpreter does not model, is `Inconclusive(unsupported_model)`. The
unsupported cases include an OS thread scheduler, a real-time or fairness
guarantee, dynamic loading or relocation, a blocking operation with no
modeled waiter, a moving collector, an unmodeled executor, and an
unmodeled handler or continuation ABI. An unmodeled case is not a trap and
not a successful execution. A statically known violation is rejected
before execution with a V-code; a reached runtime violation traps with its
T-code.

## 16. Async, futures, and cancellation

### 16.1 Futures and tasks

A future is a one-owner state machine. `future<R, T>` is a linear handle;
`R` is the body's effect row and `T` is its single result type. The body is
a function `(state, args...) -> (T, state)` with row `R`. A body with
multiple results wraps them in a struct. The body does not run at
`future_new`.

- `future_new @body(args), state` creates a future and captures the
  arguments. The arguments must be first-class non-linear types; a linear
  value cannot be captured. It returns `(future<R, T>, state)`. Effects:
  `alloc`, `async`.
- `future_poll %f, %w, state` consumes the future handle and the state,
  polls the body once with the state, and returns
  `(poll<T>, future<R, T>, state)`. The state is passed in and out; it is
  never stored in the future. On `ready(T)` the returned handle is ready;
  `future_take` consumes it and yields `T`. On `pending` the returned
  handle is the suspended future. The waker `%w` is notified when the
  future becomes ready. Effects: `async` plus the body's row `R`.
- `future_take %f, state` consumes a ready future and returns `(T, state)`.
  A `future_take` on a non-ready future traps with T26.
- `future_waker %f, state` returns `(waker, state)`; the waker is a
  non-linear handle that can be copied and does not own the future.
  `wake %w, state` marks the future ready; waking a completed or cancelled
  future is a no-op. Effects: `async`.
- `future_cancel %f, state` consumes the future and runs its cancellation
  cleanup. It returns `(i1, state)`: 1 when a cancellation was committed,
  0 when the future was already complete and its result was discarded.
  Effects: `async` plus the cleanup's row.
- `future_drop %f, state` consumes the future and releases its captures. If
  the future is suspended, it runs the cancellation cleanup. Effects:
  `async` plus the cleanup's row.
- `future_submit %f, state` consumes the future and splits the parent
  state into the task state and the parent state with a synchronization
  split. It returns `(task<R, T>, state)`. The task runs on the module's
  executor. Effects: `async`, `sync`, `alloc`.
- `task_await %t, state` awaits a task, merges the task state into the
  parent state, and returns `(T, state)`. Effects: `async`, `blocking`,
  and the task's control effects.
- `task_cancel %t, state` and `task_drop %t, state` cancel or destroy a
  task and merge or discard its state. Effects: `async`, `blocking`, and
  the cleanup's row.

The task handle holds the task's state token as a linear capability. The
state token is not stored in memory; the executor invokes the task with the
state token and returns it. A task handle is linear and is consumed by
await, cancel, or drop. A task's uncaught failure, exception, or trap is
delivered to await; a detached task's uncaught outcome is an uncaught task
termination.

`poll<T>` is a built-in sum type with the variants `pending` (payload
`unit`) and `ready` (payload `T`). `channel_result<T>` is a built-in sum
type with the variants `closed` (payload `unit`) and `value` (payload `T`).
The two types are available with `coda.v1.async` and `coda.v1.channels`
respectively. They are ordinary tagged values and can be matched with the
enum operations.

### 16.2 Suspension points and linearity

`suspend` is the suspension point inside a coroutine body:

```
%s1 = suspend, state %s0
```

It consumes the state token, returns `pending` with the state to the
poller, and resumes with the state supplied by the next poll. Its effect
is `async`; it has no trap. The state token is passed in and out and is
never stored in the future. `cancel_checkpoint` is an explicit
cancellation point with the `async` effect; if a cancellation is pending,
it runs the cleanup and returns the cancelled outcome.

No linear value other than the state token passed through the suspension
may be live across a `suspend`. A region token, future handle, task
handle, thread handle, continuation, handler scope, or certificate must be
consumed before `suspend`; otherwise the verifier reports V638. A function
that suspends declares `async`. A function that polls a future contributes
the future body's row; the poller must cover it.

The future handle is one-owner. A use of a consumed future handle is
rejected with V638 or V604. A future cannot be stored in memory or an
aggregate because it is linear. A local future is polled by its owner; a
future that must run on another thread is submitted and becomes a task.

### 16.3 Cancellation, commit order, and cleanup

Each suspension point is a commit point. Effects before the last
suspension are committed and observable. A cancellation is delivered at the
next `suspend` or `cancel_checkpoint`; effects after the commit point are
not executed. Cleanup runs for live resources in reverse acquisition
order. Cleanup is not cancelled. A `shield` is a frontend flag that delays
the cancellation check; the runtime does not deliver a cancellation during
cleanup.

A cancellation does not unwind through exceptions. It returns a cancelled
outcome at the checkpoint or the cancel instruction. An exception or
failure thrown during cleanup replaces the cancellation outcome and
propagates; the future is destroyed. A cancelled future's handle is
consumed and its result is discarded.

`max_suspensions` counts `suspend` executions in the function and the
threads and tasks it joins or awaits. The resource checker requires a
finite static bound on every path and rejects an unbounded suspension loop
with V815. Exceeding the bound traps with T34.

### 16.4 Reference interpreter future model

The interpreter models a future as a suspended state machine with
non-linear captures. `future_poll` runs the body until a `suspend` or a
completion; `suspend` returns `pending`; a waker sets a ready flag. The
scheduler polls ready tasks in a deterministic queue order. A local future
is polled by its owner; a submitted task is polled by the executor. A
cancellation is delivered at the next checkpoint and runs cleanup
synchronously. A run that depends on an executor or a schedule not modeled
by the interpreter is `Inconclusive(unsupported_model)`. The interpreter
does not store a state token in a suspended frame.

## 17. Effect handlers and continuations

### 17.1 Handler values and installation

`handler<H>` is a linear handler value. `H` is a closed row of handled
operations with explicit items and no tail. `handler_new @impl` constructs
a handler from an implementation function with the uniform handler ABI.
`handler_install %h, state` consumes the handler and installs it on the
current thread's handler stack; it returns `(handler_scope, state)`.
`handler_remove %scope, state` removes the handler, runs its cleanup, and
consumes the scope. The `handler` state effect covers installation,
removal, performance, resumption, and abort.

A `handler_scope` is linear. It must be consumed by `handler_remove` or by
a state-consuming terminator of the current function. A terminator that
consumes the state removes every handler scope of the function and runs
the cleanup before transferring control. A path that leaves a handler scope
live and continues is rejected with V603 or V605.

`perform @op(args), state` performs the operation `@op`. It contributes the
operation item `@op` and the `handler` token, consumes and produces the
state, and transfers to the nearest installed handler for `@op`. The
handler clause receives the operation arguments and a one-shot continuation
`cont<A, B>`. The continuation captures the current thread's stack up to
the handler and the state. The continuation is linear and one-shot.

`resume %cont, %value, state` resumes the continuation with a value of type
`A` and returns the operation's result of type `B`; it consumes the
continuation. `abort %cont, %value, state` aborts the continuation, returns
`%value` of type `B` to the perform site, runs the handler's cleanup, and
consumes the continuation. A handler clause must consume its continuation
exactly once by `resume` or `abort`; a clause that returns without consuming
it is rejected with V634.

### 17.2 Handler effect row

Installing a handler with `H` requires every item of `H` to be an explicit
item of the ambient row. The residual row is `(ambient \ H) ∪ R_handler`,
where `R_handler` is the row of the handler clauses and their cleanup. The
verifier checks that the handler handles every item of `H` and that the
residual row covers the body. A handler whose `H` is not a subset of the
ambient row is V633. An operation performed under a handler that does not
handle it propagates to the next handler or to the caller; the function's
residual row includes it.

A `perform` with no installed handler in the thread and no matching item in
the function's residual row traps with T28. A continuation is valid only
while its handler is installed. Using a continuation after the handler is
removed traps with T27; the verifier rejects a provable escape with V634.
A continuation cannot cross a thread boundary; the verifier rejects a
`cont` passed to a thread instruction with V636.

### 17.3 Cleanup and failure relation

`handler_remove` runs the handler's cleanup. An abort or escape runs the
continuation's cleanup. A state-consuming terminator removes the function's
handler scopes and runs their cleanup. The cleanup's effects are part of
`R_handler`. An exception thrown during cleanup unwinds and replaces the
current outcome.

A recoverable failure `fail<T>` is a built-in control operation. The `try`
instruction of section 18 is a handler for `fail<T>`. An effect handler
does not intercept a trap, an exception, or a cancellation; those are
separate mechanisms. A handler clause that throws unwinds through the
handler, and the handler's cleanup runs during the unwind.

### 17.4 Runtime and reference model

The handler stack is part of the thread state. A handler value has a
uniform runtime ABI: a code pointer, an environment pointer, and the
handled row identity. The continuation captures the stack segment and the
state. The backend implements the handler stack by stack switching or by a
CPS lowering; the ABI owner records the chosen convention. The reference
interpreter models the handler stack and continuation capture explicitly.
It enforces one-shot use, reports T27 and T28 for invalid use, and reports
a continuation escape as V634 when the verifier can prove it.

## 18. Recoverable failure and attempt

### 18.1 Failure values and control

A recoverable failure carries a value of a declared failure type. `fail<T>`
is a built-in control operation; its token image is `fail`. A failure is a
control effect, not a trap. It does not terminate the process unless it is
uncaught at the boundary.

`fail T, %value, state` is a terminator that raises a failure with
payload `%value` of type `T`. It consumes the state
and has the `fail` control effect. The failure transfers to the nearest
`try` handler for that failure in the current thread; if none exists, it
propagates out of the function as a failure return, and the function
declares `fail`.

`try @callee(args) catch @handler` calls `@callee` and installs a handler
for the callee's `fail` effects. The handler is a function
`(state, T) -> (R..., state)` when the try has a state token, or
`(T) -> (R...)` when it is state-pure; the try's result types match the
handler's results and the callee's normal results. The callee's `fail<T>`
effects are discharged. The try's row is
`(callee row \ fail<T>) ∪ handler row`. If the handler itself fails, the
try's row includes `fail`. The try consumes and produces the state when its
row contains a state effect; a state-pure try has no state operand or
result. A malformed handler is V635.

`alloc_try` is the fallible allocation instruction. It returns
`(ptr<AS>, i1, state)`: on failure the pointer is null and the flag is 0.
It has the `alloc` effect and traps with T2, T4, and T6 for a size,
address-space, or permission error; it does not trap T18. A source
allocation failure is lowered to a check of the flag followed by a `fail`
or a result value. Core `alloc` remains terminal with T2 and T18. A
recoverable allocation failure is never represented by a Coda trap.

### 18.2 Trap boundary and cleanup

A Coda trap is terminal and cannot be caught. A `fail` is recoverable and
typed. A source `fail` must not lower to a trap. A function that declares
`fail` is not total; a function that catches all of its failures and
declares no residual `fail` may be total in its residual row.

On the failure path, the callee's state at the fail point is passed to the
handler. The callee's stack origins are invalidated at function exit; the
handler runs with the state at the fail point and with the callee's cleanup
already applied. The handler's cleanup runs on the failure path. A failure
from a spawned thread is delivered to join or await and the parent's row
includes `fail`; a detached thread's uncaught failure is an uncaught thread
termination.

The `with attempt` construct lowers to `try` over an outlined function.
The handler converts the failure into a result value. An uncaught failure
at the process boundary is a distinct termination outcome, not a T-code.

## 19. State regions

### 19.1 Region tokens and effect rows

A module may declare `region @r`. The effect item `state<@r>` has token
image `region`. A region token `region<@r>` is a linear state token
restricted to the region's origins. A function with the `state<@r>` effect
has a `region<@r>` parameter and result; the position rule is fixed in
`state-tokens-and-linearity.md`.

A function with only region state effects has the region tokens as its
state tokens and no global `state` token. A function with both a region
effect and another state effect has the global `state` token first, then
the region tokens in declared order; the results have the region tokens in
declared order, then the global `state` token last. A memory instruction's
state operand may be `state` or `region<@r>`; the verifier checks the
pointer's origin against the grants of the consumed token.

`region_create @r, %ptr, %len, state` partitions the global state. The
region token receives the grants that intersect the range
`[%ptr, %ptr + %len)`; the global state retains the rest. The range must
be within a live origin. `region_join %region, state` returns the region's
grants to the global state. `region_split %region, %cert` partitions a
region token by a disjointness certificate; `region_merge %ra, %rb` merges
two `region<@r>` tokens from a matching split or synchronization split. The
certificate and synchronization rules are the same as for `state_split`
and `state_merge`.

A region token's grants are a subset of the state's grants at creation.
The verifier checks that a function with a region effect accesses only the
region's origins; an access outside the region is V612 or V641. A region
token cannot be captured by a future, passed to another thread, or stored
in memory. A region effect is thread-local.

### 19.2 Local state elimination and resources

A region created and joined within a function does not escape. The
function has no residual region effect, and the frontend may eliminate the
local state. Coda verifies that the region token is consumed exactly once.
A region effect that escapes the function remains in the function's row
and its region token appears in the signature.

A region's work, operation, allocation, and suspension quantities count in
the enclosing function's resource contract. A region used in a concurrent
split or a parallel composition follows the `par` rule of section 8; the
bounds add. A region token itself has no resource bound.

## 20. Garbage collection

### 20.1 GC references and origins

`gc<AS>` is a non-linear reference to a GC-managed origin. `gc_alloc`
creates a GC origin with the kind `gc` and the initial authority `read`,
`write`, `atomic`, and `volatile`. A GC origin has no owner capability;
`free` of it is V615 and traps with T11. GC references are shared and
non-linear.

A GC reference cannot be converted to or from an integer; `ptrtoint` and
`inttoptr` on a GC reference are V617. This permits a moving collector. A
`ptr_add` or `ptr_sub` on a GC reference preserves the GC origin and is
allowed within the object. The reference interpreter uses a non-moving
mark-sweep collector.

`gc_alloc gc<AS>, <size>, align <align>, state` returns `(gc<AS>, state)`. It has
the `alloc` and `gc` effects and traps with T2, T4, T6, and T18. The origin
has an empty initialized set and an empty provenance map, like `alloc`.

### 20.2 Roots, barriers, and collection

Module globals of GC type are roots. A stack slot marked with `gc_root` is
a root; `gc_unroot` removes the mark. Live SSA values of GC type are roots
at a safepoint. The verifier requires a GC reference stored in a stack slot
across a safepoint to be rooted.

`gc_barrier %object, %new, state` records that `%new` is reachable from
`%object`. It has the `gc` effect and traps with T30 when `%object` is not
a GC origin. Every store of a GC reference into a GC origin must be
followed by a `gc_barrier` in the same block with no intervening safepoint;
a missing barrier is V640.

`gc_safepoint, state` is a cooperative safepoint; `gc_collect, state`
requests a collection. Both have the `gc` effect and no trap. The collector
marks from the roots and reclaims unreachable GC origins. It does not
reclaim a stack, heap, arena, global, or external origin. A use of a
reference to a collected origin traps with T8. A correct program has no such
reference.

### 20.3 State, ownership, threads, and traps

GC liveness is determined by the collector's roots, not by the state
token. The state token orders mutations, barriers, and safepoints. A GC
origin is not owned by the state; source ownership of a GC reference is a
frontend concern.

Each thread has its own roots. A collection requires all threads to reach a
safepoint or be stopped by the collector. A thread exit unroots its stack
and thread-local roots. A GC object reachable from a shared root survives.
A GC reference in a channel buffer or an exception object is a root while
the channel or exception is live.

The `gc` state effect is required for every GC instruction. A target that
cannot support GC rejects the module with V723. The reference interpreter
models roots, barriers, safepoints, and a mark-sweep collection. A run that
depends on a moving collector is `Inconclusive(unsupported_model)`.

## 21. Exceptions and unwinding

### 21.1 Exception values and throw

`exception` is an opaque non-linear handle type. A module may declare:

```
exception @parse_failed : i32
```

The declaration gives an exception tag with a payload type. `throw @name,
%value, state` creates an exception object with the tag and payload and
raises it. It is a terminator with the `throw` control effect; it consumes
the state. `exception_tag %e` returns the `i32` tag of a caught exception;
`exception_payload T, %e` returns the payload of type `T` and traps with T29
when the tag or payload type does not match.

`try_exc @callee(args) catch @handler` calls `@callee` and installs an
exception handler for exceptions thrown by the callee. The handler is a
function `(state, exception) -> (R..., state)` when the try has a state
token, or `(exception) -> (R...)` when it is state-pure; the try's result types
match the handler's results and the callee's normal results. The callee's
`throw` effect is discharged. The try's row is
`(callee row \ throw) ∪ handler row`. A handler that rethrows contributes
`throw`. The try consumes and produces the state when its row contains a
state effect; a state-pure try has no state operand or result.

### 21.2 Landing pads, cleanup, and resume

`landingpad` is the entry of a handler or cleanup pad. It receives the
exception handle and, when the pad function has a state token, the state
from the unwinder and produces them as results; it is only allowed as the
first instruction of a handler function or of a function-level unwind pad
block.

A function with the `throw` effect may declare an `unwind ^pad` block. The
pad starts with `landingpad`, runs cleanup, and ends with `resume_unwind`
or a normal return when it catches. The pad is entered only by unwinding.
`resume_unwind %e, state` rethrows the exception after cleanup; it is a
terminator with the `throw` effect and consumes the state.

When a frame is unwound, its landing pad runs before its stack origins are
invalidated; the state at the throw point is passed to the pad. Handler
cleanup runs in reverse order. An exception thrown in cleanup replaces the
original exception and unwinds from the cleanup.

The exception object is owned by the unwinding runtime. Its lifetime is
the dynamic extent of the handler that catches it. After the handler
returns or resumes the unwind, the exception handle is invalid; a use of it
is V639 or traps with T29.

### 21.3 Trap boundary, async, and threads

A trap is terminal and cannot be caught. An exception unwinds and can be
caught. An uncaught exception is a distinct termination outcome, not a
T-code. A function that can throw declares `throw`, not necessarily `trap`.

An exception thrown in a future body propagates to the poller; the poll
instruction's row includes `throw`. A cancellation cleanup that throws
propagates as an exception. A child thread's uncaught exception is
delivered to join or await as an exception in the parent; a detached
thread's uncaught exception is an uncaught thread termination.

The unwinding ABI is an external contract. It defines the exception object
layout, the personality routine, the landing pad table, the frame
unwinding, the rule that unwinding does not cross an unprepared external
frame, and the catch and resume protocol. The ABI and backend owners record
the convention. A target that cannot support unwinding rejects the module
with V724.

## 22. Dynamic linking, core debug, and runtime feature dispatch

### 22.1 Dynamic linking

The `dynamic` state effect covers a dynamic symbol resolution, a library
load or unload, and a dynamic relocation. A module may declare a dynamic
import or a dynamic export; the loader contract is an external assumption
and the verifier checks the declaration and the handle use, not the
loader.

- `dynamic_load @library, state` returns `(module_handle, state)`. Effects:
  `dynamic`, `external`. Traps: T32, T18.
- `dynamic_resolve %handle, @symbol, state` returns `(ptr<AS>, state)`. The
  pointer has an external origin declared by the loader contract. Effects:
  `dynamic`, `external`. Traps: T32.
- `dynamic_unload %handle, state` unloads the library and invalidates its
  origins. Effects: `dynamic`, `external`. Traps: T32.

A `dynamic_resolve` result is an external origin; its signature and
lifetime are recorded by the loader contract. A call through the resolved
pointer uses `call_indirect` with the declared function type. A pointer to
an unloaded origin traps with T8. The reference interpreter binds a
dynamic import statically when the symbol is available; it does not model
dynamic loading or relocation, and a run that depends on them is
`Inconclusive(unsupported_model)`. A target that cannot support dynamic
linking rejects the module with V722.

### 22.2 Core debug

A core debug record is metadata. It has no effect token, no instruction,
and no trap. It does not consume the state, does not change trap order,
does not change effects, and does not change a resource bound. The
verifier checks the encoding of a debug record; a record that would alter
execution semantics is V644. A pass must preserve the debug record when the
artifact carries it. The `coda.v1.debug` feature is required for a core
debug record.

### 22.3 Runtime feature dispatch

`feature_test @feature` returns `i1`: 1 when the running target supports the
named feature, 0 otherwise. It is pure, has no effect, and has no trap. The
target descriptor must declare runtime feature detection support; otherwise
the module is rejected with V706. The result is fixed for one execution. A
pass may fold the result to a constant only when the target descriptor
fixes the feature for the whole program.

A function may carry a `requires { feature, ... }` attribute. Calling a
function whose required feature is absent traps with T33 at the checked
entry, unless the verifier proves the feature is available for the whole
target. The feature requirement is part of the function identity and its
ABI. A function with `requires` cannot be inlined into a caller that lacks
the feature unless the caller guards the call; the pass preserves the
guard. The `coda.v1.feature_dispatch` feature is required. A malformed
`feature_test` or `requires` attribute is V643. A target that cannot
support runtime feature detection rejects the module with V725.
