# Coda Wire v1 Architecture Decision Records · 9

[← 35-decisions-08](35-decisions-08.md) · [Contents](README.md) · [35-decisions-10 →](35-decisions-10.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 9 of 10

## ADR-064: Wire v1 is the complete Lyren 0.15 target; no required feature is deferred to a later wire version

**Status:** Superseded by ADR-075 as a condition for the main backend. The
feature designs remain.

**Context:** The earlier v1 draft treated Wire v1 as a small closed core and
placed SIMD, arbitrary-width integers, exception handling, async and
coroutine intrinsics, effect handlers and continuations, thread creation,
join, channels, TLS, blocking, garbage-collected references, dynamic linking,
niche layouts, core debug information, Mach-O, PE/COFF, board and AAPCS32
targets, and Wasm Component in a later wire version or in a lowering contract.
The Lyren 0.15 design and the review show that these are not optional extras
for a language whose goals include systems programming, Rust-like performance,
structured concurrency, tracked effects, and portability. A v1 that cannot
represent them is not a complete lowering target for Lyren 0.15. The earlier
minimal v1 was a local design draft with no implementation, so there is no
compatibility obligation to preserve it.

**Decision:** Wire v1 is the complete Lyren 0.15 target. The following are v1
features, selected by `coda.v1.*` feature flags and part of the closed v1
feature set:

- SIMD and vector types, masks, lane operations, unaligned accesses,
  reductions, shuffles, target feature requirements, and strict lane
  semantics (`coda.v1.simd`);
- arbitrary-width signed and unsigned integers, `f128`, and `fin`/range
  types with exact layout, arithmetic, conversion, and ABI rules
  (`coda.v1.wideint`, `coda.v1.f128`, `coda.v1.fin`);
- exception handling and unwinding, including landing pads, cleanup, and
  the unwinding ABI (`coda.v1.exceptions`);
- async and coroutine intrinsics, suspension, resumption, wake,
  cancellation, and blocking (`coda.v1.async`, `coda.v1.threads`);
- effect handlers, one-shot continuations, and general effect rows with
  effect polymorphism (`coda.v1.handlers`, `coda.v1.effect_rows`);
- thread creation, join, await, race, detach, channels, and TLS address
  space 6 (`coda.v1.threads`, `coda.v1.channels`, `coda.v1.tls`);
- garbage-collected references, roots, write barriers, and collection
  (`coda.v1.gc`);
- dynamic linking, dynamic symbol resolution, relocation, and loader
  rules (`coda.v1.dynamic`);
- niche layouts and fast-math attributes (`coda.v1.niche`,
  `coda.v1.fastmath`);
- core debug information in the wire format and debug/source-map
  correspondence (`coda.v1.debug`);
- Mach-O, PE/COFF, board, Thumb, and AAPCS32 target profiles
  (`coda.v1.board` for board profiles);
- Wasm Component and WIT/Canonical ABI emission (`coda.v1.component`);
- mutable borrowed views, runtime target feature dispatch, fail/with
  attempt, state regions, arena/stack lexical scopes, and slice/vec/tuple
  forms (`coda.v1.mutable_views`, `coda.v1.feature_dispatch`,
  `coda.v1.fail`, `coda.v1.state_regions`, `coda.v1.arena`,
  `coda.v1.collections`).

The closed v1 feature set has exactly these 30 flags: `coda.v1.core`,
`coda.v1.memory`, `coda.v1.atomics`, `coda.v1.sync`, `coda.v1.cert`,
`coda.v1.fnptr`, `coda.v1.simd`, `coda.v1.wideint`, `coda.v1.f128`,
`coda.v1.fin`, `coda.v1.threads`, `coda.v1.tls`, `coda.v1.channels`,
`coda.v1.async`, `coda.v1.handlers`, `coda.v1.effect_rows`, `coda.v1.fail`,
`coda.v1.state_regions`, `coda.v1.arena`, `coda.v1.mutable_views`,
`coda.v1.feature_dispatch`, `coda.v1.gc`, `coda.v1.exceptions`,
`coda.v1.niche`, `coda.v1.fastmath`, `coda.v1.debug`,
`coda.v1.collections`, `coda.v1.dynamic`, `coda.v1.component`, and
`coda.v1.board`. Feature implications and required-when conditions are in
MASTER-LEDGER section 15.

The v1 feature set is closed and complete. A reader must understand every
declared feature; an unknown feature is rejected. A module that does not use
a feature does not declare it. The v1 wire version remains major 1, minor 0
because this is the complete v1 design; the earlier minimal v1 draft is
superseded before implementation. Wire v0 remains frozen. The closed
eleven-pass pipeline remains; new types and instructions are handled by the
existing passes unless a later ADR adds a pass. The implementation roadmap
orders implementation work; it is not a wire-version deferral.

This ADR supersedes ADR-007, ADR-009, ADR-029, ADR-030, ADR-031, ADR-047,
ADR-049, ADR-052, ADR-058, and ADR-060. The decisions in ADR-001, ADR-002, ADR-015,
ADR-023, ADR-035, ADR-043, ADR-044, ADR-045, ADR-046, ADR-048, ADR-050,
ADR-051, ADR-053, ADR-054, ADR-055, ADR-056, ADR-057, ADR-059, ADR-061,
ADR-062, and ADR-063 remain in force except where this ADR replaces a
feature-specific restriction.

**Rationale:** A lowering target is judged by the programs it can represent,
not only by the programs it rejects. Lyren 0.15 uses SIMD, arbitrary-width
integers, threads, async, handlers, fail, state regions, arenas, mutable
views, and portable targets. Treating them as later wire versions forces the
frontend to scalarize, externalize, or reject them, which loses the
performance and verification properties that motivate Coda. Feature flags
keep the v1 feature set explicit and let a module declare what it uses
without forcing every backend to implement every feature in the first
implementation phase.

**Consequences:** The type system, instruction set, effect set, memory model,
verifier, reference interpreter, pass interfaces, translation validation,
ABI, target descriptors, backends, wire format, limits, and artifact
identity must include every v1 feature. The implementation roadmap may
implement the features in phases, but a v1 reader, verifier, or backend that
declares a feature must implement that feature. The v1 feature matrix is
normative: a feature marked `v1` is part of the design, not a future wire
version. The earlier `coda.v1.core`-only examples and tests remain valid as
modules that declare only the features they use. A backend that cannot
implement a declared target feature rejects the module with the appropriate
target error instead of silently lowering it to a different semantics.

**Rejected Alternatives:**

1. **Keep v1 as a minimal core and defer the remaining features to v2.**
   Rejected because the current Lyren 0.15 programs cannot be represented
   faithfully; the frontend would have to scalarize SIMD, externalize
   threads and async, and erase effect handlers. The result would not meet
   Lyren's performance, concurrency, or verification requirements.
2. **Keep the features in v1 but leave them as lowering contracts only.**
   Rejected because a lowering contract without a v1 type, instruction, or
   effect cannot be verified by the Coda verifier and cannot be validated by
   Coda translation validation. The verifier would see only the lowered
   scalar or external form and would not know the source semantics.
3. **Add a v1.1 minor version for the new features.**
   Rejected because there is no implemented v1 to preserve. The earlier v1
   was a local design draft. A minor-version split would add compatibility
   machinery without a compatibility obligation.
4. **Make the features target-specific only.**
   Rejected because SIMD, threads, async, handlers, fail, state regions,
   arenas, and mutable views are language-level requirements that must be
   representable in the IR; their target lowering can differ, but the IR
   semantics cannot disappear.

**Related Files:** [`36-registry.md`](36-registry.md),
[`03-types.md`](03-types.md),
[`17-wire.md`](17-wire.md),
[`05-scalar.md`](05-scalar.md),
[`07-control.md`](07-control.md),
[`06-aggregates.md`](06-aggregates.md),
[`08-pointers.md`](08-pointers.md),
[`09-memory.md`](09-memory.md),
[`12-effects.md`](12-effects.md),
[`14-verifier.md`](14-verifier.md),
[`13-execution.md`](13-execution.md),
[`18-targets.md`](18-targets.md),
[`19-abi.md`](19-abi.md),
[`27-roadmap.md`](27-roadmap.md),
[`26-lyren.md`](26-lyren.md).

**References:** MASTER-LEDGER §1, §3, §5, §6, §9, §11, §15; Lyren 0.15
chapters 5, 6, 7, 8, 9, 13, 14, 16, 17; review-master; review-ir; review-effects;
review-abi.

## ADR-065: The v1 effect position is a general row over the complete 20-token effect set

**Status:** Accepted.

**Context:** The earlier v1 design treated a function effect as a closed set
of 12 tokens. Lyren 0.15 uses effect polymorphism, user-declared operations,
recoverable `fail`, exception `throw`, blocking, async, GC, state regions,
dynamic linking, and effect handlers. A source effect row cannot be checked
if it is lowered to external calls or a bare token set, and a handler cannot
discharge an operation that the IR does not name.

**Decision:** A function's effect position is an effect row. The closed
built-in token set has 16 state tokens (`read`, `write`, `alloc`, `free`,
`external`, `sync`, `atomic`, `volatile`, `mmio`, `trace`, `blocking`,
`async`, `gc`, `region`, `dynamic`, `handler`) and 4 control tokens (`trap`,
`diverge`, `fail`, `throw`). A row is a finite set of built-in tokens,
parameterized operation items (`fail<T>`, `throw<T>`, `state<@r>`), declared
operation items (`@op<T...>`), and an optional tail variable. A tail variable
is bound by a function declaration or function type and may carry a closed
allowance that upper-bounds its instantiations. Rows combine by union and are
ordered by subtyping; function types are covariant in the effect row and
invariant in parameters and results. A handler subtracts only explicit items
of the ambient row. A row's token image is the union of its items' token
images; an unconstrained variable has an unknown token image and requires an
allowance that covers the tokens it may perform. The feature
`coda.v1.effect_rows` selects the row form, the row variable, allowances,
declared operations, and parameterized items. A malformed row is V630, a
coverage mismatch is V631, and an allowance violation is V632.

**Rationale:** Effect rows let Coda check the source effect contract instead
of trusting an adapter claim. Parameterized items keep `fail`, `throw`, and
region effects typed. Allowances express obligations such as `no_alloc` and
`no_block` inside the IR. Handler subtraction over explicit items gives the
verifier a decidable residual row while preserving effect polymorphism.

**Consequences:** The type system, wire format, static verifier, reference
interpreter, pass interface, translation validation, and ABI must carry
rows, allowances, operation declarations, and token images. The adapter
records both the source row and the Coda row. A module that uses a row
variable, allowance, declared operation, or parameterized item without
`coda.v1.effect_rows` is rejected with V116.

**Rejected Alternatives:**

1. **Keep the closed 12-token set and lower source rows to external calls.**
   Rejected because the verifier would see only the external call and could
   not check the source operation, the allowance, or the handler discharge.
2. **Allow row variables without allowances.** Rejected because an
   unconstrained variable has an unknown token image, so the memory profile
   and the state/control coverage check would have no decidable obligation.
3. **Allow a handler to subtract an operation hidden in a tail variable.**
   Rejected because the residual row would be undefined without instantiating
   the tail; the frontend instantiates an effect-polymorphic function before
   installing the handler.

**Related Files:** [`36-registry.md`](36-registry.md),
[`03-types.md`](03-types.md),
[`17-wire.md`](17-wire.md),
[`12-effects.md`](12-effects.md),
[`14-verifier.md`](14-verifier.md),
[`13-execution.md`](13-execution.md),
[`16-passes.md`](16-passes.md).

**References:** MASTER-LEDGER §4, §5, §10, §15; ADR-064; review-effects.

## ADR-066: State is per thread and concurrency handles are linear

**Status:** Accepted.

**Context:** The earlier v1 state token was a single linear token on a
single-threaded execution. Lyren 0.15 uses threads, TLS, channels, futures,
tasks, cancellation, effect handlers, and state regions. A shared global
token would order unrelated threads, and a non-linear handle would permit a
second join, poll, resume, or release of the same operation.

**Decision:** The state token is per thread. `thread_spawn` consumes a child
state produced by `state_split` or `state_split_sync` and the parent state;
`thread_join`, `thread_await`, and `thread_race` merge the child state;
`thread_detach` discards the child state. `thread<R, T>`, `future<R, T>`,
`task<R, T>`, `region<@r>`, `cont<A, B>`, `handler<H>`, and `handler_scope`
are linear. `future_poll` consumes and returns the future and passes the
state into the body and back. No linear value other than the state may be
live across `suspend`. Cancellation commits at a suspension point or
`cancel_checkpoint`; cleanup runs in reverse acquisition order and is not
cancelled. The handler stack is per thread and is part of the state.
`handler_install` requires the handled row to be explicit in the ambient row;
the residual row is `(ambient \ H) ∪ R_handler`. `region<@r>` is a
thread-local state token. A channel is non-linear and its element type is
non-linear. Blocking is the `blocking` state effect. `max_suspensions` is a
real bound; a nonzero value is valid and an unbounded suspension loop is
rejected with V815. The state and region token positions are fixed by the
function's effect row.

**Rationale:** Per-thread state gives each thread a linear order while
allowing explicit synchronization at join, await, race, and channel
operations. Linear handles make a second consumption a verifier error rather
than a runtime use-after-free. Explicit state transfer keeps the ownership
and happens-before rules in the IR instead of in a runtime contract.

**Consequences:** The type system, memory model, state-token rules, verifier,
interpreter, pass interface, translation validation, and ABI must model
per-thread state, the handler stack, linear handles, and the concurrency
instructions. A linear handle that reaches a terminator without consumption
is V603 or V605. The adapter may not lower a thread or async operation to an
external call as a substitute for the v1 feature.

**Rejected Alternatives:**

1. **Keep one global state token shared by all threads.** Rejected because it
   serializes unrelated threads and cannot express concurrent grants.
2. **Make thread, future, and task handles non-linear.** Rejected because
   double join, double poll, and use after cancel would become runtime
   errors that the verifier could not reject.
3. **Clone the state implicitly at spawn.** Rejected because a silent clone
   duplicates write authority; the split must be certified or synchronized.

**Related Files:** [`36-registry.md`](36-registry.md),
[`03-types.md`](03-types.md),
[`11-state.md`](11-state.md),
[`12-effects.md`](12-effects.md),
[`07-control.md`](07-control.md),
[`14-verifier.md`](14-verifier.md),
[`13-execution.md`](13-execution.md).

**References:** MASTER-LEDGER §3, §5, §12, §15; ADR-064; review-effects.

## ADR-067: GC references, exceptions, and recoverable failure are distinct typed mechanisms

**Status:** Accepted.

**Context:** The earlier v1 design had no garbage-collected references and
no exception unwinding, and every failure was a terminal trap. Lyren 0.15
needs a tracing collector, typed exceptions that unwind through prepared
frames, and a recoverable `fail`/`with attempt` protocol. Treating these as
one mechanism would either make a recoverable failure terminal or let a
moving collector invalidate an integer-derived reference.

**Decision:** `gc<AS>` is a non-linear GC reference restricted to the heap
address space 2. It cannot be converted to or from an integer or a pointer;
`ptrtoint`, `inttoptr`, `addrspacecast`, and a non-identity `bitcast` are
rejected. GC origins are rooted by module globals, `gc_root` stack slots,
live SSA values at safepoints, channel buffers, exception objects, and TLS
instances; `gc_barrier` is required after a GC-reference store into a GC
origin; collection requires all threads to reach a safepoint or be stopped.
A moving collector is permitted if it preserves observable behavior; the
reference interpreter uses non-moving mark-sweep. `exception` is a
non-linear opaque handle that is a `value` but is not memory-storable.
`exception @name : T`, `throw`, `try_exc`, `landingpad`, and `resume_unwind`
define unwinding; a landing pad is only the entry of a handler function or an
`unwind ^pad` block, and unwinding does not cross an unprepared external
frame. `fail<T>` is a recoverable control operation; `fail` is a terminator,
`try` discharges it, and `alloc_try` returns a success flag instead of
trapping T18. A trap is terminal and cannot be caught. An uncaught failure
and an uncaught exception are distinct termination outcomes, not T-codes.

**Rationale:** Separating the mechanisms gives each one the right verifier
obligation: GC needs root and barrier checks, exceptions need landing-pad and
unwind checks, and failure needs a typed handler row. Forbidding GC-to-integer
conversion keeps a moving collector sound. A terminal trap remains a simple
observable and never runs cleanup.

**Consequences:** The type system, memory model, effects chapter, instruction
reference, verifier, interpreter, pass interface, translation validation,
target descriptor, and ABI must model GC references, roots, barriers,
safepoints, exception objects, landing pads, unwind metadata, and the
`fail`/`try`/`alloc_try` protocol. `coda.v1.gc`, `coda.v1.exceptions`, and
`coda.v1.fail` select the features. A backend that cannot implement a
declared feature rejects the module with the target error instead of
lowering it to a different semantics.

**Rejected Alternatives:**

1. **Represent recoverable failure as a trap.** Rejected because a trap is
   terminal, cannot be caught, and would not carry a typed payload or a
   handler row.
2. **Make exception objects ordinary memory values.** Rejected because the
   unwinding runtime owns the object for the dynamic extent of the catching
   handler and the object must not be freed by user code.
3. **Permit GC references to convert to integers.** Rejected because a
   moving collector could not update an integer that has lost its reference
   identity.

**Related Files:** [`36-registry.md`](36-registry.md),
[`03-types.md`](03-types.md),
[`09-memory.md`](09-memory.md),
[`12-effects.md`](12-effects.md),
[`14-verifier.md`](14-verifier.md),
[`19-abi.md`](19-abi.md).

**References:** MASTER-LEDGER §3, §5, §7, §10, §15; ADR-064; review-effects;
review-abi.

## ADR-068: The complete target identity and the 42-byte ABI record with extension flags are the v1 target and ABI identity

**Status:** Accepted.

**Context:** The earlier v1 target identity sequence had six lines, and the
ABI version record had two reserved bytes at offsets 40 and 41. The complete
v1 design has twelve targets, object format `elf32`, calling convention
`aapcs32`, component and board blocks, dynamic linking, unwinding, GC, debug,
and feature dispatch. A six-line digest and a record without extension
identity would let a consumer accept an object whose target or ABI metadata
it does not understand.

**Decision:** The canonical target identity sequence contains the triple,
default C ABI, endianness, decimal pointer width, sorted feature list,
internal ABI version, object format, relocation model, code model, stack
alignment, maximum alignment, freestanding flag, dynamic linking, dynamic
loader, symbol versioning, unwind model, GC model, debug model, feature
dispatch, Wasm profile or `none`, the five component fields or `none`, and the
nine board fields or `none`. Every target in the closed twelve-target table
is v1 supported. The internal ABI version remains 1. Every object or
executable carries the mandatory 42-byte `CABI` record with the record format
version, internal ABI version, wire major and minor version, target descriptor
digest, and a 16-bit ABI extension flag field. The flags cover `dynamic`,
`unwind`, `gc`, `debug`, `component`, `board`, `feature_dispatch`,
`exceptions`, `tls`, `mutable_views`, `simd`, `wideint`, `f128`, `fin`,
`handlers`, and `collections`. An extension flag carries a `CABX` record with
format version 1, type, flags, length, payload digest, and payload; the
extension types are `dynamic`, `unwind`, `gc`, `debug`, `component`, `board`,
and `feature_dispatch`. A flag without its record, a record without its flag,
or a record with a wrong magic, version, length, or digest is V735. The
target digest, flags, and extension record digests are part of artifact
identity and every dependent cache key.

**Rationale:** A complete identity sequence binds every descriptor field that
can change lowering, layout, or ABI to the artifact. The extension flags let
a loader reject metadata it does not understand before resolving symbols.
The internal ABI version stays 1 because the complete v1 physical contract is
defined once; the flags describe which optional contracts are present.

**Consequences:** Target descriptors, artifact writers, linkers, loaders,
component and board backends, session cache keys, and the versioning chapter
must emit and validate the complete sequence and the record. A target
descriptor field that is not in the sequence is a descriptor error. The
`elf32` object format, `aapcs32` convention, component block, and board block
are v1 features, not future profiles.

**Rejected Alternatives:**

1. **Keep the six-line identity and carry the new fields out of band.**
   Rejected because two descriptors that differ in relocation, unwind, GC,
   debug, component, or board settings would share a digest and a cache entry.
2. **Use a separate internal ABI version per extension.** Rejected because
   the base physical contract would still be version 1 and the extension set
   is better expressed as flags plus typed records.
3. **Keep Mach-O, PE/COFF, board, and component as future targets.** Rejected
   by ADR-064; every target in the closed table is v1 supported.

**Related Files:** [`36-registry.md`](36-registry.md),
[`18-targets.md`](18-targets.md),
[`19-abi.md`](19-abi.md),
[`20-lowering.md`](20-lowering.md),
[`24-sessions.md`](24-sessions.md),
[`25-versioning.md`](25-versioning.md).

**References:** MASTER-LEDGER §8, §9, §11, §14; ADR-057, ADR-064; review-abi.
