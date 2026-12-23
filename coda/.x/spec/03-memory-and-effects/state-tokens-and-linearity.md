# State tokens and linearity

Status: normative for Wire v1. This file fixes the state token, the
linearity rules, branch and switch transfer, join permission
intersection, `state_split`, `state_split_sync`, `state_merge`,
`cert_disjoint`, the synchronization trust boundary, and the treatment
of state-pure functions. It uses the types, instructions, effects, trap
codes, and verifier error codes fixed by `../MASTER-LEDGER.md`. The memory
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

## 6. Split, merge, and certificates

### 6.1 `cert_disjoint`

`cert_disjoint` takes two pointers and two `i64` lengths:

```
%c = cert_disjoint %a, %len_a, %b, %len_b
```

It produces a linear `cert` and consumes no state. It has no effects and
no traps. The verifier checks:

- both pointers are not null and have live origins with matching
  generations; otherwise V613;
- both lengths are non-negative; a negative length is V622;
- both ranges are within their origins using subtraction; otherwise
  V611;
- the two ranges are disjoint. Two ranges in different address spaces
  are disjoint. Two ranges in the same address space are disjoint when
  they do not overlap. A zero-length range is disjoint from every range,
  but its pointer still requires a live origin;
- the certificate records both origins, both generations, both address
  spaces, both offsets, and both lengths. A certificate that does not
  record these facts is malformed and is rejected with V622.
- the certificate is consumed by a `state_split` in the same block as the
  `cert_disjoint`, with no state-consuming or state-producing instruction
  between them; otherwise V606.

`cert_disjoint` does not grant authority. It proves that the two ranges
do not overlap. The certificate is consumed by exactly one `state_split`
in the same block as the `cert_disjoint`; no state-consuming or
state-producing instruction may occur between them, and the certificate
may not be passed through a block parameter or an edge. A certificate
that is not consumed on a continuing path is a linearity violation (V603
or V605). A certificate consumed twice is V604. A certificate used by an
instruction other than `state_split` is V606. A certificate placed in
memory or an aggregate is V629.

### 6.2 `state_split`

`state_split` consumes a state and a certificate and produces two states:

```
%sa, %sb = state_split %s, %c
```

The instruction has the `sync` effect and no trap. The verifier checks:

- the certificate is the unique current certificate and was produced by
  `cert_disjoint`; otherwise V606 or V622;
- the state is the unique current state; otherwise V603 or V604;
- both results are used exactly once on every continuing path; otherwise
  V603, V604, or V605;
- the function's effect set includes `sync`; otherwise V624;
- the memory profile allows `sync`; otherwise V625.

The two result states are concurrent states. The verifier computes the
memory accesses reachable under each result state and requires that every
pair of accesses with at least one write is either disjoint or covered by
a declared synchronization protocol. The certificate proves the
disjointness of the two designated ranges. The verifier requires that
every write, atomic, volatile, and MMIO access under `%sa` is confined to
the first certified range, every such access under `%sb` is confined to
the second certified range, or the accesses are otherwise proven
disjoint. Read accesses may overlap; two reads do not introduce a data
race. If the verifier cannot prove the containment or the disjointness,
it rejects the split with V622 or V612.

The two result states partition the input authority grant set. For each
`write`, `atomic`, `volatile`, and `mmio` grant, let `R1` be the first
certified range. The first result receives the part of the grant that
intersects `R1`, and the second result receives the remainder of the
grant; the two parts are disjoint and their union is the original grant.
`read` grants may be duplicated to both results because concurrent reads
do not conflict. The verifier's access analysis enforces that every
concurrent write, atomic, volatile, and MMIO access under each result
stays within that result's certified range, and that a `free` or
invalidation under a result covers only an origin whose full range lies
within that result's certified range. A split that would allow a
concurrent write outside the certified ranges is rejected with V622 or
V612.

`state_split` has no runtime trap. The certificate is a proof and has no
runtime representation. The runtime creates two state values from the
input state. The two states are treated as concurrent by the reference
interpreter and by the memory profile. A program that uses the two
results sequentially is still verified as if they could be concurrent;
the conservative treatment is required because the verifier does not
assume a scheduling order.

