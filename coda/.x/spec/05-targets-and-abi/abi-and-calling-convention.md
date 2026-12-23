# ABI and calling conventions

Status: normative for Wire v1.0. This file defines the internal `coda`
calling convention, the external `c`, `sysv64`, `aapcs64`, `win64`, `aapcs32`,
and `wasm` conventions, argument classification, aggregate and span passing,
vector and wide-value passing, callbacks, handlers and continuations, the
status and fail protocols, exception and unwinding ABI, garbage collector ABI,
dynamic linking ABI, runtime feature dispatch, debug and source-map ABI,
ownership transfer, and the rules that keep traps distinct from exceptions.
It refines MASTER-LEDGER sections 3.3, 4, and 8.1 and the external boundary
contract of `lyren/.x/spec/35-abi.md`. It does not change Wire v0.

ADR-064 makes exceptions and unwinding, garbage-collected references, dynamic
linking, SIMD and vector types, arbitrary-width integers, `f128`, `fin`,
slice/vec/tuple forms, mutable views, handlers and continuations, thread and
channel<T> handles, Wasm Component, board and AAPCS32 targets, core debug
information, and runtime feature dispatch part of Wire v1. The earlier
"no unwinding" and "static only" restrictions are superseded by this complete
v1 contract.

## 1. Boundary model

A Coda function has a Coda signature: an ordered parameter list, an ordered
result list, a calling convention, and an effect set. The Coda signature is
the semantic interface. A calling convention maps that signature to physical
registers, stack slots, and result locations. The mapping is a lowering
concern; it never changes the values, the effect order, the exception order,
the GC safepoint order, or the trap order of the function.

A module has three kinds of callable declarations:

1. A defined function with `cc coda` is internal. It is called only from the
   same module. It has no public symbol.
2. A defined function with an external convention is either exported or
   internal to the object. An exported function has a public symbol and a
   physical ABI signature. A dynamic export has a dynamic symbol and a
   version when the target supports symbol versioning.
3. An import has an external convention and a public symbol. It is resolved at
   link time, at load time by the dynamic loader, or by the host.

An import or an export that uses `cc coda` is rejected with V705. The entry
symbol is defined in [target-descriptor.md](target-descriptor.md) section 9
and uses an external convention.

The physical ABI signature is obtained from the Coda signature by removing
every `state` and `cert` lane. `state` and `cert` are linear tokens with no
memory representation; they order effects at compile time and never occupy a
register, a stack slot, or an output buffer. A function with state effects
has the state parameter first and the state result last in the Coda
signature; the physical signature has neither. A function with no state
effects has neither. A `cert` is consumed by `state_split` and never crosses
a function boundary. A `state` token is consumed and produced by a call; the
call's physical argument and result lists omit it.

Every other type in a Coda signature is represented according to the
convention. `unit` and `never` are not physical values: `unit` occupies no
lane, and `never` cannot be a parameter or result. A function with no Coda
results has a physical `void` result. A function with no parameters has an
empty physical parameter list.

The boundary contract is checked in two layers. The core verifier checks that
the Coda signature is well-formed, that the convention is supported by the
target, that every type is representable in that convention, and that
exception, GC, dynamic, and debug boundaries obey the target model. The
binding layer, when a module exports or imports a symbol through a checked
binding, checks the external symbol name, the direction, the failure policy,
the ownership protocol, the callback lifetime, the writeability of every
variable-length view, the release function of every owned span, the GC handle
or pin protocol, the exception and unwinding boundary, the dynamic symbol
version, and the feature variant of the boundary. The binding layer also
checks the binding record of section 8.4 and the library and ABI versions
recorded in it. A core module without a binding still has a valid ABI; a
module with a binding must satisfy both layers. The binding record is a
checked-interface artifact: its digest is part of checked interface kind 1
and of every cache key that depends on it.

## 2. Convention set and resolution

The closed convention set is `coda`, `c`, `sysv64`, `aapcs64`, `win64`,
`aapcs32`, and `wasm`. The target descriptor lists the subset the target
supports. A convention outside the set is rejected with V315; a convention not
listed by the target is rejected with V704.

`c` resolves to the target's platform C ABI: `sysv64` on every x86-64 target,
`aapcs64` on every AArch64 target, `win64` on every Windows target, `aapcs32`
on the board target, and `wasm` on every Wasm and component target. The
explicit convention and the resolved `c` spelling describe the same physical
mapping. They remain different tokens in the module value; the canonical
writer preserves the spelling that appears in the module. A module that
declares `sysv64` on an AArch64 target is rejected with V704, a module that
declares `win64` on a Linux target is rejected with V704, and a module that
declares `aapcs32` on any target other than the board is rejected with V704.

`coda` is the internal convention. It is defined in section 4. It uses the
target's register file, stack alignment, and callee-saved set, but its
argument and result assignment is not the platform C ABI. Its internal ABI
version is 1 for Wire v1. The version is independent of the compiler
revision: a compiler change that does not alter the physical assignment,
lane rules, aggregate temporaries, stack layout, callee-saved contract,
vector or wide-value classification, exception or GC frame layout, or
tail-call eligibility keeps version 1, and a change to any of those rules
requires a new internal ABI version, a new wire version, or a new convention
or feature. A module may not import or export a `coda` function, and a
function reference with `cc coda` may not appear in an external signature.

The convention of a function type is part of its structural identity. Two
function types with different conventions are different types. `call` checks
the callee's declaration; `call_indirect` checks the function reference's
type; `tailcall` and `tailcall_indirect` check the same signatures. A
signature mismatch is rejected with V513, V514, or V515.

### 2.1 Internal ABI version and ABI version record

The internal `coda` ABI version of Wire v1 is 1. The version identifies the
physical contract of section 4: scalar lanes, vector and mask lanes, wide
integer lanes, `f128` and `fin` classification, view-class passing, aggregate
temporaries, hidden result buffers, stack arguments, callee-saved state,
stack alignment, tail-call eligibility, exception frame layout, GC frame and
root layout, dynamic call sequences, and feature variant dispatch. It is not
the compiler revision, the wire version, the target descriptor version, the
library version, or the Canonical ABI revision.

Every emitted ET_REL object, ET_EXEC image, ET_DYN image, ELF32 object, raw
flash image, Wasm module, component, Mach-O object or executable, and PE/COFF
object or executable that carries Wire v1 code records the internal ABI
version and the target descriptor digest in the canonical 42-byte ABI version
record. The record is mandatory in every object and executable; there is no
object or executable that relies only on the runtime block or a LYRA artifact
for its ABI identity.

| Bytes | Field |
| --- | --- |
| 0..4 | ASCII `CABI` |
| 4 | Record format version, 1 |
| 5 | Internal ABI version, 1 in Wire v1 |
| 6 | Wire major version, 1 |
| 7 | Wire minor version, 0 |
| 8..40 | SHA-256 of the canonical target descriptor identity sequence |
| 40..42 | ABI extension flags, unsigned 16-bit little-endian |

The record is 42 bytes. All integers are unsigned. The ABI extension flags
indicate which ABI-relevant extension metadata is present in the object or
executable. The bits are:

| Bit | Name | Present when |
| ---: | --- | --- |
| 0 | `dynamic` | the object or executable has dynamic symbols or dynamic relocations |
| 1 | `unwind` | the object or executable has unwind tables or a personality routine |
| 2 | `gc` | the object or executable has GC root maps, stack maps, barriers, or safepoints |
| 3 | `debug` | the object or executable has debug sections or debug metadata |
| 4 | `component` | the object or executable is a component and has component identity metadata |
| 5 | `board` | the object or executable is a board image and has board identity metadata |
| 6 | `feature_dispatch` | the object or executable has feature variants or a dispatch table |
| 7 | `exceptions` | the object or executable has exception landing pads, types, or handlers |
| 8 | `tls` | the object or executable has thread-local storage or TLS relocations |
| 9 | `mutable_views` | the object or executable has mutable view metadata |
| 10 | `simd` | the object or executable has vector or mask types |
| 11 | `wideint` | the object or executable has arbitrary-width integer types |
| 12 | `f128` | the object or executable has `f128` values |
| 13 | `fin` | the object or executable has `fin` values |
| 14 | `handlers` | the object or executable has handler or cont<A,B> metadata |
| 15 | `collections` | the object or executable has first-class slice, vec, or tuple metadata |

A flag is set only when the corresponding metadata is present and the
corresponding module feature is declared. A flag set without the metadata is
rejected with V735. A metadata record without the flag is rejected with V735.
The flags are part of the object identity, the cache key, and the ABI
extension record check. The internal ABI version remains 1 for the complete
v1 design; the flags describe the ABI extensions present in an object. A
change to the physical contract of any flag, or a new required ABI extension,
requires a new internal ABI version and a new wire version or convention.

The record is stored as follows:

* ELF64 and ELF32: a `.coda.abi` section in an ET_REL object, an ET_EXEC
  image, an ET_DYN image, or a shared object. An ELF image that is loadable by
  a dynamic loader also carries a `PT_NOTE` note named `Coda ABI` with the
  same 42-byte record, so the loader can validate the ABI before resolving
  symbols. A static ET_EXEC may carry the section or the note; a dynamic image
  carries both. A board raw flash image carries the record in its flash
  header.
* Wasm: a custom section named `coda.abi` after the last core section
  (backend-wasm.md section 2). A component carries the same custom section in
  the component and in its core module.
* Mach-O: a `__TEXT,__coda_abi` section (backend-future.md section 2.3).
* PE/COFF: a `.codaabi` section (backend-future.md section 6.1).
* Board raw flash: the `coda_flash_header` of backend-future.md section 7.

A linker, loader, or host binding that reads the record rejects an object or
module whose internal ABI version, wire version, or target descriptor digest
differs from the consumer's. An ELF64, ELF32, or Mach-O linker rejects the
mismatch as a link error; a PE/COFF linker or loader, a Coda Wasm host, a
component host, and a board loader reject it as an ABI mismatch with V718. A
record with the wrong magic, format version, flags, or length is rejected with
V718 or V735. The record is metadata and does not change the program's
observable semantics.

### 2.2 ABI extension records

An object or executable that sets an ABI extension flag carries one or more
ABI extension records. An extension record has the following header:

| Bytes | Field |
| --- | --- |
| 0..4 | ASCII `CABX` |
| 4 | Extension format version, 1 |
| 5 | Extension type |
| 6 | Flags, zero in v1 |
| 7 | Reserved, zero |
| 8..12 | Payload length in bytes, unsigned 32-bit little-endian |
| 12..44 | SHA-256 digest of the payload |
| 44.. | Payload |

The extension types are:

| Type | Name | Payload |
| ---: | --- | --- |
| 1 | `dynamic` | Dynamic symbol table, version references, and dynamic relocation metadata. |
| 2 | `unwind` | Unwind tables, personality references, and landing-pad metadata. |
| 3 | `gc` | Root maps, stack maps, safepoint tables, and barrier metadata. |
| 4 | `debug` | Debug section table and debug/source-map correspondence metadata. |
| 5 | `component` | Component identity, WIT world digest, world version, and Canonical ABI revision. |
| 6 | `board` | Board identity, vector table, startup, interrupt map, and raw flash layout. |
| 7 | `feature_dispatch` | Feature variant sets, dispatch tables, and feature predicates. |

Extension records are stored in the same container as the core record:
`.coda.abi.ext` for ELF64 and ELF32, `__TEXT,__coda_abi_ext` for Mach-O,
`.codaabiext` for PE/COFF, a `coda.abi.ext` custom section for Wasm and
component, and the board flash header extension table for the board raw flash
image. The records are ordered by ascending type, then by payload digest. A
consumer that does not understand a required extension type rejects the object
with V735. A consumer that sees an extension flag without its record rejects
with V735. An extension record with a wrong magic, format version, length, or
digest is rejected with V735. The extension records are part of the artifact
identity and of every cache key that depends on the extension.

## 3. Linear tokens at boundaries

`state` and `cert` never cross an external boundary. They are not passed to
C, not returned from C, not stored in a buffer, and not read from a buffer.
The verifier rejects a `state` or `cert` in an aggregate, a global, or a
memory value with V310 or V629. The ABI lowering removes the state lanes from
the physical signature and leaves the effect ordering in the Coda call
instruction.

A function with state effects can be exported with an external convention.
Its Coda signature has the state parameter first and the state result last;
its physical signature has neither. An external caller does not provide or
receive the token. The callee's effects are part of the exported contract: the
binding records the effects, and the external caller must respect them. A
caller that invokes an exported function from C receives no token and cannot
observe the token; the function still reads or writes memory according to its
declared effects. The verifier checks the function body against the declared
effects. The binding must not expose an exported function whose effects
cannot be met by the external caller's contract.

An import with state effects is allowed. Its physical signature omits the
state lanes. The call instruction consumes a state token and produces a new
one. The import's effect set must include `external` and every memory effect
it performs. A missing effect is rejected with V624. The import's physical
signature must be representable in its convention.

A `cert` is never a parameter or result of an exported or imported function.
A `cert` is produced by `cert_disjoint` and consumed by `state_split` inside
one function. A certificate is verifier evidence, not a runtime value. It is
erased before emission and recorded in the translation-validation record.

## 4. Internal `coda` convention

The internal convention is a deterministic register and stack assignment for
every target. It is defined for the module's own functions; it is not a
public ABI. Its purpose is to give the register allocator and the instruction
selector a fixed contract without requiring the platform ABI's aggregate
classification. This is internal ABI version 1.

### 4.1 Scalar and view classes

The classes are:

