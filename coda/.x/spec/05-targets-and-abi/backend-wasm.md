# Wasm backend: Core32, WASI Preview 1, and Component

Status: normative for Wire v1.0. This file defines the Wasm Core32, WASI
Preview 1, and Component backends. It refines
[target-descriptor.md](target-descriptor.md),
[abi-and-calling-convention.md](abi-and-calling-convention.md), and
[memory-model.md](../03-memory-and-effects/memory-model.md). It does not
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
   block of [target-descriptor.md](target-descriptor.md) section 2.2. The
   component target identity is the tuple of the target descriptor digest,
   the WIT world content digest, the world version, and the Canonical ABI
   revision. The tuple is recorded in the descriptor, checked interface
   kind 1, artifact kind 5, and every cache key for the component target.
   The module's exported functions map to WIT functions by name. A component
   module does not use the raw `coda_entry` protocol. The component backend
   is part of v1 emission; the v1 backend emits component modules. There is
   no fallback to `wasi_preview1`.

The v1 target features are the closed set of
[target-descriptor.md](target-descriptor.md) section 6. The baseline is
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
required by [memory-model.md](../03-memory-and-effects/memory-model.md).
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
[lowering-pipeline.md](lowering-pipeline.md) section 4.2 in the fixed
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

## 6. Function and call lowering

Every Coda function is lowered to one Wasm function. The Wasm function has
the physical signature of section 3. Its locals are:

1. the Wasm parameters, in physical parameter order;
2. one local per non-erased Coda function parameter that is not already
   represented by a parameter (a parameter that is an aggregate pointer is
   already a local);
3. one local per non-erased block parameter, in block declaration order
   and block parameter order;
4. one local per non-erased instruction result, in instruction order;
5. one temporary local per edge argument that needs a parallel move;
6. one local per aggregate temporary that is not a function parameter.

The local type of an `i1`, `i8`, `i16`, `i32`, pointer, or function
reference is `i32`; of an `i64` or each half of an `i128` is `i64`; of
`f32` is `f32`; of `f64` is `f64`; of `f16` is `i32`; of an aggregate is
`i32` (a pointer). A 128-bit vector is a `v128` local when `simd128` is
declared; a wider vector is multiple `v128` locals or an `i32` pointer. A
mask up to 64 bits is an `i32`/`i64` local; a wider mask is an `i32` pointer.
An arbitrary-width integer up to 128 bits uses two `i64` locals; a wider
integer is an `i32` pointer. `f128` uses two `f64` locals. A slice or span
uses two `i32` locals; an owned span uses four `i32` locals; a `vec` uses an
`i32` pointer to a four-word temporary; a handler uses an `i32` pointer to a
two-word temporary; a cont<A,B>, thread<R,T>, channel<T>, `gc<AS>`, or
`exception` uses one `i32` local. A `state` or `cert` has no local. A
`unit` has no local. A `never` result is not a value.

The function's GC stack map lists every live `gc<AS>` local at every
safepoint. The function's exception metadata lists every landing pad and its
tag. A function with feature variants is emitted as one body per variant and
a dispatcher function that reads the runtime feature mask; the dispatcher
uses the same physical signature and calls or tail-calls the selected
variant.

The function body uses a dispatcher loop for arbitrary control flow. The
dispatcher is a `loop` containing one nested `block` per basic block. The
loop starts with a local `pc` set to the entry block index. At the top of
the loop, a `br_table` selects the block index. Each case executes the
block's instructions and ends with a terminator. A branch sets `pc` to the
successor index, assigns the successor's block parameters, and branches
back to the dispatcher loop. A return executes `return` with the result
values. A trap executes the trap sequence. A `diverge` terminator enters
an infinite loop. The dispatcher handles irreducible control flow without
requiring a structured CFG transformation.

Edge arguments are evaluated into temporaries before any successor block
parameter is assigned. The temporaries are then copied to the successor
parameter locals in declaration order. This preserves the parallel
assignment semantics of the ledger, including loop back edges. A branch
with a state token erases the token; the branch still transfers control
and the state's effects are ordered by the surrounding instructions.

A direct `call` emits the Wasm `call` opcode `0x10` with the final
function index. Calls to functions with state effects do not pass the state
argument and do not receive a state result. Calls to functions with no state effects have
the same physical signature. A call to a function with multiple scalar
results uses the multi-value type. A call to a function with an aggregate
result uses the hidden result-buffer pointer as the first argument.
Recursive calls are direct calls to the function's own index.

A `call_indirect` uses table 0 and the type index of the call's physical
signature. The backend emits an explicit check before the call:

1. The function reference is a table index. Table index 0 is the null
   function reference. Check that the index is nonzero and less than the
   table size; a failure traps with T8.
2. Check that the table entry's function type index equals the call's
   expected type index; a failure traps with T13.
3. Execute `call_indirect` with the expected type index and table 0.

The table has a parallel `i32` array in the checked-memory state that
stores each entry's type index; entry 0 has type index 0. The check reads that array. The Wasm
`call_indirect` instruction still performs its own type check; the
explicit check ensures that a mismatch is reported with T13 instead of a
generic Wasm trap. A null function reference is the value zero; the
explicit bounds check traps with T8 before the callee runs. A function
reference with `cc coda` is legal only for an internal indirect call.

The backend emits `tailcall` as `return_call` and `tailcall_indirect` as
`return_call_indirect` when the `tail-call` feature is declared and the call
is eligible. A module that uses either terminator without `tail-call` is
rejected with V706. A tail call with an aggregate temporary, a hidden result
buffer in the caller's frame, a vector or view temporary, a pending owned-span,
`vec`, handler, cont<A,B>, GC root, or other cleanup is lowered to a normal
call followed by a return, not emitted as a tail call. The backend does not
silently replace an eligible tail call with a non-tail call.

