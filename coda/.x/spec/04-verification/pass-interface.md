# Pass interface

Status: normative Wire v1 pass-contract and cost-model contract. This file
is part of `04-verification`. The authoritative list of passes, error codes,
limits, target descriptors, effects, and the pass-pipeline rules is
[MASTER-LEDGER.md](../MASTER-LEDGER.md). The simulation relation, proof
records, and validation obligations are in
[translation-validation.md](translation-validation.md). Where this file and
MASTER-LEDGER.md differ, MASTER-LEDGER.md is authoritative and this file is
corrected.

A pass is a deterministic, validation-gated transformation of a verified
module. Every pass has a contract. The contract names the input IR version
and target descriptor, the preconditions and postconditions as verifier
predicates, the preserved observable properties, the cost-model inputs, the
deterministic budget, the proof record for every rewrite, the independent
validation obligation, and the failure policy. A pass must not rely on
optimizer assertions or on passing samples as a proof. A rejected optional
rewrite retains the last checked body. A required failed validation blocks
publication.

## 1. Closed pass set and pipeline order

The v1 pass set is closed. The pipeline order is fixed:

1. `verify`
2. `fold-constants`
3. `simplify-arithmetic`
4. `dce`
5. `load-elimination`
6. `block-fusion`
7. `inline`
8. `reachability`
9. `instruction-selection`
10. `register-allocation`
11. `layout-optimization`

A pass not in this list is not a v1 pass. A pipeline is a subsequence of this
order that preserves the relative order; `verify` is always first. A pass may
be invoked more than once only if the pipeline profile declares it and the
pass's determinism and idempotence obligations are met. A pipeline profile is
part of the cache key and of the artifact's dependency observations.

The v1 feature types and instructions of ADR-064 are handled by these eleven
passes; the closed pass set does not grow. A pass that encounters a feature it
cannot handle rejects the rewrite or the module rather than lowering it to a
different semantics. The preconditions and postconditions of each pass cover
the v1 features that the pass may touch, as fixed in section 3.

The `verify` pass is a check, not a rewrite. It runs the v1 verifier on the
input module. If the module is rejected, the pipeline stops with the V-code
diagnostic and no pass after `verify` runs. If the module is accepted, the
`verify` pass records the accepted module identity and continues. The
`verify` pass never changes the module.

The transform passes are:

- `fold-constants`: evaluates a pure, total instruction whose operands are
  constants and replaces the instruction with a `const` of the result type.
- `simplify-arithmetic`: applies algebraic identities that are valid in the
  declared width and preserve traps.
- `dce`: removes instructions whose results are unused and whose removal is
  effect-free, trap-free, and divergence-free. It does not remove a cleanup
  call, a cancellation checkpoint, a GC barrier, a GC safepoint, a handler
  scope removal, a region join, or an exception landing pad.
- `load-elimination`: replaces a redundant load with a previously computed
  value or a narrower load when the origin, range, state, and observability
  conditions are met. It does not cross a GC barrier, a GC safepoint, a
  volatile or MMIO access, a channel operation, a handler performance, an
  exception throw, or a dynamic resolution.
- `block-fusion`: merges a block into its unique predecessor when the edge
  binding can be preserved without changing parallel moves.
- `inline`: replaces a direct call with the callee body specialized to the
  call site. It preserves handler scopes, continuations, unwind pads, thread
  entry, feature guards, and cleanup exactly once.
- `reachability`: removes blocks and functions that are not reachable from
  the entry, an export, an address-taken function, a function reference, a
  table entry, an external registration, or a function referenced by a
  global initializer. The roots also include a thread entry function, a
  handler implementation, an unwind pad, a feature variant, a dynamic export,
  an exception landing pad, and a future or task body.
- `instruction-selection`: replaces IR instructions with target instruction
  sequences that simulate the same transitions. It handles the v1 SIMD, wide
  integer, `f128`, `fin`, view, collection, handler, continuation, thread,
  channel, GC, exception, dynamic, and feature-dispatch instructions, and it
  rejects a target operation the descriptor does not support.
- `register-allocation`: maps each live SSA value to a register or an
  initialized spill at every boundary, producing an allocation witness. It
  preserves linear handles, state tokens, certificates, GC references, and
  exception handles under the rules of section 4.
- `layout-optimization`: chooses block order and data placement within the
  target's constraints.

## 2. PassContract schema

A `PassContract` is a record with the following fields. Every field is
required unless marked optional. The values are canonical and deterministic;
the record itself is stored as an artifact section (kind 3 evidence or kind 4
IR metadata), not in the executable.

