# Memory model

[← 08-pointers-03](08-pointers-03.md) · [Contents](README.md) · [09-memory-02 →](09-memory-02.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 1 of 3

This chapter continues in the following files.

- [09 · 4. Rules](09-memory-02.md)
- [09 · 6. Examples](09-memory-03.md)

Status: normative for Wire v1. This file fixes the memory model of Coda.
It uses the names, types, instructions, effects, trap codes, verifier
error codes, and target facts fixed by `../36-registry.md`. The wire
grammar and binary encoding are in `../17-wire.md`. The type
layout and equality rules are in `../03-types.md`. The state
token rules are in `state-tokens-and-linearity.md`. The instruction
reference is in `instructions-memory.md`. The effect and concurrency rules
are in `effects-and-concurrency.md`.

## 1. Scope

This file defines:

- what an address, an address space, a pointer, an origin, a generation,
  a live allocation, an initialized byte range, an access authority, a
  provenance fragment, an alignment, and a valid value are;
- how allocation, access, freeing, and invalidation change those facts;
- which operations are rejected by the verifier and which trap at run
  time;
- the treatment of globals, constant data, function code, thread-local
  storage, stack allocations, heap allocations, arena allocations, and
  externally established mappings;
- pointer arithmetic, pointer conversion, pointer provenance, and the
  integer round trip;
- the rule that Coda has no implicit poison.

Coda is source-language independent. Lyren ownership, borrowing, and
frontend linearity are not Coda types (ADR-035). A frontend lowers its
ownership and borrow obligations into Coda state discipline, checked
guards, and declared external assumptions. Coda verifies the resulting
runtime state and access authority.

## 2. Intuition

A numeric address identifies a location in a target address space. It
does not, by itself, authorize an access. A Coda pointer carries three
facts that are semantic and verifier-visible:

1. the address space and numeric address;
2. the allocation origin and generation to which the pointer belongs;
3. the authority and permitted range inherited from that origin.

Allocation creates a fresh origin even when the numeric address was used
by an earlier allocation. The earlier origin is dead and every pointer to
it is stale. A stale pointer does not become valid merely because the
address is now occupied by a new origin. Freeing an origin revokes its
authority and ends its lifetime.

Memory is byte-addressed and typed access is checked. A typed load checks
liveness, bounds by subtraction, alignment, permission, initialization,
and decoding before it yields a value. A typed store checks writable
authority, bounds, alignment, and encodability before it updates exactly
its footprint. A failed guard traps before any mutation. There is no
`undef`, `poison`, or `freeze` value. Padding is unspecified, but it is
not poison and it is not observable through language-level equality.

The model is a reference contract. An implementation may erase a check
only when it proves the check cannot fail. The reference interpreter
tracks the full abstract state; a compiled target may keep less
information, but it must preserve every observable trap and every
observable effect.

## 3. Formal model

### 3.1 Addresses, address spaces, and pointers

A target descriptor declares every address space used by the module. The
closed standard identifiers are:

| AS | Name | Meaning |
| ---: | --- | --- |
| 0 | `generic` | default address space |
| 1 | `stack` | stack-allocated storage |
| 2 | `heap` | heap-allocated storage |
| 3 | `global` | module globals |
| 4 | `function` | function code |
| 5 | `constant` | constant data |
| 6 | `thread_local` | thread-local storage |
| 7 | `device` | device or MMIO space |
| 8..255 | target-defined | declared by the target descriptor |

Address space 0 is always declared. Every other address space used by a
type, a global, a function, or a memory instruction must be declared by
the target descriptor. An undeclared address space is rejected with
V306 or V607. A declared address space whose target record does not
permit the requested operation is rejected with V607 or V706.

A pointer value has one of four forms:

- `null`: a distinguished null pointer in the declared address space. It
  has no origin, no range, and no authority. The v1 null representation
  is the all-zero bit pattern of the pointer width. A numeric value that
  is zero is therefore null; a non-zero numeric value is not null.
- `live(as, address, origin, generation, offset, extent, authority)`: a
  pointer into the live origin `origin` of generation `generation`, with
  byte offset `offset` inside `[0, extent]` and access authority
  `authority`. The numeric address is `base(origin) + offset`.
- `wild(as, address)`: a pointer formed from an integer that the verifier
  cannot relate to a live origin. It has no origin and no authority. A
  dereference of a wild pointer is rejected when the verifier can prove
  the condition, and otherwise traps with T8.
- `one-past(as, origin, generation, extent, authority)`: the special case
  `offset = extent` of a live pointer. It is a valid end marker and is not
  dereferenceable for a positive-width access.

The pointer type is `ptr<AS>`. A pointer whose static address space is
`AS` must address an origin in that address space, or an origin reachable
through a target-declared mapping for `AS`. A `ptr<0>` is generic: the
origin determines the concrete address space. A `ptr<AS>` with `AS != 0`
does not address an origin in another address space without an
`addrspacecast`.

### 3.2 Origins and generations

An origin is the identity of one allocation, mapping, global, function, or
constant object. An origin is created by exactly one of these events:

- a global declaration, created at module load with module lifetime;
- a constant data object, created at module load with module lifetime;
- a function, created at module load with module lifetime and execute
  authority;
- an `alloc` instruction of kind `heap`, `arena`, or `stack`;
- an external mapping established by a trusted import contract or a
  target platform boundary;
- a thread-local object created for a thread.

Each origin has a generation. The generation is a monotonically
increasing value assigned at origin creation. The pair `(origin,
generation)` identifies one lifetime. Address reuse creates a new origin
and a new generation even when the numeric address is identical. A
pointer's provenance records both the origin and the generation. A
pointer is valid only while its origin is live and its recorded
generation equals the origin's current generation.

An implementation may implement origin identity as an address and a
generation counter, as a hidden descriptor in a checked execution, or as
a static proof that erases the identity. An implementation must preserve
the distinction across integer round trips, inlining, separate
compilation, and linking. A successful round trip through a live origin
needs no global registry search; a round trip that cannot be proven must
be checked or rejected.

### 3.3 Liveness

An origin has one status:

| Status | Meaning |
| --- | --- |
| `live` | the origin exists and may be accessed within its authority |
| `freed` | `free` destroyed the origin |
| `returned` | the allocating function returned; a stack origin |
| `unmapped` | an external mapping was removed |
| `reset` | the owning arena or thread ended |
| `collected` | the garbage collector reclaimed a GC-managed origin |

A pointer is live when its origin is `live` and its generation matches.
A one-past pointer is live for bounds and end-marker checks but not for a
positive-width dereference. A null pointer and a wild pointer are not
live. A use of a stale pointer after `freed`, `returned`, `unmapped`, or
`reset` or `collected` is invalid. The runtime reports T8 for an invalid
origin, T4 for an out-of-bounds access, and T9 for a null dereference, in
the check order fixed in section 4.3.

Liveness is per origin, not per numeric address. Freeing an origin does
not make another origin at the same address live or dead. An allocator
may return the same numeric address for a new origin; the new origin is
live, the old origin is dead, and the two origins have different
identities and generations.

### 3.4 Initialized byte ranges

Each origin records a set `init` of initialized byte offsets in
`[0, size)`. The set is empty after `alloc`, after an arena reset, after
a stack return, after a thread ends, and after an external unmap.

- `store` of a value writes the value's memory footprint and marks every
  byte of that footprint initialized. Padding bytes of an aggregate are
  written with unspecified values and are marked initialized.
- `copy` requires every copied source byte to be initialized, copies the
  bytes, and marks the destination bytes initialized.
- `fill` marks the destination bytes initialized and sets the byte value.
- `load` of a scalar requires every byte of the scalar to be initialized.
- `load` of an aggregate requires every value byte of every live field,
  the active enum tag, and every live element to be initialized. Padding
  bytes are not required to be initialized.
- `free`, invalidation, arena reset, stack return, thread exit, and unmap
  discard the initialized set.
- A byte that is not in `init` is uninitialized. A read of an
  uninitialized value byte traps with T7. The verifier reports V610 when
  it can prove that a read may reach an uninitialized byte. In a module for
  Lyren it is the other way round: V610 stands for every read whose bytes are
  not proved initialized, and no such check runs (ADR-074).

Initialization facts are path-sensitive. At a control-flow join, a byte
is definitely initialized only when it is initialized on every incoming
path. At a concurrent merge, a byte is initialized when either
concurrent part initialized it. The state token rules in
`state-tokens-and-linearity.md` fix the join and merge operations.

### 3.5 Permissions and authority

An authority is a set of grants. A grant is a triple
`(origin, [lo, hi), atom)`, where `origin` is an origin identifier,
`[lo, hi)` is a half-open byte range within that origin, and `atom` is one
of the permission atoms. The state token carries the current grant set.
The allocation record carries the origin metadata and the initial grants.
A grant with the range `[0, size)` is the initial grant for an origin.
The permission atoms are:

| Atom | Meaning |
| --- | --- |
| `read` | the origin may be read |
| `write` | the origin may be written |
| `atomic` | the origin may be the target of an atomic operation |
| `volatile` | the origin may be accessed with the volatile attribute |
| `mmio` | the origin may be accessed as memory-mapped device storage |
| `execute` | the origin contains executable function code |

The initial authority is:

| Origin kind | Initial authority |
| --- | --- |
| `heap`, `arena`, `stack` | `read`, `write`, `atomic`, `volatile` |
| mutable `global` | `read`, `write`, `atomic`, `volatile` |
| `constant` global and constant data | `read` |
| function code | `execute` |
| `thread_local` | `read`, `write`, `atomic`, `volatile` |
| `gc` | `read`, `write`, `atomic`, `volatile` |
| external mapping | the authority declared by the external contract |
| device mapping | `mmio`, the access direction, and any further authority granted by the device contract |

The initial grants cover the whole origin range `[0, size)` for each atom
in the initial authority. The first row above applies to `heap`, `arena`,
and `stack`. A device contract that declares volatile accesses grants
`volatile` in addition to `mmio`. The memory profile's `allow_atomics` and
`allow_volatile` flags still control whether the `atomic` and `volatile`
effects are permitted; the initial grant does not replace the profile
check.

A `gc` origin has no owner capability; its lifetime is managed by the
collector. A `thread_local` origin is owned by its thread and is
invalidated at thread exit. A thread-private origin (stack or
`thread_local`) is not accessible from another thread unless the target and
profile explicitly permit it. A `heap`, `arena`, `gc`, `global`, or
`external` origin may be shared between threads subject to the memory
profile and the happens-before rules.

A pointer records the permission atoms inherited from its origin at
creation. It may not hold more authority than the origin currently grants.
The state grant set is the authority the current path actually holds. An
access requires the pointer to hold the atom and the state to hold a grant
`(origin, [lo, hi), atom)` that covers every accessed byte. No v1
instruction widens pointer authority. `load` of a pointer preserves the
authority stored in the pointer. `bitcast`, `addrspacecast`, `ptr_add`,
`ptr_sub`, and block parameters preserve authority. `inttoptr` of an
integer that is not related to a live origin produces a wild pointer with
empty authority.

An access requires authority as follows:

| Operation | Required authority |
| --- | --- |
| `load` | `read` |
| `store` | `write` |
| `copy` source | `read` |
| `copy` destination | `write` |
| `fill` destination | `write` |
| `atomic_load` | `read`, `atomic` |
| `atomic_store` | `write`, `atomic` |
| `atomic_rmw` | `read`, `write`, `atomic` |
| `cmpxchg` | `read`, `write`, `atomic` |
| `free` | `write` over the full extent and owner capability |
| `call_indirect` | `execute` on the code origin |
| volatile access | the access authority plus `volatile` |
| MMIO access | the access authority plus `mmio` and address space 7 |

The state token carries the current grant set. `free` and invalidation
revoke every grant for the origin. A `state_split` partitions the
`write`, `atomic`, `volatile`, and `mmio` grants of the input state
according to the two certified ranges; for each such grant, the first
result state receives the part that intersects the first certified range
and the second result state receives the remainder, so the two parts are
disjoint and their union is the original grant. It may duplicate `read`
grants because concurrent reads do not conflict. A `state_split_sync` keeps the
input grants in both result states under the declared protocol, which is
the justification for overlapping access. A `state_merge` of the two
results of a matching split or sync produces the union of the two grant
sets; identical grants are merged idempotently. A control-flow join (a
branch, switch, or block-parameter join) intersects the grant sets of the
incoming edges. Neither a merge nor a join can mint authority. A
`state_merge` whose inputs contain overlapping grants that are not the
same grant is rejected by the verifier with V606 and traps with T15 if
reached at run time. A `state_split` has no runtime trap; its certificate
is a static proof.

Authority is not object ownership. Coda records an owner capability for
`free`, because `free` must consume the matching allocation owner. The
owner capability is a property of the allocation, not a permission atom
and not a state grant. It is carried by the pointer returned by `alloc`
with offset 0 and full extent. A full copy of that pointer preserves the
pointer value and its provenance descriptor, and the owner check accepts
the copy as the owner of the same allocation; the capability still
belongs to the allocation and is consumed by the first free. A partial or
narrowed copy is not the owner. Coda does not enforce a source-language
borrow checker, a move checker, or a destructor schedule. Those are
frontend obligations lowered into Coda checks and effects.

### 3.6 Provenance

Provenance is the origin, generation, offset, extent, and authority
associated with a pointer. It is verifier state and runtime state in the
reference interpreter. It is not a field of the `ptr<AS>` type.

- `addr_of @global` produces a pointer to the static origin of the
  global with offset 0 and the global's authority.
- `addr_of @function` produces a function reference with a code origin
  and execute authority. A function reference may be bitcast to `ptr<AS>`
  only when the target declares the function address-space mapping.
- `ptr_add` and `ptr_sub` preserve origin, generation, and authority and
  change the offset. They check the signed offset for overflow and check
  `0 <= offset + delta <= extent`.
- `ptr_diff` requires two pointers with the same live origin and
  generation. It returns the signed difference of their offsets. Two
  pointers with different origins, different generations, or a dead
  origin trap with T8.
- `ptrtoint` yields the numeric address. The verifier may record a
  `derived_from` fact for the integer. The runtime integer carries no
  provenance tag.
- `inttoptr` yields a pointer with the numeric address. If the verifier
  proves that the integer is derived from a live pointer, the result
  inherits that provenance. Otherwise the result is wild. A dereference
  of a wild pointer requires a checked origin established by a declared
  external contract; otherwise the verifier rejects it with V613 and a
  runtime check traps with T8.
- An adapter that lowers [`map_address`](https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/.x/spec/23-provenance.md)
  of Lyren calls the function once and preserves its effects and its failure.
  A round trip through `ptrtoint` and `inttoptr` does not make them disappear.
- `bitcast` between pointer types of the same address space is the
  identity and preserves provenance. `bitcast` between a function
  reference and a pointer preserves the code origin only when the target
  declares the mapping.
- `addrspacecast` changes the static address space. The target must
  declare the cast. The origin, generation, offset, and authority are
  preserved. A target that cannot map the origin into the destination
  address space traps with T8. The verifier reports V617 or V707.

Provenance fragments are stored with pointer-typed memory. A typed
`store` of a pointer writes a complete provenance descriptor for the
pointer cell. A `copy` that covers a complete pointer cell preserves the
descriptor. A `copy` that splits, misaligns, or partially overwrites a
pointer cell leaves the destination bytes initialized but the pointer
cell fragmented; a later pointer load traps with T8. A `fill` clears the
provenance of the filled range; a later pointer load from that range
traps with T8. A typed `store` of a non-pointer value clears the
provenance of its footprint. Padding bytes carry no provenance. A typed
load of a pointer requires every byte of the pointer cell initialized and
exactly one complete provenance descriptor.

### 3.7 Alignment

The natural alignment of each type is fixed by the ledger:

| Type | Size (bytes) | Alignment (bytes) |
| --- | ---: | ---: |
| `i1`, `bool`, `i8` | 1 | 1 |
| `i16`, `f16` | 2 | 2 |
| `i32`, `f32` | 4 | 4 |
| `i64`, `f64` | 8 | 8 |
| `i128` | 16 | 16 |
| `ptr<AS>`, `fn<...>` | target pointer width | target pointer alignment |
| `struct` | layout-defined | maximum field alignment |
| `enum` | layout-defined | maximum variant alignment |
| `array N T` | `N * size(T)` rounded to alignment | `align(T)` |
| empty struct, `array 0 T` | 0 | 1 |
| `unit` | 0 | 1 |

An alignment literal is a positive power of two. The verifier checks:

- `alloc` alignment is a power of two, at least 1, and no greater than
  the target's maximum alignment; otherwise V308.
- `load`, `store`, `atomic_load`, `atomic_store`, `atomic_rmw`, and
  `cmpxchg` alignment is a power of two and at least the natural
  alignment of the accessed type; otherwise V608.
- an atomic access alignment is also at least the target atomic
  alignment for the access width; otherwise V620 or V608.
- `copy` and `fill` alignment is a power of two and at least 1;
  otherwise V608.
- the target's maximum alignment is respected; otherwise V308.

At run time, the effective address must be a multiple of the declared
alignment. A misaligned access traps with T5. There is no unaligned
access mode in v1. An access whose declared alignment is smaller than
the natural alignment is rejected by the verifier rather than checked at
run time.

### 3.8 Validity

A value is valid when it belongs to the valid value set of its type:

- `i1` and `bool`: the byte is 0 or 1;
- `i8`, `i16`, `i32`, `i64`, `i128`: every bit pattern;
- `f16`, `f32`, `f64`: every bit pattern, including every NaN payload;
- `ptr<AS>`: null, a live-origin pointer with a complete provenance
  descriptor, or a one-past pointer; a wild pointer is not valid for a
  dereference;
- `fn<...>`: a live code origin with a matching signature;
- `struct`: every field is valid and every value byte is initialized;
- `enum`: the tag is a declared variant and the active variant's payload
  is valid and initialized;
- `array N T`: every element is valid and initialized;
- `unit`: the unique unit value;
- `never`: no value;
- `state`, `cert`, and the linear handle types `region<@r>`, `future<R, T>`,
  `task<R, T>`, `thread<R, T>`, `cont<A, B>`, `handler<H>`, and
  `handler_scope`: no memory representation and no memory value.

A typed load decodes bytes according to the target's byte order and the
type layout. An invalid representation traps with T13, except:

- an enum tag that is not a declared variant traps with T12;
- a pointer whose origin is not live or whose generation does not match
  traps with T8;
- a null pointer dereference traps with T9.

A typed store requires the value to be encodable in the destination
type. An unencodable value traps with T13 before any mutation. Padding
bytes are written with unspecified values. Two values of the same type
are equal when their value bytes are equal; padding is not part of the
value and is not observable through language-level equality.

### 3.9 Memory state

The memory-relevant part of the abstract state token is:

```
MemoryState = {
  allocations: map OriginId -> Allocation,
  authority: set Grant,  // Grant = (OriginId, ByteRange, Permission)
  initialized: map OriginId -> set ByteOffset,
  provenance: map (OriginId, ByteOffset) -> ProvenanceFragment,
  arenas: map ArenaId -> ArenaContext,
  thread_events: event sequence,
  external_trace: set of trace prefixes
}
```

`Allocation` contains origin, generation, address space, base address,
size, alignment, kind, status, initial grants, initialized bytes,
provenance fragments, owner pointer, and optional arena or thread
identity. The complete state also contains frames, control position, and
effect order; those are defined in `state-tokens-and-linearity.md` and
`effects-and-concurrency.md`.
