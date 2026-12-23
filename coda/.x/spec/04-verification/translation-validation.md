# Translation validation

Status: normative Wire v1 translation-validation contract. This file is part
of `04-verification`. The authoritative list of passes, error codes, limits,
target descriptors, effects, and the pass-pipeline rules is
[MASTER-LEDGER.md](../MASTER-LEDGER.md). The pass contracts, cost model, and
budgets are in [pass-interface.md](pass-interface.md). The static legality
rules are in [static-verifier.md](static-verifier.md), and the execution rules
are in [operational-semantics.md](operational-semantics.md). Where this file
and MASTER-LEDGER.md differ, MASTER-LEDGER.md is authoritative and this file
is corrected.

The v1 feature set of ADR-064 is part of this contract. Translation
validation models threads and an explicit scheduler, effect rows and
allowances, handlers and continuations, failure and exceptions, state
regions, garbage collection, dynamic linking, feature dispatch, SIMD lanes,
wide integers, `f128`, `fin`, collections, and mutable views.

A pass is untrusted. A pass may propose any rewrite. Every rewrite is checked
against the source and target bodies by an independent validator, and the
check is recorded as a proof record. A rewrite that cannot be checked is not
published. This file defines the simulation relation, the proof record
schema, the independent validator, the validation obligation for every pass,
the fallback and publication policy, the trust model, and the treatment of
resource, ABI, and debug metadata.

This chapter's translation validation applies to Coda passes and Coda target
lowering. The Lyren-to-Coda adapter is a separate validation layer; its
obligations are in `lyren-and-b0-integration.md` section 3.13 and ADR-063.
The Coda verifier and validator do not prove source ownership, borrowing,
linearity, or source effect rows.

## 1. Simulation relation

### 1.1 Modules, configurations, and observations

Let `M_s` be the source module and `M_t` the target module of a rewrite. Both
are accepted by the verifier and both export the same entry with the same
signature. A configuration is the one defined in
[operational-semantics.md](operational-semantics.md): a thread table, a
memory model, an external trace, a fuel counter, a run budget, and a
scheduler input. Write `C_s` for a source configuration and `C_t` for a target
configuration.

The observation of a finite run is `(termination, values, trace, memory)`.
The termination is `Return(v*)`, `Trap(code)`, `UncaughtFailure(tag, value)`,
`UncaughtException(tag, value)`, `InvalidExecution(reason)`, or
`Inconclusive(reason)`. The trace is the ordered external trace. The memory is
the initialized byte contents of every live origin. Two observations are equal
up to an origin injection when their terminations, values, and traces are
equal and their memories agree on every live origin under the injection.
Divergence is a classification of an infinite run; the bounded interpreter
reports `Inconclusive` for a budget stop and never claims divergence.

### 1.2 Origin injection

A lifetime-preserving injection is an injective map `iota` from source origins
to target origins such that, at every matched configuration:

- a source origin is live if and only if its image is live;
- the address space, size, and kind of the source origin equal those of its
  image;
- the initialized byte set of the source origin maps to the initialized byte
  set of its image;
- the permission set of the source origin maps to the permission set of its
  image;
- a source origin is freed at the same matched step as its image.

A pass may not create an origin that is not the image of a source origin, and
may not drop a live source origin. A pass may renumber origins and may change
addresses, because origins are matched by injection, not by address. A global
origin that is externally visible maps to a global origin with the same symbol
and the same bytes.

### 1.3 The relation

A simulation relation is a set `R` of pairs `(C_s, C_t)` together with a
lifetime-preserving injection `iota` and a well-founded measure `mu` from
pairs to the natural numbers. `R` must satisfy the following conditions for
every `(C_s, C_t)` in `R`.

1. **Observable agreement.** The traces emitted so far agree under `iota`. The
   memories agree under `iota` on every live origin. The state-token authority
   agrees under `iota`. The control position agrees under the pass's block and
   value correspondence. The resource summaries are consistent with the
   declared bounds.
2. **Source progress.** If the source takes a transition `C_s -> C_s'`, then
   either the target takes one or more transitions to `C_t'` with
   `(C_s', C_t')` in `R`, or the source transition is matched by a target
   stutter sequence that leaves the observation unchanged and strictly
   decreases `mu`, or the source transition is a trap and the target traps
   with the same code at the corresponding position of the observable event
   order. A target stutter sequence is finite and its measure decreases at
   every stutter step.
3. **Target progress.** If the target takes a transition `C_t -> C_t'`, then
   either the source takes one or more transitions to `C_s'` with
   `(C_s', C_t')` in `R`, or the target transition is a stutter that emits no
   observable event and changes no fact visible under `iota`, and strictly
   decreases `mu`. There is no infinite target stutter sequence without a
   source step.
