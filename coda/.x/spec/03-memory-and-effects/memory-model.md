# Memory model

Status: normative for Wire v1. This file fixes the memory model of Coda.
It uses the names, types, instructions, effects, trap codes, verifier
error codes, and target facts fixed by `../MASTER-LEDGER.md`. The wire
grammar and binary encoding are in `../02-ir-v1/wire-format.md`. The type
layout and equality rules are in `../02-ir-v1/type-system.md`. The state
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
  it can prove that a read may reach an uninitialized byte.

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

## 4. Rules

### 4.1 No implicit poison

Coda has no `undef`, `poison`, or `freeze`. Every operation is total in
its declared domain or has an explicit trap. An operation whose
precondition is not proven must have a checked guard or a declared
external assumption. An invalid operation never gives an optimizer
arbitrary behavior. A trap is terminal, occurs before the mutation of
the trapping instruction, and preserves every earlier observable event.
A trap is not an assumption of unreachability. A speculative load or
store that could observe an invalid address, an uninitialized byte, or a
volatile or device event is not allowed. The optimizer must preserve the
checks that are still required after its transformation.

### 4.2 Allocation kinds and lifetimes

| Kind | Created by | Lifetime ends | `free` |
| --- | --- | --- | --- |
| `global` | module global declaration | module unload | rejected |
| `constant` | constant data or `constant` global | module unload | rejected |
| `function` | function declaration | module unload | rejected |
| `thread_local` | thread-local declaration or target allocation | thread exit | rejected |
| `stack` | `alloc kind stack` | return of the allocating function | rejected |
| `heap` | `alloc kind heap` | `free` | required |
| `arena` | `alloc kind arena` | `free` of the object or arena reset | required for the object |
| `gc` | `gc_alloc` | collector reclaims the unreachable origin | rejected |
| `external` | trusted import or platform mapping | unmap or contract end | per external contract |

A global has a static origin. Its address is produced by `addr_of`. Its
initializer is a constant expression. A `constant` global is read-only
after initialization. A mutable global is read and write during module
lifetime. A global has an alignment from its declaration or the natural
alignment of its type. Its value bytes are initialized at module load;
padding bytes are unspecified. A global is never freed.

A stack allocation is created by `alloc kind stack`. Its lifetime ends at
the return of the function that executed the `alloc`, including a return
through `return`, `trap`, `unreachable`, or `diverge`. The state at the
return invalidates every stack origin of that function. A stack
allocation cannot be freed; a `free` of a stack origin is rejected with
V615 and traps with T11 if reached. A pointer to a stack origin that
escapes the function is stale after the return. The verifier rejects a
provable escape with V613; a runtime use traps with T8. Stack allocation
size and alignment are bounded by the target stack and by any resource
contract `max_stack_bytes`; exhaustion traps with T19 or T18.

Because a stack origin lives until the allocating function returns, a
frontend that needs a lexical lifetime shorter than the allocating
function must outline the scope as its own function, so that the return
ends the origin, or lower the allocation to `heap` or `arena` and emit an
explicit `free` at the end of the lexical scope. Coda has no instruction
that ends a stack origin at a lexical scope boundary.

A heap allocation is created by `alloc kind heap`. It remains live until
`free` consumes its owner. The allocation's owner is the pointer returned
by `alloc`, with offset 0 and full extent. A derived pointer with a
non-zero offset, a narrowed authority, or a different origin is not the
owner. `free` of a non-owner is invalid. A heap allocation that is never
freed is a leak, not an invalid operation. The reference interpreter
reports reachable retained owners and unreachable allocations separately.
A resource contract may require a bound on allocation calls or bytes; an
unmet bound is a resource failure, not a memory trap.

A recoverable allocation failure is not a property of core `alloc`:
`alloc` traps with T2 or T18 and never returns a failure value. A frontend
that must catch an allocation failure uses `alloc_try`, which returns a
pointer, a success flag, and the state and does not trap T18, or lowers the
allocation to an imported external allocator whose contract returns a
pointer and a status. The `fail` control effect and the `try` instruction
carry the source failure value; a source `fail oom` is never lowered to a
Coda trap. The import has the `external` effect and its own resource and
failure contract.