`switch` lowers to a compare chain or a `br_table` over the dense case
range. Cases are checked by the verifier for uniqueness and for the
declared integer width. The default target is the last entry. The selected
edge sets the successor block parameters and the dispatcher `pc`.

A 128-bit vector operation uses the Wasm `v128` type and the `simd128`
instructions when `simd128` is declared; a wider vector uses multiple `v128`
values or a temporary. A vector operation without `simd128` is rejected with
V711 or lowered to the exact software sequence when the type permits it. An
exception `throw`, `catch`, `landingpad`, `cleanup`, or `resume` uses the Wasm
exception-handling instructions and the `coda.eh` custom section when
`exception-handling` is declared; a `nounwind` boundary traps with T29. A GC
store, root, barrier, or safepoint uses the `coda.gc` custom section and the
GC helper functions of `abi-and-calling-convention.md` section 14; a missing
barrier or root traps with T30. A feature check reads the runtime feature mask
from an immutable imported global or the dispatcher state and branches to the
matching variant; a dispatch table with no matching entry traps with T33.

## 7. State token erasure

`state` and `cert` have no Wasm representation. The backend performs the
following erasure before type formation and instruction selection:

| Coda construct | Wasm lowering |
| --- | --- |
| `state` parameter or result | removed from the physical signature and locals |
| `cert` parameter or result | removed; a certificate never crosses a function boundary |
| `state` operand or result of `load`, `store`, `alloc`, `free`, `copy`, `fill`, `atomic_*`, `cmpxchg`, `fence`, `trace` | removed; the instruction lowers to its operation |
| `state_split` | removed; no instruction |
| `state_split_sync` | removed; the declared sync protocol's barrier is emitted |
| `state_merge` | removed; no instruction |
| `cert_disjoint` | removed; no instruction |
| `call` to a stateful function | state argument and result removed |
| branch edge state | state argument removed; control transfer remains |

The verifier has already checked that the state token is linear and that
every path consumes and produces it exactly once. The erasure is therefore
semantics-preserving for the sequential Wasm execution. The backend must
not reorder an observable operation across a state edge. Wasm's
single-threaded instruction order provides the sequential order; for a
module with the `threads` feature and a concurrent memory profile, the
backend emits the declared atomic or fence operations and does not weaken
their ordering.

`state_split_sync` with a `mutex`, `rwlock`, `semaphore`, or `external`
sync declaration lowers to the target synchronization sequence for the
declared protocol. The v1 Core32 and WASI profiles have no implicit sync
provider. A module that requires a sync provider that the profile does
not supply is rejected with V706. A module with a `single_thread` memory
profile cannot use `state_split`, `state_split_sync`, or `state_merge`;
the verifier reports V624 when the function effect set omits `sync` and V625 when it declares `sync` under a profile that does not allow it. `fence` and the atomic
instructions require the `threads` feature; a module without `threads`
is rejected with V711 or V706. An `i128` atomic operation is rejected with
V706 on every Wasm profile because Wasm has no 128-bit atomic value type.

## 8. Trap lowering

A Wasm trap is terminal. Coda requires the trap code to be observable.
The backend uses the following trap records.

**Core32.** The backend exports a mutable `i32` Wasm global named
`__coda_trap_code`, initialized to zero. A module that can trap must declare
the `mutable-globals` feature. The trap sequence writes the T-code to the
global and executes `unreachable`. The host observes the global after
catching the Wasm trap. A module that cannot trap does not emit the global
and does not require `mutable-globals`. A module that can trap and lacks
`mutable-globals` is rejected with V711.

**WASI Preview 1.** The module exports memory. A trap sequence writes the
T-code to the runtime block's `trap_code` field at offset zero and:

1. if the module imports `proc_exit`, calls `proc_exit(128 + code)`;
2. otherwise executes `unreachable`.

The host wrapper reads the memory word when the trap is caught. The
module must not call `proc_exit` for a trap when it does not import
`proc_exit`; the backend does not add the import.

**Component.** The component profile maps a trap to a component trap and
writes the T-code into the component's trap record. The v1 component backend
emits the component trap and records the code in the `coda.eh` metadata.

The following table gives the runtime check and the Wasm sequence for the
target and ABI T-codes. The concurrency specification defines T24 through T35;
this table repeats the concurrency codes used by the Wasm target and adds the
target-specific T36 through T38. The check order for a memory access is the order of
[memory-model.md](../03-memory-and-effects/memory-model.md) section 4.3.
The backend emits only checks that the verifier did not prove. A check
that fails writes the code and executes the trap sequence before any
mutation caused by the instruction.