4. **Termination and traps.** If the source terminates with `Return(v*)`, the
   target terminates with `Return(iota(v*))`. If the source traps with a
   code, the target traps with the same code. If the source does not trap, the
   target does not trap. If the source ends with `UncaughtFailure(tag, value)`
   or `UncaughtException(tag, value)`, the target ends with the same outcome.
   If the source ends with `InvalidExecution(data_race)`, the target ends with
   `InvalidExecution(data_race)`. If the source diverges, the target diverges.
5. **Resource bounds.** For every resource contract declared on the source
   function, the target satisfies the same bound. If the pass claims an
   improvement in `code_bytes`, `data_bytes`, `stack_bytes`, `heap_bytes`,
   `work_units`, `operations`, `suspensions`, `estimated_cycles`, or
   `copy_bytes`, the claimed quantity of the target is at most the claimed
   quantity of the source under the same assumptions and status. An unknown
   quantity cannot discharge a finite claim.
6. **No new behavior.** Every target behavior is a source behavior under
   `iota`; the target introduces no new return value, trap, external event,
   observable memory byte, uncaught outcome, invalid execution, data race, or
   divergence. This condition and condition 4 together make the relation an
   equivalence for a deterministic program.
7. **Effect rows and allowances.** The target's effect row and every
   allowance preserve the source's row after instantiation. A handler
   discharge, a row subtraction, and a token image are preserved. The target
   introduces no effect that the source row does not admit.
8. **Threads and scheduling.** The target preserves the thread model, the
   per-thread state, the happens-before edges, the join, await, race, and
   detach delivery, channel transfers, TLS ownership, and blocking. For every
   source schedule admitted by the thread model, the target has a matching
   schedule and observation. A data race in the target is a data race in the
   source.
9. **Handlers and continuations.** The target preserves handler installation
   and removal, the handler stack, perform, resume, and abort, one-shot
   continuation use, the residual row, and cleanup exactly once.
10. **Failure and exceptions.** The target preserves fail and try, throw and
    try_exc, landing pads, cleanup, unwinding, the trap, failure, and exception
    boundary, and the uncaught outcomes. A failure or exception is not turned
    into a trap, and a trap is not turned into a catchable event.
11. **Regions and GC.** The target preserves the region partition and the
    create, split, merge, and join authority, the GC root set, the write
    barriers, the safepoints, and the collection behavior. A root, barrier, or
    safepoint is not dropped.
12. **Cancellation and cleanup.** The target preserves the cancellation commit
    order, cleanup in reverse acquisition order, cleanup exactly once on every
    normal, failure, exception, cancellation, and trap path, and the rule that
    cleanup is not cancelled.
13. **Numeric and collection semantics.** The target preserves SIMD lane
    order and strict float order, wide-integer arithmetic and overflow,
    `f128`, `fin` range checks, collection layout and ownership, and
    mutable-view writeability.
14. **Feature dispatch and dynamic linking.** The target preserves
    `feature_test` results and `requires` guards for every admitted target
    feature set. A dynamic load, resolve, or unload preserves the loader
    contract and the external origins.

A pass whose rewrite satisfies `R` is validated. A pass whose rewrite fails
any condition is rejected. The validator checks `R`; the pass's own claim that
`R` holds is not evidence.

### 1.4 Stutter measure

The stutter measure is a function from pairs to a natural number. It must be
well founded and must strictly decrease on every step that is a stutter in the
direction being matched. The measure is supplied by the pass's rule as a
finite expression over the instruction and block positions. A pass may not
use an unbounded or non-well-founded measure. A target sequence that removes a
loop must still decrease the measure on every unmatched step; a pass that
introduces a stutter cycle without a decreasing measure is rejected. The
measure is part of the proof record's relation field.

### 1.5 Deterministic core and nondeterministic profiles

A module that does not use `coda.v1.threads` is deterministic, so the relation
is an equivalence of observations for terminating runs and a preservation of
divergence for nonterminating runs. A module that uses threads is
deterministic for a fixed scheduler input; for the thread model's admitted
schedules, each target trace must be admitted by the source and required
progress must survive: the relation is a refinement, not an equality of trace
sets. The profile's permitted observations are defined by its explicit thread
model, not by the reference interpreter's default. A data race is an invalid
execution in both the source and the target, and the target introduces no race
that the source does not admit.

## 2. Proof record schema

A proof record is the evidence for one validated rewrite. It is stored in an
artifact section of kind 3 (evidence) and is never placed in the emitted
program. The record is canonical and deterministic: no wall-clock time, no
worker identity, no host path, and no random value is a field. The record is
identified by a content hash over its canonical encoding.