- **Integer class**: `i1`, `i8`, `i16`, `i32`, `i64`, `int<N>`/`uint<N>` up
  to 128 bits, `fin<N>` up to 128 bits, `ptr<AS>`, `fn`, `mask<N>` up to 64
  bits, `gc<AS>`, `exception`, `thread<R,T>`, `channel<T>`, and
  `cont<A,B>`. On a 64-bit target one integer lane is 64 bits. On a 32-bit
  target one integer lane is 32 bits. A value narrower than its lane occupies
  the low bits; the upper bits are unspecified and must not be observed. The
  callee narrows or extends the value before use. `i128` occupies two
  consecutive integer lanes: low 64 bits first, high 64 bits second, on every
  target. On a 32-bit target the two lanes are carried as two `i64` Wasm
  values, not as four 32-bit values. `int<N>`/`uint<N>` with 65 through 128
  bits occupy two integer lanes; wider values use the aggregate class.
  `fin<N>` uses the representation of its underlying width.
- **Float class**: `f16`, `f32`, `f64`, and `f128`. `f16` occupies the low 16
  bits of one float lane, `f32` the low 32 bits, and `f64` the low 64 bits.
  `f128` occupies two consecutive 64-bit float lanes, low half first, on
  x86-64, AArch64, and Wasm; on the board it is an aggregate of 16 bytes
  aligned to 8 and passed through a caller-owned temporary. NaNs are passed as
  bit patterns and are never canonicalized. On Wasm32, which has no `f16`
  value type, the internal convention carries `f16` as an `i32` bit pattern in
  the low 16 bits; an external `wasm` signature rejects `f16` with V705.
- **Vector class**: vector values (`vector<T, N>` and the equivalent SIMD
  form). A vector value occupies `ceil(N * width(T) / 128)` consecutive
  128-bit vector lanes, low lane first. A 128-bit vector is one vector lane; a
  256-bit vector is two vector lanes; a 512-bit vector is four vector lanes.
  A vector that fits the remaining vector lanes is passed in those lanes; if
  it does not fit, it is passed on the stack aligned to its vector alignment
  or through a caller-owned temporary when the target has no stack vector
  argument area. A vector whose required target feature is absent is rejected
  with V711 or lowered to a software sequence when the vector type permits
  software lowering. The mask of a vector operation is a `mask<N>` value; a
  mask of up to 64 bits occupies one integer lane, and a wider mask uses the
  aggregate class. Vector lanes are not canonicalized; NaNs in floating
  vector lanes are passed as bit patterns.
- **View class**: slice and span values, and owned spans. A slice or span
  occupies two consecutive integer lanes: the address first, then the length
  in elements for a slice or in bytes for a span. A mutable slice or mutable
  span has the same physical representation; its writeability is part of the
  type and the binding record, not a lane. An owned span occupies four
  consecutive integer lanes: address, length in bytes, context, and release
  function. A view class value is passed in the next integer lanes in
  declaration order; if fewer lanes remain, it is passed on the stack as the
  same sequence of pointer-sized slots. A zero-length view has a null or
  nonnull address and is never dereferenced.
- **Aggregate class**: `struct`, `enum`, `array`, `tuple`, `vec`, wide
  integers wider than 128 bits, wide masks wider than 64 bits, and `handler`
  values. An aggregate is never split across scalar lanes. It is passed
  through a pointer to a caller-owned temporary, as defined in section 4.2. A
  zero-sized aggregate occupies no lane and no pointer. A `vec` is an owned
  aggregate of four pointer-sized words (address, length, capacity, allocator
  context); passing it to a callee transfers ownership of the buffer on the
  successful return edge. A `tuple` uses the struct layout with fields in
  declaration order. A `handler` is an aggregate of two pointer-sized words
  (function reference, context).
- **`unit`** occupies no lane. **`never`** is not a value. **`state`** and
  **`cert`** are removed before physical assignment. **`exception`** and
  **`gc<AS>`** are opaque pointer-sized values; they are not dereferenceable
  by ordinary pointer arithmetic and are not interchangeable with `ptr<0>`.

A scalar argument that fits in its class's remaining argument lanes is passed
in the next lane of that class. A scalar argument that does not fit is passed
on the stack, except on Wasm, where every scalar parameter is a Wasm parameter
and there is no stack argument area. An `i128` or a 128-bit wide integer
argument requires two consecutive integer lanes; if fewer than two remain, it
is passed on the stack as two consecutive 8-byte slots. An `f128` argument
requires two consecutive 64-bit float lanes on x86-64, AArch64, and Wasm; if
fewer than two remain, it is passed on the stack as two consecutive 8-byte
slots aligned to 16 bytes. A vector argument requires its vector lanes; if
they are not available, it is passed on the stack or through a temporary. The
order of assignment is the Coda parameter order; integer, float, vector, view,
and aggregate lanes are assigned independently within their classes.

### 4.2 Aggregates and views

An aggregate parameter of nonzero size is passed as one integer-class pointer
lane. The pointer refers to a caller-owned temporary that holds the aggregate
in the layout defined by `02-ir-v1/type-system.md`. The temporary is aligned
to the aggregate's alignment. The callee may read the aggregate; it must not
write through the pointer unless a binding contract marks the temporary
writeable, and it must not store the pointer, return the pointer, pass the
pointer to a callback that may retain it, or retain it across a call that can
reenter the module. If the callee needs to keep the value, it copies it into
storage it owns. A write through a read-only temporary is a binding contract
violation. A `vec` temporary is an owned aggregate; the callee must copy or
consume its four words and must release the buffer exactly once on the
successful return edge.

An aggregate result is never returned in scalar result lanes. If the result
list contains any aggregate, or has more than two results, the caller passes a
hidden result-buffer pointer as the first integer argument lane, and the
callee writes every result to that buffer in declaration order. The buffer
layout places each result at the next multiple of its alignment, with
zero-sized results and `unit` results occupying zero bytes, and rounds the
total size up to the maximum result alignment. The caller allocates the
buffer, aligned to that maximum, and treats it as exclusive: no other live
reference may alias it. The callee must not retain the buffer pointer. A
hidden result buffer that contains a GC reference is described by a stack map
at the call boundary and is a GC root until the result is moved to its
destination.

If the result list contains no aggregate and has at most two results, the
results are returned in scalar result lanes. The first integer-class result
uses the first integer result lane; the second integer-class result uses the
second. The first float-class result uses the first float result lane; the
second float-class result uses the second. A result list with one integer and
one float result uses one lane of each class. A result list with two integer
results uses both integer lanes. A result list with two float results uses both
float lanes. A vector result uses the first vector result lanes; if the result
list contains more vector lanes than the target returns, the hidden buffer is
used. A result list with three or more results uses the hidden buffer even
when every result is scalar. `unit` results occupy no lane and do not count
toward the two-result limit; a function whose only result is `unit` has no
physical result.

A slice, span, owned span, or handler is a view or aggregate value, not a
scalar; the view class of section 4.1 applies to arguments and results. A
slice or span result uses two integer result lanes; an owned span or handler
result uses the hidden result buffer. A `vec` result always uses the hidden
result buffer and transfers ownership on the successful return edge.

### 4.3 Target register assignment

| Target | Integer argument lanes | Float argument lanes | Vector argument lanes | Integer result lanes | Float result lanes | Vector result lanes | Callee-saved |
| --- | --- | --- | --- | --- | --- | --- | --- |
| x86-64 | `RDI`, `RSI`, `RDX`, `RCX`, `R8`, `R9`, `R10`, `R11` | `XMM0` through `XMM7` | `XMM0` through `XMM7` | `RAX`, `RDX` | `XMM0`, `XMM1` | `XMM0`, `XMM1` | `RBX`, `RBP`, `R12` through `R15`, `RSP` |
| AArch64 | `X0` through `X7` | `V0` through `V7` | `V0` through `V7` | `X0`, `X1` | `V0`, `V1` | `V0`, `V1` | `X19` through `X29`, `SP`; `V8` through `V15` |
| Board AAPCS32 | `R0` through `R3` | `S0` through `S15` or `D0` through `D7` with `vfp`; otherwise `R0` through `R3` | none; software lowering | `R0`, `R1` | `S0`/`D0` with `vfp`; otherwise `R0`, `R1` | none | `R4` through `R11`, `SP`; `D8` through `D15` with `vfp` |
| Wasm32 | Wasm parameters | Wasm parameters | Wasm `v128` parameters | Wasm results | Wasm results | Wasm `v128` results | none |

On x86-64, the integer argument lane sequence is caller-saved; the internal
convention reserves `R10` and `R11` as additional argument lanes rather than
scratch registers. The register allocator may use them for values that are not
live across a call. On AArch64, `X8` is reserved for the indirect result
pointer of an external `aapcs64` call; the internal convention does not use
`X8` as a scalar argument lane. On the board, the internal convention uses the
AAPCS32 core and VFP registers; the internal convention does not use `R9` as a
platform register unless the board block reserves it, and it does not use
`R11` as a frame pointer when the board block does not require a frame pointer.
On Wasm32, there are no registers in the ABI; scalar parameters become Wasm
parameters, aggregate parameters become `i32` pointers into linear memory, and
the hidden result buffer, when required, is the first `i32` parameter. `i128`
becomes two `i64` Wasm values, low half first; `f16` becomes an `i32` bit
pattern; `f128` becomes two `f64` values, low half first. A vector becomes a
`v128` value when `simd128` is declared and the vector is 128 bits; wider
vectors become multiple `v128` values or a pointer to a temporary. The Wasm
internal convention uses the same physical mapping as the external `wasm`
convention, with the export and import eligibility rules of section 2.

The hidden result-buffer pointer, when present, is the first integer argument
lane and shifts every later integer argument lane by one. On x86-64 it uses
`RDI`; on AArch64 it uses `X0`; on the board it uses `R0`; on Wasm32 it is the
first `i32` parameter. On AArch64 the internal convention does not use `X8`
for the internal hidden buffer. An external `aapcs64` call uses `X8` for its
indirect result pointer as defined in section 5.3. An external `aapcs32` call
uses `R0` for the hidden result pointer and returns it in `R0`.

### 4.4 Stack arguments

On x86-64, AArch64, and the board, an argument that does not fit in its
class's remaining argument lanes is placed in the stack argument area. The
area is 16-byte aligned at the call boundary on x86-64 and AArch64 and 8-byte
aligned on the board. Each stack argument starts at the next multiple of
`max(word_size, alignment)` bytes from the area base. Scalar arguments use one
word slot; `i128` uses two consecutive word slots and requires 16-byte
alignment on x86-64 and AArch64 and 8-byte alignment on the board; `f16`,
`f32`, and `f64` use one word slot with the value in the low bits; a pointer
or function reference uses one word slot; a vector uses the number of word
slots needed by its vector lanes and requires its vector alignment; a view
class value uses the sequence of word slots of section 4.1. The caller places
the arguments in increasing address order matching the Coda parameter order,
calls the function, and removes the area after the call. The callee does not
remove stack arguments. A stack argument is read at the start of the callee
and is not retained. A stack argument that contains a GC reference is
described by the callee's stack map until the value is moved or dies.

On Wasm32 there is no stack argument area. A Coda function with more than
1,024 parameters is rejected by the module limit before ABI lowering. Every
scalar parameter is a Wasm parameter in Coda order; every aggregate parameter
is an `i32` pointer parameter; the hidden result pointer, when present, is the
first `i32` parameter. A vector parameter is a `v128` parameter when
`simd128` is declared and the vector is 128 bits; otherwise it is an `i32`
pointer to a caller-owned temporary.

### 4.5 Callee-saved state and stack alignment

The callee-saved sets are the target sets in the table of section 4.3. A
function that uses a callee-saved register saves it in its prologue and
restores it before every return, including a return through an exception
landing pad and a tail-call return. A function that does not use a callee-saved
register does not save it. The stack pointer is always restored. On x86-64 the
stack pointer is `RSP`; on AArch64 it is `SP`; on the board it is `R13`; on
Wasm32 the linear-memory stack pointer is a global and is restored by the
epilogue.

The stack alignment is 16 bytes on x86-64, AArch64, Wasm, and component
targets and 8 bytes on the board. On x86-64 the call instruction pushes the
return address, so a callee enters with `RSP mod 16 = 8`; the prologue adjusts
`RSP` so that every call site has `RSP mod 16 = 0`. On AArch64 `SP` is
16-byte aligned at all times; the callee enters with `SP mod 16 = 0`. On the
board `SP` is 8-byte aligned at all times; the callee enters with `SP mod 8 =
0` and every public interface has an 8-byte-aligned stack. On Wasm32 the
linear-memory stack pointer is 16-byte aligned; the frame prologue subtracts a
16-byte-aligned size and the epilogue restores the saved pointer. A function
that performs a dynamic stack allocation adjusts the stack pointer by a
rounded amount and checks the stack limit; a violation traps with T19.

The red zone is not used by v1 code on x86-64. Every access below the stack
pointer is an explicit frame slot. The Win64 shadow space is not part of the
internal convention; it is required only at an external `win64` call. The
AArch64 and board conventions have no red zone. The x86-64 stack is
16-byte aligned at every call; the maximum Coda alignment of 64 bytes on
x86-64 does not raise the stack alignment, because an over-aligned local is
aligned within the frame or allocated through a temporary.

### 4.6 Indirect calls, tail calls, and dispatch

A `call_indirect` consumes a function reference and a matching argument list.
The function reference must be nonnull. A null reference traps with T8 before
the callee runs. The reference's type must equal the call signature; a
mismatch is rejected with V515 before execution. On Wasm, `call_indirect`
performs a table type check at run time; a failed type check traps with T13.
The call uses the convention of the function reference's type. A function
reference with `cc coda` is legal only for an internal `call_indirect`; it is
not legal in an external signature. A dynamic import is called through its
PLT, GOT, or IAT entry; an unresolved dynamic symbol traps with T32 at load
time or at the first call, depending on the target's binding mode.

