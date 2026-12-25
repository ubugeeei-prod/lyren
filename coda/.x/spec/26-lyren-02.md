# Lyren and B0 Integration · 2

[← 26-lyren](26-lyren.md) · [Contents](README.md) · [26-lyren-03 →](26-lyren-03.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 2 of 4

## 3. Lowering contract: checked runtime terms to Wire v1

### 3.1 Single adapter and order

There is one Lyren-to-Coda adapter. It is the only place where checked Lyren
terms become Wire v1. The adapter follows the order in
[`32-toolchain.md`](../../../lyren/.x/spec/32-toolchain.md):

1. Check names, types, evidence, usage, effects, and lifetime obligations
   before erasure.
2. Keep transparent computation available where conversion reads it.
3. Erase only evidence that is computationally irrelevant.
4. Specialize known dictionaries.
5. Lower runtime values, explicit cleanup paths, and closures.
6. Produce Wire v1, a Coda certificate, a declared assumption, or an explicit
   runtime check.
7. Run the Coda verifier independently.
8. Compare execution with the Lyren reference evaluator and preserve
   independent IR builds.

The adapter lowers every Lyren 0.15 feature to the v1 type, instruction, and
effect row defined for it under the contracts in section 3.11. Each feature
is selected by its `coda.v1.*` feature flag. The adapter does not scalarize
SIMD, legalize an arbitrary-width integer to a closed width, externalize
threads or async, or erase effect handlers, `fail`, state regions, arenas, or
mutable views as a substitute for the v1 feature. A source construct that
cannot be represented is rejected with an explicit lowering error; it is not
lowered to a different semantics and is not deferred to another wire version.

The adapter reports, for every lowered module, the erased evidence, the
remaining Coda obligations, the target descriptor, the memory profile, the
module feature set, the selected `coda.v1.*` feature flags, the layout
revision, the resource contracts, and the checker revision. It also records
the source effect row and the Coda declared effect set or general effect row
together. A lowering record is stored outside the executable. A lowering that
cannot represent a source construct rejects that construct with an explicit
lowering error; it does not silently drop it and it does not treat it as a
negative pass.

### 3.2 Erasure

The adapter erases names after resolution, source types after layout,
regions, loans, evidence terms, proof terms, path terms, universe terms, and
dictionaries that have been specialized. It keeps runtime values, explicit
cleanup paths, closures, layouts, resource bounds, and the checks that the
target must execute.

The adapter follows the Lyren erasure rules:

- Typing, usage, and region validity are separate judgments. Erased input
  must not control a retained branch, representation, or effect unless the
  required data can be reconstructed independently.
- Retained uses are rechecked after erasure. An executable dictionary method
  and a computationally relevant path remain.
- Type equality does not permit storage reinterpretation, ownership
  duplication, destruction changes, or lifetime extension.
- A zero-use bound is a checked upper bound, not a default value and not a
  compile-time-known requirement. A zero-use argument is removed only when
  zero use is established. Observable argument computation is not dropped.
  Strict evaluation order, failure, and divergence are preserved at the
  call site.
- Proof irrelevance is about paths between proposition inhabitants. It grants
  no runtime permission. A proof that only discharges a bound may disappear;
  a path that drives a nontrivial transport and can determine a retained
  result stays.
- Published zero-use and retained-use changes require caller rechecking. A
  fixed external calling convention change requires an ABI transition or a
  verified compatible wrapper. Dependent lowering is invalidated when the
  interface changes.
- The adapter records the erased evidence and the retained Coda obligations.
  It never passes a Lyren proof term into the module.

### 3.3 Layout

Layout is computed from the closed representation type, transparent
definitions, the checked representation contract, the target data layout, and
the layout revision. The computation records size, alignment, stride, field
offsets, scalar validity domains, initialized ranges for each variant,
destruction obligations, and the discriminant codec.

The adapter follows these layout rules:

- Array stride is the element size rounded up to the element alignment. Size
  and address arithmetic are checked. A zero-sized element still carries
  count, alignment, ownership, and drop semantics.
- Struct fields are placed in declaration order at the next multiple of their
  alignment. The struct alignment is the maximum field alignment. The total
  size is rounded up to the struct alignment. Padding is unspecified and is
  not poison. Padding is ignored in language-level equality. Padding is
  zeroed before a serialized byte image is exported.
- A Coda v1 enum is a tag followed by a payload union, or a niche layout when
  the module declares `coda.v1.niche` and supplies a checked
  forbidden-encoding invariant. The tag is the smallest unsigned integer
  width from `{i8, i16, i32, i64, i128}` that represents every variant index.
  The tag is first. The payload union has the size and alignment of the
  largest variant. Each payload starts at the same offset. The enum alignment
  is the maximum of the tag and payload alignments. The total size is rounded
  up. A niche layout requires a checked forbidden-encoding invariant, a
  live-value left inverse, and disjoint alternative codes; a missing
  invariant selects the conservative tag-plus-payload layout.
- Lyren niche layouts, `fin` narrowing, option-in-pointer encodings, and
  other checked forbidden-encoding layouts are represented by the v1 niche
  and `fin` types when the corresponding feature is declared and the checked
  invariant holds. When no checked witness exists, the adapter uses the
  conservative tag-plus-payload layout. It must not assume that a Lyren niche
  layout exists without a checked invariant.
- `unit` has no runtime value. A unit parameter or result is absent from the
  runtime signature, a unit field is a zero-field aggregate or is erased, and
  a unit payload is allowed
  as a zero-field variant. `never` does not return. A `never`-typed expression
  lowers to a `diverge` path or an empty enum, and a function that returns
  `never` does not return. The mapping is recorded in the layout descriptor.
- A slice, vec, fin, tuple, or array length is represented by the v1
  collection and `fin` types of `coda.v1.collections` and `coda.v1.fin`. A
  slice is a borrowed pointer and element count, a vec is an owned allocation
  with length and capacity, a tuple is a struct or a multi-result signature,
  and an array length is checked against the v1 array limit. A length that
  cannot be represented is rejected, not truncated. `fin` uses its v1 range
  type, range invariant, and checked extension; it is not replaced by a
  conservative tag-plus-payload layout when `coda.v1.fin` is declared.
- Coda v1 represents a Lyren `fast f32` or similar contract with the v1
  fast-math attribute or type of `coda.v1.fastmath`. The attribute records the
  permitted reassociation, contraction, and fusion. A function without the
  attribute uses strict IEEE evaluation. The source relaxation is recorded in
  the lowering record and is not applied to a function that does not declare
  it.
- A Lyren thin nonnull reference maps to a Coda opaque pointer with its
  address space and origin. A Lyren option that uses zero as `none` maps to
  the v1 niche layout when `coda.v1.niche` is declared and the checked
  invariant holds, or to an explicit tag otherwise. Raw nullable pointers,
  mappings that permit address zero, and linear-memory offsets do not have
  that niche.
- The native profile 1 representation rules are respected when lowering to a
  native target: fixed-width integers reserve no tag bits; a Boolean is one
  byte with values 0 or 1; NaN is a value; `fin n` has the documented
  minimal whole-byte code; the code is unsigned and in target byte order;
  a narrowed index requires a checked extension before address arithmetic.
- Layout identity includes the layout revision and the target data layout.
  A proof-only change does not change layout identity when the checked domain
  and codec are the same. A layout consumer includes the layout identity in
  its artifact dependencies.
- An opaque client consumes a sealed layout descriptor without unfolding a
  proof. The descriptor is a shared format that does not require a Lyren
  proof term. The adapter must not require a proof term to read or verify
  the descriptor.

### 3.4 State token

A Lyren function that performs a state effect lowers to a Coda function with
one `state` parameter first and one `state` result last. A function with no
state effect has no `state` parameter or result. The closed state effects
are `read`, `write`, `alloc`, `free`, `external`, `sync`, `atomic`,
`volatile`, `mmio`, and `trace`. The control effects are `trap` and
`diverge`. The v1 general effect rows of `coda.v1.effect_rows` carry the
source effect families that have no token in this closed state and control
set.

The state token follows the Coda rules:

- Each memory operation consumes one state and produces one state. A branch
  transfers the same state to every successor exclusively. A join computes
  the intersection of permissions and cannot mint permissions.
- A split for concurrent access requires a verified disjointness certificate
  (`cert_disjoint` with `state_split`) or a declared synchronization protocol
  (`state_split_sync`). A merge consumes two states and cannot create
  authority.
- A Coda certificate is a runtime disjointness proof over live origins and
  ranges. It is not a source proof term. The adapter emits `cert_disjoint`
  only when the Coda verifier can check the pointer and length operands.
  Otherwise it emits an explicit runtime guard that establishes the ranges or
  records a declared synchronization protocol assumption. An assumption is
  not reported as a proof. Multiple intervals use nested splits.
- A state value is not stored in memory, placed in an aggregate, passed
  through a global, duplicated, or dropped. A terminator that consumes state
  consumes it exactly once.
- A `cert` value is consumed only by `state_split`.
- The state token orders effects within one path. Interthread visibility
  comes from the module's memory profile: `single_thread`, `release_acquire`,
  `sequentially_consistent`, or `device`. Threads, TLS address space 6,
  channels, and blocking use the v1 thread model and its state split and
  merge rules; the source row and the Coda row are both recorded.
- A Lyren `state r` uses the v1 per-region state token of
  `coda.v1.state_regions` when the state is observable. A local region state
  is eliminated at the function boundary. A region state token is linear and
  is not stored, duplicated, or dropped.
- The Lyren memory model's access-based interpretation, happens-before,
  modification order, coherence, and sequentially consistent order map to
  the Coda memory profile and the closed memory orderings. A Lyren operation
  that the selected Coda profile does not support is rejected as unsupported
  or as a target operation failure. It is not weakened silently.
- The Lyren allocation providers map to Coda allocation kinds. A heap
  allocation uses `kind heap` and requires a matching free. An arena
  allocation uses `kind arena` and requires a free at the arena-owned
  release point. A stack allocation uses `kind stack` and is rejected if
  freed. A C0 invocation arena that never frees during a run maps to a
  Coda arena allocation with an explicit release at the arena scope end, or
  to a stack allocation for frames that die at function return. The adapter
  does not invent an observable release that the source does not have.
- An arena create, select, and reset and a stack save and restore use the v1
  arena and stack instructions of `coda.v1.arena`. A lexical scope is
  represented by the v1 arena or stack scope, with explicit cleanup at its
  exit. Coda stack origin lifetime follows the v1 stack scope. A reference
  that outlives its lexical scope is rejected by the verifier.
- The adapter preserves the Lyren cleanup order: reverse acquisition order,
  exactly once, on normal exit, failure, early exit, cancellation, and
  supported unwinding. A trap consumes state and terminates; it is not a
  cleanup path.

### 3.5 Calls

The adapter lowers calls, indirect calls, tail calls, multiple results, and
function references:

- A known code value becomes a direct `call`. A known environment is kept in
  inline storage. A statically known finite choice becomes a tagged enum. An
  abstract escaping closure with one hidden concrete representation becomes
  an opaque result. Heterogeneous open storage becomes explicit existential
  packaging with an invocation operation, a destruction operation, a
  lifetime, and supplied storage. A plain code pointer uses a `fn` type with
  a matching ABI and no environment.
- There is no universal two-word function representation and no heap-backed
  function representation. A residual indirect call and its copy cost are
  reported.
- The callee and the strict arguments are evaluated once in source order.
  Argument values are snapshotted before the callee runs. Delayed inputs are
  carried without forcing them. Partial application retains its supplied
  values. An ambiguous overload is rejected at the first distinguishing
  type.
- A known dictionary is specialized before lowering. A runtime
  heterogeneous dispatch keeps an explicit representation and its call and
  storage cost.
- Argument flattening and removal of known environments happen only at the
  internal convention or behind a preserving wrapper. An external boundary
  uses the ABI record with target, symbol, convention, layout, lifetime,
  ownership, mutability, writeability, release function, and failure policy.
  A mutable borrowed FFI view is a v1 mutable borrowed view of
  `coda.v1.mutable_views` and requires an explicit `writeable=true` in the
  binding contract. Without that field the callee must not write, and a write
  through a view that is not explicitly writable is rejected. The ABI owner
  adds writeability to the binding contract; this integration references that
  field.
- A callback consists of a typed function and a context pointer with an
  explicit borrowed or registered lifetime. Thread affinity, reentrancy,
  cancellation, and quiescence are specified. A call after revocation is
  rejected. In-flight calls are awaited before the context is freed.
- No exception, unwind, suspension, or cancellation crosses an unprepared
  frame. A prepared frame uses the v1 exception or async boundary. A Coda v1
  trap is terminal and is not an exception.
- Lyren promises that [mutual tail calls](../../../lyren/.x/spec/38-rules.md)
  (R044) need a constant stack. The adapter writes them as `tailcall`, which
  reuses the frame between functions of the `coda` convention (ADR-072). The
  callee owns an aggregate temporary. A call with a live owned span, a registered
  callback, or an explicit cleanup path after it is not in tail position, and the
  adapter writes a `call`, the cleanup, and a `return`. A stack argument that must
  move from the caller's incoming area to the callee's outgoing area follows the
  parallel-move rule, and the move must not overwrite a frame that the callee
  still needs.

### 3.6 Traps

Coda v1 has the closed trap set T0 through T38. The adapter maps an explicit
Lyren failure to a trap code where the semantics are a terminal failure. It
does not introduce an implicit trap for an unproved precondition. An unproved
raw precondition requires an explicit checked guard or a declared external
assumption.

`fail` and `with attempt` lower to the v1 `fail`, `try`, and `catch`
instructions of `coda.v1.fail` and their effect rows. A recoverable failure is
not a Coda trap. A recoverable allocation uses the v1 allocator status
contract; the frontend branches on the status and preserves the source failure
type and handler in the lowering record. The core `alloc` instruction remains
the terminal trap contract of T18 and T2. The adapter does not lower a
catchable failure to a trap.

The canonical effect rule applies to every lowered function. An instruction
whose Traps column is non-empty contributes the `trap` control effect in
addition to its state effects. A function containing `load` declares `read`
and `trap`. A function containing `store` declares `write` and `trap`. A
function containing `sdiv` declares `trap`. A function containing
`enum_payload` declares `trap`. A function containing `diverge` declares
`diverge`. A call contributes the callee's `trap` and `diverge` control
effects. The `diverge` effect is contributed only by the `diverge` terminator
or by a call to a function that declares `diverge`.

The adapter follows these trap rules:

- A failed guard traps before any mutation caused by the trapping
  instruction. The verifier and the runtime use the same check order.
- A trap code is a closed set value. The verifier checks that the code is
  listed. The runtime maps each trap to observable termination on every target,
  and the code is a diagnostic (ADR-071).
- Safe Lyren code reaches no trap.
  [Chapter 30](../../../lyren/.x/spec/30-execution.md#panic-free-safe-code)
  forbids lowering a safe failed check to one. The adapter compares first and
  takes a failure edge, or it has evidence that the check cannot fail. Traps are
  left for other producers, platform faults and edges proved impossible.
- A verifier rejection precedes execution and has no trace. A trap is an
  execution event with a code. The two are never reported as the same
  outcome.
- Divergence, a fuel stop, stack exhaustion, an engine limit, and a timeout
  are distinct. A fuel stop, stack exhaustion, or engine limit is
  inconclusive for mathematical divergence.
- The trap mapping covers division by zero (T1), a result outside a range type and
  pointer arithmetic overflow and allocation size overflow (T2), a shift amount on
  a range type (T3), bounds (T4), alignment (T5), permission (T6), uninitialized
  (T7), invalid pointer (T8), null dereference (T9), double free (T10), invalid
  free (T11), invalid enum (T12), invalid conversion (T13), atomic violation
  (T14), sync violation (T15), MMIO fault (T16), external failure (T17), resource
  exhausted (T18), stack overflow (T19), fuel exhausted (T20), overlap (T21),
  invalid operation (T22), and invalid state (T23). The v1 feature and
  target-specific codes extend the same closed set: thread error (T24), channel
  error (T25), future error (T26), continuation error (T27), unhandled operation
  (T28), exception error (T29), invalid GC operation (T30), invalid region (T31),
  dynamic link error (T32), feature unavailable (T33), suspension limit (T34),
  operation limit (T35), board fault (T36), component ABI violation (T37), and
  range violation (T38).
- Coda v1 has exception handling and unwinding through `coda.v1.exceptions`.
  An exception uses a prepared frame, a landing pad, and the unwinding ABI. A
  Lyren construct that requires unwinding across an unprepared frame is
  rejected; it is not lowered to a trap that hides the unwinding and it is not
  passed to an unprepared external frame. A trap remains terminal and is not
  an exception.

### 3.7 Effects

Lyren effect rows are finite sets of checked, parameterized operation
identities with an optional tail variable. They are canonicalized by defining
origin, operation, and normalized parameter identity. The least effect is
inferred as the union of sequencing and reachable alternatives. A call adds
the callee evaluation, the strict argument evaluation, and the invocation
effect. Implicit drop, handler, and possible failure are included. A pure
arrow can satisfy a wider allowance. Reverse weakening does not exist.

The adapter maps the Lyren operation families to the Coda effect tokens:

- an allocation request to `alloc`;
- a load to `read`;
- a store, fill, or copy destination to `write`;
- a free or release to `free`;
- an external call or external boundary observation to `external`;
- a synchronization operation to `sync`;
- an atomic operation or fence to `atomic`;
- a volatile operation to `volatile`;
- a memory-mapped device operation to `mmio`;
- an external trace event to `trace`;
- a trap to `trap`;
- a nonreturning computation to `diverge`.

Section 3.12 gives the complete effect-row mapping. In particular, `blocking`
uses the v1 blocking contract of `coda.v1.threads` and its effect row. `async`
uses the v1 async instructions of `coda.v1.async` and its effect row. `fail`
uses the v1 `fail`, `try`, and `catch` instructions of `coda.v1.fail` and its
effect row. `state r` uses the v1 region state token of
`coda.v1.state_regions` when the state is observable and is eliminated at the
function boundary when it is local. Handler, future, and cancellation
operations use the v1 handler and async features and their effect rows. The
source row is recorded in the lowering record. Coda's effect set is an
over-approximation of runtime operations and does not replace source
effect-row checking. Effect-polymorphic source functions preserve their
effect row through the v1 general effect rows of `coda.v1.effect_rows`; a
subtype relationship is absorbed by a wrapper.

A copy that reads and writes declares `read` and `write`. An atomic
read-modify-write declares `atomic`, `read`, and `write`. A fence declares
`atomic` and `sync`. A trace declares `trace`. An instruction with a
non-empty Traps column also requires `trap`. The function's declared effect
set is a superset of every instruction and call in its body. A missing effect token is V624 (`effect_signature_mismatch`); a declared token that the memory or target profile does not allow is V625 (`effect_not_allowed_by_profile`).

Coda's `total` and `pure` are properties of the declared effect set. The
`trap` effect is syntactic: an instruction with a non-empty Traps column
contributes `trap` even when the verifier proves the trap unreachable. A
Lyren total or pure function can therefore lower to a Coda function whose
declared effect set contains `trap`. Coda does not prove source total/pure;
the adapter's validation record carries that claim.

Handlers, futures, and cancellation use the v1 handler and async features. A
handler is a v1 handler value until it is installed. A future is a one-owner
state machine with the v1 suspend, resume, poll, wake, and cancel
instructions. Construction evaluates strict inputs and captures them. The
body does not run before the first poll. An explicit submission is the only
way to create independently scheduled work. There is no implicit stack or
task allocation. Cancellation follows commit order. An unpolled destruction
releases only the captures. A suspension that cannot be expressed by the v1
async contract is rejected with a lowering error; it is not erased and it is
not deferred to another wire version.

### 3.8 Ownership, borrowing, and linearity

Ownership checking, borrow checking, region inference, and source-level
linearity are frontend concerns. Coda does not implement a Lyren borrow
checker or a region system. Coda enforces the runtime obligations that
remain: linear use of `state` and `cert`, memory state and permission flow,
allocation origins, initialization, bounds, alignment, and the explicit
cleanup paths emitted by the front end.

The trust boundary is explicit. The Coda verifier checks the runtime state,
origins, bounds, initialization, and explicit cleanup paths of the module it
receives. It does not check source ownership, borrowing, source linearity,
drop order, nominal type identity, or the source effect row. Coda's `state`
and `cert` values are not source ownership tokens. The runtime traps T8, T10,
and T11 are defense, not a source ownership proof. The adapter's separate
validation obligations are in section 3.13.

The v1 GC feature (`coda.v1.gc`) adds GC reference types, roots, write
barriers, and collection. A GC-managed reference is not a source ownership
token; source ownership remains a frontend obligation, and the GC root and
write-barrier contract is a runtime obligation. The v1 mutable borrowed view
of `coda.v1.mutable_views` carries explicit writeability; the verifier checks
the write authority of the view and rejects a write through a read-only view.

The adapter follows these rules:

- A shared loan maps to read authority. An exclusive loan maps to read and
  write authority. A reserved exclusive loan may admit temporary shared
  readers before activation. Activation requires conflicting readers to
  end. A reborrow suspends the parent's conflicting permission.
- A shared view cannot recover write permission. A parent loan is not
  widened from a subobject. An address extraction does not grant access.
  A raw integer cast does not grant dereference authority.
- A free, reset, unmap, or replacement allocation invalidates the old
  origin even when the address is reused. A reborrow does not revive it. A
  successful round trip through a live origin does not require global
  exposure or a registry search.
- An owned projection is classified as definitely live, definitely absent,
  or path-dependent. A read or move requires definite liveness. A whole use
  requires every required component. A join keeps only live facts common to
  all predecessors and keeps conditional cleanup for the rest. A loop must
  hold at the back edge.
- A construction failure follows partial initialization. A complete-object
  destructor exists only after publication. A moved field belongs to its new
  owner. A reinitialization does not register a second whole-object
  destructor. An unhandled linear duty rejects the program.
- An explicit cleanup path is emitted for every exit that requires cleanup.
  Cleanup runs in reverse acquisition order and exactly once. A custom
  destructor runs before its remaining live fields. A moved field is not
  live. A partial value does not receive a whole destructor.
- A suspended call retains the receiver loan until completion or cleanup. A
  linear obligation is discharged on every path, including a zero-call path.
  A branch or loop invocation count is bounded. `send` and `sync` are
  derived from the retained fields and the invocation protocol.
- An executable transport is checked in the kernel. Coda receives a checked
  forward and inverse realizer for a resource-bearing family. A
  representation-changing operation is an explicit effectful function. An
  unchecked cast is not inferred from a hole.
- Coda types are structural and have no nominal identity. At a public boundary
  the adapter lowers distinct package versions of the same layout to explicit
  wrapper or conversion operations; it does not rely on structural type
  equality to merge them. The package logical origin and content version stay
  in the query and cache records.

### 3.9 Resource contracts

A Lyren resource contract or cost query lowers to the Coda function resource
fields: `max_alloc_calls`, `max_alloc_bytes`, `max_stack_bytes`, `max_work`,
`max_ops`, `max_live_heap`, and `max_suspensions`. An absent field means
unbounded. The resource checker
verifies the declared bounds after lowering and after register allocation. A
required resource contract that is not met blocks publication. A declared
budget that is exceeded is rejected with V815. A malformed resource attribute
is V627.

The adapter follows these resource rules:

- An optional optimization failure retains the checked baseline. A mandatory
  resource bound that is not met fails. A proof-only artifact and a
  certificate stay outside the deployed image.
- The cost model is deterministic. Speed compares critical path and
  throughput, then deployed bytes. Size compares final deployed byte savings
  including helpers and padding, then estimated cycles. A tie uses stable
  candidate identity. Elapsed compilation time is not used for layout
  selection.
- The adapter reports the selected codec, the remaining checks, and the
  missed constraints with the same semantic query used for a type preview.
  Estimate and measurement are reported separately.
- The B0 prototype values of 1 MiB memory, 5,000,000,000 fuel, and 64 bytes
  per instruction are bootstrap choices. They are not Coda budgets. A Coda
  resource contract is independent.
- `max_work` is a Coda work unit. A Lyren `cost nat` is converted through the
  target cost table, and the conversion is recorded. The Coda field is not the
  source nat. A Lyren nat that does not fit the unsigned 64-bit Coda field is
  rejected or recorded as unknown, not truncated.
- `max_alloc_bytes` is cumulative allocation bytes. A Lyren peak or live-heap
  bound (`heap_bytes` high-water) lowers to the v1 `max_live_heap` field.
- `max_suspensions` is a real bound on `suspend` executions; a nonzero value
  is valid. The v1 async feature represents suspension with its instructions
  and effect rows, and a source suspension bound is lowered to the field.
- A `par` bound uses the v1 parallel composition rule: work, copy, and
  allocation upper bounds add, latency is the maximum, and stack is accounted
  per thread or as a declared total. The v1 thread and async features
  implement it in Phase 6. A build that has not yet reached Phase 6 rejects
  a module that uses `par`; `par` is a v1 feature and is not sequentialized
  silently.
- The v1 thread and async features provide the blocking effect row and
  instruction. `no_block` is recorded and enforced: a blocking operation is
  rejected when `no_block` is required and is allowed with the blocking effect
  row otherwise. The source obligation is recorded.
- The C0 invocation arena is bounded between 65,536 and 1,048,576 bytes and
  does not free during a run. A C0 function with an allocation and a loop, or
  an allocating recursive call, has an unknown allocation bound. The adapter
  preserves that unknown bound as unbounded or as a declared resource
  contract that fails when it is not met. It does not claim a bound that the
  source analysis cannot establish.

### 3.10 Lyren 0.15 feature coverage matrix

The matrix records every Lyren 0.15 feature named by the design review and
by [ADR-064](35-decisions.md). Every row is a v1 feature with a
v1 design status, a feature flag, an implementation phase, a lowering
contract, and an acceptance test. The matrix has no separate deferred
category. A module that uses a feature declares its
`coda.v1.*` flag; a module that does not use a feature does not declare it.
Target profiles are selected by the target descriptor; the board profile
additionally uses `coda.v1.board`. The implementation phase names the roadmap
phase in
[`27-roadmap.md`](27-roadmap.md) that implements the
feature semantics or target backend.

The matrix describes what Coda can offer to any front end. Lyren uses a part of
it: [chapter 43](43-lyren.md#3-the-features-sorted) says which rows it needs, which
it lowers to words, calls and branches, and which it does not use. A row that says
“does not scalarize” or “does not legalize” binds a producer that declares the
feature, and Lyren need not declare it (ADR-075).

| Lyren 0.15 feature | Feature flag | v1 design status | Implementation phase | Lowering contract | Acceptance and test |
| --- | --- | --- | --- | --- | --- |
| SIMD and vector | `coda.v1.simd` | v1 feature | Phase 6 | The adapter emits v1 vector and mask types, lane operations, unaligned loads and stores, reductions, shuffles, and target feature requirements. It preserves lane semantics, strict floating order, and the no-read-past rule; it does not scalarize the vector type. | Lane and scalar equivalence for lengths 0, 1, 15, 16, 17, 31, 32, 33, and 35; unaligned, mask, reduction, shuffle, and floating-order cases; no read past the last element; target feature rejection. |
| Arbitrary-width integers | `coda.v1.wideint` | v1 feature | Phase 6 | The adapter emits v1 `int<N>` and `uint<N>` types with exact width, alignment, arithmetic, conversion, literal, and ABI rules. It does not legalize a width to the closed 8/16/32/64/128 set. | Widths outside the closed set, range and overflow, conversion, and ABI boundary cases; rejection of a width outside the v1 representation limit. |
| `f128` | `coda.v1.f128` | v1 feature | Phase 6 | The adapter emits the v1 `f128` type and operations with the exact format and rounding. | Literal, arithmetic, conversion, and ABI cases. |
| `fin` and range types | `coda.v1.fin` | v1 feature | Phase 6 | The adapter emits the v1 `fin<N>` type with its range invariant, checked extension, and ABI rule. It does not replace `fin` with a conservative tag-plus-payload layout when the feature is declared. | Range, narrowing, invalid value, and ABI cases. |
| OS threads, spawn, join, await, race, and detach | `coda.v1.threads` | v1 feature | Phase 6 | The adapter emits the v1 thread instructions and the thread model for creation, join, await, race, detach, lifetime, quiescence, state split and merge, and memory order. It does not lower a thread to an external call as a substitute. | Thread lifetime, join, race, detach, quiescence, and interthread visibility cases under the v1 model. |
| TLS | `coda.v1.tls` | v1 feature | Phase 6 | The adapter emits v1 TLS access in address space 6 on a profile that provides it and its runtime contract. A profile without address space 6 rejects the module. | Address space 6, TLS access, lifetime, and profile rejection cases. |
| Channel | `coda.v1.channels` | v1 feature | Phase 6 | The adapter emits v1 channel send, receive, capacity, and close instructions with ownership transfer and blocking. | Send and receive ownership, capacity, close, and blocking cases. |
| Blocking | `coda.v1.threads` and `coda.v1.async` | v1 feature | Phase 6 | The adapter emits the v1 blocking instruction and effect row. A `no_block` obligation is recorded and enforced. | Blocking and `no_block` rejection cases; effect-row record. |
| Async, futures, and cancellation | `coda.v1.async` | v1 feature | Phase 6 | The adapter emits v1 suspend, resume, poll, wake, and cancel instructions. A future is a one-owner state machine with explicit submission, no implicit stack or task allocation, commit-order cancellation, and cleanup. | Poll, wake, cancel, and cleanup cases; no implicit allocation; commit-order cancellation; poll after consumption and stale wake rejection. |
| Effect handlers and continuations | `coda.v1.handlers` | v1 feature | Phase 6 | The adapter emits v1 handler and continuation types and instructions. A handler is a v1 value until installed. A one-shot continuation is consumed at most once; the non-resumed path discharges cleanup. | Handler installation, one-shot resume, non-resume cleanup, and second-resume rejection. |
| General effect rows and effect polymorphism | `coda.v1.effect_rows` | v1 feature | Phase 6 | The adapter preserves the source row in the v1 general effect rows. An effect-polymorphic function preserves its row; the source row and the v1 row are both recorded. | Row preservation, effect polymorphism, and wrapper cases. |
| `fail` and `with attempt` | `coda.v1.fail` | v1 feature | Phase 6 | The adapter emits v1 `fail`, `try`, and `catch` instructions and effect rows. A recoverable allocation uses the v1 allocator status contract; the core `alloc` remains terminal. A catchable failure is not a trap. | Caught and uncaught failure, cleanup on failure, recoverable allocation, and core `alloc` trap cases. |
| `state r` | `coda.v1.state_regions` | v1 feature | Phase 6 | The adapter emits the v1 per-region state token for an observable `state r`. A local region state is eliminated at the function boundary. The token is linear and per thread. | Linearity, branch and join, local elimination, and per-thread state cases. |
| Arena and stack lexical scope | `coda.v1.arena` | v1 feature | Phase 6 | The adapter emits v1 arena create, select, and reset and stack save and restore. A lexical scope uses the v1 scope with cleanup at its exit. | Arena reset and cleanup, stack scope, use-after-scope rejection, and scope exit cases. |
| Mutable borrowed FFI view | `coda.v1.mutable_views` | v1 feature | Phase 6 | The adapter emits the v1 mutable borrowed view with explicit writeability. The binding record states `writeable=true` for a mutable view; a write through a read-only view is rejected. | Read-only write rejection, writeable view round trip, and header and layout agreement. |
| Runtime target feature dispatch | `coda.v1.feature_dispatch` | v1 feature | Phase 6 | The adapter emits v1 per-function feature variants, a feature ABI, and a runtime feature check. The module records the variants; a baseline function uses only guaranteed features; a feature change is a cache miss. | Baseline and feature-specific function cases, no feature mix without the flag, and cache miss on a feature change. |
| `unit` and `never` | `coda.v1.core` | v1 feature | Phase 1 | The adapter maps `unit` to an absent parameter or result, a zero-field aggregate, or a zero-field variant, and `never` to a `diverge` path or an empty enum. | Unit and never mapping, layout and ABI, and divergence cases. |
| Slice, vec, tuple, and array length | `coda.v1.collections` | v1 feature | Phase 6 | The adapter emits the v1 first-class slice, vec, and tuple forms with length, capacity, ownership, drop, and limit rules. A length that cannot be represented is rejected, not truncated. | Slice, vec, tuple, and array layout cases; capacity, drop, and overflow rejection; ABI cases. |
| Niche layouts | `coda.v1.niche` | v1 feature | Phase 6 | The adapter emits the v1 niche layout with a checked forbidden-encoding invariant, a live-value left inverse, and disjoint alternative codes. A missing witness selects the conservative layout. | Conservative and niche size and live-value comparison; invalid witness and fallback cases. |
| Fast-math | `coda.v1.fastmath` | v1 feature | Phase 6 | The adapter emits the v1 fast-math attribute or type with the permitted reassociation, contraction, and fusion. A function without it uses strict IEEE evaluation. | Strict IEEE results, no unpermitted fusion, and recorded relaxation cases. |
| GC | `coda.v1.gc` | v1 feature | Phase 6 | The adapter emits v1 GC reference types, roots, write barriers, and collection. | Root retention, write barrier, and collection cases. |
| Dynamic linking | `coda.v1.dynamic` | v1 feature | Phase 7 | The adapter emits v1 dynamic imports, dynamic exports, loader rules, relocation, and symbol resolution with an explicit lifetime contract. | Loader, relocation, symbol, lifetime, and freestanding rejection cases. |
| Exception and unwinding | `coda.v1.exceptions` | v1 feature | Phase 6 | The adapter emits v1 exception types, throw, catch, landing pads, cleanup, and the unwinding ABI. An exception crosses only a prepared frame; a trap remains terminal. | Landing pad, cleanup, prepared-frame, and unprepared-frame rejection cases. |
| Core debug | `coda.v1.debug` | v1 feature | Phase 6 | The adapter emits v1 core debug information and its source-map correspondence. Debug data changes no execution result, trap code, or memory state. | Debug and non-debug execution equality and sidecar cases. |
| Component and WIT | `coda.v1.component` | v1 feature | Phase 7 | The adapter emits the v1 component target with a version-locked WIT world and the Canonical ABI. The component identity is the target descriptor digest plus the WIT world digest, the WIT world version, and the Canonical ABI revision. | Component identity, WIT world, Canonical ABI, and no-fallback cases. |
| Board and AAPCS32 | `coda.v1.board` | v1 feature | Phase 7 | The adapter emits the v1 board target with the board descriptor, startup, vector and interrupt handling, memory ranges, raw flash image, and AAPCS32 return convention. | Board descriptor, startup, vector, interrupt, raw flash, and AAPCS32 cases. |
| Mach-O and PE/COFF target profiles | target descriptor, no module feature flag | v1 feature (target profile) | Phase 7 | The adapter emits the v1 Mach-O and PE/COFF target descriptors with object format rules, symbol naming and decoration, relocation, entry rules, `win64`, `pic`, `pie`, and the `small` code model. | Object format, symbol, relocation, `win64`, and target validation cases. |