| Field | Type | Required | Meaning |
| --- | --- | --- | --- |
| `record_version` | integer | yes | Version of this schema; `1` for the current schema. |
| `record_id` | digest | yes | Content hash of the canonical record. |
| `pass_id` | name | yes | One of the closed pass identifiers. |
| `pass_version` | integer | yes | Implementation revision of the pass. |
| `checker_revision` | record | yes | Checker identifier and revision; the validator must match it. |
| `module_identity` | digest | yes | Hash of the source module bytes, the target descriptor identity, the memory profile, and the feature set. |
| `input` | record | yes | Source function identity, signature, body identity, IR version, and span identity. |
| `output` | record | yes | Target function identity, signature, body identity, IR version, and span identity. |
| `rule` | record | yes | Rule identifier, rule version, and rule parameters. |
| `side_conditions` | list | yes | Each side condition with an identifier, the predicate, the evidence, and its status. |
| `relation` | record | yes | Simulation relation identifier, version, parameters, origin injection, and stutter measure. |
| `resource_bound` | record | yes | Resource contract before and after, cost quantities with status, budget used, and any claimed improvement. |
| `assumptions` | list | yes | Target facts, memory profile, feature set, sync declarations, external models, and input facts used by the proof. |
| `feature_contract` | record | yes | Effect rows and allowances, thread model, handler stack contract, region partition, GC root and barrier contract, exception tables, unwinding ABI, dynamic loader assumptions, feature dispatch, and target capabilities. |
| `cleanup` | record | yes | Cleanup paths, the exactly-once obligation, the cancellation commit order, and the cleanup-not-cancelled rule. |
| `observation_model` | record | yes | The admitted scheduler set, the thread model, the uncaught outcome model, the data-race model, and the numeric semantics (SIMD lane order, strict float order, wide arithmetic, `f128`, `fin`, collections, and views). |
| `obligations` | list | yes | Each obligation with an identifier, a description, a verdict, and the evidence reference. |
| `validation` | record | yes | Validator identifier, validator revision, verdict, and the evidence hash. |
| `coverage` | record | yes | Functions, blocks, and instructions covered by the rewrite; unchanged regions listed explicitly. |
| `provenance` | record | yes | Query identity, input observations, cache key, and the ordered dependency observations. |
| `status` | enum | yes | `accepted`, `rejected`, or `budget_exhausted`. |

The `input` and `output` records are complete identities. An input record
names the source module hash, the function symbol, the function signature, the
body hash, the IR version, and the span hash. An output record names the
target module hash, the function symbol, the function signature, the body
hash, the IR version, and the span hash. A record that names only a symbol or
only a function name is incomplete and is rejected by the validator.

The `rule` record names the rule identifier, its version, and its parameters.
A rule not in the pass's contract is rejected. The `side_conditions` list
names every side condition of the rule, including the conditions that hold
trivially. A side condition without evidence is rejected unless it is a
verifier predicate that the validator can recompute.

The `relation` record names the simulation relation, its version, and the
parameters that instantiate it, including the origin injection and the stutter
measure. A relation not defined for the pass is rejected.

The `checker_revision` field is mandatory. A record whose checker revision
does not match the validator's revision is rejected. A record whose
`validation` verdict is `accepted` but whose obligations do not support the
verdict is rejected; the validator recomputes the obligations and does not
trust the verdict.

The `resource_bound` field carries the source and target resource contracts
and the cost quantities. The cost quantities are the ones defined in
[pass-interface.md](pass-interface.md): `code_bytes`, `data_bytes`,
`stack_bytes`, `heap_bytes`, `work_units`, `operations`, `suspensions`,
`estimated_cycles`, and `copy_bytes`. Each quantity is recorded with its unit,
status, value, and assumptions. A quantity with status `unknown` cannot
support a finite claim. The resource contract before and after names every
field: `max_alloc_calls`, `max_alloc_bytes`, `max_stack_bytes`, `max_work`,
`max_ops`, `max_live_heap`, and `max_suspensions`. The `budget` used by the
pass is recorded with the budget field that was reached, if any.

The `assumptions` list names the target descriptor facts, the memory profile,
the feature set, the sync declarations, the external models, the effect rows
and allowances, the thread model, the handler stack contract, the region
partition, the GC root and barrier contract, the exception tables, the
unwinding ABI, the dynamic loader assumptions, and the input facts. Each
assumption has a kind, a statement, and a source. An assumption that the
validator cannot check against the module or the declared target is rejected.

The `coverage` record names the functions, blocks, and instructions that the
rewrite touched and the regions that it left unchanged. An unchanged region is
listed explicitly; a record that omits it is incomplete.

### 2.1 Example record

The following readable rendering shows a `fold-constants` record. The
normative encoding is the canonical evidence-section codec.