Core `alloc` requires a positive size. A frontend that must allocate a
zero-sized value lowers it to a static origin or to a dummy non-zero
allocation; the core allocation does not accept size 0.

An arena allocation is created by `alloc kind arena`. It consumes
capacity from the arena context recorded in the state. The arena provider
is an external contract: the state tracks the arena context, the base
region, the capacity, the current offset, and the set of arena origins.
Coda has no core instruction to create, select, or reset an arena context;
those operations are established and performed by the external runtime
under an `external` contract. An arena reset is an external runtime call
with the `external` effect and an explicit cleanup path; the contract
declares which arena context is reset and that the runtime invalidates
its origins. The verifier checks the contract declaration and records the
assumption; it does not prove the runtime's reset implementation. `free`
of an arena origin releases the object. An arena reset invalidates every
origin of that arena and discards their initialized bytes and
provenance. An arena allocation beyond capacity traps with T18. The
target descriptor may restrict which address spaces support arena
allocations; an unsupported combination is rejected with V607 or V706.
A bump arena need not rewind on reset; a reset always invalidates old
origins even when the bump pointer returns to its initial value.

An external origin is established by a trusted import contract or a
platform mapping. The contract declares the address space, size,
alignment, authority, lifetime, and release duty. The verifier checks
that the declaration is well formed; it does not prove that the foreign
implementation honors it. A violation voids the guarantee at that
boundary. An unmapped external origin is invalidated; pointers to it
trap with T8. A device mapping additionally carries `mmio` authority and
the device contract's access width, direction, and ordering.

### 4.3 Access rules and check order

A memory instruction consumes the incoming state token, performs its
checks, and produces the successor state token. The runtime checks are
performed in the following order. The verifier rejects a program when it
can prove that a check fails; the runtime reports the first failing
check when the condition is not proven.

For `load`:

1. The pointer is not null (T9) and has a live origin with a matching
   generation (T8). The address space is declared and legal for the
   access (V607, T6).
2. The byte range `[offset, offset + width)` is inside the origin. The
   check uses subtraction: first require `offset <= size`, then require
   `width <= size - offset`. A one-past pointer has `offset = size` and
   is legal only for a zero-width access or as an end marker. A
   positive-width access at or beyond the end traps with T4.
3. The effective address is a multiple of the declared alignment (T5).
4. The pointer and origin hold the required `read` authority (T6).
5. Every value byte is initialized (T7). Padding bytes are not required.
6. The bytes decode to a valid value (T12 for an invalid enum tag, T13
   for another invalid representation, T8 for invalid pointer
   provenance).

For `store`:

1. The pointer is not null (T9) and has a live origin with a matching
   generation (T8). The address space is declared and legal (V607, T6).
2. The range check uses subtraction and traps with T4 on failure.
3. The effective address is aligned to the declared alignment (T5).
4. The pointer and origin hold the required `write` authority (T6).
5. The value is encodable in the destination type (T13).
6. The store writes exactly its footprint, marks every written byte
   initialized, and records the provenance of every pointer cell it
   writes.

For `copy`:

1. The destination and source pointers are not null (T9) and have live
   origins with matching generations (T8). Both address spaces are
   declared and legal (V607, T6).
2. Both ranges pass the subtraction bounds check (T4).
3. Both pointers satisfy the declared alignment (T5).
4. The source holds `read` authority and the destination holds `write`
   authority (T6).
5. Every copied source byte is initialized (T7).
6. If the overlap literal is false and the two ranges overlap, trap with
   T21 before any mutation. If the overlap literal is true, the source
   bytes are snapshotted before the destination is written.
7. The destination bytes become initialized and the source provenance
   fragments are copied.

For `fill`:

1. The destination pointer is not null (T9) and has a live origin with a
   matching generation (T8). The address space is declared and legal
   (V607, T6).
2. The range passes the subtraction bounds check (T4).
3. The pointer satisfies the declared alignment (T5).
4. The destination holds `write` authority (T6).
5. The destination bytes become initialized, their value becomes the
   fill byte, and their provenance is cleared.

For `free`:

1. The pointer is not null (T11) and has a live origin with a matching
   generation (T8).
