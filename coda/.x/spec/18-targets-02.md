# Target descriptor · 2

[← 18-targets](18-targets.md) · [Contents](README.md) · [18-targets-03 →](18-targets-03.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 2 of 3

## 6. Target features

Target features are a closed per-architecture set. They are distinct from the
module feature flags of section 6.2. A target feature outside the recognized
set for the triple is rejected with V703. A module that uses a type or
instruction requiring a target feature that is not declared, or whose lowering
requires a target feature that is not declared, is rejected with V711. A
recognized feature that the v1 backend does not implement is accepted in the
descriptor only when no v1 type or instruction requires it; a use that
requires it is rejected with V706. A target feature is not a promise that the
backend selects a specific instruction; it permits the backend to select an
instruction with that requirement and forbids selection when the feature is
absent.

The descriptor feature set must contain every baseline feature in the table
of section 3. A missing baseline feature is rejected with V712. Baseline
features may be listed together with optional features. Listing a feature has
no effect on module feature flags. The feature set is sorted in ascending
ASCII order by the canonical writer; the reader accepts any order and rejects
duplicates with V703.

### 6.1 Recognized target features

x86-64 features:

| Feature | Baseline | v1 use |
| --- | --- | --- |
| `sse2` | required | Baseline scalar `f32`/`f64` arithmetic, comparisons, conversions, 64-bit integer operations, and 128-bit vector operations. |
| `sse3` | optional | May be selected for 128-bit vector loads and horizontal operations. |
| `ssse3` | optional | May be selected for 128-bit vector shuffles and byte operations. |
| `sse4.1` | optional | May be selected for 128-bit vector blends, rounding, and inserts. |
| `sse4.2` | optional | May be selected for 128-bit vector comparisons and string operations. |
| `avx` | optional | Enables 256-bit vector operations and the FMA3 encoding of `fma` together with `fma`. |
| `avx2` | optional | Enables 256-bit integer vector operations, gathers, and shuffles. |
| `avx512f` | optional | Enables 512-bit vector operations, mask registers, and vector reductions. |
| `avx512bw` | optional | Enables 512-bit byte and word vector operations and mask operations. |
| `avx512dq` | optional | Enables 512-bit doubleword and quadword vector operations and conversions. |
| `avx512vl` | optional | Enables 128-bit and 256-bit operations with AVX-512 mask registers. |
| `bmi1` | optional | May be selected for bit-manipulation sequences and `cttz`. |
| `bmi2` | optional | May be selected for bit-manipulation sequences. |
| `popcnt` | optional | May be selected for `ctpop`. |
| `lzcnt` | optional | May be selected for `ctlz`. |
| `fma` | optional | Enables the hardware FMA3 encoding together with `avx`. |
| `cx16` | optional | Required for 128-bit atomic operations. |

AArch64 features:

| Feature | Baseline | v1 use |
| --- | --- | --- |
| `neon` | required | Baseline scalar `f32`/`f64` arithmetic, comparisons, conversions, 64-bit integer operations, and 128-bit vector operations. |
| `sve` | optional | Enables scalable vector operations and predicates. |
| `sve2` | optional | Enables scalable vector integer and crypto-adjacent operations. |
| `crc` | optional | May be selected for CRC operations. |
| `crypto` | optional | May be selected for cryptographic operations. |
| `fp16` | optional | Required for `f16` arithmetic and comparisons; `f16` conversions use a helper when absent. |
| `dotprod` | optional | May be selected for dot-product vector operations. |
| `lse` | optional | May be selected for atomics; load-linked/store-conditional is used when absent. |
| `pauth` | optional | Enables pointer authentication of return addresses and frame pointers. |

Wasm32 features:

| Feature | Baseline | v1 use |
| --- | --- | --- |
| `simd128` | optional | Required for 128-bit vector operations and masks. |
| `bulk-memory` | optional | Enables `memory.copy` and `memory.fill` for `copy` and `fill`. |
| `sign-ext` | optional | Enables sign-extension operators for `sext`. |
| `mutable-globals` | optional | Required when a non-constant Coda global is imported or exported, and when the trap sink writes a mutable global. |
| `multi-value` | optional | Required for a `wasm`-convention function whose physical result list has more than one scalar result. |
| `reference-types` | optional | Enables funcref table operations beyond the v1 baseline table. |
| `threads` | optional | Required for every atomic instruction, shared linear memory, and thread-local access. |
| `tail-call` | optional | Enables `return_call` and `return_call_indirect` for eligible tail calls. |
| `exception-handling` | optional | Required for exception tags, throws, catches, and landing pads on Wasm. |

Board (Thumb-2 / ARMv7-M) features:

| Feature | Baseline | v1 use |
| --- | --- | --- |
| `thumb2` | required | Baseline Thumb-2 instruction set, integer operations, and control flow. |
| `vfp` | optional | Enables VFP floating-point registers and instructions for `f32` and `f64`. |
| `dsp` | optional | Enables DSP saturating and parallel arithmetic. |
| `hwdiv` | optional | Enables hardware integer divide. |

`memory64`, `relaxed-simd`, and the Wasm GC proposal are not recognized
target features in v1. A descriptor that lists one is rejected with V703.
`f16` is a Coda type, not a target feature: x86-64, Wasm32, and the board
lower it in software, AArch64 requires `fp16` for arithmetic and comparisons
on it, and `f16` conversions use a generated private helper when `fp16` is
absent. `fma` is a Coda instruction: x86-64 uses the hardware FMA3 encoding
when `fma` and `avx` are declared and a generated private helper otherwise,
AArch64 has a baseline fused multiply-add, Wasm32 uses an exact software
sequence, and the board uses a software sequence unless `vfp` provides the
required operations. `f128` and arbitrary-width integers use exact software
sequences on every v1 target; `fin` range checks use the representation of the
underlying width. Vector and mask types require the architecture's vector
feature or lower to a software sequence; a vector type whose required feature
is absent is rejected with V711 when the type's semantics require that
feature, or is lowered to a software sequence when the type permits it.

The backend must not emit an instruction that requires a feature absent from
the descriptor. The instruction selector's pattern table records the required
feature set of every pattern, and the register-allocation and emission records
carry the same feature set. A feature requirement survives inlining, cloning,
and specialization. A function-level feature variant is described in section
6.3. A runtime feature check may license an instruction only in a variant
whose declared feature set contains the required feature; a check does not
license an instruction in a variant that does not declare it.

### 6.2 Module feature flags

The module feature flags are the complete v1 set of MASTER-LEDGER section 15:
`coda.v1.core`, `coda.v1.memory`, `coda.v1.atomics`, `coda.v1.sync`,
`coda.v1.cert`, `coda.v1.fnptr`, `coda.v1.simd`, `coda.v1.wideint`,
`coda.v1.f128`, `coda.v1.fin`, `coda.v1.threads`, `coda.v1.tls`,
`coda.v1.channels`, `coda.v1.async`, `coda.v1.handlers`,
`coda.v1.effect_rows`, `coda.v1.gc`, `coda.v1.dynamic`, `coda.v1.niche`,
`coda.v1.fastmath`, `coda.v1.debug`, `coda.v1.board`, `coda.v1.component`,
`coda.v1.mutable_views`, `coda.v1.feature_dispatch`, `coda.v1.fail`,
`coda.v1.state_regions`, `coda.v1.arena`, `coda.v1.collections`, and
`coda.v1.exceptions`. A module feature outside this set is rejected with
V116. A duplicate module feature is rejected with V116. The canonical writer
emits them in ascending ASCII order; the reader accepts any order.

| Feature flag | Required when the module uses |
| --- | --- |
| `coda.v1.core` | always; every module requires this feature |
| `coda.v1.memory` | `ptr<AS>`, any pointer instruction, `state`, any state effect, any memory instruction, any global, `trace`, or `cert_disjoint` |
| `coda.v1.atomics` | `atomic_load`, `atomic_store`, `atomic_rmw`, `cmpxchg`, or `fence` |
| `coda.v1.sync` | any `sync` declaration, `state_split`, `state_split_sync`, or `state_merge` |
| `coda.v1.cert` | `cert`, `cert_disjoint`, or `state_split` |
| `coda.v1.fnptr` | `fn` type, function reference, `addr_of` of a function, `call_indirect`, or `tailcall_indirect` |
| `coda.v1.simd` | any vector or mask type, or any vector instruction |
| `coda.v1.wideint` | `int<N>` or `uint<N>` outside the closed 8/16/32/64/128 set, or any wide-integer instruction |
| `coda.v1.f128` | `f128` type or any `f128` operation |
| `coda.v1.fin` | `fin<N>` type or any `fin` operation |
| `coda.v1.threads` | thread creation, join, await, race, detach, thread<R,T>, or blocking |
| `coda.v1.tls` | a `ptr<6>` type, a thread-local access, a `thread_local` declaration, `tls_get`, or `tls_set` |
| `coda.v1.channels` | any channel<T> type or channel<T> instruction |
| `coda.v1.async` | async/coroutine intrinsics, suspend, resume, poll, wake, or cancel |
| `coda.v1.handlers` | handler or cont<A,B> type or instruction |
| `coda.v1.effect_rows` | general effect rows or effect polymorphism |
| `coda.v1.gc` | GC reference type, root, write barrier, safepoint, or collection |
| `coda.v1.dynamic` | dynamic import, dynamic export, loader, or dynamic relocation |
| `coda.v1.niche` | niche layout or niche attribute |
| `coda.v1.fastmath` | fast-math attribute |
| `coda.v1.debug` | core debug information |
| `coda.v1.board` | board, Thumb, or AAPCS32 target profile |
| `coda.v1.component` | Wasm Component, WIT world, or Canonical ABI |
| `coda.v1.mutable_views` | mutable borrowed slice or span |
| `coda.v1.feature_dispatch` | runtime target feature dispatch or per-function feature variant |
| `coda.v1.fail` | fail, try, or catch instruction |
| `coda.v1.state_regions` | per-region state token or region effect row |
| `coda.v1.arena` | arena create/reset or stack save/restore |
| `coda.v1.collections` | first-class slice, vec, or tuple form |
| `coda.v1.exceptions` | exception type, throw, catch, landing pad, or unwinding |

A module that uses a construct in this table without the corresponding flag
is rejected with V116. `state_split` requires `coda.v1.sync`,
`coda.v1.cert`, and `coda.v1.memory`; `state_split_sync` and `state_merge`
require `coda.v1.sync` and `coda.v1.memory`; `cert_disjoint` requires
`coda.v1.cert` and `coda.v1.memory`. A module may declare a flag it does not
use; the flag remains part of the module identity. A module feature flag is
not a target feature: `coda.v1.atomics` does not enable an atomic instruction
that the target cannot implement, `coda.v1.fnptr` does not enable an indirect
call on a target without the required table or address-space mapping, and
`coda.v1.gc` does not enable a GC operation on a target whose `gc_model` is
`manual` unless the module provides the collector and barrier functions.

### 6.3 Runtime target feature dispatch

`coda.v1.feature_dispatch` makes runtime target feature dispatch part of v1.
The descriptor field `feature_dispatch` selects `none`, `module`, or
`function`.

- `none`: every function uses the descriptor feature set. A function may not
  declare a feature variant. A runtime feature check is not emitted.
- `module`: a module has one feature variant. The descriptor feature set is
  the variant's feature set. A dispatcher module or host selects the module
  variant; a single module does not mix variants.
- `function`: a module may declare per-function feature variants. Each
  function variant has a feature set that is a subset of the descriptor
  feature set, a body, and a dispatch priority. The descriptor feature set is
  the union of all variants and contains the baseline features. A function may
  have one or more variants; a function with one variant is a normal function.
  A variant's feature set is part of the function identity and of the cache
  key.

A function-level dispatch table is an ordered list of variant entries. Each
entry contains the variant's feature predicate, the variant body, and the
priority. The runtime selects the first entry whose predicate is satisfied by
the target's runtime feature mask. The target supplies the runtime feature
mask through the target runtime block or an imported immutable global; the
mask is a bit vector over the recognized target feature set. On x86-64 the
backend may compute the mask from `CPUID` and `XGETBV`; on AArch64 from the
`ID_AA64*` system registers; on Wasm and component from an immutable imported
global or a host-provided feature descriptor; on the board from the board
block or a compile-time constant. The feature mask is target state; it is not
part of the source program's observable values.

A feature check is an explicit operation that tests the runtime feature mask.
It is legal only in a function that has more than one feature variant, and
its result may guard only a call to a variant whose feature set is a subset of
the checked features. A feature check that tests an undeclared feature is
rejected with V711. A variant that requires a feature absent from the
descriptor is rejected with V711. A dispatch table with no matching variant
traps with T33. The dispatch table and feature checks are preserved by
inlining, cloning, and specialization; a specialized copy carries the union
of the caller's and callee's feature requirements and its own dispatch entry.

The linker may mix modules with different feature sets only when every
cross-module call to a function whose feature set is not a subset of the
caller's feature set is guarded by a feature check or dispatched through a
dispatch table, and the linker records the feature union and every dispatch
edge. An unguarded cross-feature call is rejected with V732. A linker must
not silently merge two modules with different feature sets into one function
body. A module with `feature_dispatch none` may not be merged with a module
whose feature set differs. The target descriptor, feature variants, dispatch
tables, feature mask ABI, and feature checks are part of the module identity
and of every cache key.

## 7. Object format, linkage, relocation, and code model

The object format is fixed by the target profile: `elf64` for the x86-64 and
AArch64 ELF profiles, `elf32` for the board profile, `wasm` for the Wasm and
component profiles, `macho64` for the Darwin profiles, and `coff64` for the
Windows profiles. A descriptor whose object format differs from its profile
is rejected with V714.

Only globals carry linkage and visibility. A function has neither field: it
is module-internal unless it is exported, and an exported function is external
with default visibility. An import is external. A dynamic import or export is
an external declaration with dynamic symbol metadata; a dynamic symbol is
still a function or global declaration.

### 7.1 Relocation models

| Model | Meaning | Allowed profiles |
| --- | --- | --- |
| `static` | Every relocation is resolved at emission or static link time. No dynamic loader, dynamic symbol table, PLT, or GOT is required. | every v1 profile |
| `pic` | Position-independent code. References to interposable symbols use GOT and PLT; the image can be loaded at an arbitrary base or linked into a shared object or DLL. | ELF64 hosted, Mach-O, PE/COFF |
| `pie` | Position-independent executable. The loader relocates the image base and resolves dynamic imports; the image is an executable with a dynamic loader. | ELF64 hosted, Mach-O |
| `dynamic` | Dynamic executable or module at a fixed or load-chosen base. The loader resolves dynamic imports and exports; PLT, GOT, and dynamic sections are present. | ELF64 hosted, Mach-O, PE/COFF, Wasm, component |

A descriptor with a relocation model outside the profile's allowed set is
rejected with V715. The static model is the default for freestanding and board
profiles. The dynamic model requires `coda.v1.dynamic` and a non-`none`
`dynamic_linking` value. A `static` descriptor with `dynamic_linking` other
than `none` is rejected with V722. A `pie` or `dynamic` descriptor with
`dynamic_linking none` is rejected with V722. A `pic` descriptor may have
`dynamic_linking none` when the profile has no loader; otherwise it uses the
profile's dynamic symbol rules.

The small code model requires all code and static data to be reachable within
the target's small-model address range. A reference that cannot be represented
is rejected with V813. The code model is `small` for every v1 profile. A
descriptor with `code_model large` is rejected with V716.

### 7.2 Linkage, visibility, and symbol versioning

The linkage values are `private`, `internal`, `external`, `weak`, and
`linkonce`. The visibility values are `default`, `hidden`, and `protected`.
A linkage or visibility outside the set is rejected with V209 or V210.

ELF64 and ELF32 support every linkage and visibility. Mach-O supports every
linkage and visibility; `weak` and `linkonce` map to a weak definition, and
`hidden` sets `N_PEXT`. PE/COFF supports `private`, `internal`, `external`,
`weak`, and `linkonce` for objects; visibility `default` is supported, and
`hidden` or `protected` is rejected with V709 unless the binding lowers it to
a private or internal symbol. Wasm supports `private`, `internal`, and
`external`; `weak` and `linkonce` are rejected with V709; the only supported
visibility is `default`, and `hidden` or `protected` is rejected with V709. An
`external` linkage global must be exported on Wasm; a non-exported `external`
global is rejected with V709. A Wasm module has no symbol table beyond its
imports and exports; the export declaration is the public boundary.

In a dynamic model, a symbol with `default` visibility is interposable unless
the module marks it `hidden` or `protected`, the object format's two-level
namespace or protected-symbol rule prevents interposition, or the module is
linked with `-Bsymbolic`-equivalent semantics recorded in the link record. A
`hidden` or `internal` symbol is not interposable and is not exported. A
`protected` symbol is exported but is not interposable within the defining
object. A `weak` or `linkonce` symbol may be overridden by a strong definition
and participates in interposition. A dynamic import is resolved by the loader
according to the target's lookup order; an unresolved dynamic import is a
load-time error or a trap with T32.

Symbol versioning is fixed by `symbol_versioning`:

- `elf`: ELF64 uses `.gnu.version`, `.gnu.version_d`, and `.gnu.version_r` as
  required by the dynamic symbol table. A versioned import names the required
  version; a versioned export names the defined version. A missing or
  incompatible version is a load-time error.
- `macho`: Mach-O uses the two-level namespace and the library's versioned
  install name; there is no ELF-style per-symbol version table. A dynamic
  import names the library and symbol; a library version mismatch is a
  load-time error.
- `pe`: PE/COFF uses the import library name and the exported symbol name.
  The library version is recorded in the import descriptor and the binding
  record. A symbol version mismatch is a load-time error.
- `wasm`: Wasm uses the import module and field name and the export name. A
  dynamic symbol version is recorded in the `coda.dynamic` custom section; a
  host loader resolves the version. A missing version is a load-time error.
- `component`: the component world version and the Canonical ABI revision are
  the version identity; a world or ABI mismatch is rejected with V738 or V730.
- `none`: no dynamic symbol versioning is available; a dynamic symbol request
  is rejected with V722.

A linkage or visibility that the object format does not support is rejected
with V709. A symbol decoration that collides or violates the target ABI is
rejected with V717. A dynamic symbol that violates the profile's dynamic
rules is rejected with V733.

### 7.3 Per-format rules

**ELF64.** The ELF64 writer emits a relocatable ELF64 object, a static
executable, a position-independent executable, or a shared object as selected
by the relocation model. The dynamic model emits `.dynsym`, `.dynstr`,
`.hash` or `.gnu.hash`, `.dynamic`, `.rela.dyn`, `.rela.plt`, `.plt`, `.got`,
and `.got.plt` as required; the static model emits none of those. The ELF64
ET_EXEC image may have a section header table when it carries debug or ABI
extension sections; the loadable segments are unchanged by the presence of
non-alloc sections. The ELF64 dynamic loader is named by `PT_INTERP`; the
loader path is fixed by the profile (`/lib64/ld-linux-x86-64.so.2` on x86-64
Linux and `/lib/ld-linux-aarch64.so.1` on AArch64 Linux). A dynamic image has
`PT_DYNAMIC`, `DT_NEEDED` entries for its dynamic dependencies, and a
`DT_CODA_ABI`-equivalent note or section carrying the ABI version record. The
ELF64 backend is defined in [`22-elf64.md`](22-elf64.md).

**ELF32 board.** The ELF32 writer emits a relocatable ELF32 object or an ELF32
executable for the `thumbv7m-unknown-none-eabi` profile. The board profile has
no dynamic model. The raw flash output is a flat image with the vector table
at offset zero, the board flash header, the code and read-only data, and the
initialized data image; it carries the ABI version record in the flash header.
The board backend is defined in [`23-backends.md`](23-backends.md).

**Mach-O.** The Mach-O writer emits an `MH_OBJECT`, an `MH_EXECUTE`, or an
`MH_DYLIB` as selected by the relocation model. The dynamic model emits
`__TEXT,__stubs`, `__DATA,__got`, `__DATA,__la_symbol_ptr`, and
`__DATA,__nl_symbol_ptr` as required; the static model emits none. The
Mach-O executable has `LC_DYLD_INFO_ONLY`, `LC_LOAD_DYLINKER`, and
`LC_LOAD_DYLIB` for libSystem when it is dynamic. The Mach-O backend is
defined in [`23-backends.md`](23-backends.md).

**PE/COFF.** The COFF writer emits a COFF object, a PE image, or a PE DLL as
selected by the relocation model. The dynamic model emits the import
directory, the IAT, and the export directory as required; the static model
emits none. The PE image has `IMAGE_DLLCHARACTERISTICS_DYNAMIC_BASE` set only
when the relocation model is `dynamic` and a base relocation table is emitted.
The PE/COFF backend is defined in [`23-backends.md`](23-backends.md).

**Wasm.** The Wasm writer emits a core module or a component as selected by
`wasm_profile`. A core module has no relocations; every function index, table
index, global index, type index, memory index, and data-segment offset is
resolved before emission. Dynamic linking is module linking: imports and
exports are resolved by the host or component linker, and a `coda.dynamic`
custom section records symbol names, kinds, signatures, versions, and required
features when `coda.v1.dynamic` is declared. The component profile emits a
component with a core module, canonical lift and lower operations, WIT
imports and exports, and the component identity. The Wasm backend is defined
in [`21-wasm.md`](21-wasm.md).

A `global` with `constant` is read-only after initialization. In Wasm, a
mutable global that is imported or exported requires the `mutable-globals`
feature; a module that lacks it is rejected with V706 or V711. An ELF64,
ELF32, Mach-O, or PE/COFF global that is `constant` is placed in a read-only
section; a write through a pointer to a read-only global is rejected by the
verifier with V612 when the origin is known, and traps with T6 at run time
otherwise.

## 8. Freestanding, Wasm, component, and board profiles

### 8.1 Freestanding targets

`freestanding true` means the module has no libc, no CRT, no language runtime,
no host operating system service, and no dynamic loader. The v1 freestanding
profiles are `x86_64-unknown-none`, `aarch64-unknown-none`, and
`thumbv7m-unknown-none-eabi`. The verifier enforces the following syntactic
contract:

1. A freestanding module has no `import` declarations. The v1 freestanding
   target profiles declare an empty import set. An import is rejected with
   V710.
2. A freestanding module may not use address space 6. It is not declared by the
   freestanding profile and is rejected with V707.
3. A freestanding module may not use `alloc` with kind `heap` or `arena`,
   because the profile provides no allocator. The allocation is rejected with
   V706. `alloc` with kind `stack` is allowed.
4. A freestanding module may not use `trace` unless the target profile
   declares a trace sink. The v1 freestanding profiles declare none; the
   instruction is rejected with V706.
5. A freestanding module may not rely on an ambient stack limit, an ambient
   allocator, or an ambient entry stub. The entry symbol and its protocol are
   defined in section 9. A stack overflow is the target's trap T19; the
   verifier records the resource contract but does not prove the absence of
   overflow.
6. A freestanding module may export functions and globals with `c` or the
   target's explicit convention. It may not export a `coda` function except
   through the entry symbol rule of section 9.
7. A freestanding module may use `coda.v1.exceptions` with the `board`
   unwinding model. The board or the image supplies the unwinding tables and
   the unwinder entry points; the module does not assume a libc unwinder. A
   freestanding module that declares `coda.v1.exceptions` but provides no
   unwinding table or no personality entry is rejected with V729.
8. A freestanding module may use `coda.v1.gc` with the `manual` GC model. The
   module provides the collector and barrier functions; no ambient collector
   is assumed. A GC operation that requires an ambient collector is rejected
   with V728.
9. A freestanding module may use `coda.v1.debug`; the debug sections are
   non-alloc and are not loaded. A freestanding image that carries debug
   sections must keep the loadable image unchanged when the debug sections are
   stripped.
10. A freestanding module may use `coda.v1.feature_dispatch`; the runtime
    feature mask is supplied by the board block, an immutable global, or a
    compile-time constant. A feature check that has no source for the mask is
    rejected with V725.

An explicit C boundary does not authorize linking libc into a freestanding
distribution. A module that declares `freestanding true` and uses an import is
rejected with V710 even if the import's effect set is `external`. The
freestanding flag is part of the descriptor and of the module identity.

### 8.2 Wasm profiles

The `wasm_profile` field selects one of three profiles on a Wasm triple, and
is absent or `none` on a non-Wasm triple. The triple and the profile must
agree: `wasm32-unknown-unknown` uses `core32`, `wasm32-wasi` uses
`wasi_preview1`, and `wasm32-component` uses `component`. A different profile
on a Wasm triple, or `none` on a Wasm triple, is rejected with V713. A Wasm
profile name on a non-Wasm triple is rejected with V712.

`core32` uses linear memory 0, 32-bit memory offsets, `i32` for integers up
to 32 bits, `i64` for 64-bit integers, `f32` and `f64` for floating point,
and function references through tables. It has no WASI imports. Every import
is a host function declared by the module with `cc wasm` and an explicit
effect set. No host service is inferred from the target. The module exports
`coda_entry` as defined in section 9. The backend may also export `memory`
when the module uses linear memory. Dynamic linking is module linking through
imports and exports; the `coda.dynamic` custom section records the dynamic
symbols when `coda.v1.dynamic` is declared. Exception handling uses the
`exception-handling` target feature and Wasm tags; the module records its
landing pads and exception tables in the `coda.eh` custom section. GC uses
linear memory 0, a shadow stack, and the `coda.gc` custom section; the
`gc_model` is `tracing`. Debug uses the `name` custom section and the
`coda.debug` custom section; `debug_model` is `wasm_name`. TLS uses address
space 6 mapped to a thread-local base in linear memory 0 and requires
`threads`.

`wasi_preview1` uses explicit `wasi_snapshot_preview1` imports and no
component types. The module's import symbol is the Preview 1 function name;
the backend writes the import under `wasi_snapshot_preview1.<name>`. The
accepted Preview 1 import names are `args_get`, `args_sizes_get`,
`environ_get`, `environ_sizes_get`, `clock_res_get`, `clock_time_get`,
`fd_advise`, `fd_allocate`, `fd_close`, `fd_datasync`, `fd_fdstat_get`,
`fd_fdstat_set_flags`, `fd_fdstat_set_rights`, `fd_filestat_get`,
`fd_filestat_set_size`, `fd_filestat_set_times`, `fd_pread`, `fd_prestat_get`,
`fd_prestat_dir_name`, `fd_pwrite`, `fd_read`, `fd_readdir`, `fd_renumber`,
`fd_seek`, `fd_sync`, `fd_tell`, `fd_write`, `path_create_directory`,
`path_filestat_get`, `path_filestat_set_times`, `path_link`, `path_open`,
`path_readlink`, `path_remove_directory`, `path_rename`, `path_symlink`,
`path_unlink_file`, `poll_oneoff`, `proc_exit`, `proc_raise`, `sched_yield`,
`random_get`, `sock_accept`, `sock_recv`, `sock_send`, and `sock_shutdown`.
A module that imports another name is rejected with V706. The module's import
signature must match the pinned Preview 1 signature for that name; a mismatch
is rejected with V705. The backend emits a `_start` wrapper that calls
`coda_entry` and exports `memory`; `_start` is generated, not a Coda symbol.
The backend may also generate the private trap sink and checked-memory
sequences described in `backend-wasm.md`. The accepted Preview 1 import set
contains no allocator, so a `wasi_preview1` module uses only `alloc` with kind
`stack`; `alloc` with kind `heap` or `arena` is rejected with V706.

`component` uses a pinned WIT world, Wasm32, UTF-8, and the Canonical ABI. The
world and the ABI revision are descriptor fields in the component block of
section 2.2. The module's exported functions map to WIT functions by name; the
Canonical ABI performs lifting and lowering at the boundary. A component
module does not use the raw `coda_entry` protocol. The v1 backend emits
component modules. The component backend generates `coda_realloc` and
`coda_post_return` as private core functions, uses the declared allocator
import for allocation, validates strings, lists, records, variants, tuples,
flags, and handles, enforces the borrow scope, and consumes `own` handles
exactly once. Async component proposals and memory64 are outside v1. The
component identity is the tuple of the target descriptor digest, the WIT
world content digest, the WIT world version, and the Canonical ABI revision.
The tuple is recorded in the descriptor, checked interface kind 1, artifact
kind 5, and every cache key for the component target.

### 8.3 Board profile

The board profile is `thumbv7m-unknown-none-eabi` with `coda.v1.board`. The
descriptor carries the board block of section 2.3. The backend emits the
vector table, the startup sequence, the interrupt vectors, the memory map, and
either an ELF32 image, a raw flash image, or both.

The vector table is at `board.vector_table` and contains `interrupts + 16`
four-byte entries. Entry 0 is the initial stack pointer `board.stack_top`;
entry 1 is the reset vector, the address of `board.startup`; entries 2 through
15 are the ARMv7-M system exception vectors (NMI, HardFault, MemManage,
BusFault, UsageFault, and the reserved vectors); entries 16 through
`interrupts + 15` are the external interrupt vectors. The reset handler is
the Coda function named by `board.startup`. Its Coda signature is
`(state) -> (state)` with effects `{ external, trap }`; its physical ABI
signature is `() -> ()` because calling-convention lowering erases the state
token. The backend emits a generated reset prologue at the function entry
that sets `SP` to `board.stack_top`, copies the initialized data image from
flash to RAM at `board.ram_base`, and zeroes the BSS region, then executes
the Coda handler body. The generated epilogue calls `coda_entry`, stores the
returned status in the board status word, and enters the board halt sequence.
The prologue and epilogue are not Coda symbols; `board.startup` is.
An interrupt handler is an exported function named `coda_irq_<n>` with
`cc aapcs32`, signature `() -> ()`, and effects `{ external, trap }`. The
vector table entry `n + 16` points to `coda_irq_<n>`. A missing handler uses
the default handler, which traps with T36. The vector table, startup, and
interrupt handlers are validated with V734.

The raw flash image starts with the vector table at offset zero, followed by a
64-byte flash header aligned to 16 bytes, followed by the code and read-only
data, followed by the initialized data image. The flash header contains the
magic `CODAFLSH`, version 1, the 42-byte ABI version record, the entry
address, the initialized data load address, the initialized data size, the BSS
start and size, and the board identity. The flash header is non-executable
data. The raw flash image has no ELF header, no program headers, and no
relocations. The ELF32 output uses the same code, data, vector table, and
ABI record in an ELF32 container. The board profile has no dynamic linking,
no thread-local storage, no trace sink, no heap allocator, and no ambient
runtime. The board may provide unwinding tables and a GC collector through
defined symbols in the module or the board runtime; the module does not
assume a libc.

## 9. Entry symbol and executable profile

A module that is published as an executable declares exactly one entry
symbol. The entry symbol is `coda_entry`. It is an exported function with an
external convention: `c` on native targets, `wasm` on Wasm targets, and
`aapcs32` on the board. Its physical ABI signature is `() -> (i32)`. Its Coda
signature is either `() -> (i32)` with no state effects, or
`(state) -> (i32, state)` with at least one state effect. The state token is
not part of the physical ABI; it is erased by calling-convention lowering. A
different physical signature, a missing export, or an entry that uses `coda`
is rejected with V705.

The target runtime calls the entry. The initial state token is a compile-time
token; it is not passed physically. The entry returns an `i32` exit status.
On ELF64, Mach-O, and PE/COFF the backend emits a generated entry stub or
platform wrapper that sets up the initial stack, calls the entry, and exits
with the returned status. On `core32` the backend exports `coda_entry` with
the Wasm signature `() -> i32`. On `wasi_preview1` the generated `_start`
wrapper calls `coda_entry` and returns from `_start`; a nonzero status is
passed to `proc_exit` when the module imports `proc_exit`, and otherwise the
wrapper traps. On `component` the entry is defined by the WIT world, and
`coda_entry` is not used. On the board the generated reset sequence around
the Coda startup handler calls `coda_entry` after initializing memory and
stack; the status is stored in the board status word and the reset handler
halts. A module published as an object or a
library does not require `coda_entry`.

A module may export additional functions with external conventions. Each such
export is a public symbol with the target's symbol decoration. A module may
not export a function with `cc coda` under any name, including `coda_entry`;
the entry symbol itself uses an external convention. An import may not use
`coda`. A dynamic executable resolves its dynamic imports before it calls
`coda_entry`; an unresolved dynamic import prevents the process from starting
and is reported as a load-time error, not as a return status.