```
record_version     1
record_id          0x9f2c...  (content hash)
pass_id            fold-constants
pass_version       1
checker_revision   coda-checker 1
module_identity    module 0x41ab..., target x86_64-unknown-linux-gnu,
                   memory_profile single_thread, features {coda.v1.core}
input              fn @main, body 0x77c1..., ir 1.0, spans 0x12d0...
output             fn @main, body 0x8be4..., ir 1.0, spans 0x12d0...
rule               fold.const.int.v1, params {width 32, operator add}
side_conditions    sc1: both operands are const, status proved
                   sc2: operator total at width 32, status proved
                   sc3: result type i32, status proved
relation           R-value-equivalence-v1, origin injection identity,
                   stutter measure zero
resource_bound     source max_work 1000, target max_work 1000,
                   code_bytes estimate 12, work_units exact 5
assumptions        target ptr64 little, profile single_thread
obligations        ob1: recompute add(2, 3) = 5, verdict accepted
                   ob2: no trap added, verdict accepted
validation         coda-validator 1, verdict accepted, evidence 0xab12...
coverage           fn @main block ^entry instruction 2 replaced;
                   instructions 0, 1, 3 unchanged
provenance         query fold/body/0x77c1..., cache key 0x5c0d...
status             accepted
```

## 3. Independent validator

The validator is a separate checker from the pass. It reads the source
module, the target module, the proof record, the target descriptor, the memory
profile, and the feature set. It recomputes every obligation from both bodies.
It does not trust the record's verdicts, the pass's assertions, or the
record's claimed side conditions. It checks the side conditions itself and
compares its result with the record.

The validator has the following properties:

- **Independent implementation.** The validator does not share the pass's
  rewrite code. A bug in the pass must not be able to make the validator
  accept a rewrite. The validator is pinned by its own revision, recorded in
  `checker_revision`.
- **Recomputation from both bodies.** The validator computes the obligations
  from the source and target bodies, not from the pass's intermediate state.
  It rejects a record whose obligations are not supported by the bodies.
- **Complete coverage.** The validator checks every obligation of the pass and
  every side condition of the rule. It rejects a record with a missing
  obligation, a missing side condition, an unknown rule, or an unsupported
  relation.
- **Revision pinning.** The validator checks the checker revision, the IR
  version, the target descriptor, the memory profile, and the feature set. A
  mismatch is a rejection. A changed hash invalidates the affected obligations
  transitively, including negative lookups.
- **Determinism.** The validator is deterministic: the same inputs produce the
  same verdict and the same evidence hash.
- **Bounded work.** The validator's work is bounded by the module size, the
  pass budget, and the validator's own limit. A validator that cannot finish
  within its limit reports `inconclusive`, which is treated as a failed
  validation.
- **Independent replay.** The validator runs from a pinned checker outside the
  candidate compiler. A self-host fixed point or a finite test pass supplies
  no theorem. The validator's own correctness is a theorem-ledger obligation.

A validation that is `inconclusive`, `unsupported`, or `error` is not an
acceptance. It is treated as a failed validation for the fallback policy in
section 5.

## 4. Validation obligations by pass

The following obligations are the minimum for each pass. The validator must
check each one; a pass may add obligations but may not remove one.

### 4.1 `fold-constants`

- **O-FOLD-1**: every operand of the candidate is a `const` of the declared
  type.
- **O-FOLD-2**: the exact operator result in the declared width equals the
  replacement constant.
- **O-FOLD-3**: the operator is total, or the original trap is preserved in
  the target at the corresponding position.
- **O-FOLD-4**: the replacement has the result type and no state effect; the
  evaluation order of remaining operands is unchanged.
- **O-FOLD-5**: every use of the replaced value sees the same value.

### 4.2 `simplify-arithmetic`

- **O-SIMP-1**: the identity holds for every value in the declared width.
- **O-SIMP-2**: both sides are total, or the original trap is preserved or
  proven unreachable.
- **O-SIMP-3**: the evaluation order of the remaining operands is preserved.
- **O-SIMP-4**: no state or control effect is added, removed, or reordered.
- **O-SIMP-5**: the number of applied rewrites is within the budget.

### 4.3 `dce`

- **O-DCE-1**: the removed instruction has no state effect, no control effect,
  cannot trap, and cannot diverge.
- **O-DCE-2**: its results are unused.
- **O-DCE-3**: no remaining use refers to a removed value.
- **O-DCE-4**: the CFG is unchanged by the removal.
- **O-DCE-5**: a chain of removed instructions satisfies the conditions for
  every instruction in the chain.
- **O-DCE-6**: the removed instruction is not a cleanup call, a cancellation
  checkpoint, a GC barrier, a GC safepoint, a handler scope removal, a region
  join, an exception landing pad, or a thread or future synchronization
  operation.

### 4.4 `load-elimination`

- **O-LOAD-1**: the candidate load is non-atomic, non-volatile, and non-MMIO.
- **O-LOAD-2**: a dominating definition or load provides the same value with
  the same origin under `iota`, the same range, the same decoding, and the
  same type.
- **O-LOAD-3**: no intervening write, free, state split, state merge, atomic
  operation, external call, or other event can alter the bytes.
