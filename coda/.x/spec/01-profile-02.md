# Proposal scope and terminology · 2

[← 01-profile](01-profile.md) · [Contents](README.md) · [01-profile-03 →](01-profile-03.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 2 of 3

## 5. Glossary

Each entry gives a short definition and three links: an intuition, a formal
rule or definition, and a worked example. Where a source file has no
heading named "Intuition", "Formal", or "Examples", the link names the
section that plays that role. The definitions in the master ledger and in
the linked chapter are authoritative; the sentence here is a guide.

- **Coda** — A standalone, source-language-independent typed SSA intermediate
  representation with an explicit CFG, explicit memory state, explicit traps,
  and explicit target metadata; Wire v1 is its current specification and
  Wire v0 its frozen predecessor. Intuition:
  [design philosophy section 1.1](00-design.md#11-what-coda-is).
  Formal: [master ledger section 1](36-registry.md#1-scope-and-versioning).
  Examples:
  [design philosophy section 6.1](00-design-02.md#61-core-terms).
- **Wire v0** — The frozen JSON encoding with one block per function, `i32`
  values, earlier-operand references, a single result, and P1 through P9
  diagnostics. Intuition:
  [design philosophy section 1.3](00-design.md#13-wire-v0-wire-v1-and-current-status).
  Formal: [Wire v0 section 1](28-wire-v0.md#1-module-schema).
  Examples:
  [Wire v0 section 7](28-wire-v0.md#7-scalar-execution-semantics).
- **Wire v1** — Typed SSA with a CFG, block parameters, memory state tokens,
  traps, and target metadata. The text form is a notation, and tools exchange
  the JSON of upstream Wire v1 (ADR-069). Intuition:
  [design philosophy section 1.3](00-design.md#13-wire-v0-wire-v1-and-current-status).
  Formal:
  [wire format section 4](17-wire.md#4-module-text-grammar).
  Examples:
  [wire format section 21](17-wire-04.md#21-worked-example).
- **Plectra** — The legacy name of Coda. The rename direction in repository
  history is `plectra/` to `coda/` (commit `1ca47c67`); the specification
  uses Coda while some open issue titles still use Plectra. Intuition:
  [design philosophy section 6.3](00-design-02.md#63-resolved-distinctions).
  Formal:
  [ADR-002](35-decisions.md#adr-002-the-current-name-is-coda-plectra-is-the-legacy-name).
  Examples:
  [Lyren integration section 7](26-lyren-04.md#7-naming-coda-and-plectra).
- **Module** — A closed compilation unit named `@name` in the text form (a
  string validated as an identifier in the binary form); the module name is
  an identifier, not a module symbol, and is part of the module identity. A
  module contains exactly one target descriptor, exactly one memory profile,
  and declarations of types, syncs, globals, imports, functions, exports,
  effects, regions, exceptions, thread-locals, dynamic imports and exports,
  dispatches, and debug records. Intuition:
  [CFG section 1.1](04-values.md#11-intuition). Formal:
  [modules and symbols section 2](02-modules.md#2-module-structure).
  Examples:
  [modules and symbols section 12.1](02-modules-03.md#121-a-complete-module).
- **Function** — A named typed body with ordered parameters and results, a
  calling convention, an effect row over the closed 20-token set, optional
  inline, `requires`, `unwind`, and resource attributes, and one or more
  basic blocks. A function has no linkage or
  visibility field: every function is module-internal unless it is exported,
  an exported function is external with default visibility, every import is
  external, and only globals carry linkage and visibility. If the function
  has state effects, its first parameter is `state` and its last result is
  `state`. Intuition:
  [CFG section 1.1](04-values.md#11-intuition). Formal:
  [modules and symbols section 9](02-modules-02.md#9-functions).
  Examples:
  [CFG section 1.3](04-values.md#13-examples).
- **Basic block** — A labeled sequence of non-terminator instructions with
  zero or more typed block parameters and exactly one terminator. Intuition:
  [CFG section 2.1](04-values.md#21-intuition). Formal:
  [CFG section 2.2](04-values.md#22-formal-rules). Examples:
  [CFG section 2.3](04-values.md#23-examples).
- **Block parameter** — A typed parameter of a block supplied positionally
  by every incoming edge; it replaces phi nodes, and all edge operands are
  evaluated simultaneously before any successor parameter is assigned.
  Intuition:
  [CFG section 2.1](04-values.md#21-intuition). Formal:
  [CFG section 2.2](04-values.md#22-formal-rules). Examples:
  [CFG section 2.3](04-values.md#23-examples). Comparison with
  phi nodes:
  [CFG section 6](04-values-02.md#6-block-parameters-compared-with-phi-nodes).
- **Terminator** — The single instruction that ends a block and transfers
  control or terminates execution: `br`, `jmp`, `switch`, `return`, `trap`,
  `unreachable`, `diverge`, `tailcall`, `tailcall_indirect`, `fail`, `throw`,
  or `resume_unwind`. Intuition:
  [CFG section 7.1](04-values-03.md#71-intuition). Formal:
  [control instructions section 4](07-control-02.md#4-terminators).
  Examples:
  [CFG section 7.3](04-values-03.md#73-examples).
- **SSA** — Static single assignment: each local value is defined once,
  local value names are unique within a function across all blocks, and
  every use is dominated by its definition or bound by a block parameter.
  Intuition:
  [CFG section 3.1](04-values.md#31-intuition). Formal:
  [CFG section 3.2](04-values.md#32-formal-rules). Examples:
  [CFG section 3.3](04-values.md#33-examples).
- **Dominance** — A definition dominates a use when every path from the
  entry block to the use passes through the definition; a use must be
  dominated by its definition. Intuition:
  [CFG section 4.1](04-values-02.md#41-intuition). Formal:
  [CFG section 4.2](04-values-02.md#42-formal-rules). Examples:
  [CFG section 4.3](04-values-02.md#43-examples).
- **Linear type** — A type whose values must be used exactly once on every
  execution path that continues; the linear types are `state`, `cert`,
  `region<@r>`, `future<R, T>`, `task<R, T>`, `thread<R, T>`, `cont<A, B>`,
  `handler<H>`, and `handler_scope`.
  Intuition:
  [type system section 4.1](03-types-02.md#41-intuition). Formal:
  [type system section 4.2](03-types-02.md#42-formal-rules).
  Examples:
  [type system section 4.3](03-types-02.md#43-examples). Linearity
  judgment:
  [state tokens section 4](11-state.md#4-linearity-judgment).
- **State token** — A linear value of type `state` that orders memory and
  effect steps: each stateful instruction consumes one state and produces
  one, and branch edges transfer it exclusively. A function with one or more
  state effects has exactly one `state` parameter, first, and exactly one
  `state` result, last; a function with no state effect has neither.
  A control-flow join intersects the authority grant sets of the incoming
  paths, while `state_merge` unions the grants of a matching split or sync;
  neither operation can mint authority.
  Intuition:
  [state tokens section 2](11-state.md#2-intuition).
  Formal:
  [state tokens section 3.1](11-state.md#31-state-token).
  Examples:
  [state tokens section 10](11-state-03.md#10-examples).
- **Cert** — A linear value of type `cert` produced by `cert_disjoint` and
  consumed by `state_split`; it witnesses a disjointness claim that the
  verifier checks. The result of `cert_disjoint` must be consumed by a
  `state_split` in the same block, with no state-consuming or state-producing
  instruction between them; a certificate passed through a block parameter or
  edge is V606. `state_split` has no runtime trap. Intuition:
  [type system section 4.1](03-types-02.md#41-intuition). Formal:
  [state tokens section 3.2](11-state.md#32-certificate-token).
  Examples:
  [state tokens section 10](11-state-03.md#10-examples).
- **Effect** — A declared observable capability drawn from the closed set of
  16 state effects (`read`, `write`, `alloc`, `free`, `external`, `sync`,
  `atomic`, `volatile`, `mmio`, `trace`, `blocking`, `async`, `gc`, `region`,
  `dynamic`, `handler`) and 4 control effects (`trap`, `diverge`, `fail`,
  `throw`); a function's effect row must cover the effects of every
  instruction and call in its body. An instruction whose Traps column is
  non-empty, including the `trap` and `unreachable` terminators, contributes
  `trap`, and a call contributes the callee's control effects and effect row.
  With `coda.v1.effect_rows`, the effect position is a general row of tokens,
  parameterized operation items, declared operation items, and an optional
  tail variable with an allowance. The closed Coda effect row is an
  over-approximation of runtime operations and does not replace source
  effect-row checking.
  Intuition:
  [design philosophy section 3.3](00-design.md#33-explicit-memory-state-token-and-effect).
  Formal:
  [effects and concurrency section 2](12-effects.md#2-effect-tokens).
  Examples:
  [effects and concurrency section 12.1](12-effects-03.md#121-effect-declaration-and-coverage).
- **Feature** — A member of the closed 30-flag v1 module feature set from
  `coda.v1.core` through `coda.v1.exceptions`. A feature is required when the
  module uses a construct belonging to it; a reader must understand every
  declared feature. Target features are a separate per-architecture set in
  the target descriptor. Formal:
  [master ledger section 15](36-registry-04.md#15-versioning-and-feature-flags).
  Examples:
  [wire format section 17.2](17-wire-04.md#172-module-feature-set).
- **Effect row** — A finite set of built-in tokens, parameterized operation
  items (`fail<T>`, `throw<T>`, `state<@r>`), declared operation items
  (`@op<T...>`), and an optional tail variable, with an optional closed
  allowance on each variable. Rows combine by union; function types are
  covariant in the row; a handler subtracts explicit items only. The feature
  is `coda.v1.effect_rows`. Formal:
  [effects and concurrency section 14](12-effects-03.md#14-general-effect-rows-and-effect-polymorphism).
  Examples:
  [type system section 6.4](03-types-02.md#64-effect-rows-and-polymorphism).
- **State-pure** — A function whose effect set contains no state effect; it
  may contain `trap`, `diverge`, `fail`, or `throw` control effects and has
  no state parameter or result. Intuition:
  [design philosophy section 6.3](00-design-02.md#63-resolved-distinctions).
  Formal:
  [state tokens section 8](11-state-02.md#8-state-pure-functions).
  Examples:
  [effects and concurrency section 12.2](12-effects-03.md#122-state-pure-total-and-pure).

- **Total** — A function whose effect set contains none of `trap`, `diverge`,
  `fail`, and `throw`; it may still have state effects. T19
  (`stack_overflow`) and T20 (`fuel_exhausted`) are run-contract traps
  outside the function effect set. Intuition:
  [design philosophy section 6.3](00-design-02.md#63-resolved-distinctions).
  Formal:
  [master ledger section 4](36-registry.md#4-function-effects-and-purestate-puretotal-terminology).
  Examples:
  [effects and concurrency section 12.2](12-effects-03.md#122-state-pure-total-and-pure).
- **Pure** — A function whose effect set is empty; it has no state effects
  and no `trap`, `diverge`, `fail`, or `throw` effect. A run contract can still stop its
  execution with T19 (`stack_overflow`) or T20 (`fuel_exhausted`), which are
  run-contract traps outside the function effect set. Intuition:
  [design philosophy section 6.3](00-design-02.md#63-resolved-distinctions).
  Formal:
  [master ledger section 4](36-registry.md#4-function-effects-and-purestate-puretotal-terminology).
  Examples:
  [effects and concurrency section 12.2](12-effects-03.md#122-state-pure-total-and-pure).
- **Trap code** — A code in the closed T0 through T38 runtime trap namespace;
  a trap is a terminal observable failure that occurs before any mutation
  caused by the trapping instruction. T19 (`stack_overflow`) and T20
  (`fuel_exhausted`) are run-contract traps and are not function effect
  tokens. Intuition:
  [design philosophy section 6.3](00-design-02.md#63-resolved-distinctions).
  Formal:
  [master ledger section 7](36-registry-02.md#7-trap-codes). Examples:
  [control instructions section 5](07-control-02.md#5-trap-code-table).
- **Verifier error code** — A code in the Wire v1 V-code namespace (V100
  through V819); Wire v0 keeps P1 through P9, and a verifier rejection is
  reported before execution and has no trace. Intuition:
  [static verifier section 1](14-verifier.md#1-what-the-verifier-establishes).
  Formal:
  [master ledger section 10](36-registry-03.md#10-verifier-error-codes).
  Examples:
  [static verifier section 16](14-verifier-03.md#16-worked-rejection-examples).
- **Allocation origin** — The identity of one allocation, mapping, global,
  function, or constant object; allocation creates a fresh origin even when
  the numeric address is reused. Intuition:
  [memory model section 2](09-memory.md#2-intuition).
  Formal:
  [memory model section 3.2](09-memory.md#32-origins-and-generations).
  Examples:
  [memory model section 6.1](09-memory-03.md#61-correct-allocation-store-load-and-free).
- **Generation** — A monotonically increasing value assigned at origin
  creation; the pair `(origin, generation)` identifies one lifetime, and a
  pointer is valid only while its recorded generation matches. Intuition:
  [memory model section 2](09-memory.md#2-intuition).
  Formal:
  [memory model section 3.2](09-memory.md#32-origins-and-generations).
  Examples:
  [memory model section 6.7](09-memory-03.md#67-incorrect-stale-pointer-after-address-reuse).
- **Provenance** — The origin, generation, offset, extent, and authority
  associated with a pointer; it is verifier and interpreter state, not a
  field of `ptr<AS>`. Intuition:
  [memory model section 2](09-memory.md#2-intuition).
  Formal:
  [memory model section 3.6](09-memory.md#36-provenance).
  Examples:
  [memory model section 6.10](09-memory-03.md#610-pointer-round-trip).
- **Authority grant** — A triple `(origin, [lo, hi), atom)` that permits one
  authority atom over a byte range of a live origin. `heap`, `arena`, `stack`,
  mutable `global`, and `thread_local` origins start with `read`, `write`,
  `atomic`, and `volatile`; constant data starts with `read`; function code
  starts with `execute`; external and device mappings follow their contracts.
  A certificate split partitions the non-read grants by the certified ranges,
  a matching merge unions them, and a control-flow join intersects them.
  Intuition:
  [memory model section 2](09-memory.md#2-intuition).
  Formal:
  [memory model section 3.5](09-memory.md#35-permissions-and-authority).
  Examples:
  [memory model section 6.8](09-memory-03.md#68-incorrect-alignment-and-permission).
- **Permission** — An authority atom (`read`, `write`, `atomic`, `volatile`,
  `mmio`, `execute`) carried by a grant and inherited by pointers; no v1
  instruction widens authority. Intuition:
  [memory model section 2](09-memory.md#2-intuition).
  Formal:
  [memory model section 3.5](09-memory.md#35-permissions-and-authority).
  Examples:
  [memory model section 6.8](09-memory-03.md#68-incorrect-alignment-and-permission).
- **Liveness** — An origin's status (`live`, `freed`, `returned`,
  `unmapped`, `reset`); a pointer is live only when its origin is live and
  its generation matches. Intuition:
  [memory model section 2](09-memory.md#2-intuition).
  Formal:
  [memory model section 3.3](09-memory.md#33-liveness).
  Examples:
  [memory model section 6.6](09-memory-03.md#66-incorrect-double-free-and-invalid-free).
- **Initialized range** — The set of initialized byte offsets recorded for
  an origin; reading an uninitialized value byte traps with T7, and
  initialization facts are path-sensitive. Intuition:
  [memory model section 2](09-memory.md#2-intuition).
  Formal:
  [memory model section 3.4](09-memory.md#34-initialized-byte-ranges).
  Examples:
  [memory model section 6.3](09-memory-03.md#63-incorrect-uninitialized-load).
- **Memory profile** — The module's single declared visibility and
  allowed-memory contract: `single_thread`, `release_acquire`,
  `sequentially_consistent`, or `device`, with `allow_atomics`,
  `allow_mmio`, `allow_volatile`, and `thread_scope`. Intuition:
  [design philosophy section 3.3](00-design.md#33-explicit-memory-state-token-and-effect).
  Formal:
  [effects and concurrency section 7](12-effects-02.md#7-memory-profiles).
  Examples:
  [effects and concurrency section 12.7](12-effects-03.md#127-atomics-under-a-single-thread-profile).
- **Sync declaration** — A module-level external synchronization assumption
  with a closed kind (`mutex`, `rwlock`, `semaphore`, `atomic`, `external`),
  an ordering from the memory ordering set (`relaxed`, `acquire`, `release`,
  `acq_rel`, `seq_cst`), and a scope (`thread`, `process`, `device`). The
  verifier checks its syntax, kind, ordering, and scope and records the
  assumption; it does not prove the protocol implementation. The reference
  interpreter traps with T15 only on a violation of the protocol it models;
  an unmodeled protocol run is `Inconclusive(unsupported_model)`. Intuition:
  [design philosophy section 3.3](00-design.md#33-explicit-memory-state-token-and-effect).
  Formal:
  [modules and symbols section 6](02-modules.md#6-sync-effect-region-exception-and-thread-local-declarations).
  Examples:
  [effects and concurrency section 12.10](12-effects-03.md#1210-sync-declaration-and-trust-boundary).
- **Target descriptor** — The module's single declared machine contract:
  triple, endianness, pointer width, features, address spaces, calling
  conventions, stack alignment, maximum alignment, object format, relocation
  model, code model, freestanding flag, dynamic linking, dynamic loader,
  symbol versioning, unwind model, GC model, debug model, feature dispatch,
  optional Wasm profile, and optional component and board blocks. The
  address-space set and calling-convention set must equal the selected
  target profile's sets, and `features` must contain the profile's required
  baseline feature. A missing baseline feature or a wrong `freestanding`
  flag is V712; V710 is a freestanding module-contract violation such as an
  import or ambient service. The canonical target identity sequence includes
  the internal ABI version 1 and every descriptor field; a component target
  adds the WIT world digest, the WIT world version, and the Canonical ABI
  revision as a component identity tuple, and a board target adds the board
  block. See [section 7.6](01-profile-03.md#76-target-profiles).
  Intuition:
  [target descriptor section 1](18-targets.md#1-position-of-the-descriptor).
  Formal:
  [target descriptor section 2](18-targets.md#2-descriptor-record-and-field-validation).
  Examples:
  [target descriptor section 11](18-targets-03.md#11-examples).
- **ABI** — The mapping from a Coda signature to physical registers, stack
  slots, and result locations; it changes representation, not values, effect
  order, or trap order. The internal `coda` ABI version is 1, and every
  emitted object or executable on every target carries the mandatory 42-byte
  `CABI` record with the target descriptor digest and 16-bit ABI extension
  flags; extension metadata travels in `CABX` records. Intuition:
  [ABI section 1](19-abi.md#1-boundary-model).
  Formal:
  [ABI section 2](19-abi.md#2-convention-set-and-resolution).
  Examples:
  [ABI section 19](19-abi-04.md#19-examples).
- **Calling convention** — One of `coda`, `c`, `sysv64`, `aapcs64`, `win64`,
  `aapcs32`, or `wasm`; the target descriptor must declare exactly the selected target
  profile's calling-convention set, and the convention is part of a function
  type's structural identity. Intuition:
  [ABI section 1](19-abi.md#1-boundary-model).
  Formal:
  [ABI section 2](19-abi.md#2-convention-set-and-resolution).
  Examples:
  [ABI section 19](19-abi-04.md#19-examples).
- **Internal ABI version** — The version of the physical `coda` calling
  convention; it is 1 in Wire v1 and is independent of the compiler revision,
  the wire version, the target descriptor version, and the library version.
  It is part of the target identity and is recorded in the 42-byte `CABI`
  record of every object and executable together with the target descriptor
  digest.
  Intuition:
  [ABI section 2.1](19-abi.md#21-internal-abi-version-and-abi-version-record).
  Formal:
  [ADR-057](35-decisions-08.md#adr-057-the-internal-coda-abi-version-is-1-and-every-artifact-carries-an-abi-version-record).
  Examples:
  [lowering pipeline section 15](20-lowering-04.md#15-worked-examples).
- **Writeability** — The binding-contract field that distinguishes a
  read-only borrowed view from a mutable borrowed view. The default is
  `read_only`; a slice or span is writeable only when the binding record sets
  `writeable=true`, and an owned span is writeable and requires a release
  function. The generated C header and layout assertion must agree with the
  record; a disagreement is V705. Intuition:
  [ABI section 8](19-abi-02.md#8-slices-spans-owned-spans-and-mutable-views).
  Formal:
  [ABI section 8.4](19-abi-02.md#84-binding-record-and-writeability).
  Examples:
  [integration section 3.11](26-lyren-03.md#311-lowering-contracts).
- **Cache key** — A canonical tagged length-delimited byte string that
  identifies a cached result; it includes at least the wire version, target
  descriptor digest or component identity tuple, memory profile, feature set,
  query kind and schema version, compiler semantics, logical origin with
  package nominal identity and version, module declaration identity, function
  identity and signature with effect rows, allowances, and the resource
  contract, body identity, resolved call indices, option set including the selected LTO
  profile and any explicit full-LTO request, ordered input observations,
  layout identity, proof or evidence identity, source edition, artifact
  container and section codec versions, internal ABI version and ABI version
  record digest, ABI extension flags and extension record digests, feature
  variant set and dispatch table, dynamic symbol and exception/GC metadata,
  debug options and debug section digests, component and board identity,
  binding record digests, summary identity with the summary-read and body-import
  distinction, SCC or declaration-group identity and group digest, and
  retention class. The full field list is in
  [sessions section 8](24-sessions.md#8-v1-cache-key).
  Intuition:
  [sessions section 1](24-sessions.md#1-session-model).
  Formal:
  [sessions section 8](24-sessions.md#8-v1-cache-key).
  Examples:
  [pass interface section 10.4](16-passes-02.md#104-cache-reuse-after-an-unrelated-edit).
- **Session** — A long-lived incremental compilation context that owns a
  published generation, content objects, counters, a rollback snapshot, and
  leases; a failed update preserves the published state. Intuition:
  [sessions section 1](24-sessions.md#1-session-model).
  Formal:
  [sessions section 7](24-sessions.md#7-v1-session-architecture).
  Examples:
  [sessions section 10](24-sessions-02.md#10-artifact-container-use).
- **Artifact container** — The LYRA 1.0 exchange container: a 48-byte
  header, 64-byte section entries, kinds 1 through 14, and SHA-256 digests;
  it is not an executable format and does not replace the Wire v1 reader.
  Intuition:
  [versioning section 1](25-versioning.md#1-version-axes).
  Formal:
  [versioning section 4](25-versioning.md#4-artifact-container-lyra-10).
  Examples:
  [sessions section 10](24-sessions-02.md#10-artifact-container-use).
- **Translation validation** — The independent recheck of a transform's
  semantic obligation; the validator recomputes the obligation from the
  input and output bodies and does not trust the optimizer's claim.
  Intuition:
  [translation validation section 1](15-validation.md#1-simulation-relation).
  Formal:
  [translation validation section 2](15-validation.md#2-proof-record-schema).
  Examples:
  [translation validation section 8](15-validation-02.md#8-examples).
- **Simulation relation** — A relation between source and target
  configurations, with a lifetime-preserving origin injection and a
  well-founded stutter measure, that preserves observations, traps,
  divergence, and resource bounds. Intuition:
  [translation validation section 1.1](15-validation.md#11-modules-configurations-and-observations).
  Formal:
  [translation validation section 1.3](15-validation.md#13-the-relation).
  Examples:
  [translation validation section 8.1](15-validation-02.md#81-positive-validated-folding).
- **Proof record** — The canonical evidence for one validated rewrite,
  naming input, output, rule, side conditions, relation, resource bound,
  assumptions, obligations, checker revision, coverage, provenance, and
  status; it is stored in an artifact section and never in the emitted
  program. Intuition:
  [translation validation section 1](15-validation.md#1-simulation-relation).
  Formal:
  [translation validation section 2](15-validation.md#2-proof-record-schema).
  Examples:
  [translation validation section 2.1](15-validation.md#21-example-record).
- **Cost model** — A deterministic static model that reports the quantities
  `code_bytes`, `data_bytes`, `stack_bytes`, `heap_bytes`, `work_units`,
  `estimated_cycles`, `suspensions`, and `copy_bytes` with a status of
  `exact`, `proved_upper_bound`, `estimate`, `measurement`, or `unknown`.
  Intuition:
  [design philosophy section 3.8](00-design.md#38-bounded-resources).
  Formal:
  [pass interface section 5](16-passes.md#5-cost-model).
  Examples:
  [pass interface section 10](16-passes-02.md#10-examples).
- **Optimization budget** — A deterministic bound on the work a pass may
  perform, expressed in exact integers and included in the cache key; budget
  exhaustion stops the pass and never selects a different optimization from
  wall-clock time. Intuition:
  [design philosophy section 3.8](00-design.md#38-bounded-resources).
  Formal:
  [pass interface section 6](16-passes.md#6-optimization-budgets).
  Examples:
  [pass interface section 10.2](16-passes-02.md#102-rejected-optional-folding).
- **Resource contract** — An optional function attribute with unsigned 64-bit
  fields `max_alloc_calls`, `max_alloc_bytes`, `max_stack_bytes`, `max_work`,
  `max_ops`, `max_live_heap`, and `max_suspensions`, checked after lowering
  and after register allocation.
  A malformed field is V627; a declared bound that cannot be met blocks
  publication. `max_alloc_bytes` is cumulative requested bytes, while the cost
  model's `heap_bytes` is a live high-water mark. Intuition:
  [design philosophy section 3.8](00-design.md#38-bounded-resources).
  Formal:
  [effects and concurrency section 8](12-effects-02.md#8-resource-contracts).
  Examples:
  [integration section 3.9](26-lyren-02.md#39-resource-contracts).
- **`max_suspensions`** — The resource-contract field for suspension points.
  ADR-064 makes suspension a v1 feature, so the field counts v1 suspension
  points. The earlier zero rule (ADR-060) is superseded. Intuition:
  [design philosophy section 3.8](00-design.md#38-bounded-resources).
  Formal:
  [effects and concurrency section 8](12-effects-02.md#8-resource-contracts).
  Examples:
  [ADR-064](35-decisions-09.md#adr-064-wire-v1-is-the-complete-lyren-015-target-no-required-feature-is-deferred-to-a-later-wire-version).
- **Feature coverage matrix** — The table in
  [integration section 3.10](26-lyren-02.md#310-lyren-015-feature-coverage-matrix)
  that records each Lyren 0.15 feature as a v1 feature, with its feature flag,
  implementation phase, lowering contract, and test. ADR-064 makes all of
  these v1 features; the earlier lowerable/unsupported/future split is
  superseded. Intuition:
  [integration section 3.10](26-lyren-02.md#310-lyren-015-feature-coverage-matrix).
  Formal:
  [ADR-064](35-decisions-09.md#adr-064-wire-v1-is-the-complete-lyren-015-target-no-required-feature-is-deferred-to-a-later-wire-version).
  Examples:
  [integration section 3.11](26-lyren-03.md#311-lowering-contracts).
- **LTO profile** — One of the build and link profiles `dev`, `release`,
  `size`, or `full`. LTO is a build and link layer, not a twelfth pass; the
  closed eleven-pass set is unchanged. Full LTO is an explicit request; a
  summary read is recorded separately from a body dependency. Intuition:
  [integration section 3.14](26-lyren-03.md#314-build-profiles-and-lto).
  Formal:
  [roadmap section 7.11](27-roadmap-03.md#711-build-profiles-and-lto).
  Examples:
  [sessions section 8.1](24-sessions.md#81-summary-lto-and-specialization-identity).
- **Adapter validation boundary** — The boundary between Coda translation
  validation and the Lyren-to-Coda adapter. Coda translation validation covers
  the Coda passes and target lowering; the adapter has separate obligations
  (differential comparison, independent IR build, proof or observation record,
  erasure check, layout and ABI check, and source-level negative corpus). The
  Coda verifier does not check source ownership, borrowing, source linearity,
  drop order, nominal type identity, or the source effect row. Intuition:
  [integration section 3.13](26-lyren-03.md#313-translation-validation-and-the-adapter-trust-boundary).
  Formal:
  [ADR-063](35-decisions-08.md#adr-063-coda-translation-validation-covers-coda-passes-the-adapter-has-separate-validation-obligations).
  Examples:
  [translation validation section 1](15-validation.md#1-simulation-relation).
- **ADR** — An Architecture Decision Record: a numbered record with context,
  decision, consequences, and rejected alternatives; ADR-001 through ADR-068
  are indexed in the master ledger and expanded in the ADR ledger.
  Intuition:
  [ADR ledger introduction](35-decisions.md#how-to-read-this-ledger).
  Formal:
  [ADR-001](35-decisions.md#adr-001-coda-is-standalone-and-source-language-independent).
  Examples:
  [design philosophy section 9](00-design-02.md#9-adr-alignment).

## 6. Normative language

The words MUST, MUST NOT, SHOULD, and MAY are used as follows. MUST and
MUST NOT state requirements whose violation makes a module invalid, a
transform unvalidated, or an artifact nonconforming. SHOULD states a
requirement that an implementation may deviate from only with a recorded,
reviewed reason; the deviation is not silently accepted. MAY states a
permitted implementation choice. The definitions are given in
[design philosophy section 7](00-design-02.md#7-normative-language).

A requirement on an implementation covers its readers, writers, verifier,
reference interpreter, passes, backends, session layer, and artifact layer.
A module that exceeds a hard limit is rejected with V815
(`resource_limit_exceeded`), except that an encoded or decoded module above
67,108,864 bytes is V117 (`input_too_large`), a string or constant data value
above 16,777,216 bytes is V816 (`string_or_constant_too_long`), an identifier
above 96 bytes is V201 (`name_too_long`) in both text and binary form, and an
instruction-specific limit is V817 (`instruction_limit_exceeded`). The
address-space count and target-feature count limits use V815. V819
(`module_limit_exceeded`) is reserved for a module-wide limit that has no
more specific V8xx code; v1 does not emit V819 for the limits in the
ledger's hard-limit table. A local resource limit lower than a normative
hard limit is permitted only if it rejects with a V8xx code and never
truncates or reinterprets input.
Diagnostic wording is not the semantic oracle. The semantic oracle is the
error codes, trap codes, accepted or rejected modules, emitted bytes, and
observable execution behavior.
