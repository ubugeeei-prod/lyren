# Lyren and B0 Integration

Status: proposed integration plan for making Coda the Lyren intermediate
representation and target backend while keeping the B0 native path as the
bootstrap path. This file states how checked Lyren runtime terms lower to
Wire v1, how the B0, C0, C1, C2, and C3 stages relate to Coda, how the B0
native path is downgraded to bootstrap-only, how the open issues #16, #17,
#75, and #76 are resolved in dependency order, and how the legacy name
Plectra is handled. It does not change the semantics chapters. It is bound by
[ADR-050](../00-rationale/adr-ledger.md), which keeps B0 native as the
bootstrap path and makes Coda the target main backend, by
[ADR-051](../00-rationale/adr-ledger.md), which forbids a Coda dependency on
Lyren proof terms, by [ADR-064](../00-rationale/adr-ledger.md), which makes
Wire v1 the complete Lyren 0.15 lowering target, and by
[32-toolchain.md](../../../../lyren/.x/spec/32-toolchain.md), which states
that "The native B0 path is separate."

## 1. Position and invariants

Coda is a standalone, closed, source-language-independent intermediate
representation. Lyren is one front end that lowers checked runtime terms to
Coda. B0 is a bounded bootstrap instruction image and the seed path. Coda is
the target main backend for ordinary programs after bootstrap. These are
three different contracts with three different verifiers, pass pipelines,
and acceptance evidence.

The integration preserves these invariants:

1. Coda builds and runs without a Lyren installation, without Lyren proof
   terms, and without LLVM, MLIR, or Cranelift. Other front ends can use Coda
   with the same module contract.
2. Lyren checks names, types, evidence, usage, effects, and lifetime
   obligations before erasure. Coda receives runtime values, explicit cleanup
   paths, closures, layouts, and the runtime contract that remains.
3. Coda independently verifies the module it receives. A Lyren "checked" flag
   is not a Coda verification.
4. B0 is the bootstrap seed and the handoff path. Lyren's self-host is
   contained in `lyren/` and does not pass through Coda today. Coda is never
   a required dependency of the bootstrap chain.
5. B0 and Coda keep separate verifiers, separate pass pipelines, and
   separate acceptance evidence. They are compared on shared observables, not
   merged into one contract.
6. The implementation language of Coda's tools does not merge the layers.
   Coda's tools are written in Lyren and are built by the Lyren compiler.
   Coda does not read Lyren source and does not compile itself. The
   Wire v1 format, the verifier, and the target descriptors are independent
   of that implementation language.
7. A fixed point is reproducibility evidence, not correctness evidence.
8. The current project name is Coda. Plectra is the legacy name and is
   recorded only where a historical issue, commit, or generated page is
   cited.
9. Coda v1 is the complete Lyren 0.15 lowering target. Every Lyren 0.15
   feature is a v1 feature selected by a `coda.v1.*` feature flag and
   represented by v1 types, instructions, and effect rows. The adapter does
   not scalarize SIMD, legalize an arbitrary-width integer to a closed width,
   externalize threads or async, or erase effect handlers as a substitute for
   a v1 feature. A source construct that cannot be represented is an explicit
   adapter lowering error, not a silent semantic change. The v1 feature set
   is closed and complete; an unknown feature is rejected.
10. The Coda effect set is an over-approximation of runtime operations, not a
    source effect-row checker. The adapter records the source effect row and
    the Coda declaration together. The v1 general effect rows of
    `coda.v1.effect_rows` represent the source effect families. Coda's effect
    set never replaces the frontend's effect-row checking.

The phrase "the native B0 path is separate" means all of the following:

- The B0 verifier checks a bounded instruction image; it does not check Wire
  v1. The Coda verifier checks Wire v1; it does not check a B0 image.
- The B0 native backend consumes validated B0 records. It does not consume
  Wire v1 modules. The Coda native backend consumes Wire v1 modules. It does
  not consume B0 images.
- The Lyren-to-Coda lowering does not route through B0. The lowering is a
  direct translation from checked runtime terms to Wire v1.
- B0 is not the Coda IR, and a B0 image is not a Coda module. A Coda module
  has typed SSA, a CFG, explicit memory state, explicit traps, and target
  metadata. A B0 image has a bounded instruction record format with an
  operand stack, a return stack, and fuel.
- The two paths may share observable requirements (exit status, standard
  output, trap code, divergence) and comparison harnesses. They do not share
  a verifier contract or a semantic definition.

## 2. Stage map: B0, C0, C1, C2, C3, and Coda