- **O-LOAD-4**: the trap behavior is preserved; a load that could trap with
  T7, T4, T5, T6, T8, or T9 is not removed unless the trap is proven
  unreachable.
- **O-LOAD-5**: the state-token use is unchanged.
- **O-LOAD-6**: the observable memory is unchanged.
- **O-LOAD-7**: no GC barrier, GC safepoint, channel operation, handler
  performance, exception throw, or dynamic resolution intervenes between the
  available value and the load.

### 4.5 `block-fusion`

- **O-FUSE-1**: the predecessor has a single successor and the successor has a
  single predecessor, and the successor is not the entry block.
- **O-FUSE-2**: the edge binding is expressible without a parallel-move cycle;
  the simultaneous assignment of edge operands is preserved.
- **O-FUSE-3**: the dominance of every use is preserved.
- **O-FUSE-4**: traps in edge-argument evaluation are preserved and ordered.
- **O-FUSE-5**: block parameters are substituted correctly and no SSA
  definition is duplicated.
- **O-FUSE-6**: a loop back edge is handled without changing the loop's
  iteration semantics.

### 4.6 `inline`

- **O-INL-1**: the callee is defined in the module, its body is available, and
  its calling convention and ABI are compatible.
- **O-INL-2**: the argument count, order, and evaluation order are preserved.
- **O-INL-3**: parameter binding, multiple results, and the return
  continuation are preserved.
- **O-INL-4**: the state parameter is first and the state result is last; the
  state argument and result positions are preserved.
- **O-INL-5**: the callee's effects are covered by the caller; the callee's
  traps and divergence are preserved.
- **O-INL-6**: a call with an effect, a trap, or divergence is not duplicated.
- **O-INL-7**: the recursion depth and the growth budget are respected.
- **O-INL-8**: the stack and resource bounds are preserved.
- **O-INL-9**: handler scopes, continuations, unwind pads, thread entry, and
  feature guards are preserved; cleanup runs exactly once.
- **O-INL-10**: a feature-gated callee is inlined only behind a guard that
  establishes the required feature.

### 4.7 `reachability`

- **O-REACH-1**: the removed block or function is not reachable from the
  entry or from an exported symbol.
- **O-REACH-2**: no remaining edge targets a removed block.
- **O-REACH-3**: the entry block and the exports are unchanged.
- **O-REACH-4**: the removed code has no observable behavior.
- **O-REACH-5**: the block parameters and edges of the remaining blocks are
  intact.
- **O-REACH-6**: the removed block or function is not a thread entry, a handler
  implementation, an unwind pad, a feature variant, a dynamic export, an
  exception landing pad, or a future or task body.

### 4.8 `instruction-selection`

- **O-ISEL-1**: each target sequence simulates the source transition, or a
  finite sequence with a decreasing stutter measure.
- **O-ISEL-2**: traps are preserved with the same code and the same position
  in the observable event order.
- **O-ISEL-3**: effects, state use, and memory ordering are preserved.
- **O-ISEL-4**: the target operation is supported by the target descriptor;
  an unsupported operation is rejected.
- **O-ISEL-5**: the ABI and register constraints are satisfied.
- **O-ISEL-6**: no memory access is added beyond the source access.
- **O-ISEL-7**: a v1 feature instruction has a target pattern or an explicit
  rejection; SIMD lane order, strict float order, wide arithmetic, `f128`,
  `fin` range checks, and mutable-view writeability are preserved.

### 4.9 `register-allocation`

- **O-REG-1**: the witness maps every live SSA value at every boundary to a
  register or an initialized spill.
- **O-REG-2**: simultaneous moves are checked; no value is lost and no
  register is clobbered before its last use.
- **O-REG-3**: stack alignment and callee-save rules hold.
- **O-REG-4**: the frame size is within the resource bound.
- **O-REG-5**: spill and reload traffic preserves the value and does not change
  observable memory.
- **O-REG-6**: state and certificate values are preserved as values and are
  not spilled as ordinary data unless the target explicitly permits it.
- **O-REG-7**: the trap behavior is preserved.
- **O-REG-8**: linear handles, state tokens, certificates, and exception
  handles are not spilled as ordinary data; a GC reference is spilled only in
  a rooted slot.

### 4.10 `layout-optimization`

- **O-LAYOUT-1**: the control flow and fallthrough are preserved and every
  branch target is resolved.
- **O-LAYOUT-2**: the ABI and the externally visible layout are unchanged.
- **O-LAYOUT-3**: the alignment constraints are satisfied.
- **O-LAYOUT-4**: the debug spans and source maps are updated consistently.
- **O-LAYOUT-5**: the cost record matches the chosen layout and a claimed
  improvement is proved.
- **O-LAYOUT-6**: the layout choice is deterministic and uses the stable
  candidate identity for ties.