A `tailcall` or `tailcall_indirect` terminator has no state or result after
it. It consumes the state token, transfers the arguments, and transfers
control. On native targets the backend restores the caller's frame and jumps
to the callee, so the callee returns directly to the caller's caller. On Wasm
a tail call requires the `tail-call` target feature and uses
`return_call`/`return_call_indirect`; without the feature the terminator is
rejected with V706. On the board the tail call uses a branch and the AAPCS32
stack rules. A component tail call is lowered through the core module's
`tail-call` feature when declared; otherwise it is rejected with V706.

A tail call is eligible only when the ABI guarantees that the transfer is
safe after the caller's frame is torn down. The following make a tail call
ineligible:

* an aggregate argument that needs a caller-owned temporary, a stack
  argument area that would overlap the callee's incoming area, a vector
  argument that needs a temporary, or a hidden result buffer that lives in the
  caller's frame, unless the ABI moves the argument into the callee's incoming
  storage or the callee owns the storage;
* a view class argument that requires a temporary, an owned span whose release
  has not been transferred, a `vec` whose ownership has not been transferred,
  or a handler/cont<A,B> whose ownership or cleanup has not been
  transferred;
* a pending cleanup on the return edge, including an owned-span release, a
  `vec` release, a callback revocation, a GC root release, an exception
  landing pad, or an explicit cleanup call;
* a state, effect, result list, exception frame, or GC root map that cannot
  be transferred without reading the caller's frame after teardown;
* a feature variant whose dispatch entry requires a feature check that cannot
  be evaluated before the frame is torn down.

An ineligible tail call is not emitted as a tail call. The backend lowers it
to a normal call followed by a return with the same result list, preserving
the call's effects, traps, exception behavior, GC safepoints, and return-edge
ownership transfer. The lowering records that the call was not emitted as a
tail call. A target that has no tail-call instruction at all rejects the
terminator with V706 before this lowering. A callee signature that cannot be
represented in the caller's convention is rejected with V514 or V706. A
tail-call chain that crosses a `nounwind` boundary preserves the no-unwind
rule; a tail call does not bypass an exception landing pad.

A function with feature variants has one dispatch entry per variant. The
dispatch entry uses the same Coda signature and convention as the function;
the dispatch table selects the variant and then performs an ordinary call or
tail call. The dispatch table is read-only data; the feature check reads the
runtime feature mask. A dispatch entry whose feature set is not a subset of
the descriptor feature set is rejected with V725 or V711.

## 5. External conventions

The external conventions follow the platform ABI. A type that the platform
ABI cannot represent is rejected with V705. The core verifier checks the
signature; the backend implements the platform classification. The external
ABI never adds pointer metadata, a proof, a dictionary, a closure
environment, a GC reference, an exception object, or an implicit allocation to
a signature.

### 5.1 Common external type set

The allowed external types are:

- `i1`, mapped to a C `_Bool`-compatible one-byte value; the caller passes 0
  or 1 and the callee checks the value before constructing a Coda `i1`.
- `i8`, `i16`, `i32`, and `i64`, mapped to the corresponding fixed-width
  integer type.
- `f32` and `f64`, mapped to the corresponding IEEE 754 type.
- `ptr<0>`, a thin pointer in the generic address space.
- `fn<...>` whose convention is external and matches the target.
- A nonempty `struct` or `tuple` whose fields are recursively allowed types. A
  struct or tuple may contain nested structs, tuples, pointers, function
  references, and scalars. It may not contain `i128`, `f16`, `f128`, `enum`,
  `array`, `vec`, `unit`, `never`, `state`, `cert`, `gc<AS>`,
  `exception`, `handler`, `cont<A,B>`, `thread<R,T>`, `channel<T>`, or
  `ptr<AS>` for AS other than 0.
- A slice or span passed through the binding protocol of section 8: the
  physical signature is a `ptr<0>` address followed by a target-sized length,
  with writeability recorded in the binding record. A mutable slice or span
  uses the same physical signature with `writeability writeable`.
- An owned span passed through the binding protocol of section 8: the physical
  signature is address, length, context, and release function. An owned span
  is writeable and always has a release function.
- A 128-bit vector whose element type is an allowed scalar and whose target
  feature is declared, passed in the platform vector register when the binding
  declares `simd`; a wider vector only when the platform ABI and the binding
  declare the required vector width and feature. A mask is passed as an
  integer when its width is at most 64 bits; a wider mask is passed as an
  aggregate temporary.
- A `gc<AS>` only through the handle or pin protocol of section 14; a raw
  `gc<AS>` is not an external type. An `exception`, `handler`,
  `cont<A,B>`, `thread<R,T>`, or `channel<T>` is not an external type; a
  binding may expose an opaque handle with an explicit release or join
  protocol.

The following are rejected with V705 in an external signature: `i128`,
`f16`, `f128`, `enum`, `array`, `vec`, a zero-field struct, `unit` as a
parameter or result, `never`, `state` or `cert` as a physical value,
`ptr<AS>` for AS other than 0, `ptr<4>` used as a function pointer, a `fn`
with `cc coda`, a raw `gc<AS>`, an `exception`, a `handler`, a
`cont<A,B>`, a `thread<R,T>`, a `channel<T>`, and any type not listed
above. Arbitrary-width integers and `fin` values are not in the portable
external type set; a binding that needs them exposes an opaque byte record or
a list with an explicit codec and records the codec in the binding record. A
function with no results maps to `void`; a function with no parameters maps to
an empty C parameter list. A C variadic signature is not representable; a
binding that names a variadic C symbol is rejected with V705. Coda has no
variadic function type, no implicit default arguments, no untagged unions, no
bitfields, no packed fields, and no uninstantiated generics at the boundary.

Struct and tuple layout is the Coda layout: fields in declaration order at the
next multiple of their alignment, alignment equal to the maximum field
alignment, size rounded up to that alignment, and no packed or bitfield
fields. The padding bytes are unspecified. A callee must not read padding as a
value. A producer that serializes a struct to a byte image zeroes the padding
before exporting it; the receiver must ignore the padding and must not treat
it as data. Native call padding is not serialized data. A vector field uses
the vector layout of section 4.1; a vector alignment above the external
structure alignment is honored by the platform ABI or the binding rejects the
signature with V705.

### 5.2 `sysv64`

`sysv64` is the System V AMD64 ABI used by `x86_64-unknown-linux-gnu`,
`x86_64-unknown-none`, and `x86_64-apple-darwin`. It is the same external
profile as `lyren/.x/spec/35-abi.md` native profile 1: LP64, little-endian,
fixed-width integers up to 64 bits, `f32` and `f64`, thin pointers, nonempty
C-layout records, slices, status, dynamic symbols on hosted targets, and
exception unwinding on hosted and freestanding targets.

- Integer, pointer, and function-reference arguments use `RDI`, `RSI`, `RDX`,
  `RCX`, `R8`, `R9` in that order. Floating-point arguments use `XMM0`
  through `XMM7`. Vector arguments use `XMM0` through `XMM7` for 128-bit
  vectors and `YMM`/`ZMM` registers for wider vectors when the platform ABI and
  target features allow them.
- An aggregate of at most 16 bytes is classified into one or two eightbytes.
  Each eightbyte is INTEGER if it contains an integer, pointer, or function
  reference field, and SSE if it contains only `f32` or `f64` fields. An
  eightbyte that mixes classes is INTEGER. An aggregate is passed in the
  integer and SSE register sequences according to its eightbyte classes. If
  the required registers are not all available, the whole aggregate is passed
  in memory; an aggregate is never split between registers and memory.
- An aggregate larger than 16 bytes is passed in memory. A memory aggregate
  is copied to the stack argument area, aligned to the aggregate's alignment,
  and passed by address in the stack argument area. The caller removes it.
- A result of at most 16 bytes is returned in `RAX` and `RDX` for INTEGER
  eightbytes and `XMM0` and `XMM1` for SSE eightbytes. A result larger than 16
  bytes uses a hidden result pointer as the first integer argument (`RDI`);
  the callee writes the result and returns the hidden pointer in `RAX`. A
  function with no results returns no value.
- The callee-saved registers are `RBX`, `RBP`, `R12`, `R13`, `R14`, `R15`,
  and `RSP`. `RBP` is saved if the function uses a frame pointer. The stack is
  16-byte aligned before a call and is 8 modulo 16 at entry. The 128-byte red
  zone is not used by v1 code.
- There are no varargs and no implicit closures. A call that can fail returns
  the status protocol of section 10. A dynamic call uses the PLT and GOT
  sequence of the dynamic model. An exception unwinds through the Itanium ABI
  tables of section 13; a `nounwind` function has no unwind table and rejects
  propagation with T29.

### 5.3 `aapcs64`

`aapcs64` is the AArch64 AAPCS64 ABI used by
`aarch64-unknown-linux-gnu`, `aarch64-unknown-none`, and
`aarch64-apple-darwin`.

- Integer, pointer, and function-reference arguments use `X0` through `X7`.
  Floating-point arguments use `V0` through `V7`. Vector arguments use `V0`
  through `V7` for 128-bit vectors; SVE vectors use the SVE registers when
  `sve` is declared.
- A homogeneous floating-point aggregate (HFA) of one through four members,
  all of the same `f32` or `f64` type, is passed in `V0` through `V3` and
  returned in `V0` through `V3`. Nested structs are HFA only when every
  recursively contained member is a floating-point member of the same type.
- A non-HFA aggregate of at most 16 bytes is passed in the next available
  general registers (`X0` and `X1` at the start of the argument list) as a
  composite; it is not passed in `V` registers unless it is an HFA. A non-HFA
  aggregate larger than 16 bytes is copied to caller-owned memory and passed
  by pointer in an integer register. The callee must not modify the caller's
  copy unless the pointer is explicitly writable by the binding contract.
- A result is returned in `X0` and `X1` or in `V0` through `V3` for an HFA.
  An indirect result uses the hidden result pointer in `X8`; the callee writes
  the result and may return the address in `X0`. A function with no results
  returns no value.
- The callee-saved registers are `X19` through `X29`, `SP`, and the low 64
  bits of `V8` through `V15`. The link register `X30` is saved by the callee
  if it calls another function. `SP` is 16-byte aligned at all times. There
  is no red zone.
- There are no varargs and no implicit closures. A dynamic call uses the PLT
  and GOT sequence of the dynamic model. An exception unwinds through the
  Itanium ABI tables of section 13; a `nounwind` function has no unwind table
  and rejects propagation with T29.

### 5.4 `win64`

`win64` is the Windows x64 ABI used by `x86_64-pc-windows-msvc` and
`aarch64-pc-windows-msvc`.

- Integer, pointer, and function-reference arguments use `RCX`, `RDX`, `R8`,
  `R9`. Floating-point arguments use `XMM0` through `XMM3`.
- An aggregate of size 1, 2, 4, or 8 bytes is passed as an integer in the
  next integer register. An aggregate of any other size is copied to
  caller-owned memory and passed by pointer in the next integer register. A
  struct containing floating-point fields is still passed as an integer when
  its size is 1, 2, 4, or 8 bytes; it is not passed in `XMM` registers.
- A result of size 1, 2, 4, or 8 bytes is returned in `RAX`. A larger result
  uses a hidden result pointer in `RCX`; the callee writes the result and
  returns the hidden pointer in `RAX`. A scalar `f32` or `f64` result is
  returned in `XMM0`. A function with no results returns no value.
- The caller reserves 32 bytes of shadow space immediately above the return
  address. The stack is 16-byte aligned before a call and is 8 modulo 16 at
  entry. The callee-saved registers are `RBX`, `RBP`, `RDI`, `RSI`, `RSP`,
  `R12` through `R15`, and `XMM6` through `XMM15`. There is no red zone.
- There are no varargs and no implicit closures. A dynamic call uses the IAT
  and import directory of the dynamic model. An exception uses the Windows SEH
  tables of section 13; a `nounwind` function has no handler and rejects
  propagation with T29.

On `aarch64-pc-windows-msvc`, the `win64` token uses the Windows ARM64 ABI.
The integer argument registers are `X0` through `X7`; the floating-point
argument registers are `V0` through `V7`. The result registers are `X0` and
`X1`, and `V0` through `V3` for a homogeneous floating-point aggregate. The
callee-saved registers are `X19` through `X28`, `X29`, `X30`, `SP`, and the
low 64 bits of `V8` through `V15`; `X18` is reserved. `SP` is 16-byte aligned
at all times. There is no shadow space and no red zone. An aggregate of size
1, 2, 4, or 8 bytes is passed as an integer in the next integer register; a
larger aggregate is passed by pointer. A homogeneous floating-point aggregate
of one through four members of the same `f32` or `f64` type is passed in `V0`
through `V3` and returned in `V0` through `V3`. A result larger than 8 bytes
uses the hidden result pointer in `X8`. The profile has no varargs.

The internal `coda` convention on Windows x64 reserves the same integer and
float lanes as the platform convention but does not use the shadow space for
an internal call. On Windows ARM64 the internal convention uses `X0` through
`X7` and `V0` through `V7` and does not use the platform's `X18` or `X8` for
scalar lanes. The internal hidden result pointer is the first integer argument
lane on both targets.

### 5.5 `aapcs32`

`aapcs32` is the ARM Architecture Procedure Call Standard for the 32-bit
Thumb-2 board profile `thumbv7m-unknown-none-eabi`. It is the base AAPCS32
with the VFP variant selected when the `vfp` target feature is declared.

- Integer, pointer, and function-reference arguments use `R0` through `R3` in
  order. A 64-bit argument requires an even register pair and is passed in
  `R0:R1` or `R2:R3` when both registers are available; otherwise it is passed
  on the stack aligned to 8 bytes. A 128-bit argument is passed on the stack
  aligned to 8 bytes or through a caller-owned temporary.