| Code | Name | Condition and lowering |
| ---: | --- | --- |
| T0 | `unreachable` | Execute the trap sequence with code 0. |
| T1 | `div_zero` | Compare the divisor with zero before `div_s`, `div_u`, `rem_s`, or `rem_u`; trap with 1 on zero. |
| T2 | `overflow` | Check `sdiv`/`srem` of `INT_MIN` by `-1`; check pointer-arithmetic and allocation-size overflow with unsigned comparison; trap with 2. |
| T3 | `shift_range` | Check the shift count is less than the operand width before the shift; trap with 3. Wasm shifts mask the count. |
| T4 | `bounds` | Check `offset <= size` and `width <= size - offset` using unsigned subtraction; trap with 4. |
| T5 | `alignment` | Check `(address & (alignment - 1)) == 0`; trap with 5. |
| T6 | `permission` | Check the origin's read, write, atomic, volatile, or MMIO authority; trap with 6. |
| T7 | `uninitialized` | Check every value byte's initialization bit in the checked-memory state; trap with 7. |
| T8 | `invalid_pointer` | Check the pointer's origin and generation against the live origin table; trap with 8. |
| T9 | `null_deref` | Check the pointer's provenance for null before the origin check; trap with 9. |
| T10 | `double_free` | Check the origin's freed state before releasing it; trap with 10. |
| T11 | `invalid_free` | Check the pointer is the owner at offset zero with the full extent and a freeable kind; trap with 11. |
| T12 | `invalid_enum` | Check the enum tag before extracting a payload; trap with 12. |
| T13 | `invalid_conversion` | Check NaN and range before `fptoui`, `fptosi`, and a store encoding; check the indirect-call type index; trap with 13. |
| T14 | `atomic_violation` | Check the atomic type, ordering, operation, and alignment; trap with 14. |
| T15 | `sync_violation` | Check the sync protocol and state split or merge; trap with 15. |
| T16 | `mmio_fault` | Check the device mapping and the MMIO or volatile access; trap with 16. Wasm has no address space 7, so this code is not reachable in a valid v1 Wasm module. |
| T17 | `external_failure` | Check the external call's status or the host contract; trap with 17. |
| T18 | `resource_exhausted` | Check the allocation, arena, or resource budget; trap with 18. A failed `memory.grow` reports 18. |
| T19 | `stack_overflow` | Check the Coda stack pointer against `stack_limit`; trap with 19. |
| T20 | `fuel_exhausted` | Check the declared `max_work` counter; trap with 20. A module without a work budget cannot reach this trap. |
| T21 | `overlap` | Check the overlap of the two ranges when the `overlap` literal is false; trap with 21 before mutation. |
| T22 | `invalid_operation` | Check the target or value operation; trap with 22. |
| T23 | `invalid_state` | Check the state-token condition at run time; trap with 23. The state token is erased, so this code is not reachable in a valid v1 Wasm module. |
| T29 | `exception_error` | An exception reaches a `nounwind` boundary or a landing pad has no matching tag; trap with 29. |
| T30 | `invalid_gc_operation` | A GC store, root, handle, pin, or safepoint violates the GC metadata or barrier contract; trap with 30. |
| T32 | `dynamic_link_error` | A dynamic import is unresolved or its version or signature does not match; trap with 32. |
| T33 | `feature_unavailable` | No feature variant matches the runtime feature mask; trap with 33. |
| T36 | `board_fault` | Not reachable on Wasm; the board profile uses this code. |
| T37 | `component_abi_violation` | A Canonical ABI lift, lower, borrow, handle, or component boundary operation is invalid; trap with 37. |
| T38 | `range_violation` | A `fin` value, `f128` conversion, or wide-integer conversion is outside its declared range; trap with 38. |

The trap sequence does not run cleanup, does not call a destructor, and
does not return. A permitted recoverable failure uses the status protocol
of [abi-and-calling-convention.md](abi-and-calling-convention.md) section
10. A trap is never a status.

## 9. Floating-point semantics

`f32` and `f64` lower to the Wasm numeric types and the Wasm arithmetic
instructions. The backend does not use fast-math, flush-to-zero, or
denormals-are-zero. Wasm's `f32` and `f64` operations preserve subnormals.
`fadd`, `fsub`, `fmul`, `fdiv`, `fsqrt`, `fceil`, `ffloor`, `ftrunc`,
`froundeven`, `fneg`, `fabs`, and `copysign` use the matching Wasm
instructions. `froundeven` uses `f32.nearest` or `f64.nearest`, which
rounds ties to even.

Wasm has no `frem`, `fma`, `f16`, or `i128` numeric types. The backend
emits private helper functions for these operations:

1. `frem` decomposes the operands into sign, exponent, and significand,
   computes the IEEE remainder exactly with integer arithmetic, normalizes
   the result, and rounds once to the destination format.
2. `fma` decomposes the operands into sign, exponent, and significand,
   computes the exact product of the two multiplicands, adds the addend
   exactly, normalizes the sum, and rounds once to the destination format.
   The helper does not compute a rounded product followed by a rounded
   add.
3. `f16` arithmetic uses an `i32` bit-pattern representation and a private
   helper for each operation. The helper converts the binary16 operands to
   an exact wider intermediate, performs the operation with a single
   rounding to binary16, and returns the binary16 bit pattern. The helper
   handles subnormals, infinities, signed zeros, and NaN propagation.
4. `i128` division and remainder use a private helper that operates on two
   `i64` halves and follows the Coda trap order.
5. `f128` arithmetic and conversions use exact software helpers over two
   `f64` lanes. The helper performs a single rounding to binary128 and traps
   with T13 on an out-of-range or NaN numeric conversion or an unencodable
   load, store, or call-boundary value, and T38 on a `fin`, checked `f128`,
   or wide-integer range violation.
6. Vector arithmetic uses the `v128` operations when `simd128` is declared;
   a wider vector uses multiple `v128` values and the documented lane
   sequence. A vector operation without `simd128` is rejected with V711 or
   uses the exact software sequence when the type permits it.

`fptrunc` and `fpext` use the Wasm conversion instructions. `fptoui` and
`fptosi` check that the operand is not NaN and that the rounded value is
in the destination range; a failure traps with T13. The backend does not
use the saturating conversion instructions for a Coda conversion that must
trap. `uitofp` and `sitofp` use the Wasm conversion instructions for
`i32` and `i64`; `i128` uses the private helper.

Wasm arithmetic NaN results may be a canonical NaN or an arithmetic NaN
with an unspecified payload and sign. Coda's NaN contract for the Wasm
target is refined as follows:

1. `fneg`, `fabs`, `copysign`, and `bitcast` preserve the input NaN bits
   except for the sign or magnitude change that the operation defines.
2. An arithmetic operation that produces a NaN may produce any quiet NaN
   that the Wasm engine allows. The backend does not canonicalize the
   result and does not promise a specific payload.
3. `fcmp` uses the Wasm comparison semantics and the Coda `o`, `u`,
   `ord`, and `uno` predicates. A NaN compares false for the ordered
   predicates and true for the unordered predicates as defined by the
   ledger.
4. The private `f16`, `fma`, and `frem` helpers return a deterministic
   NaN according to their documented algorithm; the helper result is a
   refinement of the Coda NaN set, not a requirement on the Wasm engine's
   native `f32` and `f64` arithmetic.

