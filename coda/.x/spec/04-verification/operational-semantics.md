# Operational semantics

Status: normative Wire v1 reference-interpreter contract. This file is part
of `04-verification`. The authoritative list of instructions, terminators,
trap codes, limits, effects, targets, and error codes is
[MASTER-LEDGER.md](../MASTER-LEDGER.md). The scalar contract of Wire v0 is in
[semantics.md](../semantics.md). The static legality rules are in
[static-verifier.md](static-verifier.md). Where this file and
MASTER-LEDGER.md differ, MASTER-LEDGER.md is authoritative and this file is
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

## 4. Transition rules for terminators and control

### 4.1 Guard order and traps before mutation

Every instruction and terminator performs its runtime guards in a fixed
order before any state mutation. The order is:

1. Null check: a pointer operand that is null traps with T9 before any other
   check that would dereference it. `free` is the exception: its null
   check traps with T11, and it runs before the liveness check.
2. Origin and liveness check: a pointer with no live origin, or an origin
   that is freed, traps with T8. `free` is the exception: an already freed
   origin traps with T10.
3. Bounds check: the access footprint must lie within the live allocation,
   computed by subtraction without wrap; otherwise T4.
4. Alignment check: the access address must be aligned to the required
   alignment; otherwise T5.
5. Permission check: the access must have the required permission for the
   address space and the allocation kind; otherwise T6.
6. Initialization check: a load must find every byte of its footprint
   initialized; otherwise T7.
7. Encoding and value-domain check: a value that cannot be encoded for its
   type at a load, store, or call boundary, or a float-to-integer conversion
   that is out of range or NaN, traps with T13. A `fin` range violation, a
   checked `f128` conversion outside its declared range, or a wide-integer
   range violation traps with T38.
8. Operation-specific protocol check: an atomic ordering or type violation
   traps with T14; a synchronization violation traps with T15; an MMIO or
   volatile fault traps with T16; an invalid operation traps with T22; an
   invalid state token use that is not a `state_split` certificate mismatch
   traps with T23; an overlap violation traps with T21; an
   enum tag mismatch traps with T12; a stack limit traps with T19; a resource
   limit traps with T18; a fuel limit traps with T20.

The feature-specific guards run after the memory guards of steps 1 through 7
and before the resource guards of step 8, in this order: a thread guard
(T24), a channel guard (T25), a future or task guard (T26), a continuation
guard (T27), an unhandled-operation guard (T28), an exception guard (T29), a
GC guard (T30), a region guard (T31), a dynamic-link guard (T32), a feature
guard (T33), a suspension guard (T34), and an operation guard (T35). Each
guard checks the handle, the state of the runtime object, and the
preconditions of the operation before any mutation. A thread that is not the
owner of a thread-local origin, a channel that is closed, a future that is not
ready, a continuation whose handler is removed, a GC origin that is collected,
a region token used outside its region, a dynamic origin that is unloaded, a
required feature that is absent, a suspension budget that is exhausted, and an
operation budget that is exhausted each trap with the corresponding code
before the instruction changes memory, the state, or the trace.

A trap occurs before any mutation caused by the trapping instruction. The
interpreter must not partially write a destination, create an allocation,
mark an allocation freed, split or merge a state, or emit a trace event
before every guard of the instruction has passed. The guards of a `copy`
check both ranges and the overlap rule before the first byte is written. The
guards of an `alloc` check the size, alignment, address space, and resource
budget before the origin is created. The guards of a `free` check the
pointer, origin, liveness, ownership, and permission before the origin is
marked freed. A `state_split` has no certificate guard and no runtime trap;
its certificate is a static proof, and the interpreter only partitions the
grants.

For an instruction with a value-domain trap such as `sdiv`, the divisor-zero
check precedes the overflow check: a zero divisor traps with T1, and only a
nonzero divisor with `INT_MIN / -1` traps with T2. For a shift, the amount
check traps with T3 before any result is computed. For a conversion, the
out-of-range or NaN check traps with T13 before any result is produced; a
`fin`, checked `f128`, or wide-integer range check traps with T38.

### 4.2 Terminators

- `br %cond, ^then(args), ^else(args)`: evaluates the condition. The
  condition is `i1`. Only the selected edge executes. The selected edge's
  arguments are evaluated and assigned to the successor's block parameters
  simultaneously. The unselected edge's arguments are not evaluated and no
  effect of the unselected edge occurs. The state, if present, is passed to
  the selected edge only.
- `jmp ^target(args)`: evaluates the arguments, assigns the successor's block
  parameters simultaneously, and transfers. No condition. No trap.
- `switch iN %v, default ^d(args), case C1 ^a(args), ...`: evaluates the
  switch value, selects the unique case equal to the value, or the default
  when no case matches. Only the selected edge executes. Cases are unique and
  the default is required; the verifier has checked both.
- `return args`: evaluates the return values, pops the current frame, and
  binds the values into the caller's continuation or finishes the run. The
  return values match the function result signature. If the function has a
  state result, the return value includes the final state token; the state
  is consumed by the return.
- `trap T<code>, state %s` or `trap T<code>`: terminates the run with the
  specified code. When the function has a state token, the terminator
  consumes it before terminating. The state is not used after the trap.
- `unreachable, state %s` or `unreachable`: terminates the run with T0.
  Consumes the state if present.
- `diverge, state %s` or `diverge`: never returns. Consumes the state if
  present. A bounded interpreter does not return from a `diverge`; it runs
  until the budget stops it and reports `Inconclusive`.
- `tailcall @callee(args)`: performs a tail call. The callee's results are
  returned directly to the current frame's caller. The terminator consumes
  the current state when the caller has one and produces no state or results
  after the terminator. The callee's traps apply. The verifier has checked
  the signature match (V514).
- `tailcall_indirect %fn(args)`: the same as `tailcall` with a function
  reference operand. Traps with T8 for an invalid function pointer and T13
  for a signature mismatch. The verifier has checked the function reference
  (V515).
- `fail T, %value, state`: raises a recoverable failure with payload
  `%value` of type `T` and transfers to the nearest `try` handler for `T` in
  the current thread. If no handler exists, the failure propagates out of the
  function as a failure return. The state token is consumed when present. A
  failure is not a trap and does not terminate the process unless it is
  uncaught at the boundary.
- `throw @exception, %value, state`: creates an exception object with the
  tag of `@exception` and the payload `%value`, and raises it. The exception
  unwinds to the nearest handler or landing pad in the current thread; if none
  exists, it propagates out of the function. The state token is consumed when
  present and passed to the landing pad. An uncaught exception is a distinct
  termination outcome, not a T-code.
- `resume_unwind %e, state`: continues unwinding after a landing pad has run
  cleanup. The exception handle `%e` is consumed. The state token is consumed
  when present. The terminator has the `throw` effect and traps with T29 when
  `%e` is not a live caught exception.

### 4.3 Block parameters and edge evaluation