- Without `vfp`, `f32` and `f64` arguments use the core register sequence.
  With `vfp`, `f32` arguments use `S0` through `S15` and `f64` arguments use
  `D0` through `D7`; a floating-point argument that does not fit is passed on
  the stack. A homogeneous floating-point aggregate of one through four
  members of the same `f32` or `f64` type is passed in `S` or `D` registers
  when `vfp` is declared; without `vfp` it is passed as a composite in the
  core registers or on the stack.
- An aggregate of at most 4 bytes is passed in one core register as a
  composite. An aggregate larger than 4 bytes is copied to caller-owned
  memory and passed by pointer in the next core register. A non-HFA aggregate
  is never passed in VFP registers.
- A result of at most 4 bytes is returned in `R0`; a 64-bit result is returned
  in `R0:R1`; a larger result uses a hidden result pointer in `R0` and the
  callee returns the pointer in `R0`. A `f32` result is returned in `R0`
  without `vfp` and in `S0` with `vfp`; a `f64` result is returned in `R0:R1`
  without `vfp` and in `D0` with `vfp`. A function with no results returns no
  value.
- The callee-saved registers are `R4` through `R11`, `SP`, and, with `vfp`,
  `D8` through `D15`. `R13` is `SP`, `R14` is `LR`, and `R15` is `PC`. `R9`
  is a platform register only when the board block reserves it; otherwise it
  is callee-saved. The stack is 8-byte aligned at every public interface and
  at every call. There is no red zone. The frame pointer `R11` is used when
  the function needs a frame pointer; the v1 board backend uses a frame
  pointer for functions with dynamic frames.
- A `nounwind` function has no `.ARM.exidx` entry beyond its frame description
  and rejects propagation with T29. An exception uses the board unwind tables
  of section 13. A dynamic call does not exist on the board; the board profile
  has `dynamic_linking none`.
- There are no varargs, no implicit closures, no thread-local storage, and no
  heap allocator assumed by the ABI.

### 5.6 `wasm`

`wasm` is the WebAssembly calling convention used by the three Wasm profiles.
It uses the Wasm numeric types: `i32` for integers through 32 bits and for
pointers and function references, `i64` for 64-bit integers, `f32` and `f64`
for floating point, and `v128` for 128-bit vectors when `simd128` is declared.
`i8`, `i16`, and `i1` are passed as `i32`; the caller and callee narrow or
extend by the declared signedness and check that an incoming narrow value is
in range. `f16` is not a Wasm numeric type and is not allowed in an external
`wasm` signature. `i128` is not allowed in an external `wasm` signature.

- A scalar parameter is a Wasm parameter of the matching type. An aggregate
  parameter is an `i32` pointer into linear memory 0, pointing to a
  caller-owned copy aligned to the aggregate's alignment. An aggregate is
  never passed by value.
- If the result list contains any aggregate, the caller passes a hidden result
  pointer as the first `i32` parameter, the callee writes all results to that
  buffer, and the physical result list is empty. If the result list contains
  no aggregate and has more than one scalar result, the function requires the
  target feature `multi-value`; without it the module is rejected with V705.
  With `multi-value`, the scalar results are returned in order. A single
  scalar result is returned directly. A function with no results returns no
  value. A 128-bit vector result is a `v128` result when `simd128` is
  declared; otherwise it uses the hidden result buffer.
- The Wasm linear memory is memory 0. Pointers are 32-bit offsets. A byte
  span is passed as a checked offset and length pair. Offset zero is an
  ordinary linear-memory offset; it is not null. A host view of memory must be
  revalidated after memory growth and must not be retained across reentry into
  the module. Bounds are checked before access. A thread-local access uses
  address space 6 and the linear-memory TLS base; the `threads` feature is
  required for concurrent access.
- There are no callee-saved registers. Each function has its own locals. A
  Coda frame lives in linear memory and is 16-byte aligned. The frame pointer
  is a global stack pointer; the prologue and epilogue save and restore it.
  A GC stack map records the live GC references in the frame at every
  safepoint. An exception landing pad uses the Wasm exception-handling
  instructions and the `coda.eh` custom section; a `nounwind` function has no
  landing pad and rejects propagation with T29.
- Core32 imports only the functions declared by the module. WASI Preview 1
  imports only the accepted `wasi_snapshot_preview1` names. The component
  profile uses the WIT world and the Canonical ABI. No host service is
  inferred from the target. Dynamic linking is module linking through imports
  and exports and the `coda.dynamic` custom section; the host or component
  linker resolves the symbols. A tail call requires the `tail-call` feature.

The component profile uses a pinned WIT world, Wasm32, UTF-8, and the
Canonical ABI. Pin the ABI revision with the world in the component block and
the component identity. Validate lifted strings, lists, discriminants,
resource identity, and borrow scope. Require the selected realloc and
post-return functions where the lowering needs them. Copy retained borrowed
data before post-return. Consume own handles once. Use the WIT result type for
recoverable failures. Bind WASI 0.2 interfaces only when imported by a fully
versioned name. Do not infer host services from a target. Async component
proposals and memory64 are outside v1. There is no silent fallback to
`wasi_preview1`.

### 5.7 Symbol decoration, interposition, and versioning

A Coda symbol is a lowercase identifier. An external symbol name is a nonempty
ASCII C identifier, exact and case sensitive at the C API. The object writer
applies only the object format's prescribed decoration: ELF64 and ELF32 use
the name unchanged, Mach-O uses a leading underscore, COFF x86-64 and COFF
AArch64 use the name unchanged, and Wasm uses the export name unchanged. A
decoration that cannot be represented, or that produces a collision with
another symbol, is rejected with V717. A C symbol that is not a valid Coda
identifier is exposed through a binding alias that is a valid Coda identifier;
the alias is the public symbol. A binding resolves one symbol per target,
direction, and symbol name. A colliding definition, an implicit export, or an
incompatible import is rejected before linking with V705 or V717.

In a dynamic model, a symbol with default visibility is interposable unless it
is `hidden` or `protected`, the object format's two-level namespace or
protected-symbol rule prevents interposition, or the link record selects
symbolic binding. A `hidden` or `internal` symbol is not interposable and is
not exported. A `protected` symbol is exported but is not interposable within
the defining object. A `weak` or `linkonce` symbol may be overridden by a
strong definition and participates in interposition. The dynamic symbol
version is recorded by the target's symbol versioning model: ELF64 version
sections, Mach-O two-level namespace and library version, PE/COFF import
library and export name, Wasm `coda.dynamic` version field, or component world
version. A dynamic symbol that violates the profile's interposition or
versioning rule is rejected with V733.

## 6. Argument classification summary

The classification of a Coda type is determined by the convention and the
type:

| Type | `coda` | `sysv64` | `aapcs64` | `win64` | `aapcs32` | `wasm` |
| --- | --- | --- | --- | --- | --- | --- |
| `i1`, `i8`, `i16`, `i32` | integer lane | integer register | integer register | integer register | core register | `i32` with range check |
| `i64` | integer lane | integer register | integer register | integer register | register pair | `i64` |
| `i128` | two integer lanes | rejected V705 | rejected V705 | rejected V705 | stack or temporary | rejected V705 |
| `int<N>`, `uint<N>` up to 128 | integer lanes | rejected V705 | rejected V705 | rejected V705 | rejected V705 | rejected V705 |
| `int<N>`, `uint<N>` wider than 128 | aggregate temporary | rejected V705 | rejected V705 | rejected V705 | rejected V705 | rejected V705 |
| `fin<N>` | integer or aggregate by width | rejected V705 | rejected V705 | rejected V705 | rejected V705 | rejected V705 |
| `f16` | float lane | rejected V705 | rejected V705 | rejected V705 | rejected V705 | rejected V705 |
| `f32` | float lane | `XMM` register | `V` register | `XMM` register | core or `S` with `vfp` | `f32` |
| `f64` | float lane | `XMM` register | `V` register | `XMM` register | register pair or `D` with `vfp` | `f64` |
| `f128` | two float lanes or aggregate | rejected V705 | rejected V705 | rejected V705 | aggregate temporary | rejected V705 |
| `vector<T, N>` | vector lanes | vector registers when binding declares `simd` | vector registers when binding declares `simd` | vector registers when binding declares `simd` | rejected V705 | `v128` with `simd128` |
| `mask<N>` | integer or aggregate | integer when width <= 64 | integer when width <= 64 | integer when width <= 64 | rejected V705 | `i32`/`i64` |
| `ptr<0>` | integer lane | integer register | integer register | integer register | core register | `i32` |
| `fn<external>` | integer lane | integer register | integer register | integer register | core register | `i32` table index |
| `ptr<AS>` for AS other than 0 | integer lane | rejected V705 | rejected V705 | rejected V705 | rejected V705 | rejected V705 |
| `slice`, `span`, `mut slice`, `mut span` | two integer lanes | binding protocol | binding protocol | binding protocol | binding protocol | offset-length pair |
| `owned_span` | four integer lanes | binding protocol | binding protocol | binding protocol | binding protocol | offset-length-context-release |
| `vec` | aggregate temporary | rejected V705 | rejected V705 | rejected V705 | rejected V705 | rejected V705 |
| `tuple` | aggregate temporary | struct classification | HFA or composite | size 1/2/4/8 integer, else pointer | composite | `i32` pointer |
| `gc<AS>` | integer lane | handle protocol | handle protocol | handle protocol | handle protocol | handle protocol |
| `exception` | integer lane | rejected V705 | rejected V705 | rejected V705 | rejected V705 | rejected V705 |
| `handler` | aggregate temporary | rejected V705 | rejected V705 | rejected V705 | rejected V705 | rejected V705 |
| `cont<A,B>` | integer lane | rejected V705 | rejected V705 | rejected V705 | rejected V705 | rejected V705 |
| `thread<R,T>`, `channel<T>` | integer lane | opaque handle protocol | opaque handle protocol | opaque handle protocol | rejected V705 | opaque handle protocol |
| nonempty `struct` | pointer to temporary | eightbyte classification | HFA or composite | size 1/2/4/8 integer, else pointer | composite | `i32` pointer |
| `enum`, `array` | pointer to temporary | rejected V705 | rejected V705 | rejected V705 | rejected V705 | rejected V705 |
| zero-field `struct`, `unit` | no lane | rejected V705 | rejected V705 | rejected V705 | rejected V705 | rejected V705 |
| `never` | not a value | rejected V705 | rejected V705 | rejected V705 | rejected V705 | rejected V705 |
| `state`, `cert` | removed | removed | removed | removed | removed | removed |

On Wasm32 the `coda` f16 lane is an `i32` bit pattern in the low 16 bits, the
`coda` i128 value is two `i64` values with the low half first, and the `coda`
f128 value is two `f64` values with the low half first. The external `wasm`
convention rejects `f16`, `f128`, and `i128` with V705.

The hidden result pointer is used by the internal convention when the result
list contains an aggregate or has more than two results, by `sysv64` for a
result larger than 16 bytes, by `aapcs64` for a non-HFA result larger than 16
bytes, by `win64` for a result larger than 8 bytes, by `aapcs32` for a result
larger than 4 bytes, and by `wasm` when any result is an aggregate. Its
position is the first integer argument lane for `coda`, `sysv64`, `win64`, and
`aapcs32`, `X8` for `aapcs64`, and the first `i32` parameter for `wasm`.

No convention supports varargs, implicit closures, untagged unions, bitfields,
packed fields, or uninstantiated generics. A function type with a variadic
marker does not exist in Wire v1. A C variadic symbol is rejected by the
binding layer with V705.

## 7. Struct, array, enum, tuple, and collection passing

A struct or tuple is passed by value in an external convention only when it
is nonempty and every field is in the allowed external type set. The layout is
the Coda layout. The platform classification determines registers, memory,
and the hidden result pointer. Padding is not read by the callee. A struct
that contains a zero-sized field or a nested zero-sized struct still has the
layout of its nonempty fields; a zero-sized field contributes no bytes but
still affects the field count for the nonempty rule. A tuple uses the same
layout and classification as a struct with fields in declaration order.

An array is not passed by value in an external convention. A C array decays
to a pointer at the C boundary; a Coda array is a value. A binding that needs
to pass an array passes a slice or a span (section 8). An internal `coda`
function passes an array by pointer to a caller-owned temporary, like any
other aggregate. A function that needs to mutate a caller array receives a
pointer and a length, not an array by value.

An enum is not passed by value in an external convention. The C language has
no tagged sum with the Coda tag layout; an untagged union is not a substitute.
An internal `coda` function passes an enum by pointer to a caller-owned
temporary. A binding that needs to expose a Coda enum to C uses an explicit
tag-and-payload record with a checked codec, or a pair of functions that
construct and inspect the enum. An enum parameter in an external signature is
rejected with V705. An enum result in an external signature is rejected with
V705.

A `slice` or `span` is passed through the binding protocol of section 8. A
`vec` is an owned aggregate and is not passed by value in an external
convention; a binding that needs to expose it uses a slice, a span, or an
owned span with an explicit release function, or an opaque record with a
checked codec. A `tuple` whose fields are all allowed is passed by value with
the struct classification. A `gc<AS>` is passed through the handle or pin
protocol of section 14. A `handler`, `cont<A,B>`, `thread<R,T>`, or
`channel<T>` is passed only as an internal value or an opaque external handle
with an explicit release, join, or resume protocol.

A struct with an `i1` field is allowed. The field occupies one byte with
value 0 or 1. The callee must check the byte before constructing a Coda `i1`;
an incoming byte other than 0 or 1 is invalid. A struct with a `ptr<0>` field
is allowed; the pointer is a thin pointer. A struct with a function-reference
field is allowed only when the function type uses an external convention. A
struct with a `ptr<AS>` field for AS other than 0 is rejected with V705.