The translation-validation record for the Wasm backend records the Wasm
NaN refinement and the helper algorithms. A module whose observable
behavior depends on a specific arithmetic NaN payload is not portable
across Wasm engines; the target profile does not claim that portability.

## 10. WASI Preview 1

The WASI Preview 1 profile imports only the accepted
`wasi_snapshot_preview1` names. The Coda import symbol is the function
name. The physical signature is the pinned Preview 1 signature. The
backend writes the import under `wasi_snapshot_preview1.<name>`. The
following table lists the accepted names and signatures. `i32` and `i64`
are Wasm numeric types; `void` means no result.

| Name | Signature |
| --- | --- |
| `args_get` | `(i32, i32) -> i32` |
| `args_sizes_get` | `(i32, i32) -> i32` |
| `environ_get` | `(i32, i32) -> i32` |
| `environ_sizes_get` | `(i32, i32) -> i32` |
| `clock_res_get` | `(i32, i32) -> i32` |
| `clock_time_get` | `(i32, i64, i32) -> i32` |
| `fd_advise` | `(i32, i64, i64, i32) -> i32` |
| `fd_allocate` | `(i32, i64, i64) -> i32` |
| `fd_close` | `(i32) -> i32` |
| `fd_datasync` | `(i32) -> i32` |
| `fd_fdstat_get` | `(i32, i32) -> i32` |
| `fd_fdstat_set_flags` | `(i32, i32) -> i32` |
| `fd_fdstat_set_rights` | `(i32, i64, i64) -> i32` |
| `fd_filestat_get` | `(i32, i32) -> i32` |
| `fd_filestat_set_size` | `(i32, i64) -> i32` |
| `fd_filestat_set_times` | `(i32, i64, i64, i32) -> i32` |
| `fd_pread` | `(i32, i32, i32, i64, i32) -> i32` |
| `fd_prestat_get` | `(i32, i32) -> i32` |
| `fd_prestat_dir_name` | `(i32, i32, i32) -> i32` |
| `fd_pwrite` | `(i32, i32, i32, i64, i32) -> i32` |
| `fd_read` | `(i32, i32, i32, i32) -> i32` |
| `fd_readdir` | `(i32, i32, i32, i64, i32) -> i32` |
| `fd_renumber` | `(i32, i32) -> i32` |
| `fd_seek` | `(i32, i64, i32, i32) -> i32` |
| `fd_sync` | `(i32) -> i32` |
| `fd_tell` | `(i32, i32) -> i32` |
| `fd_write` | `(i32, i32, i32, i32) -> i32` |
| `path_create_directory` | `(i32, i32, i32) -> i32` |
| `path_filestat_get` | `(i32, i32, i32, i32, i32) -> i32` |
| `path_filestat_set_times` | `(i32, i32, i32, i32, i64, i64, i32) -> i32` |
| `path_link` | `(i32, i32, i32, i32, i32, i32, i32) -> i32` |
| `path_open` | `(i32, i32, i32, i32, i32, i64, i64, i32, i32) -> i32` |
| `path_readlink` | `(i32, i32, i32, i32, i32, i32) -> i32` |
| `path_remove_directory` | `(i32, i32, i32) -> i32` |
| `path_rename` | `(i32, i32, i32, i32, i32, i32) -> i32` |
| `path_symlink` | `(i32, i32, i32, i32, i32) -> i32` |
| `path_unlink_file` | `(i32, i32, i32) -> i32` |
| `poll_oneoff` | `(i32, i32, i32, i32) -> i32` |
| `proc_exit` | `(i32) -> void` |
| `proc_raise` | `(i32) -> i32` |
| `sched_yield` | `() -> i32` |
| `random_get` | `(i32, i32) -> i32` |
| `sock_accept` | `(i32, i32, i32) -> i32` |
| `sock_recv` | `(i32, i32, i32, i32, i32, i32) -> i32` |
| `sock_send` | `(i32, i32, i32, i32, i32) -> i32` |
| `sock_shutdown` | `(i32, i32) -> i32` |

The capability model is explicit. An import is a capability granted by the
host; the module does not receive ambient access to a file, clock, random
source, socket, or environment. The module must declare the import, the
effect set, and the signature. The backend does not add an import. A
module that calls a WASI function without importing it is rejected by the
verifier with V203. A module that imports a name outside the table is
rejected with V706. A module that imports a name with a different
signature is rejected with V705. A module that uses `fd_read` or `fd_write`
must also declare the corresponding `read` or `write` state effect; the
import's effect set must include `external` and the memory effect.

The `_start` wrapper is generated. It calls `coda_entry` with the physical
signature `() -> i32`. A zero status returns from `_start`. A nonzero
status calls `proc_exit(status)` when the module imports `proc_exit`; a
module that does not import `proc_exit` traps with `unreachable`. The
wrapper exports memory. The module may also export additional Coda
functions and globals. The wrapper does not add a WASI import.

The WASI profile uses memory 0 and the layout of section 4. The Preview 1
iovec arrays, path buffers, and result buffers are ordinary linear-memory
data. The module must use its checked memory operations to construct and
validate them. The host receives the offsets and lengths as `i32` values.
A span passed to a WASI function is an offset-length pair; offset zero is
an ordinary offset, and a zero-length span is not dereferenced. The host
must revalidate the span after memory growth. The module must not retain a
host view across reentry.

## 11. Component profile

The Component profile is part of v1. The v1 component backend emits a module
that requests `wasm_profile component`; a module that requests the component
profile passes verification and is emitted by the component backend. The
contract below is the complete v1 target.

### 11.1 Component binary

A component binary starts with `00 61 73 6d 0d 00 01 00`: the core magic
`00 61 73 6d`, version 13 in the low half of the version word, and layer 1
in the high half. The component sections are:

| Section | ID | Contents |
| --- | ---: | --- |
| custom | 0 | the `coda.abi` ABI version record and the feature-dependent `coda.abi.ext`, `coda.eh`, `coda.gc`, `coda.debug`, and `name` custom sections |
| core module | 1 | one embedded Wasm core module |
| core instance | 2 | instantiation of the core module with imports |
| core type | 3 | core function and module types |
| component | 4 | a nested component |
| instance | 5 | a component instance |
| alias | 6 | an alias of an export or type |
| type | 7 | WIT type definitions and component function types |
| canon | 8 | canonical `lift`, `lower`, `resource.new`, `resource.drop`, and `resource.rep` |
| start | 9 | a component start function |
| import | 10 | a WIT import |
| export | 11 | a WIT export |
| value | 12 | a component value |

The canonical component writer emits the sections in the order needed by
the component model: type definitions, imports, the core module, the core
instance, aliases, canonical lift and lower operations, and exports. The
writer emits no async section, no memory64, no component-model `start`
function for the Coda entry, and no custom section other than the `coda.abi`
ABI version record and the feature-dependent `coda.abi.ext`, `coda.eh`,
`coda.gc`, `coda.debug`, and `name` custom sections. The WIT world is a
descriptor field in the component block. Its content digest, the world
version, and the Canonical ABI revision are part of the component target
identity and are recorded in the descriptor, checked interface kind 1,
artifact kind 5, and every cache key for the component target. An unpinned
world, a missing world, or a world that does not match the module's exports is
rejected with V738 or V730.

### 11.2 WIT mapping

The module's exported functions map to WIT functions by name. The WIT
world must declare each export with a compatible type. The Coda types map
to WIT types as follows:

| Coda type | WIT type | Rule |
| --- | --- | --- |
| `i1` | `bool` | One-byte value; the adapter checks 0 or 1. |
| `i8` | `s8` | Two's-complement signed byte. |
| `i16` | `s16` | Two's-complement signed halfword. |
| `i32` | `s32` | Two's-complement signed word. |
| `i64` | `s64` | Two's-complement signed doubleword. |
| `f32` | `f32` | IEEE binary32. |
| `f64` | `f64` | IEEE binary64. |
| `f128` | rejected | WIT has no binary128 type; the component profile rejects it with V705 or V730. |
| `int<N>`, `uint<N>` | rejected | WIT has no arbitrary-width integer; a binding may expose an opaque byte list with a codec. |
| `fin<N>` | rejected | WIT has no range type; a binding may expose the underlying width with a checked codec. |
| `vector<T, N>` | `list<T>` | A vector crosses as a list when the binding declares the mapping; otherwise it is rejected with V705. |
| `mask<N>` | `u32` or `u64` | A mask crosses as an integer when its width fits; a wider mask is rejected. |
| `ptr<0>` | `list<u8>` or a resource handle | A raw pointer does not cross the boundary as an integer; it is lowered as a checked span or an opaque handle. |
| `struct` | `record` | Field names map from Coda identifiers to WIT kebab-case names. |
| `tuple` | `tuple` | Fields map in declaration order. |
| `enum` with unit payloads | `variant` | Variants without payloads. |
| `enum` with payloads | `variant` | Each variant carries its payload type. |
| `array N T` | `list<T>` | The adapter checks the length equals N. |
| `slice<T>` / `mut slice<T>` | `list<T>` | The adapter checks the length and the writeability of the binding. |
| `span` / `mut span` | `list<u8>` | The adapter checks the length and the writeability of the binding. |
| `vec<T>` | rejected | A `vec` is not a WIT value; a binding uses a list or an owned span with an explicit release function. |
| `gc<AS>` | resource handle | A GC reference crosses only as a resource handle with the binding's GC protocol; otherwise it is rejected. |
| `exception`, `handler`, `cont<A,B>`, `thread<R,T>`, `channel<T>` | rejected | These are internal values and do not cross the component boundary. |
| `unit` | no type | A function with no result. |
| `never` | no type | A function that does not return. |
| `state`, `cert` | erased | Not part of the WIT signature. |
| `i128` | rejected | WIT has no 128-bit integer; the component profile rejects it with V705. |
| `f16` | rejected | WIT has no binary16 type; the component profile rejects it with V705. |

WIT identifiers are kebab-case. A Coda identifier `foo_bar` maps to the
WIT name `foo-bar`. A mapping that produces a duplicate WIT name, an empty
name, or a name that is not a valid WIT identifier is rejected with V717.
The WIT world is version-locked; a version mismatch between the world and
the component's declared interface is rejected with V713.

### 11.3 Canonical ABI

The Canonical ABI flattens each WIT type into core Wasm value types. The
flattening rules are:

1. `bool`, `u8`, `u16`, `u32`, `s8`, `s16`, `s32`, and `char` flatten to
   `i32`.
2. `u64` and `s64` flatten to `i64`.
3. `f32` flattens to `f32`; `f64` flattens to `f64`.
4. `string` and `list<T>` flatten to two `i32` values: an offset and a
   length. The elements are stored in linear memory in the canonical
   layout.
5. A `record` flattens its fields in declaration order.
6. A `variant` flattens a discriminant followed by the joined payload of
   the variants. The discriminant is the smallest integer type that covers
   the variant count.
7. A `tuple` flattens its elements in order.
8. A `flags` type flattens to one or more `i32` values, one bit per flag.
9. `own<r>` and `borrow<r>` flatten to an `i32` handle index.

The Canonical ABI limits are 16 flat parameters and 1 flat result. If the
flat parameter list exceeds 16 values, the caller passes a pointer to a
tuple in linear memory and the callee reads the parameters from that
tuple. If the flat result list exceeds one value, the callee receives a
pointer to a return area as an additional `i32` parameter and writes the
result there; the physical result list is empty. The return area is
aligned to the maximum alignment of the result type.

