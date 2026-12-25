# Coda Wire v1 Architecture Decision Records · 2

[← 35-decisions](35-decisions.md) · [Contents](README.md) · [35-decisions-03 →](35-decisions-03.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 2 of 10

## ADR-008: Type aliases are transparent and type equality is structural

**Status:** Accepted.

**Context:** Wire v1 has type aliases and aggregates, and no nominal type
constructs are listed in the master ledger. Source languages have nominal
types and distinct aliases, but Coda's erased IR receives runtime
representations rather than source identities. The layout algorithm and
aggregate rules need a stable equality relation. Type aliases may refer to
other aliases and may forward-reference declarations.

**Decision:** `type @name = <type>` defines a transparent alias. Aliases are
expanded before equality and layout checks. Two types are equal when their
expanded forms are structurally equal. There are no nominal types in v1, and
two distinct aliases with the same expanded type are interchangeable. The
alias dependency graph must be acyclic; a cycle is rejected with V219. A
forward reference is allowed and is resolved before checking. An alias that
refers to an unknown type is rejected with V218.

**Rationale:** Erased runtime representations should be compared by
structure, not by source-language identity. Transparent aliases let a front
end name a layout once without creating a new type identity that would
complicate calls, casts, and cache keys. Acyclic alias expansion is simple to
check and prevents infinite layout recursion.

**Consequences:** The verifier must expand aliases before type checks and
layout. Duplicate alias names are rejected with V204, and duplicate symbols
with V202. Cache keys that include types must use the expanded form or a
stable canonical representation, so two spelling-equivalent modules cannot
produce different code. Diagnostics may report the source alias, but the
semantic type is the expanded type. There is no nominal identity to carry
across separate compilation.

**Rejected Alternatives:**

1. **Use nominal types so distinct aliases are distinct types.** Rejected
   because Coda is an erased runtime IR; source nominal identity is a
   frontend concern. Nominal types would force runtime representation and
   calling-convention decisions to depend on declarations that the backend
   cannot observe.
2. **Make aliases opaque and require explicit casts between aliases.**
   Rejected because it adds a type-level conversion that has no runtime
   meaning and would make structurally identical values fail to match at
   calls and joins. The v1 cast instructions are explicit runtime operations,
   not nominal coercions.
3. **Reject all type aliases and require inline expansion at every use.**
   Rejected because repeated layout declarations become error-prone and
   module size grows. Transparent aliases preserve readability without
   changing semantics.
4. **Allow recursive aliases and detect cycles during layout.** Rejected
   because recursive type definitions are explicitly rejected and a cycle
   cannot be laid out finitely. The acyclic check belongs at verification
   time.

**Related Files:** [`03-types.md`](03-types.md),
[`02-modules.md`](02-modules.md),
[`14-verifier.md`](14-verifier.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §3.4 and §10.2; `lyren/.x/spec/24-layout.md`
layout identity and transparent definitions.

## ADR-009: Enums are tagged; niche layouts are not in v1

**Status:** Superseded by ADR-064.

**Context:** Wire v1 needs sum types for erased variants and error results. The
master ledger defines `enum { @variant: T, ... }`, `enum_make`, `enum_tag`, and
`enum_payload`, with `enum_payload` trapping T12 when the current tag is not
the requested variant. The layout algorithm is deterministic and based on a
tag followed by a payload union. Lyren's own layout chapter explores checked
niche optimizations, but those depend on a checked invariant and a
target-specific codec that Coda v1 does not carry. Recursive aggregate
definitions are rejected; recursion through a pointer uses an opaque pointer.

**Decision:** Every v1 enum is a tagged sum. The tag identifies the active
variant, and the payload area is laid out as a union of the variant payloads
with the maximum payload size and alignment. `enum_tag` returns the zero-based
variant index as `i32`. `enum_payload` requires the requested variant and traps
with T12 otherwise. Niche layouts, pointer tagging, untagged unions, and
implicit discriminant reuse are not part of v1. Enum layout is deterministic
and follows the rules in `type-system.md`. A recursive aggregate definition is
rejected; a recursive value must use a pointer indirection.

**Rationale:** A tagged enum has a layout that any target can implement and any
verifier can compute without a target-specific proof. Niche layouts can save
space, but they require a checked exclusion invariant, a left-inverse codec,
and target-specific validity rules. Those are precisely the obligations that
Lyren's layout chapter assigns to checked source representations, not to an
erased wire format. Keeping v1 tagged avoids making every enum observation
depend on a niche witness that Coda cannot validate from the module alone.

**Consequences:** The verifier must reject an enum with no variants (V304),
duplicate variant names (V215), invalid variant indices (V517), and invalid
payload extraction types (V516). The interpreter must check the active tag
before extracting a payload and must trap before returning a value. Backends
must use the specified tag and payload layout and must not apply their own
niche optimization. A future wire version can add a checked niche descriptor
with its own feature flag and validation rule.

**Rejected Alternatives:**

1. **Adopt Lyren's checked niche layout in v1.** Rejected because niche reuse
   requires a checked invariant that the enum value satisfies at every
   construction, mutation, and foreign entry. Coda v1 has no representation
   proof for this, and a target-specific codec would make layout depend on
   target metadata rather than on the module alone.
2. **Use an untagged union with a separate discriminant value.** Rejected
   because the discriminant and payload could become inconsistent, and the
   verifier would have to track a relation between two independent SSA values.
   A tagged enum makes the active variant part of one value.
3. **Use pointer tagging for option-like enums.** Rejected because pointer
   tagging depends on target alignment and on a valid null or tagged-bit
   convention. It also makes pointer provenance and address-space rules
   harder to state uniformly.
4. **Allow recursive enum definitions and break cycles during layout.**
   Rejected because recursive aggregates are rejected in v1. Recursion through
   a pointer is already representable with `ptr<AS>`, which does not require a
   pointee type.

**Related Files:** [`03-types.md`](03-types.md),
[`06-aggregates.md`](06-aggregates.md),
[`14-verifier.md`](14-verifier.md),
[`36-registry.md`](36-registry.md),
[`24-layout.md`](../../../lyren/.x/spec/24-layout.md).

**References:** MASTER-LEDGER §3.2 and §5.6; `lyren/.x/spec/24-layout.md`
niche rules; `lyren/.x/spec/37-decisions.md` D67 on internal layout versus
fixed external representation.

## ADR-010: There is no undef, poison, or freeze; invalid operations trap or are rejected

**Status:** Accepted.

**Context:** LLVM uses `undef`, `poison`, and `freeze` to defer undefined
behavior, and flags such as `nsw`, `nuw`, and `inbounds` assert conditions that
the verifier does not prove. Cranelift uses flags such as `notrap` whose
preconditions are supplied by the producer. Coda's existing execution contract
says that every instruction runs, arithmetic is modulo 2^32, a verifier
rejection precedes execution, and no implicit poison exists. The Lyren
execution chapter states that a safe well-typed program has no undefined
execution under declared environment assumptions and that an invalid operation
never gives an optimizer arbitrary behavior.

**Decision:** Wire v1 has no `undef`, `poison`, or `freeze` values. Each
instruction is total over its declared domain or has an explicit, ordered
trap. An operation whose precondition is not proved by the verifier must be
guarded by an explicit checked operation, represented by a declared external
assumption, or rejected. An unproved raw precondition is not an optimization
permission. The verifier must reject a module that relies on an unproved
precondition, and the interpreter must trap before any mutation when a
checked operation fails. A trap is terminal and preserves earlier observable
behavior. An invalid operation never gives an optimizer arbitrary behavior.

**Rationale:** Deferred undefined behavior makes the meaning of a program
depend on what an optimizer does, which conflicts with Coda's verification
goal and with the repository's execution contract. Removing `undef` and
`poison` also removes a large class of value-level reasoning that would have
to be modeled in the translation-validation relation. Explicit traps keep
failure ordered and observable, so a pass can reason about failure as a
control effect rather than as an absence of meaning.

**Consequences:** The verifier must check operation preconditions and trap
codes (V318) and must reject unknown or inconsistent attributes (V504). The
interpreter must execute checked operations in the specified order and trap
before mutation. Passes may not delete a trapping operation merely because
its result is unused, and may not speculate a load or a trapping arithmetic
operation across a control boundary. A front end that needs an unchecked
operation must state it as an external assumption; violating that assumption
invalidates the boundary guarantee.

**Rejected Alternatives:**

1. **Adopt LLVM-style `undef`, `poison`, and `freeze` with deferred undefined
   behavior.** Rejected because it gives the optimizer arbitrary behavior for
   invalid operations, directly contradicting the execution contract and the
   goal of an independently checkable IR. It would also require modeling
   poison propagation in every pass and every validator.
2. **Use trusted producer flags such as `notrap`, `readonly`, or `can_move`
   without verification.** Rejected because a wrong flag silently enables
   transformations that the source semantics do not permit. Coda requires a
   checked guard, a certificate, or a declared assumption instead.
3. **Treat invalid operations as ordinary C or C++ undefined behavior and
   leave them out of the verifier.** Rejected because a verifier rejection has
   no execution trace and must precede execution, while undefined behavior
   would have no defined observation at all. The v1 contract must classify
   each invalid case as rejected or trapped.
4. **Make every operation trapping, including integer arithmetic.** Rejected
   because modulo arithmetic is already total and is the v0 contract for
   `add`, `sub`, and `mul`. Trapping is reserved for operations whose declared
   domain excludes the operand value.

**Related Files:** [`09-memory.md`](09-memory.md),
[`14-verifier.md`](14-verifier.md),
[`13-execution.md`](13-execution.md),
[`semantics.md`](semantics.md),
[`30-execution.md`](../../../lyren/.x/spec/30-execution.md),
[`34-comparison.md`](34-comparison.md).

**References:** MASTER-LEDGER §5 and §7; `coda/.x/spec/semantics.md` scalar
execution and memory/state rules; `lyren/.x/spec/30-execution.md` checked
execution; `lyren/.x/spec/22-memory.md`; `lyren/.x/spec/32-toolchain.md`
freestanding execution.

## ADR-011: Traps are explicit and occur before mutation

**Status:** Accepted.

**Context:** Wire v0 has no trap instruction; only engine limits and failed
checks exist outside the module. The v1 instruction set includes checked
arithmetic, checked memory access, checked conversion, and explicit trap
terminators. The execution contract says a failed guard traps before mutation,
and the Lyren execution chapter says a trap is terminal under the target
policy, does not unwind across an ABI, and does not promise cleanup after a
terminal fault. A verifier rejection is not a trap: it precedes execution and
has no trace.

**Decision:** Trap behavior is explicit in Wire v1. The trap codes are the
closed set T0 through T38 in MASTER-LEDGER §7, including the target-specific
board, component, and range codes. An instruction that can trap
lists its codes, and the verifier checks that every code is in the set. A trap
occurs before any mutation caused by the trapping instruction. A trap is
terminal; it does not return to the caller and does not promise cleanup after
the trap. The runtime maps each trap to observable termination. ADR-071 amends
this record: the code is a diagnostic and not a part of the observation. A
verifier rejection is reported before execution and has no execution
trace.

**Rationale:** Explicit trap codes make failure an observable event with a
defined order. They let a pass reason about whether a rewrite preserves
failure, and they let a test compare trap behavior across the interpreter and
a backend. A trap that occurs before mutation is the only way to preserve the
earlier observable state after a failed guard. Keeping verifier rejection
separate from traps prevents a malformed module from acquiring a trace or a
partially executed state.

**Consequences:** The verifier must check trap codes (V318) and the trap
conditions implied by each instruction. The interpreter must evaluate guards
before any state change and must stop at the first trap. Passes must preserve
the order of traps among effects; removing a trapping instruction requires proving
that the trap cannot occur or that the replacement preserves the same failure
behavior. A backend must stop at a trap and must not turn a
verifier rejection into a runtime trap. Debug information and cleanup
metadata are not part of the trap contract.

**Rejected Alternatives:**

1. **Rely only on implicit host or engine traps.** Rejected because host trap
   behavior differs across targets and gives no stable code. It also makes
   trap order depend on backend lowering rather than on the module.
2. **Allow a trapping instruction to mutate state before the trap.** Rejected
   because the earlier observable behavior would be lost and a rewrite could
   change whether a mutation is visible. The contract requires trap before
   mutation.
3. **Treat traps as recoverable exceptions with cleanup.** Rejected because
   the execution contract makes a trap terminal and non-catchable, even though
   v1 has exceptions and unwinding. Recovery uses `throw`/`try_exc` and a
   landing pad; it never turns a trap into a catchable event.
4. **Merge verifier errors and runtime traps into one code namespace.**
   Rejected because a verifier rejection precedes execution and has no trace,
   while a trap is an execution event. ADR-039 keeps the namespaces separate.

**Related Files:** [`10-access.md`](10-access.md),
[`07-control.md`](07-control.md),
[`14-verifier.md`](14-verifier.md),
[`13-execution.md`](13-execution.md),
[`semantics.md`](semantics.md).

**References:** MASTER-LEDGER §7 and §10.3; `coda/.x/spec/semantics.md`
scalar execution and memory/state rules; `lyren/.x/spec/30-execution.md`
failure and trap policy; `lyren/.x/spec/36-freestanding.md` trap policy.

## ADR-012: Memory and effects use an explicit linear state token

**Status:** Accepted.

**Context:** The next internal representation must order memory effects. The
existing Coda execution contract describes state as frames, live allocation
generations with initialized byte ranges and access authority, thread events,
and an external trace. A memory instruction carries an address space, width,
alignment, access kind, required permission, and a checked incoming state
token. Each step consumes one state and supplies its successor. Alternative
edges transfer the same state exclusively. Splitting for concurrent access
requires certified disjointness or a shared synchronization protocol, and
joining cannot mint permissions. Lyren's decisions D36 and D38 require state
to be tracked across transitions and mutable arguments to relate pre-state and
post-state.

**Decision:** Wire v1 represents memory and effect order with a linear `state`
value. A function with any state effect has exactly one `state` parameter,
which is first, and exactly one `state` result, which is last. A function with
no state effect has no `state` parameter or result. A memory operation consumes
one state operand and produces one state result, except the documented
split/merge instructions. A `state` value is used exactly once on every
continuing path, may not be stored in memory or placed in an aggregate or
global, and may not be duplicated or dropped. A terminator that consumes state
does so explicitly, and a branch passes the state to every successor edge
exclusively.

**Rationale:** An explicit token makes the order of memory effects a dataflow
property that the verifier can check locally. Without it, a pass would need
alias analysis and call-effect inference to decide whether a load can move
across a call or a store. The token also carries the authority to access
memory, so a split or merge cannot silently invent permission. The repository
already requires the token, branch transfer, and join intersection in its
graph and memory extension.

**Consequences:** The verifier must check state operand presence (V600, V601),
state type (V602), linearity (V603), double use (V604), missing state on a
path (V605), and invalid split/merge (V606). The interpreter must carry one
state through each step. The pass pipeline must preserve state order and
permissions. Function signatures, calls, and imports must declare state
effects consistently, and a function's declared effects must cover every
instruction and call in its body. The `state` type cannot appear in memory,
aggregates, or globals (V310, V629).

**Rejected Alternatives:**

1. **Rely on implicit memory effects and alias analysis, as LLVM does.**
   Rejected because the optimizer would have to trust effect attributes and
   alias facts that the verifier does not prove. A wrong attribute would
   enable a miscompile with no local verifier check.
2. **Represent effects only as an effect row on the function signature.**
   Rejected because a function-level row does not order two operations inside
   one function or identify which value carries the authority. The row is
   still required for call contracts, but it is not a substitute for the
   linear token.
3. **Use a single mutable global memory token.** Rejected because a global
   mutable token would not be SSA, would make concurrent paths race on the
   token, and would not distinguish permissions between branches. A linear SSA
   value gives each path its own authority.
4. **Model ownership and borrowing directly in Wire.** Rejected because
   ownership and borrow checking are frontend concerns; Coda enforces the
   runtime state, permissions, and origins that remain after erasure. This is
   fixed by ADR-035.

**Related Files:** [`11-state.md`](11-state.md),
[`09-memory.md`](09-memory.md),
[`12-effects.md`](12-effects.md),
[`10-access.md`](10-access.md),
[`semantics.md`](semantics.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §3.5, §4, §5.7; `coda/.x/spec/semantics.md`
memory/state requirements; `lyren/.x/spec/37-decisions.md` D36 and D38;
`lyren/.x/spec/22-memory.md`.

## ADR-013: Disjointness uses a linear certificate token

**Status:** Accepted.

**Context:** Concurrent access may split a state token only when the accesses
are disjoint or when a shared synchronization protocol is declared. The v1
instruction set includes `cert_disjoint`, which takes two pointer-and-length
pairs and produces a `cert`, and `state_split`, which consumes a state and a
certificate and produces two state tokens. A `cert` is a linear type and may
be consumed only by `state_split`. The verifier checks that the certificate is
malformed or does not prove disjointness. A synchronization alternative,
`state_split_sync`, uses a declared sync symbol instead of a certificate.

**Decision:** A split that relies on disjointness uses the linear `cert` token
produced by `cert_disjoint`. The certificate names the two ranges and their
lengths, and the verifier checks that the ranges are disjoint. `state_split`
consumes the certificate and the state and produces two state results. A
`cert` value is used exactly once, may not be stored in memory or placed in an
aggregate or global, and may not be used by any instruction other than
`state_split`. A module that cannot produce a valid certificate must use
`state_split_sync` with a declared sync protocol or must not split.

**Rationale:** A certificate makes the reason for the split part of the
module, not an implicit assumption in a pass. Because the certificate is
linear, the verifier can ensure it is used once and cannot be forged by
duplication. Keeping the certificate separate from the state token lets the
verifier check the disjointness proof without changing the permission
semantics of the state itself.

**Consequences:** The verifier must check certificate construction and use
(V622), linearity of `cert`, and the operands of `state_split` (V606). The
verifier rejects a malformed or invalid certificate with V622 or V606. The
interpreter does not validate or trap on the certificate; it only checks that
the certificate is consumed by `state_split`. The certificate is a static
proof and is erased. A pass may not
create a certificate without the corresponding disjointness proof, and may not
replace a certificate with a pointer inequality test. Backends must preserve
the split and the disjointness obligation.

**Rejected Alternatives:**

1. **Trust producer-supplied alias regions, as Cranelift does.** Rejected
   because the non-interference of an alias region is an unchecked producer
   assumption. A wrong region tag would permit a load or store to move across
   a conflicting access.
2. **Check disjointness only at run time and trap on overlap.** Rejected
   because the contract requires potential races in safe code to be rejected
   before execution, and because a runtime check would not prevent an
   optimizer from assuming non-interference before the check.
3. **Use pointer inequality alone as the disjointness proof.** Rejected
   because two different pointers can refer to overlapping ranges, and a
   pointer comparison does not establish that the byte intervals are disjoint.
4. **Use only the synchronization protocol and remove the certificate.**
   Rejected because some splits are justified by storage disjointness rather
   than by a lock or another named protocol. Both mechanisms are needed.

**Related Files:** [`11-state.md`](11-state.md),
[`10-access.md`](10-access.md),
[`14-verifier.md`](14-verifier.md),
[`09-memory.md`](09-memory.md),
[`23-provenance.md`](../../../lyren/.x/spec/23-provenance.md).

**References:** MASTER-LEDGER §3.5 and §5.7; `coda/.x/spec/semantics.md`
memory/state requirements; `lyren/.x/spec/23-provenance.md` disjoint ranges;
`lyren/.x/spec/22-memory.md` data-race rules.

## ADR-014: Branch edges transfer state exclusively

**Status:** Accepted.

**Context:** A conditional branch has two successor edges, and a switch has a
default edge and one edge per case. A state token must reach the successor
that actually executes. The graph extension requires that all edge operands
are evaluated simultaneously before any successor parameter is assigned and
that only the selected edge runs. It also states that alternative edges
transfer the same state exclusively. A naive SSA rule would see two uses of
one linear value and reject a well-formed branch.

**Decision:** A branch, switch, or jump may pass a state token to every
successor edge. The verifier treats those edge uses as mutually exclusive uses
of one linear value. The state is not duplicated at run time; only the
selected edge executes and receives it. Edge operands are evaluated
simultaneously before any successor parameter is assigned, including on loop
back edges. A terminator that consumes state without a successor, such as
`return`, `trap`, `unreachable`, or `diverge`, consumes it explicitly. A block
that does not carry state through a terminator must not silently drop it.

**Rationale:** Exclusive edge transfer matches the runtime behavior of a
branch and keeps the linearity rule sound. Without the exclusive-use rule, a
valid branch would violate linearity; with naive duplication, the interpreter
would create two tokens and break the invariant. The simultaneous snapshot
also prevents a back edge from observing a partially updated parameter set.

**Consequences:** The verifier must distinguish mutually exclusive edge uses
from real double use (V604) and must reject a path that reaches a terminator
without consuming state (V605). The interpreter must snapshot all edge
arguments before assigning successor parameters. The pass pipeline must
preserve edge arguments, especially when fusing blocks or reordering moves.
The verifier must check branch condition type (V415), switch type and cases
(V416, V417, V418), and edge arity and types (V412, V413).

**Rejected Alternatives:**

1. **Duplicate the state token on each edge and merge it later.** Rejected
   because duplication breaks linearity and would allow two successor paths to
   both hold authority over the same state. The runtime does not create two
   states for one branch.
2. **Use a shared mutable state that both edges can access.** Rejected because
   it would make control flow and memory authority interact through a mutable
   location, making the verifier's state tracking path-insensitive and
   reintroducing aliasing.
3. **Forbid state from crossing a branch and require a split before every
   conditional.** Rejected because an ordinary conditional does not create
   concurrent access; requiring a certificate or sync protocol for every
   branch would make simple control flow unusable and would demand proofs that
   do not exist.
4. **Drop the state at the join and recreate it.** Rejected because a join
   cannot mint permissions, and recreating state would lose the authority and
   ordering that the token carries. This is fixed by ADR-015.

**Related Files:** [`11-state.md`](11-state.md),
[`04-values.md`](04-values.md),
[`07-control.md`](07-control.md),
[`semantics.md`](semantics.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §6; `coda/.x/spec/semantics.md` graph extension
and edge snapshot rule; `coda/.x/spec/semantics.md` pass obligation on block
fusion.

## ADR-015: Control-flow joins intersect authority; state merges union matching splits

**Status:** Accepted.

**Context:** Wire v1 has two operations that combine state, and they must not
be confused. A control-flow join is a branch, switch, or block-parameter join:
the state arrives along alternative edges, and only one edge executes. A
concurrent merge is `state_merge`: it consumes the two states produced by a
matching `state_split` or `state_split_sync` and produces one state. The
memory model defines authority as a set of range-granular grants
`(origin, [lo, hi), atom)`. The existing execution contract says that a join
cannot mint permissions. `state_split` partitions the non-read grants by the
certified ranges, so an intersection at the merge would lose the write
authority that the split created.

**Decision:** A control-flow join intersects the authority grant sets of the
incoming edges. `state_merge` unions the authority grant sets of its two
inputs. For a matching certificate split, the `write`, `atomic`, `volatile`,
and `mmio` grants are disjoint by construction; for a matching sync split, the
two inputs carry identical grants, which merge idempotently. Overlapping
grants that are not the same grant are rejected with V606 and trap with T15
if reached at run time. Neither operation can mint authority: every grant in
the result must come from an input. `state_merge` has the `sync` effect and
traps with T15 on a merge or protocol violation. The verifier checks the
operands, the matching split or sync, the grant relation (V606), and the
declared effects. A path that reaches a join with a state that is not linear,
or with an incompatible grant set, is rejected or trapped according to the
verifier rule and the runtime contract.

**Rationale:** A control-flow join must be sound for every incoming path, so
intersection is the only rule that cannot give a path authority it never
held. A concurrent merge has a different justification: the two states are
the two sides of one split, and the split already partitioned the authority.
Union restores the original grant set; intersection would delete the
partitioned write authority and make the split useless. Keeping the two rules
separate lets the state token remain a genuine capability while the
certificate or sync protocol justifies concurrent access.

**Consequences:** The verifier must model grant sets and reject a merge or
join that would add authority. The interpreter must intersect at a
control-flow join, union at a matching merge, and trap with T15 on a malformed
merge. A pass may not move an access across a merge or assume that a grant
survives a join unless both inputs carry it. The state token after a join or
merge remains linear and must be consumed exactly once on every continuing
path.

**Rejected Alternatives:**

1. **Take the union of grants at a control-flow join.** Rejected because a
   path that never held a write permission would gain it, violating the memory
   authority contract and allowing a write the source program cannot perform.
2. **Take the intersection of grants at `state_merge`.** Rejected because a
   certificate split partitions the write, atomic, volatile, and mmio grants;
   the intersection of disjoint parts is empty, so the merge would lose the
   authority that the split created.
3. **Assume the two inputs are disjoint and preserve both permissions.**
   Rejected because disjointness is a separate fact that requires a
   certificate or a sync protocol. A merge without that fact must not invent
   authority.
4. **Keep the two states separate after the join or merge.** Rejected because
   the program would then have two linear tokens where the source has one
   memory authority, and every subsequent operation would have to choose a
   token.
5. **Check permissions only at run time.** Rejected because a verifier that
   cannot prove the permission relation would accept a module whose optimizer
   could not reason about state. The contract requires static rejection where
   the verifier can decide the rule.

**Related Files:** [`11-state.md`](11-state.md),
[`12-effects.md`](12-effects.md),
[`14-verifier.md`](14-verifier.md),
[`09-memory.md`](09-memory.md),
[`13-execution.md`](13-execution.md),
[`semantics.md`](semantics.md).

**References:** MASTER-LEDGER §3.5, §5.7, and §5.7.3; `coda/.x/spec/semantics.md`
memory/state requirements; `lyren/.x/spec/41-semantics.md` exit and join
rules; `lyren/.x/spec/21-resources.md` permission accounting; review-effects
H-1, H-2, and M-9.