## 8. Slices, spans, owned spans, and mutable views

Coda v1 has first-class slice, span, owned-span, and mutable-view forms
selected by `coda.v1.collections` and `coda.v1.mutable_views`. They are
lowered to the physical view-class representation of section 4.1. The binding
layer defines and checks their external signatures; the core verifier sees
the physical representation and the type. The binding layer records each
pattern in a binding record (section 8.4).

### 8.1 Slice

A slice is a borrowed typed view of a contiguous element sequence. It is
passed as two consecutive parameters: a `ptr<0>` to the first element, then an
unsigned target-sized length in elements. On a 64-bit target the length is
`i64`; on a 32-bit target it is `i32`. The length is the number of elements,
not bytes. The element type is part of the Coda type and the binding record.
The pointer is aligned to the element alignment. The length times the element
size must not overflow the address space; the binding checks the scaling and
the full accessible range before the call. A null pointer is permitted only
when the length is zero; the binding converts that case to the canonical empty
view without dereference. A nonnull pointer with length zero is also a valid
empty slice; the first element is not dereferenced. A zero length slice is an
end marker, not an allocation. A slice does not transfer ownership; the
storage expires at return unless a longer loan is explicit. By default a slice
is read-only: the callee may read elements but must not write them. A binding
contract that sets `writeable=true` permits the callee to write elements;
without that flag a write is a binding contract violation. The C header
generated from the binding record uses a const-qualified element pointer for a
read-only slice and a non-const pointer for a writeable slice. A mutable
borrowed slice `mut slice<T>` has the same physical representation and requires
`coda.v1.mutable_views`; its writeability is part of the type and the binding
record.

### 8.2 Span

A span is a borrowed byte view. It is passed as a `ptr<0>` and a target-sized
length in bytes: `i64` on a 64-bit target and `i32` on a 32-bit target. The
alignment is one byte. A span is used for byte buffers, serialization, and
Wasm linear memory. The binding checks the offset, the length, and the
addition for overflow before the call. On Wasm, the span is a checked
offset-length pair in memory 0; offset zero is ordinary, and bounds are
revalidated after memory growth. A span does not transfer ownership. The
callee must not retain the pointer or the length beyond the call unless the
binding explicitly grants a longer loan. A null pointer is permitted only for
a zero-length span; a zero-length span is never dereferenced. By default a
span is read-only: the callee may read bytes but must not write them. A
binding contract that sets `writeable=true` permits writes; without that flag
a write is a binding contract violation. The generated C header uses a
const-qualified byte pointer for a read-only span and a non-const pointer for
a writeable span. A mutable borrowed span `mut span` has the same physical
representation and requires `coda.v1.mutable_views`.

### 8.3 Owned span

An owned span transfers ownership of a byte buffer. It is passed as four
consecutive parameters: the pointer, the length in bytes, a context pointer,
and a release function pointer. The context is an opaque `ptr<0>` supplied by
the owner. The release function has the Coda type
`fn<cc c, effects { free, external, trap }, (state, ptr<0>, ptr<0>, i64) -> (state)>`
on a 64-bit target and
`fn<cc c, effects { free, external, trap }, (state, ptr<0>, ptr<0>, i32) -> (state)>`
on a 32-bit target. Its physical C signature is `(void *context, void
*pointer, size_t length) -> void`; the state lanes are erased. The release
function must be nonthrowing, must not suspend or cancel, must return normally
on every path that does not trap, and must release exactly once. The `free`
instruction has a non-empty Traps column, so the release type declares `trap`;
a trap is terminal and is not an exception. It must accept the original pointer
and the original length, not a modified pointer or a truncated length. It must
not access the buffer after release. A double release is a contract violation;
the core verifier cannot detect it in foreign code, and the binding records
the assumption.

An owned span is writeable; the recipient may write the buffer. It always has
a release function: a binding record that omits the release function, or that
marks an owned span read-only, is rejected with V705.

Ownership transfer occurs at the successful return edge. On success, the
recipient becomes the owner and is responsible for calling the release
function exactly once. On failure, ownership remains with the caller; the
callee must leave the span untouched and must not call the release function.
The callee must not consume the owned span before it commits to success. If
the callee stores the span, it must retain the context and the release
function and call the release function exactly once when it finishes. If the
callee returns the owned span to its caller, the ownership transfers back with
the same four values; the new owner is responsible for the release. There is
no implicit allocator matching: the release function is the only deallocator,
and a `free` instruction may not be applied to a foreign allocation. The
context is passed unchanged on every call. The release function is not part of
the Coda allocation-origin system; the binding records that the foreign
allocation is owned by the release function.

A `tailcall` is not a successful return edge. A caller that still owns an
owned span, a `vec`, a handler, a cont<A,B>, or a GC root with pending
cleanup when it reaches a `tailcall` is not tail-position eligible and is
lowered to a normal call followed by a return (section 4.6). The release
function of an owned span is transferred only on the successful return edge of
a `return`. An exception unwind is not a successful return edge; a pending
owned span is released by the landing pad's cleanup before the exception
leaves the frame.

A function that accepts an owned span and returns a status follows the status
protocol of section 10. The output slot holds the owned span values only on
success. The output slot is the final parameter; the owned span itself is
either a parameter or the payload of the output slot, never both.

### 8.4 Binding record and writeability

A binding record is the checked-interface description of one external
boundary declaration. It is canonical, versioned, and hashed. The record
fixes the five points of variable-length data: address, length, owner,
writeability, and release function.

| Field | Values |
| --- | --- |
| `target` | The canonical target descriptor digest. |
| `direction` | `import` or `export`. |
| `symbol` | The external symbol name and its Coda alias when present. |
| `convention` | One external convention of section 2. |
| `kind` | `slice`, `span`, `owned_span`, `mutable_slice`, `mutable_span`, `function`, `callback`, `status`, `gc_handle`, `thread<R,T>`, `channel<T>`, or `handler`. |
| `element` | The element type for a slice; `byte` for a span or owned span. |
| `address` | The `ptr<0>` parameter position of the address. |
| `length` | The parameter position of the length and its unit, `elements` or `bytes`. |
| `owner` | `caller` for a borrowed view; `recipient_on_success` for an owned span or `vec`. |
| `writeability` | `read_only` or `writeable`. |
| `release_function` | Absent for a borrowed view; required for an owned span and fixed to the four-parameter release type of section 8.3. |
| `alignment` | The element alignment for a slice; one byte for a span or owned span; the vector alignment for a vector. |
| `empty_null` | A null address is permitted only for a zero length; a nonnull address with zero length is a valid empty view; a zero length is never dereferenced. |
| `lifetime` | `call`, `longer_loan`, `registered`, or `pinned`. |
| `failure_policy` | `status`, `trap`, `fail`, or `exception`. |
| `gc_protocol` | `none`, `rooted`, `pinned`, `weak`, or `handle`. |
| `unwind_protocol` | `nounwind`, `coda`, `c_abi`, or `seh`. |
| `dynamic` | `none`, `import`, or `export`, with the symbol version when present. |
| `feature_set` | The target feature set required by the boundary callable. |
| `library_version` | The library or interface version expected at the boundary. |
| `abi_version` | The internal ABI version and the target descriptor digest. |
| `effects` | The effect set recorded for the boundary callable. |

The five-point correspondence is:

| Kind | Address | Length | Owner | Writeability | Release function |
| --- | --- | --- | --- | --- | --- |
| slice | `ptr<0>` to the first element | Target-sized element count | Caller; borrowed | Read-only by default; `writeable=true` only when the record says so | None |
| span | `ptr<0>` to the first byte | Target-sized byte count | Caller; borrowed | Read-only by default; `writeable=true` only when the record says so | None |
| owned span | `ptr<0>` to the first byte | Target-sized byte count | Transfers to the recipient on the successful return edge | Writeable | Required; called exactly once |
| mutable slice | `ptr<0>` to the first element | Target-sized element count | Caller; borrowed | Writeable | None |
| mutable span | `ptr<0>` to the first byte | Target-sized byte count | Caller; borrowed | Writeable | None |

The default writeability is `read_only`. A binding record that omits
writeability is read-only. A binding contract that marks a view `writeable`
must record the element type, the alignment, and the permitted access; a
contract that does not mark it must reject a callee that writes through it. A
write through a read-only view is a binding contract violation. The core
verifier cannot observe a foreign write; the binding layer rejects the
contract at generation or link time, and the C peer treats the write as a
contract violation.

A C header, manifest, or layout assertion generated from a binding record must
preserve writeability, kind, element or byte width, length unit, alignment,
empty and null rules, owner, release function, GC protocol, unwind protocol,
dynamic version, feature set, and failure policy. A read-only view is
generated with a const-qualified pointer; a writeable view is generated
without const. The generated declaration and the layout assertion must agree
with the record. A generated header that differs from the record in
writeability, layout, release function, GC protocol, or unwind protocol is
rejected with V705 before the call.

The binding record is part of the checked interface. Its canonical digest is
included in checked interface kind 1 and in every cache key that depends on
the boundary. Two builds that use different binding records for the same
symbol do not share a cached artifact.

## 9. Callbacks, handlers, and continuations

A callback is a function reference plus a context pointer. The function
reference has an external convention and a Coda type of the form
`fn<cc, effects E, (state?, ptr<0>, T1, ..., Tn) -> (state?, R1, ..., Rm)>`.
The context is the first user parameter after the state lane. The context is
an opaque `ptr<0>` supplied by the caller. There is no closure environment, no
implicit heap allocation, no universal two-word function representation, and
no heap-backed function representation. A plain code pointer plus an explicit
context is the only representation.

The callback is passed as two consecutive parameters: the function reference
and the context pointer. The callback type must use an external convention;
a callback with `cc coda` is rejected with V705. The callback is invoked with
the context as its first physical parameter, followed by the declared
parameters. The state lanes are erased. A callback must return normally or
trap; it must not unwind through a `nounwind` boundary, suspend, or cancel. If
the callback can fail in a recoverable way, it uses the status protocol of
section 10 or a declared exception protocol. A callback that declares
`unwind_protocol coda` or `seh` must have the matching unwind table and
personality; otherwise the boundary is `nounwind`.

A callback lifetime is either borrowed or registered. A borrowed callback is
valid only until the call returns; the callee must not retain the function
reference or the context. A registered callback is valid until an explicit
revocation; the registration records the thread affinity, reentrancy,
cancellation, quiescence, GC root, and unwind rules. The callee must reject
calls after revocation and must wait for in-flight calls to finish before
freeing or reusing the context. A callback may reenter the module; the module
must not retain a borrowed pointer across the reentry, must not hold a host
view of Wasm memory across the reentry, and must respect the ownership rules
of every span passed through the callback. A callback that outlives its
registration, or a context freed while a call is in flight, is a contract
violation. The binding records these obligations; the core verifier cannot
prove foreign lifetime behavior.

A `handler` is an aggregate of a function reference and a context, with the
same two-word layout as a callback pair. The function reference uses `cc coda`
or an internal convention; a handler is an internal value and is not an
external type. A handler may capture a one-shot cont<A,B>. The handler
invocation uses the internal convention and the same state-token erasure. A
`cont<A,B>` is an opaque one-shot handle to a suspended computation. It is
passed as one integer lane, must be resumed or dropped exactly once, and is
not an external type. A handler or cont<A,B> that escapes its scope, is
resumed twice, or is dropped while live is rejected by the verifier or traps
with T22. A handler or cont<A,B> that crosses a `nounwind` boundary is
rejected with V729. A handler or cont<A,B> that is live across a GC
safepoint is described by a stack map and is a GC root; its cont<A,B>
buffer is allocated in address space 2 and is not moved by the collector.

## 10. Status, fail, and exception protocols

A fallible external function returns a signed `i32` status. Status zero is
success; any nonzero status is failure. The status is a result, not an output
parameter. If the function has a payload, the payload is written through a
final parameter that is a nonnull, writable, aligned, exclusive output
pointer. On success, the callee initializes the payload and returns zero. On
failure, the callee leaves the payload bytes untouched and returns a nonzero
status. The caller must not read the output slot after a failure. The output
slot alignment is the payload's alignment; the output slot is not aliased by
any input parameter, any other output, or any live reference. The callee must
not trap for a permitted failure; a permitted failure is caught and returned
as status. A trap is terminal and is not a failure status.

The Coda signature of a fallible function with a payload is
`(params..., ptr<0> out) -> (i32)`, or
`(state, params..., ptr<0> out) -> (i32, state)` when the function has state
effects. The physical signature is the same without the state lanes: the
status is returned in the integer result register or Wasm result, and the
output pointer is the final physical parameter. A function with no payload has
no output pointer and returns only the status. A function with multiple
payload values uses a nonempty struct payload or a result buffer; the output
slot points to the complete payload layout. A function with an owned span
payload uses the four owned-span values as the payload; the release function
is part of the payload and is called exactly once after success.

The status protocol is a checked binding contract. The core verifier checks
the physical ABI signature. The binding layer checks that the final parameter
is the output pointer, that the result is `i32`, that the output slot is
exclusive and aligned, and that the failure path leaves it untouched. A
binding that declares a status protocol but whose Coda signature does not
match is rejected with V705. The core does not interpret the numeric value of
a nonzero status; the binding may define specific codes. A binding that
cannot catch a failure in its adapter must reject the export or import with
V705 or V710.