| Stage | Current role | Relationship to Coda |
| --- | --- | --- |
| B0 | Small readable seed instruction image, executed by the small seed executor. Magic `4c 42 30 01`, 1 through 65,536 instructions, 5 bytes per record, 4,096-entry operand and return stacks, fuel of one per instruction including halt. The separate B0 native path lowers a validated B0 image to a static Linux x86-64 ELF with 1 MiB memory, 5,000,000,000 fuel, and 64 bytes per instruction. The B0 Wasm path emits a core module with `env.read` and `env.write` imports and a `run` export. The B0 WASI path emits `_start` and `memory` with `fd_read` and `fd_write` imports. | B0 is the bootstrap seed and remains separate. It is not the Coda IR and not the lowering target. Design 17.1 keeps the Rust seed to the B0 executor; syntax, type checking, and ELF output belong to C0. The B0 native path is separate from Coda and from the C0 ELF responsibility. After the downgrade B0 is bootstrap-only. |
| S0 | The first-order compiler-writing dialect. Revision 7 is the input contract of C0. The toolchain chapter still says revision 6 in one line; the S0 chapter and the compiler README say revision 7. | S0 is the source dialect that C0 accepts. Coda receives its erased runtime terms through the C0 optional backend and, later, through C1, C2, and C3 lowering. |
| C0 | Lyren compiler for the S0 subset. Design 17.1 assigns syntax, type checking, and ELF output to C0. The repository's current bootstrap path factors ELF emission into the separate B0 native lowerer; that route is the separate B0 native path and is not the design 17.1 C0 ELF path. The first 29,284-byte C0 image came from a temporary Rust transcription whose host tool is not in the checkout. Two rebuilds agree with the checked-in image. The fixed point is reproducible, and the independent audit of the first translation is issue #8. | C0 is the first optional Coda backend target. It also compiles the current Coda tools, which are written in S0. C0 must remain buildable without Coda. The fixed point is reproducibility evidence, not correctness evidence. |
| C1 | Planned. Adds modules, polymorphism, and borrowing (issue #10). | Modules become Coda modules and symbols. Polymorphism is specialized and dictionaries are specialized before lowering. Borrowing and regions are checked and erased; Coda receives runtime values, layout, and cleanup, not loans or regions. |
| C2 | Planned. Adds effects, dependent elaboration, and a small independent evidence checker (issues #11 and #12). | Effect rows lower to the closed Coda effect set and an explicit state token. Dependent evidence is erased. Runtime effects, traps, and cleanup remain. The independent evidence checker is not the Coda verifier. |
| C3 | Planned. Adds paths, universes, and the remaining language (issue #13). Formal definitions, executable judgments, and theorems stay in Lyren. | Paths and universes are erased. Coda receives runtime control, memory, and calls. Transport and resource contracts lower to explicit checks, certificates, or declared assumptions. |
| Coda | Target main backend. Wire v1 is the new format; Wire v0 is frozen. The v1 feature set is complete under [ADR-064](../00-rationale/adr-ledger.md). ELF64 x86-64 and AArch64, Wasm Core32, and WASI Preview 1 are the Phase 4 targets. Mach-O, PE/COFF, the board, Thumb, and AAPCS32 profile, the Wasm Component backend, and dynamic linking are Phase 7 v1 targets. The component target profile and identity are defined in v1; the Phase 4 backend rejects component emission with V706 and the Phase 7 backend emits it. Section 6.3.1 maps the Lyren target keys to the complete v1 target set. | This is the lowering target for C0, C1, C2, and C3 runtime terms. It is not the bootstrap seed. |

The stages build on their predecessors. C0 builds with the seed. C1 builds
with C0. C2 builds with C1. C3 builds with C2. Each stage compares its
binaries, public types, and test results with the previous generation under
pinned inputs. None of this passes through Coda today. After the
[entry condition](implementation-roadmap.md#11-entry-condition-for-wire-v1)
holds, Coda lowering is added as an optional backend for each stage; it does
not replace the stage's ability to build itself through the predecessor.

### 2.1 C0, C1, C2, C3 and Coda v1 coverage

The C0 through C3 stages together cover the complete v1 feature set in Coda. The
following matrix records the stage contract and the v1 lowering contract for
each stage. Every feature is a v1 feature selected by its `coda.v1.*` feature
flag; no stage has a feature that is outside v1.

| Stage | Source features | Coda v1 coverage | B0 role |
| --- | --- | --- | --- |
| C0 | The S0 subset: first-order functions, integers, bytes, products, nominal sums, local bindings, unsigned operations, exhaustive Boolean and nominal matches, and tail self calls. | v1: core types, functions, control flow, calls, traps, and resource contracts. Allocation failure, arena scope, and stack scope use the v1 `coda.v1.fail` and `coda.v1.arena` features of section 3.11. | C0 builds through the B0 seed. B0 is the bootstrap path. |
| C1 | Modules, polymorphism, and borrowing. | v1: modules and symbols, dictionary specialization, checked borrowing and regions erased before lowering, runtime layout, and explicit cleanup. Source loans, regions, and evidence do not enter the module. | Optional Coda backend. B0 remains the bootstrap path. |
| C2 | Effects, dependent elaboration, and an independent evidence checker. | v1: effect rows lower to the v1 effect rows and state token, traps, and explicit checks. Evidence is erased. The Coda verifier is not the evidence checker. | Optional Coda backend. B0 remains the bootstrap path. |
| C3 | Paths, universes, and the full standard environment, including SIMD, arbitrary-width integers, threads, futures, and effect handlers. | v1: runtime control, memory, and calls lower. SIMD, arbitrary-width integers, `f128`, `fin`, threads, TLS, channels, blocking, async and futures, cancellation, effect handlers and effect rows, recoverable `fail`, state regions, arena and stack scope, mutable views, runtime feature dispatch, niche layouts, fast-math, GC, exceptions and unwinding, core debug, collection forms, dynamic linking, component emission, and the board and AAPCS32 profile follow the v1 contracts in section 3.11. Every C3 feature is a v1 feature selected by its feature flag. | B0 is bootstrap-only after the downgrade and is not a general fallback for any C3 feature. A v1 feature is lowered by Coda or rejected with its feature or target error; it is not silently routed to B0 native. |

The C3 row matches every row of the feature coverage matrix in section 3.10.
No C3 feature is outside the matrix, and no matrix feature is outside v1.

The B0 fallback and the bootstrap-only status are in tension only before the
downgrade is complete. Before the downgrade, B0 native may remain the default
ordinary-program route and may serve the declared subset. After the downgrade,
B0 native is bootstrap-only; the fallback scope is the bootstrap chain and the
recorded transition window. Section 4.3 step 3 records this rule. A C3 program
that uses a v1 feature is lowered by Coda or rejected with its feature or
target error; it is not passed to B0 native.

## 3. Lowering contract: checked runtime terms to Wire v1

### 3.1 Single adapter and order

There is one Lyren-to-Coda adapter. It is the only place where checked Lyren
terms become Wire v1. The adapter follows the order in
[32-toolchain.md](../../../../lyren/.x/spec/32-toolchain.md):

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
- A tail call with an aggregate argument that requires a caller-owned
  temporary, or with a live owned span, registered callback, or explicit
  cleanup path, is rejected in v1 with V514 or V706 unless the temporary is
  moved into the callee's incoming area or copied into callee-owned storage
  and every release or revocation obligation is discharged before the tail
  call. A tail call is not a cleanup path. A stack argument that must move
  from the caller's incoming area to the callee's outgoing area follows the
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
  listed. The runtime maps each trap to observable termination with the same
  code on every target.
- A verifier rejection precedes execution and has no trace. A trap is an
  execution event with a code. The two are never reported as the same
  outcome.
- Divergence, a fuel stop, stack exhaustion, an engine limit, and a timeout
  are distinct. A fuel stop, stack exhaustion, or engine limit is
  inconclusive for mathematical divergence.
- The trap mapping covers division by zero (T1), signed division overflow
  and pointer arithmetic overflow and allocation size overflow (T2), shift
  range (T3), bounds (T4), alignment (T5), permission (T6), uninitialized
  (T7), invalid pointer (T8), null dereference (T9), double free (T10),
  invalid free (T11), invalid enum (T12), invalid conversion (T13), atomic
  violation (T14), sync violation (T15), MMIO fault (T16), external failure
  (T17), resource exhausted (T18), stack overflow (T19), fuel exhausted
  (T20), overlap (T21), invalid operation (T22), and invalid state (T23).
  The v1 feature and target-specific codes extend the same closed set: thread
  error (T24), channel error (T25), future error (T26), continuation error
  (T27), unhandled operation (T28), exception error (T29), invalid GC
  operation (T30), invalid region (T31), dynamic link error (T32), feature
  unavailable (T33), suspension limit (T34), operation limit (T35), board
  fault (T36), component ABI violation (T37), and range violation (T38).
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
by [ADR-064](../00-rationale/adr-ledger.md). Every row is a v1 feature with a
v1 design status, a feature flag, an implementation phase, a lowering
contract, and an acceptance test. The matrix has no separate deferred
category. A module that uses a feature declares its
`coda.v1.*` flag; a module that does not use a feature does not declare it.
Target profiles are selected by the target descriptor; the board profile
additionally uses `coda.v1.board`. The implementation phase names the roadmap
phase in
[implementation-roadmap.md](implementation-roadmap.md) that implements the
feature semantics or target backend.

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

### 3.11 Lowering contracts

The following contracts are the authoritative v1 lowering rules for the
features in section 3.10. They are referenced by the matrix and by the
Phase 5, Phase 6, and Phase 7 acceptance criteria. Every contract uses the v1
types, instructions, and effect rows defined for the feature and selects the
feature by its `coda.v1.*` flag. A module that uses a feature without
declaring the flag is rejected with V116. A backend that cannot implement a
declared target feature rejects the module with the target error. A source
construct that the adapter cannot represent is rejected with a lowering
error; it is not lowered to a different semantics.

**SIMD and vector.** The adapter emits the v1 vector and mask types, lane
operations, unaligned loads and stores, reductions, shuffles, and target
feature requirements of `coda.v1.simd`. It preserves the lane semantics, the
distinction between complete blocks and the fraction, mask operations such as
`splat`, `eq`, `select`, `count_true`, and `any`, reduction order, and
floating evaluation order. It does not reassociate a reduction, does not
contract an expression, and does not introduce an FMA unless the source names
one. The last element is not read past; a tail uses a masked or partial access
of the v1 feature. A target that lacks the required feature rejects the
module. The adapter does not scalarize the vector type.

**Arbitrary-width integers, `f128`, and `fin`.** The adapter emits v1
`int<N>` and `uint<N>` types with exact width, alignment, arithmetic,
conversion, literal, and ABI rules. It emits `f128` with its exact format and
rounding. It emits `fin<N>` with its range invariant, checked extension, and
ABI rule. It does not legalize a width to a closed width and does not store a
narrow value in a wider type. A conversion outside the defined set is
rejected. A width that exceeds the v1 representation limit is rejected.

**OS threads, TLS, channels, and blocking.** The adapter emits the v1 thread
instructions for creation, join, await, race, detach, channel send, receive,
capacity, and close, TLS access in address space 6, and blocking. It uses the
v1 thread model for thread lifetime, quiescence, state split and merge, and
memory order. TLS access requires a profile that provides address space 6; a
profile without it rejects the module. A thread handle is a v1 handle value
with its lifetime. A
blocking operation carries the v1 blocking effect row; `no_block` is recorded
and enforced. The reference interpreter models the declared thread semantics,
and an observation outside the model is `Inconclusive(unsupported_model)`. The
adapter does not lower a thread, TLS, channel, or blocking operation to an
external call as a substitute for the v1 feature.

**Async, futures, and cancellation.** The adapter emits the v1 suspend,
resume, poll, wake, and cancel instructions of `coda.v1.async`. A future is a
one-owner state machine. Construction evaluates and captures the strict
inputs. The body does not run before the first poll. Explicit submission is
the only way to create independently scheduled work. There is no implicit
stack or task allocation. Cancellation follows commit order. Destruction of an
unpolled future releases only its captures. A poll after consumption and a
stale wake that resurrects a completed task are rejected. The adapter does not
erase the async feature into an external call.

**Effect handlers, continuations, and effect rows.** The adapter emits the v1
handler and continuation types and instructions of `coda.v1.handlers`. A
handler is a v1 handler value until it is installed; installation uses the v1
handler instruction. A one-shot continuation is consumed at most once. A path
that does not resume the continuation discharges its cleanup obligations; a
second resume is rejected. General effect rows and effect-polymorphic functions
use `coda.v1.effect_rows`; the source row and the v1 row are both recorded. The
adapter does not erase a handler to a closure without the v1 handler feature.

**`fail` and `with attempt`.** The adapter emits the v1 `fail`, `try`, and
`catch` instructions and effect rows of `coda.v1.fail`. A recoverable
allocation uses the v1 allocator status contract; the core `alloc` instruction
remains the terminal T18 and T2 trap. A source failure that the program catches
is never a Coda trap. The source failure type and handler are recorded. Cleanup
runs on the failure path.

**`state r`.** The adapter emits the v1 per-region state token of
`coda.v1.state_regions` for an observable `state r`. A local region state that
cannot be observed outside the function is eliminated at the function boundary.
The region state token is not stored, duplicated, or dropped. State is
independent per thread. The source row and the v1 region row are both
recorded.

**Arena and stack lexical scope.** The adapter emits the v1 arena create,
select, and reset and stack save and restore of `coda.v1.arena`. A lexical
scope is represented by the v1 arena or stack scope, with explicit cleanup at
its exit. A reference that outlives its lexical scope is rejected by the
verifier. The adapter does not outline a scope to simulate the feature and does
not invent an observable release that the source does not have.

**Mutable borrowed FFI view.** A mutable borrowed FFI view is the v1 mutable
borrowed view of `coda.v1.mutable_views`, not a separate core type. The
binding record must state `writeable=true`. Without that field the callee must
not write. The ABI owner adds writeability to the binding contract, and this
integration references that field. A write through a view that is not
explicitly writable is rejected. The binding record digest is part of the
interface identity and cache key.

**Runtime target feature dispatch.** The adapter emits the v1 per-function
feature variants, feature ABI, and runtime feature check of
`coda.v1.feature_dispatch`. The module records the variants. A baseline
function uses only guaranteed features. A feature change is a cache miss. A
module does not mix feature variants without declaring the dispatch feature. A
feature check that selects a function for an unsupported feature is rejected.

**`unit` and `never`.** `unit` has no runtime value. A unit parameter or result
is absent from the runtime signature, a unit field is a zero-field aggregate or is erased, and a unit
payload is a zero-field variant. `never` does not return. A `never`-typed
expression lowers to a `diverge` path or an empty enum, and a function that
returns `never` does not return. The mapping is recorded in the layout
descriptor.

**Slice, vec, tuple, and array length.** The adapter emits the v1 first-class
slice, vec, and tuple forms of `coda.v1.collections`. A slice is a borrowed
view, a vec is an owned allocation with length and capacity, a tuple is a v1
tuple or a multi-result signature as the v1 type defines, and an array length
is checked against the v1 array limit. A length that cannot be represented is
rejected, not truncated. The ownership and drop rules of the v1 form are
preserved.

**Niche layouts and fast-math.** The adapter emits the v1 niche layout of
`coda.v1.niche` when a checked forbidden-encoding invariant, a live-value left
inverse, and disjoint alternative codes exist. A missing optional witness
selects the conservative tag-plus-payload layout. It does not assume a niche
layout exists without a checked invariant. The adapter emits the v1 fast-math
attribute or type of `coda.v1.fastmath`; a function without it uses strict
IEEE evaluation. No reassociation, contraction, or fusion is introduced
without the attribute.

**GC.** The adapter emits the v1 GC reference types, roots, write barriers,
and collection of `coda.v1.gc`. A rooted object is not collected. The write
barrier and collection contract are checked. A GC-managed reference is not a
source ownership token; source ownership remains a frontend obligation.

**Exception and unwinding.** The adapter emits the v1 exception types, throw,
catch, landing pads, cleanup, and unwinding ABI of `coda.v1.exceptions`. An
exception crosses only a prepared frame through the landing pad and unwinding
ABI. An exception across an unprepared frame is rejected. A trap remains
terminal and is not an exception.

**Core debug.** The adapter emits the v1 core debug information of
`coda.v1.debug` and its source-map correspondence. Debug data changes no
execution result, trap code, or memory state. Debug data is excluded from the
deployed image unless the profile permits it.

**Dynamic linking.** The adapter emits the v1 dynamic import, dynamic export,
loader, relocation, and symbol resolution of `coda.v1.dynamic`. The loader and
lifetime contract are explicit. A dynamic dependency in a freestanding image is
rejected. A dynamic relocation without an explicit contract is rejected.

**Component and WIT.** The adapter emits the v1 component target of
`coda.v1.component` with a version-locked WIT world and the Canonical ABI. The
component identity is the target descriptor digest plus the WIT world content
digest, the WIT world version, and the Canonical ABI revision. The component
backend emits the component; there is no silent fallback to Preview 1.

**Board, Thumb, and AAPCS32.** The adapter emits the v1 board target of
`coda.v1.board` with the board descriptor, startup, vector and interrupt
handling, memory ranges, raw flash image, and AAPCS32 return convention. The
target is selected by its target descriptor and the board feature. It is not
mapped onto an x86_64, AArch64, or Wasm profile.

**Mach-O and PE/COFF.** The adapter emits the v1 Mach-O and PE/COFF target
descriptors with the object format, symbol naming and decoration, relocation,
entry rules, `win64`, `pic`, `pie`, and the `small` code model. Target
profiles are selected by the target descriptor; they are not module feature
flags. A target that lacks a required feature rejects the module.

### 3.12 Effect-row mapping

The following table maps every Lyren 0.15 effect family to its v1
representation. The Coda effect set is an over-approximation of the runtime
operations in the lowered function. The v1 general effect rows of
`coda.v1.effect_rows` carry the source operation families that have no token
in the closed state and control set. The mapping does not replace the source
effect-row checking, which remains a frontend obligation. The lowering record
contains both the source row and the Coda declaration or general row.

| Lyren effect family | Coda v1 representation | Contract |
| --- | --- | --- |
| `alloc` | `alloc` state effect token | An allocation request consumes state and produces state. A recoverable allocation uses the v1 fail and allocator status contract; the core `alloc` remains the terminal T18 and T2 trap. |
| `dealloc` | `free` token for memory; `external` for a non-memory resource release | A memory release is `free`. A non-memory resource release is an external call with a release contract. The source resource kind is recorded. |
| load | `read` token | A load also declares `trap` because the instruction's Traps column is non-empty. |
| store | `write` token | A store also declares `trap`. |
| copy | `read` and `write` tokens | A copy reads a source and writes a destination. |
| fill | `write` token | A fill writes a destination. |
| free | `free` token | A memory free consumes the matching owner. |
| external | `external` token | An external call or an external boundary observation. |
| sync | `sync` token | A synchronization operation or a state split or merge. |
| atomic | `atomic` token | An atomic operation or fence. An atomic read-modify-write also declares `read` and `write`. |
| volatile | `volatile` token | A volatile operation. |
| mmio | `mmio` token | A memory-mapped device operation. |
| trace | `trace` token | An external trace event with an explicit trace contract. The adapter does not add `trace` to represent an unrelated source effect. |
| trap | `trap` control token | A terminal failure or an instruction whose Traps column is non-empty. |
| diverge | `diverge` control token | A nonreturning computation or a call to a function that declares `diverge`. |
| blocking | v1 general effect row `blocking` and the v1 blocking instruction | The source `blocking` row is recorded. `no_block` is a recorded obligation. The v1 thread and async features provide the blocking instruction and effect row. |
| async | v1 general effect row `async` and the v1 async instructions | The source `async` row is recorded. Suspend, resume, poll, wake, and cancel are v1 instructions of `coda.v1.async`. |
| fail | v1 `fail`, `try`, and `catch` instructions and effect row | A catchable failure is not a trap. The source failure type and handler are recorded. |
| `state r` | v1 region state token and region effect row | The source `state r` row is recorded. The token is per thread and is eliminated when local. |
| lazy | A closure or thunk value | The delayed computation is forced once. The source row is recorded. |
| handler | v1 handler and continuation types and instructions | The source `handler` row is recorded. A handler is a v1 value until it is installed. |
| future | v1 async and future instructions | The source `future` row is recorded. A future is a one-owner state machine. |
| cancellation | v1 cancel instruction and effect row | Cancellation follows commit order. The source `cancellation` row is recorded. |
| `fs.*` | `external` token with an import binding | The file operation is an external call with a binding contract. The source resource kind and failure type are recorded. |
| unsafe | No Coda token | `unsafe` is a source permission. It lowers to explicit checks or an external contract. Coda does not verify the source unsafe proof. |

An effect-polymorphic source function preserves its effect row through the v1
general effect rows. A source subtype relationship is absorbed by a wrapper.
Reverse weakening does not exist. A missing effect token is V624, and a
declared token that the memory or target profile does not allow is V625. A
source row that Coda cannot express is recorded as a declared obligation, not
dropped.

### 3.13 Translation validation and the adapter trust boundary

Coda translation validation targets the passes and the target lowering inside
Coda. It validates a Coda input against a Coda output. It does not validate
the Lyren-to-Coda adapter and does not prove that the adapter preserved the
source meaning.

The adapter has its own validation obligations:

- a differential comparison against the Lyren reference evaluator for the
  same source and inputs;
- an independent IR build that reproduces the same module from the same
  checked inputs;
- a proof or observation record that names the erased evidence, the retained
  obligations, the source effect row, the Coda declaration or general effect
  row, the target descriptor, the memory profile, the selected `coda.v1.*`
  feature flags, the layout revision, the resource contract, and the checker
  revision;
- an erasure check that confirms that no proof term, region, loan, or source
  type enters the module and that no retained computation is dropped;
- a feature check that confirms that every used construct declares its
  `coda.v1.*` feature flag and that the declared feature set is the closed v1
  set of ADR-064;
- a layout and ABI check against the binding record and the target descriptor;
- a source-level negative corpus for move, borrow, linearity, drop order,
  cleanup order, and effect-row obligations.

The Coda verifier checks the module it receives. It does not check source
ownership, borrowing, source linearity, drop order, nominal type identity, or
the source effect row. A Coda runtime trap such as T8, T10, or T11 is a
defense, not a source ownership proof. A source obligation that Coda cannot
check remains a frontend certificate, a declared assumption, or an explicit
runtime check. An assumption is not reported as a proof. The lowering record
states which category applies to each remaining obligation.

The exit criterion for "Coda is Lyren's IR and backend" therefore requires
both the Coda verifier evidence and the adapter validation evidence. A Coda
verifier acceptance alone does not establish that the source ownership,
borrowing, linearity, or effect row was preserved.

### 3.14 Build profiles and LTO

The v1 pass set is closed to eleven passes. LTO is a build and link layer, not
a twelfth pass. It selects a subset of the closed pass set and may import a
callee body from a summary. The full profile is an explicit request. A summary
read is recorded separately from a body dependency. The roots of reachability
are the entry, all exports, address-taken functions, function pointers, Wasm
table entries, external linkage symbols, and external registration roots. An
export, function pointer, or external root is preserved. The new v1 types and
instructions of Phases 6 and 7 are handled by the existing eleven passes; no
feature adds a pass unless a later ADR adds one.

The profiles are `dev`, `release`, `size`, and `full`. `dev` uses
function-local compilation and reachability and does not import another
unit's body. `release` uses a summary index and selected bodies with a
deterministic per-package work and growth budget. `size` prioritizes
reachability and byte savings with a deterministic per-package budget. `full`
uses every reachable body and is requested explicitly. A profile may select a
subset of the closed pass set but may not add a pass or change a pass's
semantics. A profile, its budget, the cost-model inputs, the summary identity,
and the summary-read and body-dependency records are part of the cache key.
The cache key also records the module declaration identity, the effect rows
and allowances, the resource contract, the feature variant set and dispatch
table, the GC, unwind, dynamic, debug, component, and board metadata
identities, and the ABI extension flags and `CABX` extension records. The
container kinds 1 through 14 and their section codecs are part of the key.
The exact profile table and the pass-interface fields are owned by the
roadmap Phase 5 and the pass-interface chapter.

## 4. B0 downgrade to bootstrap-only

### 4.1 Current and target state

The current default path for ordinary programs is the B0 native path: C0
compiles S0 to B0, and the native lowerer emits a static Linux x86-64 ELF.
The B0 path is a prototype with fixed 64-byte instruction slots, 1 MiB
memory, and 5,000,000,000 fuel. Coda currently emits Wasm v1 and has
sessions. No part of the Lyren compiler's own build passes through Coda, and
Coda is not the default native backend.

Design 17.1 assigns syntax, type checking, and ELF output to C0 and keeps the
Rust seed to the B0 executor. The B0 native lowerer in this checkout is the
separate B0 native path: it is a bootstrap and comparison route, not the Coda
backend and not the design 17.1 C0 ELF path. The repository currently uses the
two-step C0 to B0 to native route; the design 17.1 responsibility split is the
target and does not change Coda's role.

The target state is: B0 remains the bootstrap seed, the bootstrap path, and
the handoff path; Coda becomes the target main backend for ordinary programs
after bootstrap. The downgrade removes B0 native as the default
ordinary-program backend. It does not remove the B0 path, its verifier, its
tests, or its provenance. B0 remains separate from Coda.

### 4.2 Gate conditions before the default changes

The default changes only when all of these conditions hold:

1. Wire v1 is implemented through Phase 7: the complete v1 feature set of
   [ADR-064](../00-rationale/adr-ledger.md), the core, memory, effects,
   passes, translation validation, ELF64 x86-64 and AArch64, Wasm Core32,
   WASI Preview 1, Mach-O, PE/COFF, the board, Thumb, and AAPCS32 profile,
   the Wasm Component backend, and dynamic linking. The Phase 4 backend emits
   ELF64, Wasm Core32, and WASI Preview 1 and rejects component emission with
   V706; the Phase 7 backend emits the component and the board profile.
2. Coda independently demonstrates equivalent observables on shared
   programs: exit status, standard output, trap code, and divergence.
3. Coda's verifier accepts and rejects independently. It does not call the
   B0 verifier and does not reuse B0 limits as Coda limits.
4. Coda's target output is validated by the target validator and by Coda's
   translation validator. A freestanding image has no libc, CRT, dynamic
   loader, hidden initialization, or forbidden helper.
5. Cold, warm, and post-eviction builds of the same pinned inputs produce
   byte-identical artifacts.
6. The C0 subset lowers through issue #16, and issues #17, #75, and #76 are
   closed or have their required evidence. The C0 through C3 feature coverage
   matrix of section 2.1 is complete, and every C3 feature is a v1 feature
   implemented through its feature flag.
7. The B0 bootstrap chain still builds C0 and the seed executor. The separate
   B0 native path remains available for bootstrap and comparison. Coda is not
   required to build the bootstrap.
8. The documentation, tests, and CI record the new default and the retained
   B0 path. The sentence "The native B0 path is separate" remains true.

### 4.3 Migration steps

1. Add the Coda backend as an optional backend alongside B0. The default does
   not change.
2. Run the differential replay on the C0 examples, the corpus subset, and
   generated programs. Record every difference with the first differing
   observable. Rejection, unsupported input, trap, divergence, and resource
   exhaustion are separate outcomes.
3. Make Coda the default for a declared subset only after the gate holds.
   Keep B0 as the bootstrap path. Before the downgrade, B0 native may remain
   the default for the declared subset. After the downgrade, a v1 feature is
   lowered by Coda or rejected with its feature or target error; it is not
   routed silently to B0 native.
4. Update the toolchain chapter to say that B0 native is bootstrap-only and
   Coda is the target main backend for ordinary programs, while preserving
   the separate-path statement. The update is a status change, not a semantic
   merge.
5. Record the first generation and the expected representation changes for
   every stage, as issue #14 requires.
6. Remove B0 native from the ordinary default only after the evidence is
   published. Keep the B0 code, tests, and provenance. Do not delete the B0
   path as part of the default change.

### 4.4 Rollback

The default can revert to B0 if the Coda equivalence evidence is withdrawn or
if a Coda defect is found. Coda remains available as an optional backend. The
bootstrap chain never depends on Coda. No B0 seed, B0 test, or B0 output is
rewritten by a Coda operation.

### 4.5 Risks

- The default may switch before the observable equivalence is complete.
- A hidden B0 dependency may remain in C0, the driver, or the test harness.
- The B0 and Coda trap reporting may differ without an explicit comparison.
- The B0 Wasm contract (imports and `run`) and the Coda Wasm contract
  (exported functions, no host imports) may be confused.
- The Coda tools are built by the B0 bootstrap; an implementation dependency
  may be mistaken for an IR dependency.
- The separate B0 native path and the design 17.1 C0 ELF responsibility may be
  conflated, and the B0 fallback may be used after the downgrade as if B0
  native were still a general ordinary-program backend.

## 5. Self-hosting and reproducibility

### 5.1 Lyren self-host stages

C0 has a reproducible fixed point: two rebuilds agree with the checked-in
image. C1, C2, and C3 each build with their predecessor and meet the
distribution contract. At each transition, pin the source, toolchain, target,
options, and dependencies. Compare successive binaries, interfaces, and
observations. Record expected representation changes and the first
generation where they occur. Preserve the original image audit even when
later builds agree. Retire the Rust reference only with a reproducible
starting artifact and documented provenance.

The first C0 image came from a temporary Rust transcription. Byte equality
demonstrates repeatability, not the correctness of the first translation.
The independent reconstruction and review of that image is issue #8. The
replacement of the host seed with a reproducible Lyren image is issue #29.
The comparison of successive compiler generations is issue #14.

Design 17.1 keeps the Rust seed to the B0 executor and gives C0 the
responsibility for syntax, type checking, and ELF output. The checked-in B0
image is the readable seed instruction sequence. The B0 native lowerer is the
separate B0 native path, not the C0 ELF path. The first C0 image provenance is
recorded as a deviation from a hand translation of the B0 seed, and issue #8
is the independent audit. The fixed point is reproducibility evidence, not
correctness evidence.

### 5.2 Building with the Coda backend

The Coda tools are written in Lyren. Issue #26 moved standalone Coda and its
tools to Lyren. That is an implementation-language fact, not a statement
that B0 is the Coda IR.

Coda has no self-host of its own. It does not read Lyren source, so it cannot
compile the Lyren programs that implement it. In every stage below the Lyren
compiler does the compiling; only the backend it uses changes:

1. Stage A: the Lyren compiler builds itself inside `lyren/`, and builds the
   Coda tools, through C0 and B0. Neither build passes through Coda. This is
   the current state.
2. Stage B: the Lyren compiler handles enough syntax, as the
   [entry condition](implementation-roadmap.md#11-entry-condition-for-wire-v1)
   requires. Wire v1 is implemented in Lyren and still built through the
   existing path.
3. Stage C: the Lyren compiler gains the issue #16 adapter and can select Coda
   as its backend, starting with the C0 subset. It rebuilds the Coda tools
   with that backend. The observable behavior of the result is compared with
   the Stage B build.
4. Stage D: C1, C2, and C3 runtime terms lower to Coda. The Lyren compiler
   builds itself with the Coda backend, and successive generations are
   compared. The path without Coda stays buildable.

Each stage records the erased evidence, the remaining Coda obligations, the
target descriptor, the memory profile, the feature set, the layout revision,
the resource contracts, and the checker revision. Each stage compares its
output with the previous stage and with the reference evaluator. The first
Lyren compiler image and the first Coda tool images produced through the Coda
backend are audited independently.

Stage D follows the complete v1 feature coverage matrix of section 2.1. Every
C3 feature is a v1 feature and follows section 3.11. The C3 self-build
closes after the Phase 6 feature semantics and the Phase 7 target profiles are
complete. The B0 native path remains separate throughout.

### 5.3 Fixed point is not correctness

[33-build.md](../../../../lyren/.x/spec/33-build.md) states: "A fixed point
checks reproducibility, not correctness." A byte-identical rebuild can
reproduce a shared error. A fixed point cannot verify the translating
program. A fixed point reached through the Coda backend is therefore reported
as reproducibility evidence only. Correctness evidence is the independent
verifier, the reference interpreter, the differential tests, the negative
cases, the target validators, the ABI peer runs, and the independent audit of
the first image. A successful self-build does not close issue #8, issue #29,
or issue #14.

The bootstrap chain remains independent of Coda. Coda does not become the
seed. The bootstrap does not require the full evaluator. The dedicated
configuration reader is retired only after both self-builds agree and the
acceptance suite passes. Building with the Coda backend does not change that
rule.

## 6. Resolving issues #16, #17, #75, and #76

### 6.1 Dependency order

The closure order is:

1. #17 core: typed control flow, calls, traps, and versioning.
2. #17 memory: memory operations, state tokens, effects, and atomics.
3. #75 target descriptor and layout parts: pointer spaces, target layouts,
   calling conventions, and field layout.
4. #75 completion: external ABI, Wasm Core, WASI Preview 1, the component
   target profile and identity, and the Phase 7 Mach-O, PE/COFF, board,
   component, and dynamic-linking targets.
5. #76: artifact compatibility, cache eviction, version negotiation, and
   identity.
6. #16: lowering of checked runtime terms, starting with the C0 subset and
   extending through C1, C2, and C3 and every v1 feature of
   [ADR-064](../00-rationale/adr-ledger.md).

Issue #16 cannot close before #17 and #75. A lowering target without control
flow, memory, and target layout cannot represent the runtime terms that
remain after erasure. Issue #76 cannot close before #17 versioning and #75
target identity. Issue #16's full closure also requires the C1, C2, and C3
runtime terms of issues #10, #11, #12, and #13 and the v1 feature semantics of
Phases 6 and 7.

### 6.2 Issue #17

Acceptance: typed control flow, calls, and memory operations are defined;
invalid joins, bounds, and signatures are rejected; valid modules are
compared with reference execution. The issue title uses the legacy name
Plectra. The body references `docs/design.md` and `src/bootstrap/README.md`,
which are not present in the current checkout. The current locations are
`lyren/.x/spec/` and `lyren/bootstrap/`.

Procedure:

1. Implement the v1 core reader, writer, verifier, and interpreter.
2. Implement the memory, state, effect, atomic, and sync extension.
3. Reject invalid joins, bounds, signatures, state uses, and target
   operations with the V and T codes.
4. Compare valid modules with the reference interpreter and, in Phase 4,
   with the Wasm and native targets.
5. Keep the v0 path unchanged. Keep the B0 path separate.
6. Close the issue with the evidence and the commit that lands it. Use the
   name Coda in the commit, PR, and new documents. Do not reopen the issue
   for a rename.

### 6.3 Issue #75

Acceptance: field layout notation, pointer spaces, bit validity, symbol
naming, calling conventions, ownership of variable-size values, failure
across boundaries, and Wasm Core versus Component/WASI profiles are
specified. Round-trip scalars and a padded record; reject an ABI mismatch and
a wrong address space.

The development profile landed in commit `9df2924`. The first implementation
target is the same `ly_change` signature in both directions. System V AMD64
passes an 8-byte header in registers; AAPCS32 uses an indirect return. Peer
headers and manifests are generated from the same checked binding. The C17
and C++20 reference pairs pass 12 combinations: O0, Os, and O2, each in both
roles. An incorrect return is detected. The S0 board arithmetic model is
`1001001001000`. The 28 ABI scenarios and 17 freestanding scenarios are
specification oracles; section 6.3.1 assigns them to the Phase 4 and Phase 7
v1 targets. The AAPCS32 evidence is a v1 board-profile oracle, and `thumbv7m`
is a v1 target. Lyren lowering, Rust and Zig peer runs, Wasm adapters, and
actual board boot, interrupt, and size evidence remain open and are Phase 7
evidence.

#### 6.3.1 Coda v1 target scope and Lyren target keys

Coda v1 has the complete target set of
[ADR-064](../00-rationale/adr-ledger.md) and
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md) section 3:
`x86_64-unknown-linux-gnu`, `aarch64-unknown-linux-gnu`,
`x86_64-unknown-none`, `aarch64-unknown-none`,
`wasm32-unknown-unknown`, `wasm32-wasi`, `wasm32-component`,
`x86_64-apple-darwin`, `aarch64-apple-darwin`,
`x86_64-pc-windows-msvc`, `aarch64-pc-windows-msvc`, and
`thumbv7m-unknown-none-eabi`. The architecture axis is x86_64, AArch64, Wasm,
and Thumb. The object formats are ELF64, Wasm, Mach-O, PE/COFF, and the raw flash
image of the board profile. The board, Thumb, and AAPCS32 profile is a v1
target implemented in Phase 7; it is not mapped onto an x86_64, AArch64, or
Wasm profile. A module that names a triple outside the complete v1 table is
rejected with V700.

The Lyren specification defines two target keys in
[35-abi.md](../../../../lyren/.x/spec/35-abi.md) and
[01-profile.md](../../../../lyren/.x/spec/01-profile.md):
`x86_64-linux-none` and `thumbv7m-none-eabi`. The mapping to Coda v1 is:

| Lyren target key | Coda v1 triple | v1 status | Boundary |
| --- | --- | --- | --- |
| `x86_64-linux-none` | `x86_64-unknown-none` | supported, Phase 4 | The Lyren `none` environment means no libc or CRT. Coda v1 has no `x86_64-unknown-linux-none` triple; `x86_64-unknown-none` is the freestanding x86_64 profile. Direct Linux kernel services remain an explicit external binding, not ambient libc or CRT. |
| `thumbv7m-none-eabi` | `thumbv7m-unknown-none-eabi` | supported, Phase 7 | The board/AAPCS32 profile is a v1 target selected by the target descriptor and `coda.v1.board`. The board descriptor, board startup, vector and interrupt handling, memory ranges, and raw flash image are required. |

The remaining Coda v1 triples (`x86_64-unknown-linux-gnu`,
`aarch64-unknown-linux-gnu`, `aarch64-unknown-none`,
`wasm32-unknown-unknown`, `wasm32-wasi`, `wasm32-component`,
`x86_64-apple-darwin`, `aarch64-apple-darwin`, `x86_64-pc-windows-msvc`, and
`aarch64-pc-windows-msvc`) have no Lyren target key in the current
specification. They remain Coda targets for other front ends; the adapter does
not infer them from a Lyren binding.

The 28 ABI scenarios and 17 freestanding scenarios of issue #75 are
specification oracles. Coda v1 owns all of them: Phase 4 owns the ELF64 and
Wasm part, and Phase 7 owns the board, AAPCS32, and component part.

- Coda v1 ABI scenarios: `abi_record`, `abi_layout`, `abi_padding`,
  `abi_bad_bool`, `abi_length`, `abi_empty`, `abi_owner`, `abi_release`,
  `abi_callback`, `abi_throw`, `abi_panic`, `abi_zig`, `abi_cpp`,
  `abi_wasm`, `abi_grow`, `abi_wit`, `abi_version`, `abi_status`,
  `abi_quiesce`, `abi_lto`, `abi_excluded`, `abi_mismatch`, `abi_archive`,
  and `abi_reg`. The peer-language and boundary-record cases among these are
  checked by the binding contract and the Lyren boundary contract; the Coda
  verifier and target validator check the target descriptor, layout,
  calling convention, address space, and Wasm profile.
- Board/AAPCS32 ABI scenarios: `abi_sret`, `abi_target`,
  `abi_pointer`, and `abi_overflow`. They require the AAPCS32 return
  convention or the board memory map and are Phase 7 v1 evidence.
- Coda v1 freestanding scenarios: `freestanding_alloc`, `freestanding_libc`,
  `freestanding_probe`, `freestanding_heap`, `freestanding_trap`,
  `freestanding_tls`, and `freestanding_atomic`. They run on the two
  freestanding v1 targets, `x86_64-unknown-none` and
  `aarch64-unknown-none`.
- Board freestanding scenarios: `freestanding_board`,
  `freestanding_over`, `freestanding_bss`, `freestanding_sp`,
  `freestanding_thumb`, `freestanding_init`, `freestanding_stack`,
  `freestanding_irq`, `freestanding_gc`, and `freestanding_size`. They
  require the board descriptor, board startup, vector table, interrupt
  handling, or raw flash image and are Phase 7 v1 evidence.

The `wasm32-component` target is a v1 target. The v1 component identity is the
target descriptor digest plus the WIT world content digest, the WIT world
version, and the Canonical ABI revision. The Phase 4 backend rejects component
emission with V706; the Phase 7 backend emits a component from version-locked
WIT worlds and the Canonical ABI. There is no silent fallback from the
component profile to Preview 1.

Procedure:

1. Implement the target descriptor fields and the complete target set of
   section 6.3.1.
2. Implement address spaces, pointer spaces, calling conventions including
   `win64` and AAPCS32, field layout, symbol naming, ownership of
   variable-size values, failure across boundaries, and the `pic`, `pie`, and
   `small` code model rules.
3. Implement the Wasm Core and WASI Preview 1 backends, the component target
   profile and identity, and the Phase 4 component rejection with V706.
   Implement the Phase 7 component backend, Mach-O, PE/COFF, the board
   profile, and dynamic linking. There is no silent fallback.
4. Run all 28 ABI scenarios and 17 freestanding scenarios across the v1 target
   set; Phase 4 runs the ELF64 and Wasm part and Phase 7 runs the board,
   AAPCS32, and component part.
5. Run the C17 and C++20 reference pairs in the 12 combinations.
6. Run the `ly_change` signature in both directions.
7. Run the Rust and Zig peer fixtures and the Wasm adapters.
8. Run the board boot, interrupt, and size checks as Phase 7 v1 evidence.
9. Close issue #75 with the complete target-descriptor, ABI, backend,
   component, and board evidence.

### 6.4 Issue #76

Acceptance: required and optional sections, version negotiation, identity and
invalidation keys, atomic publication, limits, leases, eviction order, and
edition support and migration are specified. Tests cover cold and warm
builds, changed proofs, negative lookups, inlining, unknown sections,
truncation, mixed versions, concurrent readers, and a tight disk budget.

The issue body says "Plectra wire format" and references `docs/book/` and
`spec/index.json`. The current locations are `lyren/.x/spec/` and the book
at `lyren/.x/book/`. The container is LYRA 1.0: a 48-byte header, 1 through
4,096 sections, 64-byte entries, kinds 1 through 14, a 256 MiB section cap, a
1 GiB file cap, and a default 512 MiB per-workspace budget. Compiler
generation, source edition, package version, target ABI, and the Wire format
are independent axes.

Procedure:

1. Implement the independent version axes and the v1 feature set.
2. Implement the container reader and writer, the required kind 1 section,
   the optional kinds, the strictly increasing kind order, contiguous
   payloads, and digest verification before decoding.
3. Implement the cache key, invalidation, leases, eviction order, atomic
   publication, and the generation check.
4. Implement the cold, warm, and post-eviction comparison.
5. Implement the negative cases: bad digest, missing required section,
   reserved bit, unknown required kind, unknown optional kind, truncation,
   mixed versions, concurrent readers, and a tight disk budget.
6. Close the issue with the container, cache, and session evidence.

### 6.5 Issue #16

Acceptance: erase only proven irrelevant terms, compute layouts, lower
through a single adapter, compare execution with a reference evaluator, and
preserve independent IR builds. Report reproducible boundary cases and
remaining gaps.

Procedure:

1. Start after the
   [entry condition](implementation-roadmap.md#11-entry-condition-for-wire-v1)
   and the #17 and #75 dependencies hold. Lower the C0 subset first: u32,
   bool, bytes, products, nominal sums, local bindings, unsigned operations,
   exhaustive bool and nominal matches, and tail self calls.
2. Erase only proven irrelevant evidence. Keep transparent computation where
   conversion reads it. Specialize known dictionaries.
3. Compute layouts for the target and reject an unrepresentable layout with
   an explicit lowering error.
4. Lower runtime values, explicit cleanup paths, and closures.
5. Lower effects to the v1 effect rows and state token, traps to the closed
   trap set, and resource contracts to the Coda resource fields.
6. Run the Coda verifier. Run the Lyren reference evaluator. Compare the
   observables. Preserve independent IR builds.
7. Extend to C1 modules, polymorphism, and borrowing; C2 effects, dependent
   elaboration, and the independent evidence checker; C3 paths, universes,
   and the remaining language. Lower every v1 feature of
   [ADR-064](../00-rationale/adr-ledger.md) through its `coda.v1.*` feature
   flag and the v1 types, instructions, and effect rows of section 3.11.
8. Report boundary cases and remaining gaps. Close the issue with the
   lowering record, the differential results, and the remaining-gap list.

## 7. Naming: Coda and Plectra

The repository renamed `plectra/` to `coda/` in commit `1ca47c67`. The
current name is Coda. Plectra is the legacy name.

### 7.1 Where the legacy name remains

- Issue #16 and issue #17 titles use the word Plectra.
- Issue #76's body uses "Plectra wire format".
- The generated book `lyren/.x/book/language-design.html` contains the word
  Plectra in its text and tables.
- Some remote branch names use Plectra. They are merged history.
- Old issue bodies reference `docs/design.md`, `docs/book/`, and
  `spec/index.json`. The current locations are `lyren/.x/spec/`,
  `lyren/.x/book/`, and `lyren/.x/spec/index.json`.

### 7.2 Handling rules

1. All new specification text, code, tests, commits, PRs, module names, tool
   names, and diagnostics use Coda.
2. A document may cite Plectra only when it cites a historical issue, commit,
   or generated page. The citation identifies the rename and does not
   introduce a second current name.
3. Issue #16, #17, and #76 are cited by number. When their titles are quoted,
   the quote is marked as the legacy title. The issue number and history are
   preserved.
4. A maintainer may update an issue title to replace the project name and may
   update stale paths to the current locations. The update changes the
   project name and the paths, preserves the issue number and history, and
   does not close or reopen the issue. It is not a prerequisite for landing
   code.
5. No Wire v1 header, type, feature, opcode, attribute, error code, or
   diagnostic depends on the old name. There is no compatibility alias in
   Wire. A rename does not justify a Wire major-version change.
6. New branches use Coda. Historical Plectra branch names are not reused.
7. The generated book is regenerated or corrected under issue #34. A stale
   generated page is not the current contract.
8. "Coda v1" is shorthand for the Wire v1 intermediate representation. It is
   not the WebAssembly binary version. "Wasm v1" is the WebAssembly binary
   version. The two names are kept distinct.
9. Design book section 18.3 describes the historical Plectra v0 prototype:
   `src/ir`, `node cli.mjs`, version 0 JSON, and a full scan on an unchanged
   input. It is not the current Coda contract. The normative Coda v0 and v1
   specification is `coda/.x/spec/`. The current entry points and
   measurements are recorded there and in the Coda README.

## 8. Consistency with 32-toolchain.md

[32-toolchain.md](../../../../lyren/.x/spec/32-toolchain.md) says:

> Check names, types, evidence, usage, effects and lifetime obligations
> before erasure. Keep transparent computation available where conversion
> reads it. Erase irrelevant evidence and specialize known dictionaries.
> Lower runtime values, explicit cleanup paths and closures into an
> independently verifiable IR. Other language front ends must be able to use
> Coda without a Lyren installation or Lyren proof terms. Learn from LLVM,
> MLIR and Cranelift without requiring any of them to build or run.

> Wire v0 has a closed schema, one block, i32 values, earlier operands,
> checked call arity and a single result. Verify before emission. Retain
> exports and reachable callees. Cache Wasm fragments with resolved call
> indices because dead function removal can renumber a live call. Failed
> session updates preserve the published state. Check both the ordinary and
> RPN inputs. Future control flow, memory, target lowering and pass
> interfaces require explicit verification and versioning. The native B0
> path is separate.

This integration plan is consistent with every sentence:

- Names, types, evidence, usage, effects, and lifetime obligations are checked
  before erasure. The adapter is the single translation layer.
- Transparent computation stays where conversion reads it. Irrelevant
  evidence is erased. Known dictionaries are specialized.
- Runtime values, explicit cleanup paths, and closures lower to Wire v1.
  Coda is independently verifiable.
- Coda is usable without a Lyren installation or Lyren proof terms.
- LLVM, MLIR, and Cranelift are not build or run dependencies.
- Wire v0 is unchanged. Its reader, P codes, offsets, limits, and Wasm output
  are frozen.
- Control flow, memory, target lowering, and pass interfaces have explicit
  verification and versioning in Phases 1 through 4. The v1 features of
  [ADR-064](../00-rationale/adr-ledger.md) have explicit verification and
  versioning in Phases 6 and 7.
- The native B0 path is separate. B0 is the bootstrap path. Coda is the target
  main backend for ordinary programs. The downgrade makes B0 bootstrap-only;
  it does not merge B0 and Coda.

The plan does not require a semantic edit to the toolchain chapter. It
requires a status update when the B0 downgrade gate passes: B0 native is
bootstrap-only, and Coda is the target main backend for ordinary programs.
The update keeps the separate-path sentence and adds the bootstrap-only
status. It also corrects the S0 revision from 6 to 7, which is a stale fact
in that chapter and is not a change to this plan.

## 9. Validation plan

The integration is validated at ten layers:

1. **Coda verifier.** Positive and negative V-code cases. A verifier
   rejection precedes execution and has no trace. The v0 reader emits only P
   codes and the v1 verifier emits only V codes. The verifier does not check
   source ownership, borrowing, linearity, or the source effect row; see
   section 3.13.
2. **Reference interpreter.** Fuel, traps, divergence, inconclusive
   execution, and memory state. The fuel model charges one unit before each
   transition, including return, and entry setup costs zero. The completed
   v1 reference interpreter models the declared thread and async semantics;
   an observation outside the model is `Inconclusive(unsupported_model)`.
3. **Lowering differential.** The Lyren reference evaluator and the Coda
   interpreter are compared on the same source and inputs for normal result,
   trap, divergence, and resource exhaustion. Unsupported input is separate.
   A thread or future program whose observation depends on interthread
   visibility is compared with the explicit v1 runtime model or reported as
   `Inconclusive(unsupported_model)`; the single-threaded reference
   interpreter is not that oracle before the v1 thread model lands. The
   adapter validation obligations of section 3.13 are part of this layer.
4. **Target validation.** The Wasm validator and Wasmtime execution for Wasm.
   ELF headers, load ranges, static linking, freestanding dependencies,
   undefined symbols, and forbidden libraries for ELF. The native executable
   is run and its exit status, output, trap, and divergence are compared.
   Mach-O, PE/COFF, the board profile, the component target, and dynamic
   linking are validated by their target validators in Phase 7.
5. **ABI and freestanding.** Coda v1 runs all 28 ABI scenarios and 17
   freestanding scenarios of section 6.3.1 on the complete v1 target set, the
   C17 and C++20 reference pairs in 12 combinations, the `ly_change` signature
   in both directions, the Rust and Zig peer fixtures, and the Wasm adapters.
   The 4 board/AAPCS32 ABI scenarios, the 10 board freestanding scenarios, and
   the board boot, interrupt, and size checks are Phase 7 v1 evidence. A
   mutable borrowed FFI view is tested for explicit writeability; a write
   through a view without `writeable=true` is rejected.
6. **Pass validation.** Every rewrite has a proof record. The independent
   validator recomputes the obligation from both bodies. The simulation
   relation preserves the entry ABI, returns, externally observable memory,
   traps, calls, volatile and device events, and divergence. Internal origins
   are matched up to a lifetime-preserving injection. The stutter measure
   decreases. LTO is validated at the build and link layer; the closed pass
   set remains eleven, and a summary read is recorded separately from a body
   dependency.
7. **Reproducibility.** Cold, warm, and post-eviction builds agree. Pinned
   inputs, two distinct paths, and different worker counts are used. The
   fixed point is reported as reproducibility, not correctness.
8. **Self-host generations.** Binaries, public types, and test results are
   compared across generations under pinned inputs. The first generation of a
   representation change is recorded. The first image is audited
   independently.
9. **Corpus integrity.** The 94 v0 cases, the 47 native cases, and the 14
   semantics rows keep their expectations. New v1 cases record the rule
   identity, path, digest, mode, target descriptor, memory profile, feature
   set, expected outcome, diagnostic code, offset, fuel budget, and artifact
   identity. The coverage denominator includes unsupported cases. Every row
   of the feature coverage matrix of section 3.10 is covered.
10. **Artifact and session trust.** A malformed container, a bad digest, a
    missing required section, an unknown required kind, an unknown optional
    kind, truncation, mixed versions, concurrent readers, and a tight disk
    budget are tested. A failed update preserves the published state. A
    remote cache is not trusted by default. A proof term, package index,
    compiler state, or debug sidecar does not enter the executable.

The exit criterion for "Coda is Lyren's IR and backend" is: the C0 subset
lowers end to end and matches the B0 path and the reference evaluator; the
C1, C2, and C3 runtime terms lower; every v1 feature of
[ADR-064](../00-rationale/adr-ledger.md) is implemented through its
`coda.v1.*` flag and lowering contract; the target backends are validated;
the session and artifact contracts are implemented; the self-host generations
are recorded; the B0 downgrade gate passes; and the independent audit and
seed provenance are complete. A fixed point alone does not satisfy the exit
criterion.

## 10. Risks and rollback

The integration risks are:

1. A lowering erases a retained branch, representation, effect, or cleanup.
2. A proof term, evidence term, region, loan, or universe leaks into the
   executable IR.
3. A niche layout is assumed instead of represented or rejected.
4. The trap effect rule is applied to explicit traps but not to implicit
   instruction traps.
5. The Lyren memory model is weakened when mapped to a Coda memory profile.
6. The Coda verifier and the Lyren evidence checker are conflated.
7. B0 and Coda are merged into one verifier or one IR.
8. The bootstrap depends on Coda, or the default switches before equivalence.
9. A Lyren self-host fixed point is reported as correctness.
10. The legacy name or a stale path is treated as the current contract.
11. A v1 feature is lowered to a different construct that changes its
    semantics, or is used without its `coda.v1.*` feature flag.
12. The Coda verifier acceptance is treated as a source ownership, borrowing,
    linearity, or effect-row proof.
13. A thread-dependent run is reported as a pass, a trap, or a divergence
    instead of the declared model outcome or `Inconclusive(unsupported_model)`.
14. An LTO summary read is confused with a body dependency, or a profile
    silently selects a pass outside the closed set.
15. The separate B0 native path, the design 17.1 C0 ELF responsibility, and the
    Coda backend are conflated.
16. The Coda effect set is treated as a replacement for source effect-row
    checking.
17. A feature is scalarized, legalized, externalized, or erased instead of
    using its v1 type, instruction, or effect row.
18. An exception, suspension, or cancellation crosses an unprepared frame.
19. A niche invariant or a fast-math contract is applied without a checked
    witness or a declared attribute.
20. A component or board target is emitted without its WIT world, board
    descriptor, or target descriptor, or a feature variant is mixed without
    `coda.v1.feature_dispatch`.

The rollback rules are:

1. Keep the B0 native path buildable and tested. The default can revert to
   B0.
2. Keep Wire v0 and its reader, diagnostics, limits, and Wasm output
   unchanged.
3. Put every Coda feature behind an explicit version and feature flag. Reject
   unknown versions, features, types, opcodes, attributes, error codes, trap
   codes, targets, and address spaces.
4. Retain the last checked body after an optional failed validation. Block
   publication after a required failed validation.
5. Preserve the published session state after a failed update.
6. Never silently fall back from one target, profile, or format to another.
7. Never rewrite a v0 cache entry, a v0 byte, a B0 seed, or a B0 test from a
   Coda operation.
8. Keep proof terms, package indexes, compiler state, and debug sidecars out
   of the executable.
9. Record the first generation and the expected representation change for
   every migration.
10. Report a fixed point as reproducibility. Correctness requires the
    independent verifier, reference interpreter, differential tests,
    negative cases, target validators, ABI peers, and first-image audit.
11. Keep the v1 feature set closed and complete. Every declared feature is
    selected by its `coda.v1.*` feature flag and is implemented by a reader,
    verifier, or backend that declares it. A feature that a build does not
    implement is rejected with the feature error, not lowered to a different
    construct.
12. Keep the adapter validation boundary separate from the Coda verifier
    boundary, and keep the Coda effect set an over-approximation of runtime
    operations.
13. Keep B0 native, the B0 seed executor, the design 17.1 C0 ELF
    responsibility, and the Coda backend as distinct contracts.