| Field | Type | Meaning |
| --- | --- | --- |
| `contract_version` | integer | Version of this schema; `1` for the current schema. |
| `pass_id` | name | One of the closed pass identifiers in section 1. |
| `pass_version` | integer | Implementation revision of the pass. |
| `pipeline_position` | integer | Position in the closed pipeline order, 1 through 11. |
| `input_ir_version` | version | Wire version and minor version the pass reads; `1.0` for v1. |
| `output_ir_version` | version | Wire version and minor version the pass writes. |
| `target_descriptor` | descriptor | The target descriptor identity; includes triple, endian, pointer width, features, address spaces, calling conventions, stack alignment, max alignment, object format, relocation model, code model, freestanding flag, and Wasm profile. |
| `memory_profile` | name | The module memory profile identity. |
| `feature_set` | set of names | The module feature set; a pass may require a feature and must reject an unknown required feature. |
| `preconditions` | list of predicates | Verifier predicates that must hold on the input. |
| `postconditions` | list of predicates | Verifier predicates that must hold on the output. |
| `preserved_properties` | list of names | Observable properties the pass must preserve; section 4. |
| `cost_model` | record | The cost quantities and their formulas; section 5. |
| `budget` | record | The deterministic limits; section 6. |
| `proof_rules` | list of rule identifiers | The rewrite rules the pass may use; each rule has a version and a side-condition schema. |
| `simulation_relation` | identifier | The relation the validator checks; section 3 of [translation-validation.md](translation-validation.md). |
| `validation_obligations` | list of obligations | The independent checks the validator performs; section 4 of [translation-validation.md](translation-validation.md). |
| `failure_policy` | `optional` or `required` | The pipeline profile's policy for a rejected rewrite or a failed validation. |
| `determinism` | record | The iteration order, tie-break, and equality rule; section 7. |
| `artifact_inputs` | list of kinds | LYRA section kinds the pass reads. |
| `artifact_outputs` | list of kinds | LYRA section kinds the pass writes. |
| `cache_key_fields` | list of names | The fields that identify a cached result; section 8. |
| `report_fields` | list of names | The fields the pass reports on acceptance, rejection, or budget exhaustion. |
| `feature_contract` | record | The v1 feature contract: effect rows and allowances, thread model, handler stack contract, region partition, GC root and barrier contract, exception tables, unwinding ABI, dynamic loader assumptions, feature dispatch, and target capabilities. The record is canonical and is preserved by the pass. |
| `evidence_location` | name | Where the proof records live; always outside the emitted program. |

The `preconditions` and `postconditions` are verifier predicates over the
module, the function, the CFG, the instruction, or the cost record. The
predicate language is the one the verifier already decides: `Verified(M)`,
`SsaWellFormed(f)`, `CfgWellFormed(f)`, `Linear(M, f)`, `EffectsCovered(f)`,
`EntryAbi(M, f)`, `Reachable(f, b)`, `Dominates(f, d, u)`, `NoStateEffects(i)`,
`NoControlEffects(i)`, `Total(i)`, `NoTrap(i)`, `OriginLive(p)`,
`Disjoint(p, q)`, `ValueType(v, T)`, `ResourceContract(f) <= B`, and
`Cost(M) <= B`. The v1 feature predicates are `EffectRowCovers(f)`,
`AllowanceSatisfied(f)`, `HandleLinear(M, f)`, `ThreadSafe(f)`,
`HandlerValid(f)`, `ContinuationOneShot(f)`, `RegionPartition(f)`,
`GcBarrierComplete(f)`, `GcRootsCovered(f)`, `ExceptionTable(f)`,
`UnwindAbi(f)`, `DynamicLoaderContract(f)`, `FeatureDispatch(f)`,
`SimdLanesValid(f)`, `WideIntegerValid(f)`, `F128Valid(f)`, `FinRangeValid(f)`,
and `ViewWriteability(f)`. A predicate that the verifier cannot decide is not
a valid precondition or postcondition; the pass must instead encode the check
as a validation obligation.

A postcondition set must imply `Verified(M')` for the output module. A pass
rechecks the structure of its output after every rewrite. If the postcondition
set does not imply `Verified(M')`, the contract is malformed and the pipeline
rejects the pass before running it.

### 2.1 Contract example

The following is a `fold-constants` contract for a target with a 64-bit
pointer width and a `single_thread` memory profile. The fields are shown in a
readable form; the normative encoding is the canonical section codec.

