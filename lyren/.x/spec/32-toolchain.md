# Implementation and compatibility

[31 · Resource contracts and cost queries](31-cost.md) · [Contents](README.md) · [33 · Self-hosted builds](33-build.md)

[Specification](README.md) · Book pp. 295–320 · [Architecture](00-design.md) · [Stage contracts](contracts.md)

## Distribution and trust

Default standalone native programs and the compiler core require no
external runtime dependencies. Link statically with no language runtime,
dynamic loader, libc (including static libc) or CRT startup objects. Keep
the native seeds and the self-hosting bootstrap freestanding with direct kernel
services, bounded storage, no allocator and no third-party crates. Explicit
application FFI is opt-in. Wasm imports are explicit. Host build tools
and temporary test adapters have separate dependencies.

### Cryptographic providers

Delegate cryptographic algorithms and protocol verification to established
implementations. Lyren owns the typed boundary, trust policy and decision
to accept evidence. Do not write a replacement primitive or protocol,
including as a fallback. See [acceptance cases](../tests/crypto.jsonl).

| Consumer | Permitted dependency |
| --- | --- |
| Seed and bootstrap | No embedded third-party crypto. Verify pinned bootstrap inputs outside the seed. |
| Post-bootstrap compiler and build driver | Only approved, statically linked SHA-256 code for content identities. |
| Package operations | Explicit host providers for [distribution and verification](44-packages.md#verification-providers). |
| Applications | Explicit [service providers](19-services.md#cryptographic-services) selected for the target. |

The digest exception is a build-time source dependency whose code ships
inside the consuming tool. Keep it out of unrelated target programs and
the bootstrap chain. No general-purpose TLS stack, certificate store,
credential helper or signing library comes with this exception. Any
further primitive requires a separate reviewed change to this allowlist.
No subprocess per hash in the target design. Existing host commands in
[Linux](../../build/native/tools/query.lyr) and [macOS](../../build/native/tools/darwin.lyr)
are transitional adapters.

Before admitting a provider, pin upstream source, release, exact revision,
independently verified source digest, license, transitive inputs, generated
sources, build tools and flags. Record supported targets, maintenance and
security update ownership in the distribution inventory. Review changes
and rebuild affected binaries on updates. A digest cannot authenticate its
own implementation. Require an independent trust path for the initial pin.

Test the actual linked boundary against upstream known-answer vectors and
an independent implementation. Include empty and binary inputs, chunked
reads and supported target variants. Compare successive clean builds and
report retained bytes. Inspect link maps and inputs for forbidden libraries,
allocation and startup dependencies as well as undefined symbols, program
headers and dynamic entries. Reject any forbidden dependency even in a
static binary. No upstream library is selected by this contract.

### Repository and bootstrap stages

Keep one repository. Keep the seed, self-hosting C0 core and Linux handoff in [bootstrap](../../bootstrap/), the [S0 dialect](s0/) here, compiler passes and target backends in [compiler](../../compiler/), the standalone IR in [Coda](../../../coda/), document services in [document](../../document/), rules and Lyren models in this directory, fixtures in [tests](../../../tests/) and reproducible checks in [.x](../../../.x/). The [CLI](../../build/) and [language server](../../lsp/) are separate applications. Keep shared semantics out of individual CLI and editor adapters. Use Lyren for new tool implementations. Preserve observations while retiring temporary host programs, including scripts embedded in documentation.

The [Linux handoff](../../compiler/standalone/) already produces standalone
C0 tools. The [native workspace CLI](../../build/) needs no compiler of
another language and reads [configuration modules](../../compiler/build/) of
S0. C1 through C3 are planned stages. The [checker](../../elaborate/) of the
next dialect, which reads parts of their language, is written in S0.

| Stage | Scope and acceptance |
| --- | --- |
| [B0](../../bootstrap/b0/) | Validate a bounded instruction image before execution. Check integer operations, calls, branches, storage, stream I/O and fuel. Keep parsing, compiler policy and target lowering outside the seed. |
| [S0](s0/) | Revision 7 is the explicit, first-order compiler-writing dialect with byte sequences, local bindings, products, named sums, match and an invocation arena. Its ASCII lexer and unsigned slash are dialect-specific. |
| [C0 core](../../bootstrap/c0/core/) | Compile the supported subset to B0. Compare the checked-in image with two rebuilds under pinned inputs. Keep the provenance of the first translation and independently audit it. A fixed point cannot verify the translating program. |
| [Native prototype](../../compiler/backends/native/) | Lower validated B0 records directly to static Linux x86-64 ELF or to [objects](../../compiler/backends/native/darwin_arm64.md) for macOS on arm64. Reject invalid images before writing bytes. Check exit status before consuming output. Compare observable bytes and termination with the interpreter under comparable budgets. Fixed instruction slots and native trap reporting are prototype choices. The combined C0 front end and backend share an instruction buffer and already rebuild a byte-identical native compiler for the supported S0 subset. Compare direct output with the two-step route. Independent reconstruction remains separate. |
| C1 | Write in the preceding subset. Introduce modules, polymorphism and borrowing. |
| C2 | Add effects, dependent elaboration and a small independent evidence checker. |
| C3 | Extend to paths, universes and the remaining language. Keep formal definitions, executable judgments and theorems in Lyren. |

At each transition pin source, toolchain, target, options and dependencies. Compare successive binaries, interfaces and observations. Record expected representation changes and the first generation where they occur. Preserve the original image audit even when later builds agree. The Rust reference is retired, so keep the starting artifact reproducible and its provenance documented.

## Lowering and Coda

Check names, types, evidence, usage, effects and lifetime obligations before erasure. Keep transparent computation available where conversion reads it. Erase irrelevant evidence and specialize known dictionaries. Lower runtime values, explicit cleanup paths and closures into an independently verifiable IR. Other language front ends must be able to use Coda without a Lyren installation or Lyren proof terms. Learn from LLVM, MLIR and Cranelift without requiring any of them to build or run.

[Wire v1](../../../coda/graph/README.md) has a closed schema, functions of blocks with inputs, words of 32 and 64 bits, one memory of bytes, operands that dominate their uses and checked calls. No instruction has an undefined case. Verify before emission and after each rewrite, and keep the last checked body. Retain exports and the callees that they reach. A witness checks where the [machine path](../../../coda/machine/README.md) puts each value. A [target](35-abi.md#names-of-targets) is a processor and a system, chosen apart. Owned memory, other processors and an interface for passes require explicit verification and versioning. The native B0 path is separate.

## ABI and storage formats

Use a versioned internal convention where all participants can rebuild. Flatten arguments and remove known environments only there or behind a preserving wrapper. Stable external boundaries name the target, symbol, calling convention, layout, lifetime, ownership, mutability, release function and failure policy. No unwinding or cancellation across an unprepared frame. Test C calls both ways with two u32 arguments, then a byte tag and four-byte count. At alignment four expect offsets 0 and 4 and size 8. Ignore padding contents. Buffers need an address and length. Retention requires an explicit lifetime or ownership transfer.

Write ELF64 directly first. Mach-O objects for arm64 exist too. Relocatable ELF and PE/COFF are follow-on targets. Wasm Core uses numeric signatures and linear memory. Specify component and WASI contracts separately [#75](https://github.com/ubugeeei-prod/lyren/issues/75). Include only reachable code and data in ordinary executables. Keep proof terms, package indexes and compiler state out of them.

The proposed development container has a read-only index with magic, version, target identity and count. Each entry stores kind, flags, offset, stored length, expanded length and content digest. Validate bounds and limits before decoding. Reject unknown mandatory sections and skip unknown optional ones. Load signatures on lookup, transparent bodies on reduction, evidence on rechecking, IR on optimization, code on linking and source maps on demand. See the [artifacts profile](34-artifacts.md).

## Incremental builds

The [self-hosted build contract](33-build.md) defines how
ordinary Lyren configuration produces a checked graph before execution.

1. Request an artifact for a pinned revision. Record exactly the observations read by each query, including unsuccessful lookups, searched scopes, selected operations, configuration and source locations when observable.
2. Validate dependencies in observation order. On a changed branch input, recompute and replace obsolete edges. Treat mutually recursive groups as units. Publish complete results and edges together. A cancelled calculation cannot overwrite a newer snapshot.
3. Stop propagation when the observed result fingerprint is unchanged. Editing an unused sibling must not invalidate clients. An opaque proof edit requires rechecking but can leave erased code unchanged. Changing its statement, a transparent body, layout or selected instance may invalidate clients. Separate positions from public semantic identity.
4. Require warm, cold and post-eviction results to agree. Share immutable sources, expansions, fragments and debug data by content. Pack small entries, separate indexes and compress large cold data first. Lease live inputs. Verify temporary writes before atomic publication. Evict recomputable data within an explicit disk budget. Measure bytes rewritten and work repeated.

### Optimization budgets

Development builds favor function-local compilation and reachability. Release builds use summary indexes and selected imports with deterministic work and growth budgets per package. Size builds prioritize reachability and savings. Full LTO explicitly requests all reachable bodies. Record summary reads separately from imported body dependencies. A normal direct call may require only a signature and relocation.

Share specializations only when representation, operations, cleanup, effects and identity observations agree. Preserve exports, address-taken functions and external registration roots. Identical bytes alone cannot justify merging observable addresses. Remove debug or unwind metadata only when the selected profile permits it.

Compare zero-cost abstractions against hand-written code with equivalent checks and semantics. Report runtime distributions, instructions, allocations, stack, code duplication and executable bytes. Measure clean builds, one-function edits, no-op builds, proof edits, peak memory, cache footprint and write volume separately. Pin hardware, versions, workloads and flags. Go and MoonBit inform build and portability goals, Zig size, C, C++ and Rust native cost and safety comparisons, Node.js tooling latency, LLVM, MLIR and Cranelift backend comparisons, and Lean, Rocq and Agda proof workloads. Faster-than-Rust execution and Go-scale builds are goals without a demonstrated general ranking.

## Packages and editions

Manifest requirements name direct dependencies and ranges. Lock exact versions, origins, content identities, features, targets and build dependencies. Resolve again only on explicit update. Frozen builds fail on missing or mismatched inputs. Distinguish logical package origin from content hash. Edits preserve nominal identity, separate dependency versions retain distinct identities and public crossings need explicit conversion.

Select an edition per package. Support earlier source editions across dependency boundaries through explicit public contracts. Keep experiments named and off by default. Migrations operate on resolved bindings, reparse under the new edition and compare types, dictionaries, evaluation order, effects and proof assumptions. Do not auto-apply changes with uncertain meaning. Keep the original usable until migration succeeds. Address soundness defects promptly with a reproducer, affected versions and migration notes.

Compare from the old client's viewpoint. A stack bound tightened from 128 to 64 bytes is compatible. The reverse weakens the guarantee. Added effects, new closed alternatives or changed reduction breaking `refl` can be major changes. Review additions affecting instance resolution. Classify external layout changes separately as ABI breaks. Recheck old clients, including prior proof search budgets. Diagnostic wording is deliberately unfrozen.

## Editing and conformance

Build, highlighting, completion, formatting, rename and `^?` share immutable revisions, lossless tokens and semantic queries. Keep bad bytes, comments and original spelling. Missing tokens have zero width. Convert byte and UTF-16 coordinates against the same revision. Check lexer and parser state on both sides of a reused region. Reject stale edits and compare incremental results against fresh parsing. Leave uncertain formatting regions intact. Require idempotence. Rename by resolved identity only. Show open goals and assumptions in partial answers. Recovery holes cannot justify proofs or published interfaces.

For human and AI changes record the stage, rule, old observation, new observation and smallest reproducer. Add a nearby success, failure and boundary case. Keep an independent oracle. Compare semantic observations under the [test protocol](../../../tests/README.md). Separate rejection from traps, crashes, timeouts and unsupported inputs. Require deterministic replay from distinct paths and environments. [Edit scenarios](../../../tests/edits.jsonl) and [compatibility scenarios](../../../tests/compat.jsonl) constrain policy models. Passing those models alone cannot certify the compiler.

### Inferred input hints

Use the same revision, resolved binder identity and inferred domain as
`^?` for each [pattern](04-typed-clauses.md#pattern-annotations). Project
the signature onto the clause in application order. Descend into products
by checked projection. Instantiate dependencies with the actual binders.

```lyren
let length : (n : nat) -> array u8 n -> nat :=
  | size xs -> size
```

The hint on xs reads `array u8 size`. The signature's local name n does
not bind occurrences in the clause. For long heads the editor may show
one binder per visual line, with types alongside names. Preserve product
grouping and source order. Hide already written domains by default. Keep
all hints out of source bytes, clipboard text, formatter input, syntax
trees, interface identity and build dependencies. An unresolved domain
may show its open goals. Never display a stale concrete answer.

An explicit insert-type action edits only the requested pattern. Write
`(x : u8)` for one ordinary binder, `(x : u8, y)` when annotating the
first component of a pair, and `left := (x : u8)` inside a labeled
pattern. Preserve comments, usage, implicitness and singleton commas.
Do not add a group annotation to a sibling merely sharing the same type.

Require a current, printable solution in scope. Reparse and recheck the
proposed edit against the same dependencies. Offer it only if the input
shape, resolved names, generalization, selected overloads, instantiated
arguments, effects, ownership and checked meaning are preserved up to
renaming and conversion. Never invent a name for an inaccessible type,
capture a local, or commit a recovery placeholder. If validation is
inconclusive, leave the hint read-only. On a concurrent edit discard the
proposal and recompute. Formatting alone never inserts inferred types.