When a terminator selects an edge, the interpreter snapshots all edge
operands in source order, then assigns them simultaneously to the
successor's block parameters. A loop back edge is evaluated the same way; the
new values do not overwrite the operands before the snapshot. If an edge
argument evaluation can trap, the trap occurs before the assignment. A
conditional branch evaluates only the selected edge's arguments; the
unselected edge's arguments are not evaluated, so a trapping expression in an
unselected edge does not trap. The verifier has checked that the edge arity
and types match the successor parameters.

## 5. Fuel, stack, memory, and engine limits

### 5.1 Work units and fuel

The interpreter charges work units before each transition. The charge is:

- `1` for every instruction and terminator, including `return` and every
  control transfer.
- `1 + ceil(length / 8)` for `copy` and `fill`, where `length` is the `i64`
  byte length operand.
- `1 + ceil(size / 64)` for `alloc`, where `size` is the `i64` byte size.
- `1 + ceil(size / 64)` for `alloc_try` and `gc_alloc`, where `size` is the
  `i64` byte size.
- `1 + ceil(width / 64)` for an arbitrary-width integer, `f128`, or `fin`
  instruction, where `width` is the bit width of the type.
- `1 + ceil(lanes / 8)` for a vector or mask instruction, where `lanes` is
  the lane count.
- `1` for `thread_yield`, `blocking_point`, `suspend`, `cancel_checkpoint`,
  `future_new`, `future_waker`, `wake`, `future_cancel`, `future_drop`,
  `task_cancel`, `task_drop`, `handler_new`, `handler_install`,
  `handler_remove`, `perform`, `resume`, `abort`, `channel_new`,
  `channel_send`, `channel_try_send`, `channel_recv`, `channel_try_recv`,
  `channel_close`, `gc_root`, `gc_unroot`, `gc_barrier`, `gc_safepoint`,
  `gc_collect`, `region_create`, `region_split`, `region_merge`,
  `region_join`, `tls_get`, `tls_set`, `dynamic_load`, `dynamic_resolve`,
  `dynamic_unload`, `feature_test`, `exception_tag`, `exception_payload`,
  `landingpad`, and `try_exc`.
- `1` plus the work of the child or polled body for `thread_spawn`,
  `thread_join`, `thread_await`, `thread_race`, `thread_detach`,
  `future_poll`, `future_submit`, `task_await`, and `try`; the work of a
  child thread or a submitted task is charged to that thread or task as it
  executes, and the observing transition charges only its own cost.
- `1 + ceil(lanes / 8)` for a vector reduction, in addition to the per-lane
  work of the reduction tree.
- `0` for entry setup, including the entry frame's initial binding.
- `0` for a scheduler step that selects a ready thread; the transition the
  scheduler enables charges its own work.

If the remaining fuel is less than the charge of the next transition, the run
traps with T20 before the transition and before any mutation of that
transition. The fuel is a declared run budget, not a property of the program;
the program's resource contract may also declare a `max_work` bound, which the
resource checker verifies statically. The reference interpreter's fuel and
the resource contract's `max_work` are separate quantities. Fuel exhaustion
is an observable trap T20 and is inconclusive for the mathematical question
of whether the program would diverge without the bound. T20 is a run-contract
trap and is not a function effect token: a pure function (empty effect set) or
a total function (no `trap` or `diverge` effect) has no trap effect, yet a run
with bounded fuel can stop it with T20. The effect set describes the program's
declared control effects; the run contract describes the bounded execution
environment.

### 5.2 Stack and memory limits

The stack limit is checked before a frame push. If the new total stack bytes
would exceed the limit, the run traps with T19 before the push. T19 is a
run-contract trap and is outside the function effect set. The memory
limit is checked before an allocation commits; if the new allocation would
exceed the memory limit, the run traps with T18 before the origin is created.
The allocation-count limit and the trace-event limit are checked the same
way, before the allocation or the event. A limit that is not declared is
unbounded. An implementation may impose a lower local limit, but it must
report the corresponding trap code and must not silently truncate.

The stack limit is per thread. A spawned thread's stack is bounded by its
entry function's contract, not by the parent's. The operation limit is
checked before an effect operation commits; an operation that would exceed
`max_ops` traps with T35 before the operation. The live-heap limit is
checked before an allocation commits; an allocation that would raise the live
heap above `max_live_heap` traps with T18 before the origin is created. The
suspension limit is checked before a `suspend` commits; a suspension that
would exceed `max_suspensions` traps with T34 before the state is suspended.
The allocation-call, allocation-byte, and live-heap limits count an attempted
allocation even when it fails. A thread or task that is detached is bounded by
its own contract; a joined, awaited, or raced child's quantities are summed
into the parent's contract.

### 5.3 Engine limits and inconclusive results

A run is `Inconclusive(reason)` when the interpreter stops without a
program-level termination. The reasons are:

- `host_stack_exhausted`: the interpreter's own frame stack or host call
  stack is exhausted before the declared stack limit is reached.
- `engine_limit`: an implementation resource limit that is not part of the
  declared run budget is reached.
- `unsupported_model`: the module uses a concurrent memory profile or an
  external contract that the reference interpreter does not model.
- `external_model_missing`: an external call has no selected model.
- `unsupported_schedule`: the run depends on a schedule not covered by the
  declared scheduler input.
- `unsupported_blocking`: a blocking operation has no modeled waiter.
- `unsupported_executor`: the run depends on an executor the interpreter does
  not model.
- `unsupported_collector`: the run depends on a moving collector.
- `unsupported_abi`: the run depends on a handler or continuation ABI the
  interpreter does not model.
- `unsupported_dynamic`: the run depends on dynamic loading or relocation.

A fuel stop, a host stack exhaustion, or an engine limit is inconclusive for
mathematical divergence. The bounded interpreter never claims that a program
diverges merely because its budget stopped. It reports the trap code when a
declared budget is exhausted (T20 for fuel, T19 for stack, T18 for resource)
and reports `Inconclusive` when the interpreter itself cannot continue.

The interpreter is invoked with an explicit run contract that names the
target descriptor, the memory profile, the feature set, the external models,
the allocation policy, and the budgets. A missing model is unsupported, never
success. A host passthrough is not a model. A run whose target or feature set
does not match the module is rejected before execution, not run.

## 6. Determinism, scheduling, and the external boundary

A module that does not use `coda.v1.threads` executes on one thread. The
transition function is deterministic: for a given configuration there is
exactly one enabled transition, and it yields exactly one successor
configuration or one trap. There is no scheduler choice, no address-space
randomization, no host-address dependence, and no wall-clock dependence. The
address allocator is a deterministic monotonic bump allocator per address
space. The frame stack order is deterministic. The order of the external trace
is the program's effect order.

A module that uses `coda.v1.threads` executes on a set of threads with an
explicit scheduler. The scheduler is the input `S` of the configuration; the
default is a deterministic round-robin over ready threads in ascending thread
identity order. For a fixed module, fixed invocation input, fixed target
descriptor, fixed feature set, and fixed scheduler, the transition function is
deterministic. There is no host thread, no real-time guarantee, and no
fairness guarantee beyond the scheduler input. The scheduler selects a ready
thread; a blocked thread is not ready until its modeled waiter is satisfied;
a suspended future or task is not ready until a waker or the executor makes
it ready. A run whose result depends on a schedule not covered by the input
is `Inconclusive(unsupported_model)`.

