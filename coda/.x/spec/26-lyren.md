# Lyren and B0 Integration

[← 25-versioning-02](25-versioning-02.md) · [Contents](README.md) · [26-lyren-02 →](26-lyren-02.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 1 of 4

This chapter continues in the following files.

- [26 · 3. Lowering contract: checked runtime terms to Wire v1](26-lyren-02.md)
- [26 · 3.11 Lowering contracts](26-lyren-03.md)
- [26 · 6. Resolving issues #16, #17, #75, and #76](26-lyren-04.md)

Status: proposed integration plan for making Coda the Lyren intermediate
representation and target backend while keeping the B0 native path as the
bootstrap path. This file states how checked Lyren runtime terms lower to
Wire v1, how the B0, C0, C1, C2, and C3 stages relate to Coda, how the B0
native path is downgraded to bootstrap-only, how the open issues #16, #17,
#75, and #76 are resolved in dependency order, and how the legacy name
Plectra is handled. It does not change the semantics chapters. It is bound by
[ADR-050](35-decisions.md), which keeps B0 native as the
bootstrap path and makes Coda the target main backend, by
[ADR-051](35-decisions.md), which forbids a Coda dependency on
Lyren proof terms, by [ADR-064](35-decisions.md), which makes
Wire v1 the complete Lyren 0.15 lowering target, and by
[`32-toolchain.md`](../../../lyren/.x/spec/32-toolchain.md), which states
that "The native B0 path is separate."

## 1. Position and invariants

Coda is a standalone, closed, source-language-independent intermediate
representation. Lyren is one front end that lowers checked runtime terms to
Coda. B0 is a bounded bootstrap instruction image and the seed path. Coda is
the target main backend for ordinary programs after bootstrap. These are
three different contracts with three different verifiers, pass pipelines,
and acceptance evidence.

The integration preserves these invariants:

1. Coda builds and runs without a Lyren installation, without Lyren proof
   terms, and without LLVM, MLIR, or Cranelift. Other front ends can use Coda
   with the same module contract.
2. Lyren checks names, types, evidence, usage, effects, and lifetime
   obligations before erasure. Coda receives runtime values, explicit cleanup
   paths, closures, layouts, and the runtime contract that remains.
3. Coda independently verifies the module it receives. A Lyren "checked" flag
   is not a Coda verification.
4. B0 is the bootstrap seed and the handoff path. Lyren's self-host is
   contained in `lyren/` and does not pass through Coda today. Coda is never
   a required dependency of the bootstrap chain.
5. B0 and Coda keep separate verifiers, separate pass pipelines, and
   separate acceptance evidence. They are compared on shared observables, not
   merged into one contract.
6. The implementation language of Coda's tools does not merge the layers.
   Coda's tools are written in Lyren and are built by the Lyren compiler.
   Coda does not read Lyren source and does not compile itself. The
   Wire v1 format, the verifier, and the target descriptors are independent
   of that implementation language.
7. A fixed point is reproducibility evidence, not correctness evidence.
8. The current project name is Coda. Plectra is the legacy name and is
   recorded only where a historical issue, commit, or generated page is
   cited.
9. Coda v1 is the complete Lyren 0.15 lowering target. Every Lyren 0.15
   feature is a v1 feature selected by a `coda.v1.*` feature flag and
   represented by v1 types, instructions, and effect rows. For Lyren itself the
   adapter lowers most of them to words, calls and branches before Coda, in the
   way of [chapter 43](43-lyren.md#4-how-lyren-reaches-words-calls-and-branches)
   (ADR-075). A source construct that cannot be represented is an explicit
   adapter lowering error, not a silent semantic change. The v1 feature set
   is closed and complete; an unknown feature is rejected.
10. The Coda effect set is an over-approximation of runtime operations, not a
    source effect-row checker. The adapter records the source effect row and
    the Coda declaration together. The v1 general effect rows of
    `coda.v1.effect_rows` represent the source effect families. Coda's effect
    set never replaces the frontend's effect-row checking.

The phrase "the native B0 path is separate" means all of the following:

- The B0 verifier checks a bounded instruction image; it does not check Wire
  v1. The Coda verifier checks Wire v1; it does not check a B0 image.
- The B0 native backend consumes validated B0 records. It does not consume
  Wire v1 modules. The Coda native backend consumes Wire v1 modules. It does
  not consume B0 images.
- The Lyren-to-Coda lowering does not route through B0. The lowering is a
  direct translation from checked runtime terms to Wire v1. Upstream also has a
  [lifter](https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/lift/README.md)
  that makes modules from B0 images. It gives real programs to measure before
  the adapter exists. It is no part of the target path, since types and owners
  are gone in an image.
- B0 is not the Coda IR, and a B0 image is not a Coda module. A Coda module
  has typed SSA, a CFG, explicit memory state, explicit traps, and target
  metadata. A B0 image has a bounded instruction record format with an
  operand stack, a return stack, and fuel.
- The two paths may share observable requirements (exit status, standard
  output, trap, divergence) and comparison harnesses. They do not share
  a verifier contract or a semantic definition.

## 2. Stage map: B0, C0, C1, C2, C3, and Coda

| Stage | Current role | Relationship to Coda |
| --- | --- | --- |
| B0 | Small readable seed instruction image, executed by the small seed executor. Magic `4c 42 30 01`, 1 through 65,536 instructions, 5 bytes per record, 4,096-entry operand and return stacks, fuel of one per instruction including halt. The separate B0 native path lowers a validated B0 image to a static Linux x86-64 ELF with 1 MiB memory, 5,000,000,000 fuel, and 64 bytes per instruction. The B0 Wasm path emits a core module with `env.read` and `env.write` imports and a `run` export. The B0 WASI path emits `_start` and `memory` with `fd_read` and `fd_write` imports. | B0 is the bootstrap seed and remains separate. It is not the Coda IR and not the lowering target. Design 17.1 keeps the Rust seed to the B0 executor; syntax, type checking, and ELF output belong to C0. The B0 native path is separate from Coda and from the C0 ELF responsibility. After the downgrade B0 is bootstrap-only. |
| S0 | The first-order compiler-writing dialect. Revision 7 is the input contract of C0. The toolchain chapter still says revision 6 in one line; the S0 chapter and the compiler README say revision 7. | S0 is the source dialect that C0 accepts. Coda receives its erased runtime terms through the C0 optional backend and, later, through C1, C2, and C3 lowering. |
| C0 | Lyren compiler for the S0 subset. Design 17.1 assigns syntax, type checking, and ELF output to C0. The repository's current bootstrap path factors ELF emission into the separate B0 native lowerer; that route is the separate B0 native path and is not the design 17.1 C0 ELF path. The first 29,284-byte C0 image came from a temporary Rust transcription whose host tool is not in the checkout. Two rebuilds agree with the checked-in image. The fixed point is reproducible, and the independent audit of the first translation is issue #8. | C0 is the first optional Coda backend target. It also compiles the current Coda tools, which are written in S0. C0 must remain buildable without Coda. The fixed point is reproducibility evidence, not correctness evidence. |
| C1 | Planned. Adds modules, polymorphism, and borrowing (issue #10). | Modules become Coda modules and symbols. Polymorphism is specialized and dictionaries are specialized before lowering. Borrowing and regions are checked and erased; Coda receives runtime values, layout, and cleanup, not loans or regions. |
| C2 | Planned. Adds effects, dependent elaboration, and a small independent evidence checker (issues #11 and #12). | Effect rows lower to the closed Coda effect set and an explicit state token. Dependent evidence is erased. Runtime effects, traps, and cleanup remain. The independent evidence checker is not the Coda verifier. |
| C3 | Planned. Adds paths, universes, and the remaining language (issue #13). Formal definitions, executable judgments, and theorems stay in Lyren. | Paths and universes are erased. Coda receives runtime control, memory, and calls. Transport and resource contracts lower to explicit checks, certificates, or declared assumptions. |
| Coda | Target main backend. Wire v1 is the new format; Wire v0 is frozen. The v1 feature set is complete under [ADR-064](35-decisions.md). ELF64 x86-64 and AArch64, Wasm Core32, and WASI Preview 1 are the Phase 4 targets. Mach-O, PE/COFF, the board, Thumb, and AAPCS32 profile, the Wasm Component backend, and dynamic linking are Phase 7 v1 targets. The component target profile and identity are defined in v1; the Phase 4 backend rejects component emission with V706 and the Phase 7 backend emits it. Section 6.3.1 maps the Lyren target keys to the complete v1 target set. | This is the lowering target for C0, C1, C2, and C3 runtime terms. It is not the bootstrap seed. |

The stages build on their predecessors. C0 builds with the seed. C1 builds
with C0. C2 builds with C1. C3 builds with C2. Each stage compares its
binaries, public types, and test results with the previous generation under
pinned inputs. None of this passes through Coda today. After the
[entry condition](27-roadmap.md#11-entry-condition-for-wire-v1)
holds, Coda lowering is added as an optional backend for each stage; it does
not replace the stage's ability to build itself through the predecessor.

The table describes the base revision `de6a74e2`. Upstream has changed since.

- The fourth byte of a [B0 image](https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/bootstrap/b0/README.md#memory) counts
  its memory in MiB, from 1 to 15 (`c8727584`, `1d84e121`). The native lowerers
  and the LLVM lowerer support the whole range. The seeds, the WebAssembly
  lowerer, the playground and the archive packer support 1 MiB only.
- C0 binds with `:=` and compares with `=` (`95805e04`). It rejects `==` with E8
  and a binding with a plain `=` with E9.
- `coda/graph` has a single `optimize` tool for all of its passes (`746204f0`).
- Wire v0 and its sessions are gone (`21b7b071`).
- Upstream lowers whole programs from Wire v1 to arm64, among them all of C0. Its
  tools are written in S0.

### 2.1 C0, C1, C2, C3 and Coda v1 coverage

The C0 through C3 stages together cover the complete v1 feature set in Coda. The
following matrix records the stage contract and the v1 lowering contract for
each stage. Every feature is a v1 feature selected by its `coda.v1.*` feature
flag; no stage has a feature that is outside v1.

| Stage | Source features | Coda v1 coverage | B0 role |
| --- | --- | --- | --- |
| C0 | The S0 subset: first-order functions, integers, bytes, products, nominal sums, local bindings, unsigned operations, exhaustive Boolean and nominal matches, and tail self calls. | v1: core types, functions, control flow, calls, traps, and resource contracts. Allocation failure, arena scope, and stack scope use the v1 `coda.v1.fail` and `coda.v1.arena` features of section 3.11. | C0 builds through the B0 seed. B0 is the bootstrap path. |
| C1 | Modules, polymorphism, and borrowing. | v1: modules and symbols, dictionary specialization, checked borrowing and regions erased before lowering, runtime layout, and explicit cleanup. Source loans, regions, and evidence do not enter the module. | Optional Coda backend. B0 remains the bootstrap path. |
| C2 | Effects, dependent elaboration, and an independent evidence checker. | v1: effect rows lower to the v1 effect rows and state token, traps, and explicit checks. Evidence is erased. The Coda verifier is not the evidence checker. | Optional Coda backend. B0 remains the bootstrap path. |
| C3 | Paths, universes, and the full standard environment, including SIMD, arbitrary-width integers, threads, futures, and effect handlers. | v1: runtime control, memory, and calls lower. SIMD, arbitrary-width integers, `f128`, `fin`, threads, TLS, channels, blocking, async and futures, cancellation, effect handlers and effect rows, recoverable `fail`, state regions, arena and stack scope, mutable views, runtime feature dispatch, niche layouts, fast-math, GC, exceptions and unwinding, core debug, collection forms, dynamic linking, component emission, and the board and AAPCS32 profile follow the v1 contracts in section 3.11. Every C3 feature is a v1 feature selected by its feature flag. | B0 is bootstrap-only after the downgrade and is not a general fallback for any C3 feature. A v1 feature is lowered by Coda or rejected with its feature or target error; it is not silently routed to B0 native. |

The C3 row matches every row of the feature coverage matrix in section 3.10.
No C3 feature is outside the matrix, and no matrix feature is outside v1.

The B0 fallback and the bootstrap-only status are in tension only before the
downgrade is complete. Before the downgrade, B0 native may remain the default
ordinary-program route and may serve the declared subset. After the downgrade,
B0 native is bootstrap-only; the fallback scope is the bootstrap chain and the
recorded transition window. Section 4.3 step 3 records this rule. A C3 program
that uses a v1 feature is lowered by Coda or rejected with its feature or
target error; it is not passed to B0 native.
