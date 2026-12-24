# Operational semantics

[← 12-effects-05](12-effects-05.md) · [Contents](README.md) · [13-execution-02 →](13-execution-02.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 1 of 3

This chapter continues in the following files.

- [13 · 4. Transition rules for terminators and control](13-execution-02.md)
- [13 · 10. Futures, tasks, suspension, and cancellation](13-execution-03.md)

Status: normative Wire v1 reference-interpreter contract. This file is part
of [verification](13-execution.md). The authoritative list of instructions, terminators,
trap codes, limits, effects, targets, and error codes is
[`36-registry.md`](36-registry.md). The scalar contract of Wire v0 is in
[`semantics.md`](semantics.md). The static legality rules are in
[`14-verifier.md`](14-verifier.md). Where this file and
36-registry.md differ, 36-registry.md is authoritative and this file is
corrected.

The reference interpreter is the definition of execution for Wire v1. It is
deterministic, bounded, and independent of a host processor. It executes only
a module that the v1 verifier has accepted. A verifier rejection precedes
execution and has no trace. This file defines the interpreter state, the
transition rules for every instruction and terminator, the trap order, the
fuel and engine limits, the inconclusive result, and the relation to the v0
scalar semantics.

The v1 feature set of ADR-064 is part of this contract. The interpreter
models threads and an explicit scheduler, thread-local storage, channels,
blocking, futures and tasks, suspension and cancellation, effect handlers and
one-shot continuations, recoverable failure, state regions, garbage
collection, exceptions and unwinding, dynamic symbol resolution, runtime
feature dispatch, SIMD lanes, wide integers, `f128`, `fin`, collections, and
mutable views. The core execution model of sections 1 through 8 remains the
model for a module that uses only the core features; sections 9 through 18
extend it for the v1 features.

## 1. Execution model and notation

Execution starts from an accepted module and an exported function invoked at
its declared arity. The entry thread is created with an entry frame whose
parameters are bound to the invocation arguments, and execution proceeds one
transition at a time. Each transition executes exactly one instruction or one
terminator on the current thread. There is no implicit step inside an
instruction. A call instruction executes the callee's entry setup as part of
the same transition that performs the call and pushes the callee frame; entry
setup costs zero work units.

Write a configuration as `C = (Th, M, E, fuel, steps, B, S)` where:

- `Th` is the thread table, a nonempty map from thread identity to a thread
  record `(frames, state, handlers, tls, status)`. The thread record holds
  the thread's frame stack, its current state token, its handler stack, its
  thread-local instances, and its status (`ready`, `blocked`, `suspended`,
  `finished`, or `cancelled`). The entry thread has identity 0. The current
  thread is selected by the scheduler.
- `M` is the shared memory model, described in section 2. It contains the
  byte store, the allocation table, the channel table, the future and task
  table, the GC root and barrier state, and the dynamic loader table.
- `E` is the external trace, described in section 2.7.
- `fuel` is the remaining work budget, a nonnegative integer or the special
  value unbounded.
- `steps` is the number of transitions performed so far.
- `B` is the declared run budget: the fuel limit, stack limit, memory limit,
  allocation limit, trace-event limit, frame limit, operation limit, live
  heap limit, and suspension limit.
- `S` is the scheduler input: an explicit schedule or a deterministic
  round-robin over ready threads by default. For a module that does not use
  `coda.v1.threads`, `Th` has one thread and `S` has no choice.

Write `C ⊢ i →_{w} C'` for a transition that executes instruction or
terminator `i`, charges `w` work units, and yields configuration `C'`. A
transition either produces `C'` or terminates the run with a trap. A trap is
not a configuration: the run ends with `Trap(code)` and the trace collected
before the trap.

An observable result is one of:

- `Return(v*)`: the outermost frame returned the values `v*`.
- `Trap(code)`: execution trapped with the T-code `code`.
- `UncaughtFailure(tag, value)`: a recoverable failure reached the process
  boundary with no matching handler.
- `UncaughtException(tag, value)`: an exception reached the process boundary
  with no matching handler.
- `InvalidExecution(reason)`: the run violated a dynamic rule that is not a
  trap, such as a data race between threads.
- `Inconclusive(reason)`: the interpreter stopped without a program-level
  termination, for one of the reasons in section 6.
- `Diverge`: a classification of an infinite run. A bounded interpreter
  never returns `Diverge`; it returns `Inconclusive` when its budget stops
  the run. `Diverge` is used only in statements about the mathematical
  semantics.

The observation of a finite run is the tuple `(termination, values, trace,
memory)`. The trace is the external trace of section 2.7. The memory is the
initialized byte contents of every live origin, indexed by origin identity.
Origins are matched up to a lifetime-preserving injection when two runs are
compared, as required by the pass obligations. The allocation counters and
the work count are part of the run summary but are not externally observable
by the program.

## 2. Interpreter state

### 2.1 Frames

A frame is a record `(fid, block, pc, env, cont, stack_slot)`:

- `fid` is the function identity: the module symbol and its signature.
- `block` is the current block label.
- `pc` is the index of the next instruction in the current block.
- `env` is a map from local SSA names and block parameters to values. It
  contains every value defined in the function that is still needed and the
  block parameters currently bound.
- `cont` is the continuation record for a suspended caller: the result
  bindings to fill when the callee returns. For the entry frame, `cont` is
  the outermost return marker.
- `stack_slot` is the storage the frame occupies in the stack accounting of
  section 5.

A frame is created with its entry block parameters bound to the call
arguments or to the invocation arguments. The frame's `pc` starts at the
first instruction of the entry block. When a terminator transfers to a
successor block, the frame's `block` becomes the successor label, its `pc`
becomes the first instruction of that block, and its block parameters are
assigned from the edge arguments. The frame is not recreated for an ordinary
branch; only a call creates a new frame.

The frame storage is computed statically from the function: the target
pointer width multiplied by the number of function parameters, block
parameters, and instruction results in the function, rounded up to the stack
alignment. A state value and a certificate value occupy one pointer-width
slot in this accounting. The frame storage is charged when the frame is
pushed and released when the frame is popped.

### 2.2 Stack

The frame stack is ordered from the outermost frame to the current frame. A
call pushes a new frame above the current frame and suspends the caller in
place; the caller's `pc` has already advanced past the call instruction and
its `cont` names the result bindings. A return pops the current frame; if a
caller frame remains, the return values are bound into the caller's
continuation and the caller becomes current; otherwise the run ends with
`Return(v*)`.

The stack limit is checked before a frame is pushed. If pushing the frame
would make the total stack bytes exceed the stack limit, the run traps with
T19 before the call takes effect. T19 is a run-contract trap and is not part
of the function effect set. The caller's arguments have already been
snapshotted for the call, but the callee frame is not pushed and no callee
effect occurs. A tail call replaces the current frame when the target and
ABI permit frame reuse; the reference interpreter models a tail call as a
return of the callee's results to the caller's caller without growing the
stack beyond the current frame, and the stack check uses the frame that
would remain.

### 2.3 Blocks and instruction pointers

A block is a label with a list of block parameters and a sequence of
instructions ending in exactly one terminator. The verifier has checked
that the block has exactly one terminator and that the terminator is the
last element. The interpreter maintains the invariant that the current
`pc` points at an instruction or at the terminator. After executing a
non-terminator instruction, `pc` advances by one. After executing a
terminator, control transfers as specified in section 4.

The interpreter does not fetch instructions from an invalid block; the
verifier has checked that every branch target is a block and that every
value operand refers to a definition. The interpreter still checks the
runtime guards of every instruction.

### 2.4 Values

A value is a tagged record. The tags are:

- `int(width, bits)`: an integer of a width in the closed set 1, 8, 16, 32,
  64, or 128 bits or of an arbitrary width `N` declared by `int<N>` or
  `uint<N>`. The bits are an unsigned residue in `[0, 2^width)`. Signed
  interpretation is computed from the bits on demand.
- `float(width, pattern)`: an IEEE 754 binary16, binary32, binary64, or
  binary128 bit pattern. NaNs are not canonicalized.
- `fin(lo, hi, bits)`: a range value with a closed range `[lo, hi]` and an
  unsigned residue that lies in the range. A residue outside the range is
  not a value; the operation that would produce it traps with T38.
- `vector(elem, lanes)`: a vector value with a fixed lane count and a
  per-lane element value; `mask(lanes, bits)`: a mask value with a fixed
  lane count and a bit pattern. The lanes are ordered from 0.
- `slice(origin, base, len)`, `mut_slice(origin, base, len)`,
  `span(origin, base, len)`, and `mut_span(origin, base, len)`: view values
  carrying an origin, a base address, and a length. `vec(origin, base, len,
  cap)`: an owned collection value. `tuple(values)`: a tuple value using the
  struct layout.
- `gc(as, origin, offset)`: a shared GC reference with an address space, an
  origin, and an offset. It is not linear and carries no owner capability.
- `channel(id)`, `waker(id)`, `module_handle(id)`: non-linear runtime
  handles. `exception(tag, payload, id)`: an opaque caught-exception handle.
  `future(id)`, `task(id)`, `thread(id)`, `cont(id)`, `handler(id)`,
  `handler_scope(id)`: linear runtime handles. `region(token)`: a linear
  region state token.
- `poll(ready, value)` or `pending`: the built-in `poll<T>` value.
  `channel_result(closed)` or `channel_result(value, value)`: the built-in
  `channel_result<T>` value.
- `ptr(as, address, origin, offset)`: a pointer in address space `as`. The
  `origin` is either an origin identifier or the special value `none`.
  `offset` is a signed 64-bit byte offset within the origin. A null pointer
  is `ptr(as, 0, none, 0)`.
- `fn(symbol)`: a function reference to a module function or import.
- `struct(fields)`: a map from field name to value.
- `enum(tag, payload)`: a zero-based variant index and the payload value.
- `array(elements)`: an ordered sequence of values.
- `unit`: the single unit value.
- `state(token)`: a state token, described in section 2.5.
- `cert(id)`: a disjointness certificate, described in section 2.5.
- `never`: no value exists; a value of type `never` cannot be produced by a
  terminating instruction.

The type of every value is known from the verifier's typing. The interpreter
does not retype values; it checks the runtime guards that the type system
does not decide.

Integer arithmetic is computed on the unsigned residue and interpreted by the
instruction. Wrapping arithmetic reduces modulo `2^width`. A signed
operation interprets the residue as two's complement. A shift amount is
interpreted as an unsigned integer; a rotate amount is reduced modulo the
width. A comparison predicate returns an `i1` value.

### 2.5 State tokens, certificates, origins, and permissions

A state token is a value `state(token)` with:

- `id`: a fresh token identifier.
- `seq`: a monotonically increasing sequence number used to order effects
  within a path.
- `authority`: a finite set of grants. A grant is `(origin, [lo, hi),
  permission)` where `permission` is one of `read`, `write`, `atomic`,
  `volatile`, `mmio`, or `execute`. There is no `free` permission: `free`
  is checked as a `write` grant covering the full extent plus the owner
  capability.

The memory operations of a function consume the current state token and
produce a new token. The new token has a fresh `seq` and an updated
`authority`. The interpreter keeps the token's `seq` so that effects on a
path are ordered. A token is linear: it is consumed exactly once. A branch
passes the same token value to the selected successor edge; the interpreter
does not duplicate it. A join takes the token that arrives on the executed
path; the join intersects the grant sets of the incoming paths.
`state_split` partitions the `write`, `atomic`, `volatile`, and `mmio`
grants of one token into two tokens using a certificate and may duplicate
`read` grants. `state_merge` produces one token whose authority grant set is
the union of the two operands' grant sets. Overlapping grants that are not
the same grant are a merge violation. A merge cannot mint a grant that is
not present in either operand.

An allocation origin is a record with a unique identifier, an address space,
a base address, a size, a kind (`heap`, `arena`, or `stack`), a live flag,
an initialized byte set, an initial grant set, and the token that owns it.
Every `alloc` creates a fresh origin even when the address is reused. The
reference interpreter uses a monotonic bump allocator per address space and
does not reuse a freed address, so every origin has a distinct address. A
global has a static origin created at module load and live for the whole run.
A stack allocation has automatic lifetime ending at the return of the
function that allocated it.

A certificate is a value `cert(id)` produced by `cert_disjoint` from two
pointer and length pairs. The certificate records the two origins, the two
byte ranges, and the fact that the ranges are disjoint. The verifier checks
the certificate's static validity. The certificate is a proof and has no
runtime representation; `state_split` performs no runtime certificate check
and has no runtime trap. The interpreter checks only that a certificate
value is consumed by `state_split`, not by another instruction.

### 2.6 Memory

The memory model `M` has two components:

- The byte store: a partial map from `(address_space, address)` to an
  initialized byte value. A byte not in the map is uninitialized. A byte
  outside every live allocation is unmapped.
- The allocation table: a map from origin identifier to allocation record,
  plus the set of static global origins.

A store writes exactly the bytes of its footprint and marks them initialized.
A copy reads the source footprint and writes the destination footprint; it
checks both ranges and the overlap rule before writing any byte. A fill
writes the same byte to every byte of its footprint. A load reads the
footprint, checks that every byte is initialized, decodes the value according
to the declared type and the target endianness, and yields the value. The
decoding of a value from bytes checks that the representation is valid for
the type; an invalid representation is a trap, not a value. Padding bytes are
not read by a typed load and are not observable through language-level
equality.

The target descriptor fixes the byte order, pointer width, pointer alignment,
stack alignment, and the legal address spaces. A memory access uses the
address space named by its pointer type. A pointer's `address` is the target
address in that space; the `origin` and `offset` identify the allocation and
the position within it.

### 2.7 External trace

The external trace `E` is an ordered sequence of events. The interpreter
appends an event when the program crosses an external boundary. The event
kinds are:

- `trace(event_id)`: a `trace` instruction emitted the event id.
- `external_call(symbol, args_digest, outcome)`: a call to an import or an
  external function completed. The outcome is the returned values or the
  failure code. The arguments are recorded by value digest, not by host
  address.
- `volatile_load(as, address, size, value)` and
  `volatile_store(as, address, size, value)`: a volatile access.
- `mmio_load(as, address, size, value)` and
  `mmio_store(as, address, size, value)`: an MMIO access.
- `atomic(op, as, address, size, ordering, value)`: an atomic operation.
  The `value` is the observed old value or the stored value according to the
  operation.

A trap is not an event in `E`; the run's termination is `Trap(code)`. The
trace collected before the trap is retained and is part of the observation.
Allocation and free are internal state changes; the run summary records their
counts and sizes, and the final memory records their effect. The trace is
append-only and its order is the program's effect order.

### 2.8 Threads, handlers, channels, futures, GC, regions, and dynamic state

The v1 feature state is part of the configuration.

- **Thread table.** Each thread record holds its frame stack, state token,
  handler stack, thread-local instances, and status. The entry thread has
  identity 0. A spawn creates a child thread with a child state token and
  status `ready`; a join, await, or race observes the child's completion; a
  detach removes the parent's handle while the child continues. A thread's
  private origins are invalidated at thread exit; its shared origins remain in
  `M` and are merged into the parent at join or await.
- **Handler stack.** Each thread has an ordered stack of installed handlers.
  A handler record holds its handled row `H`, its clauses, its cleanup, and
  its scope identity. A `perform` finds the nearest handler whose `H` contains
  the operation. A continuation captures the stack segment up to that handler
  and the state token; it is valid only while the handler is installed.
- **Channel table.** A channel record holds its capacity, its FIFO buffer, its
  closed flag, and its blocked senders and receivers. A send enqueues a value
  or waits; a receive dequeues a value or waits; a close sets the closed flag
  and wakes waiters. A send happens-before the corresponding receive.
- **Future and task table.** A future record holds its body, its non-linear
  captures, its status (`created`, `suspended`, `ready`, `complete`,
  `cancelled`, or `dropped`), its waker set, and its result. A task record
  holds its future, its task state token, and its executor status. A
  suspended future stores no state token.
- **GC state.** The GC state holds the GC origins, the root set (module
  globals of GC type, `gc_root` stack slots, live SSA GC values at a
  safepoint, channel buffers, exception objects, and thread-local instances),
  the barrier edges, the safepoint set, and the collection status. A
  collection requires all threads to reach a safepoint or be stopped.
- **Region tokens.** A region record holds its region identity, its grants,
  its thread owner, and its live status. A region token is thread-local.
- **Exception objects.** An exception object holds its tag, its payload, its
  identity, and the dynamic extent of the handler that catches it. A caught
  exception handle is valid only during that extent.
- **Dynamic loader table.** A loader record holds the loaded libraries, the
  resolved symbols, the external origins they create, and the unload state.
- **Thread-local instances.** A thread-local declaration has one instance per
  thread, created at thread start with the initializer and invalidated at
  thread exit. The instance is a root when it holds a GC reference.

## 3. Transition rules for values and scalar instructions

The following rules define the value produced by each scalar instruction.
The verifier has already checked the types and operand counts. A rule that
can fail lists its traps in the guard order of section 4.1.

### 3.1 Constants, addresses, and selection

- `const`: appends the literal value of the declared type. An integer literal
  is a residue of the declared width; a float literal is the exact bit
  pattern; a `null` pointer literal is `ptr(as, 0, none, 0)`. No trap.
- `addr_of @symbol`: for a global, appends `ptr(as, base, origin, 0)` where
  `origin` is the global's static origin and `as` is the global's address
  space. For a function, appends `fn(symbol)`. No trap.
- `select`: evaluates the condition and the two selected values. The
  condition is `i1`. The selected type is first-class and non-linear. The
  result is the selected value. No trap.
- `bitcast`: reinterprets the source bit pattern as the destination type of
  the same size. An integer-to-integer bitcast of equal width is the
  identity. A float-to-integer bitcast preserves the bit pattern. A
  pointer-to-pointer identity bitcast preserves address space. A function to
  pointer bitcast yields a pointer with the function's address and an origin
  from the target's function address space. No trap.

### 3.2 Integer arithmetic and bit operations

The operands have the same integer type `iN`. The results below are reduced
modulo `2^N` where the operation wraps. Write `u(x)` for the unsigned
residue and `s(x)` for the signed interpretation.

| Mnemonic | Result | Traps |
| --- | --- | --- |
| `add` | `u(a) + u(b) mod 2^N` | none |
| `sub` | `u(a) - u(b) mod 2^N` | none |
| `mul` | `u(a) * u(b) mod 2^N` | none |
| `udiv` | `u(a) / u(b)` | T1 when `u(b) == 0` |
| `sdiv` | `s(a) / s(b)` truncated toward zero | T1 when `s(b) == 0`; T2 when `s(a) == INT_MIN` and `s(b) == -1` |
| `urem` | `u(a) mod u(b)` | T1 when `u(b) == 0` |
| `srem` | `s(a) mod s(b)` with the sign of `s(a)` | T1 when `s(b) == 0`; T2 when `s(a) == INT_MIN` and `s(b) == -1` |
| `shl` | `u(a) << u(b) mod 2^N` | T3 when `u(b) >= N` |
| `lshr` | `u(a) >> u(b)` | T3 when `u(b) >= N` |
| `ashr` | arithmetic shift of `s(a)` right by `u(b)` | T3 when `u(b) >= N` |
| `rotl` | rotate left by `u(b) mod N` | none |
| `rotr` | rotate right by `u(b) mod N` | none |
| `and` | `u(a) & u(b)` | none |
| `or` | `u(a) \| u(b)` | none |
| `xor` | `u(a) ^ u(b)` | none |
| `not` | `~u(a) mod 2^N` | none |
| `ctlz` | count of leading zero bits; `N` when `u(a) == 0` | none |
| `cttz` | count of trailing zero bits; `N` when `u(a) == 0` | none |
| `ctpop` | population count | none |
| `bitreverse` | reverse all `N` bits | none |
| `bswap` | reverse the byte order; `N` is 8, 16, 32, 64, or 128 | none |
| `umin` | `min(u(a), u(b))` | none |
| `umax` | `max(u(a), u(b))` | none |
| `smin` | `min(s(a), s(b))` | none |
| `smax` | `max(s(a), s(b))` | none |
| `uadd_with_overflow` | `(u(a) + u(b) mod 2^N, carry)` | none |
| `sadd_with_overflow` | `(s(a) + s(b) wrapped, signed overflow)` | none |
| `usub_with_overflow` | `(u(a) - u(b) mod 2^N, borrow)` | none |
| `ssub_with_overflow` | `(s(a) - s(b) wrapped, signed overflow)` | none |
| `umul_with_overflow` | `(u(a) * u(b) mod 2^N, high product nonzero)` | none |
| `smul_with_overflow` | `(s(a) * s(b) wrapped, signed overflow)` | none |
| `icmp` | `i1` from the predicate on `a` and `b` | none |

The overflow flag of a `*_with_overflow` instruction is `i1` and is computed
from the exact mathematical result, not from the wrapped result. For
pointers, `icmp` allows only `eq` and `ne`; the verifier has rejected any
other predicate.

### 3.3 Floating-point arithmetic and conversion

All floating-point operations use IEEE 754 semantics with round-to-nearest-
even. NaNs are not canonicalized. Fast-math flags do not exist in v1.

| Mnemonic | Result | Traps |
| --- | --- | --- |
| `fadd` | IEEE addition | none |
| `fsub` | IEEE subtraction | none |
| `fmul` | IEEE multiplication | none |
| `fdiv` | IEEE division | none |
| `frem` | IEEE remainder | none |
| `fneg` | sign-bit negation | none |
| `fabs` | absolute value | none |
| `copysign` | magnitude of the first operand, sign of the second | none |
| `fma` | fused multiply-add with one rounding | none |
| `fsqrt` | IEEE square root | none |
| `fceil` | IEEE ceiling | none |
| `ffloor` | IEEE floor | none |
| `ftrunc` | truncation toward zero | none |
| `froundeven` | round to nearest-even | none |
| `fcmp` | `i1` from the predicate | none |
| `fptrunc` | convert a wider float to a narrower float | none |
| `fpext` | convert a narrower float to a wider float | none |
| `fptoui` | convert a float to an unsigned integer | T13 when the value is NaN or out of range |
| `fptosi` | convert a float to a signed integer | T13 when the value is NaN or out of range |
| `uitofp` | convert an unsigned integer to a float | none |
| `sitofp` | convert a signed integer to a float | none |

The `fcmp` predicates are `oeq`, `one`, `olt`, `ole`, `ogt`, `oge`, `ord`,
`uno`, `ueq`, `une`, `ult`, `ule`, `ugt`, and `uge`. The `o` predicates are
false for NaN; the `u` predicates are true for NaN; `ord` is true when
neither operand is NaN; `uno` is true when either operand is NaN. The
conversion instructions `uitofp` and `sitofp` produce an exact value when the
integer is representable and otherwise round to nearest-even. They do not
trap.

### 3.4 Conversions and pointers

| Mnemonic | Result | Traps |
| --- | --- | --- |
| `trunc` | low `N` bits of the wider integer | none |
| `zext` | zero-extend to the wider integer | none |
| `sext` | sign-extend to the wider integer | none |
| `ptrtoint` | the pointer's address as an integer of the pointer width | none |
| `inttoptr` | a pointer with the integer as address and origin `none` | none |
| `addrspacecast` | a pointer in the destination address space | T8 when the target disallows the cast |
| `ptr_add` | a pointer with the offset increased by the signed `i64` operand | T2 on offset overflow; T4 when the result is outside the origin |
| `ptr_sub` | a pointer with the offset decreased by the signed `i64` operand | T2 on offset overflow; T4 when the result is outside the origin |
| `ptr_diff` | `i64` difference of two pointers | T8 when the origins differ or either has no live origin |

`ptr_add` and `ptr_sub` preserve the origin. The offset is computed as a
signed 64-bit integer with overflow detection; an overflow traps with T2.
A result outside `[0, size]` traps with T4. The one-past address is allowed as
a pointer value but cannot be dereferenced. `ptr_diff` requires both
pointers to have the same live origin; it returns the difference of their
offsets. A null pointer dereference is T9; an `inttoptr` result with origin
`none` has no live origin and dereferencing it is T8.

### 3.5 Aggregate operations

- `struct_make`: constructs a struct value from the field values in
  declaration order. No trap.
- `struct_extract`: returns the named field. No trap.
- `struct_insert`: returns a copy of the struct with the named field
  replaced. No trap.
- `array_make`: constructs an array value from exactly `N` elements. No trap.
- `array_extract`: returns element `i` where `i < N`. No trap.
- `array_insert`: returns a copy with element `i` replaced. No trap.
- `enum_make`: constructs an enum value with the named variant and payload.
  No trap.
- `enum_tag`: returns the zero-based variant index as `i32`. No trap.
- `enum_payload`: returns the payload of the named variant. Traps with T12
  when the current tag is not the requested variant.

### 3.6 Calls

- `call @callee(args)`: snapshots the argument values in operand order,
  advances the caller's `pc` past the call, suspends the caller, and pushes a
  fresh callee frame with the callee's parameters bound to the arguments.
  The callee's effects apply to the caller through the callee's declared
  effect set. A call to a stateful function passes the state argument and
  binds the state result. A call to a state-pure function passes no state.
  The call traps with the callee's traps, if any. The call does not trap by
  itself except through the callee.
- `call_indirect %fn(args)`: the same as `call`, with the function reference
  operand. Traps with T8 when the reference is not a valid function pointer
  for the target, and with T13 when the reference's signature does not match
  the call signature. The verifier has checked the static signature; the
  runtime check is retained.

### 3.7 Calls and returns in the frame stack

The call instruction performs the call and the frame push in one transition.
The callee's entry setup costs zero work units, as stated in section 1. A
`return` terminator pops the callee frame and binds the return values into
the caller's continuation; that is one transition. The outer `return`
finishes the run with `Return(v*)`. A `tailcall` terminator performs a call
that replaces the current frame and returns the callee's results directly to
the current frame's caller; it does not grow the frame stack beyond the
current frame.

### 3.8 Memory, state, and atomic instructions

Every memory operation in this section consumes exactly one state token and
produces exactly one state token, except `cert_disjoint`, `state_split`,
`state_split_sync`, and `state_merge` as noted. The new state token has a
fresh `seq` and the authority update named in the table. The guards run in
the order of section 4.1. The listed traps are the complete set for the
instruction.

| Mnemonic | Guards and traps in order | Transition | State result |
| --- | --- | --- | --- |
| `alloc` | size is positive; alignment is a power of two; size or offset overflow T2; the address space supports the kind T6; the allocation fits the address space T4; the resource budget is available T18. | Create a fresh origin with the requested size, kind, and base address; initialize no bytes; add the initial grants over the origin to the token; return a pointer to offset 0. | New state with the initial grants for the new origin. |
| `free` | null T11; no live origin T8; already freed T10; non-freeable kind T11; not the owner T11; no `write` grant covering the full extent T6. | Mark the origin freed; remove its grants from the token; release its storage. | New state without the origin. |
| `load` | null T9; no live origin T8; out of bounds T4; alignment T5; permission T6; uninitialized T7; invalid enum tag T12; other invalid representation T13; invalid pointer provenance T8; volatile or MMIO fault T16. | Read the footprint, decode the declared type at the target endianness, and check that the representation is valid; a value that cannot be decoded is T12 for an invalid enum tag, T13 for another invalid representation, or T8 for invalid pointer provenance. | New state, same grants. |
| `store` | null T9; no live origin T8; out of bounds T4; alignment T5; permission T6; value cannot be encoded T13; volatile or MMIO fault T16. | Encode the value and write exactly the footprint; mark the written bytes initialized. | New state, same grants. |
| `copy` | null T9 for both pointers; no live origin T8; out of bounds T4 for both ranges; alignment T5; permission T6 for both ranges; source uninitialized T7; overlap with `overlap false` T21. | Copy the source footprint to the destination footprint after all guards pass; the destination bytes become initialized. | New state, same grants. |
| `fill` | null T9; no live origin T8; out of bounds T4; alignment T5; permission T6. | Write the byte to every byte of the footprint. | New state, same grants. |
| `atomic_load` | null T9; no live origin T8; out of bounds T4; alignment T5; permission T6; ordering, type, or operation T14. | Read the atomic cell with the declared ordering; record an `atomic` event; yield the old value. | New state, same grants. |
| `atomic_store` | null T9; no live origin T8; out of bounds T4; alignment T5; permission T6; value cannot be encoded T13; ordering, type, or operation T14. | Write the atomic cell with the declared ordering; record an `atomic` event. | New state, same grants. |
| `atomic_rmw` | null T9; no live origin T8; out of bounds T4; alignment T5; permission T6; ordering, type, or operation T14. | Read the old value, apply the operation, write the new value, and record an `atomic` event; yield the old value. | New state, same grants. |
| `cmpxchg` | null T9; no live origin T8; out of bounds T4; alignment T5; permission T6; ordering, type, or operation T14. | Compare the cell with the expected value; on equality write the replacement and set success; yield the old value and the success flag; record an `atomic` event. | New state, same grants. |
| `fence` | ordering T14; synchronization protocol T15. | Order the memory operations of the token according to the declared ordering. | New state with the same grants. |
| `trace` | the event id is in the target's allowed set T22; the external trace model is available; the trace-event budget is available T18. | Append a `trace(event_id)` event to the external trace. | New state, same grants. |
| `cert_disjoint` | the two ranges are non-overlapping as the verifier checked; the certificate records both origins and ranges. | Produce a certificate value for the two ranges; no memory access and no mutation. | No state result; produces `cert`. |
| `state_split` | no certificate guard; the certificate is a static proof. | Partition the `write`, `atomic`, `volatile`, and `mmio` grants of the token into two tokens according to the certificate; the first result receives the part intersecting the first certified range and the second result receives the remainder; `read` grants may be duplicated. | Two states with partitioned grants. |
| `state_split_sync` | the sync symbol is declared with the matching scope and ordering; a violation of the modeled protocol is T15; an unmodeled protocol is `Inconclusive(unsupported_model)`. | Split the state under the declared synchronization protocol; the two states inherit the input grants under the protocol. | Two states under the protocol. |
| `state_merge` | the two states have the same scope and compatible ordering; overlapping grants that are not the same grant are T15; a modeled protocol violation is T15, and an unmodeled protocol is `Inconclusive(unsupported_model)`. | Union the two authority grant sets; identical grants merge idempotently. | One state with the unioned grants. |

The atomic operations require the address to be aligned to the access size.
`atomic_rmw` operations are `add`, `sub`, `and`, `or`, `xor`, `xchg`, `min`,
`max`, `umin`, and `umax`; the integer operations apply to `i8` through
`i128`, and `xchg` also applies to `ptr<AS>`. An atomic operation records an
`atomic` event with the operation, address, size, ordering, and value. The
`fence` instruction records the ordering and orders the token's memory
operations. A `trace` instruction records a `trace` event. A volatile or MMIO
access records the corresponding event and is never merged, reordered, or
removed by a pass.