```
contract_version        1
pass_id                 fold-constants
pass_version            1
pipeline_position       2
input_ir_version        1.0
output_ir_version       1.0
target_descriptor       x86_64-unknown-linux-gnu, little, ptr64, static, small
memory_profile          single_thread
feature_set             coda.v1.core
preconditions           Verified(M)
                        SsaWellFormed(f)
                        CfgWellFormed(f)
                        ValueType(v, T) for every constant operand
postconditions          Verified(M')
                        Every replaced instruction is total and has no state effect
                        ValueType(result, T) and result is the exact operator value
preserved_properties    returns, traps, calls, external trace, observable memory,
                        divergence, entry ABI, resource contracts, debug spans
cost_model              code_bytes, work_units, estimated_cycles
budget                  max_folded_nodes 4096, max_iterations 8
proof_rules             fold.const.int.v1, fold.const.float.v1, fold.const.null.v1
simulation_relation     R-value-equivalence-v1
validation_obligations  recompute the operator in the declared width;
                        compare the trap behavior; check the result type
failure_policy          optional
determinism             block order, then instruction order; first matching rule
artifact_inputs         4
artifact_outputs        4, 3
cache_key_fields        wire major/minor, complete target descriptor digest, memory profile,
                        module feature set, query kind/schema, compiler semantics,
                        logical origin/package nominal identity/version, module declaration
                        identity, function identity/signature, body identity, resolved call
                        indices, pass id/version, options (including LTO profile and
                        full-LTO flag), ordered input observations, layout identity,
                        proof/evidence identity, source edition, container/section codec
                        versions for kinds 1 through 14, internal ABI version and record
                        digest, ABI extension flags and CABX records, summary identity with
                        summary-read/body-import distinction, SCC identity, retention class
report_fields           status, folded_count, rejected_count, budget_used
evidence_location       artifact section kind 3
```

## 3. Preconditions and postconditions by pass

The following table gives the pass-specific preconditions and postconditions.
The common preconditions `Verified(M)`, `SsaWellFormed(f)`, and
`CfgWellFormed(f)` apply to every pass and are not repeated.

| Pass | Preconditions | Postconditions |
| --- | --- | --- |
| `verify` | The input is a complete v1 module. | The module is accepted with its identity recorded, or the pipeline stops with the V-code. |
| `fold-constants` | Every operand of the candidate is a `const`; the instruction is total and has no state or control effect; the operator is defined for the declared width. | The replacement is a `const` of the result type with the exact operator value; the trap behavior is unchanged; the instruction's uses are preserved. |
| `simplify-arithmetic` | The candidate matches an identity whose both sides are total for all inputs; the identity holds in the declared width; the instruction has no state or control effect. | The replacement has the same value for every input; any trap of the original is preserved or proven unreachable; the evaluation order of remaining operands is preserved. |
| `dce` | The candidate instruction has no state effect, no control effect, cannot trap, cannot diverge, and its results are unused. The candidate is not a cleanup call, a cancellation checkpoint, a GC barrier, a GC safepoint, a handler scope removal, a region join, an exception landing pad, or a thread or future synchronization operation. | The instruction is removed; no remaining use refers to its results; the CFG is unchanged; all preserved properties hold. |
| `load-elimination` | The candidate load is non-atomic, non-volatile, non-MMIO; a dominating definition or load provides the same value; the origin, range, and decoding match; no intervening write, free, state split, state merge, atomic, GC barrier, GC safepoint, channel operation, handler performance, exception throw, dynamic resolution, or external call invalidates the fact. | The load is replaced by the available value or a narrower load; the trap behavior is unchanged; the state token use is unchanged; the observable memory is unchanged; the GC root and barrier contract is unchanged. |
| `block-fusion` | The predecessor has a single successor and the successor has a single predecessor; the edge binding is expressible without a parallel move cycle; the successor is not the entry. | The two blocks are one block; block parameters are substituted by the edge arguments; the parallel-move semantics are preserved; dominance of all uses is preserved. |
| `inline` | The call target is a defined function with a compatible calling convention; the callee is not `never`-inline; the caller and callee are in the same module; the callee body is available; the caller's effect set covers the callee's effects; the callee has no handler scope, continuation, unwind pad, thread entry, or feature guard that cannot be specialized; a feature-gated callee is inlined only behind a guard. | The call is replaced by the callee body specialized to the arguments; the return continuation is preserved; the callee's traps, effects, and divergence are preserved; the callee's parameter and result order is preserved; the state argument and result positions are preserved; cleanup runs exactly once; the handler stack and unwind table are preserved. |
| `reachability` | The candidate block or function is not reachable from the entry, an export, an address-taken function, a function reference, a table entry, an external registration, a function referenced by a global initializer, a thread entry, a handler implementation, an unwind pad, a feature variant, a dynamic export, an exception landing pad, or a future or task body. | The candidate is removed; no remaining edge targets it; every remaining block has its parameters and edges intact; exports are unchanged; the thread entry, handler, unwind, feature, dynamic, and exception tables are consistent. |
| `instruction-selection` | The target descriptor declares the operation; the instruction has a selected pattern; the target's trap and ordering rules are known; a v1 feature instruction has a target pattern or an explicit rejection. | The selected sequence simulates the source transition or a finite sequence with a decreasing stutter measure; traps, effects, and ordering are preserved; unsupported target semantics are rejected; SIMD lane order, strict float order, wide arithmetic, `f128`, `fin` range checks, and mutable-view writeability are preserved. |
| `register-allocation` | The function is verified; the liveness facts are computed; the target register set and stack alignment are declared; the linear-handle and GC-reference locations are known. | A witness maps each live SSA value to a register or an initialized spill at every boundary; the witness covers every boundary; stack alignment and callee-save rules hold; the frame size is within the resource bound; linear handles, state tokens, certificates, and exception handles are not spilled as ordinary data; GC references are spilled only in a rooted slot. |
| `layout-optimization` | The function or module is verified; the target constraints are known; the candidate layout is feasible. | The chosen layout preserves control flow, ABI, alignment, externally visible layout, and debug spans; the cost record is recorded; the layout is deterministic. |