### 6.3 `state_split_sync`

`state_split_sync` consumes a state and a sync symbol and produces two
states:

```
%sa, %sb = state_split_sync %s, @protocol
```

The sync symbol is a module-level declaration, not a value. The
instruction has the `sync` effect and traps with T15 on a violation of
the protocol that the reference interpreter models. The verifier checks:

- the sync symbol is declared; otherwise V203 or V623;
- the declaration has a legal kind, ordering, and scope; otherwise V216
  or V623;
- the declaration's scope does not exceed the module's `thread_scope`;
  otherwise V623;
- the function's effect set includes `sync`; otherwise V624;
- the memory profile allows `sync` and the protocol's ordering; otherwise
  V625;
- both results are used exactly once on every continuing path; otherwise
  V603, V604, or V605.

The two result states inherit the input authority grant set; the declared
protocol is the justification for concurrent access to overlapping
ranges. The verifier does not prove that the implementation of the named
protocol is correct. The declaration is an external synchronization
assumption. The assumption is recorded in the module contract and in the
translation-validation record. The protocol's kind, ordering, and scope
are checked syntactically and against the profile; the implementation is
outside the verifier's trust boundary.

The reference interpreter models a minimal synchronization protocol for
each declaration kind, such as matching acquire and release pairs for a
mutex-like declaration. It reports T15 when a violation of that modeled
protocol is observed, for example an unbalanced acquisition or a split or
merge that does not match the protocol. A run that depends on a protocol
the interpreter does not model is `Inconclusive(unsupported_model)`, not a
trap and not a successful execution. A target that cannot implement the
protocol's checks must reject the module with V706 or V623 rather than
emit an unchecked protocol. A violation of the external assumption voids
the guarantee at that boundary; it does not give the optimizer arbitrary
behavior.

### 6.4 `state_merge`

`state_merge` consumes two states and produces one state:

```
%sm = state_merge %sa, %sb
```

The instruction has the `sync` effect and traps with T15 on a violation.
The verifier checks:

- the two operands are the two results of a matching `state_split` or
  `state_split_sync`, or are linearly derived from those results and have
  not been used elsewhere; otherwise V606;
- the operands are not the same state value; otherwise V604;
- the operands have compatible liveness: an origin present in both must
  be live in both or freed in both; an origin present in only one must be
  freed or invalidated before the merge; otherwise V606;
- overlapping grants that are not the same grant; otherwise V606;
- the function's effect set includes `sync`; otherwise V624;
- the memory profile allows `sync`; otherwise V625;
- the result is used exactly once on every continuing path; otherwise
  V603, V604, or V605.

A linearly derived operand is one carried from a split result through a
chain of block parameters and branch or switch edge arguments with no
state-consuming instruction in between.

The result authority grant set is the union of the two input grant sets.
For a matching certificate split, the `write`, `atomic`, `volatile`, and
`mmio` grants are disjoint by construction. For a matching sync split,
the two inputs carry identical grants, which merge idempotently.
Overlapping grants that are not the same grant are rejected by the
verifier with V606 and trap with T15 if reached at run time. An origin
that is present in only one state is not carried into the result; the
merge is valid only when that origin is not live. The
result initialized bytes are the union of the two input initialized sets.
The result provenance fragments are the union of the two input fragments
for disjoint pointer cells; a pointer cell written by both states is
valid only when the two writes are disjoint or atomically ordered, and
the verifier rejects a conflicting pair. The result trace prefix set is
the union of the two input trace prefix sets. The merge cannot mint
authority: every grant in the result must come from one of the inputs and
must be justified by the matching split or sync. A grant that is present
in neither input is rejected with V606.

The merge is the join of the concurrent split. The split's certificate or
protocol is the justification for the concurrent accesses; the merge
restores a single state. The merge does not require the two states to be
identical. It requires them to be the two sides of a matching split and to
have compatible liveness. A merge of unrelated states is rejected with
V606 or traps with T15.

### 6.5 Split and merge with control flow