2. The origin is not already freed (T10). The origin kind is `heap` or
   `arena`; a `stack`, `global`, `constant`, `function`, `thread_local`,
   or `external` origin is not freeable (T11). A thread-local origin is
   released by thread exit.
3. The pointer is the owner: offset 0, full extent, and the owner
   capability of the allocation (T11).
4. The origin holds a `write` grant covering the full extent of the
   allocation (T6).
5. The origin becomes freed, its authority is revoked, and its
   initialized bytes and provenance are discarded.

`free` has no separate permission atom. It requires the `write` atom and
the owner capability; the interpreter's grant set uses only the six
permission atoms `read`, `write`, `atomic`, `volatile`, `mmio`, and
`execute`.

For an atomic instruction, the checks are the checks of the corresponding
ordinary access plus the atomic rules: the type is one of the atomic
types, the ordering is legal for the instruction, the pointer holds the
`atomic` authority, the alignment meets the target atomic alignment, and
the operation is legal for the type. The ordering and type rules are in
`effects-and-concurrency.md`. A failed atomic check traps with T14, T5,
T6, T8, T9, or T4 as appropriate. A comparison failure in `cmpxchg` is not
a trap; it returns the old value and a false success flag.

### 4.4 Pointer arithmetic and provenance

`ptr_add` and `ptr_sub` take a pointer and a signed `i64` byte offset.
The operation:

- requires a live origin and a matching generation; a null or wild
  pointer has no live origin and traps with T4 (the verifier reports
  V613 when it can prove the condition);
- computes `new_offset = offset + delta` using signed arithmetic and
  checks for overflow; overflow traps with T2;
- checks `0 <= new_offset <= extent`; failure traps with T4;
- returns a pointer with the same origin, generation, and authority and
  the new offset.

The one-past offset `new_offset = extent` is a valid result. It is a
valid end marker and can be compared with `icmp eq` and `icmp ne`. A
positive-width load, store, atomic access, copy, or fill at a one-past
pointer traps with T4. A zero-width access at a one-past pointer is legal
when the pointer has a live origin. `ptr_diff` requires the same live
origin and generation; it returns the signed difference of the offsets.
A pointer to a different origin, a different generation, or a dead
origin traps with T8.

Pointer comparison uses `icmp eq` and `icmp ne` only. An ordering
comparison on pointers is rejected with V507. Two pointers compare equal
when their address spaces and numeric addresses are equal. Equal numeric
addresses do not imply equal provenance, equal authority, or equal
liveness. A pointer from an earlier generation compares equal in numeric
address to a pointer from a later generation, but the earlier pointer is
stale and its dereference traps with T8.

### 4.5 Uninitialized, out-of-bounds, null, double-free, and invalid-free

The following table summarizes the required behavior. The verifier code
is reported when the condition is statically provable; the trap code is
reported when the condition is reached at run time.

| Condition | Verifier | Trap |
| --- | --- | --- |
| read of an uninitialized value byte | V610 | T7 |
| access outside the live allocation | V611 | T4 |
| positive-width access at a one-past pointer | V611 | T4 |
| null dereference | V613 | T9 |
| free of a null pointer | V615 | T11 |
| free of an already-freed origin | V614 | T10 |
| free of an interior pointer or non-owner | V615 | T11 |
| free of a stack, global, constant, function, thread_local, or external origin | V615 | T11 |
| use of a stale pointer after free or invalidation | V613 | T8 |
| access with missing authority | V612 | T6 |
| access with insufficient alignment | V608 | T5 |
| access to an undeclared or illegal address space | V607 | T6 |
| invalid pointer conversion | V617 | T8 |
| invalid enum tag | V517 | T12 |
| unencodable store value or invalid representation | V505 or V609 | T13 |
| copy with false overlap on overlapping ranges | V622 | T21 |
| allocation size or offset overflow | V616 | T2 |
| allocation resource exhaustion | V815 | T18 |
| stack limit exceeded | V708 or V815 | T19 |
| invalid atomic ordering, type, or operation | V619, V620, or V621 | T14 |
| invalid volatile or MMIO attribute | V618 | T16 |
| invalid state token use at run time (not a `state_split` certificate check) | V603, V604, or V605 | T23 |