The `fail`/`try`/`with attempt` protocol is a value protocol, not an
unwinding protocol. A `fail` produces a recoverable failure value that is
caught by the matching `try` or `with attempt` handler in the same Coda
function or by a status-returning boundary. A `fail` that is not caught in
the function becomes a status return at a status boundary or a trap at a
non-status boundary. A `fail` does not run stack unwinding cleanup and does
not use the exception tables. The `coda.v1.fail` feature is required. A
`fail` and a `throw` are distinct: `throw` uses the exception/unwinding ABI of
section 13 and runs cleanup; `fail` uses the value protocol of this section.
A function that declares both `fail` and `exceptions` keeps the two protocols
separate in its effect set and its boundary record.

An exception is a recoverable control transfer that unwinds frames and runs
cleanup landing pads. It is not a status and not a trap. A caught exception
returns a value to the handler; an uncaught exception reaches the target's
terminate path or a `nounwind` boundary, which traps with T29 or terminates
the process according to the target's exception model. A trap is terminal and
never runs cleanup. A function that must perform cleanup before a fallible
call performs that cleanup in a landing pad for exceptions, or before the call
for traps; a trap is never a cleanup path.

## 11. Ownership and release

A borrowed boundary value expires at the return edge. A slice, a span, a
borrowed callback, a borrowed context, a borrowed handler, and a borrowed
cont<A,B> are all borrowed values. The callee must not retain them beyond
the call unless a longer loan is explicit in the binding. A longer loan must
be recorded, with its lifetime and its release or revocation operation. An
owned span transfers ownership as defined in section 8.3. A `vec` transfers
ownership of its four words on the successful return edge; the recipient
releases the buffer exactly once through the recorded allocator or release
function. A callback registration is an ownership transfer of the context for
the registered lifetime; the registration must record the revocation operation
and the quiescence rule. A thread<R,T> transfers the join right; a channel<T>
transfers the send/receive ownership rules recorded in the channel<T> type. A
handle is an opaque non-dereferenceable identity outside its owner; the owner
records the successful return edge and retains the allocation origin through
release. A GC reference is not an ownership handle; its lifetime is managed by
the collector and its roots are recorded in the GC metadata.

Ownership is transferred only on success. A function that returns a status and
also transfers ownership must not transfer on a failure path. A function that
returns an owned span returns it only on success. A function that stores a
borrowed value must copy it or convert it to an owned value with an explicit
release function. There is no implicit allocation, no hidden copy, and no
automatic allocator matching. The release function must be provided by the
owner; the callee must not assume that a `free` instruction can release a
foreign allocation. A proof, a dictionary, or pointer metadata is never added
to a signature to carry ownership; ownership is carried by the context and
the release function, and by the binding's lifetime record.

A `tailcall` is not a successful return edge. A pending owned span, `vec`,
handler, cont<A,B>, GC root, or other cleanup makes the terminator ineligible
for tail-call emission (section 4.6). A borrowed slice or span is read-only
unless its binding record marks it writeable; an owned span is writeable and
always has a release function. An exception unwind is not a successful return
edge; a landing pad cleanup releases pending ownership before the exception
leaves the frame.

A C string is not a Coda type. A C string has an explicit encoding, an
accessible length that includes the terminator, and an interior-NUL policy. A
length-bearing UTF-8 span is preferred. A zero-copy conversion requires
compatible validity, lifetime, and aliasing evidence. An invisible allocating
conversion is forbidden. A string that crosses the boundary is validated for
UTF-8 when the binding declares UTF-8; a byte span is not assumed to be UTF-8.

## 12. Freestanding and board boundaries

A freestanding target has no libc, no CRT, no language runtime, no host
operating system service, and no dynamic loader. A freestanding module has no
imports. The external `c` convention is still available for exports to a board
runtime, and the status, callback, slice, span, owned-span, exception, GC, and
debug protocols still apply. The release function of an owned span must be
supplied by the caller or defined in the module; the module must not assume a
host allocator. There is no TLS on the freestanding profiles, no ambient
entropy, no hidden initialization, and no runtime thread service. The module
must not use an ambient stack limit; the board descriptor provides the stack
bounds, and a violation traps with T19.

The freestanding entry symbol is `coda_entry` with the protocol of
[target-descriptor.md](target-descriptor.md) section 9. The board startup
calls it. The board runtime must provide any external function that the module
does not define; the module itself has no imports. A freestanding module may
export callbacks and status-returning functions; a callback's context lifetime
and quiescence are the board runtime's responsibility. The board profile adds
the vector table, startup, interrupt vectors, and board memory map of
[target-descriptor.md](target-descriptor.md) section 8.3. The board
interrupt handler `coda_irq_<n>` uses `cc aapcs32`, signature `() -> ()`, and
effects `{ external, trap }`; the handler must not unwind through the
interrupt boundary and must not suspend or cancel. A board module that
declares an exception uses the board unwind tables; a module that declares GC
uses the manual GC model. A board raw flash image carries the ABI version
record in its flash header.

## 13. Exception and unwinding ABI

`coda.v1.exceptions` makes exception handling and unwinding part of v1. The
unwind model is fixed by the descriptor field `unwind_model`: `itanium` for
ELF64 hosted and Mach-O, `seh` for PE/COFF, `wasm_eh` for Wasm and component,
and `board` for ELF64 freestanding and the board. A module that declares
`coda.v1.exceptions` uses the model of its target. A module that does not
declare the feature has no exception landing pads, no throw, no catch, and no
unwind tables beyond the frame description required by the target; its
functions are `nounwind` by default.

### 13.1 Exception objects, landing pads, and cleanup

An exception object is an allocated object with a Coda exception header and a
payload. The header contains the exception type identity, the runtime type
information pointer, the destructor or cleanup function, and the target's
unwind state. The exception object is allocated in address space 2 or in the
target's exception storage; it is not a GC reference unless the module marks
it as one. A `throw` consumes an exception object and starts unwinding. A
`catch` matches the exception type and transfers control to a landing pad. A
`landingpad` is a block that receives the exception reference and the type
selector; it runs cleanup and either handles the exception, rethrows it, or
continues unwinding. A `cleanup` block runs on every exit from the protected
region, including normal return and exception propagation. A cleanup must not
itself throw without a nested landing pad; a throw from a cleanup that is not
caught terminates the process or traps with T29. A `resume` or rethrow
continues the unwind with the original exception object.

A landing pad that releases an owned span, a `vec`, a callback registration, a
handler, a cont<A,B>, or a GC root must complete that release before it
resumes or returns. The release function must be nonthrowing; a release
function that throws is a contract violation. A landing pad that catches an
exception may return normally; the exception object is destroyed by the catch
or by the runtime according to the type's cleanup. An uncaught exception
reaches the target's terminate path. On hosted targets the terminate path is
the target's standard terminate or abort; on freestanding and board targets it
traps with T29 or enters the board halt sequence. The exact terminate path is
recorded in the binding record and the unwind metadata.

### 13.2 Itanium C++ ABI family

ELF64 hosted and Mach-O use the Itanium C++ ABI family. The backend emits
`.eh_frame` call-frame information and `.gcc_except_table` language-specific
data for every function that has a landing pad, a cleanup, or a catch. The
personality routine follows the Itanium personality signature and is named
`coda_eh_personality` unless the module imports a compatible personality.
The unwinder entry points are the Itanium `_Unwind_RaiseException`,
`_Unwind_Resume`, `_Unwind_DeleteException`, and `_Unwind_GetLanguageSpecificData`
family or the Coda runtime wrappers `coda_eh_raise`, `coda_eh_resume`, and
`coda_eh_delete` that call the Itanium family. A Coda exception object is
compatible with the Itanium exception object layout at the boundary so that a
C++ wrapper can catch a Coda exception only when the binding declares a
compatible type and personality. By default the C boundary is `nounwind`: a
C++ wrapper catches exceptions inside the wrapper and returns a status; a
Rust function must not panic across the boundary; a Zig function translates its
error union to the status protocol. A Coda exception does not unwind through a
foreign frame that does not have a compatible personality. The `.eh_frame`
and `.gcc_except_table` sections are allocatable read-only data and are loaded
for the unwinder; they are not debug sections.

The Itanium model uses the standard register and stack unwind rules of the
target. The backend emits the CFI for the prologue, epilogue, callee-saved
registers, frame pointer, and stack pointer. The LSDA records the landing-pad
labels, the type table, the call-site table, and the cleanup actions. The
personality routine returns `_URC_CONTINUE_UNWIND`, `_URC_INSTALL_CONTEXT`, or
`_URC_HANDLER_FOUND` according to the Itanium contract. A function marked
`nounwind` has no LSDA and its `.eh_frame` entry marks it as non-unwindable; an
exception that reaches it traps with T29.

### 13.3 Windows SEH

PE/COFF uses Windows structured exception handling. Every non-leaf function
has a `.pdata` `RUNTIME_FUNCTION` record and a `.xdata` `UNWIND_INFO` or
Windows ARM64 unwind record. A function with a Coda exception handler has a
scope table and an exception handler in its `.xdata`; the handler uses the
Windows `EXCEPTION_RECORD` and `CONTEXT` structures and returns
`ExceptionContinueExecution` or `ExceptionContinueSearch`. The Coda runtime
uses the Windows `RaiseException`, `RtlUnwindEx`, and `RtlVirtualUnwind`
entry points or the Coda wrappers `coda_seh_raise`, `coda_seh_resume`, and
`coda_seh_unwind`. A Coda exception maps to a Coda exception code and a Coda
exception object; a foreign SEH exception may be caught only when the binding
declares a compatible exception code and handler. A `nounwind` function has no
scope table and no exception handler; an exception that reaches it traps with
T29. The `.pdata` and `.xdata` sections are allocatable read-only data and are
loaded for the Windows loader and unwinder; they are not debug sections.

### 13.4 Wasm exception handling

Wasm and component use the Wasm exception-handling proposal. The module
declares the `exception-handling` target feature and emits a tag section for
the exception types. A `throw` uses the Wasm `throw` instruction with the
matching tag; a landing pad uses `try_table`, `catch`, `catch_ref`, or
`delegate` according to the proposal and the Coda landing-pad structure. The
backend emits a `coda.eh` custom section containing the landing-pad table,
the exception type table, the cleanup actions, and the personality reference.
The `coda.eh` section is metadata for the Wasm host and the Coda runtime; it
does not change the Wasm validation semantics beyond the standard tag and
exception instructions. A `nounwind` function has no landing pad and rejects
propagation with T29. An exception that reaches a Wasm host boundary is
handled by the host according to the component model; a component export uses
the WIT result type for recoverable failures and does not unwind through the
component boundary by default.

### 13.5 Board unwinding

The board profile uses the AAPCS32 unwind tables. The backend emits
`.ARM.exidx` and `.ARM.extab` sections for functions that can unwind and a
personality routine compatible with the AAPCS32 exception handling ABI. The
personality entry points are `__aeabi_unwind_cpp_pr0` and
`__aeabi_unwind_cpp_pr1`, or the Coda wrappers `coda_eh_personality` and
`coda_eh_resume` that call them. The board provides the unwinder and the
exception object allocator, or the module defines them. The `.ARM.exidx` and
`.ARM.extab` sections are read-only data in the image; a raw flash image places
them in the read-only region and records their addresses in the board header.
A `nounwind` function has no unwind table entry beyond its frame description
and rejects propagation with T29. A board interrupt handler is `nounwind`; an
exception that reaches an interrupt boundary traps with T29. The board startup
and vector table of section 12 are not exception landing pads; an exception
that reaches the startup terminate path enters the board halt sequence.

### 13.6 No-unwind boundaries and traps

A function, import, export, callback, or handler may be marked `nounwind`. A
`nounwind` function has no landing pad and no LSDA that catches; an exception
that would propagate through it is not caught and is converted to a trap with
T29 or to the target's terminate path. An external C function is `nounwind` by
default; a binding that wants C++ exception propagation must declare
`unwind_protocol c_abi` and provide a compatible personality and type
information, and the target must support the Itanium or SEH protocol. A Wasm
import is `nounwind` unless the host declares an exception tag and a
compatible handler; a component boundary is `nounwind` by default and uses the
WIT result type for recoverable failures. A board interrupt and a board startup
are `nounwind`. A trap is terminal and never unwinds; no landing pad, cleanup,
destructor, or release function runs on a trap. A `fail` is a value protocol
and does not unwind; a `throw` is an exception and unwinds. A `tailcall` does
not bypass a landing pad or a `nounwind` boundary.

## 14. Garbage collector ABI

`coda.v1.gc` makes garbage-collected references, roots, write barriers,
safepoints, and collection part of v1. The GC model is fixed by the descriptor
field `gc_model`: `manual` for freestanding and board, `tracing` for hosted
ELF64, Mach-O, PE/COFF, Wasm, and component. A module that does not declare
`coda.v1.gc` has no GC references, roots, barriers, or safepoints. A module
that declares the feature uses the target's GC metadata format.

### 14.1 Reference representation

A GC reference is a pointer-sized value in address space 2. The null GC
reference is the all-zero word. A nonnull GC reference points to the first
byte of a GC object, which is aligned to at least the target pointer alignment
and to the object's declared alignment. The object header contains the class
identity, the object size, a mark or forwarding word, and the target's GC
metadata; the exact header layout is fixed by the target GC runtime and is
recorded in the GC metadata. A GC reference is opaque: it does not support
pointer arithmetic, `ptrtoint`, `inttoptr`, `load`, or `store` as an ordinary
pointer. A GC reference may be compared for null and equality, moved, stored
to a root or a heap field, and passed to a GC operation. A GC reference is not
interchangeable with `ptr<0>` or `ptr<2>`; a cast between them is rejected
with V728. A GC reference is one integer lane in the internal convention and
is not an external type.

A GC object may contain GC references, scalars, and vectors. A store of a GC
reference into a heap object, a global, a thread-local root, or a stack root
uses the target's write barrier. A store of a scalar or a non-GC value does
not use a barrier. A GC reference that is live across a call, an allocation, a
safepoint, a suspension, a channel<T> operation, a thread join, an exception
throw or catch, or a loop backedge is recorded in a stack map. A GC reference
in a callee-saved register or a spill slot is recorded in the stack map at the
corresponding boundary. A GC reference in a hidden result buffer is a root
until the result is moved.

