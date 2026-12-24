# State tokens and linearity · 2

[← 11-state](11-state.md) · [Contents](README.md) · [11-state-03 →](11-state-03.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 2 of 3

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
