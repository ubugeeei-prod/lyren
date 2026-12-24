# Coda Design Philosophy

**Status.** Normative rationale for the Coda Wire v1 specification. This
document states the position, final goal, design principles, non-goals,
success criteria, and terminology on which the normative chapters of
`coda/.x/spec/` rely. The master ledger
(`coda/.x/spec/MASTER-LEDGER.md`) fixes every name, type, instruction,
error code, trap code, target, limit, effect, and ADR identifier. Where this
document and the ledger differ in detail, the ledger wins. This document
does not change Wire v0, the existing v0 reader, the existing implementation,
or the requirements in `coda/.x/spec/semantics.md`.

## 1. Position of Coda

### 1.1 What Coda is

**Intuition.** A source language has rules that a machine does not need:
names, types, evidence, ownership, and cleanup obligations. Coda is the
boundary object that remains after those rules have been checked and erased,
and before any machine executes anything. It is a program representation that
can be checked by one small tool without knowing which language produced it.

**Formal definition.** Coda is a standalone, source-language-independent,
typed SSA intermediate representation with an explicit control-flow graph,
explicit memory state, explicit traps, and explicit target metadata. Wire v1
is its current specification; Wire v0 is its frozen predecessor. A Wire v1
module is a closed, versioned container that declares exactly one target
descriptor, exactly one memory profile, and any number of type aliases, sync
declarations, globals, imports, functions, exports, effect declarations,
regions, exceptions, thread-local declarations, dynamic imports and exports,
dispatches, and debug records. The closed v1
feature set is defined by the master ledger. Coda is not a source language, not a proof
assistant, and not a compiler framework. (ADR-001, ADR-003, ADR-004,
ADR-006, ADR-050.)

**Positive example.** A C front end and a Lyren front end both emit Wire v1
modules for integer addition and a checked load. The same verifier accepts
both, the same pass pipeline transforms both, and the same reference
interpreter compares their observations. Neither front end's type system,
proof terms, or diagnostics appear in either module.

**Negative example.** A module that embeds a source-language dictionary, an
exception table, a borrow-checker proof term, or an unchecked annotation
saying "this pointer is disjoint" is not a Coda module. Source-language
objects either stay in the front end or cross the boundary as
checker-readable facts: a `cert_disjoint` certificate, a sync declaration, a
resource contract, or a target feature declaration. The verifier accepts the
facts, not the authority of the language that produced them.

### 1.2 Layers and responsibilities

Coda sits between a checking front end and an executing target. Each layer
has one responsibility and one failure mode.

