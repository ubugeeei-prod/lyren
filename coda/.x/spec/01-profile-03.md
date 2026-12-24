# Proposal scope and terminology · 3

[← 01-profile-02](01-profile-02.md) · [Contents](README.md) · [02-modules →](02-modules.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 3 of 3

## 7. Versioning and compatibility

### 7.1 Independent version axes

Coda has independent version axes. A change on one axis does not imply a
change on another. The axes are the Wire format, the Wire feature set, the
artifact container, the section codecs, the target descriptor, the memory
profile, the compiler semantics, the internal ABI, the library or interface
version, the cache key schema, and the source edition. The complete table is in
[versioning and security section 1](25-versioning.md#1-version-axes).
The Wire version is not the artifact container version. A Wire v1 module
can be stored in a LYRA 1.0 kind 4 section. A Wire v0 module keeps its own
JSON reader and is not converted to Wire v1 by packaging.

### 7.2 Wire versions

Wire v0 has one version value, `0`. Any other version value is rejected
with P4. Wire v0 has no minor version, no feature flag, and no compatibility
negotiation. Wire v1 is major version 1 and minor version 0. A reader
accepts major 1 and minor 0 only. A wrong major is V101; a newer minor is
V102 unless a future specification explicitly defines a compatibility mode.
There is no silent acceptance of an unknown minor.

### 7.3 Feature flags

The closed v1 module feature set and its canonical requirements are:

| Feature | Required when the module uses |
| --- | --- |
| `coda.v1.core` | every module |
| `coda.v1.memory` | `ptr<AS>`, any pointer instruction, `state`, any state effect, any memory instruction, any global, `trace`, or `cert_disjoint` |
| `coda.v1.atomics` | `atomic_load`, `atomic_store`, `atomic_rmw`, `cmpxchg`, or `fence` |
| `coda.v1.sync` | any `sync` declaration, `state_split`, `state_split_sync`, or `state_merge` |
| `coda.v1.cert` | `cert`, `cert_disjoint`, or `state_split` |
| `coda.v1.fnptr` | a `fn` type, a function reference, `addr_of` of a function, `call_indirect`, or `tailcall_indirect` |
| `coda.v1.simd` | any `vector<T, N>` or `mask<N>` type or any vector or mask instruction |
| `coda.v1.wideint` | `int<N>` or `uint<N>` with `N` outside the closed 8/16/32/64/128 set or any instruction on such a type |
| `coda.v1.f128` | `f128` or any `f128` operation |
| `coda.v1.fin` | `fin<N>`, `range<T, L, H>`, `range_from_int`, or `range_to_int` |
| `coda.v1.threads` | a thread instruction, a `thread<R, T>` handle, or the `blocking` effect |
| `coda.v1.tls` | a `ptr<6>` type, a thread-local access, a `thread_local` declaration, `tls_get`, or `tls_set` |
| `coda.v1.channels` | a `channel<T>` type or a channel instruction |
| `coda.v1.async` | a `future<R, T>` or `task<R, T>` type, an async instruction, or the `async` effect |
| `coda.v1.handlers` | a `handler<H>` or `cont<A, B>` type, a handler instruction, or the `handler` effect |
| `coda.v1.effect_rows` | a row with a row variable or allowance, a declared `effect` operation, or a parameterized operation item |
| `coda.v1.gc` | a `gc<AS>` type, a GC instruction, or the `gc` effect |
| `coda.v1.fail` | `fail`, `try`, `alloc_try`, a failure handler, or the `fail` effect |
| `coda.v1.state_regions` | a `region` declaration, a `region<@r>` type, a region instruction, or the `region` effect |
| `coda.v1.exceptions` | an exception declaration or type, a throw/catch/landing-pad instruction, or the `throw` effect |
| `coda.v1.dynamic` | a dynamic import or export, a dynamic instruction, or the `dynamic` effect |
| `coda.v1.debug` | a core debug record |
| `coda.v1.feature_dispatch` | `feature_test`, a `requires` attribute, a dispatch table, or a per-function feature variant |
| `coda.v1.niche` | an `enum niche` type |
| `coda.v1.fastmath` | a fast-math attribute |
| `coda.v1.arena` | an `alloc` with kind `arena` or a stack/arena scope lowering |
| `coda.v1.mutable_views` | `mut slice<T>` or `mut span` |
| `coda.v1.collections` | a `slice<T>`, `mut slice<T>`, `span`, `mut span`, `owned_span`, `vec<T>`, or `tuple<...>` type or instruction |
| `coda.v1.component` | a Wasm Component, WIT world, or Canonical ABI profile |
| `coda.v1.board` | a board, Thumb, or AAPCS32 target profile |

`state_split` requires both `coda.v1.sync` and `coda.v1.cert`, and also
`coda.v1.memory` because it consumes and produces `state` tokens.
`state_split_sync` and `state_merge` require `coda.v1.sync`; `cert_disjoint`
requires `coda.v1.cert` and `coda.v1.memory`. The feature set is closed under
the implications `coda.v1.atomics`, `coda.v1.sync`, and `coda.v1.cert` imply
`coda.v1.memory`; `coda.v1.threads`, `coda.v1.tls`, `coda.v1.gc`,
`coda.v1.dynamic`, `coda.v1.state_regions`, `coda.v1.arena`, and
`coda.v1.collections` imply `coda.v1.memory`; `coda.v1.mutable_views` implies
`coda.v1.collections`; `coda.v1.state_regions` implies `coda.v1.effect_rows`;
`coda.v1.handlers`, `coda.v1.fail`, and `coda.v1.exceptions` additionally
require `coda.v1.effect_rows` when the construct uses a parameterized
operation item or a general effect row; a module targeting
`thumbv7m-unknown-none-eabi` must declare `coda.v1.board`, and a module
targeting `wasm32-component` must declare `coda.v1.component`. A
feature is required when the module uses any type, instruction, or attribute
that belongs to it. A reader must understand every declared feature. An
unknown feature is V116 or V102. Target features are a separate
per-architecture set declared in the target descriptor; a recognized target
feature that a backend does not implement is accepted in the descriptor only
when no v1 instruction or type requires it. There is no silent downgrade and
no silent acceptance of an unknown required feature.

### 7.4 Error namespaces

The three namespaces are distinct. P1 through P9 are the frozen Wire v0
verifier diagnostics. V100 through V819 are the Wire v1 verifier
diagnostics. T0 through T38 are the runtime traps. A v0 diagnostic is never
reported for a v1 module, and a V-code is never reported for a v0 module.
A runtime trap is not a verifier error: a verifier rejection has no
execution trace, and a trap occurs before any mutation caused by the
trapping instruction.

### 7.5 Artifact container

The artifact container is LYRA 1.0. It has a 48-byte header, 64-byte section
entries, section kinds 1 through 14, and SHA-256 digests of stored bytes. For
Coda, kind 1 carries the checked interface, kind 4 carries a Wire v1 binary
module, kind 5 carries a target object or Wasm module, kind 6 carries a
source map, kind 7 carries dependency observations, kinds 8 through 13 carry
GC, unwind, debug, component, board, and dynamic metadata, and kind 14
carries the ABI extension records. The container does not replace the Wire v1 reader; the kind 4
payload is still verified by the Wire v1 reader. The container is an
exchange artifact, not an executable format, and it is kept out of
executables.

### 7.6 Target profiles

The target descriptor's profile sets are closed and must match the selected
triple exactly:

| Triple | Address spaces | Calling conventions | Required baseline feature |
| --- | --- | --- | --- |
| `x86_64-unknown-linux-gnu` | 0, 1, 2, 3, 4, 5, 6, 7 | `coda`, `c`, `sysv64` | `sse2` |
| `aarch64-unknown-linux-gnu` | 0, 1, 2, 3, 4, 5, 6, 7 | `coda`, `c`, `aapcs64` | `neon` |
| `x86_64-unknown-none` | 0, 1, 2, 3, 4, 5, 7 | `coda`, `c`, `sysv64` | `sse2` |
| `aarch64-unknown-none` | 0, 1, 2, 3, 4, 5, 7 | `coda`, `c`, `aapcs64` | `neon` |
| `wasm32-unknown-unknown`, `wasm32-wasi`, `wasm32-component` | 0, 1, 2, 3, 4, 5, 6 | `coda`, `c`, `wasm` | none |
| `x86_64-apple-darwin` | 0, 1, 2, 3, 4, 5, 6, 7 | `coda`, `c`, `sysv64` | `sse2` |
| `aarch64-apple-darwin` | 0, 1, 2, 3, 4, 5, 6, 7 | `coda`, `c`, `aapcs64` | `neon` |
| `x86_64-pc-windows-msvc` | 0, 1, 2, 3, 4, 5, 6, 7 | `coda`, `c`, `win64` | `sse2` |
| `aarch64-pc-windows-msvc` | 0, 1, 2, 3, 4, 5, 6, 7 | `coda`, `c`, `win64` | `neon` |
| `thumbv7m-unknown-none-eabi` | 0, 1, 2, 3, 4, 5, 7 | `coda`, `c`, `aapcs32` | `thumb2` |

A descriptor must declare exactly the profile's address-space set and
calling-convention set, and its `features` set must contain every required
baseline feature. The canonical target identity sequence includes the
internal ABI version 1 and every descriptor field. It may add optional
recognized target features. A missing
baseline feature is V712 (`invalid_target_descriptor_field`), as is a wrong
descriptor field such as `freestanding false` on `x86_64-unknown-none` or
`aarch64-unknown-none`. V710 (`freestanding_violation`) is a module-contract
violation, such as an import or ambient service in a module whose descriptor
declares `freestanding true`. Every triple in the table is v1 supported.
Object formats are `elf64`, `elf32`, `macho64`, `coff64`, and `wasm`;
stack alignment is 16 for ELF64, Mach-O, PE/COFF, Wasm, and component
profiles and 8 for the board; maximum alignment is 64 for x86-64, 16 for
AArch64 and Wasm, and 8 for the board. The complete target ABI profile table,
including relocation, dynamic linking, unwind, GC, debug, and feature
dispatch, is in
[target descriptor section 3.2](18-targets.md#32-target-abi-profile-table).

## 8. Non-goals

The following are outside Coda's scope. Each boundary is intentional and
each is recorded in an ADR. The full table is in
[design philosophy section 4](00-design-02.md#4-non-goals).

The v1 features that were previously listed here (core debug, exceptions, async, SIMD, wide integers and f128, GC, dynamic linking, and niche layouts) are now v1 features under ADR-064.

1. A general-purpose compiler framework. Coda is a closed low-level IR, not
   a framework for arbitrary dialects or passes (ADR-001, ADR-044).
2. A multi-level high-level IR. High-level optimization and source-language
   dialects live before Coda (ADR-001).
3. A source language. Coda defines no source syntax, type system, or module
   system (ADR-001).
4. A proof checker or proof-term store. Lyren evidence is erased before
   lowering; Coda checks certificates, not proof terms (ADR-051).
5. Undefined-behavior-based optimization licenses. There is no `undef`,
    `poison`, `freeze`, `nsw`, `nuw`, or `inbounds` (ADR-010).
6. Open-world dialects. Unknown required semantics are rejected before
    optimization (ADR-007, ADR-038).
7. Alias analysis as an unchecked assumption. Alias facts are hints or
    certificates, not unverified permissions (ADR-013, ADR-016).
8. Dependence on LLVM, MLIR, or Cranelift. Coda learns from them but does
    not require them to build or run (ADR-001).
9. A bootstrap seed. B0 remains the bootstrap path; Coda is the target main
    backend (ADR-050).
10. A package manager or build driver. Those are separate tooling layers
    (ADR-045).
11. An artifact container replacement. Coda artifacts use LYRA 1.0 sections;
    Wire v1 keeps its own reader (ADR-046).
12. A guarantee of termination. Recursive cycles may diverge; fuel is
    bounded and inconclusive for divergence (ADR-030).
13. Unconditional determinism. Determinism is relative to the declared
    target, memory, and environment contracts (ADR-037, ADR-038).
14. Safety of foreign code and hardware. External assumptions are explicit;
    violating one voids that boundary's guarantee (ADR-053).
15. A replacement for the Wasm validator. Wasm validation is a target check,
    not Coda translation validation (ADR-048).
16. A replacement for the Component Model or WASI. Wasm Core is the
    low-level target; component and WASI are separate boundary contracts
    (ADR-048).
17. Recovery after a trap. A trap is terminal; no cleanup or unwind is
    promised after it (ADR-029).
18. Ownership and borrow enforcement. Ownership, borrowing, and linearity
    are frontend concerns; Coda enforces runtime state and permissions
    (ADR-035).
## 9. Open issues #16, #17, #75, and #76

The implementation work is tracked by four open issues. This specification
set states the commitments that the work must satisfy; it does not close the
issues. The issue titles still use the legacy name Plectra in some places.
The research notes in `.work/coda-spec-research/` record the issue bodies,
comments, stale paths, and inferred dependency order.

| Issue | Topic | Coda commitments | Primary chapters | Research notes |
| --- | --- | --- | --- | --- |
| #16 | Lower checked runtime terms through a single adapter | Erase only proven irrelevant terms, compute layouts, lower runtime values, cleanup paths, closures, and layouts, compare observations with a reference evaluator, and preserve independent IR builds | [`17-wire.md`](17-wire.md), [`26-lyren.md`](26-lyren.md) | roadmap research (private notes), Lyren specification research (private notes) |
| #17 | Extend Coda beyond single-block `i32` | Typed control flow, calls, memory operations, verifier rejection categories, versioning, and reference-execution comparison for valid Wasm output | [`04-values.md`](04-values.md), [`07-control.md`](07-control.md), [`09-memory.md`](09-memory.md) | roadmap research (private notes), Lyren specification research (private notes) |
| #75 | External ABI, target layout, and Wasm component boundaries | Target descriptors, pointer spaces, calling conventions, field layout, failure across boundaries, freestanding contracts, and the separation of Wasm Core from Component and WASI | [`18-targets.md`](18-targets.md), [`19-abi.md`](19-abi.md), [`21-wasm.md`](21-wasm.md) | roadmap research (private notes), Lyren specification research (private notes) |
| #76 | Artifact compatibility and cache eviction | Version negotiation, identity and invalidation keys, atomic publication, limits, leases, eviction order, and the relationship between the Wire reader and the LYRA 1.0 container | [`24-sessions.md`](24-sessions.md), [`25-versioning.md`](25-versioning.md) | roadmap research (private notes), Lyren specification research (private notes) |

The commitments are also summarized in
[design philosophy section 8](00-design-02.md#8-relation-to-open-issues).
The research notes record that #17 is an IR-extension prerequisite for #16,
that #75 supplies the ABI and target-layout constraints for #17, and that
#76 constrains wire versioning, cache keys, and artifact compatibility.
Those dependency statements are research observations, not
normative requirements; the roadmap phases in
[`27-roadmap.md`](27-roadmap.md)
are the planning record.