A split or merge may appear inside a branch. The verifier checks the
linearity of each path. The two results of a split must be used exactly
once on every path that continues. If one result is returned and the other
is used in a later block, the verifier checks that both paths consume
their state. If a result is passed to a join, the join's authority is the
intersection of the incoming states, and the merge rules of section 6.4
apply when a `state_merge` is used.

A state split with a certificate may be used to partition two disjoint
ranges. The certificate is produced before the split and consumed by the
split. The two states may be used in different branches or in the same
block. The verifier treats them as concurrent in either case. A state
split with a sync protocol may be used for a shared range. The protocol
is the external assumption. A merge must follow the split before the
merged state is used for further effects.

## 7. Synchronization trust boundary

A sync declaration has the form:

```
sync @mutex {
  kind mutex
  ordering acq_rel
  scope process
}
```

The closed kind set is `mutex`, `rwlock`, `semaphore`, `atomic`, and
`external`. The closed ordering set is the memory orderings `relaxed`,
`acquire`, `release`, `acq_rel`, and `seq_cst`. The closed scope set is
`thread`, `process`, and `device`.

A sync declaration is an external synchronization assumption. The
verifier checks its syntax, kind, ordering, and scope, and records it in
the module contract. The verifier does not prove that the implementation
of the named protocol is correct. A `state_split_sync` using the sync
symbol inherits that assumption. The assumption is part of the
translation-validation record. The trust boundary is:

- **Inside the boundary:** the Coda module, its state tokens, its
  certificates, its declared effects, its memory profile, and its
  resource contracts.
- **Outside the boundary:** the implementation of the named protocol, the
  thread or device scheduler, the target's atomic instructions, the
  memory consistency of the platform, and the external environment.
- **The assumption:** the named protocol provides the declared exclusion
  and ordering for its declared scope. A violation voids the guarantee at
  that boundary. The verifier does not infer the assumption's truth from a
  C-layout declaration, a comment, a test, or a passed interpreter run.

A sync declaration with kind `atomic` may name a target atomic provider.
A provider that implements core operations with a lock-free algorithm can
be used for atomic instructions. A provider that uses a critical section
cannot advertise lock freedom; its progress guarantee is reported as
unsupported. A retry loop gives no hard latency bound. A device register
is not lowered to a RAM atomic. DMA and MMIO require an explicit device
contract that states visibility and cache maintenance.

The module's memory profile and sync declarations are part of the module
identity and every cache key. A change to a sync declaration invalidates
a cached result that depends on it. A verification failure caused by a
sync declaration is reported before execution and has no execution trace.

## 8. State-pure functions

A function is state-pure when its effect set contains no state effect. It
may contain the control effects `trap`, `diverge`, `fail`, and `throw`.
It has no `state` parameter and no `state` result. It cannot contain an
instruction with a
state effect: `read`, `write`, `alloc`, `free`, `external`, `sync`,
`atomic`, `volatile`, `mmio`, or `trace`. It cannot call a function with a
state effect. It can perform pure computation, call pure or state-pure
functions, and use control instructions and terminators.

A function is pure when its effect set is empty. It has no state effects
and no control effects. It is total when its effect set contains neither
`trap`, `diverge`, `fail`, nor `throw`. A state-pure function may be total
or may trap, diverge, fail, or throw. A pure function is state-pure and
total. These terms describe the
declared effect set. T19 (`stack_overflow`) and T20 (`fuel_exhausted`) are
run-contract traps and are not effect tokens; a pure or total function has no
`trap` effect, but a run contract can still stop its execution with T19 or T20.
A declared effect set may be a superset of the body's effects. In
particular, a function may declare `trap` or `diverge` more widely than
the body requires; the verifier checks coverage of the body by the
declaration, not reachability of every declared token. A declared
`diverge` may therefore record a frontend termination-check result that
the body does not exhibit on every path.
A state-pure function
that calls a state-effect function is rejected with V624. A
state-pure function that declares a state effect is not state-pure by
definition; the verifier checks the declaration against the body.

