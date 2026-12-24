# Coda Wire v1 Architecture Decision Records · 3

[← 35-decisions-02](35-decisions-02.md) · [Contents](README.md) · [35-decisions-04 →](35-decisions-04.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 3 of 9

## ADR-016: Concurrent split/merge requires a certificate or a declared sync protocol

**Status:** Accepted.

**Context:** A state token can be split for concurrent access only when the
two accesses are disjoint or when a shared synchronization protocol makes
them safe. The existing contract says splitting requires certified
disjointness or a shared synchronization protocol. The v1 instruction set
provides `state_split` with a certificate and `state_split_sync` with a sync
symbol. A sync declaration names a kind, an ordering, and a scope. The
verifier checks the declaration's syntax, kind, ordering, and scope, records
it in the module contract, and does not prove that the named protocol's
implementation is correct.

**Decision:** A split for concurrent access must use one of two mechanisms.
`state_split` consumes a state and a `cert` produced by `cert_disjoint` and
produces two states. `state_split_sync` consumes a state and a sync symbol and
produces two states under the declared synchronization protocol. A sync
declaration is an external synchronization assumption with a closed kind
(`mutex`, `rwlock`, `semaphore`, `atomic`, `external`), a closed ordering
(the memory orderings), and a closed scope (`thread`, `process`, `device`).
The verifier records the assumption in the module contract and in the
translation-validation record. A split without either mechanism is rejected.

**Rationale:** A split is the point where one linear authority becomes two.
The verifier must know why that is safe. A certificate supplies a
storage-disjointness proof; a sync declaration supplies a named external
protocol whose assumption is visible to callers and validators. Recording the
assumption rather than silently trusting it lets a downstream consumer decide
whether the protocol is acceptable for its target.

**Consequences:** The verifier must check sync declarations (V216), duplicate
sync names (V217), invalid sync protocols (V623), and split/merge operands
(V606). The module contract must contain every sync assumption. A pass that
duplicates or removes a split must preserve the certificate or sync
assumption. The interpreter traps with T15 only for a violation of a
synchronization protocol it models; a run that depends on an unmodeled
protocol is `Inconclusive(unsupported_model)`. It must not execute both split
branches as if they shared one token. Tests
must include a split with a valid certificate, a split with a declared sync
symbol, and a rejected split with neither.

**Rejected Alternatives:**

1. **Allow an implicit split with no proof.** Rejected because it would let
   two paths hold overlapping authority, which is exactly the data-race and
   stale-access condition the memory contract must prevent. Safe code must
   not rely on a race that is only discovered at run time.
2. **Require a full proof of the synchronization protocol implementation.**
   Rejected because the protocol may be an external mutex, semaphore, or
   platform facility whose implementation is outside the module. The v1
   contract checks the declaration and records the assumption; it does not
   claim to prove the implementation.
3. **Use only runtime race detection and trap when a conflict occurs.**
   Rejected because runtime detection does not prevent an optimizer from
   moving an access before the check, and the repository requires potential
   races in safe code to be rejected rather than executed and trapped.
4. **Treat a sync symbol as a certificate without declaring its kind,
   ordering, and scope.** Rejected because an opaque symbol would hide the
   assumption from the module contract and from translation validation. The
   closed kind, ordering, and scope sets make the assumption inspectable.

**Related Files:** [`12-effects.md`](12-effects.md),
[`11-state.md`](11-state.md),
[`10-access.md`](10-access.md),
[`14-verifier.md`](14-verifier.md),
[`22-memory.md`](../../../lyren/.x/spec/22-memory.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §5.7, §8.2, §9.3; `coda/.x/spec/semantics.md`
memory/state requirements; `lyren/.x/spec/22-memory.md` data races and
synchronization; `lyren/.x/spec/37-decisions.md` D35.

## ADR-017: Atomics and memory orderings are explicit

**Status:** Accepted.

**Context:** Wire v0 has no memory operations. The v1 memory model includes
atomic loads, stores, read-modify-write operations, compare-and-swap, and
fences, with a closed set of memory orderings. The target set includes native
platforms and wasm32, and the module contract has a memory profile with an
`allow_atomics` flag. Lyren's memory chapter uses access-based atomic
semantics, explicit orderings, and a named memory profile for interthread
visibility.

**Decision:** Atomic operations and memory orderings are explicit in Wire v1.
The orderings are `relaxed`, `acquire`, `release`, `acq_rel`, and `seq_cst`.
Each atomic instruction permits only the orderings listed in MASTER-LEDGER
§8.2, and an invalid ordering is rejected with V619. `atomic_load`,
`atomic_store`, `atomic_rmw`, and `cmpxchg` declare their type, alignment, and
ordering. The atomic type set is `i8`, `i16`, `i32`, `i64`, `i128`, and
`ptr<AS>` where the operation permits it. The read-modify-write operations are
`add`, `sub`, `and`, `or`, `xor`, `xchg`, `min`, `max`, `umin`, and `umax`.
Atomic availability is governed by the target descriptor and the module memory
profile. A module whose memory profile disallows atomics is rejected when it
uses one.

**Rationale:** Explicit orderings let the verifier check legality locally and
let translation validation compare the source and target ordering. An implicit
default ordering would make the same module mean different things on different
targets and would hide the ordering from a pass. A closed ordering set and a
closed operation set also prevent target-specific atomic intrinsics from
entering the core.

**Consequences:** The verifier must reject invalid orderings (V619), invalid
atomic types (V620), and invalid atomic operations (V621), and must enforce
the memory profile flags (V625). The interpreter must model the
ordering and the atomic event. Backends must lower the ordering to the target
primitive or reject the operation when the target cannot support it. A pass
must not reorder an atomic operation across a conflicting access, and must not
drop a synchronization effect because the atomic result is unused.

**Rejected Alternatives:**

1. **Make `seq_cst` the implicit default for every atomic operation.**
   Rejected because it removes the ability to express relaxed and
   acquire/release operations and forces a stronger target lowering than the
   source requires. It would also make ordering changes invisible in the
   module text.
2. **Pass the ordering as a run-time value or a string attribute.**
   Rejected because a run-time ordering would make legality depend on a value
   the verifier cannot check, and a string attribute would reintroduce
   unknown or misspelled orderings. The closed set must be checked statically.
3. **Expose only a single `atomic` instruction with flags.** Rejected because
   loads, stores, read-modify-write, compare-and-swap, and fences have
   different allowed orderings, results, and failure behavior. Separate
   mnemonics make those differences visible to the verifier and the backend.
4. **Leave atomics out of v1 and lower them in the front end.** Rejected
   because the next internal representation must represent memory effects and
   concurrency explicitly. Lowering atomics to ordinary loads and stores would
   lose ordering and data-race obligations.

**Related Files:** [`12-effects.md`](12-effects.md),
[`10-access.md`](10-access.md),
[`09-memory.md`](09-memory.md),
[`14-verifier.md`](14-verifier.md),
[`22-memory.md`](../../../lyren/.x/spec/22-memory.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §5.7, §8.2, §9.2; `coda/.x/spec/semantics.md`
memory/state requirements; `lyren/.x/spec/22-memory.md` atomic order and
fence rules.

## ADR-018: Volatile and MMIO behavior is explicit

**Status:** Accepted.

**Context:** A volatile or memory-mapped device access has observable behavior
that ordinary memory does not. The target descriptor declares address spaces,
including a device space, and the memory profile has `allow_volatile` and
`allow_mmio` flags. The v1 instruction set lets `load` and `store` carry an
optional `volatile` or `mmio` attribute and defines trap code T16. The
freestanding profile can require device access without a host runtime.

**Decision:** A volatile or MMIO access is explicit on the instruction. A load
or store that uses the attribute carries the corresponding effect in addition
to its read or write effect. An instruction whose non-volatile, non-MMIO effect is not allowed by the module memory or target profile is rejected with V625. The target descriptor
must declare the address space and permit the operation. An invalid volatile
or MMIO attribute is rejected with V618. A device access must not be lowered to
ordinary RAM access, and a volatile access must not be removed even when its
result is unused.

**Rationale:** Volatile and device accesses are observable events. If they
were implicit in an address space or a target, the verifier could not tell
whether a pass may remove or reorder them. Making the attribute explicit lets
the pass obligation preserve device events and lets the memory profile reject
an operation that the module contract does not allow.

**Consequences:** The verifier must check the attribute, the address space,
the memory profile flags, and the trap code. The interpreter must perform the
access as an observable event and must not cache or merge it. A pass must
preserve volatile and device events, including their order relative to other
observable events. A backend must use the target's device or volatile
primitive and must reject an operation it cannot implement. Tests must include
a volatile load with an unused result and an MMIO access in a profile that
disallows it.

**Rejected Alternatives:**

1. **Infer volatility from the address space or the target.** Rejected because
   the verifier and the pass pipeline would need target-specific knowledge to
   decide which accesses are observable. An explicit attribute keeps the
   obligation in the module.
2. **Treat a volatile access as an ordinary load or store with no effect.**
   Rejected because the access could be removed or reordered, and its
   observable event would disappear. The execution contract requires the
   event to be preserved even when the result is unused.
3. **Lower an MMIO access to an ordinary RAM access and rely on the target
   memory map.** Rejected because the device contract includes ordering,
   width, and permission rules that ordinary RAM does not have. The
   freestanding board rules require device mappings to remain distinct from
   RAM.
4. **Allow volatile or MMIO without a memory profile declaration.** Rejected
   because a profile is the module's statement of which effects are permitted.
   An access that the profile does not allow must be rejected rather than
   silently accepted.

**Related Files:** [`12-effects.md`](12-effects.md),
[`10-access.md`](10-access.md),
[`18-targets.md`](18-targets.md),
[`14-verifier.md`](14-verifier.md),
[`36-freestanding.md`](../../../lyren/.x/spec/36-freestanding.md).

**References:** MASTER-LEDGER §5.7, §9.1, §9.2; `coda/.x/spec/semantics.md`
memory/state requirements; `lyren/.x/spec/36-freestanding.md` MMIO and board
rules.

## ADR-019: External trace events are explicit

**Status:** Accepted.

**Context:** A trace event is an external observation. The v1 instruction set
includes `trace` with an event id literal and a state operand, and the effect
set includes `trace`. The memory profile controls atomics, MMIO, and volatile
access, while trace is a separate external effect. The verifier has error
code V626 for a malformed trace event or external effect.

**Decision:** An external trace event is an explicit `trace` instruction. It
consumes one state token and produces one state token, has the `trace` effect,
and uses an event id literal. The verifier checks the event id and the effect
declaration. A function that contains a trace instruction must declare the
`trace` effect. A trace event is not debug information and is not removed by a
pass that strips debug sections. A module may use trace only when its target
and memory profile contract permit the external effect.

**Rationale:** A trace event is observable outside the program. If it were
implicit or attached only as metadata, an optimizer could remove it or move it
across another event. Making it an instruction with an effect lets the pass
obligation treat it like other observable events and lets the verifier check
that the function declares it.

**Consequences:** The verifier must check the trace event (V626) and the
declared effect coverage (V624) and profile effect allowance (V625). The interpreter must emit the event in program
order and must not emit it before the state operand is available. A pass must
preserve trace events and their order relative to memory, volatile, and
device events. A backend must lower the event to the target's trace facility
or reject it when the target has none. Trace event ids are part of the module
contract and must be stable across recompilation.

**Rejected Alternatives:**

1. **Treat trace events as debug metadata that can be stripped.** Rejected
   because a trace event is an external observation, not a source location.
   Stripping it would change the observable behavior of the program.
2. **Emit trace events implicitly from host logging or a runtime hook.**
   Rejected because an implicit event would not appear in the module contract
   and could not be checked by the verifier or preserved by a pass.
3. **Use a free-form string as the event id.** Rejected because a string
   would need a closed interpretation and a length limit, and it would make
   event identity depend on text. The v1 contract uses an event id literal.
4. **Fold trace into the `external` effect without a distinct instruction.**
   Rejected because `external` covers calls and external boundaries, while a
   trace event has its own ordered event semantics and its own verifier code.
   A distinct instruction keeps the event visible.

**Related Files:** [`12-effects.md`](12-effects.md),
[`10-access.md`](10-access.md),
[`14-verifier.md`](14-verifier.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §4, §5.7, §10.6; `coda/.x/spec/semantics.md`
external trace and observable events; `lyren/.x/spec/30-execution.md`
observation categories.

## ADR-020: Pointer provenance and allocation origins are verifier state

**Status:** Accepted.

**Context:** The v1 memory model creates a fresh allocation origin on every
allocation, even when the address is reused. A load checks liveness, bounds by
subtraction, alignment, permission, initialization, and decoding before
yielding a value. A store checks writable authority and encodability before
updating exactly its footprint. A free consumes the matching owner. The Lyren
provenance chapter treats an address as a numeric position and a pointer as
carrying a relation to a live allocation or mapping, a permitted range, and
permissions inherited from the origin. It also says provenance is semantic and
does not require a global lookup table, an extra pointer word, or a runtime
tag by default.

**Decision:** Pointer provenance and allocation origins are verifier state in
Wire v1. An `alloc` creates a fresh origin and returns a pointer and a new
state. A pointer value carries an address space, an origin, a permitted range,
and permissions derived from that origin. `free` consumes the matching owner
and invalidates the origin. Reusing an address does not revive an old origin.
A load or store must use a pointer whose origin is live and whose range and
permission cover the access. The verifier tracks origin liveness, bounds,
alignment, initialization, and permissions. The representation does not
require a global lookup table, an extra pointer word, or a runtime tag as part
of the v1 contract.

**Rationale:** Raw numeric addresses cannot distinguish a live allocation from
a stale pointer to a reused address. Tracking the origin makes use-after-free,
out-of-bounds access, and stale-generation access verifiable. Keeping the
tracking as semantic state rather than as a mandatory runtime tag preserves
the ability to lower pointers to thin machine pointers on targets where the
verifier can prove the properties.

**Consequences:** The verifier must check origins (V613), bounds (V611),
alignment (V608, V612), permissions (V612), initialization (V610), and free
legality (V614, V615). The interpreter must create a fresh origin at each
allocation and invalidate it at free. A pass must preserve origin identity
through inlining, integer round trips, and separate compilation. A backend
must not merge two allocations with different origins solely because their
addresses coincide. Debug information and runtime tags are not required to
carry provenance unless a target profile explicitly chooses a representation.

**Rejected Alternatives:**

1. **Use raw addresses and check only bounds at run time.** Rejected because
   bounds alone cannot detect a stale pointer to a reused allocation, and the
   contract requires a fresh origin even at a reused address. A raw address
   also loses the permission attached to the origin.
2. **Require an extra pointer word or a global side table for every pointer.**
   Rejected because the v1 contract is a semantic model, not a mandatory
   representation. Forcing a fat pointer would change layouts, ABIs, and
   memory use for targets that can prove provenance statically.
3. **Use a runtime tag that is part of the pointer value.** Rejected because
   it would constrain ABI and layout and would force every pointer to carry
   metadata that a target with static provenance does not need. A target
   profile may choose such a representation, but it is not required by v1.
4. **Allow an integer cast to choose an arbitrary origin.** Rejected because
   an integer alone cannot select an origin. `inttoptr` produces a pointer
   whose origin must be established by a checked conversion or an explicit
   assumption; a bare integer does not grant access authority.

**Related Files:** [`09-memory.md`](09-memory.md),
[`14-verifier.md`](14-verifier.md),
[`10-access.md`](10-access.md),
[`23-provenance.md`](../../../lyren/.x/spec/23-provenance.md),
[`30-execution.md`](../../../lyren/.x/spec/30-execution.md),
[`semantics.md`](semantics.md).

**References:** MASTER-LEDGER §3.1, §5.7, §10.6; `coda/.x/spec/semantics.md`
allocation origin and memory checks; `lyren/.x/spec/23-provenance.md`
provenance and address reuse; `lyren/.x/spec/30-execution.md` shadow state.

## ADR-021: Pointers are opaque and carry an address space

**Status:** Accepted.

**Context:** Wire v1 has `ptr<AS>` types, where `AS` is an unsigned integer in
0..255 and address space 0 is generic. The standard address spaces include
generic, stack, heap, global, function, constant, thread-local, and device;
targets may declare more. Every address space used by a module must be
declared by its target descriptor. Pointer constants are `null` of a declared
pointer type; non-null pointer constants are not allowed. The v1 pointer
instructions include `ptrtoint`, `inttoptr`, `addrspacecast`, `ptr_add`,
`ptr_sub`, `ptr_diff`, and pointer comparison. A pointer ordering comparison
is rejected with V507.

**Decision:** Pointers are opaque values of type `ptr<AS>`. The type names an
address space, not a pointee type. A module may use only address spaces
declared by its target descriptor. A pointer has the target's pointer width
and alignment for its address space. Pointer comparison permits only `eq` and
`ne`; ordering comparison is rejected. `addrspacecast` requires both address
spaces to be declared and the target to permit the cast, and can trap with
T8. `ptr_add` and `ptr_sub` use a signed `i64` byte offset and can trap with
T2 or T4. `ptr_diff` requires both pointers to have the same live origin and
can trap with T8. A pointer constant is `null`; a non-null address comes from
`addr_of` or a run-time computation.

**Rationale:** Opaque pointers avoid the recursive type definitions and
layout dependencies that typed pointers create, and they match the erased
nature of the IR. Carrying the address space is necessary because the same
address value can have different permission, width, and legal-operation rules
in different spaces. Restricting pointer comparison to equality prevents a
program from depending on an ordering that has no meaning across allocations
or address spaces.

**Consequences:** The verifier must check pointer types (V307), address spaces
(V306), pointer conversions (V617), pointer comparison predicates (V507), and
address-space casts (V707). The interpreter must check origin, bounds,
alignment, permission, and the cast rule before yielding a pointer. A pass
must preserve address-space distinctions. A backend must lower each address
space according to the target descriptor and must reject an unsupported
mapping. Function references use a function address space where the target
provides one.

**Rejected Alternatives:**

1. **Use typed pointers with a pointee type, as historical LLVM did.**
   Rejected because a pointee type makes pointer types recursive, complicates
   equality and layout, and forces a type on a value that may point to
   differently typed storage through a cast. Opaque pointers keep provenance
   and range checks separate from the pointee type.
2. **Use a single flat address space.** Rejected because the target profiles
   distinguish RAM, read-only storage, code, and device mappings, and Lyren's
   decisions D68 require address-space distinctions to survive pointer
   operations. A flat space would lose those distinctions.
3. **Allow pointer arithmetic on integers and derive pointers from arbitrary
   integer values.** Rejected because an integer alone cannot choose an
   origin. The explicit `ptr_add`, `ptr_sub`, and `inttoptr` rules keep the
   origin and bounds obligations visible.
4. **Allow all integer comparison predicates on pointers.** Rejected because
   an ordering between two unrelated pointers has no defined meaning. Only
   equality is defined for pointers.

**Related Files:** [`08-pointers.md`](08-pointers.md),
[`03-types.md`](03-types.md),
[`18-targets.md`](18-targets.md),
[`14-verifier.md`](14-verifier.md),
[`23-provenance.md`](../../../lyren/.x/spec/23-provenance.md).

**References:** MASTER-LEDGER §3.1, §3.2, §5.5; `lyren/.x/spec/23-provenance.md`
pointer derivation; `lyren/.x/spec/37-decisions.md` D68.

## ADR-022: Freestanding target profiles do not require libc, CRT, or a runtime

**Status:** Accepted.

**Context:** The Lyren distribution contract says default standalone native
programs and the compiler core require no external runtime dependencies. They
link statically with no language runtime, dynamic loader, libc (including
static libc), or CRT startup objects. The toolchain also keeps the MLIR seed
and self-hosting bootstrap freestanding. The v1 target set includes
`x86_64-unknown-none` and `aarch64-unknown-none` as freestanding targets, and
the target descriptor has a `freestanding` boolean. The freestanding chapter
defines capability levels such as `no_std`, `no_heap`, and `no_alloc`.

**Decision:** A target descriptor declares whether the target is freestanding.
A freestanding target requires no libc, CRT, runtime, or host operating-system
assumption. A module for a freestanding target may use only declared imports
and target operations. It must not rely on an implicit allocator, startup
initialization, thread runtime, or host service. The module's memory profile
and target features must be consistent with the freestanding contract. A
module that violates the freestanding target contract is rejected with V710.
Explicit application FFI and explicit Wasm imports are opt-in and are declared
by the module.

**Rationale:** A standalone IR that requires libc or a runtime cannot target
the repository's freestanding profiles and cannot support the board and
no-alloc configurations. Making the property a target descriptor field lets
the verifier reject a module that assumes a host service instead of leaving
the failure to a linker or a runtime. The freestanding contract also keeps
the compiler's own bootstrap path independent of host libraries.

**Consequences:** The verifier must check the freestanding contract (V710),
target operations (V706), target features (V711), and unsupported object
formats (V714). A backend must not link a hidden CRT, libc, or allocator for a
freestanding target. A module that needs a service must declare an import or
an explicit external assumption. The target descriptor is part of the module
identity and every cache key. Tests must include a freestanding module that
passes and one that requests a host service and is rejected.

**Rejected Alternatives:**

1. **Require libc or a language runtime for every native target.** Rejected
   because it contradicts the distribution contract and prevents the
   freestanding targets from being supported. It would also make the compiler
   core depend on the host environment it is meant to avoid.
2. **Assume a runtime or operating system for all targets.** Rejected because
   a target such as `x86_64-unknown-none` has no host OS contract. An implicit
   assumption would make the module's behavior depend on an environment that
   the target descriptor does not declare.
3. **Add freestanding support only in the backend and leave it out of the
   module contract.** Rejected because the verifier must reject a module that
   uses an undeclared host service before optimization. A backend-only check
   would come too late and would be target-specific.
4. **Provide a hidden allocator or startup shim for freestanding targets.**
   Rejected because the contract forbids hidden initialization and implicit
   allocation. A module that needs an allocator must use an explicit allocation
   kind and a declared provider.

**Related Files:** [`18-targets.md`](18-targets.md),
[`22-elf64.md`](22-elf64.md),
[`21-wasm.md`](21-wasm.md),
[`14-verifier.md`](14-verifier.md),
[`32-toolchain.md`](../../../lyren/.x/spec/32-toolchain.md),
[`36-freestanding.md`](../../../lyren/.x/spec/36-freestanding.md).

**References:** MASTER-LEDGER §9.1, §10.7, §11; `lyren/.x/spec/32-toolchain.md`
"Distribution and trust"; `lyren/.x/spec/36-freestanding.md` capability
ladder and board contract; `lyren/.x/spec/37-decisions.md` D31.

## ADR-023: Internal and external ABIs are separate

**Status:** Accepted.

**Context:** Wire v1 function types and function declarations carry a calling
convention. The closed convention set is `coda`, `c`, `sysv64`, `aapcs64`,
`win64`, `aapcs32`, and `wasm`. The `coda` convention is the internal convention and is
target-specific; it is not a stable external ABI. The `c` convention follows
the target's platform ABI, and the explicit platform conventions apply only
on matching targets. A target descriptor declares the subset it supports. The
Lyren ABI chapter requires a stable external boundary to name the target,
symbol, calling convention, layout, lifetime, ownership, mutability, release
function, and failure policy. It fixes five points for variable-length data:
address, length, owner, writeability, and release function. It also requires
an internal ABI version separate from the compiler revision, the library
version, and the wire version. It says unwinding and cancellation do not cross
an unprepared frame.

**Decision:** Internal and external calling conventions are separate in Wire
v1. The `coda` convention is used for internal calls and is defined by the
target's internal ABI. Its internal ABI version is 1. The version identifies
the physical contract of the convention and is independent of the compiler
revision, the wire version, the target descriptor version, and the library
version. Every emitted ET_REL object, ET_EXEC image, ET_DYN image, ELF32
object, raw flash image, Wasm module, component, and Mach-O or PE/COFF
object or executable records the internal ABI version and the target
descriptor digest in the canonical 42-byte `CABI` record. The record has
magic `CABI`, record format version 1, internal ABI version 1, wire major
and minor, the target descriptor digest, and a 16-bit ABI extension flag
field. The ABI extension flags and `CABX` records of ADR-068 identify the
optional contracts. The record is stored in the target's ABI record section
or custom section, including the ELF64 and ELF32 `.coda.abi` section, the
Wasm `coda.abi` custom section, the Mach-O `__TEXT,__coda_abi` section, the
PE/COFF `.codaabi` section, and the board raw flash header.

A stable external boundary uses the `c` convention or an explicit platform
convention and declares its symbol, layout, lifetime, ownership, mutability,
release operation, and failure policy. For variable-length data the binding
record fixes address, length, owner, writeability, and release function. The
default writeability is `read_only`; a slice or span is writeable only when
the record sets `writeable=true`, and an owned span is writeable and requires
a release function. A C header, manifest, or layout assertion generated from
the record must preserve those five points; a generated declaration that
disagrees with the record is V705. A function or function type may use only a
convention supported by the target descriptor. A module must not use an
explicit platform convention on a target that does not match it. A function
that crosses an external boundary must not assume unwinding or cancellation
across an unprepared frame.

**Rationale:** An internal convention can be changed when all participants
rebuild, while an external convention must remain stable for foreign peers.
Keeping them separate lets Coda optimize internal calls without freezing the
layout of every internal function, and it prevents a change to internal
argument classification from silently changing an exported ABI. The
explicit boundary record makes the foreign contract inspectable. A versioned
internal ABI lets a linker or host detect an incompatible object instead of
trusting that the compiler revision and the target descriptor match. Recording
writeability in the binding contract makes a read-only view distinguishable
from a mutable borrowed view before a foreign write occurs.

**Consequences:** The verifier must check calling conventions (V315),
unsupported conventions (V704), ABI mismatches (V705), and an internal ABI
version, wire version, or target descriptor digest mismatch or malformed ABI
version record (V718). Imports and exports must declare a complete signature
and a supported convention. A backend must implement argument classification,
return registers, stack alignment, and callee-saved state according to the
selected convention and must emit the ABI version record. An ELF64 or Mach-O
linker rejects an ABI version mismatch as a link error; a PE/COFF linker or
loader and a Coda Wasm host reject it with V718. The checked interface kind 1,
the cache key, and object and Wasm metadata include the internal ABI version.
A module must not assume that the `coda` convention is a stable external
contract. The translation-validation record must include the ABI at an
external boundary, including the binding record digest.

**Rejected Alternatives:**

1. **Use one ABI for internal and external calls.** Rejected because internal
   calls would become constrained by the platform's external ABI, preventing
   internal optimizations, or external calls would depend on an unstable
   internal layout. The Lyren ABI contract separates the two for this reason.
2. **Make the internal `coda` convention a stable external ABI.** Rejected
   because the repository says the internal convention is versioned and can
   change when all participants rebuild, while a stable external boundary must
   preserve symbol, convention, layout, and ownership. Treating the internal
   convention as stable would freeze implementation details.
3. **Hard-code System V AMD64 for every native target.** Rejected because
   aarch64 uses AAPCS64, Windows uses Win64, and wasm uses its own convention.
   A target descriptor must select the supported convention.
4. **Flatten all arguments across every boundary and remove known
   environments everywhere.** Rejected because flattening and environment
   removal are allowed only at the boundary or behind a preserving wrapper.
   Doing it unconditionally would change the observable external ABI.

**Related Files:** [`19-abi.md`](19-abi.md),
[`18-targets.md`](18-targets.md),
[`20-lowering.md`](20-lowering.md),
[`22-elf64.md`](22-elf64.md),
[`24-sessions.md`](24-sessions.md),
[`14-verifier.md`](14-verifier.md),
[`32-toolchain.md`](../../../lyren/.x/spec/32-toolchain.md),
[`35-abi.md`](../../../lyren/.x/spec/35-abi.md).

**References:** MASTER-LEDGER §3.3, §8.1, §9.1; `lyren/.x/spec/32-toolchain.md`
"ABI and storage formats"; `lyren/.x/spec/35-abi.md` external ABI and native
profile; issue [#75](https://github.com/ubugeeei-prod/lyren/issues/75).