The component adapter uses memory 0 for all lifted and lowered values.
The memory export of the core module is the memory used by the Canonical
ABI. The component itself does not export memory; the core module exports
it. A host view of memory is not retained across a call. Bounds are
checked before every access. A string is UTF-8; the adapter validates the
UTF-8 encoding on lift and rejects an invalid string with a component
trap. A `list<T>` is validated for its length, element type, and
alignment. A `record` is validated field by field. A `variant` is
validated for its discriminant and payload. A `char` is validated as a
Unicode scalar value.

The canonical `realloc` function has the core type
`(i32, i32, i32, i32) -> i32`: old pointer, old size, alignment, and new
size, returning the new pointer. The `post-return` function has the core
type `(param <flat results>) -> ()`. The component's `canon lift`
operation references the memory, the realloc function, and the
post-return function. The `canon lower` operation references the memory
and the realloc function when the lowered call must allocate. The
backend generates `coda_realloc` and `coda_post_return` as private core
functions. `coda_realloc` uses the module's declared allocator import; if
the module has no allocator and a lifted or lowered value needs
allocation, the component profile rejects the module with V706.
`coda_post_return` releases the temporary result buffer after the host
has copied the lifted result. It must not trap after the result has been
published; it returns normally.

The borrow scope is the call boundary. A `borrow<r>` handle is valid only
for the duration of the call that received it. The callee must not store
the handle, return it, or pass it to a callback that may retain it. The
adapter invalidates the handle after the call. An `own<r>` handle transfers
ownership; the receiver must drop it exactly once. A handle index that is
out of range, a resource identity mismatch, a use after drop, or a
borrowed handle that escapes the call is a component trap. The adapter
validates the discriminant, handle table, and resource identity before
constructing a Coda value.

The component profile does not use the raw `coda_entry` protocol. The
entry is defined by the WIT world: the world's exported function or
functions are the component's public interface. A component may export
multiple functions. The component's start function, if any, is a WIT
world start, not a Coda entry.

### 11.4 Component limits and diagnostics

The component profile has the following limits:

| Limit | Value |
| --- | ---: |
| Flat parameters per canonical function | 16 |
| Flat results per canonical function | 1 |
| Component binary size | 67,108,864 bytes |
| Core module size | 67,108,864 bytes |
| WIT type nesting depth | 64 |
| String or list bytes in one lifted value | 16,777,216 |
| Handle table entries | 65,536 |
| WIT world version | pinned; unpinned is rejected |

The component backend rejects `i128`, `f16`, `f128`, arbitrary-width integers,
`fin`, `ptr<AS>` for AS other than 0, a raw `gc<AS>`, an `exception`, a
`handler`, a `cont<A,B>`, a `thread<R,T>`, a `channel<T>`, async functions,
memory64, an unpinned world, and a preview1 fallback with V705, V706, V738, or
V730 as applicable. A module that requests the component profile in v1 is
emitted by the component backend; an unsupported component operation is
rejected with V706 or V730.

## 12. Relation to the v0 Wasm v1 emitter

The Wire v0 emitter is frozen. It reads one Wire v0 JSON module and writes
a Core Wasm binary with version 1. It emits exactly the type (1), function
(3), export (7), and code (10) sections. It emits no memory, table,
global, import, start, data, element, data-count, or custom section. It
emits only live functions: the roots are the exported functions, and the
live set is the closure of direct calls from those roots. Dead functions
are verified but not emitted. The function, export, and code order is
ascending ASCII name order. The type section contains one `(i32...)->i32`
type for each arity used by a live function, in ascending arity order.
Each call is a direct call to the final function index, including a
recursive call. Each instruction result is stored in an i32 local with
`local.set`; the function ends with `local.get <return>` and `end`. The
module exports exactly the names listed in the v0 Wire `exports` set,
each with the migrated signature. The emitter does not treat `main`
specially; the example module and the RPN producer happen to export
`main`. The v0 emitter emits no explicit trap instruction.

The v1 Core32 backend uses the following liveness and ordering rules; the root
set extends the v0 rule:

1. Only live functions are emitted. The roots are the exports and the
   entry, together with every address-taken function, every function that is
   the target of a table entry or a function reference, every function
   referenced by a kept global initializer, and every external registration
   root. A function that is not reachable from a root is verified but not
   emitted. The table entry set is a root set; a function reachable only
   through `call_indirect` is not dropped.
2. Names are sorted in ascending ASCII order for functions, exports, and
   code. The v1 type order generalizes the v0 arity order to the full
   signature order of section 2.
3. Direct calls use the final function index, and recursion is a direct
   call to the function's own index.
4. The function body is deterministic and contains no relocations.

The v1 Core32 backend differs from v0 in the following ways:

1. The entry export is `coda_entry` with `() -> i32`; a v0-compatible
   module exports the v0 export set, for example `main(i32) -> i32`. The
   v0 module is not a Wire v1 module and does not carry a target
   descriptor.
2. v1 supports memory, tables, globals, imports, data segments, checked
   memory, state-token erasure, explicit traps, and multiple results. v0
   supports none of these.
3. v1 supports `i64`, `f32`, `f64`, `i128`, `f16`, `f128`, arbitrary-width
   integers, `fin`, vectors and masks, slices, spans, owned spans, `vec`,
   tuples, handlers, continuations, thread and channel<T> handles, GC references,
   exception references, and aggregates through the physical mapping of
   section 3. v0 supports only i32 scalars.
4. v1 uses a dispatcher for arbitrary CFG; v0 has one block and no
   branches.
5. v1 uses the trap record and the entry protocol of this file; v0 has
   no trap record.
6. v1 requires `multi-value` for a function with more than one scalar
   result; v0 has one result.