### 4.11 `verify`

The `verify` pass has no rewrite obligation. Its validation is the verifier's
acceptance of the input. A rejected input stops the pipeline with the V-code
and no proof record.

### 4.12 v1 feature obligations

Every pass that touches a v1 feature is subject to the following obligations
in addition to its pass-specific obligations. The validator checks each
applicable obligation.

- **O-FEAT-1**: the effect rows and allowances are preserved; no effect is
  added, removed, or reordered in a way that the source row does not admit.
- **O-FEAT-2**: every state token, certificate, and linear handle is defined
  once and used exactly once on every continuing path; no handle is stored in
  memory, placed in an aggregate, captured by a future, or transferred across
  a thread except by the thread instructions.
- **O-FEAT-3**: the thread model, the per-thread state, the happens-before
  edges, the join, await, race, and detach delivery, channel transfers, TLS
  ownership, and blocking are preserved.
- **O-FEAT-4**: suspend and resume, poll and wake, the cancellation commit
  order, the cleanup in reverse acquisition order, and the cleanup-not-cancelled
  rule are preserved.
- **O-FEAT-5**: handler installation and removal, perform, resume and abort,
  the one-shot continuation rule, the handler stack, and the handler row are
  preserved.
- **O-FEAT-6**: fail and try, throw and try_exc, landing pads, unwinding, the
  trap, failure, and exception boundary, and the uncaught outcomes are
  preserved.
- **O-FEAT-7**: the region partition and its create, split, merge, and join
  authority, the GC root set, the write barriers, the safepoints, and the
  collection behavior are preserved.
- **O-FEAT-8**: dynamic load, resolve, and unload preserve the loader contract;
  `feature_test` and `requires` guards are preserved for every admitted target
  feature set.
- **O-FEAT-9**: SIMD lane order and strict float order, wide-integer
  arithmetic and overflow, `f128`, `fin` range checks, collection layout and
  ownership, and mutable-view writeability are preserved.
- **O-FEAT-10**: cleanup runs exactly once on every normal, failure, exception,
  cancellation, and trap path.
- **O-FEAT-11**: every resource contract, including `max_ops`, `max_live_heap`,
  a nonzero `max_suspensions`, and parallel composition, is preserved; the
  parallel quantities add, latency is the maximum, and stack is per thread.

## 5. Fallback and publication policy

The fallback policy is deterministic.

- A rewrite of an `optional` pass that fails validation is rejected. The last
  checked body is retained. The rejection is recorded with the rule, the
  failing side condition, and the checker revision. The pipeline continues.
- A rewrite of a `required` pass that fails validation, or a validation that
  is `inconclusive`, `unsupported`, or `error`, blocks publication. The
  pipeline stops and reports the pass, the rule, and the failed obligation.
- A missing proof record or a missing validation record blocks publication for
  a required pass and is a rejected rewrite for an optional pass.
- A cache hit is used only if its validation record is present and valid for
  the current checker revision and module identity. A cache entry without a
  validation record is revalidated or rejected.
- Publication requires: a verified module, every required pass validated,
  every proof record present and independently checked, the resource
  contracts met after lowering and after register allocation, the ABI
  preserved, the effect rows and allowances consistent, the thread model
  preserved, the handler stack contract and continuation one-shot rule
  preserved, the region partition and GC root and barrier contract preserved,
  the exception tables and unwinding ABI preserved, the dynamic loader
  assumptions preserved, the feature dispatch consistent, the cleanup
  exactly-once obligation met, the debug spans consistent, and the artifact
  sections in the canonical order.
- A published artifact records the baseline module identity, the pass results,
  the proof-record hashes, the checker revision, the validator revision, the
  target descriptor, the memory profile, and the feature set.
- A pass may not publish a partial result. A failed update preserves the
  published module, the counters, the cache, and the model.

## 6. Trust model

The trusted base is the verifier, the validator, the checker revision, the
target descriptor, the memory profile, the feature set, the theorem ledger,
and the hardware that runs the checker. The following are untrusted.

- **Passes.** A pass is untrusted. Its output is accepted only after
  validation.
- **Optimizer assertions.** An assertion emitted by a pass, a pragma, a
  profile, or a hint is not evidence. The validator recomputes every
  obligation from the bodies.
- **Passing samples.** A sample that executes correctly is not a proof. A
  finite test pass, a differential run, or a self-host fixed point certifies
  no translation claim.
- **Proof records as claims.** A proof record is a claim and a set of
  references; the validator checks the claim. The record's `accepted` verdict
  is not trusted without recomputation.
- **Untrusted caches.** A remote or untrusted cache entry is revalidated
  before use. A hash does not certify a type, a proof, or an executable. A
  digest cannot authenticate its own implementation.