The interpreter tracks the happens-before relation of section 9. A data race
is an invalid execution: when two conflicting accesses to the same non-atomic
location are unordered by happens-before, the run ends with
`InvalidExecution(data_race)`. A data race is not a trap and has no T-code. A
volatile access is not a synchronization edge and does not justify a race.

Concurrent memory profiles are modeled explicitly by the thread model. A
module that declares `release_acquire` or `sequentially_consistent` and uses
atomics executes under the explicit thread model with the declared ordering;
a run that depends on interthread visibility not covered by the declared
synchronization is `Inconclusive(unsupported_model)`. The target memory model
and the thread model are declared inputs. A nondeterministic profile's
permitted observations are defined by the explicit thread model, not by the
reference interpreter's default.

A `state_split_sync` is checked against the minimal synchronization protocol
that the interpreter models for its declaration kind, such as matching
acquire and release pairs for a mutex-like declaration. A violation of that
modeled protocol traps with T15. A run that depends on a protocol the
interpreter does not model is `Inconclusive(unsupported_model)`. The
interpreter does not prove the implementation of the named protocol.

The unsupported models are: an OS thread scheduler, a real-time or fairness
guarantee, dynamic loading or relocation, a blocking operation with no
modeled waiter, a moving collector, an unmodeled executor, and an unmodeled
handler or continuation ABI. An unmodeled case is not a trap and not a
successful execution. A statically known violation is rejected before
execution with a V-code; a reached runtime violation traps with its T-code.

External calls, clocks, entropy, interrupts, and devices are modeled through
explicitly selected contracts. The reference interpreter does not call the
host. An external call consumes a model that returns a value or a failure and
records an `external_call` event. A missing model is `Inconclusive` or a
pre-execution rejection, never a host call.

## 7. Relation to the Wire v0 scalar semantics

Wire v0 is the frozen JSON format with one block, `i32` values, earlier
operands, checked call arity, and a single result. Its scalar contract is in
[semantics.md](../semantics.md). The v0 interpreter has these rules: validate
the entire module first; invoke an export at its declared arity; values are
elements of the integers modulo 2^32; signed wire literals map to residues;
a frame consists of the function, the next instruction index, and an ordered
vector initially containing the arguments; a call snapshots argument values
in operand order, advances and suspends the caller, and pushes a fresh callee
frame; at end of block the return index is selected, the frame is popped and
the value appended to the waiting caller, or the outermost return finishes;
every listed instruction runs even when its result is unused; a recursive
cycle can diverge; a fuel stop, host stack exhaustion, or engine limit is
inconclusive for mathematical divergence; a bounded interpreter charges one
unit before each transition including return; entry setup costs zero; a
verifier rejection precedes execution and has no trace.

The v1 reference interpreter, restricted to the migrated v0 fragment, agrees
with the v0 scalar interpreter on the observable result and the fuel count.
The explicit migration is:

- Add one target descriptor and one memory profile to the module. The target
  descriptor and the memory profile are required by v1 and have no v0
  counterpart.
- Map each v0 function to one v1 function with one block `^entry`. The block
  parameters match the v0 arguments in count, order, and type `i32`.
- Map each v0 instruction at index `i` to a v1 instruction producing SSA
  value `%i`. `const` maps to `const i32`. `add`, `sub`, and `mul` map to the
  v1 instructions of the same names on `i32`. `call` maps to `call` with the
  same callee and argument values. No v0 instruction has a v1 trap.
- Map the v0 `ret` index to a `return` terminator returning `%ret`.
- Preserve the function name, the export list, and the call graph.

The migrated module is verified by the v1 verifier with V-codes. The v1
interpreter executes it with the same frame discipline, the same argument
snapshot, and the same one-unit-per-transition fuel charge. Because the
migrated fragment uses only `const`, `add`, `sub`, `mul`, `call`, and
`return`, and because those v1 instructions do not trap, the run either
returns the same `i32` residue or diverges. The final memory is empty in both
models. The v0 P-codes remain authoritative for v0 input; the v1 verifier
never accepts a v0 JSON module. A v1 reader may expose a separate v0
compatibility mode that runs the v0 reader and reports P-codes; it must not
silently upgrade v0 semantics to v1 semantics.

The v1 graph, memory, and effect rules are requirements for the new
representation. They grant no new v0 encodings. A v0 module is never
executed by the v1 interpreter without the explicit migration, and a v1
module is never executed by the v0 interpreter.

## 8. Examples

### 8.1 Positive example: checked division and memory

Consider this accepted v1 function, which takes a state token, stores a
value, divides by a nonzero constant, and returns the quotient:

```
fn @example(%s: state, %p: ptr<0>, %a: i32) -> (i32, state)
    cc coda effects { write, trap } {
  ^entry(%s: state, %p: ptr<0>, %a: i32):
    %one = const i32 1
    %s1 = store i32 %a, %p, align 4, %s
    %two = const i32 2
    %q = sdiv %a, %two
    %r = add %q, %one
    return %r, %s1
}
```

The run with `a = 7`, a pointer to a live 4-byte origin, and a valid state
token proceeds as follows. The entry setup costs zero. `const 1` costs one
unit and binds `%one`. `store` costs one unit; its guards pass (the pointer
is non-null, its origin is live, the 4-byte footprint is in bounds, the
alignment is 4, the write permission is present, and the value is encodable);
the store writes the four bytes and produces `%s1`. `const 2` costs one unit.
`sdiv` costs one unit; the divisor is 2, so no T1 and no T2; the result is 3.
`add` costs one unit; the result is 4. `return` costs one unit and finishes
with `Return((4, state))`. The trace is empty. The final memory contains the
four stored bytes. The work count is 6.

The same module with a divisor of zero would not be rejected by the verifier
if the divisor is a run-time value. The interpreter would trap with T1 before
the store only if the store followed the division; in this module the store
precedes the division, so the store has already occurred and is retained in
the observation. A trap occurs before the mutation caused by the trapping
instruction, not before earlier instructions.

### 8.2 Negative example: trap before mutation

Consider a `copy` with `overlap false` whose source and destination ranges
overlap. The guards run in order: the null checks, the origin and liveness
checks, the bounds checks of both ranges, the alignment checks, the
permission checks, the initialization check of the source, and the overlap
check. The overlap check fails with T21. No byte of the destination is
written. The run ends with `Trap(T21)` and the trace collected before the
copy. The verifier accepted the module because the overlap is a run-time
property of the pointer values.

### 8.3 Negative example: verifier rejection precedes execution

A function declares effects `{ read }` but calls a function with effect
`write`. The v1 verifier rejects the module with V624 at the call before any
frame is pushed. No trace is produced, no fuel is charged, and the interpreter
is not invoked. This is not a trap and does not have a T-code. The v0
namespace is unaffected.

### 8.4 Negative example: state linearity

A function with a state parameter uses the state in a `store` and then uses
the same state value again in a second `store`. The verifier rejects the
module with V604 at the second use. The interpreter is not invoked. A module
that the verifier accepted but that reaches a state use with an invalid token
at run time is a T23 trap; the verifier's linearity check is the primary
defense and the interpreter's token check is the second line of defense.

