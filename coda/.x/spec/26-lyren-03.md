# Lyren and B0 Integration · 3

[← 26-lyren-02](26-lyren-02.md) · [Contents](README.md) · [26-lyren-04 →](26-lyren-04.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 3 of 4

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
   [ADR-064](35-decisions.md), the core, memory, effects,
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
   [entry condition](27-roadmap.md#11-entry-condition-for-wire-v1)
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

[`33-build.md`](../../../lyren/.x/spec/33-build.md) states: "A fixed point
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