The common postcondition for every transform pass is that the output is
verified and that the preserved properties of section 4 hold. A pass that
cannot establish its postconditions must report a rejected rewrite and retain
the last checked body.

## 4. Preserved observable properties

Every transform pass preserves the following properties. The list is closed
for v1 and is part of every contract.

- **Entry ABI**: the exported function's signature, calling convention, and
  parameter and result order. A pass may not change an exported signature
  without a verified compatible wrapper.
- **Return values**: for every terminating run, the values returned by the
  entry and by every call that the pass does not remove. A pass may remove a
  call only when the call is effect-free and its results are unused.
- **Externally observable memory**: the initialized byte contents of every
  origin that is live at termination, up to a lifetime-preserving injection of
  origins. A pass may not change a byte that the program can observe, may not
  change padding in a way that is observable, and may not change the address
  of an externally visible symbol.
- **Traps**: if the source traps with a code on an execution, the target
  traps with the same code in the corresponding position of the observable
  event order; if the source does not trap, the target does not trap. A
  check may be removed only when the trap is proven unreachable.
- **Calls**: the callee identity, the call order, and the effects of every
  surviving call. A pass may not drop a call that has an effect or a trap.
- **Volatile and device events**: every volatile access, MMIO access, and
  fence event, with its order and its observed value. A pass may not merge,
  reorder, or remove a volatile or MMIO access.
- **External trace**: every `trace` event and every `external_call` event, in
  order. A pass may not add, remove, or reorder an external event.
- **Divergence**: a source execution that diverges has a corresponding target
  execution that diverges, and a source execution that terminates does not
  become divergent in the target unless the source had a divergence that the
  pass proves unreachable.
- **Origins**: the allocation origins and their lifetimes, matched up to a
  lifetime-preserving injection. A pass may not free an origin earlier, reuse
  an origin identity, or change an origin's permission set.
- **Resource contracts**: every declared `max_alloc_calls`, `max_alloc_bytes`,
  `max_stack_bytes`, `max_work`, `max_ops`, `max_live_heap`, and
  `max_suspensions` bound still holds in the target. A pass may strengthen a
  bound, never weaken a required one. A nonzero `max_suspensions` is legal in
  v1 and is bounded by the same rule.
- **Threads and scheduling**: thread creation and completion, join, await,
  race, and detach, the per-thread state token, channel transfers, TLS
  accesses, blocking events, and the happens-before edges. A pass may not
  change the thread model or introduce a race.
- **Async and cancellation**: suspend and resume, poll and wake, the
  cancellation commit order, and cleanup exactly once. Cleanup is not
  cancelled, and a cancellation is not an exception.
- **Handlers and continuations**: handler installation and removal, perform,
  resume and abort, one-shot continuation use, the handler stack, and the
  effect rows and allowances. A pass may not duplicate or drop a handler
  scope or a continuation.
