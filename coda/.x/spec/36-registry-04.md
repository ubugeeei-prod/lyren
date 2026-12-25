# Coda Wire alpha registry · 4

[← 36-registry-03](36-registry-03.md) · [Contents](README.md) · [37-plan →](37-plan.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 4 of 4

## 11. Targets

The v1 target set is closed. Other triples are rejected with V700.

| Triple | Object format | Endian | Pointer width | Default C ABI | Calling conventions | Address spaces | Stack align | Max align | Required baseline | Status |
| --- | --- | --- | ---: | --- | --- | --- | ---: | ---: | --- | --- |
| `x86_64-unknown-linux-gnu` | `elf64` | little | 64 | `sysv64` | `coda`, `c`, `sysv64` | 0, 1, 2, 3, 4, 5, 6, 7 | 16 | 64 | `sse2` | v1 supported |
| `aarch64-unknown-linux-gnu` | `elf64` | little | 64 | `aapcs64` | `coda`, `c`, `aapcs64` | 0, 1, 2, 3, 4, 5, 6, 7 | 16 | 16 | `neon` | v1 supported |
| `x86_64-unknown-none` | `elf64` | little | 64 | `sysv64` | `coda`, `c`, `sysv64` | 0, 1, 2, 3, 4, 5, 7 | 16 | 64 | `sse2` | v1 supported, freestanding |
| `aarch64-unknown-none` | `elf64` | little | 64 | `aapcs64` | `coda`, `c`, `aapcs64` | 0, 1, 2, 3, 4, 5, 7 | 16 | 16 | `neon` | v1 supported, freestanding |
| `wasm32-unknown-unknown` | `wasm` | little | 32 | `wasm` | `coda`, `c`, `wasm` | 0, 1, 2, 3, 4, 5, 6 | 16 | 16 | none | v1 supported, Core32 |
| `wasm32-wasi` | `wasm` | little | 32 | `wasm` | `coda`, `c`, `wasm` | 0, 1, 2, 3, 4, 5, 6 | 16 | 16 | none | v1 supported, WASI Preview 1 |
| `wasm32-component` | `wasm` | little | 32 | `wasm` | `coda`, `c`, `wasm` | 0, 1, 2, 3, 4, 5, 6 | 16 | 16 | none | v1 supported, Component |
| `x86_64-apple-darwin` | `macho64` | little | 64 | `sysv64` | `coda`, `c`, `sysv64` | 0, 1, 2, 3, 4, 5, 6, 7 | 16 | 64 | `sse2` | v1 supported |
| `aarch64-apple-darwin` | `macho64` | little | 64 | `aapcs64` | `coda`, `c`, `aapcs64` | 0, 1, 2, 3, 4, 5, 6, 7 | 16 | 16 | `neon` | v1 supported |
| `x86_64-pc-windows-msvc` | `coff64` | little | 64 | `win64` | `coda`, `c`, `win64` | 0, 1, 2, 3, 4, 5, 6, 7 | 16 | 64 | `sse2` | v1 supported |
| `aarch64-pc-windows-msvc` | `coff64` | little | 64 | `win64` | `coda`, `c`, `win64` | 0, 1, 2, 3, 4, 5, 6, 7 | 16 | 16 | `neon` | v1 supported |
| `thumbv7m-unknown-none-eabi` | `elf32` | little | 32 | `aapcs32` | `coda`, `c`, `aapcs32` | 0, 1, 2, 3, 4, 5, 7 | 8 | 8 | `thumb2` | v1 supported, freestanding |

The target ABI profile sets are:

- Hosted ELF64, Mach-O, PE/COFF, Wasm, and component profiles support
  dynamic linking, a loader, symbol versioning, and address space 6;
  freestanding ELF64 and board profiles do not.
- The unwind model is `itanium` on hosted ELF64 and Mach-O, `seh` on PE/COFF,
  `wasm_eh` on Wasm and component, and `board` on freestanding and board
  profiles. The GC model is `tracing` on hosted profiles, `manual` on
  freestanding and board profiles. The debug model is `dwarf` on ELF64,
  ELF32, Mach-O, and board, `codeview` on PE/COFF, and `wasm_name` on Wasm.
- Every v1 target supports `feature_dispatch` `none`, `module`, and
  `function`. The relocation models are `static`, `pic`, `pie`, and
  `dynamic` where the profile allows them; the board profile supports
  `static` only. The code model is `small`.
- `wasm32-component` carries a component block with the WIT world, world
  version, world digest, and Canonical ABI revision. The board profile
  carries a board block with the flash and RAM ranges, stack top, vector
  table, startup symbol, interrupt count, and output kind.

Recognized target features:

- x86_64: `sse2`, `sse3`, `ssse3`, `sse4.1`, `sse4.2`, `avx`, `avx2`,
  `avx512f`, `avx512bw`, `avx512dq`, `avx512vl`, `bmi1`, `bmi2`, `popcnt`,
  `lzcnt`, `fma`, `cx16`.
- aarch64: `neon`, `sve`, `sve2`, `crc`, `crypto`, `fp16`, `dotprod`,
  `lse`, `pauth`.
- wasm32: `simd128`, `bulk-memory`, `sign-ext`, `mutable-globals`,
  `multi-value`, `reference-types`, `threads`, `tail-call`,
  `exception-handling`.
- board: `thumb2`, `vfp`, `dsp`, `hwdiv`.

A target feature that is recognized but not implemented by the v1
backend is accepted in the descriptor only if no v1 instruction or type
requires it. A v1 instruction or type that requires an unimplemented
feature is rejected with V706 or V711.

## 12. Limits and resource contracts

### 12.1 Hard limits

| Limit | Value |
| --- | ---: |
| Encoded or decoded module size | 67,108,864 bytes (64 MiB) |
| Types per module | 65,536 |
| Functions per module | 65,536 |
| Globals per module | 65,536 |
| Sync declarations per module | 65,536 |
| Imports per module | 65,536 |
| Exports per module | 65,536 |
| Blocks per function | 65,536 |
| Instructions per function | 1,000,000 |
| Instructions per module | 16,777,216 |
| Block parameters per block | 1,024 |
| Function parameters | 1,024 |
| Function results | 1,024 |
| Struct fields per struct | 4,096 |
| Enum variants per enum | 4,096 |
| Type nesting depth | 64 |
| Identifier bytes | 96 |
| String or constant data bytes | 16,777,216 |
| Address spaces | 256 (0..255) |
| Target features | 1,024 |
| Sections per container | 4,096 |
| Array length | 4,294,967,295 (u32) |
| Module features | 30 (closed set) |
| Effect tokens | 20 (closed set) |
| Calling conventions | 7 (closed set) |
| Effect declarations per module | 65,536 |
| Region declarations per module | 65,536 |
| Exception declarations per module | 65,536 |
| Thread-local declarations per module | 65,536 |
| Dynamic imports per module | 65,536 |
| Dynamic exports per module | 65,536 |
| Dispatch declarations per module | 65,536 |
| Dispatch variants per dispatch | 1,024 |
| Effect row items per row | 1,024 |
| Effect row variables per function or type | 64 |
| Effect declaration parameters | 1,024 |
| Effect declaration type parameters | 64 |
| Vector lanes per vector or mask | 65,535 |
| Vector total bits | 65,536 |
| Arbitrary-width integer width | 65,535 bits |
| `fin` bound | `u64` (1 through `2^64 - 1`) |
| Debug records per module | 16,777,216 |

A module that exceeds a hard limit is rejected with V815
(`resource_limit_exceeded`), except that an encoded or decoded module
size above 67,108,864 bytes is V117 (`input_too_large`), a string or
constant data value above 16,777,216 bytes is V816
(`string_or_constant_too_long`), an identifier above 96 bytes is V201
(`name_too_long`) in both text and binary form, and an instruction-specific
limit is V817. The module feature limit is V116, the effect token limit is
V316, the calling-convention limit is V315 or V704, an arbitrary-width
integer width outside 1 through 65,535 is V508 or V815, and a `fin` bound
outside its range is V505. The address-space count and target-feature count
limits use V815. V819 is reserved for a module-wide limit that has no more
specific V8xx code; v1 does not emit V819 for the limits in this table.
An implementation may impose a lower limit for a local
resource, but it must reject with a V8xx code and must not silently
truncate or reinterpret the input.

### 12.2 Resource contract

A function may carry:

```
resource {
  max_alloc_calls 0
  max_alloc_bytes 4096
  max_stack_bytes 128
  max_work 1000
  max_ops 1000
  max_live_heap 4096
  max_suspensions 0
}
```

The fields are optional unsigned 64-bit values. An absent field means
unbounded. The resource checker verifies the declared bounds after
lowering and after register allocation. A required resource contract
that is not met blocks publication. A resource contract is not a type;
it is a function attribute checked by the resource checker. A malformed
contract is V627; a statically exceeded budget is V815.

The fields mean:

- `max_alloc_calls` bounds the number of allocation instructions executed by
  the function and the threads and tasks it joins or awaits. An attempted
  allocation counts even when it fails. The count includes heap, arena,
  stack, GC, channel, future, thread, task, exception-object, and dynamic
  loader allocations. Exceeding the bound traps T18.
- `max_alloc_bytes` bounds the cumulative requested allocation bytes over the
  same set of allocations. It is a cumulative quantity; the cost model's
  `heap_bytes` is a live high-water mark and is a different quantity.
- `max_stack_bytes` bounds the stack storage used by the function, including
  stack allocations and the target frame. The bound is per thread.
- `max_work` bounds the abstract Coda work units executed by the function.
  Exceeding the bound traps T20.
- `max_ops` bounds the effect operation count of the function. Each
  instruction with a state or control effect counts one operation; a call
  adds the callee's operation count; a `par` composition sums. Exceeding the
  bound traps T35.
- `max_live_heap` bounds the maximum live heap bytes of the function,
  including heap, arena, and GC-managed bytes but not stack bytes. Exceeding
  the bound traps T18.
- `max_suspensions` bounds the number of `suspend` instructions executed by
  the function and the threads and tasks it joins or awaits. A function that
  uses `coda.v1.async` may declare a nonzero bound; the resource checker
  requires a finite static bound on every path and rejects an unbounded
  suspension loop with V815. Exceeding the bound traps T34. The earlier zero
  rule (ADR-060) is superseded by ADR-064.

The resource mask bits are 0 `max_alloc_calls`, 1 `max_alloc_bytes`,
2 `max_stack_bytes`, 3 `max_work`, 4 `max_suspensions`, 5 `max_ops`, and
6 `max_live_heap`.

Parallel composition (`par`) sums work, operation count, allocation calls,
allocation bytes, live heap, copy bytes, and suspension counts; latency is the
maximum of the two sides; stack is per thread. A joined, awaited, or raced
child is included in the parent's bounds; a detached child is not. A
`state_split` treats both result states as concurrent and sums their work,
copy, allocation, operation, and suspension quantities. The effect amount of
a source flow is a `flow` value: `cost n`, `seq l r`, `alt l r`, or `par l r`;
its bound is `n`, `bound l + bound r`, `max (bound l) (bound r)`, or
`bound l + bound r`. The effect amount is a quantity; the effect row is the
set of possible operations.

## 13. Pass pipeline and translation validation

The v1 pass set is closed:

1. `verify`
2. `fold-constants`
3. `simplify-arithmetic`
4. `dce`
5. `load-elimination`
6. `block-fusion`
7. `inline`
8. `reachability`
9. `instruction-selection`
10. `register-allocation`
11. `layout-optimization`

The complete v1 types, instructions, effect rows, handlers, threads, async,
GC, exceptions, dynamic linking, feature dispatch, and debug records are
handled by this same closed set; no twelfth pass is added. The proof record
and the cache key carry the feature contract, and translation validation
preserves the new observations.

Each transform pass has a contract:

- input IR version and target descriptor;
- preconditions as verifier predicates;
- postconditions as verifier predicates;
- preserved observable properties;
- cost-model inputs and deterministic budget;
- a proof record for every rewrite;
- an independent validation obligation;
- an optional or mandatory failure policy.

A pass must not rely on optimizer assertions or on passing samples as a
proof. A rejected optional rewrite retains the last checked body. A
required failed validation blocks publication. The proof record names the
input and output, rule, side conditions, simulation relation, and checker
revision. The full pass contract is in
`16-passes.md` and
`15-validation.md`.

LTO is a build and link layer, not a twelfth pass. The closed eleven-pass
set and the fixed pass order are unchanged. The build and link profiles
`dev`, `release`, `size`, and `full` select a subset of the closed set
and a deterministic budget; full LTO is an explicit request. A summary
read is recorded separately from a body dependency. The summary record,
the profile, the budget, and the summary-read and body-dependency records
are part of the cache key. The profile table is in
`27-roadmap.md` section 7.11.

Coda translation validation covers the Coda passes and Coda target lowering.
The Lyren-to-Coda adapter has separate validation obligations and is not
covered by Coda translation validation (ADR-063).

## 14. Sessions, cache, and artifacts

- A session is a long-lived incremental compilation context. It owns a
  published module, a fragment cache, counters, and a rollback snapshot.
- A failed update preserves the published module, counters, cache, and
  model.
- A cache key includes at least the wire version, target descriptor digest
  or component identity tuple, memory profile, feature set, query kind and
  query schema version, compiler semantics, logical origin with package
  nominal identity and version, module declaration identity, function
  identity and signature (including row binders, effect rows, allowances,
  `requires`, `unwind`, and resource
  contracts), body identity, resolved call indices, option set including the
  selected LTO profile and any explicit full-LTO request, ordered input
  observations, layout identity, proof or evidence identity, source edition,
  artifact container and section codec versions for kinds 1 through 14,
  internal ABI version, ABI
  version record digest, ABI extension flags and extension record digests,
  feature variant set and dispatch table, dynamic symbol and exception/GC
  metadata, debug options and debug section digests, component identity,
  board identity, binding record digests, summary identity with the
  summary-read and body-import distinction, SCC or declaration-group identity
  and group digest, and retention class. The complete target identity
  sequence includes every descriptor field and the component and board
  blocks; a different descriptor produces a different key. The full field
  list is in
  `24-sessions.md` section 8.
- A call target index is part of the key because dead-function removal
  can renumber a call.
- A cache hit must produce byte-identical output to a cold build.
- Eviction uses a deterministic rule; active inputs, user outputs,
  lockfiles, and bootstrap seeds are never evicted.
- A Coda artifact uses the LYRA 1.0 container. Kind 1 carries the checked
  interface; kind 2 carries transparent definitions; kind 3 carries
  evidence; kind 4 carries a Wire v1 binary module; kind 5 carries a target
  object, Wasm module, or raw flash image; kind 6 carries a source map; kind
  7 carries dependency observations; kind 8 carries GC metadata; kind 9
  carries unwind metadata; kind 10 carries debug metadata; kind 11 carries
  component metadata; kind 12 carries board metadata; kind 13 carries
  dynamic metadata; and kind 14 carries the ABI extension records. The
  container does not replace the Wire v1 reader. The full mapping is in
  `24-sessions.md` and
  `25-versioning.md`.

## 15. Versioning and feature flags

- Wire major version is `1`; this specification defines minor version
  `0`.
- A reader accepts major 1 and minor 0 only. A newer minor is rejected
  with V102 unless a future specification explicitly defines a
  compatibility mode.
- The module declares a `features` set from the complete v1 feature set:
  `coda.v1.core`, `coda.v1.memory`, `coda.v1.atomics`, `coda.v1.sync`,
  `coda.v1.cert`, `coda.v1.fnptr`, `coda.v1.simd`, `coda.v1.wideint`,
  `coda.v1.f128`, `coda.v1.fin`, `coda.v1.threads`, `coda.v1.tls`,
  `coda.v1.channels`, `coda.v1.async`, `coda.v1.handlers`,
  `coda.v1.effect_rows`, `coda.v1.gc`, `coda.v1.dynamic`, `coda.v1.niche`,
  `coda.v1.fastmath`, `coda.v1.debug`, `coda.v1.board`, `coda.v1.component`,
  `coda.v1.mutable_views`, `coda.v1.feature_dispatch`, `coda.v1.fail`,
  `coda.v1.state_regions`, `coda.v1.arena`, `coda.v1.collections`, and
  `coda.v1.exceptions`.
- A feature is required if the module uses any type, instruction, or
  attribute that belongs to it. A reader must understand every declared
  feature; an unknown feature is rejected with V116 or V102.
- There is no silent downgrade or silent acceptance of an unknown
  required feature.
- In the JSON form a module has no list of features. A reader refuses each form
  that it does not know (ADR-069). For Lyren only `core`, `memory`, `sync`,
  `atomics` and `fnptr` are needed. [Chapter 43](43-lyren.md#3-the-features-sorted)
  sorts all 30.

The canonical feature requirements are:

| Feature | Required when the module uses |
| --- | --- |
| `coda.v1.core` | always; every module requires this feature |
| `coda.v1.memory` | `ptr<AS>`, any pointer instruction, `state`, any state effect, any memory instruction, any global, `trace`, or `cert_disjoint` |
| `coda.v1.atomics` | `atomic_load`, `atomic_store`, `atomic_rmw`, `cmpxchg`, or `fence` |
| `coda.v1.sync` | any `sync` declaration, `state_split`, `state_split_sync`, or `state_merge` |
| `coda.v1.cert` | `cert`, `cert_disjoint`, or `state_split` |
| `coda.v1.fnptr` | a `fn` type, function reference, `addr_of` of a function, `call_indirect`, or `tailcall_indirect` |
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

The feature set is closed under these implications:

- `coda.v1.atomics`, `coda.v1.sync`, and `coda.v1.cert` imply
  `coda.v1.memory`;
- `coda.v1.threads`, `coda.v1.tls`, `coda.v1.gc`, `coda.v1.dynamic`,
  `coda.v1.state_regions`, `coda.v1.arena`, and `coda.v1.collections` imply
  `coda.v1.memory`;
- `coda.v1.mutable_views` implies `coda.v1.collections`;
- `coda.v1.state_regions` implies `coda.v1.effect_rows`;
- `coda.v1.handlers`, `coda.v1.fail`, and `coda.v1.exceptions` additionally
  require `coda.v1.effect_rows` when the construct uses a parameterized
  operation item or a general effect row;
- a module targeting `thumbv7m-unknown-none-eabi` must declare
  `coda.v1.board`; a module targeting `wasm32-component` must declare
  `coda.v1.component`.

`state_split` requires `coda.v1.sync`, `coda.v1.cert`, and `coda.v1.memory`;
`state_split_sync` and `state_merge` require `coda.v1.sync` and
`coda.v1.memory`; `cert_disjoint` requires `coda.v1.cert` and
`coda.v1.memory`. A module that uses a construct without declaring its
feature is rejected with V116. The module feature count is at most 30. A
target feature is not a module feature; target features are declared in the
target descriptor.

## 16. ADR index

The ADR ledger expands each entry with context, decision, consequences,
and rejected alternatives.

| ADR | Decision |
| --- | --- |
| ADR-001 | Coda is standalone and source-language independent. |
| ADR-002 | Current name is Coda; Plectra is the legacy name. |
| ADR-003 | Wire v0 is frozen; Wire v1 is a new format with its own reader. |
| ADR-004 | Wire v1 uses typed SSA. |
| ADR-005 | Basic blocks use block parameters instead of phi nodes. |
| ADR-006 | The CFG and terminators are explicit. |
| ADR-007 | The v1 type set is closed; vector, f128, and arbitrary widths are out of scope. |
| ADR-008 | Type aliases are transparent and type equality is structural. |
| ADR-009 | Enums are tagged; niche layouts are not in v1. |
| ADR-010 | There is no undef, poison, or freeze; invalid operations trap or are rejected. |
| ADR-011 | Traps are explicit and occur before mutation. |
| ADR-012 | Memory and effects use an explicit linear state token. |
| ADR-013 | Disjointness uses a linear certificate token. |
| ADR-014 | Branch edges transfer state exclusively. |
| ADR-015 | Control-flow joins intersect authority; state merges union matching split grants; neither mints. |
| ADR-016 | Concurrent split/merge requires a certificate or a declared sync protocol. |
| ADR-017 | Atomics and memory orderings are explicit. |
| ADR-018 | Volatile and MMIO behavior is explicit. |
| ADR-019 | External trace events are explicit. |
| ADR-020 | Pointer provenance and allocation origins are verifier state. |
| ADR-021 | Pointers are opaque and carry an address space. |
| ADR-022 | Freestanding target profiles do not require libc, CRT, or a runtime. |
| ADR-023 | Internal and external ABIs are separate; the internal ABI is version 1 with an ABI version record and binding writeability. |
| ADR-024 | Effects are split into state effects and control effects. |
| ADR-025 | State-pure functions have no state parameter or result. |
| ADR-026 | Multiple results are signature-level lists. |
| ADR-027 | Function references and indirect calls are in v1. |
| ADR-028 | Tail calls are in v1. |
| ADR-029 | Exceptions and unwinding are absent; traps are terminal. |
| ADR-030 | Async/coroutine intrinsics are absent; lower to state machines, and v1 `max_suspensions` is 0. |
| ADR-031 | SIMD/vector types are reserved for a later wire version. |
| ADR-032 | Aggregate layout is deterministic; padding is unspecified and not poison. |
| ADR-033 | Globals have static origins and constant-expression initializers. |
| ADR-034 | Resource contracts are function attributes checked by a separate checker. |
| ADR-035 | Ownership, borrowing, and linearity are frontend concerns; Coda enforces runtime state and permissions. |
| ADR-036 | Wire v1 uses text and binary; JSON is not a v1 encoding. |
| ADR-037 | The binary encoding is canonical and deterministic; the writer emits canonical text. |
| ADR-038 | Versioning uses major, minor, and required feature flags; no silent acceptance. |
| ADR-039 | Error namespaces are P (v0), V (v1 verifier), and T (runtime traps). |
| ADR-040 | Limits are normative and deterministic. |
| ADR-041 | Passes have explicit pre/postconditions and simulation relations. |
| ADR-042 | Translation validation uses proof records and independent checkers. |
| ADR-043 | The cost model and optimization budgets are deterministic; LTO profiles and summary identity are recorded. |
| ADR-044 | The v1 pass pipeline is a closed set; LTO is a build and link layer. |
| ADR-045 | Sessions and caching are architecture-level and content-addressed. |
| ADR-046 | Coda artifacts use LYRA 1.0 container sections; Wire v1 keeps its own reader. |
| ADR-047 | ELF64 is the first native object format; x86_64 and aarch64; static linking in v1. |
| ADR-048 | Wasm Core, WASI Preview 1, and Component are target profiles; Wasm is not the IR. |
| ADR-049 | Mach-O and PE/COFF are future target profiles. |
| ADR-050 | B0 is the seed image and executor; C0 owns syntax, typing, and ELF; Coda is an optional backend that later becomes the main backend. |
| ADR-051 | Coda does not depend on Lyren proof terms; Lyren erases evidence before lowering. |
| ADR-052 | Debug information and source maps live in artifact sections, not core Wire v1. |
| ADR-053 | Untrusted input is verified before execution; no remote cache trust; explicit sandbox boundaries. |
| ADR-054 | Testing uses a reference interpreter, differential tests, and negative verifier cases. |
| ADR-055 | v0-to-v1 migration is explicit; v0 semantics are preserved and never silently upgraded. |
| ADR-056 | Authority is a range-granular grant set; atomic and volatile are initial authority; split, merge, and join have separate rules. |
| ADR-057 | The internal `coda` ABI version is 1 and every object, module, and executable carries an ABI version record. |
| ADR-058 | Wire v1 stays a closed core; Lyren 0.15 feature coverage and lowering contracts are explicit. |
| ADR-059 | LTO is a build and link layer with summary and body selection; the closed pass set is unchanged. |
| ADR-060 | `max_suspensions` is 0 in v1; suspension is a future wire version. |
| ADR-061 | `cert_disjoint` is consumed by a same-block `state_split`; `state_split` has no runtime trap; `state_split_sync` T15 covers only the modeled protocol. |
| ADR-062 | Variable-length boundary data fixes the five points, including writeability, in the binding record. |
| ADR-063 | Coda translation validation covers Coda passes; the Lyren-to-Coda adapter has separate validation obligations. |
| ADR-064 | Wire v1 is the complete Lyren 0.15 target; no required feature is deferred to a later wire version. |
| ADR-065 | The v1 effect position is a general row over the complete 20-token effect set, with allowances, parameterized operation items, and handler subtraction of explicit items. |
| ADR-066 | State is per thread, and thread, future, task, region, continuation, and handler handles are linear with explicit state transfer. |
| ADR-067 | GC references, exception unwinding, and recoverable failure are distinct typed mechanisms; a trap remains terminal and is not catchable. |
| ADR-068 | The complete target identity sequence and the 42-byte `CABI` record with 16-bit extension flags and `CABX` records are the v1 target and ABI identity. |
| ADR-069 | The extensions are forms of upstream Wire v1, and JSON is the exchange format. |
| ADR-070 | Only a zero divisor stops a division, and every shift has a result. |
| ADR-071 | A trap is one outcome, and its code is a diagnostic. |
| ADR-072 | A tail call inside the internal convention always reuses the frame. |
| ADR-073 | A program counts its stack and its budget, and running out is no trap. |
| ADR-074 | Authority over owned memory is checked before the run and leaves nothing behind. |
| ADR-075 | Lyren needs a small part of the feature set, and only that part gates the work. |
| ADR-076 | Floating-point arithmetic has one NaN result. |
| ADR-077 | Linux x86-64 is the first condition among the targets. |

ADR-007, ADR-009, ADR-029, ADR-030, ADR-031, ADR-047, ADR-049, ADR-052,
ADR-058, and ADR-060 are superseded by ADR-064. Their feature-specific
restrictions remain historical records.

ADR-036 is superseded by ADR-069, and ADR-064 by ADR-075 as a condition for the
main backend. Amended are ADR-003 and ADR-037 by ADR-069, ADR-011 by ADR-070 and
ADR-071, ADR-012, ADR-020 and ADR-056 by ADR-074, ADR-028 by ADR-072, ADR-034 by
ADR-073, ADR-041 by ADR-071, and ADR-047 by ADR-077.