An out-of-bounds check uses subtraction, not addition. The implementation
must not compute `offset + width` in a way that can wrap. It checks
`offset <= size` and then `width <= size - offset`. A width of zero is
allowed at any offset in `[0, size]` that has a live origin. A positive
width at `offset = size` traps with T4.

A null pointer is not a live origin. Dereferencing it traps with T9.
Freeing it traps with T11. Pointer arithmetic on it has no live
allocation to bound the result and traps with T4; the verifier reports
V613 when it can prove the operand is null. `ptr_diff` on a null pointer
traps with T8. An `inttoptr` of the zero integer produces null. An
`inttoptr` of a non-zero integer produces a wild pointer unless the
verifier proves a derived-from fact.

Double free is a free of an origin whose status is already `freed`.
Invalid free is a free of a pointer that is not the owner of a live
freeable origin. The two conditions are distinct: a second free of the
same owner is T10, while a free of an interior pointer, a different
origin, or a non-freeable origin is T11.

### 4.6 Address spaces and conversion

The target descriptor defines the pointer width, byte order, legal
operations, and address-space mapping of every declared address space.
The verifier checks that every address space used by a pointer type, a
global, a function, or a memory instruction is declared. The following
rules apply:

- Address space 0 is generic. A generic pointer's origin determines the
  concrete address space. A generic pointer may not be dereferenced in an
  address space that the target does not allow for the origin.
- Address space 1 is stack. A stack origin is created by `alloc kind
  stack`. A pointer to it is valid only within the allocating function's
  dynamic extent.
- Address space 2 is heap. A heap origin is created by `alloc kind
  heap`. Its lifetime ends at `free`.
- Address space 3 is global. Module globals have static origins. A
  mutable global has `read` and `write`; a `constant` global has `read`
  only. A write to a `constant` global traps with T6 and is rejected with
  V612.
- Address space 4 is function. Function code has `execute` authority.
  A write to function code is rejected with V612. A read of function
  code is allowed only when the target declares the read operation.
- Address space 5 is constant. Constant data has `read` authority. A
  write is rejected with V612.
- Address space 6 is thread-local. A thread-local origin has the
  lifetime of its thread. An access from another thread requires the
  target and memory profile to permit it; otherwise the verifier rejects
  V607 and the runtime traps with T6.
- Address space 7 is device. An access requires the `mmio` attribute,
  the `mmio` authority, the memory profile's `allow_mmio`, and a target
  device contract. An ordinary RAM pointer with the same numeric address
  is not a substitute for a device mapping. A device access in an address space the profile does not allow is rejected with V607; when the address space is allowed, a missing required attribute is rejected with V618.
- Address spaces 8..255 are target-defined. The target descriptor
  declares their legal operations and their conversion rules.

`ptrtoint` requires the pointer width to equal the integer width; the
verifier rejects a mismatch with V617. `inttoptr` requires the same
width equality and produces a wild pointer unless provenance is proven.
`addrspacecast` requires both address spaces to be declared and the
target to allow the cast; otherwise V617 or V707. A `bitcast` between
pointer types of different address spaces is rejected. A `bitcast`
between a function reference and a pointer requires the target to
declare the function address-space mapping; otherwise V519 or V617.

### 4.7 Padding and aggregates

A struct is laid out in declaration order with each field at the next
multiple of its alignment. The struct alignment is the maximum field
alignment. The size is rounded up to the struct alignment. An enum is a
tag followed by a payload union whose size and alignment are the maximum
of its variants. An array has `N` elements at the element stride. These
layout rules are fixed by the type-system file.

Padding bytes are unspecified. They are not poison. They are not
observable through language-level equality because Coda has no aggregate
equality instruction. A typed store of an aggregate writes the value
bytes and the padding bytes of the footprint with unspecified padding
values. A typed load of an aggregate requires the value bytes and the
active variant's bytes to be initialized; it does not require padding to
be initialized. A byte `copy` of an aggregate requires every copied byte
to be initialized, including padding. A frontend that needs to copy an
aggregate whose padding may be uninitialized must initialize the padding,
copy field by field, or use a checked representation operation that
establishes the padding. This is a lowering obligation for the adapter; a
byte `copy` of a partially initialized aggregate is rejected or traps with
T7. A `fill` over a struct initializes the bytes but
destroys pointer provenance; a later pointer load traps with T8.