### 8.5 Positive example: v0 scalar agreement

The v0 module `{"version":0,"exports":["double"],"functions":[{"name":"double","args":1,"body":[["add",0,0]],"ret":1}]}`
migrates to a v1 function with one block, `%0 = add %arg0, %arg0`, and
`return %0`. For the argument 4 the v0 interpreter returns 8 and charges one
unit for the `add` transition and one for the return, for a total of 2. The
v1 interpreter returns the same `i32` residue 8 with the same work count. The
v0 verifier reports P-codes for the v0 module; the v1 verifier reports
V-codes for the migrated module. Neither reader accepts the other format.

### 8.6 Negative example: fuel and inconclusive

A module with a recursive call cycle and no base case is accepted by the
verifier. The interpreter runs until the declared fuel is exhausted and then
returns `Trap(T20)`. The same run with an interpreter that stops on a host
limit before the declared fuel is exhausted returns `Inconclusive(engine_limit)`.
Neither result is `Diverge`. A claim that the program diverges requires an
argument about the mathematical semantics, not a bounded run.

## 9. Threads, scheduling, channels, TLS, and blocking

This section defines the execution model of `coda.v1.threads`,
`coda.v1.tls`, `coda.v1.channels`, and the `blocking` effect.

### 9.1 Thread creation and the scheduler

`thread_spawn %entry(args, %s_child), state %s0` consumes the child state
`%s_child` and the parent state `%s0`, publishes the parent state to the
child, and starts the child. It returns `(thread<R, T>, state)`: the parent
state is the parent's own state, and the handle holds the child's final state
until join, await, race, or detach. The child thread is created with the entry
function's frame stack, the child state token, an empty handler stack, and
fresh thread-local instances. The child status is `ready`.

The spawn publishes the parent state: every write in the parent state before
the spawn happens-before the child entry. The parent must not use the child
state after the spawn and must not use the parent state concurrently with the
spawn. A linear argument is moved to the child and is not available in the
parent. A child that receives a heap or arena owner becomes the owner for the
purposes of the state.

The scheduler selects one ready thread at a time and executes one transition
on it. The default scheduler is round-robin over ready threads in ascending
thread identity order. A thread that is blocked, suspended, or finished is not
ready. A scheduler step charges zero work units; the transition it enables
charges its own work. The child's executed work is charged to the child, not
to the parent.

When a child thread finishes, its private origins (stack and thread-local) are
invalidated, its handler scopes are removed, and its shared origins remain in
`M`. The child's final state is stored in its thread handle. A joined, awaited,
or raced child's shared origins are merged into the parent at the join, await,
or race; a detached child's shared writes are published without a join edge.

### 9.2 Join, await, race, and detach

`thread_join %h, state %s0` consumes the handle and the parent state, blocks
the parent until the child completes, synchronizes with the child completion,
merges the child's final state into the parent state, and returns
`(T, state)`. The child's private origins are invalidated at thread exit; the
child's shared origins are merged. A child trap, failure, or exception is
delivered to the parent through the join; the parent's row includes the
child's corresponding control effect.

`thread_await %h, state %s0` is the cooperative await in an async context. It
has the same merge and delivery rules as `thread_join`; the current task may
suspend while waiting. `thread_race %ha, %hb, state %s0` waits for the first
child to complete, cancels the other, merges the winner's state, discards the
loser's state after cancellation, and returns the winner's result and the
merged state. The two children have the same result type `T`. The loser's
cleanup effects are part of the instruction's row.

`thread_detach %h, state %s0` consumes the handle, detaches the child,
discards the child's final state, and returns the parent state. The child must
be detached-safe: no argument and no origin the child can reach may be a
parent-local stack or thread-local origin. A detached child's uncaught
failure, exception, or trap is an uncaught thread termination and is not
delivered to the parent.

A thread join or await is a synchronization merge, not a control-flow join.
The result authority is the union of the parent and child grants justified by
the split, and the result initialized bytes are the union. Overlapping grants
that are not the same grant trap with T15. A merge cannot mint authority.

### 9.3 Happens-before and data races

The happens-before relation is the transitive closure of these edges:

- a spawn publishes the parent state to the child entry;
- a child completion synchronizes with the parent's observation in join,
  await, or race;
- a channel send synchronizes with the corresponding receive;
- a mutex unlock synchronizes with the next acquisition of the same lock;
- an atomic release synchronizes with an acquire that reads it;
- a detached thread's completion publishes its shared writes, but the parent
  has no join edge and observes them only through another synchronization
  operation.

Scheduling, wall time, `thread_yield`, and a volatile access alone add no
happens-before edge. Two conflicting accesses to the same non-atomic location
(at least one of which is a write) that are not ordered by happens-before form
a data race. A data race ends the run with `InvalidExecution(data_race)`. A
data race is not a trap and has no T-code. The interpreter tracks the
happens-before relation and the access history of each shared origin; it
reports the first unordered conflicting access in the deterministic transition
order.

### 9.4 Channels

`channel_new capacity, state` creates a channel with the given capacity;
capacity 0 is a rendezvous channel. The channel owns values in transit.
`channel_send %ch, %value, state` blocks while the channel is full, transfers
ownership of the value into the channel, and returns the state.
`channel_try_send %ch, %value, state` does not block; it returns `i1` (1 when
the value was sent, 0 when the channel was full) and the state. The value is
consumed; on failure it is discarded. `channel_recv %ch, state` blocks while
the channel is empty and not closed; it returns `(channel_result<T>, state)`
with `value(T)` for a received value or `closed` when the channel is closed
and empty. `channel_try_recv %ch, state` is the non-blocking receive with the
same result type. `channel_close %ch, state` closes the channel; buffered
values remain receivable, and after the buffer is empty a receive returns
`closed`. A send on a closed channel traps with T25.

The channel buffer is a FIFO queue. A blocking send waits until the channel has
space or a receiver takes the value; a blocking receive waits until a value is
available or the channel is closed and empty. A send happens-before the
corresponding receive. The channel handle may be copied; closing it closes the
channel for all copies. A channel element that is a GC reference is a root
while the channel is live. The channel object is not freed by `free`; its
runtime lifetime ends when it is closed and unreachable.

### 9.5 Thread-local storage

