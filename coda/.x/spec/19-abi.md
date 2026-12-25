# ABI and calling conventions

[← 18-targets-03](18-targets-03.md) · [Contents](README.md) · [19-abi-02 →](19-abi-02.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 1 of 4

This chapter continues in the following files.

- [19 · 5. External conventions](19-abi-02.md)
- [19 · 9. Callbacks, handlers, and continuations](19-abi-03.md)
- [19 · 18. ABI mismatch and diagnostics](19-abi-04.md)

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
symbol is defined in [`18-targets.md`](18-targets.md) section 9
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
in the layout defined by `03-types.md`. The temporary is aligned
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

A tail call between two functions of the `coda` convention always reuses the
frame (ADR-072). The convention keeps arguments beyond the registers in storage
that belongs to no frame, and the callee owns aggregate temporaries and result
buffers. At a foreign convention the transfer has to be safe after the caller's
frame is torn down. The following rule it out there, and a pending duty rules it
out everywhere:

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

A backend rejects such a `tailcall` with V706. It never emits an ordinary call in
its place, since a program would then need stack for a cycle that has none. A
producer that can afford the frame writes a `call` and a `return`. A target that
has no tail-call instruction at all rejects every `tailcall` with V706. A callee
signature that cannot be represented in the caller's convention is rejected with
V514 or V706. A tail-call chain that crosses a `nounwind` boundary preserves the
no-unwind rule; a tail call does not bypass an exception landing pad.

A function with feature variants has one dispatch entry per variant. The
dispatch entry uses the same Coda signature and convention as the function;
the dispatch table selects the variant and then performs an ordinary call or
tail call. The dispatch table is read-only data; the feature check reads the
runtime feature mask. A dispatch entry whose feature set is not a subset of
the descriptor feature set is rejected with V725 or V711.