An enum value is valid only when its tag names a declared variant and
the active variant's payload is valid. `enum_payload` traps with T12
when the current tag is not the requested variant. A typed store of an
enum value with an invalid tag is unencodable and traps with T13 before
mutation. A load of an enum with an invalid tag traps with T12.

### 4.8 Free and invalidation

`free` consumes the owner of a live heap or arena origin. The owner is
the pointer returned by `alloc` with offset 0 and full extent. A derived
pointer is not an owner. The free operation:

- checks that the pointer is not null, that the origin is live, that the
  generation matches, and that the origin is not already freed;
- checks that the origin kind is `heap` or `arena`;
- checks that the pointer is the owner;
- checks `write` authority;
- marks the origin `freed`, revokes every authority, and discards the
  initialized bytes and provenance.

A second free of the same origin is T10. A free of an interior pointer,
a pointer to a different origin, or a non-freeable origin is T11. A
runtime that cannot distinguish a double free from an invalid free must
report the first failing check in the order of section 4.3.

Invalidation is the same transition without an explicit `free`
instruction. Arena reset invalidates every origin of the arena. A stack
return invalidates every stack origin of the returning function. Thread
exit invalidates every thread-local origin of the thread. An external
unmap invalidates the mapped origin. Invalidation revokes authority and
discards initialized bytes and provenance. It does not change the numeric
addresses of later origins. A later origin at the same address is a new
origin with a new generation.

### 4.9 Garbage-collected origins

A GC-managed origin is created by `gc_alloc` with the kind `gc`. Its
initial authority is `read`, `write`, `atomic`, and `volatile`; it has no
owner capability. Its lifetime ends when the collector reclaims it, not at
`free`. A `free` of a GC origin is rejected with V615 and traps with T11.

A GC reference has the type `gc<AS>`. It is a pointer-like value with an
origin, generation, offset, extent, and authority, but it is shared and
non-linear. A GC reference cannot be converted to or from an integer;
`ptrtoint` and `inttoptr` on a GC reference are V617. This permits a moving
collector. `ptr_add` and `ptr_sub` on a GC reference preserve the GC origin
and are allowed within the object. `load`, `store`, `copy`, and `fill`
accept a `gc<AS>` reference where a `ptr<AS>` is expected.

A GC reference is valid while its origin is `live`. A reference to a
`collected` origin traps with T8. A correct program has no such reference
because every live reference is a root or reachable from a root.

The collector's roots are the module globals of GC type, the stack slots
marked with `gc_root`, the live SSA values of GC type at a safepoint, the
channel buffers that hold GC references, the exception objects that hold GC
references, and the thread-local instances that hold GC references. A
thread exit unroots its stack and thread-local roots. A collection requires
all threads to reach a safepoint or be stopped.

A store of a GC reference into a GC origin requires a `gc_barrier` in the
same block with no intervening safepoint. The barrier records the edge for
the collector. A barrier on a non-GC origin traps with T30. The state token
orders the store and the barrier; the collector observes the barrier edges
at a safepoint.

### 4.10 Thread-local storage and per-thread ownership

Address space 6 is thread-local. A `thread_local` declaration creates one
origin per thread at thread start with thread lifetime and the initial
authority `read`, `write`, `atomic`, and `volatile`. A TLS access from a
thread other than the owner is rejected with V607 and traps with T6. A
thread exit invalidates its thread-local origins; a pointer to an
invalidated TLS origin traps with T8. A thread-local origin is not
freeable; `free` is V615 and traps with T11.

Each thread has its own state token, stack, thread-local origins, and
handler stack. A stack origin has the lifetime of its thread's frame. A
heap, arena, GC, global, or external origin may be shared between threads
subject to the memory profile and the happens-before rules. A
thread-private origin (stack or thread-local) is not accessible from
another thread unless the target and profile explicitly permit it.

An origin may carry a thread affinity. A heap or arena origin can be
transferred to another thread by the thread arguments of `thread_spawn`;
the child becomes the owner for the purposes of the state. A pointer to a
parent-local origin passed to a detached child is rejected with V636. The
reference interpreter reports a use of an invalidated parent-local origin.