- **Failure and exceptions**: fail and try, throw and try_exc, landing pads,
  cleanup, unwinding, the uncaught failure and uncaught exception outcomes,
  and the boundary between a trap and a failure or exception. A pass may not
  turn a failure or exception into a trap or a trap into a catchable event.
- **Regions and GC**: the state region partition and its create, split,
  merge, and join operations; the GC root set, write barriers, safepoints,
  and collection. A pass may not drop a root, barrier, or safepoint.
- **Dynamic and feature dispatch**: dynamic load, resolve, and unload;
  `feature_test` results and `requires` guards. A pass may fold a feature test
  only when the target descriptor fixes the feature for the whole program.
- **Numeric and collection features**: SIMD lane order and strict float
  order, wide-integer arithmetic, `f128`, `fin` range checks, collection
  layout and ownership, and mutable-view writeability.
- **Core debug**: a core debug record is preserved when the artifact carries
  it and does not change the executable semantics.
- **Debug spans**: the mapping from IR positions to source spans, as carried
  in artifact sections. A pass may update spans but may not drop a span that a
  debugger or a source map needs.

A pass that changes a property outside this list is outside its contract and
must be rejected by the validator.

## 5. Cost model

The cost model is a deterministic static model. It reports a quantity with a
status: `exact`, `proved_upper_bound`, `estimate`, `measurement`, or
`unknown`. A guarantee is never replaced with an estimate. A measurement
requires a workload, an artifact identity, and hardware; a measurement is not
a pass input and is not part of a pass's budget decision.

The quantities are:

- `code_bytes`: the bytes of emitted code attributable to a function or a
  module. At the IR stage it is a deterministic estimate from the target's
  instruction encoding table and the selected instruction count. After
  instruction selection and layout it is the actual emitted code size,
  including alignment padding and literal pools. A helper function's bytes
  are attributed once and recorded in the caller's summary as a reference.
- `data_bytes`: the bytes of static data, including initialized globals,
  constant pools, and read-only tables. It excludes heap allocations.
- `stack_bytes`: the maximum frame size, including local slots, spill slots,
  outgoing argument area, alignment padding, and callee-save slots. It is the
  high-water mark of a frame over the function's execution, not the sum of
  all local values.
- `heap_bytes`: the maximum live heap bytes over an execution, counted by
  attempted allocation and by successful reservation separately. It includes
  arena reservations even when the general heap is absent. It is the
  high-water mark, not the total allocated over the run. The resource
  contract's `max_alloc_bytes` is a cumulative requested-byte bound and is a
  different quantity.
- `work_units`: the deterministic static work estimate. Each instruction has
  a weight from the target's cost table; the weight is a nonnegative integer.
  The weight of a sequence is the sum of its instruction weights; the weight
  of a choice is the maximum over its alternatives; the weight of a call is
  the callee's published summary. The reference interpreter's fuel charge in
  [operational-semantics.md](operational-semantics.md) is a separate
  quantity and is not the cost model's `work_units`. The unit is the Coda
  work unit, not the Lyren `cost nat` operation count; an adapter converts a
  source cost bound with the target cost table and records the conversion.
- `estimated_cycles`: a target-dependent deterministic estimate from the
  target's latency and throughput table. It is an estimate, not a
  measurement. It is used only to break ties between candidates of equal
  `code_bytes` or equal `work_units` when the pipeline profile says so.
- `operations`: the effect operation count of a function. Each instruction
  with a state or control effect counts one operation, a call adds the
  callee's count, and a parallel composition sums. It is the quantity bounded
  by `max_ops`; exceeding the bound traps with T35.
- `suspensions`: the number of `suspend` executions of a function and the
  threads and tasks it joins or awaits. It is the quantity bounded by
  `max_suspensions`; exceeding the bound traps with T34. A pass preserves the
  bound and does not introduce a suspension the source did not have unless the
  target semantics are preserved and the bound still holds.
- `copy_bytes`: the bytes moved by `copy` and `fill` instructions, by
  parameter and return passing, and by spill and reload traffic. It is the
  sum of the footprints, counted once per move.

The aggregation rules are:

- A sequential composition adds `work_units`, `copy_bytes`, and call counts.
- A choice takes the componentwise maximum over feasible alternatives, except
  that a proved correlation between alternatives is preserved in the record.
- A call uses the callee's published summary. An unbounded dispatch or a
  missing foreign summary propagates `unknown`. Unknown is lack of evidence
  and cannot discharge a finite guarantee.
