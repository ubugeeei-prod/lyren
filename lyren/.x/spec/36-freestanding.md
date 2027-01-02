# Foreign interoperability and freestanding systems

[35 · External boundaries, profile 1](35-abi.md) · [Contents](README.md) · [37 · Design decisions](37-decisions.md)

## One foreign contract

Every explicit foreign binding carries a [contract](35-abi.md#native-signature-agreement) (module visibility alone never exports a symbol). Generate matching declarations, layout assertions and a versioned manifest from one resolved signature; import only the supported declarative header subset (requiring preprocessed snapshots with pinned macros/target when conditional compilation matters). Reject unsupported conventions, bitfields, unchecked flexible arrays and ambiguous packing; never run a header generator implicitly during ordinary builds.

Use flat unmangled C symbols for the common surface, publishing C headers, Rust/Zig declarations, thin C++ wrappers and a bidirectional sidecar fingerprint (covering target, convention, symbol bytes, signedness, layout, validity, borrows, error protocol, callback lifetime and deallocator). Reject disagreements before linking; untyped binaries need explicit `unsafe` imports. Support object/archive output without entry points or implicit init; keep cross-language LTO optional (foreign objects are opaque unless exact IR, target and effect contracts are supported).

| Peer | Required boundary |
| --- | --- |
| C | Fixed-width scalars, explicit lengths, C records, opaque handles, exact prototypes (including `(void)`). |
| C++ | [C linkage](https://eel.is/c++draft/dcl.link), nonthrowing wrapper, trivially copyable standard-layout records; catch exceptions inside wrapper; keep classes/templates/containers behind handles. |
| Zig | [`extern struct` and C calling convention](https://ziglang.org/documentation/0.15.2/); translate slices to spans and error unions to status protocol; never rely on default Zig layout. |
| Rust | [`repr(C)`](https://doc.rust-lang.org/reference/type-layout.html) aggregates and [`extern "C"`](https://doc.rust-lang.org/reference/items/external-blocks.html) calls; keep `Vec`/trait objects/references/unspecified enums inside Rust; block panics at boundary. |

Handles are opaque outside their owner; record ownership transfer at success return and keep allocation origin through release. Callbacks pair `(fn_ptr, ctx_ptr)` with explicit borrowed or registered lifetime, thread affinity, reentrancy, cancellation and quiescence (reject calls after revocation; drain in-flight calls before freeing context). C strings need explicit encoding, length including terminator and interior-NUL rules; prefer length-bearing UTF-8 spans. Zero-copy needs validity, lifetime and aliasing evidence (no invisible allocating conversions). [Peer fixtures](../tests/interop/README.md) cover all four languages bidirectionally per compiler/target (test peers against a reference peer first; do not assume C++/Rust ABI stability across compilers).

## Header import and peer generation

Profile 1 targets C17 in both directions: generate a raw interface first, attaching safety claims only from checked Lyren declarations and reviewed assumptions (a matching header proves neither implementation nor memory safety).

**Build inputs.** Two [build actions](33-build.md): *import* maps `(preprocessed snapshot, target profile, symbol selection, optional checked bindings)` to a Lyren module + manifest; *generation* maps `(checked bindings, profile, peer languages)` to peer declarations, layout checks and the same manifest. No source directives, global search paths or automatic public scans. Snapshots contain preprocessed declarations, data model, layout options and resolved typedefs (fixed-width typedefs are predefined only if recorded). Preprocessing runs as a separate pinned action; the importer never runs a compiler, loads libraries or probes the host, rejecting leftover directives, unknown packing or silently dropped attributes.

**C declaration subset.** Parse declarations first, follow typedefs and the transitive closure of selected prototypes, reject malformed/conflicting redeclarations, and require one compatible identity per selected name (report unsupported reachable items at their token with selection path; missing symbols or refused dependencies fail the action; unreachable declarations are ignored).

| C declaration | Raw Lyren surface |
| --- | --- |
| `(void)` param / `void` return | Unit input / unit result |
| Exact 8/16/32/64-bit integer | Same width and signedness on target |
| `float` / `double` | `f32` / `f64` (matching format and calling class) |
| `const T *` / `T *` | `ptr T` / `ptr_mut T` (`void *` -> opaque data identity, no stride) |
| Incomplete record pointer | Pointer to header-scoped opaque identity |
| Complete tagged/typedef `struct` | Explicit `c` layout with certified offsets, size, alignment |
| Function pointer | Matching `code.entry` when representable |

Resolve C parameter adjustments (array params -> pointers without inferred length; ignore top-level param `const`; keep pointee qualifiers). Recursive records may recur through pointers. Reject incomplete by-value fields, variadics, `f()`, bitfields, unions, flexible/unsupported arrays, vector extensions, `volatile`/`atomic`, unsupported scalars, macros/inlines, and guessed enum widths or plain `char` signedness (wrap in C adapters).

For `uint32_t ly_scan(const uint8_t *data, uint64_t len);`, raw import yields:

```lyren
let env.core.(num.(u8, u32, u64), ptr.(ptr, unsafe))

let ly_scan : ptr u8 -> u64 -> u32 / unsafe := foreign (
  symbol     := "ly_scan",
  target     := "x86_64-linux-none",
  convention := "sysv64",
  failure    := "infallible",
)
```

All header-only imports carry `unsafe` (even numeric-only ones). Never infer purity, non-retention, disjointness, NUL-termination, ownership, element count, callback lifetime or status protocol from names, `const`, `restrict` (an obligation, not evidence) or adjacent args; unknown conventions/layouts cannot be rescued by `unsafe`.

A raw pointer result preserves C null. Header import leaves its
[extent](35-abi.md#raw-pointer-results) absent. Only a checked binding
can attach it, and header generation preserves that evidence in the
manifest. Reimporting the header alone gives no bounds.

**Checked adapters & round trips.** Richer bindings come solely from [native contracts](35-abi.md#native-signature-agreement) (one binding per symbol, checked against expanded prototypes, assumptions in trust report; changing units/origins/release/admission requires rechecking even if the object is unchanged). Emit peer imports for Lyren exports and provider declarations/wrappers for Lyren imports (no stubs, keep symbol spellings, require explicit local renames for collisions, assert every public record's size/alignment/field offsets). See [peer fixtures](../tests/interop/README.md), [header cases](../tests/abi/link/headers.lyr) and [status/view pairs](../tests/interop/status.md).

| Peer | Consumer and provider rules |
| --- | --- |
| C17 | Guarded prototypes and definitions in separate units; exact target types. |
| C++20 | Shared C header under `extern "C"`, `noexcept` adapters; refuse throwing paths without local translation. |
| Rust 2024 | `unsafe extern "C"`, explicit export names, raw pointers, `repr(C)`, explicit `unsafe` blocks. |
| Zig 0.15.2 | `extern` declarations, exported C entry points, `extern struct`, nullable addresses preserved. |

Preserve C `NULL` on empty spans (never forming Rust refs or Zig nonnull pointers from it), keep outputs uninitialized until success, pass status codes unchanged, prevent copies on owning wrappers and run release once (expose only raw boundaries if a peer cannot enforce a duty; never silently allocate, copy, add exceptions or require `libc`). Emit deterministically in dependency order (forward-declaring opaque tags, breaking ties by unsigned symbol bytes, stable unnamed-param names), publish atomically, and include snapshot/tools/selection/contracts/options in the build key. Reimporting a generated C header reproduces the call layout (recovering the full contract only with matching reviewed evidence, rejecting stale evidence before linking; round trips never prove foreign code safe).

## Registered callbacks

Retaining APIs use a linear owner (unlike synchronous [callback loans](35-abi.md#foreign-target-arms-and-callback-loans), which cannot escape). Safe adapters must establish:

1. Reserve stable, pinned storage for context and admission state before publication (keeping code live, captures/regions, registration identity, revocation right and named storage provider).
2. Either require peer non-reentry during registration or open admission only after initialization; failed publication closes admission, drains calls and leaves no usable token.
3. Order admission and revocation on live storage: admission takes an in-flight hold before reading context; revocation waits for holds; subsequent admissions see closed. Never read stale contexts or reuse identities while late calls could alias them.
4. Keep normal capture checks (`send` cross-thread, `sync` concurrent reads, serialized non-reentrant exclusive captures; callbacks cannot block on their own completion, only request revocation).
5. Consume the owner on close (preserving the duty across cancellation/async cleanup and keeping the owner live for retry on failed close without quiescence proof). Free context and end loans only after last invocation and no-new-entry guarantee; reclaim admission storage only once the peer stops reaching it (otherwise require a longer-lived gate or reject the safe adapter; a generation counter alone never extends storage lifetime).

Scopes may own/discharge registrations; borrowed captures must live through every close path (unbounded registrations cannot borrow stack). No implicit heap, refcount or global table.

## Dynamic linking and plugins

Target contract for explicitly hosted native applications (loader and conformance adapter not implemented by this text; [distribution contract](32-toolchain.md#distribution-and-trust) still applies).

**Binding time.** Choose providers per interface in the [build graph](33-build.md). A plugin implements an ordinary typed product of operations (no plugin keyword, global registry or special syntax):

| Selection | Resolution | Lifetime |
| --- | --- | --- |
| Static (default) | Link reachable definitions | Program |
| Startup | Hosted loader resolves before entry | Program |
| Runtime | Named provider opens artifact and binds contract | Owned image |

Static selection specializes to direct calls with zero loader, plugin table, version lookup, guard, refcount, startup action or dead alternatives (verified via [size gates](#size-and-linkage-gates)). Reject reachable dynamic selection in freestanding profiles (runtime guards do not discharge it; statically excluded arms add no demand). Startup failure prevents entry; runtime failure is a value (never switch modes on failure). Dependencies, public bindings or filenames grant no runtime load permission. Dynamic code is outside conversion, proof checking and build evaluation (Wasm components use [Wasm rules](35-abi.md#webassembly)).

**Interface versions.** Publish `(interface_id, major > 0, minor >= 0)` (`u32`, distinct from manifest schema, package release and instance). Imports specify `(id, required_major, min_minor, target_profile, ordered_slots)` with exact symbol, platform version and [resolved contract](35-abi.md#native-signature-agreement):

1. Check supported schema, exact target profile (convention + CPU features), `id` equality, `major` equality and `provided_minor >= min_minor` numerically (never from filenames).
2. Resolve every required slot once by full normalized contract (not just layout); extra exports are ignored for binding, while artifact dependencies/capabilities still check (missing required slots fail even at higher minors).
3. New independent exports may bump minor; removing/changing slots needs a new major or compatibility adapter; preserve [semantic compatibility](44-packages.md#api-compatibility-and-release-increments) (one artifact may export both v2 and v3 via distinct bindings; e.g., requesting `codec 2.3` accepts `2.4` with matching contracts, rejects `2.2`, `3.0`, or a `2.4` changing a borrowed result to owned).
4. Optional features are separate extension products (`none` only on absence; incompatible extensions error, never hiding malformed manifests or denied capabilities).

**Opening an image.** First hosted profile: Linux x86-64 ELF / System V with exact ELF symbol versions (no unversioned fallback, eager binding, origin/version verified transitively, hidden symbols unavailable, no default-symbol hijacking). Explicitly supplied `env.std.link` providers expose effects, storage, sync and failures:

- `open`: consumes a grant for a verified artifact + dependency closure -> linear image owner or failure. Validates identity, manifest, target, versions, deps, imports and init policy before running code, binding verified bytes directly to the mapping (no verify-then-reopen, ambient search, fallbacks, implicit ctors/dtors, lazy binding, or unsupported relocations/TLS).
- `bind`: borrows owner and lends an ordinary record of functions, `ref {r} image -> ref {r} codec`, which only `env.std.link` makes of the slots; resolves all slots atomically (no callable prefix on failure; releases provisional holds in reverse order; explicit init after binding with cleanup on init failure).
- `close`: consumes owner on success; recoverable failure returns owner + phase for retry (providers unable to unload safely offer process lifetime only; logical close != guaranteed physical reclamation).

The loader is Lyren code over operations for page protection and for a call at a checked address. It relocates the verified bytes itself and never calls `dlopen`.

**Manifest.** A text file beside the image has one fact on each line in a fixed order, `schema` first: target, interface, version, ordered slots with their full normalized contracts, dependencies, init policy and the digest of the whole image file. The grant names the digest of the manifest, so grant, manifest, image and dependencies form one chain. The loader takes the digest function as a [provider](32-toolchain.md#cryptographic-providers).

Check errors in order (unsupported profile, denied grant, invalid manifest, target/version mismatch, missing symbol, contract mismatch, provider failure, busy), reporting the first failing slot in declaration order without retries. Native plugins share host authority (sandbox untrusted code via an isolated provider).

**Image loans and replacement.** Each `open` yields a fresh instance identity; bindings retain an [image loan](26-destruction.md#loans-of-results-callbacks-and-failures) through partial applications, dictionaries, futures, callbacks and image-resident destructors/release functions (copied scalars and pure caller-buffer views drop the loan once no image code is needed). Lookups never yield process-lifetime [code pointers](35-abi.md#code-pointers); static close conflicts are rejected; dynamic sharing needs an explicit checked admission gate (no global counter). State transitions `active -> draining -> shutdown_complete -> closed` (no reopen to active): close admission atomically with call holds, drain calls/[registrations](#registered-callbacks)/release duties (keeping private cleanup usable; never wait on self; cancellation preserves close duty), run shutdown once then unmap and release deps in reverse order (mapping-failure retries skip shutdown). Replacement opens/checks/initializes a fresh instance, swaps admission atomically, drains old work on the old instance (never retargeting handles/vtables/destructors/futures), and migrates state explicitly. See [models](../tests/abi/dynamic/models.lyr), [providers](../tests/abi/dynamic/providers.lyr) and [ELF peer probe](../tests/interop/dynamic.md).

## Web hosts

The [Wasm profile](35-abi.md#webassembly) fixes value representation and loan release points. Record profile, memory grant, host signatures and protocol version in build inputs; deriving JS glue/types cannot change Wasm bytes; fail unsupported selections before guest work and never retry under another profile.

**Synchronous calls.** For [core libraries](../../build/web/core.md), public functions of the final unit are entry points (instantiation does not run `main`). Default memory is private and exported; `--import-memory` requires unshared `env.memory >= lyren.memory` minimum, re-exported, with the zeroed guest prefix reserved exclusively. Safe adapters check slices against one live host region (`host_buffer()` exact range or extra pages above declared minimum, excluding rounding padding): unsigned offset/count, aligned `base <= start <= end`, `count <= floor((end - start) / stride)`, widened end check, empty-only at `end`, plus element validity and loan checks (indirect results need aligned disjoint storage; raw exports trust callers). Zero-copy needs same instance, live storage, no host conflict/reentry/growth/suspension (growth by either side never expands or moves the negotiated buffer, and a library takes only pages that its own requests gave; copy to owned storage before waits). The [temporary heap](../../build/web/core.md#temporary-storage-across-calls) is separate from `host_buffer()`, rewinding only when no new allocation escapes (preserving earlier live results on success/typed failure; traps give no cleanup guarantee). Reconstruct fields via the [ABI map](../../build/web/core.md) (checking tags first on fallible calls; e.g., `[0, 7, 1.25]` in [fields.lyr](../../../tests/compiler/wasm/core/fields.lyr) is `(1.25, 7)`; opaque columns give no dereference right).

**Suspension, completion and host objects.** Named [poll operations](../../build/web/promises.md) use declared `async`/host effects (JS Promises supply completion, not extra authority). Copy text/bytes before suspension; hold mutable destinations exclusively until completion/cancellation; validate replies before writing (leave destinations intact on failure/cancel). Match completions to `(run, request issuance)` (retire entries before signalling abort despite reentrant listeners; commit current entry at most once; discard stale completions releasing returned resources; JS exceptions/rejected Promises reject the run without inventing `errno`). [JSPI](../../build/web/jspi.md) suspends one Wasm stack for immediately awaited numeric calls (requires engine support; aborts end waits without preempting loops; WASI streams use their world with no JS callback table). Host JS objects behind provider ops (e.g., [streams](../../build/web/promises.md)) are owned by the provider scoped to `(instance, run)` (not core argument types, unrecoverable from guest integers), obeying standard owner/loan/close/drain/cancel-dispose rules with retired identities and no reliance on JS finalizers.

## Capability ladder

Resolve capabilities per reachable operation (including defaults, panics, cleanup, helpers, instantiations and exported callbacks):

| Profile | Allowed assumptions |
| --- | --- |
| `no_std` | `env.core`, freestanding re-exports, explicitly supplied services; no ambient OS or std runtime. |
| `no_heap` | No general heap; fixed caller storage and bounded region providers allowed. |
| `no_alloc` | No dynamic reservation (including arena suballocation); fixed local/static storage allowed. |
| `freestanding` | `no_std`, no CRT/`libc`/host startup/OS services/dynamic loader; explicit board allocator allowed. |
| `bare minimum` | `freestanding` + `no_alloc`, no TLS, unwinding, ambient entropy, hidden init or runtime threads. |

A product selects a row by `capability := freestanding` in its [configuration](33-build.md), and no command line option changes it. A target without a host has at least `freestanding`; a product may ask for a stricter row and never for a looser one. Refuse the first reachable operation outside the row before code generation.

Bounded stack remains a resource in all profiles. Linux self-host uses direct kernel services (not bare-metal); hosted Darwin linkage is separate. Unverified foreign objects never satisfy `no_alloc` without a reviewed contract and link audit.

## Board contract

Initial board target: little-endian Cortex-M3 Thumb, soft-float base [AAPCS32](https://github.com/ARM-software/abi-aa/blob/main/aapcs32/aapcs32.rst) (`u8`/`u16`/`u32`, signed peers, 32-bit pointers, C-layout records, natural alignment; no HW float, OS, process exit or system allocator). Board descriptors declare CPU/features, address spaces, memory ranges/permissions, reset/fault entries, vector slots, interrupt priorities, stack bounds, section placement, init and halt policy (never inferred from host).

Require disjoint nonwrapping flash/SRAM, vector table at board base aligned to `>= 128` bytes and next power of two covering the table, 8-byte aligned exclusive initial SP in/at top of SRAM, Thumb bit set on reset PC and implemented handlers pointing to executable code, all required handlers present, and vector table/handlers/registration sections rooted before dead stripping (explicit vs generated reset shim are mutually exclusive).

Before enabling interrupts: set SP, copy initialized data flash -> RAM, zero `.bss`, leave `noinit` untouched (no typed read without init proof), and enter the checked nonreturning entry. Keep MMIO separate from RAM (`volatile` + target barriers), reject unsupported atomics unless interrupt/sync assumptions are stated (never substitute locks in interrupts), forbid handlers from blocking/allocating/unwinding/suspending/taking interrupted locks, and bound nesting and every reachable frame (including hardware stacking, alignment, saves, faults; unbounded indirect calls/recursion fail hard budgets). Traps enter an explicit nonreturning board policy (bare minimum defaults to a halt loop with no text formatting; aborting faults are not cleanup paths; never rely on unwinding for mandatory cleanup). Emit loadable ELF + optional raw flash image (load addresses + board gap fill, no `.bss`/huge holes) with address map, rejecting overlapping/oversized regions before publishing.

## Size and linkage gates

Report per-root retention, code, constants, initialized data (counted once in flash and once in RAM), zero-fill, `noinit`, alignment waste, relocations, unwind tables, symbols, debug sidecars, total file bytes, actual raw load ranges/gaps and peak RAM (reserved stacks, scratch, peak live allocator without double-counting pre-reserved arenas; ELF file size != ROM budget).

Apply reachability, dead specialization elimination, summary imports, compatible sharing and cold outlining (never merging observable addresses; keep proof/debug metadata out of deployed images). Benchmark against hand-written peers at identical target, safety checks, entry and opt settings, reporting unexplained runtime/growth by symbol. Enforce user byte limits as hard post-link constraints (including veneers and padding), failing if exceeded even if predicted to fit.

Audit all link inputs, archive members, maps, relocations, undefined symbols and load headers, rejecting hidden CRT, constructors, dynamic deps, `libSystem`, `libc`, `libgcc`, `compiler-rt`, unwinders, stack probes, TLS and allocator hooks unless allowed by profile. Compiler-emitted memory/wide-arithmetic helpers must inline or link audited reachable Lyren code in default profiles (static linking alone never proves `libc` absence).
