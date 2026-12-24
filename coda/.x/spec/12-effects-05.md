# Effects and concurrency · 5

[← 12-effects-04](12-effects-04.md) · [Contents](README.md) · [13-execution →](13-execution.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 5 of 5

## 21. Exceptions and unwinding

### 21.1 Exception values and throw

`exception` is an opaque non-linear handle type. A module may declare:

```
exception @parse_failed : i32
```

The declaration gives an exception tag with a payload type. `throw @name,
%value, state` creates an exception object with the tag and payload and
raises it. It is a terminator with the `throw` control effect; it consumes
the state. `exception_tag %e` returns the `i32` tag of a caught exception;
`exception_payload T, %e` returns the payload of type `T` and traps with T29
when the tag or payload type does not match.

`try_exc @callee(args) catch @handler` calls `@callee` and installs an
exception handler for exceptions thrown by the callee. The handler is a
function `(state, exception) -> (R..., state)` when the try has a state
token, or `(exception) -> (R...)` when it is state-pure; the try's result types
match the handler's results and the callee's normal results. The callee's
`throw` effect is discharged. The try's row is
`(callee row \ throw) ∪ handler row`. A handler that rethrows contributes
`throw`. The try consumes and produces the state when its row contains a
state effect; a state-pure try has no state operand or result.

### 21.2 Landing pads, cleanup, and resume

`landingpad` is the entry of a handler or cleanup pad. It receives the
exception handle and, when the pad function has a state token, the state
from the unwinder and produces them as results; it is only allowed as the
first instruction of a handler function or of a function-level unwind pad
block.

A function with the `throw` effect may declare an `unwind ^pad` block. The
pad starts with `landingpad`, runs cleanup, and ends with `resume_unwind`
or a normal return when it catches. The pad is entered only by unwinding.
`resume_unwind %e, state` rethrows the exception after cleanup; it is a
terminator with the `throw` effect and consumes the state.

When a frame is unwound, its landing pad runs before its stack origins are
invalidated; the state at the throw point is passed to the pad. Handler
cleanup runs in reverse order. An exception thrown in cleanup replaces the
original exception and unwinds from the cleanup.

The exception object is owned by the unwinding runtime. Its lifetime is
the dynamic extent of the handler that catches it. After the handler
returns or resumes the unwind, the exception handle is invalid; a use of it
is V639 or traps with T29.

### 21.3 Trap boundary, async, and threads

A trap is terminal and cannot be caught. An exception unwinds and can be
caught. An uncaught exception is a distinct termination outcome, not a
T-code. A function that can throw declares `throw`, not necessarily `trap`.

An exception thrown in a future body propagates to the poller; the poll
instruction's row includes `throw`. A cancellation cleanup that throws
propagates as an exception. A child thread's uncaught exception is
delivered to join or await as an exception in the parent; a detached
thread's uncaught exception is an uncaught thread termination.

The unwinding ABI is an external contract. It defines the exception object
layout, the personality routine, the landing pad table, the frame
unwinding, the rule that unwinding does not cross an unprepared external
frame, and the catch and resume protocol. The ABI and backend owners record
the convention. A target that cannot support unwinding rejects the module
with V724.

## 22. Dynamic linking, core debug, and runtime feature dispatch

### 22.1 Dynamic linking

The `dynamic` state effect covers a dynamic symbol resolution, a library
load or unload, and a dynamic relocation. A module may declare a dynamic
import or a dynamic export; the loader contract is an external assumption
and the verifier checks the declaration and the handle use, not the
loader.

- `dynamic_load @library, state` returns `(module_handle, state)`. Effects:
  `dynamic`, `external`. Traps: T32, T18.
- `dynamic_resolve %handle, @symbol, state` returns `(ptr<AS>, state)`. The
  pointer has an external origin declared by the loader contract. Effects:
  `dynamic`, `external`. Traps: T32.
- `dynamic_unload %handle, state` unloads the library and invalidates its
  origins. Effects: `dynamic`, `external`. Traps: T32.

A `dynamic_resolve` result is an external origin; its signature and
lifetime are recorded by the loader contract. A call through the resolved
pointer uses `call_indirect` with the declared function type. A pointer to
an unloaded origin traps with T8. The reference interpreter binds a
dynamic import statically when the symbol is available; it does not model
dynamic loading or relocation, and a run that depends on them is
`Inconclusive(unsupported_model)`. A target that cannot support dynamic
linking rejects the module with V722.

### 22.2 Core debug

A core debug record is metadata. It has no effect token, no instruction,
and no trap. It does not consume the state, does not change trap order,
does not change effects, and does not change a resource bound. The
verifier checks the encoding of a debug record; a record that would alter
execution semantics is V644. A pass must preserve the debug record when the
artifact carries it. The `coda.v1.debug` feature is required for a core
debug record.

### 22.3 Runtime feature dispatch

`feature_test @feature` returns `i1`: 1 when the running target supports the
named feature, 0 otherwise. It is pure, has no effect, and has no trap. The
target descriptor must declare runtime feature detection support; otherwise
the module is rejected with V706. The result is fixed for one execution. A
pass may fold the result to a constant only when the target descriptor
fixes the feature for the whole program.

A function may carry a `requires { feature, ... }` attribute. Calling a
function whose required feature is absent traps with T33 at the checked
entry, unless the verifier proves the feature is available for the whole
target. The feature requirement is part of the function identity and its
ABI. A function with `requires` cannot be inlined into a caller that lacks
the feature unless the caller guards the call; the pass preserves the
guard. The `coda.v1.feature_dispatch` feature is required. A malformed
`feature_test` or `requires` attribute is V643. A target that cannot
support runtime feature detection rejects the module with V725.