- **External assumptions.** Unsafe imports, device behavior, foreign calls,
  and synchronization assumptions are explicit hypotheses. A proved pure
  fragment cannot certify an imported foreign call. A missing model is
  unsupported, never success.
- **Evidence as executable data.** Proof records, certificates, and
  validation records are evidence outside the emitted program. They are not
  executable dependencies and are not placed in the program.

The validator's own correctness is an obligation in the theorem ledger. The
validator is independently specified and replayed from a pinned checker
outside the candidate compiler. Agreement between two self-hosted builds is
not a theorem. A missing proof, a placeholder, a circular self-justification,
or an unreviewed assumption blocks certification. A changed hash invalidates
the affected obligations transitively, including negative lookups.

## 7. Resource, ABI, and debug metadata

### 7.1 Resource metadata

The proof record carries the source and target resource contracts and the
cost quantities. The validator checks that every declared bound
(`max_alloc_calls`, `max_alloc_bytes`, `max_stack_bytes`, `max_work`,
`max_ops`, `max_live_heap`, `max_suspensions`) holds for the target. The
resource checker verifies the declared bounds after lowering and after register
allocation. A required resource contract that is not met blocks publication. A
pass may strengthen a bound, never weaken a required one. The validator checks
the parallel composition rule: joined, awaited, and raced child quantities add
to the parent; detached children are bounded by their own contract; `par`
sums; latency is the maximum; stack is per thread. Physical bounds are
validated again after final lowering and linking against the actual target,
including frame spills, thunks, and image accounting. A resource contract is
not a type; it is a function attribute checked by the resource checker.

The cost record names the quantity, unit, status, value, assumptions, target,
optimization profile, and provenance. A measurement is separate from an
estimate and requires a workload, an artifact identity, and hardware. A
guarantee is never replaced with an estimate. A stale or recovery-only
estimate cannot justify code elimination. An unknown quantity cannot
discharge a finite guarantee.

### 7.2 ABI metadata

The proof record carries the entry signature, the calling convention, the
parameter and result order, and the state parameter and result positions. The
state parameter is first and the state result is last for a function with
state effects. The validator checks that the target preserves the entry ABI,
the exported symbol names, the calling convention, the layout of externally
visible types, and the alignment. A pass may not change an exported signature
without a verified compatible wrapper. The internal `coda` convention and the
external `c` convention are separate; a pass may not change one into the
other without an explicit conversion. A tail call must match the caller
signature, and an indirect tail call must check the function reference.

The proof record also carries the v1 feature ABI: the exception object layout,
the personality routine, the landing pad table, the frame unwinding, the
thread entry and thread handle transfer, the future and task poll ABI, the
handler and continuation capture convention, the channel handle ABI, the GC
reference representation and root maps, the dynamic symbol resolution ABI, and
the feature-dispatch checked entry. The validator checks that the target
preserves these conventions and that the state, region, certificate, and
linear handle values are erased from the physical signature. A pass may not
change a feature ABI without a verified compatible wrapper.

### 7.3 Debug metadata

Source maps travel in artifact sections of kind 6 and debug metadata in kind
10, not in the core wire format. The proof record names the span identity of the
input and the output. The validator checks that the spans of the output are
consistent with the source spans: a transformed instruction either maps to
the span of the source instruction or to a span that the pass records as a
new span with a source location. A pass may not drop a span that a debugger
or a source map needs. Layout optimization updates spans consistently. Debug
metadata never affects the executable semantics and is never an input to a
semantic decision. A pass may not read a debug fact as proof of a semantic
property.

A core debug record is part of the module and is preserved by the pass when
the artifact carries it. The validator checks that the record's encoding is
unchanged and that it does not alter execution semantics. A pass may update a
record only with the source-location correspondence; a record that would alter
execution semantics is rejected with V644.

### 7.4 Target, profile, and features

The proof record names the target descriptor identity, the memory profile, and
the feature set. A pass is valid only for the recorded target and profile. A
pass that uses a target-specific operation must record the operation and the
target feature that requires it. A module that uses a feature the target does
not declare is rejected. A pass may not introduce a feature that the module
does not declare. A target descriptor is part of the module identity and of
every cache key.

## 8. Examples

### 8.1 Positive: validated folding

A function has `%a = const i32 2`, `%b = const i32 3`, and
`%c = add %a, %b`. The pass replaces `%c` with `const i32 5`. The proof record
names the input instruction, the output constant, the rule
`fold.const.int.v1`, the side conditions, the relation
`R-value-equivalence-v1`, the checker revision, and the resource bound. The
validator recomputes `add(2, 3) = 5` in width 32, checks that `add` is total,
checks that the result type is `i32`, and checks that every use of `%c` sees
the same value. The verdict is `accepted` and the rewrite is published.

### 8.2 Negative: folding a trapping operation