A v0 module remains a valid Core Wasm module and can be executed by a
Wasm engine. The v1 backend does not change the v0 bytes, the v0 verifier,
the v0 P1 through P9 diagnostics, or the v0 session cache keys. The v1
Core32 profile and the v0 output compatibility profile are separate. A
module emitted under the v0 output compatibility profile is not a v1
Core32 module and does not use the v1 entry export, target descriptor,
memory profile, feature set, or export and ABI rules. The v1 backend must
not silently upgrade a v0 module to v1 semantics or silently downgrade a
v1 module to the v0 subset.

### 12.1 v0 output compatibility profile

The v0 output compatibility profile is the named profile `v0-compat`. It
is selected by an explicit caller option. A backend accepts `v0-compat`
only for a module migrated from a v0 module under the policy in
`../01-wire-v0/v0-to-v1-migration.md`; it does not accept an arbitrary v1
module. When `v0-compat` is requested, the backend must emit the frozen
v0 bytes exactly.

The profile contract is:

1. **Sections and order.** The header is `00 61 73 6d 01 00 00 00`. The
   module contains exactly the type (1), function (3), export (7), and
   code (10) sections, in that order. It contains no memory, table,
   global, import, start, data, element, data-count, or custom section.
2. **Type section.** One `(i32...)->i32` type for each arity used by a
   live function, in ascending arity order.
3. **Function section.** The type index of each live function, in
   ascending ASCII name order.
4. **Export section.** Every name in the v0 `exports` set, as name, kind
   0, and function index, in ascending ASCII name order. The export set is
   exactly the v0 `exports` set; `main` is not special.
5. **Code section.** One body for each live function, in ascending ASCII
   name order.
6. **Liveness.** The roots are the v0 exported functions. The live set is
   the closure of direct calls from those roots. Dead functions are
   verified but not emitted. A call from a dead function does not make its
   callee live.
7. **Function indices and calls.** Live functions are numbered from zero
   in ascending ASCII name order. A direct call uses the final function
   index after dead-function removal. A recursive call is a direct call to
   the function's own index.
8. **Local layout.** Parameters occupy locals `0..args-1`. The result of
   instruction `i` occupies local `args + i`. The Wire value index is used
   directly as the Wasm local index. Every instruction result receives
   `local.set` with its local index, even when the result is unused.
9. **Instruction encoding.** `const` is `0x41` plus the signed LEB128
   i32 literal. `add`, `sub`, and `mul` are `local.get` of the two
   operands followed by `0x6a`, `0x6b`, or `0x6c`. `call` is `local.get`
   for each argument in operand order followed by `0x10` and the final
   function index as LEB128.
10. **Body and return trailer.** A body is the body size as unsigned
    LEB128, the locals declaration (`0x00` when the instruction count is
    zero; otherwise `0x01`, the instruction count as LEB128, and `0x7f`),
    one encoding per instruction, `0x20`, the return value index as
    LEB128, and `0x0b`. No explicit trap instruction is emitted.
11. **Determinism.** The output is byte-deterministic for a fixed v0
    module. The profile does not depend on the v1 target descriptor,
    memory profile, or feature set.
12. **Cache key.** A `v0-compat` output entry is keyed by the profile
    identifier and version, the digest of the v0 module bytes, and the
    frozen v0 emitter identity defined by section 8 of
    `../01-wire-v0/normative-v0.md`. It is not the v1 Core32 cache key and
    is not the v0 session fragment cache key. A `v0-compat` entry must not
    be reused as a v1 Core32 entry, and a v1 Core32 entry must not be
    reused as a `v0-compat` entry.
13. **Validation.** The backend validates its output before publication;
    validation must not alter the bytes. A `v0-compat` output that fails
    Wasm validation is a failed migration, not a v0 error.

The profile preserves the v0 emitter's process contract: read one module,
write Wasm to stdout, emit the P line and exit 1 on v0 rejection, exit 0
on success, keep output private until exit zero, and keep standard error
empty.

## 13. V7xx diagnostics and limits

The Wasm backend reports the following conditions. The shared V7xx table
of [target-descriptor.md](target-descriptor.md) applies in addition.

| Condition | Code |
| --- | --- |
| The target triple is not in the closed table. | V700 |
| The endianness is not little. | V701 |
| The pointer width is not 32. | V702 |
| A target feature is unknown or not in the Wasm feature set. | V703 |
| A calling convention is not supported by the Wasm target. | V704 |
| A function, import, export, or entry signature is not representable in the `wasm` convention, an import or export uses `coda`, a multi-result function lacks `multi-value`, or the entry signature is wrong. | V705 |
| A required operation is unsupported, including a tail call without `tail-call`, a heap or arena allocation without an allocator import, a trace instruction without a trace import, an i128 atomic, an unsupported component operation, or an unsupported Preview 1 import. | V706 |
| An address space is not declared or is a native-only address space. | V707 |
| `stack_alignment` is not 16. | V708 |
| A linkage or visibility is not supported by Wasm. | V709 |
| A freestanding module has an import or an ambient service. | V710 |
| A construct requires a target feature the descriptor does not declare. | V711 |
| A target descriptor field is invalid or a Wasm profile is absent. | V712 |
| The Wasm profile is unknown or does not match the triple. | V713 |
| The object format is not `wasm`. | V714 |
| The relocation model is not allowed for the Wasm profile. | V715 |
| The code model is not `small`. | V716 |
| A symbol decoration violates the target ABI or collides. | V717 |
| The target ABI profile is inconsistent with the target, or the `coda.abi` record has a wrong internal ABI version, wire version, target descriptor digest, or ABI extension flags. | V718 |
| A layout does not match the target descriptor or exceeds the address space. | V719 |
| A dynamic import, export, loader, or relocation is not supported. | V722 |
| The unwinding model is not the profile value or an unwind operation is inconsistent with it. | V726 |
| The GC model is not the profile value or a GC operation is inconsistent with it. | V723 |
| The debug model is not the profile value or a debug section is inconsistent with it. | V736 |
| A feature variant, dispatch table, or feature check is invalid. | V725 |
| A component block is missing, malformed, or inconsistent with the WIT world. | V738 |
| A GC reference, root, barrier, stack map, or safepoint crosses a boundary illegally. | V728 |
| An exception crosses a `nounwind` boundary or an unwind table or landing pad is invalid. | V729 |
| A WIT world, Canonical ABI operation, borrow scope, handle, or component export is invalid. | V730 |
| A debug section changes the loadable image or is inconsistent with the debug model. | V731 |
| A link mixes feature variants without a guard or dispatch edge. | V732 |
| A dynamic symbol, import, export, interposition, or version is invalid. | V733 |
| An ABI extension record is missing, malformed, or differs from the consumer. | V735 |