- A parallel composition (`par`, a thread, a task, or a concurrent state
  split) executes both sides. `work_units`, `operations`, `copy_bytes`,
  `suspensions`, allocation calls, allocation bytes, and live-heap high-water
  are summed. Latency is the maximum of the two sides. `stack_bytes` is per
  thread. A detached thread or task is not included in the parent's bounds;
  its own contract applies. A joined, awaited, or raced child is included in
  the parent's bounds. A `state_split` treats both result states as concurrent
  and sums the quantities; a `state_merge` does not reduce the sum. The
  effect amount `flow` (`cost n`, `seq l r`, `alt l r`, `par l r`) has bound
  `n`, `bound l + bound r`, `max (bound l) (bound r)`, and
  `bound l + bound r`, respectively.
- `stack_bytes` and `heap_bytes` are high-water marks. For a sequence, the
  live high-water composition is `H = max(Ha, Da + Hb)` where `Da` is the
  signed net change of the first part. A move does not release storage.
- `code_bytes` and `data_bytes` are additive over the module, with shared
  helpers counted once.
- The model uses exact natural arithmetic for analysis and never wraps a
  budget. An exhausted analysis is not success.

The cost record of a pass names the quantity, the unit, the status, the
value, the assumptions, the target, the optimization profile, and the
provenance. The record is stored in the artifact; it is not part of the
emitted program. A cost claim that a later pass invalidates is invalidated
with the body, target, feature, layout, or link change that caused it.

## 6. Optimization budgets

A budget is a deterministic bound on the work a pass may perform. The budget
is an input to the pass and to the cache key. A budget is expressed in exact
integers and is never derived from wall-clock time. The default budgets are:

| Pass | Budget fields and defaults |
| --- | --- |
| `verify` | No rewrite budget; the verifier's hard limits apply. |
| `fold-constants` | `max_folded_nodes 4096`, `max_iterations 8`. |
| `simplify-arithmetic` | `max_rewrites_per_function 8192`, `max_fixpoint_rounds 16`. |
| `dce` | `max_sweeps 8`, `max_removed_nodes 65536`. |
| `load-elimination` | `max_candidates 8192`, `max_lookback_instructions 256`. |
| `block-fusion` | `max_fusions_per_function 4096`, `max_parallel_move_cycle_length 64`. |
| `inline` | `max_inline_sites_per_function 1024`, `max_growth_code_bytes 65536`, `max_depth 8`, `max_caller_instructions 1000000`. |
| `reachability` | `max_blocks_removed 65536`, `max_functions_removed 65536`. |
| `register-allocation` | `max_registers_per_class 256`, `max_spill_slots 65536`, `max_iterations 32`. |
| `instruction-selection` | `max_pattern_matches 1000000`, `max_expansion_ratio 8`. |
| `layout-optimization` | `max_candidate_layouts 1024`, `max_solver_steps 100000`. |

A pass stops when it reaches a budget. The stop is reported as
`budget_exhausted` with the budget field that was reached. A pass that stops
on a budget retains the last checked body and does not publish an unvalidated
partial result. For an `optional` pass, budget exhaustion is a rejected
rewrite and the input body is retained. For a `required` pass, budget
exhaustion blocks publication. A budget may be lowered by a pipeline profile
but may not be raised above the target's hard limit. A time limit may abort a
run; it must not silently select a different optimization.

## 7. Determinism

Every pass is a deterministic function of its inputs: the verified module,
the target descriptor, the memory profile, the feature set, the options, the
budgets, the pass order, and the checker revision. The following rules apply.

- Iteration order is declaration order for module symbols, block order for
  blocks, instruction order within a block, and the order of operands within
  an instruction. A pass must not iterate over a hash map in hash order.
- Candidate selection uses a stable identity: the position in the declaration
  order and the rule identifier. A tie between equal-cost candidates is
  broken by the stable identity, never by wall-clock time, worker order, or
  address values.
- Parallel workers must produce the same result as a sequential run. A pass
  that partitions work must merge results in the stable order.
- No wall clock, random number, host address, environment variable, locale,
  file-system order, or thread schedule is an input to a pass.
- The scheduler is not a pass input. A pass preserves the source behavior for
  every scheduler admitted by the source thread model; a rewrite that is
  correct only for one schedule is invalid.
- The effect rows and allowances, the thread model, the handler stack
  contract, the region partition, the GC root and barrier contract, the
  exception tables and unwinding ABI, the dynamic loader assumptions, and the
  feature-dispatch state are part of the pass input and are preserved.