### 4.11 Exception objects and unwinding

An exception object is owned by the unwinding runtime, not by a user
allocation. It has a tag, a payload, and a runtime header. Its lifetime is
the dynamic extent of the handler that catches it. A `throw` creates the
object and transfers the payload's ownership to it; a handler that catches
it receives an opaque `exception` handle. After the handler returns or
resumes the unwind, the handle is invalid; a use is V639 or traps with
T29.

When a frame is unwound, its landing pad runs before its stack origins are
invalidated. The pad receives the state at the throw point. After the pad
returns or resumes the unwind, the frame's stack origins are invalidated
and its initialized bytes and provenance are discarded. An exception thrown
in cleanup replaces the original exception and unwinds from the cleanup.
Unwinding does not cross an unprepared external frame.

### 4.12 State regions and dynamic origins

A region token `region<@r>` is a linear state token restricted to the
region's origins. The global state token and the region token partition the
authority grant set: a region token carries the grants for its origins and
the global state carries the rest. A memory instruction's state operand may
be `state` or `region<@r>`; the verifier checks the accessed origin against
the grants of the consumed token. A region token cannot be stored in
memory, captured by a future, or passed to another thread.

A `dynamic_resolve` result is an external origin whose signature and
lifetime are declared by the loader contract. `dynamic_unload` invalidates
the library's origins; a pointer to an unloaded origin traps with T8. A
dynamic symbol resolution does not create a GC origin.

## 5. Verifier error codes

The following V-codes are normative for this file. They are emitted by
the v1 verifier and are distinct from runtime trap codes.

| Code | Name | Condition |
| --- | --- | --- |
| V306 | `invalid_address_space` | an address space is not declared |
| V308 | `invalid_alignment` | an alignment literal is not a power of two or exceeds the target limit |
| V310 | `invalid_linear_type_placement` | `state`, `cert`, or a linear handle appears in an aggregate, global, or memory value |
| V316 | `invalid_effect_set` | an effect set contains an unknown or inconsistent token |
| V317 | `invalid_memory_ordering` | a memory ordering is not in the closed set |
| V505 | `invalid_constant` | a constant does not fit its type or is malformed |
| V506 | `invalid_conversion` | a conversion pair is not allowed |
| V507 | `invalid_comparison_predicate` | a pointer ordering comparison is used |
| V516 | `invalid_aggregate_field_or_index` | a field, variant, or array index is invalid |
| V517 | `invalid_enum_variant` | an enum variant does not exist |
| V600 | `missing_state_operand` | an effectful instruction lacks its state operand |
| V601 | `unexpected_state_operand` | a state operand appears where none is allowed |
| V602 | `state_type_mismatch` | a state operand or result is not `state` |
| V603 | `state_linearity_violation` | a linear value is not used exactly once on a path |
| V604 | `state_used_twice` | a linear value is used twice on one path |
| V605 | `state_missing_on_path` | a path reaches a terminator without consuming its state |
| V606 | `invalid_state_split_merge` | a split or merge operand or result is malformed, including an overlapping non-identical grant at a merge and a certificate use outside the same-block split |
| V607 | `invalid_address_space_access` | an access address space is not declared or not allowed |
| V608 | `invalid_access_alignment` | an access alignment is invalid or too small |
| V609 | `invalid_access_type` | a load or store type is not memory-storable |
| V610 | `uninitialized_access` | an access may read an uninitialized value byte |
| V611 | `out_of_bounds_access` | an access may be outside the live allocation |
| V612 | `invalid_permission` | an access may lack the required authority |
| V613 | `invalid_origin` | a pointer may have no live origin |
| V614 | `double_free` | a free may target an already-freed origin |
| V615 | `invalid_free` | a free target is not an allocation owner |
| V616 | `allocation_size_overflow` | an allocation size or offset overflows |
| V617 | `invalid_pointer_conversion` | a pointer conversion is not allowed by the target |
| V618 | `invalid_volatile_mmio` | a volatile or MMIO attribute is invalid or not allowed |
| V619 | `invalid_atomic_ordering` | an atomic ordering is invalid for the instruction |
| V620 | `invalid_atomic_type` | an atomic type or width is not allowed |
| V621 | `invalid_atomic_operation` | an atomic operation is not allowed for the type |
| V622 | `invalid_disjointness_certificate` | a certificate is malformed or does not prove disjointness |
| V623 | `invalid_sync_protocol` | a sync symbol or scope is invalid |
| V624 | `effect_signature_mismatch` | a function effect set does not cover an instruction or call |
| V625 | `effect_not_allowed_by_profile` | a non-volatile, non-MMIO effect token (such as `atomic`, `sync`, or `trace`) is not allowed by the memory or target profile |
| V626 | `invalid_external_trace` | a trace event or external effect is malformed |
| V627 | `invalid_resource_attribute` | a resource contract is malformed, including an invalid field value or an unsupported field combination |
| V628 | `invalid_effect_combination` | an effect combination is inconsistent |
| V629 | `linear_type_in_memory_or_aggregate` | `state`, `cert`, or a linear handle is placed in memory or an aggregate |
| V630 | `invalid_effect_row` | an effect row, row variable, allowance, or declared operation is malformed |
| V631 | `effect_row_mismatch` | a declared row does not cover an instruction, call, handler, or fail/throw contribution |
| V632 | `invalid_allowance` | an instantiation violates a row variable allowance |
| V633 | `invalid_handler` | a handler type, installation, removal, perform, resume, or abort is malformed |
| V634 | `invalid_continuation` | a continuation type, one-shot use, or escape is invalid |
| V635 | `invalid_fail` | a `fail`, `try`, `alloc_try`, or failure handler is malformed |
| V636 | `invalid_thread` | a thread instruction, handle, entry signature, or ownership transfer is invalid |
| V637 | `invalid_channel` | a channel type or channel operation is invalid |
| V638 | `invalid_future` | a future or task instruction, handle, suspension, or linear capture is invalid |
| V639 | `invalid_exception` | an exception declaration, throw, catch, landing pad, or unwind is invalid |
| V640 | `invalid_gc` | a GC reference, root, barrier, or collection is invalid |
| V641 | `invalid_region` | a region declaration, token, effect, or authority is invalid |
| V642 | `invalid_dynamic` | a dynamic import, export, loader operation, or symbol is invalid |
| V643 | `invalid_feature_dispatch` | a `feature_test` or `requires` attribute is invalid |
| V644 | `invalid_debug_record` | a core debug record is malformed or would alter execution semantics |