A function has `%b = const i32 0` and `%c = sdiv %a, %b`. The pass proposes
to fold the instruction. The validator checks O-FOLD-3: the operator is not
total, and the original trap T1 is not preserved in the target. The record is
rejected with the failing side condition. Because the pass is optional, the
original `sdiv` is retained and the pipeline continues. The module remains
verified.

### 8.3 Negative: DCE removing a trapping instruction

A function has an unused `%x = udiv %a, %b`. The pass removes it because the
result is unused. The validator checks O-DCE-1: the instruction can trap with
T1, so it is not trap-free. The removal is rejected. The `udiv` is retained.
The verifier would accept the module either way; the trap behavior would
change, so the rewrite is invalid.

### 8.4 Negative: load elimination across a store

A function loads from a pointer, then stores to an overlapping range, then
loads again. The pass replaces the second load with the first value. The
validator checks O-LOAD-3: an intervening store can alter the bytes. The
rewrite is rejected. A pass that claims the store is disjoint must supply a
certificate or a proved side condition; the record without one is rejected.

### 8.5 Negative: inline duplicating a trap

A pass inlines a call that appears in a loop and duplicates the callee body
at two call sites, each of which can trap. The validator checks O-INL-6: a
call with a trap is not duplicated. The rewrite is rejected unless the pass
proves that the duplicated trap is unreachable at one of the sites. The
rejection is recorded with the failing obligation.

### 8.6 Negative: register allocation clobber

A register allocation witness maps two live values to the same register
without a simultaneous move that preserves both. The validator checks
O-REG-2: a register is clobbered before its last use. The witness is rejected.
The pass must retry with a different allocation or retain the last checked
body. A required register-allocation pass that cannot produce a valid witness
blocks publication.

### 8.7 Negative: instruction selection trap mismatch

Instruction selection replaces a checked access with a target load that does
not preserve the T4 bounds trap. The validator checks O-ISEL-2: the trap code
and its position differ. The rewrite is rejected. A target sequence that
implements the access but relies on a different trap code is not a valid
simulation.

### 8.8 Negative: reachability removing a reachable block

A pass removes a block that is the target of a conditional branch from a
reachable block. The validator checks O-REACH-1 and O-REACH-2: the block is
reachable and a remaining edge targets it. The rewrite is rejected. The block
is retained.

### 8.9 Positive: block fusion with parallel moves

A predecessor has a single successor and the successor has a single
predecessor. The edge binding is a swap of two block parameters. The pass
fuses the blocks using a parallel move that snapshots both operands before
assigning either. The validator checks O-FUSE-2: the simultaneous assignment
is preserved. The rewrite is accepted. A fusion that assigns sequentially and
loses one operand is rejected by the same obligation.

### 8.10 Parallel composition bound

A rewrite moves a computation from a sequential call into a child task. The
source bound is the sequential sum of the parent and the callee; the target
bound is the parallel sum of the parent and the child, with latency the
maximum and stack per thread. The validator checks O-FEAT-11: the work,
operation, allocation, suspension, copy, and live-heap quantities add, and the
target does not weaken the parent's contract. A rewrite that omits the child's
quantities from the parent's joined bound is rejected.

### 8.11 Rejected cleanup duplication

An `inline` pass inlines a callee that runs cleanup on both its normal and its
failure path. The rewrite duplicates the cleanup call on the merged path. The
validator checks O-FEAT-10 and O-INL-9: cleanup must run exactly once on every
path. The rewrite is rejected, and the original call is retained.

### 8.12 Rejected GC barrier removal

A pass removes a `gc_barrier` because the barrier result is unused. The
validator checks O-FEAT-7: a store of a GC reference into a GC origin precedes
the barrier in the same block with no intervening safepoint, and the barrier
contract requires the barrier. The rewrite is rejected.

### 8.13 Rejected continuation duplication

A pass specializes a handler clause and duplicates a `resume` on two paths.
The validator checks O-FEAT-5: the continuation is one-shot and must be
consumed exactly once on every path. The rewrite is rejected. A specialization
that consumes the continuation exactly once on each path and preserves the
handler row is accepted.

### 8.14 Data race and uncaught outcomes

A rewrite removes a channel transfer that supplied a happens-before edge
between two writes. The validator checks O-FEAT-3: the target introduces a
data race that the source did not admit. The rewrite is rejected. A rewrite
that preserves the transfer and the uncaught failure or exception outcome is
accepted; the target's observation must match the source's
`UncaughtFailure(tag, value)`, `UncaughtException(tag, value)`, or
`InvalidExecution(data_race)` as the case requires.

### 8.15 Feature test folding

A pass folds `feature_test @f` to a constant. The validator checks O-FEAT-8:
the target descriptor fixes the feature for the whole program and the folded
constant equals the target-fixed value. If the target admits multiple feature
variants, the test and its guarded call remain; a fold that assumes the host
feature is rejected.