- The same inputs produce byte-identical output and the same proof records on
  every run and on every host. A cache hit must produce byte-identical output
  to a cold build.
- The pass's report is deterministic: the same inputs produce the same status,
  counts, budget usage, and rule identifiers.

## 8. Failure policy

Every pass invocation has a failure policy, set by the pipeline profile.

- **`optional`**: a rewrite whose validation fails is rejected, the last
  checked body is retained, and the pass continues with the next candidate or
  stops. The module remains verified. The rejection is recorded with the rule
  identifier, the side condition that failed, and the checker revision.
- **`required`**: a rewrite whose validation fails, or a validation that
  cannot be completed, blocks publication. The pipeline stops and reports the
  pass, the rule, and the failed obligation. No artifact is published with a
  body that failed a required validation.
- A pass that produces no rewrite (all candidates rejected) is not a failure
  for an `optional` pass; it reports `unchanged` with the rejection counts.
- A pass whose postconditions cannot be established for the output is a
  required failure even when the pass is `optional`, because the output
  cannot be verified.
- A pass whose proof record is missing or whose validation record is not
  independently checked is a required failure for publication. Publication
  never relies on an optimizer assertion or on a passing sample.

The default pipeline profile marks `verify`, `instruction-selection`, and
`register-allocation` as required and all other passes as optional. A
profile may mark another pass as required, but it may not mark `verify` as
optional. A required pass that is skipped is a profile error, not a silent
success.

## 9. Artifact and cache integration

A pass reads and writes the LYRA 1.0 container sections. The Coda section
kinds are: 1 checked interface, 2 transparent definitions, 3 evidence, 4 IR,
5 code, 6 source map, 7 dependency observations, 8 GC metadata, 9 unwind
metadata, 10 debug metadata, 11 component metadata, 12 board metadata, 13
dynamic metadata, and 14 ABI extension records. A pass input may be IR
(kind 4), a checked interface (kind 1), evidence (kind 3), a source map
(kind 6), dependency observations (kind 7), or a required metadata record
(kinds 8 through 14). A pass output may be IR (kind 4), code (kind 5),
evidence (kind 3), a source map (kind 6), dependency observations (kind 7),
or a derived metadata record (kinds 8 through 14).

The proof records and validation records are evidence in kind 3. They are
never placed in the emitted program. Source maps are in kind 6, core debug
metadata is in kind 10, and neither is in the core wire format. The dependency
observations are in kind 7 and record the observed inputs and the query
identity. The IR is in kind 4. The code is in kind 5. The checked interface is
in kind 1.

The cache key of a pass result includes all twenty fields of
`sessions-and-caching.md` section 8: the wire version; the complete target
descriptor digest; the memory profile; the module feature set; the query kind
and schema; the compiler semantics; the logical origin, package nominal
identity and version, and module declaration identity; the function identity
and signature; the body identity; the resolved call indices; the option set;
the ordered input observations; the layout identity; the proof or evidence
identity; the source edition; the artifact container and section codec
versions for kinds 1 through 14; the internal ABI version, 42-byte ABI record digest, ABI extension
flags, and `CABX` extension records; the summary identity; the SCC or
declaration-group identity; and the retention class.

The function identity in field 8 records the row binders, effect rows with
built-in tokens, parameterized operation items, tail variables, allowances,
and token images, the `requires` feature set, the `unwind` pad identity, the
feature variant set and dispatch table entries, and the resource contract
fields `max_alloc_calls`, `max_alloc_bytes`, `max_stack_bytes`, `max_work`,
`max_suspensions`, `max_ops`, and `max_live_heap`. Field 7 records the
declaration table digests for effect, region, exception, thread-local,
dynamic import and export, dispatch, and debug declarations. Field 17
records the internal ABI version, the 42-byte ABI version record digest, the
16-bit ABI extension flags, every present `CABX` extension record, and the
binding record digests. The GC, unwind, dynamic, debug, component, board, and
feature-dispatch metadata identities therefore participate in the key. A
call target index is part of the key because dead-function removal can
renumber a call. A layout identity is part of the key for any pass that
consumes a layout. A proof-only change that leaves the checked domain and the
codec unchanged does not change the layout identity, but it rechecks the
evidence.

The key also includes the thread model, the handler stack contract, the
region partition, the GC root and barrier contract, the exception tables and
unwinding ABI, the dynamic loader assumptions, the feature-dispatch state,
and the target capability set. A pass that consumes one of these records
includes its digest in the key; a change to one of them invalidates the
affected results.