A state-pure function that contains an instruction with a non-empty Traps
field, or a `trap` or `unreachable` terminator, declares `trap`. A
state-pure function that contains a `diverge` terminator or calls a
callee that declares `diverge` declares `diverge`. A state-pure function
that contains no trapping instruction and no control terminator has the
empty effect set and is pure and total.

A state-pure function may be called from a state-effect function. The call
consumes no state and produces no state result. The caller's state token
is unaffected by the call, except that the callee may trap or diverge as
its control effects declare. A state-pure function may be used as a
function reference and called indirectly; the function reference type must
match the call signature, otherwise V515.

## 9. Verifier error codes

The following V-codes are normative for this file.

| Code | Name | Condition |
| --- | --- | --- |
| V310 | `invalid_linear_type_placement` | `state` or `cert` appears in an aggregate, global, or memory value |
| V314 | `invalid_function_parameter_or_result` | a parameter or result type is invalid |
| V316 | `invalid_effect_set` | an effect set contains an unknown or inconsistent token |
| V405 | `duplicate_block_label` | a block label is duplicated |
| V406 | `undefined_block_label` | a branch target is not a block |
| V407 | `undefined_value` | an operand refers to no definition |
| V408 | `duplicate_value_definition` | a local value is defined twice |
| V409 | `use_before_definition` | a use does not follow its definition |
| V410 | `dominance_violation` | a use is not dominated by its definition |
| V412 | `edge_arity_mismatch` | an edge argument count differs from the successor parameters |
| V413 | `edge_type_mismatch` | an edge argument type differs from the successor parameter type |
| V414 | `block_parameter_type_mismatch` | entry block parameters differ from function parameters |
| V415 | `invalid_branch_condition` | a branch condition is not `i1` |
| V416 | `invalid_switch_type` | a switch value is not an integer |
| V417 | `duplicate_switch_case` | a switch case value is duplicated |
| V418 | `missing_switch_default` | a switch has no default |
| V419 | `return_signature_mismatch` | return values differ from function results |
| V501 | `wrong_operand_count` | an instruction has the wrong operand count |
| V502 | `wrong_operand_type` | an operand type does not match the instruction |
| V512 | `invalid_call_arity` | a call argument count differs from the signature |
| V514 | `invalid_tailcall` | a tail call does not match the caller signature |
| V600 | `missing_state_operand` | an effectful instruction lacks a state operand |
| V601 | `unexpected_state_operand` | a state operand appears where none is allowed |
| V602 | `state_type_mismatch` | a state operand or result is not `state` |
| V603 | `state_linearity_violation` | a linear value is not used exactly once on a path |
| V604 | `state_used_twice` | a linear value is used twice on one path |
| V605 | `state_missing_on_path` | a path reaches a terminator without consuming its state |
| V606 | `invalid_state_split_merge` | a split or merge operand or result is malformed, including an overlapping non-identical grant at a merge and a certificate use outside the same-block split |
| V622 | `invalid_disjointness_certificate` | a certificate is malformed or does not prove disjointness |
| V623 | `invalid_sync_protocol` | a sync symbol or scope is invalid |
| V624 | `effect_signature_mismatch` | a function effect set does not cover an instruction or call |
| V625 | `effect_not_allowed_by_profile` | a non-volatile, non-MMIO effect token (such as `atomic`, `sync`, or `trace`) is not allowed by the memory or target profile |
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

The verifier reports the code of the first unproved condition. A
certificate problem is V622 when the certificate is malformed or does not
prove disjointness, and V606 when a certificate is used by the wrong
instruction or a split or merge has the wrong operands. A sync declaration
problem is V216 for a malformed declaration, V217 for a duplicate name,
and V623 for a missing symbol, an illegal scope, or a protocol that does
not match the memory profile.

## 10. Examples

### 10.1 Correct linear chain

```
fn @chain(%s0: state) -> (i32, state) cc coda effects { alloc, write, read, free, trap } {
  ^entry(%s0: state):
    %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s0
    %v = const i32 7
    %s2 = store i32, %v, %p, align 4, state %s1
    %x, %s3 = load i32, %p, align 4, state %s2
    %s4 = free %p, state %s3
    return %x, %s4
}
```

