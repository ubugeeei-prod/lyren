# State tokens and linearity

[← 10-access-03](10-access-03.md) · [Contents](README.md) · [11-state-02 →](11-state-02.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 1 of 3

This chapter continues in the following files.

- [11 · 6. Split, merge, and certificates](11-state-02.md)
- [11 · 10. Examples](11-state-03.md)

Status: normative for Wire v1. This file fixes the state token, the
linearity rules, branch and switch transfer, join permission
intersection, `state_split`, `state_split_sync`, `state_merge`,
`cert_disjoint`, the synchronization trust boundary, and the treatment
of state-pure functions. It uses the types, instructions, effects, trap
codes, and verifier error codes fixed by `../36-registry.md`. The memory
facts carried by the state are defined in `memory-model.md`. The
instruction reference is in `instructions-memory.md`. The effect and
concurrency rules are in `effects-and-concurrency.md`.

## 1. Scope

Coda represents memory and effect order with an explicit linear state
token. The token is an SSA value of type `state`. It is not a value in
memory, not a field of an aggregate, not a global, and not a function
reference. It orders the memory and effect events of one execution path
and carries the permission, initialization, liveness, and provenance
facts defined by the memory model.

The file defines:

- the state token and its content;
- linearity and the use-exactly-once rule;
- the legal positions of a linear value;
- branch and switch exclusive transfer;
- the control-flow join and the permission intersection;
- the split and merge instructions and their certificates;
- the synchronization trust boundary;
- the state-pure, total, and pure function categories;
- the per-thread state token and the linear handle types of the v1
  feature set: region tokens, futures, tasks, thread handles,
  continuations, handlers, and handler scopes;
- state regions and their effect rows;
- split and merge with threads, futures, and state regions;
- the verifier error codes in the V60x and V62x families;
- correct and incorrect examples.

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
| `coda.v1.channels` | a `channel<T>` type or a channel instruction |
| `coda.v1.async` | a `future` or `task` type, a future or task instruction, `suspend`, `cancel_checkpoint`, or the `async` effect |
| `coda.v1.handlers` | a `handler` or `cont` type, a handler instruction, or the `handler` effect |
| `coda.v1.effect_rows` | an effect row with a row variable or allowance, a declared `effect` operation, or a parameterized operation item |
| `coda.v1.gc` | a `gc<AS>` type, a GC instruction, or the `gc` effect |
| `coda.v1.fail` | `fail`, `try`, `alloc_try`, or the `fail` effect |
| `coda.v1.state_regions` | a `region` declaration, a `region<@r>` type, a region instruction, or the `region` effect |
| `coda.v1.exceptions` | an `exception` declaration, an `exception` type, `throw`, `try_exc`, `landingpad`, `resume_unwind`, or the `throw` effect |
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

## 2. Intuition

A state token is the right to perform the next effect. An effectful
instruction consumes the token and returns its successor. Two
instructions cannot consume the same token on the same path, because
the second consumption would be a second use of a linear value. A
function that performs memory or effect operations therefore has exactly
one state parameter at entry and exactly one state result at exit. A
state-pure function has no token and cannot perform state effects.

A conditional branch does not duplicate the token. It passes the same
token to every successor edge, and only the selected edge executes. The
verifier treats the edge uses as mutually exclusive uses of one linear
value. A switch does the same for every case and the default edge.

A join combines states from different paths. It keeps only the facts
that hold on every path. In particular, authority is the intersection of
the incoming grant sets. A join cannot mint authority. A fact that is
present on one path and absent on another is absent at the join.

A split creates two states for concurrent use. It requires a verified
disjointness certificate or a declared synchronization protocol. The
certificate is a linear token produced by `cert_disjoint`; it is consumed
by `state_split` and cannot be used elsewhere. A split under a declared
protocol relies on an external assumption: the verifier checks the
declaration, records it in the module contract, and does not prove the
protocol implementation. A merge consumes two states and produces one.
Its authority is the union of the two grant sets from the matching split
or sync. A control-flow join intersects the grant sets of the incoming
edges. Neither a merge nor a join can mint authority.

## 3. Definitions

### 3.1 State token

A state token is a linear SSA value of type `state` or of a region state
type `region<@r>`. Its abstract content is:

- the allocation table with origin, generation, address space, base,
  size, alignment, kind, status, initial grants, initialized bytes,
  provenance fragments, owner pointer, and arena or thread identity;
- the current authority grant set;
- the effect-order position of the path;
- the thread event history and the external trace prefix set;
- the arena contexts;
- the synchronization state relevant to the module's memory profile;
- the current thread identity and the per-thread state;
- the handler stack and the installed handler scopes;
- the GC root set and the collection state;
- the dynamic loader handles and the feature-dispatch facts.

The token is a semantic object. It has no memory representation. A
`state` value cannot be loaded, stored, bitcast, compared, selected,
placed in a struct, enum, array, or global, passed as a function
reference, or converted to an integer. A placement of `state` in memory
or an aggregate is rejected with V310 or V629.

### 3.2 Certificate token

A certificate token is a linear SSA value of type `cert`. It is produced
by `cert_disjoint` and consumed by exactly one `state_split`. It records
two byte ranges, their origins, their generations, their address spaces,
and the proof that the ranges are disjoint. It has no memory
representation and no runtime value. A `cert` cannot be stored, placed
in an aggregate, returned, passed to a call, or used by any instruction
other than `state_split`. The result of `cert_disjoint` must be consumed
by a `state_split` in the same block, and no state-consuming or
state-producing instruction may occur between the `cert_disjoint` and the
`state_split`. A `cert` may not be passed through a block parameter or a
branch or switch edge; such a use is rejected with V606. This ordering
rule ties the certificate's facts to the state at the consuming split. A
placement of `cert` in memory or an aggregate is rejected with V310 or
V629. A `cert` used by another instruction is rejected with V606. A
malformed or unproved certificate is rejected with V622.

### 3.3 Linear value

The core linear types are `state` and `cert`. The v1 feature set adds the
linear handle types `region<@r>`, `future<R, T>`, `task<R, T>`,
`thread<R, T>`, `cont<A, B>`, `handler<H>`, and `handler_scope` (section
12). A linear value is defined once and must be used exactly once on every
execution path that continues. The legal positions of a linear value are:

- a function parameter;
- a function result;
- a block parameter;
- an instruction result;
- an instruction operand;
- a terminator operand.

The legal positions are restricted by the linear type. `state` may appear
as a function parameter, a function result, a block parameter, an
instruction result, an instruction operand, a call argument, a return
argument, a trap, unreachable, or diverge operand, or a tail-call
argument. `cert` is restricted as described in section 3.2. The linear
handle types are restricted as described in section 12.

A linear value may not be:

- stored in memory;
- placed in a struct, enum, or array;
- used as a global initializer or a global value;
- passed through a global;
- selected by `select`;
- compared by `icmp` or `fcmp`;
- converted by `bitcast`, `ptrtoint`, `inttoptr`, or `addrspacecast`;
- duplicated by any instruction other than the split instructions;
- dropped on a path that continues.

A linear handle may be passed as a function argument or returned by a
function when the callee's signature declares the handle type. A handle
may be transferred to another thread only by the thread instructions of
section 14. A handle may not be captured by a future body; the verifier
rejects a linear capture with V638.

### 3.4 Use

A use of a linear value is an occurrence of the value as an operand of an
instruction or terminator, as an edge argument of a branch or switch, as
a call argument, as a return argument, or as a trap, unreachable, or
diverge operand. A definition alone is not a use. A block parameter that
receives the value is a new definition, not a use of the predecessor's
value; the edge argument is the use of the predecessor's value.

The verifier counts uses per path. A value that is used by an instruction
and then by a later instruction on the same path is used twice and is
rejected with V604. A value that is passed to two successor edges of a
branch is used once per path, because the edges are mutually exclusive.
A value that is passed to two successors of a switch is used once per
path for the same reason. A `cert` is not passed through a block parameter
or an edge argument; an edge argument of type `cert` is rejected with
V606.

## 4. Linearity judgment

### 4.1 Function parameters and results

A function with one or more non-region state effects has exactly one
`state` parameter and exactly one `state` result. The state parameter is
the first parameter. The state result is the last result. A function with
no state effect has no `state` parameter and no `state` result. A function
with a `state` parameter but no state effect is rejected with V601 or
V316. A function with a state effect but no `state` parameter is rejected
with V600. A function with more than one `state` parameter or more than
one `state` result is rejected with V602 or V600. A function with a
`state` result but no state effect is rejected with V601.

A function with region effects has a `region<@r>` parameter and result for
each region effect (section 13). A function with only region state effects
has the region tokens as its state tokens and no global `state` token. A
function with both a region effect and a non-region state effect has the
global `state` parameter first, then the region tokens in declared order;
the results have the region tokens in declared order, then the global
`state` result last.

A state parameter must be consumed exactly once on every path from the
entry block to a continuing exit. A state result must be produced by
exactly one `return` on every path, or by a tail call whose callee has a
state result. The `return` instruction's last argument is the state
result. A `trap`, `unreachable`, or `diverge` terminator consumes the
state if the function has a state token. A function with a state token
cannot reach a terminator that neither returns nor consumes the state;
the verifier reports V605.

The `fail`, `throw`, and `resume_unwind` terminators consume the state
when the function has a state token, with the same rule.

### 4.2 Instruction use

An effectful instruction consumes one state operand and produces one
state result. The state operand is the last value operand of the
instruction, and the state result is the last result. The result is a new
linear value; the consumed operand is not available after the
instruction. The verifier checks:

- the state operand has type `state`; otherwise V602;
- the state operand is the unique current token on the path; otherwise
  V603 or V604;
- the state result is used exactly once on every path; otherwise V603,
  V604, or V605;
- the instruction's state effects and, when its Traps field is non-empty,
  its `trap` control effect are covered by the function's effect set;
  otherwise V624.

A state-consuming instruction with no state operand is rejected with
V600. An instruction that does not consume state but has a state operand
is rejected with V601. A state operand in a position other than the last
value operand is rejected with V501 or V602.

An instruction with a non-empty Traps field contributes the `trap`
control effect to its containing function's effect set. A function that
contains a trapping instruction therefore declares `trap` in addition to
its state effects. A `call` or `tailcall` contributes the callee's
control effects, so a caller of a callee that declares `trap` or
`diverge` declares the corresponding token.

### 4.3 Calls

A call to a function with state effects consumes one state operand and
produces one state result. The state operand is passed as the callee's
first parameter. The state result is the callee's last result. The call
instruction's result list contains the state result in the position fixed
by the callee signature. A call to a state-pure function consumes no
state and produces no state result. A call to a state-pure function with
a state argument is rejected with V512 or V601. A call to a state-effect
function without a state argument is rejected with V512 or V600.

A call to a function with region effects passes and receives one
`region<@r>` operand for each region effect in the declared order, in
addition to the global `state` token when the callee has one. A call to a
function with only region effects has the region tokens in place of the
global state token. The linear use of every region token is checked as for
the global state token.

A function's declared effect set must be a superset of the effects of
every instruction and every call in its body. A call to a function with a
state effect requires the caller to declare that effect or a superset. A
caller with a state token must pass it to a state-effect callee. A caller
without a state token cannot call a state-effect callee. The verifier
reports V624 when the callee effect is not covered or a required effect
token is absent from the declaration.

### 4.4 Tail calls

A `tailcall` or `tailcall_indirect` transfers control without returning.
If the callee has state effects, the caller's state is passed as the
callee's first argument. No state remains after the tail call. If the
callee is state-pure and the caller has a state token, the caller's
result list contains a `state` result while the callee's result list does
not, so the tail call does not match the caller's signature; the verifier
reports V514. The check order places V514 before the linearity check that
would otherwise report V605, so V514 is the reported code. If the caller
is state-pure and the callee has state effects, the call is rejected with
V512 or V601. A tail call must match the caller's signature in calling
convention, effects, parameter types, and result types; otherwise V514.

### 4.5 Terminators

The terminator rules are:

- `return` returns the state as its last argument when the function has a
  state effect. The state argument must be the unique current token.
- `trap` consumes the state when the containing function has a state
  token. The syntax is `trap T<code>, state %s`. A trap without the state
  operand in a stateful function is rejected with V600. A trap with a
  state operand in a state-pure function is rejected with V601.
- `unreachable` consumes the state when the containing function has a
  state token. The syntax is `unreachable, state %s`. The trap code is
  T0.
- `diverge` consumes the state when the containing function has a state
  token. The syntax is `diverge, state %s`. The effect is `diverge`.
- `br` and `switch` pass the state to every successor edge. The edge uses
  are mutually exclusive. A successor block parameter of type `state`
  receives the state. A branch or switch in a stateful function that
  omits the state on an edge is rejected with V605. A state operand on an
  edge of a state-pure function is rejected with V601.

## 5. Branch, switch, and join

### 5.1 Exclusive transfer

A branch passes the same state to every successor edge. The state is not
duplicated at run time; only the selected edge executes. The verifier
treats the set of edge uses as one use per path. The rule is:

- The branch condition is `i1`; otherwise V415.
- Every successor edge has the same arity and types as the successor
  block parameters; otherwise V412 or V413.
- The edge operands are evaluated simultaneously before any successor
  block parameter is assigned. A state passed on an edge is evaluated
  once and assigned to the successor parameter.
- If the function has a state token, every successor edge passes a state
  to a `state` block parameter. A path that reaches a successor without a
  state is rejected with V605.
- If the function has no state token, no edge passes a state; otherwise
  V601.

A switch has the same rules for every case edge and the default edge. The
switch value is an integer; the cases are unique constants; the default
is required; otherwise V416, V417, or V418. Every case edge and the
default edge pass the state.

### 5.2 Join

A block with multiple predecessors and a `state` block parameter is a
join. The verifier computes the joined state from the incoming edge
states. The join is a meet:

- **Authority.** The authority grant set at the join is the intersection
  of the grant sets of the incoming edges. An origin that is not live on
  every incoming edge has no grant at the join. A grant that is present on
  one edge and absent on another is absent at the join. The join cannot
  mint authority.
- **Liveness.** An origin is definitely live at the join only when it is
  live on every incoming edge. An origin that is live on one edge and
  freed on another is not definitely live; a use of a pointer to it is
  rejected with V613 or traps with T8. An origin that is allocated on one
  edge and not present on another is not definitely live at the join.
- **Initialization.** A byte is definitely initialized at the join only
  when it is initialized on every incoming edge. A byte that is
  initialized on one edge and uninitialized on another is uninitialized
  at the join; a read is rejected with V610 or traps with T7.
- **Provenance.** A pointer cell has a complete provenance descriptor at
  the join only when every incoming edge has a complete descriptor for
  that cell. A pointer cell that is fragmented on one edge is fragmented
  at the join.
- **Trace.** The trace prefix set at the join is the union of the trace
  prefix sets of the incoming edges. The join does not require the paths
  to emit the same trace. The reference interpreter explores each prefix.
- **Arena and thread facts.** The arena contexts and thread facts at the
  join are the intersection of the incoming facts. A context that is
  present on one edge and absent on another is not available at the join.

The join result is a new state value. The verifier checks that the join's
block parameter is used exactly once on every path from the block. The
join does not require the incoming states to have the same identity; each
edge supplies its own state. The join is valid only when the incoming
edges have compatible state types and the block parameter type is
`state`.

A join that would use a permission not present on every path is rejected
with V612. A join that would use an origin not live on every path is
rejected with V613. A join that would read a byte not initialized on
every path is rejected with V610. The verifier may accept the join and
reject the later use instead; the rejection code is the code of the
first unproved condition.