A cache hit is valid only if the cached result has a valid validation record
for the current checker revision and the current module identity. A cache hit
must produce byte-identical output to a cold build. A stale or untrusted
cache entry is revalidated; a cache entry without a validation record is not
used for publication. A negative lookup is part of the observation record and
participates in invalidation. A cache eviction uses the deterministic rule
of the artifact contract; active inputs, user outputs, lockfiles, and
bootstrap seeds are never evicted. A rejected edit preserves the published
module, the counters, the cache, and the model.

## 10. Examples

### 10.1 Accepted folding with a proof record

A function contains `%c = add %a, %b` where `%a = const i32 2` and
`%b = const i32 3`. The `fold-constants` pass computes the exact result `5`
in the declared width 32 and replaces the instruction with `const i32 5`.
The proof record names the input instruction, the output constant, the rule
`fold.const.int.v1`, the side condition that both operands are constants and
the instruction is total, the relation `R-value-equivalence-v1`, and the
checker revision. The validator recomputes the operator on both bodies and
confirms that every use of `%c` sees the same value and that no trap or effect
changed. The pass reports `accepted`, `folded_count 1`, and the budget used.

### 10.2 Rejected optional folding

A function contains `%c = sdiv %a, %b` with `%b = const i32 0`. The operator
is not total for the constant operand, and the rule's side condition that the
divisor is nonzero fails. The pass rejects the rewrite, retains the original
`sdiv`, and reports `rejected` with the failing side condition. Because the
pass is optional, the module remains verified and the pipeline continues. The
verifier still accepts the module: the division by zero is a run-time T1,
not a verifier error.

### 10.3 Rejected required instruction selection

A function uses an operation that the target descriptor does not support.
The `instruction-selection` pass cannot produce a target sequence that
simulates the transition, and the validator reports that the target semantics
are unsupported. Because `instruction-selection` is required in the default
profile, publication is blocked and the pipeline stops with the pass, the
rule, and the failed obligation. No code artifact is published.

### 10.4 Cache reuse after an unrelated edit

A one-function edit changes the body of a function that no caller observes.
The cache key of an unchanged function is the same because its body identity,
target, features, options, budget, and resolved call indices are unchanged.
The unchanged function's cached result is reused byte-identically. The edited
function is recompiled and revalidated. The pipeline's dependency
observations record the edited body and the unchanged query identity. A cold
build produces the same bytes as the warm build.

### 10.5 Accepted parallel composition

A function executes two child tasks and awaits both. The cost model sums the
two children's `work_units`, `operations`, `copy_bytes`, `suspensions`,
allocation calls, allocation bytes, and live-heap high-water, and takes the
maximum latency. The stack is per thread. The resource checker checks the
summed quantities against the parent's contract. A pass that removes one
child's work because its result is unused is rejected: the child's effects,
cleanup, or synchronization are observable.

### 10.6 Rejected cleanup removal

A `dce` candidate is a cleanup call with no used result. The pass proposes to
remove it because the result is unused. The validator checks that the call has
a state or control effect and that it is a cleanup path; the removal is
rejected. The cleanup remains, and the exactly-once obligation is preserved.
The same rule applies to a cancellation checkpoint, a GC barrier, a GC
safepoint, a handler scope removal, a region join, and an exception landing
pad.

### 10.7 Rejected GC barrier removal

A pass proposes to remove a `gc_barrier` because the barrier result is not
used. The validator checks that a store of a GC reference into a GC origin
precedes the barrier in the same block with no intervening safepoint; the
removal would leave the barrier contract incomplete. The rewrite is rejected
with the failing obligation. The root and barrier contract is preserved.

### 10.8 Accepted handler specialization

An `inline` pass specializes a handler implementation at a call site. The
validator checks that the handler scope is installed and removed exactly once,
that the continuation is consumed exactly once by `resume` or `abort`, and
that the handler stack and effect row are preserved. The rewrite is accepted
only when the handler row is explicit in the caller's ambient row. A
specialization that duplicates a continuation or drops a handler scope is
rejected.

### 10.9 Feature test folding

A pass folds `feature_test @f` to a constant only when the target descriptor
fixes the feature for the whole program. When the target admits multiple
feature variants, the test and its guarded call remain. The validator checks
that the folded constant equals the target-fixed value and that the guarded
call is not removed when the feature is not fixed. A fold that assumes the
host feature is rejected.