A `thread_local @name : T = init` declaration creates one origin per thread at
thread start with thread lifetime and the initial grants `read`, `write`,
`atomic`, and `volatile`. The initializer is a constant expression and is
evaluated per thread at thread start. `tls_get @name, state` returns
`(ptr<6>, state)` to the current thread's instance; `tls_set @name, %value,
state` stores a value of the declared type into the current thread's instance
and returns the state. A TLS access from a thread other than the owner traps
with T6. A thread exit invalidates its thread-local origins; a pointer to an
invalidated TLS origin traps with T8. A `free` of a thread-local origin traps
with T11. A GC reference stored in a thread-local instance is a root; thread
exit unroots it.

### 9.6 Blocking

The `blocking` state effect means that the operation may block the executing
thread. `thread_join`, `thread_await`, `channel_send`, `channel_recv`,
`blocking_point`, and imported blocking calls contribute `blocking`. The
interpreter models a blocking operation as a wait with the scheduler. A
blocking operation with no modeled waiter is
`Inconclusive(unsupported_blocking)`. A blocking operation does not add a
happens-before edge by itself; the synchronization operation that accompanies
it, such as a join or a channel transfer, supplies the edge.

## 10. Futures, tasks, suspension, and cancellation

This section defines the execution model of `coda.v1.async`.

### 10.1 Future and task state machines

`future_new @body(args), state` creates a future record with its body, its
non-linear captures, and status `created`. The body does not run at
`future_new`. `future_poll %f, %w, state` consumes the future handle and the
state, polls the body once with the state, and returns `(poll<T>, future<R,
T>, state)`. The body runs until it executes `suspend` or completes. On
completion the poll returns `ready(T)` and the returned handle is ready. On a
suspension the poll returns `pending` and the returned handle is suspended.
The state is passed in and out of the body and is never stored in the future.
The waker `%w` is notified when the future becomes ready.

`future_take %f, state` consumes a ready future and returns `(T, state)`; a
`future_take` on a non-ready future traps with T26. `future_waker %f, state`
returns `(waker, state)`; the waker is a non-linear handle that can be copied
and does not own the future. `wake %w, state` marks the future ready; waking a
completed or cancelled future is a no-op. `future_cancel %f, state` consumes
the future and runs its cancellation cleanup; it returns `(i1, state)`: 1 when
a cancellation was committed, 0 when the future was already complete and its
result was discarded. `future_drop %f, state` consumes the future and
releases its captures; if the future is suspended, it runs the cancellation
cleanup.

`future_submit %f, state` consumes the future, splits the parent state into
the task state and the parent state with a synchronization split, and returns
`(task<R, T>, state)`. The task runs on the module's executor. `task_await
%t, state` awaits a task, merges the task state into the parent state, and
returns `(T, state)`. `task_cancel %t, state` and `task_drop %t, state` cancel
or destroy a task and merge or discard its state. A task handle holds the
task's state token as a linear capability; the state token is not stored in
memory. A task's uncaught failure, exception, or trap is delivered to await;
a detached task's uncaught outcome is an uncaught task termination.

### 10.2 Suspension

`suspend` consumes the state token, returns `pending` with the state to the
poller, and resumes with the state supplied by the next poll. Its effect is
`async`; it has no trap. No linear value other than the state token passed
through the suspension may be live across a `suspend`. A region token, future
handle, task handle, thread handle, continuation, handler scope, or
certificate must be consumed before `suspend`; the verifier rejects a live
linear value with V638.

`cancel_checkpoint` is an explicit cancellation point with the `async` effect.
If a cancellation is pending, it runs the cleanup and returns the cancelled
outcome. A `suspend` or `cancel_checkpoint` is a commit point: effects before
the last suspension are committed and observable, and effects after the commit
point are not executed when a cancellation is delivered.

### 10.3 Cancellation, commit order, and cleanup

A cancellation is delivered at the next `suspend` or `cancel_checkpoint`.
Cleanup runs for live resources in reverse acquisition order. Cleanup is not
cancelled. A cancellation does not unwind through exceptions; it returns a
cancelled outcome at the checkpoint or the cancel instruction. An exception or
failure thrown during cleanup replaces the cancellation outcome and
propagates; the future is destroyed. A cancelled future's handle is consumed
and its result is discarded.

The interpreter models a future as a suspended state machine with non-linear
captures. `future_poll` runs the body until a `suspend` or a completion;
`suspend` returns `pending`; a waker sets a ready flag. The scheduler polls
ready tasks in a deterministic queue order. A local future is polled by its
owner; a submitted task is polled by the executor. A cancellation is delivered
at the next checkpoint and runs cleanup synchronously. A run that depends on
an executor or a schedule not modeled by the interpreter is
`Inconclusive(unsupported_executor)` or `Inconclusive(unsupported_schedule)`.
The interpreter does not store a state token in a suspended frame.

### 10.4 Suspension bound

`max_suspensions` counts `suspend` executions in the function and in the
threads and tasks it joins or awaits. The resource checker requires a finite
static bound on every path and rejects an unbounded suspension loop with V815.
Exceeding the bound traps with T34 before the state is suspended. A module
that uses `suspend` without `coda.v1.async` is rejected with V116.

## 11. Effect handlers and continuations

This section defines the execution model of `coda.v1.handlers`.

### 11.1 Handler installation and removal

`handler_new @impl` constructs a handler value from an implementation function
with the uniform handler ABI: a code pointer, an environment pointer, and the
handled row identity. `handler_install %h, state` consumes the handler and
installs it on the current thread's handler stack; it returns
`(handler_scope, state)`. The handler record holds its handled row `H`, its
clauses, its cleanup, and its scope identity. Installing a handler with `H`
requires every item of `H` to be an explicit item of the ambient row; the
residual row is `(ambient \ H) ∪ R_handler`, where `R_handler` is the row of
the handler clauses and their cleanup.

`handler_remove %scope, state` removes the handler, runs its cleanup, and
consumes the scope. A terminator that consumes the state removes every
handler scope of the function and runs the cleanup before transferring
control. The cleanup's effects are part of `R_handler`.

### 11.2 perform, resume, and abort

`perform @op(args), state` contributes the operation item `@op` and the
`handler` token, consumes and produces the state, and transfers to the nearest
installed handler for `@op`. The handler clause receives the operation
arguments and a one-shot continuation `cont<A, B>`. The continuation captures
the current thread's stack segment up to the handler and the state token. The
continuation is linear and one-shot.

`resume %cont, %value, state` resumes the continuation with a value of type
`A` and returns the operation's result of type `B`; it consumes the
continuation. `abort %cont, %value, state` aborts the continuation, returns
`%value` of type `B` to the perform site, runs the handler's cleanup, and
consumes the continuation. A handler clause must consume its continuation
exactly once by `resume` or `abort`. A clause that returns without consuming
it is rejected with V634 when the verifier can prove it and traps with T27
otherwise. A second use of the same continuation traps with T27.

### 11.3 One-shot use, escape, and the handler stack

A continuation is valid only while its handler is installed. Using a
continuation after its handler is removed traps with T27; a provable escape is
V634. A continuation cannot cross a thread boundary; a `cont` passed to a
thread instruction is V636. A `handler` or `handler_scope` is thread-local. A
`perform` with no installed handler in the thread and no matching item in the
function's residual row traps with T28.

The handler stack is part of the thread state. The reference interpreter
models the handler stack and continuation capture explicitly. It enforces
one-shot use, reports T27 and T28 for invalid use, and reports a provable
continuation escape as V634 before execution. An effect handler does not
intercept a trap, an exception, or a cancellation. A handler clause that
throws unwinds through the handler, and the handler's cleanup runs during the
unwind. The `try` instruction of section 12 is a handler for `fail<T>`.

## 12. Recoverable failure, exceptions, and unwinding

This section defines the execution model of `coda.v1.fail` and
`coda.v1.exceptions`.

### 12.1 Failure and try

`fail T, %value, state` raises a recoverable failure with payload `%value` of
type `T` and transfers to the nearest `try` handler for `T` in the current
thread. If no handler exists, the failure propagates out of the function as a
failure return. The state token is consumed when present. A failure is not a
trap and does not terminate the process unless it is uncaught at the boundary.
The failure carries the state at the fail point.

`try @callee(args) catch @handler` calls `@callee` and installs a handler for
the callee's `fail` effects. The handler is `(state, T) -> (R, state)` when the
try has a state token and `(T) -> (R)` when it is state-pure; the try's result
types match the handler's results and the callee's normal results. The
callee's `fail<T>` effects are discharged. On the failure path, the callee's
state at the fail point is passed to the handler. The callee's stack origins
are invalidated at function exit; the handler runs with the state at the fail
point and with the callee's cleanup already applied. The handler's cleanup
runs on the failure path. The try consumes and produces the state when its row
contains a state effect; a state-pure try has no state operand or result.

`alloc_try` returns `(ptr<AS>, i1, state)`: on failure the pointer is null and
the flag is 0. It traps with T2, T4, and T6 for a size, address-space, or
permission error and does not trap T18. A source allocation failure is lowered
to a check of the flag followed by a `fail` or a result value. Core `alloc`
remains terminal with T2 and T18.

The `with attempt` construct lowers to `try` over an outlined function. The
handler converts the failure into a result value. An uncaught failure at the
process boundary is a distinct termination outcome, not a T-code.

### 12.2 Exceptions and throw

`throw @exception, %value, state` creates an exception object with the tag of
`@exception` and the payload `%value`, and raises it. The exception unwinds to
the nearest handler or landing pad in the current thread; if none exists, it
propagates out of the function. The state token is consumed when present and
passed to the landing pad. An uncaught exception is a distinct termination
outcome, not a T-code.

`try_exc @callee(args) catch @handler` calls `@callee` and installs an
exception handler for exceptions thrown by the callee. The handler is
`(state, exception) -> (R, state)` when the try has a state token and
`(exception) -> (R)` when it is state-pure; the try's result types match the
handler's results and the callee's normal results. The callee's `throw` effect
is discharged. The try consumes and produces the state when its row contains a
state effect; a state-pure try has no state operand or result.

`exception_tag %e` returns the `i32` tag of a caught exception.
`exception_payload T, %e` returns the payload of type `T` and traps with T29
when the tag or payload type does not match.

### 12.3 Landing pads and unwinding

`landingpad` is the entry of a handler or cleanup pad. It receives the
exception handle and, when the pad function has a state token, the state from
the unwinder and produces them as results. It is only allowed as the first
instruction of a handler function or of a function-level unwind pad block.
A function with the `throw` effect may declare an `unwind ^pad` block. The pad
starts with `landingpad`, runs cleanup, and ends with `resume_unwind` or a
normal return when it catches. The pad is entered only by unwinding.
`resume_unwind %e, state` rethrows the exception after cleanup; it is a
terminator with the `throw` effect and consumes the state. A `resume_unwind`
whose `%e` is not a live caught exception traps with T29.

When a frame is unwound, its landing pad runs before its stack origins are
invalidated; the state at the throw point is passed to the pad. Handler
cleanup runs in reverse order. An exception thrown in cleanup replaces the
original exception and unwinds from the cleanup. Unwinding does not cross an
unprepared external frame; a function that can throw across an external
boundary must declare the unwinding ABI contract. A target that cannot support
unwinding rejects the module with V724.

The exception object is owned by the unwinding runtime. Its lifetime is the
dynamic extent of the handler that catches it. After the handler returns or
resumes the unwind, the exception handle is invalid; a use is V639 or traps
with T29.

### 12.4 Trap boundary and uncaught outcomes

A Coda trap is terminal and cannot be caught. A `fail` is recoverable and
typed. An exception unwinds and can be caught. An uncaught failure and an
uncaught exception at the process boundary are distinct termination outcomes:
`UncaughtFailure(tag, value)` and `UncaughtException(tag, value)`. A function
that can throw declares `throw`, not necessarily `trap`.

An exception thrown in a future body propagates to the poller; the poll
instruction's row includes `throw`. A cancellation cleanup that throws
propagates as an exception. A child thread's uncaught exception is delivered
to join or await as an exception in the parent; a detached thread's uncaught
exception is an uncaught thread termination. A child thread's uncaught failure
is delivered to join or await as a failure in the parent; a detached thread's
uncaught failure is an uncaught thread termination.

## 13. Garbage collection

This section defines the execution model of `coda.v1.gc`.

### 13.1 GC origins and references

`gc_alloc gc<AS>, size, align, state` creates a GC origin with the kind `gc`,
the initial grants `read`, `write`, `atomic`, and `volatile`, an empty
initialized set, and no owner capability. It returns `(gc<AS>, state)`. The
origin has no owner capability; `free` of it traps with T11. A GC reference is
a shared, non-linear value. `ptrtoint` and `inttoptr` on a GC reference are
V617; `ptr_add` and `ptr_sub` preserve the GC origin and are allowed within the
object. `load`, `store`, `copy`, and `fill` accept a `gc<AS>` reference where a
`ptr<AS>` is expected.

### 13.2 Roots, barriers, and safepoints

The collector's roots are the module globals of GC type, the stack slots marked
with `gc_root`, the live SSA values of GC type at a safepoint, the channel
buffers that hold GC references, the exception objects that hold GC
references, and the thread-local instances that hold GC references. A thread
exit unroots its stack and thread-local roots. A collection requires all
threads to reach a safepoint or be stopped.

`gc_barrier %object, %new, state` records that `%new` is reachable from
`%object`. It traps with T30 when `%object` is not a GC origin. Every store of
a GC reference into a GC origin must be followed by a `gc_barrier` in the same
block with no intervening safepoint; a missing barrier is V640.
`gc_safepoint, state` is a cooperative safepoint at which the collector may
run; `gc_collect, state` requests a collection at the next safepoint. The
collector marks from the roots and reclaims unreachable GC origins; it does
not reclaim a stack, heap, arena, global, or external origin. A use of a
reference to a collected origin traps with T8.

### 13.3 Mark-sweep and determinism

The reference interpreter uses a non-moving mark-sweep collector. A collection
marks every GC origin reachable from the root set through the recorded barrier
edges and then sweeps the unmarked GC origins. The mark order and sweep order
are deterministic: origins are visited in ascending origin identity order.
GC liveness is determined by the roots, not by the state token; the state
token orders mutations, barriers, and safepoints. A GC object reachable from a
shared root survives. A run that depends on a moving collector is
`Inconclusive(unsupported_collector)`. A target that cannot support GC rejects
the module with V723.

## 14. State regions and dynamic linking

### 14.1 State regions

`region_create @r, %ptr, %len, state` partitions the global state. The region
token receives the grants that intersect the range `[%ptr, %ptr + %len)`; the
global state retains the rest. The range must be within a live origin.
`region_join %region, state` returns the region's grants to the global state.
`region_split %region, %cert` partitions a region token by a disjointness
certificate with the same rules as `state_split`; `region_merge %ra, %rb`
merges two `region<@r>` tokens from a matching split or synchronization split
with the same rules as `state_merge`. A region token is thread-local and may
not be stored in memory, captured by a future, or passed to another thread. A
region effect is local when the token is created and joined within one
function; the function has no residual region effect.

A region token's grants are a subset of the state's grants at creation. The
verifier checks that a function with a region effect accesses only the
region's origins; an access outside the region is V612 or V641. A region
token's work, operation, allocation, and suspension quantities count in the
enclosing function's resource contract; a concurrent split follows the `par`
rule and sums.

### 14.2 Dynamic linking

`dynamic_load @library, state` returns `(module_handle, state)` and has the
`dynamic` and `external` effects; it traps with T32 and T18.
`dynamic_resolve %handle, @symbol, state` returns `(ptr<AS>, state)`; the
pointer has an external origin declared by the loader contract. It has the
`dynamic` and `external` effects and traps with T32. `dynamic_unload %handle,
state` unloads the library and invalidates its origins; it has the `dynamic`
and `external` effects and traps with T32. A pointer to an unloaded origin
traps with T8. A dynamic symbol resolution does not create a GC origin.

The reference interpreter binds a dynamic import statically when the symbol is
available. It does not model dynamic loading or relocation; a run that depends
on them is `Inconclusive(unsupported_dynamic)`. A target that cannot support
dynamic linking rejects the module with V722.

## 15. Runtime feature dispatch and core debug

### 15.1 Feature dispatch

`feature_test @feature` returns `i1`: 1 when the running target supports the
named feature, 0 otherwise. It is pure, has no effect, and has no trap. The
result is fixed for one execution. A target that cannot support runtime
feature detection rejects the module with V725. A pass may fold the result to
a constant only when the target descriptor fixes the feature for the whole
program.

A function may carry a `requires { feature }` attribute. Calling a function
whose required feature is absent traps with T33 at the checked entry, unless
the verifier proves the feature is available for the whole target. The feature
requirement is part of the function identity and its ABI. A function with
`requires` cannot be inlined into a caller that lacks the feature unless the
caller guards the call; the pass preserves the guard.

### 15.2 Core debug

A core debug record is metadata. It has no effect token, no instruction, and
no trap. It does not consume the state, does not change trap order, does not
change effects, and does not change a resource bound. The interpreter ignores
the debug record for execution and preserves it in the observation metadata
when the artifact carries it. A malformed record is rejected with V644 before
execution.

## 16. SIMD, wide integers, f128, fin, collections, and mutable views

This section defines the execution model of the numeric and collection
features. The verifier has checked the static forms; the interpreter applies
the value rules and the guards below.

### 16.1 SIMD lanes

A vector value has a fixed lane count and an element value per lane. Vector
arithmetic applies the scalar operation to each lane independently. Strict
floating-point order is preserved: lane results are computed in the declared
lane order, each lane uses IEEE 754 round-to-nearest-even, and no reassociation
or fusion occurs unless a fast-math attribute permits it. A vector reduction
evaluates its tree in the fixed order named by the instruction. A vector
operation that can trap evaluates lanes in ascending lane index order; the
first lane that traps determines the trap code and no lane result is written.
A vector load or store checks the whole footprint with the bounds, alignment,
permission, and initialization guards of section 4.1. A lane index that is a
run-time value and is out of range traps with T22.

An unaligned attribute on a vector or wide access relaxes the alignment guard.
The access still checks bounds, permission, and initialization and traps with
T4, T6, or T7; it does not trap with T5 when the target supports the unaligned
access. A target that does not support the unaligned access rejects the
module with V645.

### 16.2 Wide integers

An `int<N>` or `uint<N>` value is an integer of width `N` with an unsigned
residue in `[0, 2^N)`. Arithmetic wraps modulo `2^N` for both signed and
unsigned types. A signed division or remainder traps with T1 on zero and with
T2 on `INT_MIN / -1`; a shift amount at or above `N` traps with T3. A
conversion between wide types and between a wide type and a closed-width type
is `trunc`, `zext`, or `sext` and follows the width rules. An overflow-with-
overflow form produces the wrapped result and a flag computed from the exact
mathematical result. A wide operation has no implicit conversion to a closed
width; the adapter inserts the conversion explicitly.

### 16.3 f128

An `f128` value is an IEEE 754 binary128 bit pattern with a 16-byte layout and
16-byte alignment. Arithmetic, comparison, and conversion use IEEE 754
round-to-nearest-even semantics; NaNs are not canonicalized. A conversion to a
narrower float is `fptrunc` and one from a narrower float is `fpext`. A
conversion to an integer traps with T13 on an out-of-range or NaN value. A
checked conversion whose mathematical result lies outside the destination's
declared range traps with T38. A
literal is an exact 128-bit hexadecimal bit pattern. A target that does not
implement `f128` rejects the module with V647; it must not silently lower
`f128` to a narrower float.

### 16.4 fin range types

A `fin<N>` value carries a closed range `[lo, hi]` and the minimum integer
width that holds the range. A constant outside the range is rejected with
V648. A conversion into a `fin` range or an arithmetic result outside the
range is a range violation and traps with T38. A conversion from a `fin`
value to an integer is exact. The runtime representation is the minimum
integer width; the range invariant is checked at every operation that can
leave the range.

### 16.5 Collections

A slice or span is a view value carrying an origin, a base, and a length; a
vec is an owned aggregate carrying a base, a length, and a capacity; a tuple
uses the struct layout. A slice or vec element type is a first-class non-linear
type; a linear element type is rejected with V649. An array length is an
unsigned 32-bit integer. A slice bounds access traps with T4 on an out-of-range
index. A vec is released by its explicit release or cleanup path; the
interpreter reports a double release or a use after release as an invalid
operation or an invalid pointer. A `channel<T>` element type follows the
channel rule of section 9.4, not the collection rule.

### 16.6 Mutable views

A mutable view (`mut slice` or `mut span`) carries write authority; a shared
view (`slice` or `span`) carries read authority. A write through a read-only
view is rejected with V649 and traps with T6 at run time. A mutable view and a
shared view of the same range may coexist only with a verified split or
certificate; an unpartitioned overlap is V606 or V649. A view cannot outlive
its origin; a use of a view into a freed or invalidated origin is V613 or traps
with T8. A view may be stored in memory as a view value; its origin, base, and
length are checked at each access.

### 16.7 Trap mapping

The numeric and collection features add no trap codes of their own; they use
the existing numeric codes and the target-specific T38 range code. They use T1 for
integer division by zero, T2 for signed division overflow and pointer
arithmetic overflow, T3 for shift range, T4 for out-of-bounds access, T5 for
alignment, T6 for permission, T7 for uninitialized access, T13 for an
out-of-range or NaN float-to-integer conversion or an unencodable load,
store, or call-boundary value, T18 for resource exhaustion, T22 for an
invalid run-time operation such as an out-of-range dynamic lane index, and
T38 for a `fin`, `f128`, or wide-integer range violation. A static violation
is rejected with V645-V651 before execution. T38 is a range violation of a
`fin` value, a checked `f128` conversion, or a wide-integer conversion; T13
is an out-of-range or NaN numeric conversion and an unencodable load, store,
or call-boundary value.

## 17. Resource limits, trap codes, and termination outcomes

### 17.1 Resource limits

The interpreter checks the declared run budget before the transition that
would exceed it. Fuel exhaustion traps with T20; stack overflow traps with
T19; allocation, live-heap, and resource exhaustion trap with T18; the
operation limit traps with T35; the suspension limit traps with T34. A trap
occurs before any mutation of the trapping transition. A thread's stack limit
is per thread. A joined, awaited, or raced child's work, operation count,
allocation calls, allocation bytes, live heap, copy bytes, and suspensions are
summed into the parent's contract; a detached child's contract applies to the
child. A `par` composition sums the quantities of both sides; latency is the
maximum; stack is per thread.

### 17.2 Trap codes

The trap code set is T0 through T38. T36-T38 are the target-specific codes
declared by the target descriptor and the target/ABI contract. T0 through
T23 are unchanged. The v1 feature and target-specific codes are:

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

A target-specific trap code is declared by the target descriptor and the
target/ABI contract. A data race is an invalid
execution, not a trap. An uncaught failure and an uncaught exception are
distinct termination outcomes, not T-codes. The trap code of a runtime trap is
reported exactly; the verifier has checked that every `trap` terminator uses a
code in the closed set (V318).

### 17.3 Target-specific verification codes

The target-specific verification codes V728-V739 are checked by the static
verifier before execution; the interpreter never reports a V-code. V728
`gc_boundary_violation` rejects an invalid GC reference, root, barrier, stack
map, or safepoint at a boundary. V729 `unwind_boundary_violation` rejects an
exception crossing a `nounwind` boundary or an invalid unwind table or
landing pad. V730 `component_abi_violation` rejects an invalid WIT world,
Canonical ABI operation, borrow scope, handle, or component export. V731
`debug_metadata_violation` rejects a debug section that changes the loadable
image or is inconsistent with the debug model. V732 `feature_mix_violation`
rejects a link that mixes feature variants without a guard or dispatch edge.
V733 `dynamic_symbol_violation` rejects an invalid dynamic symbol, import,
export, interposition, or version. V734 `board_vector_violation` rejects an
invalid vector table, startup, or interrupt handler. V735
`abi_extension_mismatch` rejects a missing, malformed, or mismatched ABI
extension record. V736 `invalid_debug_model` rejects a debug model or
section inconsistent with the target. V737 `invalid_board_profile` rejects a
missing, malformed, or inconsistent board block. V738
`invalid_component_identity` rejects an invalid component block or WIT
world. V739 `invalid_symbol_versioning` rejects an invalid symbol versioning
model or version.

### 17.4 Termination outcomes

A run ends with one of: `Return(v*)`, `Trap(code)`, `UncaughtFailure(tag,
value)`, `UncaughtException(tag, value)`, `InvalidExecution(reason)`,
`Inconclusive(reason)`, or the mathematical classification `Diverge`. The
bounded interpreter never returns `Diverge`; a fuel stop is T20 and a host or
engine stop is `Inconclusive`. The observation of a finite run is the tuple
`(termination, values, trace, memory)`; the thread set, the scheduler input,
the resource counters, and the GC roots are part of the run summary and are
not externally observable by the program.

## 18. Worked v1 examples

### 18.1 Thread spawn and join

The parent splits its state into a child state and a parent state, calls
`thread_spawn` with the child state, and receives a `thread<R, T>` handle.
The child runs the entry function with the child state. The parent later calls
`thread_join` with the handle and its state; the join blocks until the child
completes, synchronizes with the child completion, and merges the child's
final state into the parent state. The parent's row includes `sync`,
`blocking`, and the child's control effects. A write before the spawn is
visible to the child; a write in the child after the spawn is visible to the
parent after the join.

### 18.2 Channel send and receive

The sender calls `channel_send` with a value and a state; the receiver calls
`channel_recv` with the channel and a state. On a rendezvous channel the send
waits until a receiver is ready, and the receive waits until a sender is
ready. The send happens-before the corresponding receive. The received result
is `value(T)`; after the channel is closed and empty the result is `closed`. A
send on a closed channel traps with T25.

### 18.3 Future poll, suspend, and cancel

`future_new` creates a future with its non-linear captures. `future_poll`
runs the body with the state; a `suspend` returns `pending` with the state,
and the returned handle is suspended. A waker makes the future ready; the next
poll resumes the body with the state supplied by the poller. A `ready(T)`
poll is consumed by `future_take`. A cancellation delivered at a checkpoint
runs the cleanup in reverse acquisition order and returns a cancelled outcome;
an exception thrown during cleanup replaces the cancellation and propagates.

### 18.4 Handler perform and resume

`handler_install` installs a handler with a handled row `H` on the thread's
handler stack. `perform @op(args), state` finds the nearest handler for `@op`
and transfers the arguments and a one-shot continuation `cont<A, B>`. The
clause calls `resume` with a value of type `A`; the perform site receives the
operation result of type `B` and the state. A second use of the continuation
traps with T27; a perform with no handler traps with T28.

### 18.5 Failure and try

`fail T, %value, state` raises a failure with payload `%value`; the nearest
`try` handler for `T` receives the state at the fail point and the payload.
The handler returns the normal result types and the state. If no handler
exists, the failure propagates out of the function; an uncaught failure at the
process boundary is `UncaughtFailure(tag, value)`, not a T-code.

### 18.6 Exception and landing pad

`throw @e, %value, state` creates an exception object and unwinds. The nearest
catching handler or the function-level `unwind ^pad` block runs its landing
pad before the frame's stack origins are invalidated. The pad receives the
exception handle and the state at the throw point, runs cleanup, and ends with
`resume_unwind` or a normal return when it catches. An uncaught exception at
the process boundary is `UncaughtException(tag, value)`, not a T-code.

### 18.7 GC root, barrier, and collection

`gc_alloc` creates a GC origin. A store of a GC reference into a GC origin is
followed by `gc_barrier` in the same block with no intervening safepoint. A
stack slot marked with `gc_root` is a root. `gc_collect` requests a collection
at the next safepoint; the collector marks from the roots and reclaims
unreachable GC origins. A use of a collected reference traps with T8.

### 18.8 SIMD lane trap order

A vector operation with lanes 0 through N-1 evaluates the lanes in ascending
index order. The first lane that traps determines the trap code; no lane
result is written. A vector load checks the whole footprint before any byte is
read; an unaligned attribute relaxes the alignment guard but not the bounds,
permission, or initialization guards.

### 18.9 Data race as an invalid execution

Two threads write the same non-atomic location without a happens-before edge.
The interpreter reports `InvalidExecution(data_race)` and not a trap. A run
that instead synchronizes the writes through a channel, a join, or an atomic
release and acquire pair has a happens-before edge and is not a data race.