Target and ABI conditions are reported with V7xx codes. V700 is an
unknown target triple; V701 is an unsupported endianness; V702 is an
invalid pointer width; V703 is an unknown target feature; V704 is an
unsupported calling convention; V705 is an ABI mismatch; V706 is an
unsupported target operation; V707 is an invalid address-space mapping;
V708 is an invalid stack alignment; V709 is an invalid linkage for the
target; V710 is a freestanding violation; V711 is a target feature
mismatch; V712 is an invalid target descriptor field; V713 is an
unsupported Wasm profile; V714 is an unsupported object format; V715 is
an invalid relocation model; V716 is an invalid code model; V717 is an
invalid symbol decoration; V718 is an invalid target ABI; V719 is a
target layout mismatch.

## 6. Examples

### 6.1 Correct allocation, store, load, and free

```
fn @round_trip(%s0: state) -> (i32, state) cc coda effects { alloc, write, read, free, trap } {
  ^entry(%s0: state):
    %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s0
    %v = const i32 42
    %s2 = store i32, %v, %p, align 4, state %s1
    %x, %s3 = load i32, %p, align 4, state %s2
    %s4 = free %p, state %s3
    return %x, %s4
}
```

The allocation creates a fresh origin with empty initialized bytes. The
store marks the four bytes initialized. The load reads them and returns
42. The free consumes the owner and revokes the origin. The function
declares every effect of its body.

### 6.2 Correct pointer arithmetic and one-past

```
%q = ptr_add %p, 4
%same = icmp eq, %q, %end
```

If `%p` has extent 8 and offset 0, `%q` has offset 4 and is a live
pointer. If `%end` has offset 8, the comparison is legal. A positive-width
load at `%end` traps with T4.

### 6.3 Incorrect uninitialized load

```
%p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s0
%x, %s2 = load i32, %p, align 4, state %s1
```