Each state value is used exactly once. The state parameter is first and
the state result is last. The function declares every effect of its body.

### 10.2 Correct branch with exclusive transfer

```
fn @branch(%s0: state, %c: i1, %p: ptr<2>) -> (i32, state) cc coda effects { read, trap } {
  ^entry(%s0: state, %c: i1, %p: ptr<2>):
    br %c, ^then(%s0), ^else(%s0)
  ^then(%s_then: state):
    %x, %s1 = load i32, %p, align 4, state %s_then
    return %x, %s1
  ^else(%s_else: state):
    trap T22, state %s_else
}
```

The same state is passed to both edges. The verifier treats the two edge
uses as mutually exclusive. Only the selected edge executes at run time.
The `else` edge consumes the state with a trap.

### 10.3 Correct join with permission intersection

```
fn @join(%s0: state, %c: i1, %p: ptr<2>) -> (i32, state) cc coda effects { read, trap } {
  ^entry(%s0: state, %c: i1, %p: ptr<2>):
    br %c, ^left(%s0), ^right(%s0)
  ^left(%s_left: state):
    %x, %s1 = load i32, %p, align 4, state %s_left
    jmp ^join(%x, %s1)
  ^right(%s_right: state):
    %y, %s2 = load i32, %p, align 4, state %s_right
    jmp ^join(%y, %s2)
  ^join(%v: i32, %sj: state):
    %z = add i32 %v, 1
    return %z, %sj
}
```

The origin of `%p` is live on both edges and both edges hold `read`
authority. The join's authority for `%p` is the intersection, which
contains `read`. The join is valid. If one edge held `read` and the other
held no authority, the join would hold no authority.

### 10.3b Incorrect join that assumes one path's authority

```
fn @bad_join(%s0: state, %c: i1, %p: ptr<2>) -> (i32, state) cc coda effects { read, free, trap } {
  ^entry(%s0: state, %c: i1, %p: ptr<2>):
    br %c, ^left(%s0), ^right(%s0)
  ^left(%s_left: state):
    %s1 = free %p, state %s_left
    jmp ^join(%s1)
  ^right(%s_right: state):
    jmp ^join(%s_right)
  ^join(%sj: state):
    %x, %s2 = load i32, %p, align 4, state %sj
    return %x, %s2
}
```

At the join, the origin of `%p` is freed on the left edge and live on the
right edge. The join does not have authority for `%p`. The load is
rejected with V613. The join cannot assume that the right path's
authority survives.

### 10.4 Correct split and merge with a certificate

```
fn @split(%s0: state, %va: i32, %vb: i32) -> (i32, state) cc coda effects { read, write, sync, free, trap } {
  ^entry(%s0: state, %va: i32, %vb: i32):
    %zero = const i32 0
    %a, %s1 = alloc ptr<2>, 8, align 4, kind heap, state %s0
    %b, %s2 = alloc ptr<2>, 8, align 4, kind heap, state %s1
    %c = cert_disjoint %a, 4, %b, 4
    %sa, %sb = state_split %s2, %c
    %s3 = store i32, %va, %a, align 4, state %sa
    %s4 = store i32, %vb, %b, align 4, state %sb
    %sm = state_merge %s3, %s4
    %s5 = free %a, state %sm
    %s6 = free %b, state %s5
    return %zero, %s6
}
```

The certificate proves that the first four bytes of `%a` and the first
four bytes of `%b` are disjoint. The split gives two concurrent states.
The split partitions the write grants by the certified ranges; the stores
write the certified ranges. The merge unions the two disjoint grant sets
and restores the full write grants for both origins. The frees consume
both owners. The function declares `sync`.

### 10.5 Correct split under a sync protocol

```
sync @mutex {
  kind mutex
  ordering acq_rel
  scope process
}

fn @shared(%s0: state, %cell: ptr<2>) -> (i32, state) cc coda effects { read, write, sync, trap } {
  ^entry(%s0: state, %cell: ptr<2>):
    %sa, %sb = state_split_sync %s0, @mutex
    %x, %s1 = load i32, %cell, align 4, state %sa
    %s2 = store i32, %x, %cell, align 4, state %sb
    %sm = state_merge %s1, %s2
    return %x, %sm
}
```

