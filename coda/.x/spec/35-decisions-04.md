# Coda Wire v1 Architecture Decision Records · 4

[← 35-decisions-03](35-decisions-03.md) · [Contents](README.md) · [35-decisions-05 →](35-decisions-05.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 4 of 9

## ADR-024: Effects are split into state effects and control effects

**Status:** Accepted.

**Context:** Wire v1 needs to state what a function may observe or change and
whether it can fail or not return. The master ledger defines a closed effect
set with state effects (`read`, `write`, `alloc`, `free`, `external`, `sync`,
`atomic`, `volatile`, `mmio`, `trace`) and control effects (`trap`,
`diverge`). It defines `state-pure` as having no state effect, `total` as
having neither `trap` nor `diverge`, and `pure` as the empty effect set. A
function's declared effect set must cover every instruction and call in its
body. A call to a state-effect function consumes a state operand; a call to a
state-pure function does not.

**Decision:** Function effects are split into state effects and control
effects. The effect tokens are the closed set in MASTER-LEDGER §4. A
function's declared effect set must be a superset of the effects of every
instruction and every call in its body. A function with one or more state
effects has exactly one `state` parameter, which is first, and one `state`
result, which is last; a function with no state effect has neither. A pure function has no effects and no state
token. A state-pure function may trap or diverge but has no state token. A
call to a function with state effects consumes one state operand and produces
one state result; a call to a state-pure function consumes no state.

**Rationale:** State effects and control effects answer different questions.
A state effect says which memory or external operations a function may
perform; a control effect says whether the function may fail or not return.
Separating them lets the verifier check the state token without forcing a
state token on a function that can only trap. It also lets a pure function
remain free of both, which is necessary for constant folding and for
deterministic evaluation.

**Consequences:** The verifier must check effect sets (V316), effect coverage (V624), profile effect allowance (V625), effect combinations (V628), and state operands (V600, V601). A function that calls an effectful function must declare the
callee's effects. A pass must preserve declared effects and may not remove a
call or instruction whose effects are observable. The interpreter must follow
the effect contract for imports and external calls. The target descriptor and
memory profile must support every declared effect.

**Rejected Alternatives:**

1. **Use a single undifferentiated effect set.** Rejected because a function
   that only traps would have to carry a state token, and a state-pure
   function's lack of a token would not be expressible. The distinction
   between state effects and control effects is required for the signature
   rule and for call contracts.
2. **Infer effects only from the body and require no declaration.** Rejected
   because a caller and a separate compilation unit need a summary before the
   body is available. A declaration that the verifier checks against the body
   gives callers a contract and gives translation validation a target.
3. **Allow arbitrary effect labels from a dialect or plugin.** Rejected
   because the v1 feature set is closed and unknown required effects must be rejected
   before optimization. The closed set keeps the verifier and the memory
   profile total.
4. **Model trapping and divergence as ordinary state effects.** Rejected
   because they do not consume or produce memory authority. Making them state
   effects would force every function that can trap to carry a state token and
   would blur the distinction between a memory effect and a control
   possibility.

**Related Files:** [`12-effects.md`](12-effects.md),
[`02-modules.md`](02-modules.md),
[`14-verifier.md`](14-verifier.md),
[`11-state.md`](11-state.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §4 and §10.6; `coda/.x/spec/semantics.md`
memory/state requirements; `lyren/.x/spec/21-resources.md` effect rows;
`lyren/.x/spec/37-decisions.md` D15 and D31.

## ADR-025: State-pure functions have no state parameter or result

**Status:** Accepted.

**Context:** A state token orders memory effects and carries permission. A
function that cannot touch memory or an external boundary does not need that
authority. The v1 signature rule says a function with one or more state
effects has exactly one `state` parameter first and one `state` result last;
a function with no state effect has neither. A state-pure function may still
trap or diverge. The effect split is fixed by ADR-024.

**Decision:** A function with no state effect has no `state` parameter and no
`state` result. It may declare `trap` and `diverge` control effects. A call to
such a function consumes no state operand and produces no state result. A
function with at least one state effect has exactly one `state` parameter,
first, and exactly one `state` result, last. A call to a state-effect function
consumes one state operand and produces one state result, in the positions
fixed by the signature. A function type is structurally equal only when its
calling convention, effects, parameter types, and result types are equal.

**Rationale:** Forcing a state token through a state-pure function would
overstate its authority and would make its signature depend on a token it
never uses. It would also prevent the verifier from treating such a function
as independent of memory state, which matters for constant folding,
specialization, and separate compilation. The rule also keeps the linearity
obligation local: only functions that actually have state effects must thread
the token.

**Consequences:** The verifier must reject a state parameter or result on a
function with no state effect (V601, V602) and must reject a missing state
operand or result on a state-effect function (V600). Calls must match the
callee's signature exactly (V512, V513). A pass must not add a state token to
a state-pure function without changing its effects and every caller. The ABI
classification for a state-pure function has no state argument or result.

**Rejected Alternatives:**

1. **Give every function a state parameter and result, even a pure one.**
   Rejected because it would make every call consume and produce a linear
   token, forcing state-pure functions to declare a state effect they do not
   have and preventing the verifier from treating them as memory independent.
2. **Keep state in a hidden global or an implicit thread-local context.**
   Rejected because a hidden state would not be an SSA value, would not be
   visible to the verifier, and would break the requirement that every
   continuing path uses the token exactly once.
3. **Make the state token optional in the signature and let the caller
   decide.** Rejected because the signature would no longer determine the
   call's arity and result count. Structural function-type equality and call
   verification require a fixed rule.
4. **Treat a state-pure function as having a state effect because it may
   trap.** Rejected because trapping is a control effect, not a memory effect.
   Conflating them would force a state token on every function that can fail.

**Related Files:** [`12-effects.md`](12-effects.md),
[`19-abi.md`](19-abi.md),
[`11-state.md`](11-state.md),
[`14-verifier.md`](14-verifier.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §3.3, §4, §9.6; `coda/.x/spec/semantics.md`
memory/state requirements; `lyren/.x/spec/41-semantics.md` function and exit
judgments.

## ADR-026: Multiple results are signature-level lists

**Status:** Accepted.

**Context:** Wire v0 has one result per function. Wire v1 needs functions and
instructions that produce several values, including a memory operation that
returns a value and a new state token, an allocation that returns a pointer
and a state token, and a compare-and-swap that returns an old value, a success
flag, and a state token. The master ledger says multiple results are a
signature-level list, not a first-class aggregate, and that `multi` is an
internal name that cannot appear in a struct, enum, array, global, or function
parameter.

**Decision:** A function signature has an ordered parameter list and an
ordered result list. A call instruction produces one SSA value per result in
the callee's result order. A multiple-result value is not a first-class type;
`multi` cannot be used in an aggregate, global, or parameter. The result list
may contain any first-class type allowed by the function rules, including
`state` in the last position when the function has state effects. The result
count is limited to 1,024 by the hard limits.

**Rationale:** A signature-level list preserves the exact number and order of
results without requiring a tuple type that would have to be laid out,
stored, or passed as a first-class value. It matches the existing call
contract and makes the state result position explicit. It also avoids
introducing a tuple type whose layout and equality rules would expand the
closed type set.

**Consequences:** The verifier must check result count and types (V419),
call arity (V512), call signature (V513), and the placement of `state` in the
result list (V602). A call with multiple results must bind all results or use
them in a way the verifier accepts; a result cannot be silently dropped if it
is linear. The interpreter must push results in order. A backend must lower a
multiple-result call to the target convention or an explicit return record,
without changing the source result order.

**Rejected Alternatives:**

1. **Return a tuple aggregate and make it first-class.** Rejected because the
   tuple would need layout, equality, and storage rules, and it would allow a
   multiple-result value to escape into memory or an aggregate. A signature
   list keeps multiple results as a call-level concept.
2. **Keep one result per function and use out pointers for extra values.**
   Rejected because out pointers add memory effects, aliasing, and lifetime
   obligations to an operation that could return a value directly. The v1
   call contract already permits multiple results.
3. **Use a variadic or open result list.** Rejected because the verifier must
   know the exact result count to check a call and to map results to SSA
   values. A fixed signature list makes the count and types explicit.
4. **Make `multi` a type constructor usable anywhere.** Rejected because
   `multi` is not a value type and cannot be stored, laid out, or passed as a
   parameter. Treating it as first-class would create a value with no defined
   representation.

**Related Files:** [`04-values.md`](04-values.md),
[`07-control.md`](07-control.md),
[`03-types.md`](03-types.md),
[`19-abi.md`](19-abi.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §3.3, §5.8, §12.1; `lyren/.x/spec/35-abi.md`
return and output-slot rules; issue
[#17](https://github.com/ubugeeei-prod/lyren/issues/17).

## ADR-027: Function references and indirect calls are in v1

**Status:** Accepted.

**Context:** Closures and function values lower to function references and
indirect calls. The v1 type set includes `fn<...>`, `addr_of @function`
produces a function reference, and `call_indirect` consumes one. The function
type is structural: two function types are equal only when their calling
convention, effects, parameter types, and result types are equal. The target
descriptor may map function references to a function address space. A function
reference bitcast to a pointer is permitted only when the target declares the
mapping.

**Decision:** Function references are values of `fn<...>` type in Wire v1.
`addr_of @function` produces a function reference. `call_indirect` consumes a
function reference and arguments, checks that the signature matches, and
returns the callee's results. The signature match includes calling convention,
effects, parameter types, and result types. An indirect call may trap with T8
or T13 in addition to the callee's traps. A function reference may be bitcast
to `ptr<AS>` and back only when the target uses a function address space and
declares the mapping. A function reference is not a closure; an environment,
if any, is an explicit argument supplied by the front end.

**Rationale:** Closures and higher-order functions cannot be lowered without
an indirect call. A structural function type makes the call check exact and
target independent. Keeping the environment explicit prevents the IR from
inventing a hidden closure representation or a universal function value that
would complicate ABI and layout.

**Consequences:** The verifier must check function references (V519), indirect
call signatures (V515), call arity (V512), and call signature (V513). The
interpreter must check the function reference and dispatch to the matching
callee. A pass must preserve the function reference and its signature; it may
not replace an indirect call with a direct call unless the target is known and
the replacement preserves the same behavior. A backend must lower function
references according to the target ABI. A module must not assume that a
function reference is a data pointer.

**Rejected Alternatives:**

1. **Exclude indirect calls from v1.** Rejected because closures and function
   values are runtime terms that must lower into Coda. Without indirect calls,
   every closure would need a source-language-specific encoding or a direct
   call per known target, which defeats the shared IR.
2. **Represent every function value as a universal two-word closure.**
   Rejected because a universal representation imposes a fixed layout and ABI
   on targets that do not need it, and it hides the difference between a code
   pointer and an environment. The front end supplies the environment
   explicitly.
3. **Use a raw data pointer for every function reference.** Rejected because
   code and data may use different address spaces, and a data pointer does not
   carry a call signature. The function type is the contract.
4. **Allow any indirect call without checking the signature.** Rejected
   because a mismatched call would corrupt the stack or return values. The
   verifier must check the signature before execution.

**Related Files:** [`07-control.md`](07-control.md),
[`03-types.md`](03-types.md),
[`08-pointers.md`](08-pointers.md),
[`19-abi.md`](19-abi.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §3.3, §5.8, §6; `coda/.x/spec/semantics.md`
graph extension and calls; `lyren/.x/spec/28-computation.md` function values
and closures.

## ADR-028: Tail calls are in v1

**Status:** Accepted.

**Context:** Tail calls are a control-flow optimization that preserves the
callee's results while reusing the caller's frame. The v1 terminator set
includes `tailcall` and `tailcall_indirect`. A tail call must match the
caller's result signature, and an indirect tail call additionally checks the
function reference. The master ledger requires that a tail call have no state
or results after the terminator. Tail calls interact with the state token and
with the stack and ABI rules.

**Decision:** Tail calls are part of Wire v1. `tailcall @callee(args)` and
`tailcall_indirect %fn(args)` are terminators. The callee's effects and traps
apply to the caller, and the call must match the caller's result signature
(V514). A tail call consumes the current state token when the caller has one
and produces no further state or results after the terminator. An indirect
tail call also checks the function reference and can trap with T8 or T13. A
tail call may be lowered as a tail jump only when the target and ABI permit
frame reuse; otherwise the backend must preserve the call semantics.

**Rationale:** Tail calls are needed to express tail-recursive and
continuation-style lowering without unbounded stack growth. Making them
explicit terminators lets the verifier check the signature and the state
obligation. Requiring the callee's effects to be included prevents a tail
call from hiding an effect or a trap.

**Consequences:** The verifier must check the tail-call signature (V514), the
function reference for an indirect tail call (V515), and the state operand
(V600, V601). The interpreter must execute the call and return the callee's
results as the caller's results. A backend must either implement a proper tail
call or document that it preserves the semantics without frame reuse. A pass
must not convert an ordinary call to a tail call unless the callee's results
and the caller's results match exactly.

**Rejected Alternatives:**

1. **Exclude tail calls from v1.** Rejected because tail-recursive and
   continuation-style programs would grow the stack without bound, and the
   front end would have to encode a trampoline in memory. A terminator is a
   simpler and verifiable representation.
2. **Make every call a tail call.** Rejected because most calls need to
   continue after the return. A tail call is a distinct control transfer with
   a signature obligation.
3. **Use a continuation-passing style with explicit continuation values.**
   Rejected because it would add a function-value protocol and allocate
   continuations in memory, expanding the runtime representation and the state
   obligations. The v1 terminator covers the same need without a new value
   convention.
4. **Allow an indirect tail call without checking the function reference.**
   Rejected because a mismatched signature could return to the wrong caller
   frame. The signature check is required for every indirect call.

**Related Files:** [`07-control.md`](07-control.md),
[`19-abi.md`](19-abi.md),
[`20-lowering.md`](20-lowering.md),
[`14-verifier.md`](14-verifier.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §6; `coda/.x/spec/semantics.md` graph extension;
`lyren/.x/spec/32-toolchain.md` ABI and stack rules.

## ADR-029: Exceptions and unwinding are absent; traps are terminal

**Status:** Superseded by ADR-064.

**Context:** The v1 instruction and terminator sets have no exception
handling, landing pads, or unwind instructions. The execution contract says a
trap is terminal, and the Lyren execution chapter says a trap does not unwind
across an ABI and does not promise cleanup after a terminal fault. The
out-of-scope list reserves exception handling and unwinding for a later wire
version. The ABI contract says unwinding and cancellation do not cross an
unprepared frame.

**Decision:** Wire v1 has no exceptions and no unwinding. A trap is terminal.
It does not transfer control to a handler, does not unwind the stack, and does
not promise cleanup. A function call, import, or export does not unwind across
its boundary. A front end that models recoverable failure must lower it as a
returned value, an explicit status, or an ordinary control-flow path, not as
an exception. `fail` and `with attempt` lower to a result value or ordinary
control flow, and a recoverable allocation uses an imported external allocator
that returns a pointer and a status. The core `alloc` remains a terminal
T18/T2 trap and is not used to model a recoverable `fail oom`. A trap code
identifies the failure, but the failure remains terminal.

**Rationale:** Exception handling would add landing pads, type-based
dispatch, cleanup metadata, and an unwind ABI to the core. Those constructs
would enlarge the verifier and make the state token interact with stack
unwinding in ways that v1 does not specify. The repository already treats
traps as terminal and requires failure to be explicit in the value or control
flow.

**Consequences:** The verifier must reject unknown trap codes (V318) and
must not accept a cleanup or handler attribute that is not in the closed
instruction set. The interpreter must stop at a trap and must not run a
cleanup path after it. A pass must preserve trap order and must not turn a
trap into an ordinary return. A backend must not install an unwind table for
v1 code unless a later wire version and target profile explicitly require it.
Front ends that need cleanup must emit explicit cleanup instructions on the
normal and error-return paths. A source `fail` handler is lowered to a value
or control-flow path; Coda does not treat it as a recoverable trap. The
lowering record names the source failure type, the handler path, and the
external allocator contract where one is used.

**Rejected Alternatives:**

1. **Adopt Itanium-style exception handling with landing pads.** Rejected
   because it requires unwind tables, personality routines, type dispatch, and
   a cleanup ABI, all of which expand the trusted core and are outside the
   v1 type and instruction sets.
2. **Make a trap recoverable by an explicit handler.** Rejected because the
   repository contract says a trap is terminal and does not promise cleanup
   after a terminal fault. A recoverable failure belongs in the value or
   control flow.
3. **Allow unwinding across an external ABI boundary.** Rejected because the
   ABI contract forbids unwinding or cancellation across an unprepared frame.
   Crossing the boundary would require the foreign caller and callee to share
   unwind metadata.
4. **Use host exceptions as the implementation of Coda traps.** Rejected
   because host exception behavior differs by target and would give a trap a
   non-portable observation. The trap code and termination are the contract.

**Related Files:** [`07-control.md`](07-control.md),
[`13-execution.md`](13-execution.md),
[`19-abi.md`](19-abi.md),
[`14-verifier.md`](14-verifier.md),
[`26-lyren.md`](26-lyren.md),
[`30-execution.md`](../../../lyren/.x/spec/30-execution.md).

**References:** MASTER-LEDGER §1, §6, §7; `coda/.x/spec/semantics.md`
execution and trap rules; `lyren/.x/spec/30-execution.md` terminal trap
policy; `lyren/.x/spec/35-abi.md` no unwind across a boundary.

## ADR-030: Async and coroutine intrinsics are absent; lower to state machines

**Status:** Superseded by ADR-064.

**Context:** Lyren has futures, suspension, cancellation, and scoped tasks with
explicit state transitions. The v1 core does not include async or coroutine
intrinsics; the out-of-scope list reserves them for a later wire version. The
resource contract has a `max_suspensions` field, but the instruction set has
no suspend operation. A front end must lower suspended computation into
ordinary control flow and memory. Source-level suspension is a property of the
runtime and scheduler that runs the lowered state machine; it is not a Coda IR
operation.

**Decision:** Wire v1 has no async or coroutine intrinsics. A front end lowers
a future or suspended computation to an explicit state machine: a state value
in memory, ordinary blocks and terminators, explicit calls, and explicit
cleanup paths. Suspension points become ordinary control-flow edges with
stored state. The state token orders memory and effect operations at each
step. Wire v1 has no suspension instruction, so every v1 function has zero
suspension points and `max_suspensions` must be 0. A nonzero value is rejected
with V627. A source suspension bound is recorded in the lowering record or
observation and belongs to the runtime or scheduler contract, not to the Coda
function. A module that uses an async intrinsic is rejected as an unknown
instruction.

**Rationale:** A suspension point interacts with memory state, cancellation,
and cleanup. Encoding it as a core intrinsic would require a scheduler model,
resumption values, and cancellation semantics that the v1 core does not have.
A state machine expresses the same behavior with ordinary blocks and memory,
so the verifier and the pass pipeline can reason about it with the existing
rules.

**Consequences:** The verifier must reject unknown async instructions (V500)
and unknown opcodes (V500). A front end must lay out the suspended state and
must make the cleanup path explicit. A pass must preserve the lowered state
machine's ordinary control flow, memory, wake behavior, and cancellation
observations; it must not introduce a Coda suspension point. A backend must
lower the state machine like any other module. The resource checker rejects a
nonzero `max_suspensions` with V627 and records the source suspension bound
outside the Coda function.

**Rejected Alternatives:**

1. **Add async and coroutine intrinsics to the v1 core.** Rejected because
   they would require a scheduler, resumption values, cancellation, and
   suspension-aware memory rules, all outside the closed v1 core. The
   repository reserves them for a later wire version.
2. **Use stackful coroutines implemented by the runtime.** Rejected because a
   stackful coroutine requires a runtime stack and a context switch that the
   freestanding and no-alloc profiles cannot assume. A state machine is
   explicit and can be laid out by the front end.
3. **Lower suspension to a host scheduler call.** Rejected because the
   scheduler would become an undeclared external dependency and the module
   could not describe its progress or cancellation contract. The front end
   must emit ordinary control flow.
4. **Ignore suspension in the resource contract.** Rejected because a
   suspended function may retain state across calls. The source suspension
   bound is recorded in the lowering record or observation, and a future wire
   version that adds a suspension instruction can define its Coda-level
   contract. Keeping the v1 field at 0 avoids a false Coda guarantee.

**Related Files:** [`07-control.md`](07-control.md),
[`11-state.md`](11-state.md),
[`12-effects.md`](12-effects.md),
[`14-verifier.md`](14-verifier.md),
[`26-lyren.md`](26-lyren.md),
[`27-roadmap.md`](27-roadmap.md),
[`28-computation.md`](../../../lyren/.x/spec/28-computation.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §1 and §12.2; `lyren/.x/spec/28-computation.md`
future state machine; `lyren/.x/spec/29-concurrency.md` cancellation and
suspension; `lyren/.x/spec/37-decisions.md` D23 through D28.

## ADR-031: SIMD and vector types are reserved for a later wire version

**Status:** Superseded by ADR-064.

**Context:** The v1 type set is closed and has no vector type. The target
descriptors recognize SIMD feature names such as x86_64 `sse2`, `avx2`, and
`avx512f`, aarch64 `neon` and `sve`, and wasm32 `simd128`. A recognized target
feature may appear in the target descriptor, but a v1 instruction or type that
requires an unimplemented feature is rejected with V706 or V711. The
out-of-scope list reserves SIMD and vector types for a later wire version.

**Decision:** SIMD and vector types are not part of Wire v1. The v1 type set
has scalar integers, floats, pointers, aggregates, function references, and
the linear tokens, and no vector constructor. The target descriptor may list a
recognized SIMD feature, but that feature does not create a v1 vector type or
instruction. A module that uses a vector type or a vector operation is
rejected as an unknown type or opcode. The frontend lowers `simd u8 16` and
the lane operations to per-lane scalar code with the same meaning, preserving
unaligned access, tail and fraction handling, masks, reductions, strict
floating evaluation order, reassociation, FMA, and the no-read-past rule. A
backend may use SIMD internally for scalar operations only when it preserves
the scalar semantics and does not require an undeclared feature. The v1
lowering contract and the Lyren 0.15 feature coverage matrix are in
`26-lyren.md` sections 3.10 and 3.11.

**Rationale:** Vector operations have lane semantics, shuffle rules,
alignment requirements, and target-specific feature selection that would
expand the verifier and the translation-validation relation. Keeping them out
of v1 lets the scalar core stabilize first. A recognized feature name is still
useful for target identity and for future modules, so the descriptor may list
it without making it a v1 type.

**Consequences:** The verifier must reject unknown type constructors (V300),
unknown opcodes (V500), and unsupported target operations (V706), and must
check target features (V711). A pass must not introduce a vector operation
when lowering a scalar loop unless the scalar semantics are preserved and the
operation is not part of the v1 wire format. A backend must report a feature
that is required but unimplemented. Tests must include a module that declares
a SIMD feature in its target descriptor without using a vector type, and a
module that uses an unknown vector type and is rejected. The adapter tests
compare scalar and lane results for lengths around lane boundaries, unaligned
and mask cases, reduction order, floating order, and no read past the last
element. Phase 6 adds the vector type, lane instructions, masks, shuffles,
alignment rules, and target feature requirements.

**Rejected Alternatives:**

1. **Include SIMD types and operations in v1.** Rejected because lane
   semantics, shuffles, masks, alignment, and feature selection would enlarge
   the verifier and the validation relation. The v1 core is intentionally
   scalar and aggregate.
2. **Use an opaque vector type with target-specific intrinsics.** Rejected
   because an opaque vector would hide its lane layout and would require a
   target-specific interpretation for every operation. The verifier could not
   check the semantics without a dialect.
3. **Require every target to implement SIMD.** Rejected because not every v1
   target has the same SIMD facilities, and a freestanding target may have
   none. A scalar core works on every target.
4. **Lower all scalar loops to vector operations in the backend.** Rejected
   because a backend may use SIMD only as an implementation choice that
   preserves scalar semantics. It must not require a SIMD feature that the
   target descriptor does not declare.

**Related Files:** [`03-types.md`](03-types.md),
[`05-scalar.md`](05-scalar.md),
[`18-targets.md`](18-targets.md),
[`23-backends.md`](23-backends.md),
[`26-lyren.md`](26-lyren.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §1, §3, §11; `lyren/.x/spec/24-layout.md`
vectorization evidence; `lyren/.x/spec/35-abi.md` target feature rules.

## ADR-032: Aggregate layout is deterministic; padding is unspecified and not poison

**Status:** Accepted.

**Context:** Wire v1 has struct, enum, and array types. The master ledger fixes
the layout algorithm: fields are placed in declaration order at the next
multiple of their alignment; the struct alignment is the maximum field
alignment; the total size is rounded up to the struct alignment. An enum is
laid out as a tag followed by a payload union whose size and alignment are the
maximum of its variants. Padding bytes are unspecified but are not poison and
are not observable through language-level equality. Recursive aggregate
definitions are rejected.

**Decision:** Aggregate layout is deterministic and follows the algorithm in
`type-system.md`. Field order is declaration order. A struct may have zero
fields; it is equivalent to `unit` for layout and has size 0 and alignment 1.
An enum must have at least one variant, and a variant payload may be `unit`.
An array length is an unsigned 32-bit integer; a zero-length array has size 0
and alignment 1. Padding bytes are unspecified, are not poison, and are not
observable through language-level equality. A module cannot override the
layout with a packed or reordered declaration. A target descriptor cannot
illegally override layout (V319).

**Rationale:** A single deterministic layout makes separate compilation,
ABI classification, and translation validation agree. Padding is a
representation artifact; treating it as poison would make a byte copy or a
comparison depend on unspecified contents. Keeping padding unobservable
avoids a source of nondeterminism while still allowing a backend to leave
padding bytes uninitialized.

**Consequences:** The verifier must check aggregate types (V303, V304),
array lengths (V302), alignment (V308), layout overflow (V309), aggregate
field types (V313), and target layout overrides (V319). The interpreter must
compute the same offsets and sizes. A store of an aggregate must write the
declared fields and must not make padding observable. A backend must honor
the layout and must not reorder fields. Serialized output must zero or
otherwise fix padding before export when a foreign representation requires it.

**Rejected Alternatives:**

1. **Allow target-specific packed or reordered layouts.** Rejected because a
   packed layout changes alignment, validity, and ABI classification, and a
   reordered layout changes the observable representation. The v1 contract
   uses one deterministic algorithm and a target descriptor that cannot
   override it illegally.
2. **Treat padding as poison or undefined.** Rejected because padding is not
   a value and is not observable through equality. Poison padding would make
   byte copies and aggregate comparisons depend on unspecified contents.
3. **Use niche or discriminant-sharing layouts.** Rejected because niche
   layouts require a checked exclusion invariant and a target-specific codec.
   Enums are tagged in v1.
4. **Leave aggregate layout unspecified and let each backend choose.**
   Rejected because separate compilation and translation validation need the
   same offsets. An unspecified layout would make an ABI boundary depend on
   the backend revision.

**Related Files:** [`03-types.md`](03-types.md),
[`09-memory.md`](09-memory.md),
[`02-modules.md`](02-modules.md),
[`14-verifier.md`](14-verifier.md),
[`24-layout.md`](../../../lyren/.x/spec/24-layout.md),
[`35-abi.md`](../../../lyren/.x/spec/35-abi.md).

**References:** MASTER-LEDGER §3.2 and §10.3; `lyren/.x/spec/24-layout.md`
layout calculation; `lyren/.x/spec/35-abi.md` native layout and padding;
`lyren/.x/spec/37-decisions.md` D67.