### 14.2 Roots, stack maps, and safepoints

The GC root set consists of the module global roots, the thread-local roots,
the handle table roots, the pinned roots, and the stack maps of every active
Coda frame. A global root is a global in address space 3 whose type contains a
GC reference or is a GC reference; it is recorded in the module root table. A
thread-local root is a root in address space 6; it is recorded per thread. A
handle table root is an entry in the module or runtime handle table; the
handle table records the object, the kind (`root`, `weak`, `pinned`), and the
owner. A pinned root is a GC reference that the collector must not move until
the pin is released; a pin is released exactly once.

A safepoint is a point at which the collector may run. The implicit safepoints
are allocation, a call to a function that can collect, a loop backedge in a
function with a GC reference live across it, a suspension or resumption, a
channel<T> send or receive, a thread join, a throw or catch, and an explicit
`safepoint` operation. At every safepoint the stack map lists every live GC
reference with its location (register, stack slot, spill slot, or hidden
result buffer), its kind (`strong`, `weak`, `pinned`), and its frame. The stack
map is precise: the collector does not scan scalar slots as GC references. A
stack map for a call site also records the callee's root map and the call's
GC effect. A function that has no live GC reference at a safepoint emits an
empty stack map.

The GC metadata is emitted in the target's GC section: `.coda.gc` for ELF64
and ELF32, `__DATA,__coda_gc` for Mach-O, `.coda_gc` for PE/COFF, a `coda.gc`
custom section for Wasm and component, and the board read-only region or flash
header for the board. The metadata contains the module root table, the
per-function stack maps, the safepoint table, the handle-table layout, the
barrier kind, and the collector entry points. The GC metadata is part of the
ABI extension record of section 2.2 and is covered by its digest. A consumer
that sees a GC extension flag without the record, or a record whose digest
differs, rejects with V735.

### 14.3 Write barriers and collection

The write barrier kind is selected by the GC model and the runtime. The
supported barrier kinds are `none` for `manual` modules that do not use a
collector, `dijkstra` for a tracing collector with an insertion barrier,
`yuasa` for a tracing collector with a deletion barrier, `card` for a
card-marking generational collector, and `generational` for a generational
collector with remembered sets. The barrier kind is recorded in the GC
metadata and the binding record. A store of a GC reference into a heap object
or a global executes the barrier before the store completes; the barrier must
not collect before the store is visible to the collector, and it must not be
elided when the store is live. The backend emits the barrier inline or calls
the target's `coda_gc_barrier` helper. A barrier call is a safepoint only when
the GC metadata marks it as one; the barrier must be reentrant-safe.

The collector entry points are `coda_gc_alloc(size, align, class) -> gc<AS>`,
`coda_gc_barrier(owner, slot, value)`, `coda_gc_safepoint()`,
`coda_gc_collect()`, `coda_gc_pin(ref) -> handle`, `coda_gc_unpin(handle)`, and
`coda_gc_handle(ref) -> handle`. The module imports these functions with an
external convention and the `gc` effect, or defines them in the module. The
`manual` GC model requires the module to define or import the collector
functions; the `tracing` model may use the target runtime's collector. A
collection may run only at a safepoint. A collection preserves every strong
root and every pinned root, clears unreachable objects, and updates every
moved reference in the roots and in the heap. A weak root whose referent is
not otherwise reachable is cleared. A finalizer, if the target supports one,
runs after the object is determined unreachable and before its storage is
reused; a finalizer must not resurrect the object unless the target's GC
model permits it. The `coda.v1.gc` effect set includes the collector effect
and the read/write effects of the metadata.

### 14.4 GC and foreign boundaries

A GC reference is not an external type. A binding that passes a GC reference
to C, a host, or a component uses one of the following protocols, recorded in
the binding record field `gc_protocol`:

- `rooted`: the foreign side receives an opaque handle whose referent is a
  strong root for the call; the handle is released at the return edge.
- `pinned`: the foreign side receives a pointer to the object and the object
  is pinned for the call; the pin is released at the return edge.
- `weak`: the foreign side receives a weak handle; the referent may be
  cleared by a collection.
- `handle`: the foreign side receives a handle-table index; the handle is
  released explicitly by the foreign side.
- `none`: no GC reference crosses the boundary.

The binding must record the protocol, the lifetime, and the release operation.
A foreign function must not retain a raw GC pointer across a collection or a
safepoint. A foreign callback that reenters Coda must root or pin every GC
reference it retains; a callback that can trigger a collection must declare
the `gc` effect. A Wasm component maps a GC reference to a resource handle or
rejects it with V705 or V730; a GC reference does not cross the component
boundary as a raw pointer. A C++ wrapper must convert a GC handle to a rooted
or pinned reference and release it before returning. A trap during a foreign
call does not run GC cleanup; the collector state is target state.

## 15. Dynamic linking ABI

`coda.v1.dynamic` makes dynamic linking part of v1. The descriptor fields
`reloc_model`, `dynamic_linking`, `dynamic_loader`, and `symbol_versioning`
fix the target's dynamic behavior. A module with `dynamic_linking none` has no
dynamic imports, dynamic exports, dynamic relocations, or loader. A module
with `dynamic_linking imports`, `exports`, or `both` may declare dynamic
imports, dynamic exports, or both, according to the feature set and the target.

A dynamic import is an external import with a dynamic symbol and a version.
Its physical signature follows the external convention of section 5. Its
symbol is resolved at load time by the loader or the host; an unresolved
dynamic import is a load-time error, and a call to an unresolved symbol traps
with T32. A dynamic export is an external export with a dynamic symbol and a
version. Its visibility and interposition follow section 5.7. A dynamic symbol
may be `default`, `hidden`, or `protected`; a `hidden` or `internal` symbol is
not exported dynamically; a `protected` symbol is exported but not
interposable within the defining object. A weak or linkonce dynamic symbol
participates in interposition. A dynamic symbol version is recorded in the
target's versioning model and in the dynamic ABI extension record.

The dynamic call sequence is fixed by the target:

- ELF64 and ELF32: a dynamic call uses a PLT entry and a GOT entry for an
  interposable symbol; a direct call to a local or hidden symbol may use a
  direct relocation. The ELF64 dynamic sections are `.dynsym`, `.dynstr`,
  `.hash` or `.gnu.hash`, `.dynamic`, `.rela.dyn`, `.rela.plt`, `.plt`, and
  `.got`/`.got.plt` as required. The loader is named by `PT_INTERP`; the
  dynamic image has `PT_DYNAMIC`, `DT_NEEDED`, `DT_STRTAB`, `DT_SYMTAB`,
  `DT_RELA`, `DT_JMPREL`, and the relocation tags required by the selected
  model. A static or PIE image may use a direct call to a local symbol when
  the symbol is not interposable.
- Mach-O: a dynamic call uses `__TEXT,__stubs` and `__DATA,__la_symbol_ptr` or
  `__DATA,__got`; the dynamic image has `LC_DYLD_INFO_ONLY`, `LC_LOAD_DYLINKER`,
  and `LC_LOAD_DYLIB` for libSystem and the declared dynamic libraries. The
  two-level namespace records the library ordinal and the symbol name. The
  loader is `/usr/lib/dyld`.
- PE/COFF: a dynamic call uses the import directory and the IAT; the image
  has an import descriptor per DLL, a hint/name table, and an export directory
  for dynamic exports. The loader is the Windows loader. A DLL uses the
  `IMAGE_FILE_DLL` characteristic and an export directory; a base relocation
  table is emitted only when the relocation model is `dynamic` and the image
  can be relocated.
- Wasm and component: a dynamic import is a Wasm function, global, memory, or
  table import with a module and field name; a dynamic export is an export.
  The `coda.dynamic` custom section records the symbol table, symbol kinds,
  signatures, versions, and required target features when `coda.v1.dynamic`
  is declared. The host or component linker resolves the imports and
  instantiates the module. A component import is a WIT import with the world
  and Canonical ABI identity; a component export is a WIT export. There is no
  in-module dynamic loader in Wasm; the host or component linker is the
  loader. A missing or mismatched import is a link-time error or a trap with
  T32.

A dynamic executable records its dynamic ABI extension record and the ABI
version record. The loader checks the internal ABI version and target digest
before resolving symbols. A dynamic symbol whose signature, version, or
feature set disagrees with the consumer is rejected with V733. A dynamic
module with `feature_dispatch` variants records each variant's feature set in
the dynamic ABI extension record; the loader must not bind a variant whose
features are unavailable. A dynamic call that can throw uses the exception ABI
of section 13; a dynamic call that can collect uses the GC safepoint metadata
of section 14.

## 16. Runtime target feature dispatch ABI

`coda.v1.feature_dispatch` makes per-function feature variants and runtime
dispatch part of v1. The descriptor field `feature_dispatch` is `none`,
`module`, or `function`. A function variant has a feature set that is a subset
of the descriptor feature set, a body, and a dispatch priority. The variant's
Coda signature, convention, result list, effect set, and exception/GC
behavior are identical to the function's; only the target feature set and the
body differ. The variant body may use instructions that require its feature
set and may not use an instruction that requires a feature outside it.

A dispatch table is read-only data. Each entry contains the variant's feature
predicate, the variant symbol, and the priority. The runtime feature mask is a
bit vector over the recognized target feature set, supplied by the target
runtime block or an imported immutable global. A feature check is an explicit
operation that tests the mask; a check may guard only a call to a variant whose
feature set is a subset of the checked features. The dispatch function
selects the first matching entry and calls or tail-calls the variant. The
dispatch table and feature checks are part of the function identity and the
cache key. A dispatch table with no matching entry traps with T33. A feature
check that tests an undeclared feature is rejected with V711 or V725.

The linker may mix modules with different feature sets only when every
cross-module call to a function whose feature set is not a subset of the
caller's feature set is guarded by a feature check or dispatched through a
dispatch table, and the linker records the feature union and every dispatch
edge. An unguarded cross-feature call is rejected with V732. The linker must
not merge two function bodies with different feature sets. A module with
`feature_dispatch none` may not be merged with a module whose feature set
differs. The target descriptor, feature variants, dispatch tables, feature
mask ABI, and feature checks are part of the module identity and every cache
key. The feature mask ABI is part of the target runtime block and is recorded
in the ABI extension record of type `feature_dispatch`.

## 17. Debug and source-map ABI

`coda.v1.debug` makes core debug information part of v1. The descriptor field
`debug_model` is `dwarf` for ELF64, ELF32, Mach-O, and board, `codeview` for
PE/COFF, and `wasm_name` for Wasm and component. Debug information is emitted
only when the debug option is enabled; a module without the option emits no
debug section. Debug sections are non-allocatable and are never loaded by the
target loader. Adding, removing, or changing debug sections does not change
the loadable image, the observable values, the traps, the effects, the
exception behavior, the GC behavior, or the execution order. A debug section
that changes the loadable image is rejected with V731.

The debug formats are:

- ELF64 and ELF32: DWARF version 5 `.debug_info`, `.debug_abbrev`, `.debug_line`,
  `.debug_str`, `.debug_ranges` or `.debug_rnglists`, `.debug_frame` or
  `.eh_frame` (the unwind frame is not a debug section), and the Coda
  `.coda.debug` section for the wire-to-code correspondence. The debug sections
  are non-alloc and are placed after the loadable sections.
- Mach-O: DWARF in a `__DWARF` segment with `__debug_info`, `__debug_line`,
  `__debug_abbrev`, `__debug_str`, and the Coda `__coda_debug` section. The
  `__DWARF` segment is non-loaded.
- PE/COFF: CodeView in `.debug$S` and `.debug$T` sections and an
  `IMAGE_DEBUG_DIRECTORY` entry of type `IMAGE_DEBUG_TYPE_CODEVIEW`. The debug
  directory points to the embedded CodeView data or to the PDB path recorded
  in the binding. The PDB path is canonical and does not contain a host build
  path.
- Wasm and component: the `name` custom section for function and local names
  and the `coda.debug` custom section for the wire-to-code correspondence. The
  `name` section is optional and has no execution semantics.
- Board raw flash: the debug information is carried in a separate LYRA
  artifact or in the non-loaded `.debug_*` sections of the ELF32 output. A raw
  flash image does not carry debug sections in the flash; the debug artifact is
  separate.

The Coda source map codec 1 (`CSM1`) is artifact kind 6 and maps Wire v1 byte
ranges to source file ranges. The source map is produced from the front end and
the binding; the lowering pipeline consumes it and preserves it unchanged
because the Wire v1 module is immutable. The source map is optional, untrusted,
and has no effect on verification, optimization, or execution. It binds the
target descriptor digest and the Wire v1 binary module digest. A map for
another target or another module is rejected. The map's records are ordered by
function, block, instruction, wire offset, and source offset; a duplicate
record is rejected; every wire range lies inside the module; every file id
exists; every source range lies inside the source file when the file bytes are
available.

The debug sections map machine code to Wire offsets and source positions using
the wire-to-code correspondence of the translation-validation proof record. The
wire-to-code record gives, for each function, block, instruction, call site,
and trap site, the code section, offset, length, and the corresponding Wire
offset and length. The debug sections may reference this record; they must not
contradict it. A debugger that needs source positions composes the kind 3
wire-to-code record with the kind 6 `CSM1` source map. A consumer that needs a
standard machine-code debug format uses the target's `debug_model` section; it
must not embed that format in an executable under the v1 contract unless the
debug option requests it. Debug sections are part of the artifact identity and
the cache key; their digests are recorded in the ABI extension record of type
`debug`.