The split relies on the declared mutex protocol. The verifier checks the
declaration, the ordering, the scope, and the profile. It does not prove
the mutex implementation. The reference interpreter models a minimal
matching acquire and release protocol; a violation of that model traps
with T15, and a run that depends on a protocol the interpreter does not
model is `Inconclusive(unsupported_model)`.

### 10.6 Correct state-pure function

```
fn @pure_add(%a: i32, %b: i32) -> (i32) cc coda effects { } {
  ^entry(%a: i32, %b: i32):
    %r = add i32 %a, %b
    return %r
}
```

The function has no state parameter, no state result, and no effects. It
cannot read memory, allocate, free, synchronize, or trace.

### 10.7 Incorrect use twice

```
%p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s0
%s2 = store i32, %v, %p, align 4, state %s1
%s3 = store i32, %v, %p, align 4, state %s1
```

The second store uses `%s1` again after it was consumed. The verifier
reports V604.

### 10.8 Incorrect drop on a path

```
fn @drop(%s0: state, %c: i1, %p: ptr<2>, %v: i32) -> (i32, state) cc coda effects { read, write, trap } {
  ^entry(%s0: state, %c: i1, %p: ptr<2>, %v: i32):
    %zero = const i32 0
    br %c, ^a(%s0), ^b(%s0)
  ^a(%s_a: state):
    %s1 = store i32, %v, %p, align 4, state %s_a
    jmp ^join(%s1)
  ^b(%s_b: state):
    trap T22
  ^join(%sj: state):
    return %zero, %sj
}
```

The `b` path reaches `trap T22` without the state operand. The function
has a state token, so the trap must consume it. The verifier reports V600,
because the stage 7 operand check precedes the state linearity check. The
`a` path is well formed; the `b` path is not. The function
must pass the state to the trap, for instance `trap T22, state %s`, or
return it.

### 10.9 Incorrect branch missing state

```
br %c, ^then(%s0), ^else
^then(%s: state):
  return %x, %s
^else:
  return %x
```

The `else` path reaches a return without a state. The verifier reports
V605. The branch must pass the state to every successor.

### 10.10 Incorrect certificate reuse and placement

```
%c = cert_disjoint %a, 4, %b, 4
%sa, %sb = state_split %s, %c
%sc, %sd = state_split %s, %c
```

The second split reuses `%c`. The verifier reports V604 or V606.

```
%c = cert_disjoint %a, 4, %b, 4
%s1 = store cert, %c, %p, align 8, state %s0
```

A `cert` is linear and has no memory representation. The store is rejected
with V629 or V310.

### 10.11 Incorrect state in memory or an aggregate

```
%s = store state, %s0, %p, align 8, state %s0
```

`state` is not memory-storable. The verifier reports V629 or V310. The same
rejection applies to a `state` or `cert` field in a struct, enum, or
array, and to a `state` or `cert` global.

### 10.12 Incorrect call with a missing state argument

```
fn @f(%s0: state) -> (i32, state) cc coda effects { trace } {
  ^entry(%s0: state):
    %s1 = trace 1, state %s0
    %z = const i32 0
    return %z, %s1
}

fn @g(%s0: state) -> (i32, state) cc coda effects { read, trace } {
  ^entry(%s0: state):
    %r, %s1 = call @f()
    return %r, %s1
}
```

`@f` has a state effect and expects its state as the first argument. The
call omits it. The verifier reports V512 or V600. A state-pure function
has no state parameter and a call must not pass one; a call to a
state-effect function must pass one. A caller must also declare every
callee effect; otherwise V624.

### 10.13 Incorrect tail call with a mismatched state result

```
fn @tail(%s0: state) -> (i32, state) cc coda effects { read, trap } {
  ^entry(%s0: state):
    %x = call @state_pure()
    tailcall @state_pure2()
}
```