| Layer | Input | Output | Responsibility |
| --- | --- | --- | --- |
| Source front end | Source text | Checked terms | Names, types, evidence, usage, effects, and lifetime obligations are checked before erasure. |
| Lowering adapter (issue #16) | Checked terms | Wire v1 module | A single adapter erases irrelevant evidence, specializes known dictionaries, and lowers runtime values, explicit cleanup paths, closures, and layouts. |
| Coda verifier | Encoded Wire module | Acceptance or a V-code diagnostic | Whole-module structural and semantic checking. It gates execution, optimization, and publication. |
| Pass pipeline | Accepted module | Accepted module plus proof records | A closed set of transforms, each with preconditions, postconditions, preserved observables, deterministic budgets, and independent validation obligations. |
| Target backend | Accepted module | Wasm module, component, ELF/Mach-O/PE/COFF object or executable, or board image | Target-specific lowering and ABI application, followed by target validation. |
| Runtime | Target program | Values, traps, divergence, external events | Execution under the declared target and memory contract. Traps are terminal. |

The adapter is the only place where Lyren-specific knowledge becomes Coda
data. The verifier never calls back into a front end. A backend never
re-derives source semantics. The runtime never interprets Coda's types.

### 1.3 Wire v0, Wire v1, and current status

Wire v0 and Wire v1 are different formats with different readers. Wire v0 is
the existing JSON format. It has a closed schema, one block per function,
`i32` values, earlier-operand references, checked call arity, a single
result, and verifier error codes P1 through P9. It is frozen. A v0 reader
must never accept a v1 module, and a v1 reader may expose a separate v0
compatibility mode only if it does not silently upgrade v0 semantics to v1
semantics. (ADR-003, ADR-055.)

Wire v1 is a new format. It uses typed SSA, an explicit CFG, explicit memory
state tokens, explicit traps, and explicit target metadata. It has a
canonical text form and a canonical binary form; JSON is not a Wire v1
encoding. Its verifier uses the V-code namespace, and its runtime traps use
the T-code namespace. The complete v1 feature set is closed, and unknown
types, opcodes, attributes, error codes, trap codes, target triples, and
features are rejected. (ADR-064, ADR-036, ADR-037, ADR-038, ADR-039.)

This checkout implements Wire v0: the one-shot verifier, the Wasm emitter,
the incremental sessions, and the RPN front end. Wire v1 is specified here.
Its verifier, reference interpreter, target backends, pass pipeline, and
translation-validation checkers are implementation work tracked by issues
#16, #17, #75, and #76. The graph and memory requirements in
`coda/.x/spec/semantics.md` describe the next internal representation and
grant no new v0 encodings. That file ends with the sentence that Wire v0
verification alone establishes none of the later lowering claims, and this
document keeps that boundary intact.

### 1.4 Coda and B0

B0 is the bootstrap instruction image and native bootstrap path. Coda is the
target main backend. They are distinct artifacts with distinct contracts. A
B0 image is a bounded record image validated before execution; a Coda module
is a typed SSA program with a CFG and memory state. A Coda module is not a
B0 image, and a B0 image is not a Coda module. The B0 path remains the
bootstrap seed path until Coda independently demonstrates equivalent
observables. (ADR-050.)

The implementation language of Coda's tools does not merge the two layers.
Coda's tools in this repository are written in Lyren and built by the Lyren
compiler. Another implementation of the format may use any language that can
read and write bytes. What matters for the IR is that the module format, the
verifier contract, and the target descriptors are independent of the
implementation language.

## 2. Final goal

### 2.1 Goal statement

The final goal of Coda is a completed Wire v1 feature set that serves as the
checked lowering target for Lyren and for other front ends, with the closed
twelve-target set and verification at every gate. Completion means all of the
following hold.

1. Coda accepts post-erasure programs from at least two independent front
   ends without source-language knowledge in the module.
2. Every module is verified before execution, optimization, and publication.
   A verifier rejection has no execution trace and publishes no partial
   state.
3. The closed pass pipeline runs on accepted modules. Every rewrite has
   preconditions, postconditions, preserved observable properties, a
   deterministic budget, a proof record, and an independent validation
   obligation. A required failed validation blocks publication.
4. The same verified module emits every v1 target profile: ELF64 for x86-64
   and AArch64, freestanding ELF64, Wasm Core32, WASI Preview 1, Wasm
   Component, Mach-O, PE/COFF, and the ELF32 board image, with target
   validation on every output.
5. Identical declared inputs produce byte-identical artifacts across cold,
   warm, and post-eviction builds.
6. Normative hard limits and declared resource contracts are enforced.
   Exhaustion produces an explicit rejection or trap, never silent truncation
   or unbounded work.
7. Wire v0 is preserved exactly. Its reader, diagnostics, and emitted bytes
   do not change.

### 2.2 Current boundary

The implementation boundary is deliberately stated so that design
commitments are not mistaken for established results.

- **Implemented for Wire v0.** The one-shot verifier checks a complete JSON
  module and rejects with `P<reason>@<byte offset>`; success produces no
  bytes. The Wasm emitter produces Core Wasm for the v0 fragment. Incremental
  sessions support start, reset, replace, rebuild, rollback, and a fragment
  cache keyed by resolved call indices. The RPN front end lowers reverse
  Polish notation. Exact-output tests compare emitted bytes, and the v0
  acceptance cases fix P1 through P9 behavior.
- **Specified but not implemented for Wire v1.** The v1 verifier, reference
  interpreter, Wasm v1 backend, ELF64 backend, pass pipeline, resource
  checker, translation-validation checkers, and artifact integration.
- **Open design work.** Issue #16 covers lowering checked runtime terms
  through a single adapter. Issue #17 covers typed control flow, calls, memory
  operations, and versioning beyond single-block `i32`. Issue #75 covers
  external ABI, target layout, pointer spaces, calling conventions, and Wasm
  Core versus Component/WASI boundaries. Issue #76 covers artifact
  compatibility, cache keys, eviction, and version negotiation.

This document describes the commitments that those efforts must satisfy. It
does not assert that the v1 implementation exists, and it does not close any
open issue.

### 2.3 What completion is measured by

| Gate | Measured evidence |
| --- | --- |
| Verification gate | Invalid modules are rejected before execution with a listed V-code and no trace; valid modules are accepted. |
| Value semantics | No `undef`, `poison`, or `freeze` exists in the grammar or semantics; every instruction is total or has a listed trap. |
| State semantics | Every state token is consumed exactly once on every continuing path; splits require a certificate or sync declaration; control-flow joins intersect grants, state merges union matching split grants, and neither can mint permissions. |
| Pass correctness | Each pass has preconditions, postconditions, a proof record, and a validation obligation recomputed from both bodies. |
| Target correctness | Every target output passes its target validation (Wasm validation, ELF/Mach-O/PE/COFF object checks, board vector and memory-map checks, component and WIT checks) and is additionally checked against Coda semantics. |
| Determinism | Cold, warm, and post-eviction builds produce identical bytes; canonical writers produce canonical text and binary. |
| Resource bounds | Hard limits and resource contracts are checked, and violations produce V8xx codes or T18, T19, T20, T34, and T35 traps. |
| Independence | Coda builds and runs without Lyren, LLVM, MLIR, or Cranelift; other front ends use it without Lyren proof terms. |
| Evidence quality | Reference-interpreter differential tests, negative verifier cases, boundary cases, and reproducible artifacts accompany the implementation. |

## 3. Design principles

Each principle below has an intuition, a formal contract, and a positive and
negative example. The examples use Wire v1 syntax where it is fixed by the
master ledger. Some illustrative examples omit surrounding module
declarations; the full grammar is normative in `02-ir-v1/wire-format.md`.

### 3.1 Verification-first

**Intuition.** No program runs, is optimized, or is published unless a
checker has accepted it first. A checker's answer is part of the interface,
not an optional development tool.

**Formal definition.** The following obligations are normative.

1. Whole-module verification precedes execution.
2. A verifier rejection is a diagnostic with a listed code and precedes
   execution; it has no trace.
3. Every transform pass declares preconditions and postconditions as
   verifier predicates and has an independent validation obligation.
4. A required failed validation blocks publication. An optional rejected
   rewrite retains the last checked body.
5. A failed incremental update preserves the previously published module,
   counters, cache, and model.
6. The verifier is deterministic: identical encoded input produces the same
   accept or reject decision and the same diagnostic.
7. The trusted computing base is explicit. The soundness of the verifier is
   itself a proof obligation, not an assumption. (ADR-041, ADR-042, ADR-053,
   ADR-054.)

**Positive example.** A Wire v0 module contains an unexported function whose
call names an unresolved symbol. The verifier checks every function, not
only the exported roots, and rejects with P5 before any execution. In Wire
v1, a block that contains two terminators is rejected with V404 before any
pass sees the function. A session update that fails verification returns a
failure status and leaves the published module and cache unchanged.

**Negative example.** A compiler skips the Coda verifier because "the Wasm
validator will reject a bad module". This violates the principle twice.
First, Coda invalid input may lower to a Wasm module that is valid as Wasm
but wrong with respect to Coda state-token order or trap order. Second, the
publication gate is bypassed even when the target validator would later
accept the output. Another negative example is an incremental session that
replaces the published body with a partially verified edit before the edit's
remaining checks finish.

### 3.2 No implicit poison

**Intuition.** A value is always a real value of its declared type. An
invalid operation is an event that the program must reject, check, trap on,
or name as a declared assumption. It is never a license for the optimizer to
behave arbitrarily.

**Formal definition.** Wire v1 has no `undef`, `poison`, or `freeze`. Every
instruction is total on its declared domain or has an explicit trap code from
T0 through T38. An invalid precondition is handled in one of four ways: the
verifier rejects the module; a checked guard traps before the operation; the
module declares an external assumption at a named boundary; or the operation
is defined for every value of its type. A trap is terminal, occurs before
any mutation caused by the trapping instruction, and preserves earlier
observable behavior. An optimizer must preserve traps, calls, volatile
events, device events, and divergence. No instruction attribute may turn an
invalid operation into an arbitrary value. (ADR-010, ADR-011, ADR-024,
ADR-029.)

**Positive example.**

```text
%x = add i32 %a, %b                 // wrapping modulo 2^32 for every input
%q = sdiv i32 %x, %d                // T1 if %d is 0; T2 if %x is INT_MIN and %d is -1
%o, %flag = sadd_with_overflow i32 %x, 1   // explicit value plus overflow flag
```

Every result is defined for the declared input domain. When overflow
matters to the program, the checked operation returns a value and a flag, or
the program installs an explicit guard and a trap. There is no third outcome
in which the result is "poison" and the optimizer may choose what happens
next.

**Negative example.** A proposed module adds `nowrap` to `add`, meaning
"overflow may be assumed absent". `nowrap` is not in the closed attribute
set, so the verifier rejects the instruction with V504. A second negative
example is an optimizer that deletes a bounds guard because "the guard
should always pass". The guard's failure is observable as a trap; removing
it changes observable behavior unless the proof obligation establishes that
the guard cannot fail for every admitted input.

### 3.3 Explicit memory state token and effect

**Intuition.** Memory order is data. Every memory step takes a token and
returns its successor, so an optimizer cannot reorder a load across a call
by accident. The token makes the dependency visible in SSA form.

**Formal definition.** `state` and `cert` are linear types. A linear value is
defined once and used exactly once on every continuing path. A function with
at least one state effect has `state` as its first parameter and `state` as
its last result; a function with no state effect has neither. Every memory
instruction consumes exactly one state token and produces its successor. A
call consumes and produces a state token when the callee has state effects.
Alternative branch edges transfer the same state exclusively. Splitting a
token for concurrent access requires a `cert_disjoint` certificate or a
declared `state_split_sync` protocol. `state_split` partitions the `write`,
`atomic`, `volatile`, and `mmio` authority grants by the certified ranges and
may duplicate `read` grants; its certificate is consumed in the same block
with no state-consuming or state-producing instruction between them.
`state_merge` unions the authority grants of the two sides of a matching
split, and a control-flow join intersects the grants of the incoming paths.
Neither operation can mint a permission. (ADR-012 through ADR-021, ADR-056,
ADR-061.)

The effect set is closed: 16 state effects (`read`, `write`, `alloc`, `free`,
`external`, `sync`, `atomic`, `volatile`, `mmio`, `trace`, `blocking`,
`async`, `gc`, `region`, `dynamic`, `handler`) and 4 control effects (`trap`,
`diverge`, `fail`, `throw`). With `coda.v1.effect_rows`, a function's effect
position is a general row of built-in tokens, parameterized operation items,
and an optional tail variable with an allowance; row union, subtyping, and
handler subtraction are defined in the effects chapter. A function's declared
effect row must cover the effects of every instruction and call in its body.
A module declares exactly one memory profile, chosen from `single_thread`,
`release_acquire`, `sequentially_consistent`, and `device`. An instruction
whose effect is not allowed by that profile is rejected.

A load checks liveness, bounds by subtraction, alignment, permission,
initialization, and decoding before yielding a value. A store checks
writable authority and encodability before updating exactly its footprint. A
free consumes the matching owner. A failed guard traps before mutation. An
allocation creates a fresh origin even when the address is reused.

**Positive example.**

```text
%v0, %s1 = load i32, %p, align 4, %s
%s2 = call @write_something(%s1)     // callee effects include write
%v1, %s3 = load i32, %p, align 4, %s2
```

The second load consumes `%s2`, which is the state produced after the call.
Because the call has a write effect, the token order prevents `%v1` from
being replaced by `%v0` without an additional proof that the call does not
modify the location. If the callee were state-pure, it could not write, and a
load-elimination proof could then be discharged.

**Negative example.** Using `%s` in both of two instructions on one path is a
state-linearity violation (V604). A path that reaches a return without
consuming the state is rejected with V605. A concurrent split without a
certificate or a sync declaration is rejected. A join that tries to recover
write permission from two read-only predecessors is rejected because a join
cannot mint permissions. An `atomic_load` in a module whose memory profile is
`single_thread` is rejected because the profile does not allow atomics.

### 3.4 Independent translation validation

**Intuition.** The compiler's own claim that it preserved meaning is not
evidence. A separate checker recomputes the obligation from the input body
and the output body. A passing sample is not a proof, and an optimizer
assertion is not a proof.

**Formal definition.** Every transform pass has a contract with these fields:
input IR version and target descriptor; preconditions as verifier predicates;
postconditions as verifier predicates; preserved observable properties;
cost-model inputs and a deterministic budget; a proof record for every
rewrite; an independent validation obligation; and an optional or mandatory
failure policy. A proof record names the input and output, the rule, the side
conditions, the simulation relation, and the checker revision. Obligations
are recomputed from both bodies. Evidence is kept outside emitted programs.
(ADR-041, ADR-042, ADR-043, ADR-044.)

The v1 pass set is closed: `verify`, `fold-constants`,
`simplify-arithmetic`, `dce`, `load-elimination`, `block-fusion`, `inline`,
`reachability`, `instruction-selection`, `register-allocation`, and
`layout-optimization`. Constant folding evaluates the exact operator in its
declared width. Dead-instruction removal requires the absence of effects,
failure, and divergence. Load elimination requires the same live origin,
interval, decoding, state, and non-observable access, with no intervening
invalidation. Block fusion preserves parallel edge moves. Register allocation
simulates each transition or a finite sequence with a decreasing stutter
measure. Register allocation provides a witness mapping every live SSA value
to a register or an initialized spill at every boundary and checks
simultaneous moves, clobbers, stack alignment, and callee saves.

**Positive example.** An optimizer removes a load whose value is already
available. The validator checks the live origin, the interval, the decoding,
the state token, and the absence of any intervening invalidation, and records
those side conditions in the proof record. If any side condition fails, the
rewrite is rejected and the last checked body is retained.

**Negative example.** A pass records "alias analysis proved the load
redundant" and publishes the result without recomputing the obligation. This
is not translation validation. Another negative example is a validator that
checks only that the output is well formed; well-formedness does not show
that traps, calls, volatile events, or divergence were preserved. A third is
treating the Wasm validator's acceptance as translation validation: Wasm
validation checks the target module's type safety, not that the source
module's token and effect order survived lowering.

### 3.5 Standalone, lightweight, and deterministic

**Intuition.** A small checker can be embedded, audited, and re-run anywhere.
Its answers must not depend on build history, host ordering, or a large
external framework.

**Formal definition.** Coda is standalone: other front ends use it without a
Lyren installation or Lyren proof terms, and it does not require LLVM, MLIR,
or Cranelift to build or run. The verifier and compiler are small,
byte-oriented programs. Evidence stays outside emitted programs. Coda is
lightweight: the core is closed, limits are normative, and there is no
open-world dialect registry. Coda is deterministic relative to its declared
inputs: the same Wire module, target descriptor, memory profile, features,
and options produce the same diagnostics and the same bytes. Canonical text
uses LF and hexadecimal float bit patterns; the binary encoding is
canonical; the cost model and optimization budgets are deterministic; a cache
hit produces bytes identical to a cold build. Determinism is stated relative
to declared target, memory, and environment contracts. Target-level
nondeterminism, such as a NaN payload or a thread schedule, must be
constrained explicitly by the profile. (ADR-036, ADR-037, ADR-038, ADR-040,
ADR-043, ADR-045, ADR-046.)

**Positive example.** The v0 verifier writes nothing on success and writes
`P<reason>@<byte offset>` followed by LF on rejection. The compiler's Wasm
output is compared byte for byte with a checked-in expectation. The session
cache compares cold, warm, and post-eviction results and requires them to
agree. The v1 writer emits the canonical hexadecimal float pattern and LF line
endings.

**Negative example.** A reader accepts an unknown optional field and
silently ignores it, so two readers disagree about the meaning of the same
bytes. An emitter orders declarations by hash iteration, so two runs produce
different bytes. A verifier traverses a module in parallel and reports
whichever error finishes first. A comparison of returned values depends on
host signed overflow. Each negative example breaks a property that the
determinism contract makes observable.

### 3.6 Lyren independence

**Intuition.** Lyren may be the first client, but Coda must not know that
Lyren exists. Otherwise no other language can use it, and Coda's guarantees
would depend on another system's internals.

**Formal definition.** Coda's public contract consists of Wire modules,
target descriptors, memory profiles, declared facts and certificates, and the
verifier. It contains no Lyren proof-term syntax, no Lyren type names, and no
Lyren-only assumptions. Lyren-specific information crosses the boundary only
as a checker-readable object: a `cert` produced by `cert_disjoint`, a sync
declaration, a resource contract, a target feature declaration, or an
import/export signature. Lyren keeps its evidence and Coda does not unfold
it. Coda does not depend on Lyren proof terms; Lyren erases evidence before
lowering. (ADR-001, ADR-051, ADR-035.)

Implementation language is a separate question. Coda's tools are written
in Lyren because Lyren is a suitable implementation language, but the IR and
its verifier remain usable from any language that can read and write Wire
bytes.

**Positive example.** An independent front end emits the same
`cert_disjoint` certificate for two non-overlapping ranges, and the Coda
verifier accepts it without knowing which front end produced the module. The
same holds for a sync declaration naming an external mutex protocol.

**Negative example.** A module justifies a concurrent split only with the
sentence "the Lyren borrow checker accepted this". There is no certificate
and no sync declaration, so the split has no verifier-checkable basis and is
rejected. A second negative example is a Coda extension that adds a
Lyren-specific proof term as an instruction operand; that makes the IR
depend on Lyren and violates ADR-051.

### 3.7 Wasm and native targets

**Intuition.** One checked IR must serve two very different execution
worlds. It must not secretly be a stack machine, and it must not secretly be
a flat native address space. Each target is a projection of the same verified
core.

**Formal definition.** Wasm is a target, not the IR (ADR-048). The v1 target
set is closed and every triple is v1 supported: `x86_64-unknown-linux-gnu`,
`aarch64-unknown-linux-gnu`, `x86_64-unknown-none`,
`aarch64-unknown-none`, `wasm32-unknown-unknown`, `wasm32-wasi`,
`wasm32-component`, `x86_64-apple-darwin`, `aarch64-apple-darwin`,
`x86_64-pc-windows-msvc`, `aarch64-pc-windows-msvc`, and
`thumbv7m-unknown-none-eabi`. Object formats are `elf64`, `elf32`, `macho64`,
`coff64`, and `wasm`. ELF64 is the first native object format, with x86-64
and AArch64 (ADR-047); Mach-O, PE/COFF, the ELF32 board, and Wasm Component
are also v1 target profiles.

The target descriptor declares the triple, endianness, pointer width,
features, address spaces, calling conventions, stack alignment, maximum
alignment, object format, relocation model, code model, freestanding flag,
dynamic linking, dynamic loader, symbol versioning, unwind model, GC model,
debug model, feature dispatch, optional Wasm profile, and the optional
component and board blocks. It is part of module identity and of every cache
key. Wasm Core uses numeric signatures and linear memory; component and WASI
contracts are specified separately (issue #75). A backend emits target code
and then runs target validation, but target validation does not replace Coda
verification.

**Positive example.** The same verified module is emitted as a Core32 Wasm
module and as a static ELF64 x86-64 image. The reference interpreter supplies
the expected observations, and both target outputs are checked against those
observations.

**Negative example.** Coda's internal semantics are modeled as an implicit
operand stack or as a single linear memory with no object origins. That
confuses a target's execution model with the IR's semantics. A second
negative example is adding a target-specific type or opcode to the core so
that one backend becomes easier; the closed type and instruction sets exist
to keep every target a projection of the same core.

### 3.8 Bounded resources

**Intuition.** A compiler and a program should know their limits. Exceeding a
limit must produce an explicit rejection or trap, not an unbounded wait, a
silent truncation, or a host-dependent failure.

**Formal definition.** The hard limits are normative. A module may contain at
most 67,108,864 encoded or decoded bytes; 65,536 types; 65,536 functions;
65,536 globals; 65,536 sync declarations; 65,536 imports; 65,536 exports;
65,536 blocks per function; 1,000,000 instructions per function; 16,777,216
instructions per module; 1,024 block parameters per block; 1,024 function
parameters; 1,024 function results; 4,096 struct fields per struct; 4,096
enum variants per enum; 64 type nesting levels; 96 identifier bytes;
16,777,216 bytes of string or constant data; 256 address spaces; 1,024 target
features; 4,096 sections per container; and 4,294,967,295 array elements. An
implementation may impose a lower local limit, but it must reject with a V8xx
code and must not silently truncate or reinterpret input. (ADR-040.)

A function may carry a resource contract with optional unsigned 64-bit fields
`max_alloc_calls`, `max_alloc_bytes`, `max_stack_bytes`, `max_work`, `max_ops`,
`max_live_heap`, and `max_suspensions`. An absent field means unbounded. The
resource checker verifies declared bounds after lowering and after register
allocation. A required resource contract that is not met blocks publication.
A resource contract is a function attribute, not a type. (ADR-034, ADR-060.)
`max_suspensions` bounds the `suspend` instructions executed by the function
and the threads and tasks it joins or awaits; a function that uses
`coda.v1.async` may declare a nonzero bound, and an unbounded suspension loop
is rejected with V815. Parallel composition sums work, operation count,
allocation calls, allocation bytes, live heap, copy bytes, and suspension
counts; latency is the maximum and stack is per thread.

Runtime exhaustion maps to explicit trap codes: T18 for allocation, arena, or
resource budget exhaustion; T19 for native stack overflow; T20 for bounded
execution fuel exhaustion; T34 for a suspension limit; and T35 for an
operation limit. Optimization budgets are deterministic (ADR-043).

**Positive example.** An allocation that would exceed `max_alloc_bytes`
traps with T18. A bounded interpreter that exhausts fuel traps with T20. An
input larger than 64 MiB is rejected with a V8xx code before decoding
completes. A function whose `max_stack_bytes` is exceeded after register
allocation fails the resource check and blocks publication.

**Negative example.** A reader truncates an oversized input and continues
with the prefix. A verifier accepts 1,000,001 instructions because it counts
only reachable blocks. A resource contract is checked before optimization and
never after register allocation, so the published code violates the bound. A
budget depends on elapsed wall-clock time, so two runs take different
decisions.

### 3.9 Complete v1 feature set and explicit versioning

**Intuition.** If a reader does not understand a feature, it must not guess.
Unknown required semantics are rejected before optimization, not interpreted
as "probably harmless".

**Formal definition.** Wire v1 is closed. The types and instructions in the
master ledger are the complete v1 feature set. Unknown type constructors,
opcodes, attributes, error codes, trap codes, target triples, and features
are rejected. Wire major version is 1 and this specification defines minor
version 0. A reader accepts major 1 and minor 0 only; a newer minor is
rejected with V102 unless a future specification defines a compatibility
mode. The module feature set is closed and has 30 flags, from
`coda.v1.core` through `coda.v1.exceptions` as listed in the master ledger.
A reader must understand every declared feature; an unknown feature is
rejected with V116 or V102. There is no silent downgrade and no silent
acceptance of an unknown required feature. (ADR-003, ADR-038, ADR-055,
ADR-064.)

**Positive example.** A module uses an opcode outside the v1 set and is
rejected with V500. A module names a type alias that does not exist and is
rejected with V218. A module declares feature `coda.v1.future` and is
rejected with V116. A module declares minor version 1 and is rejected with
V102.

**Negative example.** A reader treats an unknown opcode as an opaque
instruction that passes through optimization. A reader ignores an unknown
optional section and then publishes a module whose meaning it does not know.
A reader accepts a v1 module in the v0 reader because the JSON happens to
parse.

### 3.10 Distinct failure outcomes

**Intuition.** Rejection, a trap, divergence, and a normal return are four
different observations. A program's contract depends on which one happened.

**Formal definition.** A verifier rejection precedes execution and has no
trace. A trap is terminal, carries a T-code from T0 through T38, occurs
before any mutation caused by the trapping instruction, and preserves earlier
observable behavior. `unreachable` always traps with T0. `diverge` never
returns and has no trap. `trap`, `diverge`, `fail`, and `throw` are control
effects, separate from state effects. A recoverable failure is typed and can
be caught by `try`; an exception unwinds and can be caught by `try_exc`; a
trap cannot be caught. An uncaught failure and an uncaught exception are
distinct termination outcomes, not T-codes. Calls, returns, checked traps,
uncaught outcomes, and divergent runs remain distinguishable. A trap is not
undefined behavior and cannot be used as an unreachable assumption.
(ADR-011, ADR-024, ADR-064, ADR-067, ADR-039.)

**Positive example.** A terminator `trap T1` reports division by zero. A
terminator `diverge` reports non-return. A terminator `return %v` reports a
normal result. Each outcome is represented by a different terminator and is
observable by the reference interpreter.

**Negative example.** A pass replaces a checked `trap T4` with `unreachable`
because "the guard should never fail". That changes the observable trap code
from T4 to T0 and removes a check. Another negative example is treating a
fuel stop or host stack exhaustion as proof of mathematical divergence; a
bounded interpreter's stop is inconclusive for divergence.

## 4. Non-goals

The following are outside Coda's scope. Each boundary is intentional.

| Non-goal | Boundary | ADR |
| --- | --- | --- |
| General-purpose compiler framework | Coda is a closed low-level IR, not a framework for arbitrary dialects or passes. | ADR-001, ADR-044 |
| Multi-level high-level IR | High-level optimization and source-language dialects live before Coda. | ADR-001 |
| Source language | Coda defines no source syntax, type system, or module system. | ADR-001 |
| Proof checker or proof-term store | Lyren evidence is erased before lowering; Coda checks certificates, not proof terms. | ADR-051 |
| Undefined-behavior-based optimization licenses | No `undef`, `poison`, `freeze`, `nsw`, `nuw`, or `inbounds`. | ADR-010 |
| Open-world dialects | Unknown required semantics are rejected before optimization. | ADR-038, ADR-064 |
| Alias analysis as an unchecked assumption | Alias facts are hints or certificates, not unverified permissions. | ADR-013, ADR-016 |
| Dependence on LLVM, MLIR, or Cranelift | Coda learns from them but does not require them to build or run. | ADR-001 |
| Bootstrap seed | B0 remains the bootstrap path; Coda is the target main backend. | ADR-050 |
| Package manager or build driver | Those are separate tooling layers. | ADR-045 |
| Artifact container replacement | Coda artifacts use the LYRA 1.0 container sections; Wire v1 keeps its own reader. | ADR-046 |
| Guarantee of termination | Recursive cycles may diverge; fuel is bounded and inconclusive for divergence. | ADR-054 |
| Unconditional determinism | Determinism is relative to declared target, memory, and environment contracts. | ADR-037, ADR-038 |
| Safety of foreign code and hardware | External assumptions are explicit; violating one voids that boundary's guarantee. | ADR-053 |
| Replacement for the Wasm validator | Wasm validation is a target check, not Coda translation validation. | ADR-048 |
| Replacement for the Component Model or WASI | Wasm Core is the low-level target; component and WASI are separate boundary contracts. | ADR-048 |
| Recovery after a trap | A trap is terminal and cannot be caught; no cleanup or unwind is promised after it. | ADR-011, ADR-067 |
| Ownership and borrow enforcement | Ownership, borrowing, and linearity are frontend concerns; Coda enforces runtime state and permissions. | ADR-035 |

The v1 features that were previously listed here (core debug, exceptions, async, SIMD, wide integers and f128, GC, dynamic linking, and niche layouts) are now v1 features under ADR-064.

## 5. Success criteria

The following criteria define when a Coda implementation is complete enough
to serve its role. Each criterion names observable evidence. The status
column distinguishes Wire v0 evidence that exists in this checkout from Wire
v1 evidence that remains future work.

| ID | Criterion | Observable evidence | Status |
| --- | --- | --- | --- |
| S1 | Whole-module verification gates execution | Invalid modules are rejected with a listed code before execution; rejection has no trace. | v0 implemented; v1 specified |
| S2 | Complete v1 feature set | The closed 30-flag v1 feature set, its types, instructions, effects, and the closed 12-target set are complete; unknown required types, opcodes, attributes, features, and target triples are rejected before optimization. | v1 specified |
| S3 | No deferred undefined behavior | The grammar and semantics contain no `undef`, `poison`, or `freeze`; invalid preconditions are rejected, checked, trapped, or declared. | v0 implemented; v1 specified |
| S4 | State linearity and ordering | State and region tokens and linear handles are consumed exactly once per path; branch edges are exclusive; splits require certificates or sync declarations; control-flow joins intersect grants and state merges union matching split grants. | v1 specified |
| S5 | Independent translation validation | Every pass has a proof record and a validation obligation recomputed from input and output; required failure blocks publication. | v1 specified |
| S6 | Twelve target profiles | ELF64 x86-64 and AArch64, freestanding ELF64, Wasm Core32, WASI Preview 1, Wasm Component, Mach-O, PE/COFF, and the ELF32 board image are emitted and target-validated. | v0 Wasm only; v1 specified |
| S7 | Byte determinism | Cold, warm, and post-eviction builds produce identical bytes; canonical writers produce canonical text and binary. | v0 exact-output evidence; v1 specified |
| S8 | Standalone operation | Coda builds and runs without Lyren, LLVM, MLIR, or Cranelift; other front ends use it without Lyren proof terms. | v0 toolchain evidence; v1 contract |
| S9 | Bounded resources | Hard limits and resource contracts are enforced with V8xx rejections and T18, T19, T20, T34, and T35 traps. | v1 specified |
| S10 | Evidence quality | Reference-interpreter differential tests, negative verifier cases, boundary cases, and reproducible artifacts exist. | v0 tests exist; v1 specified |
| S11 | Wire v0 preservation | The v0 reader, diagnostics, and emitted bytes do not change; a v0 reader never accepts v1. | Implemented |
| S12 | Issue alignment | The decisions for #16, #17, #75, and #76 are reflected in the relevant chapters and observations. | Tracked by those issues |
| S13 | Lyren lowering agreement | Checked Lyren terms lower through a single adapter and their observations agree with a reference evaluator; independent IR builds remain possible. | Tracked by #16 |

Meeting S1 through S13 does not mean that Coda proves termination, proves
unconditional determinism, or makes foreign code safe. Those limits are
stated in the non-goals and in the declared-assumption rules.

## 6. Terminology

The tables below use the three-stage form required for specialized concepts:
an intuition, a formal definition, and positive and negative examples.

### 6.1 Core terms

| Term | Intuition | Formal definition | Examples |
| --- | --- | --- | --- |
| Coda | The checked low-level boundary after erasure. | Standalone, source-language-independent, typed SSA IR with explicit CFG, memory state, traps, and target metadata. | Valid: a module accepted by the v1 verifier and emitted to Wasm and ELF64. Invalid: a module carrying a Lyren proof term. |
| Wire | The serialized form of a Coda module. | Wire v0 is frozen JSON; Wire v1 is canonical text and canonical binary; JSON is not a v1 encoding. | Valid: a v1 binary module with the v1 magic and version. Invalid: JSON submitted to a v1 reader as a v1 module. |
| Module | A complete compilation unit. | Closed container with exactly one target descriptor, exactly one memory profile, and declarations of types, syncs, globals, imports, functions, exports, effects, regions, exceptions, thread-locals, dynamic imports and exports, dispatches, and debug records. | Valid: a module with one target and one memory profile. Invalid: a module with two target descriptors, rejected as malformed. |
| Function | A named, typed, effect-annotated body. | Ordered parameter list, ordered result list, calling convention, effect row, optional inline, `requires`, `unwind`, and resource attributes, and one or more basic blocks. | Valid: `fn @f(%a: i32) -> (i32) cc coda effects { } { ... }`. Invalid: a function with a `state` result and no state effect. |
| Basic block | A straight-line sequence with one exit. | A label, zero or more typed parameters, a sequence of non-terminator instructions, and exactly one terminator. | Valid: a block ending in `jmp ^exit`. Invalid: a block with two terminators (V404). |
| Terminator | The single instruction that transfers control or ends the block. | One of `br`, `jmp`, `switch`, `return`, `trap`, `unreachable`, `diverge`, `tailcall`, `tailcall_indirect`, `fail`, `throw`, `resume_unwind`. | Valid: `br %c, ^then(%s), ^else(%s)`. Invalid: a `br` whose condition is not `i1` (V415). |
| SSA value | A value defined once and used under dominance. | A local value named by `%name`, defined by an instruction result or a block parameter, with a fixed type. | Valid: define `%0 = const i32 1` then use `%0`. Invalid: use before definition (V409) or duplicate definition (V408). |
| Block parameter | The explicit replacement for phi nodes. | A typed parameter of a block, supplied positionally by every incoming edge, with all edge operands evaluated before any successor parameter is assigned. | Valid: `^loop(%i: i32, %s: state)` with `jmp ^loop(%n, %s)`. Invalid: missing argument (V412) or wrong type (V413). |
| Type | A value's static classification. | Primitive, pointer, vector or mask, view or collection, handle, reference, built-in sum, function, or aggregate type from the closed v1 set; type aliases are transparent and equality is structural. | Valid: `ptr<0>` for a generic pointer. Invalid: an undeclared address space (V306). |
| Effect | A declared observable capability of a function or instruction. | A token from the closed set of 16 state effects and 4 control effects, or an item in a general effect row; a function's row covers its body's effects. | Valid: a function declaring `{ read }` whose body contains only loads. Invalid: a function declaring `{ }` whose body writes (V624). |
| State token | A linear witness of memory and effect order. | A value of type `state` or `region<@r>` consumed and produced by memory steps and stateful calls, transferred exclusively along branch edges. | Valid: a load consumes `%s` and produces `%s1`. Invalid: two uses of `%s` on one path (V604). |
| Certificate | A linear witness of disjointness. | A value of type `cert` produced by `cert_disjoint` and consumed by `state_split`; the verifier checks the disjointness claim. | Valid: `%c = cert_disjoint %a, %la, %b, %lb` then `state_split %s, %c`. Invalid: using `%c` as an operand of any other instruction. |
| Memory profile | The module's declared visibility and allowed-memory contract. | Exactly one of `single_thread`, `release_acquire`, `sequentially_consistent`, and `device`, with `allow_atomics`, `allow_mmio`, `allow_volatile`, and `thread_scope`. | Valid: `single_thread` with `allow_atomics false`. Invalid: an atomic instruction under `single_thread` (V625 when `atomic` is declared; V624 when the declaration omits it). |
| Target descriptor | The module's declared machine contract. | Triple, endianness, pointer width, features, address spaces, calling conventions, stack alignment, maximum alignment, object format, relocation model, code model, freestanding flag, dynamic linking, dynamic loader, symbol versioning, unwind model, GC model, debug model, feature dispatch, optional Wasm profile, and optional component and board blocks. | Valid: `x86_64-unknown-linux-gnu` with declared address spaces. Invalid: an undeclared triple (V700). |
| Trap | An observable terminal failure with a code. | A runtime event with a T-code from T0 through T38, terminal, occurring before mutation, preserving earlier observables. | Valid: `trap T1` for division by zero. Invalid: a trap code outside T0 through T38 (V318). |
| Feature | A declared v1 capability. | A member of the closed 30-flag set from `coda.v1.core` through `coda.v1.exceptions`; required when the module uses a construct belonging to it. | Valid: a module using atomics declares `coda.v1.atomics`. Invalid: an unknown feature name (V116). |

### 6.2 Verification terms

| Term | Intuition | Formal definition | Examples |
| --- | --- | --- | --- |
| Verifier rejection | A checked "no" before anything runs. | A diagnostic with a V-code and no execution trace, produced before execution, optimization, or publication. | Valid: `V404` for a block with two terminators. Invalid: a rejection that occurs after partial execution. |
| V-code | The verifier's error namespace. | A code from V100 through V819, listed in the master ledger; unknown codes are reserved and must not be emitted. | Valid: `V500` for an unknown opcode. Invalid: a diagnostic naming a code not in the ledger. |
| T-code | The runtime trap namespace. | A code from T0 through T38, distinct from verifier error codes. | Valid: `T2` for signed division overflow. Invalid: `P5` used as a runtime trap code. |
| Declared assumption | An explicit external premise. | A sync declaration, import signature, target feature, or memory profile condition recorded in the module contract; violating it voids that boundary's guarantee. | Valid: a sync declaration for a mutex with ordering and scope. Invalid: an unstated assumption that a foreign call does not write memory. |
| Translation validation | Rechecking a transform's semantic obligation. | An independent checker recomputes the simulation obligation from the input and output bodies using the proof record's rule, side conditions, and checker revision. | Valid: a load-elimination proof record with recomputed side conditions. Invalid: trusting the optimizer's assertion alone. |
| Proof record | The audit trail of one rewrite. | A record naming input, output, rule, side conditions, simulation relation, and checker revision. | Valid: a record whose checker revision is pinned. Invalid: a record that names only the output body. |
| Simulation relation | The statement of what "preserved" means for a transform. | A relation between source and target observations under the declared target, memory, and environment contract. | Valid: a relation preserving traps, calls, volatile events, and divergence. Invalid: a relation that compares only normal return values. |
| Resource contract | A declared upper bound on runtime resources. | Optional unsigned 64-bit fields `max_alloc_calls`, `max_alloc_bytes`, `max_stack_bytes`, `max_work`, `max_ops`, `max_live_heap`, and `max_suspensions`, checked after lowering and register allocation. | Valid: a function with `max_alloc_bytes 4096`. Invalid: a required bound that is not met and still published. |
| Observable property | A behavior a transform must preserve. | Entry ABI, returns, externally observable memory, traps, calls, volatile and device events, divergence, and required progress under the declared profile. | Valid: preserving a volatile store across a transform. Invalid: deleting a call because its result is unused. |
| Trusted base | The components whose correctness is assumed. | The verifier, the reference interpreter, the translation validators, and the artifact reader, each with its own proof obligations. | Valid: an independently audited checker revision. Invalid: a hash alone treated as certification of a proof or executable. |

### 6.3 Resolved distinctions

- **Coda and Plectra.** Coda is the current name. Plectra is the legacy name.
  The rename direction is `plectra/` to `coda/` (ADR-002). Issue titles may
  still use the old name; the specification uses Coda.
- **Wire v0 and Wire v1.** v0 is frozen JSON with one block and `i32`
  values. v1 is canonical text and binary with typed SSA, a CFG, memory
  state, and target metadata. A reader must not silently upgrade v0 to v1.
- **Pure, state-pure, and total.** A function is *pure* when its effect set
  is empty. It is *state-pure* when it has no state effect but may have
  `trap`, `diverge`, `fail`, or `throw`. It is *total* when its effect set
  contains none of `trap`, `diverge`, `fail`, and `throw`. A state-pure
  function has no state parameter or result (ADR-025).
- **Effect, trap, failure, exception, and divergence.** An effect is a
  declared capability. A trap is a terminal runtime event with a code. A
  failure is a recoverable typed control effect caught by `try`. An exception
  is a typed unwind caught by `try_exc`. Divergence is non-return without a
  trap. They are distinct observations.
- **Block parameter and phi.** A block parameter is a typed parameter of a
  block supplied by every incoming edge; Coda does not have phi nodes
  (ADR-005). Edge operands are evaluated simultaneously before assignment.
- **Certificate and proof record.** A certificate is a runtime-linear token
  consumed by `state_split`. A proof record is metadata about a transform
  rewrite. They live at different levels and are not interchangeable.
- **State token and authority grant.** A state token orders effects along a
  path. Authority is a set of grants `(origin, [lo, hi), atom)` that permit
  reads, writes, atomic operations, volatile access, MMIO access, or
  execution over a range of a live origin. The token carries the state; the
  state contains the grants.
- **State and cert.** Both are linear. A state token orders memory steps; a
  certificate witnesses disjointness for a split. A certificate is consumed
  only by `state_split`.

## 7. Normative language

The words MUST, MUST NOT, SHOULD, and MAY are used as follows.

- **MUST** and **MUST NOT** state requirements whose violation makes a module
  invalid, a transform unvalidated, or an artifact nonconforming.
- **SHOULD** states a requirement that an implementation may deviate from
  only with a recorded, reviewed reason; the deviation is not silently
  accepted.
- **MAY** states a permitted implementation choice.

A requirement on an implementation includes its readers, writers, verifier,
passes, backends, session layer, and artifact layer. A local resource limit
lower than a normative hard limit is permitted only if it rejects with a V8xx
code and never truncates or reinterprets input. Diagnostic wording is not the
semantic oracle; error codes, trap codes, accepted or rejected modules, and
emitted bytes are.

## 8. Relation to open issues

This document states commitments that the open issues must satisfy. It does
not close any of them.

| Issue | Topic | Coda commitment | Primary chapters |
| --- | --- | --- | --- |
| #16 | Lower checked runtime terms through a single adapter | The adapter erases irrelevant evidence, specializes known dictionaries, lowers runtime values, cleanup paths, closures, and layouts, and produces an independently verifiable module. Observations are compared with a reference evaluator, and independent IR builds remain possible. | `02-ir-v1/wire-format.md`, `07-roadmap/lyren-and-b0-integration.md` |
| #17 | Extend Coda beyond single-block `i32` | Typed control flow, calls, memory operations, verifier rejection categories, versioning, and a reference execution comparison for valid Wasm output. | `02-ir-v1/cfg-and-ssa.md`, `02-ir-v1/instructions-control.md`, `03-memory-and-effects/memory-model.md` |
| #75 | External ABI, target layout, and Wasm component boundaries | Target descriptors, pointer spaces, calling conventions, field layout, failure across boundaries, freestanding contracts, and the separation of Wasm Core from Component and WASI. | `05-targets-and-abi/target-descriptor.md`, `05-targets-and-abi/abi-and-calling-convention.md`, `05-targets-and-abi/backend-wasm.md` |
| #76 | Artifact compatibility and cache eviction | Version negotiation, identity and invalidation keys, atomic publication, limits, leases, eviction order, and the relationship between the Wire reader and the LYRA 1.0 container. | `06-sessions-and-ops/sessions-and-caching.md`, `06-sessions-and-ops/versioning-and-security.md` |

## 9. ADR alignment

| Principle or topic | ADRs | Normative chapters |
| --- | --- | --- |
| Standalone and source-language independent | ADR-001, ADR-002, ADR-051 | This file, `02-ir-v1/modules-and-symbols.md` |
| Wire versioning and compatibility | ADR-003, ADR-036, ADR-038, ADR-055 | `01-wire-v0/v0-to-v1-migration.md`, `02-ir-v1/wire-format.md`, `06-sessions-and-ops/versioning-and-security.md` |
| Typed SSA and explicit CFG | ADR-004, ADR-005, ADR-006 | `02-ir-v1/cfg-and-ssa.md`, `02-ir-v1/instructions-control.md` |
| Closed type set and structural equality | ADR-007, ADR-008, ADR-009 | `02-ir-v1/type-system.md` |
| No implicit poison and explicit traps | ADR-010, ADR-011, ADR-029 | `03-memory-and-effects/effects-and-concurrency.md`, `04-verification/operational-semantics.md` |
| State tokens, certificates, branch and join | ADR-012, ADR-013, ADR-014, ADR-015, ADR-016, ADR-056, ADR-061 | `03-memory-and-effects/state-tokens-and-linearity.md` |
| Atomics, volatile, MMIO, and trace | ADR-017, ADR-018, ADR-019 | `03-memory-and-effects/effects-and-concurrency.md` |
| Origins, provenance, and opaque pointers | ADR-020, ADR-021 | `03-memory-and-effects/memory-model.md` |
| Targets and ABI | ADR-022, ADR-023, ADR-047, ADR-048, ADR-049, ADR-057, ADR-062 | `05-targets-and-abi/` |
| Effects and multiple results | ADR-024, ADR-025, ADR-026 | `03-memory-and-effects/effects-and-concurrency.md`, `02-ir-v1/type-system.md` |
| Function references, tail calls, and absent features | ADR-027, ADR-028, ADR-030, ADR-031, ADR-058, ADR-060 | `02-ir-v1/instructions-control.md` |
| Deterministic layout and globals | ADR-032, ADR-033 | `02-ir-v1/type-system.md`, `02-ir-v1/modules-and-symbols.md` |
| Resource contracts and limits | ADR-034, ADR-040, ADR-043, ADR-059, ADR-060 | `03-memory-and-effects/effects-and-concurrency.md`, `04-verification/pass-interface.md` |
| Ownership is a frontend concern | ADR-035, ADR-063 | `03-memory-and-effects/memory-model.md` |
| Canonical encoding and deterministic output | ADR-037 | `02-ir-v1/wire-format.md` |
| Error namespaces | ADR-039 | `04-verification/static-verifier.md` |
| Passes, validation, and cost | ADR-041, ADR-042, ADR-043, ADR-044 | `04-verification/pass-interface.md`, `04-verification/translation-validation.md` |
| Sessions, caching, artifacts | ADR-045, ADR-046 | `06-sessions-and-ops/` |
| Bootstrap and target path | ADR-050 | `07-roadmap/implementation-roadmap.md` |
| Debug information and security | ADR-052, ADR-053 | `06-sessions-and-ops/versioning-and-security.md` |
| Testing and migration | ADR-054, ADR-055, ADR-063 | `04-verification/static-verifier.md`, `01-wire-v0/v0-to-v1-migration.md` |

## 10. Summary

Coda is a small, closed, standalone SSA intermediate representation. Its
final goal is to be the checked lowering target for Lyren and other front
ends, with the closed twelve-target set and verification at every gate. Its principles
are verification-first, no implicit poison, explicit memory state tokens and
effects, independent translation validation, standalone lightweight
determinism, Lyren independence, Wasm and native targets, bounded resources,
a complete closed v1 feature set, and distinct failure outcomes.

These principles are constraints on what an implementation may do. A module
that passes verification has been checked, not merely parsed. A transform
that passes validation has a recomputed obligation, not merely an optimizer's
claim. A target image has passed both its target validator and Coda's own
translation checks. A trap is an observable terminal event, not a permission
for the compiler to assume anything. Wire v0 remains exactly as it is, and
Wire v1 is specified as a new format with its own reader. The open issues
#16, #17, #75, and #76 carry the implementation work; this document fixes the
commitments that work must preserve.