The hard limits of the ledger apply. The Wasm-specific limits are:

| Limit | Value |
| --- | ---: |
| Encoded module size | 67,108,864 bytes |
| Pages per memory | 65,536 |
| Functions per module | 65,536 |
| Types per module | 65,536 |
| Imports per module | 65,536 |
| Exports per module | 65,536 |
| Table entries | 65,536 |
| Function parameters | 1,024 |
| Function results | 1,024 |
| Coda stack | 65,536 bytes |
| Default checked-memory record capacity | 4,096 |
| Default provenance capacity | 4,096 |
| Default initialization bitmap | 524,288 bytes |
| Flat parameters per canonical function | 16 |
| Flat results per canonical function | 1 |
| WIT type nesting depth | 64 |
| Constant data bytes | 16,777,216 |

A module that exceeds a limit is rejected with the corresponding V8xx
code. The backend must not truncate a length, a function index, a table
index, or a memory offset. A Wasm module that needs a section length or a
LEB128 encoding beyond the target's limit is rejected with V815.

## 14. Examples

### 14.1 Core32 scalar module

```text
fn @add(%a: i32, %b: i32) -> (i32) cc wasm effects { } inline normal {
  ^entry(%a: i32, %b: i32):
    %r = add i32 %a, %b
    return %r
}
```

The physical signature is `(i32, i32) -> i32`. The type section contains
one type `60 02 7f 7f 01 7f`. The function section contains one type index
0. The export section exports `coda_entry` as a function at index 0. The
code section contains one body with no locals, `local.get 0`, `local.get
1`, `i32.add`, `end`. The module has no memory, table, global, import, or
data section. It has one custom `coda.abi` section after the code section
carrying the 42-byte ABI version record.

### 14.2 Core32 checked load

```text
fn @load_i32(%s: state, %p: ptr<0>) -> (i32, state)
  cc wasm effects { read, trap } inline normal {
  ^entry(%s: state, %p: ptr<0>):
    %v, %s1 = load i32, %p, align 4, %s
    return %v, %s1
}
```

The physical signature is `(i32) -> i32`. The state lanes are erased. The
function declares `read` and `trap`; the `load` instruction's non-empty
Traps column contributes `trap` in addition to `read`. The module has
memory 0, a checked-memory state, and a trap record. The backend emits the
null, origin, bounds, alignment, permission, initialization, and decoding
checks that the verifier did not prove. A failed check writes the T-code
to `__coda_trap_code` and executes `unreachable`. The module declares
`mutable-globals` because it exports the mutable trap-code global.

### 14.3 Core32 stack allocation

```text
fn @local_buf(%s: state) -> (ptr<1>, state)
  cc wasm effects { alloc, trap } inline normal {
  ^entry(%s: state):
    %n = const i64 32
    %p, %s1 = alloc ptr<1>, %n, align 16, stack, %s
    return %p, %s1
}
```

The physical signature is `() -> i32`. The state lanes are erased. The
backend reads the `coda_stack_pointer` global, subtracts 32 bytes, aligns
to 16 bytes, checks `stack_limit`, stores the new pointer, and returns it.
A failed limit check traps with T19. The module has memory 0 and the Coda
stack region. The function declares `alloc` and `trap`.

### 14.4 WASI Preview 1 command

```text
import @fd_write : fn<cc wasm, effects { external, write, trap }, (i32, i32, i32, i32) -> (i32)>
import @proc_exit : fn<cc wasm, effects { external }, (i32) -> ()>
fn @coda_entry() -> (i32) cc wasm effects { } inline normal {
  ^entry():
    %z = const i32 0
    return %z
}
```

The module imports `wasi_snapshot_preview1.fd_write` and
`wasi_snapshot_preview1.proc_exit`. It exports the generated `_start`
wrapper and `memory`. The wrapper calls `coda_entry`; the entry returns
zero, so `_start` returns. If the entry returned a nonzero status, the
wrapper would call `proc_exit(status)`. The module may export additional
Coda functions and globals.

### 14.5 Component wrapper

For a WIT world that exports `add: func(a: s32, b: s32) -> s32`, the
component's core module defines a function with the canonical ABI
signature `(i32, i32) -> i32`. The component type section defines the WIT
function type. The component import and export sections name the WIT
function. The canonical section contains a `canon lift` for the core
function with the memory and realloc options. The component export section
exports the lifted function under `add`. The component does not export
memory. The v1 component backend emits this module with the WIT export,
canonical lift, memory, and realloc options. The component descriptor carries
the component block with the world, world version, world digest, and
Canonical ABI revision; the component identity is recorded in the descriptor,
checked interface kind 1, artifact kind 5, and the cache key.

### 14.6 v0 compatibility

A Wire v0 module with `exports: ["main"]` and a single function
`main(i32) -> i32` is emitted by the frozen v0 emitter as a Wasm module
with type `(i32) -> i32`, one function, one export `main`, and one code
body. This module happens to export `main`; the emitter exports whatever
the v0 `exports` array lists. The v1 Core32 profile would use
`coda_entry() -> i32` and a target descriptor; the v0 module has neither.
The v1 backend does not change the v0 bytes. The `v0-compat` profile of
section 12.1 keeps the v0 section order, the v0 export set, and the v0
local layout, and uses its own cache key.