## 18. ABI mismatch and diagnostics

The core verifier and the binding layer report the following conditions:

| Condition | Code |
| --- | --- |
| The calling convention is not in the closed set. | V315 |
| The calling convention is not supported by the target. | V704 |
| A function, import, export, or entry signature is not representable in its convention. | V705 |
| An import or export uses `coda`. | V705 |
| A callback or function reference uses `coda` in an external signature. | V705 |
| An external signature uses `i128`, `f16`, `f128`, `enum`, `array`, `vec`, `unit`, `never`, a zero-field struct, a raw `gc<AS>`, `exception`, `handler`, `cont<A,B>`, `thread<R,T>`, `channel<T>`, or a non-generic pointer address space. | V705 |
| A `wasm` function with more than one scalar result lacks `multi-value`. | V705 |
| The entry symbol has the wrong signature or convention. | V705 |
| A call's argument or result types differ from the callee's signature. | V512 or V513 |
| A tail call does not match the caller signature. | V514 |
| An indirect call's function-reference type does not match. | V515 |
| A symbol decoration collides or violates the target ABI. | V717 |
| The target ABI profile is inconsistent with the target. | V718 |
| An object, module, or binding has an internal ABI version, wire version, or target descriptor digest different from the consumer. | V718 |
| An ABI extension record is missing, malformed, or differs from the consumer. | V735 |
| A binding record omits a required field, marks an owned span read-only, or its generated header differs in writeability, GC protocol, or unwind protocol. | V705 |
| A binding's status, ownership, callback, span, GC, or unwind contract does not match the signature. | V705 |
| A freestanding boundary uses an import or an ambient service. | V710 |
| A target operation needed by the boundary is not supported. | V706 |
| A dynamic import, export, loader, or relocation is not supported by the target or feature set. | V722 |
| The unwinding model is not the profile value or an unwind operation is inconsistent with it. | V726 |
| The GC model is not the profile value or a GC operation is inconsistent with it. | V723 |
| The debug model is not the profile value or a debug section is inconsistent with it. | V736 |
| A feature variant, dispatch table, or feature check is invalid. | V725 |
| A GC reference, root, barrier, stack map, or safepoint crosses a boundary illegally. | V728 |
| An exception crosses a `nounwind` boundary or an unwind table or landing pad is invalid. | V729 |
| A WIT world, Canonical ABI operation, borrow scope, handle, or component export is invalid. | V730 |
| A debug section changes the loadable image or is inconsistent with the debug model. | V731 |
| A link mixes feature variants without a guard or dispatch edge. | V732 |
| A dynamic symbol, import, export, interposition, or version is invalid. | V733 |

A call to a function with a state effect consumes and produces the state token
in the Coda signature; the state lanes are not part of the physical ABI. A
mismatch in the state lane positions is rejected with V600 through V605 before
ABI lowering. A `state` or `cert` in an external signature is not itself an
ABI error; it is erased. A `state` or `cert` in an aggregate, a global, or a
memory value is rejected with V310 or V629.

## 19. Examples

### 19.1 Valid `sysv64` scalar function

```text
fn @add(%a: i32, %b: i32) -> (i32) cc c effects { } inline normal {
  ^entry(%a: i32, %b: i32):
    %r = add i32 %a, %b
    return %r
}
```

The physical signature is `(i32, i32) -> i32`. The arguments are passed in
`EDI` and `ESI`; the result is returned in `EAX`. The function is exported
under its C symbol, which ELF64 leaves unchanged. The function has no state
token and no trap.

### 19.2 Valid stateful exported function

```text
fn @load_i32(%s: state, %p: ptr<0>) -> (i32, state)
  cc c effects { read, trap } inline normal {
  ^entry(%s: state, %p: ptr<0>):
    %v, %s1 = load i32, %p, align 4, %s
    return %v, %s1
}
```

The Coda signature has the state parameter first and the state result last.
The physical signature is `(ptr<0>) -> i32`. The state token is erased. The
function declares `read` and `trap`; the `load` instruction has a non-empty
Traps column, so the function's effect set contains `trap` in addition to its
state effect. The `load` checks null, liveness, bounds, alignment, permission,
initialization, and decoding before yielding a value; a failed check traps
with the corresponding code. The export's binding records that the function
reads memory and can trap.

### 19.3 Valid status function with an output slot

```text
fn @read_u32(%s: state, %p: ptr<0>, %out: ptr<0>) -> (i32, state)
  cc c effects { read, write, trap } inline normal {
  ^entry(%s: state, %p: ptr<0>, %out: ptr<0>):
    %v, %s1 = load i32, %p, align 4, %s
    %s2 = store i32, %v, %out, align 4, %s1
    %z = const i32 0
    return %z, %s2
}
```

The final parameter is the output slot. The function returns status zero on
success and initializes the slot. A failure path would return a nonzero status
and leave the slot untouched. The binding checks that the output pointer is
nonnull, writable, aligned, and exclusive. The function declares `read`,
`write`, and `trap`; the `store` instruction has a non-empty Traps column and
a write effect. The physical signature is `(ptr<0>, ptr<0>) -> i32`.

### 19.4 Valid vector function

```text
fn @add4(%a: vector<i32, 4>, %b: vector<i32, 4>) -> (vector<i32, 4>)
  cc coda effects { } inline normal {
  ^entry(%a: vector<i32, 4>, %b: vector<i32, 4>):
    %r = vadd i32 %a, %b
    return %r
}
```

The internal convention passes the two 128-bit vectors in the first two
vector argument lanes and returns the result in the first vector result lane.
The function requires `sse2` on x86-64, `neon` on AArch64, or `simd128` on
Wasm; the target descriptor feature set must declare the feature. An external
`cc c` signature with the same vectors is accepted only when the binding
declares `simd` and the platform ABI supports the vector classification.

### 19.5 Valid exception landing pad

```text
fn @guarded(%s: state) -> (i32, state)
  cc coda effects { exceptions, trap } inline normal {
  ^entry(%s: state):
    %r = try_call @work(%s)
    return %r
  ^landing(%e: exception, %sel: i32):
    %z = const i32 1
    return %z
}
```

The `try_call` region has a landing pad. The exception object is an opaque
`exception`; the selector identifies the catch type. The landing pad runs
cleanup and returns a status. The target's unwind model is `itanium` on ELF64
hosted and Mach-O, `seh` on PE/COFF, `wasm_eh` on Wasm, and `board` on
freestanding and board. A `nounwind` function on the call path would trap with
T29.

### 19.6 Valid GC root and safepoint

```text
fn @retain(%s: state, %g: gc<AS>) -> (gc<AS>, state)
  cc coda effects { gc, read, write, trap } inline normal {
  ^entry(%s: state, %g: gc<AS>):
    %slot, %s1 = alloc ptr<2>, i64 8, align 8, heap, %s
    %s2 = gc_store %slot, %g, %s1
    %s3 = safepoint %s2
    %v, %s4 = gc_load %slot, %s3
    return %v, %s4
}
```

The `gc<AS>` is one integer lane. The store uses the write barrier of the GC
model. The `safepoint` is a safepoint; the stack map records `%slot` and `%v`
as strong roots. The module declares `coda.v1.gc` and uses the `tracing` GC
model on a hosted target or the `manual` model on a freestanding or board
target.

### 19.7 Valid dynamic import

```text
import @host_read : fn<cc c, effects { external, read, trap }, (ptr<0>, i64) -> (i64)>
  dynamic import version "1.0"
```

The import has a dynamic symbol `host_read` with version `1.0`. The loader
resolves it before `coda_entry` runs. A call uses the PLT/GOT on ELF64, the
stub/lazy pointer on Mach-O, the IAT on PE/COFF, or the module import on Wasm.
An unresolved symbol is a load-time error or traps with T32.

### 19.8 Valid board function

```text
fn @irq_0() -> () cc aapcs32 effects { external, trap } inline normal {
  ^entry():
    return
}
```

The board vector table entry 16 points to `coda_irq_0`. The function uses
`R0` through `R3` for arguments (none), returns nothing, preserves `R4` through
`R11`, and keeps `SP` 8-byte aligned. The board block names the startup symbol
and the vector table address.

### 19.9 Invalid signatures

- A `fn` with `cc c` that has an `i128` parameter: V705.
- A `fn` with `cc c` that has an `f16` parameter: V705.
- A `fn` with `cc c` that has an `f128` parameter: V705.
- A `fn` with `cc c` that has an `enum` parameter: V705.
- A `fn` with `cc c` that has an `array` parameter: V705.
- A `fn` with `cc c` that has a `vec` parameter: V705.
- A `fn` with `cc c` that has a zero-field struct parameter: V705.
- A `fn` with `cc c` that returns `unit`: V705.
- A `fn` with `cc c` that has a `ptr<7>` parameter: V705 or V707.
- A `fn` with `cc c` that has a `ptr<4>` parameter used as a data pointer:
  V705.
- A `fn` with `cc c` that takes an `fn<cc coda>` callback: V705.
- A `fn` with `cc c` that takes a raw `gc<AS>`: V705.
- A `fn` with `cc c` that takes an `exception`: V705.
- A `fn` with `cc c` that takes a `handler` or `cont<A,B>`: V705.
- An `import` declared with `cc coda`: V705.
- An `export` declared with `cc coda`: V705.
- An `export @coda_entry` whose physical signature is `(i64) -> i32`: V705.
- A `wasm` function with two `i32` results and no `multi-value` feature:
  V705.
- A `win64` convention on `x86_64-unknown-linux-gnu`: V704.
- A `sysv64` convention on `aarch64-unknown-linux-gnu`: V704.
- An `aapcs32` convention on `x86_64-unknown-linux-gnu`: V704.
- A call whose argument type is `i32` but whose callee parameter is `i64`:
  V513.
- An indirect call through `fn<cc c, (i32) -> (i32)>` with a signature
  `(i64) -> (i64)`: V515.
- A status binding whose output pointer is not the final parameter: V705.
- A status binding whose result is not `i32`: V705.
- A callback binding whose context is not the first physical parameter: V705.
- A freestanding export whose binding requires an import: V710.
- A symbol decoration that produces two identical object symbols: V717.
- A target ABI profile that mixes `win64` with a Linux target: V718.
- An exception that crosses a `nounwind` function: V729.
- A GC reference passed as a raw C pointer: V705 or V728.
- A dynamic symbol with an unsupported version: V733.
- A feature variant that requires an undeclared target feature: V711 or V725.

## 20. Invariants

The following invariants hold for every accepted module and every emitted
artifact:

1. Every function, import, and export has one convention, and the convention
   is supported by the target. Every import and export uses an external
   convention. The entry uses the entry protocol.
2. Every physical signature is the Coda signature with `state` and `cert`
   lanes removed. No state or certificate value occupies a register, a stack
   slot, or a buffer.
3. Every scalar value is passed in its class's lane or stack slot. Every
   aggregate is passed by pointer in the internal convention and by the
   platform classification in an external convention. Every vector, view,
   wide value, and handler follows section 4. The hidden result pointer is in
   the position fixed by the convention.
4. Every external type is in the allowed set. Every unsupported type is
   rejected with V705. No implicit allocation, closure, metadata, proof, GC
   reference, exception object, or dictionary is added to a signature.
5. Every slice, span, owned span, mutable view, and vec obeys its length,
   alignment, null, ownership, writeability, and release rules. A borrowed
   view is read-only unless its binding record marks it writeable or its type
   is mutable. Every owned span is writeable, transfers ownership only on the
   successful return edge, and is released exactly once by a nonthrowing
   release function. A binding record that omits a required field or disagrees
   with its generated header is rejected.
6. Every callback has an external convention, a context as its first physical
   parameter, and a lifetime and quiescence rule. No callback outlives its
   registration. Every handler and cont<A,B> is an internal value and is
   consumed exactly once.
7. Every fallible function returns a signed `i32` status and uses the final
   output pointer for its payload. A failure leaves the output bytes
   untouched. A permitted failure is returned as status, not as a trap. A
   `fail` uses the value protocol; a `throw` uses the exception protocol.
8. Exceptions unwind only through the target's exception ABI. A `nounwind`
   boundary rejects propagation with T29. A trap is terminal and never runs
   cleanup. A fail is not an unwind.
9. Every freestanding module obeys the freestanding contract and has no
   imports. Every Wasm module obeys its profile and does not infer host
   services. Every board module obeys its board block and emits the vector
   table, startup, and interrupt vectors.
10. Every symbol decoration obeys the target object format and is collision
    free. Every ABI mismatch is rejected before emission. Dynamic symbols obey
    the target's interposition, visibility, and versioning rules.
11. Every ET_REL object, ET_EXEC image, ET_DYN image, ELF32 object, raw flash
    image, Wasm module, component, Mach-O object or executable, and PE/COFF
    object or executable records internal ABI version 1, the target descriptor
    digest, and the ABI extension flags in the 42-byte ABI version record. A
    consumer rejects a mismatch with V718. An ABI extension record mismatch is
    rejected with V735.
12. Every GC reference is rooted at every safepoint, every write barrier is
    executed, and every stack map is precise. A GC reference does not cross a
    foreign boundary except through a recorded handle or pin protocol.
13. Every feature variant is valid for the descriptor feature set, every
    dispatch table has a matching entry or traps with T33, and every
    cross-feature link is guarded or rejected with V732.
14. Debug sections are non-allocatable, do not change the loadable image, and
    are not required for execution. The source map is a separate artifact and
    binds the target and module digests.
15. A `tailcall` with aggregate temporaries, a hidden result buffer in the
    caller's frame, a vector temporary, a view temporary, an owned span, a
    `vec`, a pending cleanup, an exception landing pad, or a GC root that
    cannot be transferred is lowered to a normal call, not emitted as a tail
    call.