The caller has a state token and tail-calls a state-pure function. The
caller's result list contains a `state` result and the callee's does not,
so the tail call does not match the caller's signature. The verifier
reports V514. The check order reports V514 before V605, so V514 is the
first reported code.

### 10.14 Incorrect merge of unrelated states

```
%sa, %sb = state_split %s, %c
%sc, %sd = state_split %s2, %c2
%sm = state_merge %sa, %sc
```

The merge operands are not the two results of a matching split. The
verifier reports V606. A runtime merge that does not match traps with
T15.

## 11. Pass obligations

Translation validation preserves state linearity, effect order, and
observable events. A transformation must not duplicate, drop, or reorder
a state use in a way that changes a trap, a memory effect, a volatile or
device event, an atomic event, a trace event, an external call, or a
divergence. A split or merge must preserve the certificate or protocol
assumption and the authority grant partition or union. A join must
preserve the permission intersection and the initialized-byte intersection. A branch
fusion must preserve the simultaneous edge moves and the exclusive state
transfer.

A pass that removes a state-consuming instruction must prove that the
instruction has no effect, no trap, and no divergence, and that its state
result is not needed. A pass that merges two states must prove that the
merged authority is the union of the matching split or sync grants and
that no permission is minted. A
pass that removes a certificate check must preserve the disjointness
proof or replace it with an equivalent checked guard. The proof record
names the input, the output, the rule, the side conditions, the
simulation relation, and the checker revision. The evidence is kept
outside the emitted program. An optional rejected rewrite retains the
last checked body; a required failed validation blocks publication.

## 12. Linear handles of the v1 feature set

The v1 feature set adds linear handles in addition to `state` and `cert`.
Each handle is defined once and used exactly once on every continuing path.
A handle may be a function parameter, a function result, a block parameter,
an instruction result, or an instruction operand; it may not be stored in
memory, placed in an aggregate, or passed through a global.

- `region<@r>` is a region state token for the declared region `@r`. It is
  a state token restricted to the region's origins. It is consumed and
  produced by memory and effect instructions in place of `state` when the
  access is within the region. It is created by `region_create` and joined
  by `region_join`; it is split by `region_split` and merged by
  `region_merge`. A region token is thread-local.
- `future<R, T>` is a one-owner future handle. It is created by
  `future_new`, consumed and returned by `future_poll`, and consumed by
  `future_take`, `future_cancel`, `future_drop`, or `future_submit`. It is
  not stored in memory and cannot be captured by another future.
- `task<R, T>` is a submitted task handle. It is created by
  `future_submit` and consumed by `task_await`, `task_cancel`, or
  `task_drop`. It holds the task's state token as a linear capability.
- `thread<R, T>` is a thread handle. It is created by `thread_spawn` and
  consumed by `thread_join`, `thread_await`, `thread_race`, or
  `thread_detach`. It holds the child's final state token until the join,
  await, race, or detach.
- `cont<A, B>` is a one-shot continuation. It is produced by a handler
  clause from a `perform` and consumed by `resume` or `abort`. It is valid
  only while its handler is installed. A continuation is thread-local.
- `handler<H>` is a handler value. It is consumed by `handler_install`.
  `handler_scope` is the installed scope token; it is produced by
  `handler_install` and consumed by `handler_remove` or by a
  state-consuming terminator of the current function. A handler and its
  scope are thread-local.

A linear handle may be passed to a call when the callee signature declares
the handle type. A handle may be transferred to another thread only by the
thread instructions of section 14. A handle may not be captured by a
future body; a linear capture is V638. A `cont` may not be passed to a
thread instruction; that use is V636. A `region<@r>` may not cross a
thread boundary; that use is V636. A `handler` or `handler_scope` is
thread-local; a cross-thread use is V636.

A linear handle is subject to the same use-exactly-once rule as `state`.
The verifier reports V603, V604, or V605 for a handle that is not consumed
exactly once on a continuing path. A handle used after consumption is
V604. A handle placed in memory or an aggregate is V310 or V629. A
continuation used after its handler is removed is V634 at verification when
provable, and traps with T27 otherwise.

## 13. State regions