The verifier reports V610 because the allocation has no initialized
bytes. If the program reaches the load, the runtime reports T7 before it
yields a value.

### 6.4 Incorrect out-of-bounds access

```
%p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s0
%q = ptr_add %p, 4
%x, %s2 = load i8, %q, align 1, state %s1
```

`%q` is one-past. The positive-width load is outside the live range. The
verifier reports V611; the runtime reports T4.

### 6.5 Incorrect null dereference

```
%n = const ptr<2> null
%x, %s2 = load i32, %n, align 4, state %s1
```

The verifier reports V613. The runtime reports T9.

### 6.6 Incorrect double free and invalid free

```
%s2 = free %p, state %s1
%s3 = free %p, state %s2
```

The second free targets an already-freed origin. The verifier reports
V614; the runtime reports T10.

```
%q = ptr_add %p, 1
%s2 = free %q, state %s1
```

`%q` is an interior pointer and not the owner. The verifier reports V615;
the runtime reports T11.

### 6.7 Incorrect stale pointer after address reuse

```
%p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s0
%s2 = free %p, state %s1
%q, %s3 = alloc ptr<2>, 4, align 4, kind heap, state %s2
%x, %s4 = load i32, %p, align 4, state %s3
```

`%q` may have the same numeric address as `%p`, but it is a new origin
with a new generation. `%p` is stale. The verifier reports V613; the
runtime reports T8.

### 6.8 Incorrect alignment and permission

```
%x, %s2 = load i32, %p, align 1, state %s1
```

The declared alignment is below the natural alignment of `i32`. The
verifier reports V608.

```
global @g : i32 = const i32 0 align 4 linkage internal visibility default constant
%s2 = store i32, %v, %gptr, align 4, state %s1
```

The global is read-only. The verifier reports V612; the runtime reports
T6.

### 6.9 Padding is not poison

```
%p, %s1 = alloc ptr<2>, 8, align 4, kind heap, state %s0
%s2 = store i32, %a, %p, align 4, state %s1
%q = ptr_add %p, 4
%s3 = store i32, %b, %q, align 4, state %s2
%v, %s4 = load struct { @x: i32, @y: i32 }, %p, align 4, state %s3
```

If the struct has no padding, both fields are initialized and the load is
valid. If the struct has padding between fields and the program
initialized only the fields, the value bytes are initialized and the
load is valid; the padding is not required. A byte `copy` of that struct
would require the padding bytes to be initialized as well.

### 6.10 Pointer round trip

```
%i = ptrtoint %p to i64
%q = inttoptr %i to ptr<2>
%x, %s2 = load i32, %q, align 4, state %s1
```

If the verifier proves that `%i` is derived from the live pointer `%p`,
the round trip preserves provenance and the load is valid. If the
verifier cannot prove the derivation, `%q` is wild, the load is rejected
with V613, and a runtime check traps with T8.

## 7. Implementation notes

The reference interpreter keeps the allocation table, the origin and
generation map, the initialized byte set, the authority grant set, and the
provenance fragments. The verifier uses the same facts as static
predicates. A compiled target may erase a provenance or bounds check
only when translation validation shows that the check cannot fail for
any admitted input. A target that materializes a check must preserve the
trap code and the order in which checks are evaluated.

The pass obligations of `../semantics.md` apply. A load may be removed
only when the same live origin, the same interval, the same decoding,
the same state, and a non-observable access are proven, with no
intervening invalidation, write, call, volatile access, atomic event, or
synchronization. A store may be removed only when it has no observable
effect and no effect on the state. A free may be removed only when the
ownership and resource obligations are preserved. An allocation may be
removed only when its origin, its resource accounting, and every
observable trap are preserved. Volatile and device events, atomic
events, trace events, and external calls are observable and must be
preserved. The internal origins of two programs are matched up to a
lifetime-preserving injection; an address that is reused is not the same
origin.

Translation validation is defined in `../04-verification/translation-validation.md`.
The proof record names the input, the output, the rule, the side
conditions, the simulation relation, and the checker revision. Evidence
is kept outside the emitted program. The verifier rejection has no
execution trace; a runtime trap is an observable termination with the
listed trap code.
