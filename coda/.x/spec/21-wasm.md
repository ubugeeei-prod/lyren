# Wasm backend: Core32, WASI Preview 1, and Component

[← 20-lowering-04](20-lowering-04.md) · [Contents](README.md) · [21-wasm-02 →](21-wasm-02.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 1 of 3

This chapter continues in the following files.

- [21 · 6. Function and call lowering](21-wasm-02.md)
- [21 · 12. Relation to the v0 Wasm v1 emitter](21-wasm-03.md)

Status: normative for Wire v1.0. This file defines the Wasm Core32, WASI
Preview 1, and Component backends. It refines
[`18-targets.md`](18-targets.md),
[`19-abi.md`](19-abi.md), and
[`09-memory.md`](09-memory.md). It does not
change Wire v0 or the frozen v0 Wasm v1 emitter.

## 1. Profiles and status

The backend has three profiles.

1. **Core32** on `wasm32-unknown-unknown` with `wasm_profile core32`. It
   uses memory 0, 32-bit memory offsets, `i32`, `i64`, `f32`, and `f64`,
   and function references through tables. It has no WASI imports. Every
   import is a host function declared by the module with `cc wasm` and an
   explicit effect set. The module exports `coda_entry` with the physical
   signature `() -> i32`.
2. **WASI Preview 1** on `wasm32-wasi` with `wasm_profile wasi_preview1`.
   It uses explicit `wasi_snapshot_preview1` imports and no component
   types. The module's import symbol is the Preview 1 function name; the
   backend writes the import under `wasi_snapshot_preview1.<name>`. The
   backend emits a generated `_start` wrapper that calls `coda_entry` and
   exports `memory`. `_start` is not a Coda symbol.
3. **Component** on `wasm32-component` with `wasm_profile component`. The
   profile uses a pinned WIT world, Wasm32, UTF-8, and the Canonical ABI.
   The world and the ABI revision are descriptor fields in the component
   block of [`18-targets.md`](18-targets.md) section 2.2. The
   component target identity is the tuple of the target descriptor digest,
   the WIT world content digest, the world version, and the Canonical ABI
   revision. The tuple is recorded in the descriptor, checked interface
   kind 1, artifact kind 5, and every cache key for the component target.
   The module's exported functions map to WIT functions by name. A component
   module does not use the raw `coda_entry` protocol. The component backend
   is part of v1 emission; the v1 backend emits component modules. There is
   no fallback to `wasi_preview1`.

The v1 target features are the closed set of
[`18-targets.md`](18-targets.md) section 6. The baseline is
empty. `multi-value` is required when a `wasm`-convention function has more
than one scalar physical result. `mutable-globals` is required when a
mutable Wasm global is imported or exported. `threads` is required for
every atomic instruction and for shared linear memory. `bulk-memory`
permits `memory.copy` and `memory.fill`; loops are emitted when it is
absent. `sign-ext` permits sign-extension operators; shifts are emitted
when it is absent. `simd128` is required for vector and mask operations.
`reference-types` permits funcref table operations beyond the baseline.
`tail-call` enables `return_call` and `return_call_indirect` for eligible tail
calls. `exception-handling` is required for exception tags, throws, catches,
and landing pads. `memory64` and the Wasm GC proposal are not recognized v1
target features; a descriptor that lists one is rejected with V703. The
component model is selected by `wasm_profile component` and the component
block, not by a core target feature.

In v1 the target feature set may be fixed for the whole module or dispatched
per function. A module with `feature_dispatch none` has one feature set. A
module with `feature_dispatch module` has one variant. A module with
`feature_dispatch function` groups functions into one or more core modules
with different feature sets and emits a dispatcher core module that reads the
runtime feature mask and calls or tail-calls the matching variant. A Wasm
module with a different feature set is not merged with another module; a
cross-feature call is guarded by a feature check or dispatched through the
dispatch table, and an unguarded link is rejected with V732.

The backend never adds an allocator, trace sink, host import, or runtime
call. A module that uses `alloc` with kind `heap` or `arena` must declare a
conforming allocator import with the `alloc` effect. A module that uses
`trace` must declare a conforming trace import with the `trace` effect. A
WASI Preview 1 module cannot use a heap or arena allocation because the
accepted Preview 1 import set contains no allocator; it uses `alloc` with
kind `stack`. A module that uses a missing import is rejected with V706.

## 2. Binary module structure

Every Wasm module starts with the eight-byte header `00 61 73 6d 01 00 00
00`. The binary version is 1. The backend emits sections in the following
fixed order. A section that is not needed is absent, except where this
file states that it is always present.

| Section | ID | Presence |
| --- | ---: | --- |
| type | 1 | always |
| import | 2 | when the module has imports |
| function | 3 | when the module has defined functions |
| table | 4 | when the module has a table |
| memory | 5 | when the module uses memory, stack allocation, a global, a checked-memory state, or a trap record in memory |
| tag | 13 | when the module declares exception tags and the `exception-handling` feature |
| global | 6 | when the module has runtime or exported address globals |
| export | 7 | always; exports `coda_entry` or `_start`, and the module's Coda exports |
| start | 8 | never; a start function is not used |
| element | 9 | when table 0 has entries |
| data count | 12 | when the module uses a bulk-memory data instruction; placed before code |
| code | 10 | when the module has defined functions |
| data | 11 | when the module has initialized static data |
| custom | 0 | the `coda.abi` ABI version record, and the feature-dependent `coda.abi.ext`, `coda.dynamic`, `coda.eh`, `coda.gc`, `coda.debug`, and `name` custom sections after the last core section; source maps travel in LYRA artifact kind 6 |

The backend emits the tag section when `exception-handling` is declared and
the module declares exception tags. It does not emit memory64 limits, the
shared-memory flag without `threads`, the `start` section, or a custom section
outside the list above. A module that uses a section or proposal outside this
list is rejected with V706. A Wasm module has no relocations; every function
index, table index, global index, type index, memory index, and data-segment
offset is resolved before emission.

All unsigned integers use the minimal unsigned LEB128 encoding. All signed
integers use the minimal signed LEB128 encoding. A section length is the
unsigned LEB128 length of the section payload, not including the section
ID or the length field. A vector length is the unsigned LEB128 element
count. The backend rejects a module whose encoded length would need more
than the target's limit or would overflow the 32-bit length field.

The canonical section contents are ordered as follows:

1. The type section lists each distinct function type once, sorted by
   ascending parameter count, then ascending parameter value types, then
   ascending result count, then ascending result value types. This
   generalizes the v0 rule that sorts types by arity.
2. The import section lists imports sorted by ascending module string,
   then ascending field name. The imports of a WASI module all use the
   module string `wasi_snapshot_preview1`; the imports of a Core32 module
   use the module string `env`.
3. The function section lists defined functions sorted by ascending Coda
   symbol name. The function index of a defined function is the number of
   imports plus its position in this sorted order.
4. The table section contains table 0, which has element type `funcref`,
   limits equal to the table size, and no maximum when the table size is
   below the target limit. Table index 0 is reserved for the null function
   reference. The table size is one plus the number of address-taken or
   indirectly called functions.
5. The memory section contains memory 0 with the initial and maximum page
   limits fixed by section 4.
6. The global section lists runtime globals first in the fixed order
   `coda_stack_pointer`, `__coda_trap_code`, and then any exported Coda
   global address globals sorted by Coda symbol name. A Coda module global
   is a memory object; its exported address global is immutable and carries
   the object's offset. The only mutable Wasm globals are the stack pointer
   and the trap-code record.
7. The export section lists the entry export first, then the module's
   Coda exports sorted by ascending export name. The export kind is 0 for
   a function, 2 for a memory, and 3 for a global.
8. The element section contains one active element segment for table 0,
   with offset one and the function indices in ascending function index
   order. Table index 0 remains a null function reference.
9. The data count section precedes the code section when the module uses a
   bulk-memory data instruction. The v1 instruction set has no data-segment
   instruction, so the canonical writer emits no data count section; the
   slot is reserved for a data-segment instruction defined by a later v1
   revision.
10. The code section lists function bodies in the same sorted order as the
   function section.
11. The data section contains active data segments for the initialized
    static data. Segments are sorted by ascending memory offset. A zero
    length segment is not emitted.
12. The custom sections follow the last core section in the fixed order
    `coda.abi`, `coda.abi.ext`, `coda.dynamic`, `coda.eh`, `coda.gc`,
    `coda.debug`, and `name`. `coda.abi` is always present and contains the
    42-byte ABI version record of `abi-and-calling-convention.md` section 2.1.
    `coda.abi.ext` contains the ABI extension records of section 2.2 when an
    extension flag is set. `coda.dynamic` contains the dynamic symbol table
    when `coda.v1.dynamic` is declared. `coda.eh` contains the exception
    landing-pad and type metadata when `coda.v1.exceptions` is declared.
    `coda.gc` contains the GC root maps, stack maps, and safepoint tables when
    `coda.v1.gc` is declared. `coda.debug` contains the wire-to-code
    correspondence when `coda.v1.debug` is declared. `name` contains the
    function and local names when the debug option is enabled. A custom
    section that the module's feature set does not require is not emitted.

The `coda.abi` custom section is encoded as the section id 0, the unsigned
LEB128 length of the name, the UTF-8 name `coda.abi`, and the 42-byte record
payload. The record carries the internal ABI version, the wire version, the
SHA-256 of the canonical target descriptor identity sequence, and the ABI
extension flags. The extension sections use the same custom-section encoding.
A Coda host or binding reads the record and rejects a mismatch with V718. A
Wasm engine ignores the section, so it does not change the module's observable
semantics. A module with a duplicate custom section, an unknown required custom
section, or a malformed record is rejected with V718, V735, or V706.

The backend emits the smallest LEB128 encoding for every integer and the
smallest section encoding for every section. It emits no padding between
sections and no trailing bytes after the custom section. The output is
byte-deterministic for a fixed module, target descriptor, feature set,
and backend option set.

## 3. Types and signatures

The type section uses the function type form `0x60`, followed by a vector
of parameter value types and a vector of result value types. The value
types are:

| Value type | Encoding | Use |
| --- | ---: | --- |
| `i32` | `0x7f` | `i1`, `i8`, `i16`, `i32`, pointers, function references, aggregate pointers, result-buffer pointers |
| `i64` | `0x7e` | `i64`, each half of an `i128` |
| `f32` | `0x7d` | `f32` |
| `f64` | `0x7c` | `f64` |
| `funcref` | `0x70` | table element type only |
| `externref` | `0x6f` | not emitted by v1 |
| `v128` | `0x7b` | 128-bit vectors and masks when `simd128` is declared |

`f16` has no Wasm value type. In the internal `coda` convention it is
carried as an `i32` bit pattern in the low 16 bits. In an external `wasm`
signature, `f16` is rejected with V705. `i128` has no Wasm value type. In
the internal `coda` convention it is carried as two `i64` values, low half
first. In an external `wasm` signature, `i128` is rejected with V705.
`f128` is carried as two `f64` values, low half first, in the internal
convention; an external `wasm` signature rejects it with V705. A 128-bit
vector is a `v128` value when `simd128` is declared; a wider vector is
multiple `v128` values or an `i32` pointer to a caller-owned temporary. An
arbitrary-width integer up to 128 bits uses two `i64` values; a wider integer
uses an `i32` pointer to a temporary. A `fin<N>` uses the representation of
its underlying width. A slice or span uses two `i32` values; an owned span
uses four `i32` values; a `vec` uses an `i32` pointer to a four-word
temporary; a handler uses an `i32` pointer to a two-word temporary; a
cont<A,B>, thread<R,T>, channel<T>, or `gc<AS>` uses one `i32` value.
`unit` occupies no lane. `never` is not a physical value. `state` and
`cert` are erased before the physical signature is formed.

The physical signature is the Coda signature with every `state` and
`cert` lane removed. An aggregate parameter is an `i32` pointer to a
caller-owned copy in memory 0. If the result list contains any aggregate,
the first `i32` parameter is a hidden result-buffer pointer, the callee
writes all results to that buffer, and the physical result list is empty.
If the result list contains no aggregate and has more than one scalar
result, the `multi-value` feature is required and the scalar results are
returned in order. A single scalar result is returned directly. A
function with no results returns no value.

An `i1`, `i8`, or `i16` parameter is passed as an `i32`. The callee checks
the incoming value before constructing the Coda value: `i1` must be 0 or 1,
`i8` must be in the signed 8-bit range, and `i16` must be in the signed
16-bit range. A value outside the range traps with T13. An `i1`, `i8`, or
`i16` result is returned as an `i32` with the value in the low bits; the
caller narrows it and checks the range before using it as a Coda value.

The type section contains every signature used by an import, a defined
function, or a `call_indirect` type. Two Coda signatures that differ only
in a state or cert lane have the same physical signature and share one
type entry. Two physical signatures that differ in any parameter or
result value type have distinct type entries. The canonical type order is
the tuple order of section 2.

The backend uses the `multi-value` feature only when a physical signature
has more than one result. A module that lacks the feature and has such a
signature is rejected with V705. A module that has a `wasm`-convention
function with more than one scalar result and lacks `multi-value` is
rejected with V705. A module with `i128`, `f128`, `f16`, or a vector wider
than 128 bits in an external `wasm` signature is rejected with V705 before
emission. A module with a 128-bit vector in an external `wasm` signature
requires `simd128`; without the feature it is rejected with V705 or V711.

## 4. Memory

Memory 0 is the only linear memory. Its page size is 65,536 bytes. A
32-bit address is an unsigned offset into memory 0. The target profile
declares address spaces 0, 1, 2, 3, 4, 5, and 6. Address spaces 0, 1, 2, 3, 5,
and 6 map to memory 0. Address space 4 maps to table 0 and a function
reference is a table index. Address space 6 maps to the thread-local base in
linear memory 0 and requires `coda.v1.tls` and `threads` for concurrent
access. Address space 7 is not declared by a Wasm target; a module that uses
it is rejected with V707.

`addr_of @function` produces a `fn` value whose representation is the
function's table index. `bitcast` between `fn` and `ptr<4>` is the
identity on that index. `inttoptr` to `ptr<4>` and `ptrtoint` from
`ptr<4>` use the same 32-bit index representation. The index is checked
against the table before a `call_indirect`; an index of zero is the null
function reference and traps with T8.

The memory layout for a module with memory is fixed by the following
regions. Every region start is aligned to 16 bytes unless stated
otherwise.

| Region | Start | Size | Use |
| --- | --- | --- | --- |
| runtime block | `0x00000000` | 4,096 bytes | trap code, stack pointer, stack limit, checked-memory state root |
| static data | `0x00001000` | computed from the module | `.rodata`, `.data`, `.bss` for Coda globals and constant data |
| checked-memory state | after static data | computed from the module | allocation records, initialized-byte ranges, provenance records |
| GC metadata | after checked-memory state | computed from the module | root maps, stack maps, safepoint tables, handle table |
| TLS state | after GC metadata | computed from the module | thread-local base and thread-local blocks for address space 6 |
| Coda stack | after TLS state | 65,536 bytes | stack allocations and frames; grows downward from the top |
| heap | after the Coda stack | grows with `memory.grow` | managed by the module's declared allocator import |

The runtime block at offset zero is an ordinary linear-memory region. The
backend does not reserve a null guard page: the Coda null pointer is
distinguished from a valid pointer at offset zero by its provenance, as
required by [`09-memory.md`](09-memory.md).
The checked-memory state records the origin and generation of a pointer;
the numeric address alone does not determine whether a pointer is null.
A valid pointer at offset zero and a null pointer compare equal under
`icmp eq` because both have address zero; the valid pointer has a live
origin and the null pointer has no origin. A dereference of the null
pointer traps with T9; a dereference of the valid pointer proceeds through
the origin checks.

The runtime block fields are:

| Offset | Field | Size | Meaning |
| ---: | --- | ---: | --- |
| 0 | `trap_code` | 4 | Most recent T-code; zero before a trap |
| 4 | `flags` | 4 | Reserved; zero |
| 8 | `reserved_stack` | 4 | Zero; the live stack pointer is the `coda_stack_pointer` Wasm global |
| 12 | `stack_limit` | 4 | Lowest permitted Coda stack pointer |
| 16 | `stack_top` | 4 | Initial Coda stack pointer, 16-byte aligned |
| 20 | `state_root` | 4 | Offset of the checked-memory state root |
| 24 | `heap_base` | 4 | First offset managed by the allocator import |
| 28 | `heap_end` | 4 | Current end of the allocator-managed heap |
| 32 | `memory_pages` | 4 | Current memory size in pages |
| 36 | `reserved` | 4 | Zero |
| 40 | `reserved2` | 24 | Zero |

The Coda stack is a 65,536-byte region. The stack pointer starts at
`stack_top` and grows downward. The prologue of a function with a dynamic
stack allocation or an unbounded call graph checks the new stack pointer
against `stack_limit` and traps with T19 before writing below the current
frame. The stack pointer is a mutable `i32` Wasm global, and the frame
prologue and epilogue save and restore it. A function that does not use
the Coda stack does not modify the global. A stack allocation has automatic
lifetime ending at function return; `free` on a stack allocation is
rejected by the verifier.

The memory initial size is the smallest page count that contains the
runtime block, static data, checked-memory state, GC metadata, TLS state,
Coda stack, and one page of heap. The memory maximum is 65,536 pages. A module that needs a
larger initial size is rejected with V815. The imported allocator may call
`memory.grow` up to the maximum; a failed growth returns `-1` and the
allocator reports T18. The backend revalidates the heap bounds after
growth and does not retain a host view of memory across reentry.

Coda globals are memory objects in the static data region. A scalar,
aggregate, or array global occupies its Coda layout at a fixed offset.
`addr_of @global` is the fixed `i32` offset of the object. A global with
`constant` is placed in the read-only part of static data; a write through
a pointer to it is rejected by the verifier with V612 when the origin is
known and traps with T6 at run time otherwise. A mutable global is placed
in the writable part. A Coda global export is emitted as an immutable
`i32` Wasm global named after the Coda global whose value is the memory
offset; the host reads and writes the object through the exported memory.
The module must export memory when it exports a Coda global. This keeps
the value and its address coherent; a separate Wasm global mirror of the
value would diverge from the memory object.

The module exports `memory` when it uses memory 0. The WASI Preview 1
profile always exports `memory`. The Core32 profile exports `memory` when
the module uses memory, and the backend may export it for a module that
has a trap record in memory. A module that exports a Coda global always
exports memory.

### 4.1 Checked-memory representation

The lowering pipeline fixes the check order and the trap code. This
section fixes the Wasm runtime representation used by the guards. The
representation lives in memory 0 and is private code and state. The
pointer word is an `i32` offset. A pointer SSA value also carries a
provenance token, a pair of `origin` and `generation` `i32` values. The
token is a runtime shadow value and is not part of the physical pointer or
any physical signature, including the internal `coda` signature. A callee
re-derives the token from the checked-memory state at entry. The verifier's
static origin facts remain in the translation-validation record.

The runtime block field `state_root` at offset 20 points to the
`coda_mem_state` structure in the checked-memory state region:

| Offset | Field | Size | Meaning |
| ---: | --- | ---: | --- |
| 0 | `record_count` | 4 | Number of live and freed records |
| 4 | `record_capacity` | 4 | Capacity of the record array |
| 8 | `provenance_count` | 4 | Number of provenance entries |
| 12 | `provenance_capacity` | 4 | Capacity of the provenance array |
| 16 | `next_generation` | 4 | Next generation value |
| 20 | `next_origin` | 4 | Next origin identifier |
| 24 | `bitmap_capacity` | 4 | Bytes in the initialization bitmap region |
| 28 | `bitmap_used` | 4 | Bytes used by the bitmap region |
| 32 | `records` | 4 | Offset of the record array |
| 36 | `provenance` | 4 | Offset of the provenance array |
| 40 | `bitmap` | 4 | Offset of the initialization bitmap |
| 44 | `stack_base` | 4 | Lowest Coda stack offset |
| 48 | `stack_top` | 4 | Initial Coda stack offset |
| 52 | `heap_base` | 4 | First offset managed by the allocator import |
| 56 | `heap_end` | 4 | Current end of the allocator-managed region |
| 60 | `reserved` | 4 | Zero |

An allocation record is 40 bytes:

| Offset | Field | Size | Meaning |
| ---: | --- | ---: | --- |
| 0 | `base` | 4 | Base offset of the allocation |
| 4 | `size` | 4 | Size in bytes |
| 8 | `generation` | 4 | Generation assigned to this origin |
| 12 | `origin` | 4 | Origin identifier |
| 16 | `kind` | 1 | 0 none, 1 stack, 2 heap, 3 arena, 4 global, 5 constant, 6 external |
| 17 | `permissions` | 1 | bit 0 read, bit 1 write, bit 2 atomic, bit 3 volatile, bit 4 MMIO, bit 5 execute |
| 18 | `state` | 1 | 0 free, 1 live |
| 19 | `flags` | 1 | bit 0 bitmap valid, bit 1 global, bit 2 zero-initialized |
| 20 | `init_bitmap` | 4 | Offset of the first bitmap byte, or zero |
| 24 | `owner` | 4 | Base offset of the owning allocation |
| 28 | `next` | 4 | Next record in allocation order, or zero |
| 32 | `reserved` | 4 | Zero |
| 36 | `reserved2` | 4 | Zero |

A provenance entry is 16 bytes:

| Offset | Field | Size | Meaning |
| ---: | --- | ---: | --- |
| 0 | `address` | 4 | Offset of the pointer cell |
| 4 | `size` | 1 | Pointer cell size in bytes |
| 5 | `flags` | 1 | bit 0 valid |
| 6 | `reserved` | 2 | Zero |
| 8 | `origin` | 4 | Origin identifier |
| 12 | `generation` | 4 | Generation |

The initialization bitmap has one bit per allocation byte. Bit `i` of an
allocation is at byte `i / 8`, bit `i % 8` of the allocation's
`init_bitmap`. A store, `copy`, or `fill` sets the bits of its written
footprint. `alloc` leaves the bits clear. A global record sets the bits of
its whole size because the global initializer and the loader's zero fill
initialize the object. `free` discards the bitmap. The bitmap region is
allocated from the state region and is not a Coda allocation.

The pointer token is `(origin, generation)`. The null token is `(0, 0)`.
A valid token has a nonzero origin. A pointer SSA value carries its token
in two `i32` locals or in a shadow spill slot. The token is not part of the
physical pointer and is not stored in the pointer word. When a pointer is
stored to a pointer-typed memory cell, the store writes the pointer word
and adds or updates a provenance entry for each pointer cell in the
footprint. When a pointer is loaded from a pointer-typed cell, the load
looks up the provenance entry for the cell and reconstructs the token. A
load from a cell with no provenance entry yields a pointer with no token;
a dereference of that pointer performs the address lookup below.

The state block, its record array, its provenance array, and its bitmap
are emitted as active data segments. The loader initializes the bytes
before the entry function runs. The global records are link-time records
with their permissions and initialization bits already set. The stack and
heap fields are link-time constants. The Core32 profile therefore exports
`coda_entry` directly without an initialization wrapper, and the WASI
`_start` wrapper calls `coda_entry` without an initialization call. The
backend does not call a host function to initialize the state.

A pointer with a token is resolved by scanning the record list for a live
record with the same `origin` and `generation`. A pointer without a token
is resolved by scanning the record list for a live record whose
`[base, base + size)` range contains the offset; if more than one live
record contains the offset, the record with the greatest generation is
selected. A token that matches no live record traps with T8. A pointer
without a token whose offset is in no live record traps with T8, except
that an offset of zero with no live record traps with T9. The null check
traps with T9 when the token is the null token. A valid pointer at offset
zero with a live record has a nonzero token and is not null.

Records are appended in allocation order and linked through `next`. The
generation and origin counters are monotonically increasing 32-bit values;
a wrap is a resource failure with T18. The record capacity is the number of
global records plus the maximum live allocation count declared by the
resource contracts; when no contract bounds it, the backend uses 4,096.
The provenance capacity is the number of pointer cells in globals plus
4,096. The bitmap capacity is the total byte size of globals plus 512 KiB.
The state region is sized to these capacities at link time. If a new
allocation, bitmap, or provenance entry exceeds its capacity, the operation
traps with T18 before any mutation. A module with a larger declared
resource contract receives a larger state region. The state region is part
of the initial memory size and is not grown by `memory.grow`; only the
allocator-managed heap grows.

The origin and generation of a stack allocation are fresh for each
invocation. The frame slot offset may be reused by a later call, but the
later allocation has a new generation, so a stale token from the earlier
allocation fails the token check with T8. A heap or arena allocation gets
a fresh origin and generation even when the allocator returns a reused
offset. A global has one static origin and generation for the whole
execution. An external pointer received from a host import, an
`inttoptr`, or a pointer without a token is resolved by offset; the
binding contract requires the foreign caller to provide a valid live
pointer. The runtime cannot detect a stale foreign pointer that aliases a
new live allocation; the binding records that assumption.

### 4.2 Guard sequences

The backend emits the guards of
[`20-lowering.md`](20-lowering.md) section 4.2 in the fixed
order. A guard that the verifier proved is not emitted. The following
table gives the Wasm sequence for each check. A failed guard writes the
T-code to the trap record and executes the trap sequence before any
mutation. The guard chain reads the state block and the record but does
not write memory.

| Order | Check | Sequence | Trap |
| ---: | --- | --- | ---: |
| 1 | null | Compare the pointer token with `(0, 0)`. If it is the null token, trap. If the pointer has no token and the offset is zero with no live record, trap. | T9 |
| 2 | live origin | If the pointer has a token, scan the records for a live record with the token's origin and generation. If the pointer has no token, scan for a live record containing the offset and adopt its token. A failed scan traps. | T8 |
| 3 | bounds | Compute `offset = address - base` with `i32.sub`. Trap if `offset > size` with `i32.gt_u`. Trap if `width > size - offset` with `i32.gt_u`. | T4 |
| 4 | alignment | Compute `address & (alignment - 1)`. Trap if nonzero. | T5 |
| 5 | permission | Compute `record.permissions & required`. Trap if not equal to `required`. | T6 |
| 6 | initialization | For every byte of the footprint, test the initialization bit. Trap on the first clear bit. | T7 |
| 7 | decoding | For an enum, compare the tag and trap with T12 on a mismatch. For a pointer cell, check the provenance entry and trap with T8 when it is absent. For another invalid representation, trap with T13. | T12, T13, T8 |
| 8 | overlap | For `copy` with `overlap false`, compare the two ranges and trap if they overlap. | T21 |
| 9 | device | A Wasm module has no address space 7, so this check is not emitted. | T16 |
| 10 | atomic | Check the atomic type, ordering, operation, and alignment. | T14 |

The initialization check reads the bitmap, not the data bytes. A store
checks the write permission and the value encoding before it writes the
footprint. After a successful store, it sets the written bits and updates
the provenance entries for pointer cells. A `copy` checks both ranges and
the overlap before it copies; after the copy it sets the destination bits
and copies the provenance entries for pointer cells. A `fill` clears the
provenance entries for its footprint and sets its bits. A `free` checks
the null, origin, double-free, owner, and permission conditions in the
order of the memory model, then marks the record free and discards its
initialization bits and provenance entries.

The guard chain is emitted as a sequence of Wasm compare and branch
instructions. A trap guard calls the shared trap block with the T-code.
The trap block writes the code to the Core32 trap global or the WASI trap
record and executes the profile's trap sequence. The guard chain does not
call a host function. The record scan is a loop over the `next` list; the
loop is bounded by `record_count`, and a malformed list is a compiler
error.

## 5. Imports, exports, and the entry protocol

Every import has an external convention `wasm` and a Coda effect set. The
backend writes the import as a Wasm function import with a type index
matching the physical signature. The Core32 module string is `env` and
the field name is the Coda import symbol. The WASI module string is
`wasi_snapshot_preview1` and the field name is the accepted Preview 1
function name. A Core32 import whose name is not a Coda identifier is
rejected with V717. A WASI import whose name is outside the accepted
Preview 1 set is rejected with V706; a WASI import whose physical
signature does not match the pinned Preview 1 signature is rejected with
V705.

The entry protocol is:

1. A Core32 module exports `coda_entry` with the physical signature
   `() -> i32`. The backend emits the function as a defined function and
   exports it under the name `coda_entry`. The module may also export
   `memory` and additional Coda exports.
2. A WASI Preview 1 module exports a generated `_start` wrapper with the
   physical signature `() -> ()` and exports `memory`. The wrapper calls
   `coda_entry` with `() -> i32`. If `coda_entry` returns zero, `_start`
   returns. If it returns a nonzero status and the module imports
   `proc_exit`, the wrapper calls `proc_exit(status)`. If it returns a
   nonzero status and the module does not import `proc_exit`, the wrapper
   traps with `unreachable`. The wrapper is not a Coda function and is
   not present in the Coda symbol table.
3. A Component module uses the WIT world export protocol. The v1 component
   backend emits the component with its WIT exports and canonical lift and
   lower operations. A component module does not use `coda_entry`.

The entry symbol `coda_entry` uses an external convention and has the
physical signature `() -> i32`. Its Coda signature is either `() -> (i32)`
with no state effects or `(state) -> (i32, state)` with at least one
state effect. The state lane is erased. A different physical signature, a
missing export, or an entry with `cc coda` is rejected with V705.

A module may export additional functions with external conventions. The
export name is the Coda export name. The export kind is 0 for a function,
2 for memory, and 3 for a global. Export names are unique and are sorted
in the export section. A function with `cc coda` may not be exported; a
module that exports one is rejected with V705. An import or export may
not use `cc coda`.

Wasm supports the linkages `private`, `internal`, and `external`. A
`weak` or `linkonce` linkage is rejected with V709. The only supported
visibility is `default`; `hidden` and `protected` are rejected with V709.
An `external` linkage symbol must be exported; an `external` symbol that
is not exported is rejected with V709. A Wasm module has no symbol table
beyond its imports and exports; the export declaration is the public
boundary. A name collision between an export and an import, or between
two exports, is rejected with V717.

A dynamic Wasm import is a function, global, memory, or table import with a
module and field name and a version recorded in the `coda.dynamic` custom
section. A dynamic Wasm export is an export with a version recorded in the
same section. The host or component linker resolves the imports and
instantiates the module; a missing or mismatched import is a link-time error
or traps with T32. The `coda.dynamic` section records the symbol kind,
signature, version, and required target features. A dynamic symbol with a
feature variant records each variant's feature set; the loader must not bind a
variant whose features are unavailable. A component import is a WIT import
with the component world and Canonical ABI identity; a component export is a
WIT export.