A module may declare `region @r`. The effect item `state<@r>` is a state
effect with token image `region`. A function with the `state<@r>` effect
has a `region<@r>` parameter and result. A function with only region state
effects has the region tokens as its state tokens and no global `state`
token. A function with both a region effect and another state effect has
the global `state` token first, then the region tokens in declared order;
the results have the region tokens in declared order, then the global
`state` token last. A function with no state effect has no state token and
no region token.

A region token carries the grants for the region's origins. The global
state token carries the grants for the origins outside the region. A
memory instruction's state operand may be `state` or `region<@r>`; the
verifier checks the accessed pointer's origin against the grants of the
consumed token. A region access outside the region is V612 or V641. A
region token is linear and thread-local.

`region_create @r, %ptr, %len, state` partitions the global state. The
region token receives the grants that intersect the range
`[%ptr, %ptr + %len)`; the global state retains the rest. The range must
be within a live origin. `region_join %region, state` returns the region's
grants to the global state. `region_split %region, %cert` partitions a
region token by a certificate; `region_merge %ra, %rb` merges two region
tokens of the same region from a matching split or synchronization split.
The certificate and synchronization rules are the same as for
`state_split` and `state_merge`.

A region effect is local when the token is created and joined within one
function. The function has no residual region effect, and the frontend may
eliminate the local state. Coda verifies that the token is consumed
exactly once. A region effect that escapes remains in the function's row
and its token appears in the signature.

A region token's work, operation, allocation, and suspension quantities
count in the enclosing function's resource contract. A region used in a
concurrent split or a parallel composition follows the `par` rule of
`effects-and-concurrency.md` section 8; the bounds add.

## 14. Per-thread state and concurrent handles

The state token is per thread. A thread has one state token for its
current path. A function executed by a thread receives that thread's state
token as its first parameter and last result when it has state effects. A
state token is never shared with another thread as an ordinary value.

`thread_spawn` consumes a child state token and the parent state token and
publishes the parent state to the child. The parent creates the child
state with `state_split` or `state_split_sync` before the spawn. The spawn
is a synchronization split of the parent state; the parent state and the
child state are concurrent after the spawn. The child's state token is
passed as the entry function's state argument. The parent's state token
remains the parent's state.

`thread_join` and `thread_await` consume the thread handle and the parent
state and perform a synchronization merge of the child's final state into
the parent state. The child's private origins are invalidated at thread
exit; the child's shared origins are merged. Overlapping non-identical
grants are V606 and trap with T15. `thread_race` merges the winner's state
and discards the loser's state after cancellation. `thread_detach`
discards the child's final state; the child must not reference parent-local
origins.

`future_submit` splits the parent state into a task state and the parent
state. The task handle holds the task state as a linear capability.
`task_await` merges the task state into the parent state. A local future
is polled with the caller's state token; the state is passed in and out
and is never stored in the future.

A future, task, thread, continuation, handler, handler scope, or region
token is thread-local. A handle transferred to another thread by a thread
instruction is consumed by the transfer. A state token cannot be stored in
memory, captured by a future, or sent through a channel.

## 15. Split, merge, and joins with threads and regions

A `state_split` or `state_split_sync` may be used to create the child state
for `thread_spawn`. `future_submit` creates the task state with its own
synchronization split of the parent state. A `state_merge` may merge two
states within a thread; a thread join or task await performs the
cross-thread merge. A `region_split` or `region_merge` operates on a region
token with the same certificate and synchronization rules as `state_split`
and `state_merge`.

The verifier treats the parent and child states as concurrent from the
spawn until the join. A control-flow join within a thread intersects the
grant sets of its incoming edges. A thread join is a synchronization merge,
not a control-flow join: the result authority is the union of the parent
and child grants justified by the split, and the result initialized bytes
are the union. Neither a join nor a merge mints authority.

A `state_split` and a `state_split_sync` remain intra-thread operations.
They create two states that the verifier treats as concurrent. The
frontend uses them with `thread_spawn` or `future_submit` when the two
states run on different threads or tasks, and with ordinary calls when
they run on the same thread.
