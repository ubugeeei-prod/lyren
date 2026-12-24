# Static verifier · 4

[← 14-verifier-03](14-verifier-03.md) · [Contents](README.md) · [15-validation →](15-validation.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 4 of 4

## 20. Effect handlers and continuations

This section fixes the verification of the handler features. A module that
uses `coda.v1.handlers` may declare `handler<H>`, `handler_scope`, and
`cont<A, B>`. `H` is a closed row of handled operations with explicit items
and no tail; a handler type whose `H` contains a tail variable or a
malformed item is V633.

### 20.1 Handler values and installation

`handler_new @impl` constructs a handler from an implementation function with
the uniform handler ABI. The implementation must be a defined function whose
signature matches the handled operations. `handler_install %h, state`
consumes the handler and installs it on the current thread's handler stack;
it returns `(handler_scope, state)`. Installing a handler with `H` requires
every item of `H` to be an explicit item of the ambient row. The residual
row is `(ambient \ H) ∪ R_handler`, where `R_handler` is the row of the
handler clauses and their cleanup. A handler whose `H` is not a subset of
the explicit ambient row is V633. The verifier checks that the handler
handles every item of `H` and that the residual row covers the body; a
coverage failure is V631.

`handler_remove %scope, state` removes the handler, runs its cleanup, and
consumes the scope. A `handler_scope` is linear. It must be consumed by
`handler_remove` or by a state-consuming terminator of the current function.
A terminator that consumes the state removes every handler scope of the
function and runs the cleanup before transferring control. A path that
leaves a handler scope live and continues is V603 or V605. The cleanup's
effects are part of `R_handler`.

### 20.2 perform, resume, and abort

`perform @op(args), state` contributes the operation item `@op` and the
`handler` token, consumes and produces the state, and transfers to the
nearest installed handler for `@op`. The handler clause receives the
operation arguments and a one-shot continuation `cont<A, B>`. The
continuation captures the current thread's stack up to the handler and the
state. The continuation is linear and one-shot.

`resume %cont, %value, state` resumes the continuation with a value of type
`A` and returns the operation's result of type `B`; it consumes the
continuation. `abort %cont, %value, state` aborts the continuation, returns
`%value` of type `B` to the perform site, runs the handler's cleanup, and
consumes the continuation. A handler clause must consume its continuation
exactly once by `resume` or `abort`; a clause that returns without consuming
it is V634. A second use of the same continuation is V634. A use of a
continuation after its handler is removed is V634 when the verifier can
prove it and traps with T27 otherwise.

### 20.3 One-shot, escape, and threads

A continuation is valid only while its handler is installed. The verifier
rejects a provable escape with V634. A continuation cannot cross a thread
boundary; a `cont` passed to a thread instruction is V636. A `handler` or
`handler_scope` is thread-local; a cross-thread use is V636. An operation
performed under a handler that does not handle it propagates to the next
handler or to the caller; the function's residual row includes it. A
`perform` with no installed handler in the thread and no matching item in
the function's residual row traps with T28 at run time.

An effect handler does not intercept a trap, an exception, or a
cancellation; those are separate mechanisms. A handler clause that throws
unwinds through the handler, and the handler's cleanup runs during the
unwind. The `try` instruction of section 21 is a handler for `fail<T>`.

## 21. Recoverable failure, exceptions, and unwinding

This section fixes the verification of the failure and exception features.
A recoverable failure is a control effect with a typed value; a trap is
terminal and cannot be caught; an exception unwinds and can be caught. An
uncaught failure and an uncaught exception are distinct termination
outcomes, not T-codes.

### 21.1 Failure and try

`fail<T>` is a built-in control operation whose token image is `fail`. The
`fail T, %value, state` terminator raises a failure with payload `%value` of
type `T`, consumes the state when the function has a state token, and has
the `fail` control effect. A failure type, payload type, or handler that is
malformed is V635. A function that declares `fail` is not total; a function
that catches all of its failures and declares no residual `fail` may be
total in its residual row.

`try @callee(args) catch @handler` calls `@callee` and installs a handler for
the callee's `fail` effects. The handler is a function
`(state, T) -> (R, state)` when the try has a state token, and
`(T) -> (R)` when it is state-pure; the try's result types match the
handler's results and the callee's normal results. The callee's `fail<T>`
effects are discharged. The try's row is `(callee row \ fail<T>) ∪ handler
row`. If the handler itself fails, the try's row includes `fail`. The try
consumes and produces the state when its row contains a state effect; a
state-pure try has no state operand or result. A malformed handler is V635.

### 21.2 alloc_try

`alloc_try` is the fallible allocation instruction. It returns
`(ptr<AS>, i1, state)`: on failure the pointer is null and the flag is 0. It
has the `alloc` effect and traps with T2, T4, and T6 for a size, address
space, or permission error; it does not trap T18. A source allocation failure
is lowered to a check of the flag followed by a `fail` or a result value.
Core `alloc` remains terminal with T2 and T18. A recoverable allocation
failure is never represented by a Coda trap. A malformed `alloc_try` result
type or state position is V635.

### 21.3 Exceptions, throw, and try_exc

An `exception @name : T` declaration gives an exception tag with a payload
type. `throw @name, %value, state` creates an exception object with the tag
and payload and raises it; it is a terminator with the `throw` control
effect and consumes the state. `exception_tag %e` returns the `i32` tag of a
caught exception; `exception_payload T, %e` returns the payload of type `T`
and traps with T29 when the tag or payload type does not match.

`try_exc @callee(args) catch @handler` calls `@callee` and installs an
exception handler for exceptions thrown by the callee. The handler is a
function `(state, exception) -> (R, state)` when the try has a state token,
and `(exception) -> (R)` when it is state-pure; the try's result types match
the handler's results and the callee's normal results. The callee's `throw`
effect is discharged. The try's row is `(callee row \ throw) ∪ handler row`.
A handler that rethrows contributes `throw`. The try consumes and produces
the state when its row contains a state effect; a state-pure try has no
state operand or result. A malformed exception declaration, throw, catch, or
payload operation is V639.

### 21.4 Landing pads and unwinding

`landingpad` is the entry of a handler or cleanup pad. It receives the
exception handle and, when the pad function has a state token, the state
from the unwinder and produces them as results. It is only allowed as the
first instruction of a handler function or of a function-level unwind pad
block. A `landingpad` in any other position is V639.

A function with the `throw` effect may declare an `unwind ^pad` block. The
pad starts with `landingpad`, runs cleanup, and ends with `resume_unwind` or
a normal return when it catches. The pad is entered only by unwinding.
`resume_unwind %e, state` rethrows the exception after cleanup; it is a
terminator with the `throw` effect and consumes the state. A function-level
`unwind ^pad` that is not the entry of a landing pad, or a `landingpad` that
is reachable by an ordinary branch, is V639.

When a frame is unwound, its landing pad runs before its stack origins are
invalidated; the state at the throw point is passed to the pad. Handler
cleanup runs in reverse order. An exception thrown in cleanup replaces the
original exception and unwinds from the cleanup. Unwinding does not cross an
unprepared external frame; a function that can throw across an external
boundary must declare the unwinding ABI contract, and an inconsistent
unwinding ABI or exception table is V726. An exception that crosses a
`nounwind` boundary, or an invalid unwind table or landing pad at a boundary,
is V729.

The exception object is owned by the unwinding runtime. Its lifetime is the
dynamic extent of the handler that catches it. After the handler returns or
resumes the unwind, the exception handle is invalid; a use is V639 or traps
with T29.

### 21.5 Trap boundary and uncaught outcomes

A Coda trap is terminal and cannot be caught. A `fail` is recoverable and
typed. A source `fail` must not lower to a trap. An exception unwinds and
can be caught. An uncaught failure and an uncaught exception at the process
boundary are distinct termination outcomes, not T-codes. A `with attempt`
construct lowers to `try` over an outlined function. A failure from a
joined or awaited thread or task is delivered to the parent; a detached
thread's uncaught failure is an uncaught thread termination. The verifier
checks the failure and exception rows and the landing pad structure; the
termination outcome is defined in
[`13-execution.md`](13-execution.md).

## 22. State regions, garbage collection, dynamic linking, core debug, and feature dispatch

This section fixes the verification of the remaining v1 features.

### 22.1 State regions

A module may declare `region @r`. The effect item `state<@r>` has token image
`region`. A region token `region<@r>` is a linear state token restricted to
the region's origins. A function with the `state<@r>` effect has a
`region<@r>` parameter and result; the position rule is the rule of section
11. A function with only region state effects has the region tokens as its
state tokens and no global `state` token. A function with both has the
global `state` first, then the region tokens in declared order; the results
have the region tokens in declared order, then the global `state` last.

`region_create @r, %ptr, %len, state` partitions the global state. The
region token receives the grants that intersect the range `[%ptr, %ptr +
%len)`; the global state retains the rest. The range must be within a live
origin. `region_join %region, state` returns the region's grants to the
global state. `region_split %region, %cert` partitions a region token by a
disjointness certificate; `region_merge %ra, %rb` merges two `region<@r>`
tokens from a matching split or synchronization split. The certificate and
synchronization rules are the same as for `state_split` and `state_merge`.

A region token's grants are a subset of the state's grants at creation. The
verifier checks that a function with a region effect accesses only the
region's origins; an access outside the region is V612 or V641. A region
token cannot be captured by a future, passed to another thread, or stored in
memory. A region effect is thread-local. A region created and joined within
a function does not escape; the function has no residual region effect, and
the frontend may eliminate the local state. The verifier checks that the
token is consumed exactly once. A malformed region declaration, token,
effect, or authority is V641.

### 22.2 Garbage collection

`gc<AS>` is a non-linear reference to a GC-managed origin. `gc_alloc`
creates a GC origin with the kind `gc` and the initial authority `read`,
`write`, `atomic`, and `volatile`; it has no owner capability. A `free` of a
GC origin is V615 and traps with T11. A GC reference cannot be converted to
or from an integer; `ptrtoint` and `inttoptr` on a GC reference are V617.
`ptr_add` and `ptr_sub` on a GC reference preserve the GC origin and are
allowed within the object. `load`, `store`, `copy`, and `fill` accept a
`gc<AS>` reference where a `ptr<AS>` is expected.

Module globals of GC type are roots. A stack slot marked with `gc_root` is a
root; `gc_unroot` removes the mark. Live SSA values of GC type are roots at
a safepoint. The verifier requires a GC reference stored in a stack slot
across a safepoint to be rooted. `gc_barrier %object, %new, state` records
that `%new` is reachable from `%object`; it has the `gc` effect and traps
with T30 when `%object` is not a GC origin. Every store of a GC reference
into a GC origin must be followed by a `gc_barrier` in the same block with
no intervening safepoint; a missing barrier is V640. `gc_safepoint, state`
is a cooperative safepoint; `gc_collect, state` requests a collection. Both
have the `gc` effect and no trap. A use of a reference to a collected origin
traps with T8.

GC liveness is determined by the collector's roots, not by the state token.
The state token orders mutations, barriers, and safepoints. Each thread has
its own roots. A collection requires all threads to reach a safepoint or be
stopped by the collector. A GC reference in a channel buffer or an exception
object is a root while the channel or exception is live. A malformed GC
reference, root, barrier, or collection is V640. A target that cannot
support GC rejects the module with V723. A GC reference, root, barrier, stack
map, or safepoint that is invalid at a boundary is V728.

### 22.3 Dynamic linking

The `dynamic` state effect covers a dynamic symbol resolution, a library
load or unload, and a dynamic relocation. A module may declare a dynamic
import or a dynamic export; the loader contract is an external assumption
and the verifier checks the declaration and the handle use, not the loader.
`dynamic_load @library, state` returns `(module_handle, state)`;
`dynamic_resolve %handle, @symbol, state` returns `(ptr<AS>, state)`;
`dynamic_unload %handle, state` returns the state. A resolved symbol is an
external origin declared by the loader contract. A pointer to an unloaded
origin traps with T8. A malformed dynamic import, export, loader operation,
or symbol is V642. A malformed dynamic linkage is V721; a target that cannot
support dynamic linking rejects the module with V722. A dynamic symbol,
import, export, interposition, or version that is invalid is V733.

### 22.4 Core debug

A core debug record is metadata. It has no effect token, no instruction, and
no trap. It does not consume the state, does not change trap order, does not
change effects, and does not change a resource bound. The verifier checks
the encoding of a debug record; a record that would alter execution
semantics is V644. A module that uses a core debug record requires
`coda.v1.debug`. A debug section that changes the loadable image or is
inconsistent with the debug model is V731; an inconsistent debug model or
section is V736.

### 22.5 Runtime feature dispatch

`feature_test @feature` returns `i1`: 1 when the running target supports the
named feature, 0 otherwise. It is pure, has no effect, and has no trap. The
target descriptor must declare runtime feature detection support; otherwise
the module is rejected with V725. The result is fixed for one execution. A
pass may fold the result to a constant only when the target descriptor fixes
the feature for the whole program.

A function may carry a `requires { feature }` attribute. Calling a function
whose required feature is absent traps with T33 at the checked entry, unless
the verifier proves the feature is available for the whole target. The
feature requirement is part of the function identity and its ABI. A function
with `requires` cannot be inlined into a caller that lacks the feature unless
the caller guards the call; the pass preserves the guard. A malformed
`feature_test` or `requires` attribute is V643. A target that cannot support
runtime feature detection rejects the module with V725.

### 22.6 Niche layouts and fast-math

A niche layout is a type-layout attribute that encodes a variant in an
unused or invalid bit pattern of a payload type. The verifier checks that the
niche pattern is valid for the payload type, that the encoding is
deterministic, and that the target declares the layout capability; a
malformed niche layout is V650. A niche layout does not change the observable
value semantics; it changes the representation. The type-system fixes the
exact niche syntax and the valid-pattern rules.

A fast-math attribute names a closed set of relaxations (reassociation,
contraction, and the value-domain relaxations the type-system declares) on a
float operation or float type. The verifier checks that the attribute is
attached only to a float operation or type, that every relaxation is in the
closed set, and that the module declares `coda.v1.fastmath`; a failure is
V651. Without a fast-math attribute, every float operation has strict IEEE
754 round-to-nearest-even semantics. With a fast-math attribute, the
operation admits the results of the named relaxations; the reference
interpreter evaluates the strict IEEE 754 result as one admitted outcome, and
the translation-validation relation compares the admitted sets. A fast-math
attribute never changes the trap behavior of a conversion or the ordering of
a memory access.

## 23. SIMD, wide integers, f128, fin, collections, and mutable views

This section fixes the verification rules that the v1 type and instruction
chapters require for the numeric and collection features. The exact type
constructors, instruction mnemonics, and encodings are fixed by
`03-types.md` and the instruction chapters; this section fixes
what the verifier checks and how the runtime traps.

### 23.1 SIMD and vectors

A vector type has an element type and a lane count; a mask type has a lane
count and a lane width. The verifier checks that the element type is a
first-class scalar type, that the lane count and total size are in the closed
set fixed by the type-system, that the layout and alignment match the target,
and that the required target feature is declared; a failure is V645. A mask
used with a vector operation must have the same lane count; a mismatch is
V645. A shuffle or permute index must be in range; an out-of-range index is
V645. A reduction instruction must name the reduction order or use the
canonical tree order fixed by the instruction; a reduction that does not fix
an order is V645.

Vector arithmetic applies the scalar operation to each lane independently.
Strict floating-point order is preserved: lane results are computed in the
declared lane order, each lane uses IEEE 754 round-to-nearest-even, and no
reassociation or fusion occurs unless a fast-math attribute permits it. A
vector reduction evaluates its tree in the fixed order. A vector operation
that can trap evaluates lanes in ascending lane index order; the first lane
that traps determines the trap code and no lane result is written. A vector
load or store checks the whole footprint with the bounds, alignment,
permission, and initialization guards of section 12; a lane index that is a
run-time value and is out of range traps with T22.

An unaligned attribute on a vector or wide access relaxes the alignment
guard. The verifier checks that the target declares unaligned access support
and that the access type is a vector or wide type; otherwise V645. An
unaligned access still checks bounds, permission, and initialization and
traps with T4, T6, or T7; it does not trap with T5 when the target supports
the unaligned access.

### 23.2 Wide integers

`int<N>` and `uint<N>` have a width `N` in the closed range fixed by the
type-system. The verifier checks the width, the layout (size `ceil(N/8)` and
the alignment fixed by the type-system), the arithmetic and shift forms, and
the conversion forms; a failure is V646. Arithmetic wraps modulo `2^N` for
both signed and unsigned types. A signed division or remainder traps with T1
on zero and with T2 on `INT_MIN / -1`; a shift amount at or above `N` traps
with T3. A conversion between wide types and between a wide type and a
closed-width type is `trunc`, `zext`, or `sext` and follows the width rules;
an out-of-range conversion is V646. The overflow-with-overflow forms produce
the wrapped result and a flag computed from the exact mathematical result.

### 23.3 f128

`f128` is IEEE 754 binary128 with a 16-byte layout and 16-byte alignment. The
verifier checks the type, the literal encoding (an exact 128-bit hexadecimal
bit pattern), the arithmetic, comparison, and conversion forms, and the
target support; a failure is V647. A conversion to a narrower float is
`fptrunc` and one from a narrower float is `fpext`; a conversion to an
integer traps with T13 on an out-of-range or NaN value. Strict IEEE 754
round-to-nearest-even applies. A checked conversion whose mathematical
result lies outside the destination's declared range traps with T38. A
target that does not implement `f128`
rejects the module with V647; it must not silently lower `f128` to a narrower
float.

### 23.4 fin range types

A `fin<N>` type carries a closed range `[lo, hi]` and the minimum integer
width that holds the range. The verifier checks the range, the bounds, the
layout, the arithmetic and conversion forms, and the target support; a
failure is V648. A constant outside the range is V648. A conversion into a
`fin` range or an arithmetic result outside the range is a range violation
and traps with T38. A conversion from a `fin` value to an integer is exact.
The type-system fixes the exact `fin` syntax and the checked-operation set.

### 23.5 Collections

A slice or span is a view value carrying an origin, a base, and a length; a
vec is an owned aggregate carrying a base, a length, and a capacity; a tuple
uses the struct layout. The verifier checks the layout, the element type, the
length form, the ownership of a vec, and the release rule; a failure is
V649. An array length is an unsigned 32-bit integer. A slice, vec, tuple, or
array element type must be a first-class non-linear type; a linear element
type is V649. A vec is released by its explicit release or cleanup path; the
verifier checks that a vec is not copied or dropped twice. A slice bounds
access traps with T4 on an out-of-range index. A `channel<T>` element type
follows the channel rule of section 18.3, not the collection rule.

### 23.6 Mutable views

A mutable view (`mut slice` or `mut span`) carries write authority; a shared
view (`slice` or `span`) carries read authority. The verifier checks that a
write through a view uses a mutable view with a write grant covering the
footprint; a write through a read-only view is V649 and traps with T6 at run
time. A mutable view and a shared view of the same range may coexist only
with a verified split or certificate; an unpartitioned overlap is V606 or
V649. A view cannot outlive its origin; the verifier checks the origin is
live at the access, and a use of a view into a freed or invalidated origin is
V613 or traps with T8. A view may be stored in memory as a view value; its
origin, base, and length are checked at each access.

### 23.7 Trap mapping for the numeric and collection features

The numeric and collection features add no trap codes of their own; they use
the existing numeric codes and the target-specific T38 range code as
follows: T1 for integer division by zero, T2 for signed
division overflow and pointer arithmetic overflow, T3 for shift range, T4 for
out-of-bounds access, T5 for alignment, T6 for permission, T7 for
uninitialized access, T13 for an out-of-range or NaN float-to-integer
conversion or a value that cannot be encoded at a load, store, or call
boundary, T18 for resource exhaustion, T22 for an invalid run-time operation
such as an out-of-range dynamic lane index, and T38 for a `fin`, `f128`, or
wide-integer range violation. A static violation is reported with V645-V651
before execution. The boundary between T13 and T38 is fixed: T38 is a range
violation of a `fin` value, a checked `f128` conversion, or a wide-integer
conversion; T13 is an out-of-range or NaN numeric conversion and an
unencodable load, store, or call-boundary value.

## 24. Target capability and ABI checks

The target capability checks of section 6 are refined as follows. A module
that uses a v1 feature must declare the corresponding `coda.v1` feature
(V116) and must target a descriptor that supports the feature. The
capability check runs in stage 1 after the descriptor fields are validated
and before any instruction-level check:

- thread creation, join, await, race, detach, a thread handle, or the
  `blocking` effect requires a target thread capability and a profile with
  `thread_scope` `process` or `device`; otherwise V720. A thread entry or
  thread ABI that is inconsistent with the target is V727.
- a dynamic import, export, loader, relocation, or symbol requires a target
  dynamic-linking capability; otherwise V722. A malformed dynamic linkage is
  V721.
- a GC reference, root, barrier, or collection requires a target GC
  capability; otherwise V723.
- an exception declaration, throw, catch, landing pad, or unwind requires a
  target unwind capability; otherwise V724. An unwind ABI or exception table
  inconsistent with the target is V726.
- a `feature_test` or `requires` attribute requires a target runtime feature
  detection capability; otherwise V725.
- address space 6 requires the target to declare it; otherwise V707.
- a component target, WIT world, or Canonical ABI operation requires the
  component profile and its identity records; a missing or inconsistent
  component block is V738, and an invalid component boundary operation is
  V730.
- a board target requires the board block and its vector table, startup, and
  interrupt records; an invalid board block is V737, and an invalid vector
  table, startup, or interrupt handler is V734.

The ABI extension records are checked against the ABI extension flags; a
missing, malformed, or mismatched record is V735. A link that mixes feature
variants without a guard or dispatch edge is V732. A debug section that
changes the loadable image is V731; an invalid debug model is V736. An
invalid symbol versioning model or version is V739.

The target capability check does not depend on the function body; it is
established from the module feature set, the declarations, and the target
descriptor. A module that declares a feature but uses no construct of it is
not canonical: the feature set is minimal, a module declares a feature only
when it uses a construct of that feature, and an unused declaration is V116.
A module that uses a construct without declaring its feature is V116. A
module that declares a feature the target cannot support is V720-V727 as
above; the target metadata and identity codes V728-V739 apply as stated in
section 6.

## 25. Trap codes and the verifier boundary

The trap code set is T0 through T38. T36-T38 are the target-specific codes
declared by the target descriptor and the target/ABI contract. The verifier
checks that every `trap` terminator uses a code in the closed set (V318). The
new codes T24-T38 are:

| Code | Name | Meaning |
| --- | --- | --- |
| T24 | `thread_error` | invalid thread handle or thread operation |
| T25 | `channel_error` | invalid channel operation, including a send on a closed channel |
| T26 | `future_error` | invalid future or task operation, including a take or await on a non-ready handle |
| T27 | `continuation_error` | invalid continuation operation, including use after handler removal |
| T28 | `unhandled_operation` | a perform has no installed handler |
| T29 | `exception_error` | invalid exception handle or malformed exception operation |
| T30 | `invalid_gc_operation` | invalid GC operation, including a barrier on a non-GC origin |
| T31 | `invalid_region` | invalid region token or region authority use |
| T32 | `dynamic_link_error` | dynamic symbol resolution, load, unload, or relocation failure |
| T33 | `feature_unavailable` | required target feature absent at run time |
| T34 | `suspension_limit` | declared `max_suspensions` bound exceeded |
| T35 | `operation_limit` | declared `max_ops` bound exceeded |
| T36 | `board_fault` | board vector table, startup, interrupt, or memory-map access is invalid |
| T37 | `component_abi_violation` | Canonical ABI lift, lower, borrow, handle, or component boundary is invalid |
| T38 | `range_violation` | `fin`, `f128`, or wide-integer conversion is out of range |

T0 through T23 are unchanged. T24-T35 are the feature codes of the effects
and concurrency specification, and T36-T38 are the target-specific codes of
the target and ABI specification. They are distinct from the verifier codes
V630-V651 and V720-V739: a verifier rejection has no execution trace and no
trap; a runtime violation of an accepted module traps with the T-code. A
target-specific trap code is declared by the target descriptor and the
target/ABI contract. A data race is an invalid
execution, not a trap. An uncaught failure and an uncaught exception are
distinct termination outcomes, not T-codes. The verifier does not decide
which trap is reachable; it checks that the instruction and its code are
legal, and the interpreter applies the guards of
[`13-execution.md`](13-execution.md) in their fixed order.
