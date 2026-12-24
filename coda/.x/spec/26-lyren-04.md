# Lyren and B0 Integration · 4

[← 26-lyren-03](26-lyren-03.md) · [Contents](README.md) · [27-roadmap →](27-roadmap.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 4 of 4

## 6. Resolving issues #16, #17, #75, and #76

### 6.1 Dependency order

The closure order is:

1. #17 core: typed control flow, calls, traps, and versioning.
2. #17 memory: memory operations, state tokens, effects, and atomics.
3. #75 target descriptor and layout parts: pointer spaces, target layouts,
   calling conventions, and field layout.
4. #75 completion: external ABI, Wasm Core, WASI Preview 1, the component
   target profile and identity, and the Phase 7 Mach-O, PE/COFF, board,
   component, and dynamic-linking targets.
5. #76: artifact compatibility, cache eviction, version negotiation, and
   identity.
6. #16: lowering of checked runtime terms, starting with the C0 subset and
   extending through C1, C2, and C3 and every v1 feature of
   [ADR-064](35-decisions.md).

Issue #16 cannot close before #17 and #75. A lowering target without control
flow, memory, and target layout cannot represent the runtime terms that
remain after erasure. Issue #76 cannot close before #17 versioning and #75
target identity. Issue #16's full closure also requires the C1, C2, and C3
runtime terms of issues #10, #11, #12, and #13 and the v1 feature semantics of
Phases 6 and 7.

### 6.2 Issue #17

Acceptance: typed control flow, calls, and memory operations are defined;
invalid joins, bounds, and signatures are rejected; valid modules are
compared with reference execution. The issue title uses the legacy name
Plectra. The body references `docs/design.md` and `src/bootstrap/README.md`,
which are not present in the current checkout. The current locations are
`lyren/.x/spec/` and `lyren/bootstrap/`.

Procedure:

1. Implement the v1 core reader, writer, verifier, and interpreter.
2. Implement the memory, state, effect, atomic, and sync extension.
3. Reject invalid joins, bounds, signatures, state uses, and target
   operations with the V and T codes.
4. Compare valid modules with the reference interpreter and, in Phase 4,
   with the Wasm and native targets.
5. Keep the v0 path unchanged. Keep the B0 path separate.
6. Close the issue with the evidence and the commit that lands it. Use the
   name Coda in the commit, PR, and new documents. Do not reopen the issue
   for a rename.

### 6.3 Issue #75

Acceptance: field layout notation, pointer spaces, bit validity, symbol
naming, calling conventions, ownership of variable-size values, failure
across boundaries, and Wasm Core versus Component/WASI profiles are
specified. Round-trip scalars and a padded record; reject an ABI mismatch and
a wrong address space.

The development profile landed in commit `9df2924`. The first implementation
target is the same `ly_change` signature in both directions. System V AMD64
passes an 8-byte header in registers; AAPCS32 uses an indirect return. Peer
headers and manifests are generated from the same checked binding. The C17
and C++20 reference pairs pass 12 combinations: O0, Os, and O2, each in both
roles. An incorrect return is detected. The S0 board arithmetic model is
`1001001001000`. The 28 ABI scenarios and 17 freestanding scenarios are
specification oracles; section 6.3.1 assigns them to the Phase 4 and Phase 7
v1 targets. The AAPCS32 evidence is a v1 board-profile oracle, and `thumbv7m`
is a v1 target. Lyren lowering, Rust and Zig peer runs, Wasm adapters, and
actual board boot, interrupt, and size evidence remain open and are Phase 7
evidence.

#### 6.3.1 Coda v1 target scope and Lyren target keys

Coda v1 has the complete target set of
[ADR-064](35-decisions.md) and
[`18-targets.md`](18-targets.md) section 3:
`x86_64-unknown-linux-gnu`, `aarch64-unknown-linux-gnu`,
`x86_64-unknown-none`, `aarch64-unknown-none`,
`wasm32-unknown-unknown`, `wasm32-wasi`, `wasm32-component`,
`x86_64-apple-darwin`, `aarch64-apple-darwin`,
`x86_64-pc-windows-msvc`, `aarch64-pc-windows-msvc`, and
`thumbv7m-unknown-none-eabi`. The architecture axis is x86_64, AArch64, Wasm,
and Thumb. The object formats are ELF64, Wasm, Mach-O, PE/COFF, and the raw flash
image of the board profile. The board, Thumb, and AAPCS32 profile is a v1
target implemented in Phase 7; it is not mapped onto an x86_64, AArch64, or
Wasm profile. A module that names a triple outside the complete v1 table is
rejected with V700.

The Lyren specification defines two target keys in
[`35-abi.md`](../../../lyren/.x/spec/35-abi.md) and
[`01-profile.md`](../../../lyren/.x/spec/01-profile.md):
`x86_64-linux-none` and `thumbv7m-none-eabi`. The mapping to Coda v1 is:

| Lyren target key | Coda v1 triple | v1 status | Boundary |
| --- | --- | --- | --- |
| `x86_64-linux-none` | `x86_64-unknown-none` | supported, Phase 4 | The Lyren `none` environment means no libc or CRT. Coda v1 has no `x86_64-unknown-linux-none` triple; `x86_64-unknown-none` is the freestanding x86_64 profile. Direct Linux kernel services remain an explicit external binding, not ambient libc or CRT. |
| `thumbv7m-none-eabi` | `thumbv7m-unknown-none-eabi` | supported, Phase 7 | The board/AAPCS32 profile is a v1 target selected by the target descriptor and `coda.v1.board`. The board descriptor, board startup, vector and interrupt handling, memory ranges, and raw flash image are required. |

The remaining Coda v1 triples (`x86_64-unknown-linux-gnu`,
`aarch64-unknown-linux-gnu`, `aarch64-unknown-none`,
`wasm32-unknown-unknown`, `wasm32-wasi`, `wasm32-component`,
`x86_64-apple-darwin`, `aarch64-apple-darwin`, `x86_64-pc-windows-msvc`, and
`aarch64-pc-windows-msvc`) have no Lyren target key in the current
specification. They remain Coda targets for other front ends; the adapter does
not infer them from a Lyren binding.

The 28 ABI scenarios and 17 freestanding scenarios of issue #75 are
specification oracles. Coda v1 owns all of them: Phase 4 owns the ELF64 and
Wasm part, and Phase 7 owns the board, AAPCS32, and component part.

- Coda v1 ABI scenarios: `abi_record`, `abi_layout`, `abi_padding`,
  `abi_bad_bool`, `abi_length`, `abi_empty`, `abi_owner`, `abi_release`,
  `abi_callback`, `abi_throw`, `abi_panic`, `abi_zig`, `abi_cpp`,
  `abi_wasm`, `abi_grow`, `abi_wit`, `abi_version`, `abi_status`,
  `abi_quiesce`, `abi_lto`, `abi_excluded`, `abi_mismatch`, `abi_archive`,
  and `abi_reg`. The peer-language and boundary-record cases among these are
  checked by the binding contract and the Lyren boundary contract; the Coda
  verifier and target validator check the target descriptor, layout,
  calling convention, address space, and Wasm profile.
- Board/AAPCS32 ABI scenarios: `abi_sret`, `abi_target`,
  `abi_pointer`, and `abi_overflow`. They require the AAPCS32 return
  convention or the board memory map and are Phase 7 v1 evidence.
- Coda v1 freestanding scenarios: `freestanding_alloc`, `freestanding_libc`,
  `freestanding_probe`, `freestanding_heap`, `freestanding_trap`,
  `freestanding_tls`, and `freestanding_atomic`. They run on the two
  freestanding v1 targets, `x86_64-unknown-none` and
  `aarch64-unknown-none`.
- Board freestanding scenarios: `freestanding_board`,
  `freestanding_over`, `freestanding_bss`, `freestanding_sp`,
  `freestanding_thumb`, `freestanding_init`, `freestanding_stack`,
  `freestanding_irq`, `freestanding_gc`, and `freestanding_size`. They
  require the board descriptor, board startup, vector table, interrupt
  handling, or raw flash image and are Phase 7 v1 evidence.

The `wasm32-component` target is a v1 target. The v1 component identity is the
target descriptor digest plus the WIT world content digest, the WIT world
version, and the Canonical ABI revision. The Phase 4 backend rejects component
emission with V706; the Phase 7 backend emits a component from version-locked
WIT worlds and the Canonical ABI. There is no silent fallback from the
component profile to Preview 1.

Procedure:

1. Implement the target descriptor fields and the complete target set of
   section 6.3.1.
2. Implement address spaces, pointer spaces, calling conventions including
   `win64` and AAPCS32, field layout, symbol naming, ownership of
   variable-size values, failure across boundaries, and the `pic`, `pie`, and
   `small` code model rules.
3. Implement the Wasm Core and WASI Preview 1 backends, the component target
   profile and identity, and the Phase 4 component rejection with V706.
   Implement the Phase 7 component backend, Mach-O, PE/COFF, the board
   profile, and dynamic linking. There is no silent fallback.
4. Run all 28 ABI scenarios and 17 freestanding scenarios across the v1 target
   set; Phase 4 runs the ELF64 and Wasm part and Phase 7 runs the board,
   AAPCS32, and component part.
5. Run the C17 and C++20 reference pairs in the 12 combinations.
6. Run the `ly_change` signature in both directions.
7. Run the Rust and Zig peer fixtures and the Wasm adapters.
8. Run the board boot, interrupt, and size checks as Phase 7 v1 evidence.
9. Close issue #75 with the complete target-descriptor, ABI, backend,
   component, and board evidence.

### 6.4 Issue #76

Acceptance: required and optional sections, version negotiation, identity and
invalidation keys, atomic publication, limits, leases, eviction order, and
edition support and migration are specified. Tests cover cold and warm
builds, changed proofs, negative lookups, inlining, unknown sections,
truncation, mixed versions, concurrent readers, and a tight disk budget.

The issue body says "Plectra wire format" and references `docs/book/` and
`spec/index.json`. The current locations are `lyren/.x/spec/` and the book
at `lyren/.x/book/`. The container is LYRA 1.0: a 48-byte header, 1 through
4,096 sections, 64-byte entries, kinds 1 through 14, a 256 MiB section cap, a
1 GiB file cap, and a default 512 MiB per-workspace budget. Compiler
generation, source edition, package version, target ABI, and the Wire format
are independent axes.

Procedure:

1. Implement the independent version axes and the v1 feature set.
2. Implement the container reader and writer, the required kind 1 section,
   the optional kinds, the strictly increasing kind order, contiguous
   payloads, and digest verification before decoding.
3. Implement the cache key, invalidation, leases, eviction order, atomic
   publication, and the generation check.
4. Implement the cold, warm, and post-eviction comparison.
5. Implement the negative cases: bad digest, missing required section,
   reserved bit, unknown required kind, unknown optional kind, truncation,
   mixed versions, concurrent readers, and a tight disk budget.
6. Close the issue with the container, cache, and session evidence.

### 6.5 Issue #16

Acceptance: erase only proven irrelevant terms, compute layouts, lower
through a single adapter, compare execution with a reference evaluator, and
preserve independent IR builds. Report reproducible boundary cases and
remaining gaps.

Procedure:

1. Start after the
   [entry condition](27-roadmap.md#11-entry-condition-for-wire-v1)
   and the #17 and #75 dependencies hold. Lower the C0 subset first: u32,
   bool, bytes, products, nominal sums, local bindings, unsigned operations,
   exhaustive bool and nominal matches, and tail self calls.
2. Erase only proven irrelevant evidence. Keep transparent computation where
   conversion reads it. Specialize known dictionaries.
3. Compute layouts for the target and reject an unrepresentable layout with
   an explicit lowering error.
4. Lower runtime values, explicit cleanup paths, and closures.
5. Lower effects to the v1 effect rows and state token, traps to the closed
   trap set, and resource contracts to the Coda resource fields.
6. Run the Coda verifier. Run the Lyren reference evaluator. Compare the
   observables. Preserve independent IR builds.
7. Extend to C1 modules, polymorphism, and borrowing; C2 effects, dependent
   elaboration, and the independent evidence checker; C3 paths, universes,
   and the remaining language. Lower every v1 feature of
   [ADR-064](35-decisions.md) through its `coda.v1.*` feature
   flag and the v1 types, instructions, and effect rows of section 3.11.
8. Report boundary cases and remaining gaps. Close the issue with the
   lowering record, the differential results, and the remaining-gap list.

## 7. Naming: Coda and Plectra

The repository renamed `plectra/` to `coda/` in commit `1ca47c67`. The
current name is Coda. Plectra is the legacy name.

### 7.1 Where the legacy name remains

- Issue #16 and issue #17 titles use the word Plectra.
- Issue #76's body uses "Plectra wire format".
- The generated book `lyren/.x/book/language-design.html` contains the word
  Plectra in its text and tables.
- Some remote branch names use Plectra. They are merged history.
- Old issue bodies reference `docs/design.md`, `docs/book/`, and
  `spec/index.json`. The current locations are `lyren/.x/spec/`,
  `lyren/.x/book/`, and `lyren/.x/spec/index.json`.

### 7.2 Handling rules

1. All new specification text, code, tests, commits, PRs, module names, tool
   names, and diagnostics use Coda.
2. A document may cite Plectra only when it cites a historical issue, commit,
   or generated page. The citation identifies the rename and does not
   introduce a second current name.
3. Issue #16, #17, and #76 are cited by number. When their titles are quoted,
   the quote is marked as the legacy title. The issue number and history are
   preserved.
4. A maintainer may update an issue title to replace the project name and may
   update stale paths to the current locations. The update changes the
   project name and the paths, preserves the issue number and history, and
   does not close or reopen the issue. It is not a prerequisite for landing
   code.
5. No Wire v1 header, type, feature, opcode, attribute, error code, or
   diagnostic depends on the old name. There is no compatibility alias in
   Wire. A rename does not justify a Wire major-version change.
6. New branches use Coda. Historical Plectra branch names are not reused.
7. The generated book is regenerated or corrected under issue #34. A stale
   generated page is not the current contract.
8. "Coda v1" is shorthand for the Wire v1 intermediate representation. It is
   not the WebAssembly binary version. "Wasm v1" is the WebAssembly binary
   version. The two names are kept distinct.
9. Design book section 18.3 describes the historical Plectra v0 prototype:
   `src/ir`, `node cli.mjs`, version 0 JSON, and a full scan on an unchanged
   input. It is not the current Coda contract. The normative Coda v0 and v1
   specification is `coda/.x/spec/`. The current entry points and
   measurements are recorded there and in the Coda README.

## 8. Consistency with 32-toolchain.md

[`32-toolchain.md`](../../../lyren/.x/spec/32-toolchain.md) says:

> Check names, types, evidence, usage, effects and lifetime obligations
> before erasure. Keep transparent computation available where conversion
> reads it. Erase irrelevant evidence and specialize known dictionaries.
> Lower runtime values, explicit cleanup paths and closures into an
> independently verifiable IR. Other language front ends must be able to use
> Coda without a Lyren installation or Lyren proof terms. Learn from LLVM,
> MLIR and Cranelift without requiring any of them to build or run.

> Wire v0 has a closed schema, one block, i32 values, earlier operands,
> checked call arity and a single result. Verify before emission. Retain
> exports and reachable callees. Cache Wasm fragments with resolved call
> indices because dead function removal can renumber a live call. Failed
> session updates preserve the published state. Check both the ordinary and
> RPN inputs. Future control flow, memory, target lowering and pass
> interfaces require explicit verification and versioning. The native B0
> path is separate.

This integration plan is consistent with every sentence:

- Names, types, evidence, usage, effects, and lifetime obligations are checked
  before erasure. The adapter is the single translation layer.
- Transparent computation stays where conversion reads it. Irrelevant
  evidence is erased. Known dictionaries are specialized.
- Runtime values, explicit cleanup paths, and closures lower to Wire v1.
  Coda is independently verifiable.
- Coda is usable without a Lyren installation or Lyren proof terms.
- LLVM, MLIR, and Cranelift are not build or run dependencies.
- Wire v0 is unchanged. Its reader, P codes, offsets, limits, and Wasm output
  are frozen.
- Control flow, memory, target lowering, and pass interfaces have explicit
  verification and versioning in Phases 1 through 4. The v1 features of
  [ADR-064](35-decisions.md) have explicit verification and
  versioning in Phases 6 and 7.
- The native B0 path is separate. B0 is the bootstrap path. Coda is the target
  main backend for ordinary programs. The downgrade makes B0 bootstrap-only;
  it does not merge B0 and Coda.

The plan does not require a semantic edit to the toolchain chapter. It
requires a status update when the B0 downgrade gate passes: B0 native is
bootstrap-only, and Coda is the target main backend for ordinary programs.
The update keeps the separate-path sentence and adds the bootstrap-only
status. It also corrects the S0 revision from 6 to 7, which is a stale fact
in that chapter and is not a change to this plan.

## 9. Validation plan

The integration is validated at ten layers:

1. **Coda verifier.** Positive and negative V-code cases. A verifier
   rejection precedes execution and has no trace. The v0 reader emits only P
   codes and the v1 verifier emits only V codes. The verifier does not check
   source ownership, borrowing, linearity, or the source effect row; see
   section 3.13.
2. **Reference interpreter.** Fuel, traps, divergence, inconclusive
   execution, and memory state. The fuel model charges one unit before each
   transition, including return, and entry setup costs zero. The completed
   v1 reference interpreter models the declared thread and async semantics;
   an observation outside the model is `Inconclusive(unsupported_model)`.
3. **Lowering differential.** The Lyren reference evaluator and the Coda
   interpreter are compared on the same source and inputs for normal result,
   trap, divergence, and resource exhaustion. Unsupported input is separate.
   A thread or future program whose observation depends on interthread
   visibility is compared with the explicit v1 runtime model or reported as
   `Inconclusive(unsupported_model)`; the single-threaded reference
   interpreter is not that oracle before the v1 thread model lands. The
   adapter validation obligations of section 3.13 are part of this layer.
4. **Target validation.** The Wasm validator and Wasmtime execution for Wasm.
   ELF headers, load ranges, static linking, freestanding dependencies,
   undefined symbols, and forbidden libraries for ELF. The native executable
   is run and its exit status, output, trap, and divergence are compared.
   Mach-O, PE/COFF, the board profile, the component target, and dynamic
   linking are validated by their target validators in Phase 7.
5. **ABI and freestanding.** Coda v1 runs all 28 ABI scenarios and 17
   freestanding scenarios of section 6.3.1 on the complete v1 target set, the
   C17 and C++20 reference pairs in 12 combinations, the `ly_change` signature
   in both directions, the Rust and Zig peer fixtures, and the Wasm adapters.
   The 4 board/AAPCS32 ABI scenarios, the 10 board freestanding scenarios, and
   the board boot, interrupt, and size checks are Phase 7 v1 evidence. A
   mutable borrowed FFI view is tested for explicit writeability; a write
   through a view without `writeable=true` is rejected.
6. **Pass validation.** Every rewrite has a proof record. The independent
   validator recomputes the obligation from both bodies. The simulation
   relation preserves the entry ABI, returns, externally observable memory,
   traps, calls, volatile and device events, and divergence. Internal origins
   are matched up to a lifetime-preserving injection. The stutter measure
   decreases. LTO is validated at the build and link layer; the closed pass
   set remains eleven, and a summary read is recorded separately from a body
   dependency.
7. **Reproducibility.** Cold, warm, and post-eviction builds agree. Pinned
   inputs, two distinct paths, and different worker counts are used. The
   fixed point is reported as reproducibility, not correctness.
8. **Self-host generations.** Binaries, public types, and test results are
   compared across generations under pinned inputs. The first generation of a
   representation change is recorded. The first image is audited
   independently.
9. **Corpus integrity.** The 94 v0 cases, the 47 native cases, and the 14
   semantics rows keep their expectations. New v1 cases record the rule
   identity, path, digest, mode, target descriptor, memory profile, feature
   set, expected outcome, diagnostic code, offset, fuel budget, and artifact
   identity. The coverage denominator includes unsupported cases. Every row
   of the feature coverage matrix of section 3.10 is covered.
10. **Artifact and session trust.** A malformed container, a bad digest, a
    missing required section, an unknown required kind, an unknown optional
    kind, truncation, mixed versions, concurrent readers, and a tight disk
    budget are tested. A failed update preserves the published state. A
    remote cache is not trusted by default. A proof term, package index,
    compiler state, or debug sidecar does not enter the executable.

The exit criterion for "Coda is Lyren's IR and backend" is: the C0 subset
lowers end to end and matches the B0 path and the reference evaluator; the
C1, C2, and C3 runtime terms lower; every v1 feature of
[ADR-064](35-decisions.md) is implemented through its
`coda.v1.*` flag and lowering contract; the target backends are validated;
the session and artifact contracts are implemented; the self-host generations
are recorded; the B0 downgrade gate passes; and the independent audit and
seed provenance are complete. A fixed point alone does not satisfy the exit
criterion.

## 10. Risks and rollback

The integration risks are:

1. A lowering erases a retained branch, representation, effect, or cleanup.
2. A proof term, evidence term, region, loan, or universe leaks into the
   executable IR.
3. A niche layout is assumed instead of represented or rejected.
4. The trap effect rule is applied to explicit traps but not to implicit
   instruction traps.
5. The Lyren memory model is weakened when mapped to a Coda memory profile.
6. The Coda verifier and the Lyren evidence checker are conflated.
7. B0 and Coda are merged into one verifier or one IR.
8. The bootstrap depends on Coda, or the default switches before equivalence.
9. A Lyren self-host fixed point is reported as correctness.
10. The legacy name or a stale path is treated as the current contract.
11. A v1 feature is lowered to a different construct that changes its
    semantics, or is used without its `coda.v1.*` feature flag.
12. The Coda verifier acceptance is treated as a source ownership, borrowing,
    linearity, or effect-row proof.
13. A thread-dependent run is reported as a pass, a trap, or a divergence
    instead of the declared model outcome or `Inconclusive(unsupported_model)`.
14. An LTO summary read is confused with a body dependency, or a profile
    silently selects a pass outside the closed set.
15. The separate B0 native path, the design 17.1 C0 ELF responsibility, and the
    Coda backend are conflated.
16. The Coda effect set is treated as a replacement for source effect-row
    checking.
17. A feature is scalarized, legalized, externalized, or erased instead of
    using its v1 type, instruction, or effect row.
18. An exception, suspension, or cancellation crosses an unprepared frame.
19. A niche invariant or a fast-math contract is applied without a checked
    witness or a declared attribute.
20. A component or board target is emitted without its WIT world, board
    descriptor, or target descriptor, or a feature variant is mixed without
    `coda.v1.feature_dispatch`.

The rollback rules are:

1. Keep the B0 native path buildable and tested. The default can revert to
   B0.
2. Keep Wire v0 and its reader, diagnostics, limits, and Wasm output
   unchanged.
3. Put every Coda feature behind an explicit version and feature flag. Reject
   unknown versions, features, types, opcodes, attributes, error codes, trap
   codes, targets, and address spaces.
4. Retain the last checked body after an optional failed validation. Block
   publication after a required failed validation.
5. Preserve the published session state after a failed update.
6. Never silently fall back from one target, profile, or format to another.
7. Never rewrite a v0 cache entry, a v0 byte, a B0 seed, or a B0 test from a
   Coda operation.
8. Keep proof terms, package indexes, compiler state, and debug sidecars out
   of the executable.
9. Record the first generation and the expected representation change for
   every migration.
10. Report a fixed point as reproducibility. Correctness requires the
    independent verifier, reference interpreter, differential tests,
    negative cases, target validators, ABI peers, and first-image audit.
11. Keep the v1 feature set closed and complete. Every declared feature is
    selected by its `coda.v1.*` feature flag and is implemented by a reader,
    verifier, or backend that declares it. A feature that a build does not
    implement is rejected with the feature error, not lowered to a different
    construct.
12. Keep the adapter validation boundary separate from the Coda verifier
    boundary, and keep the Coda effect set an over-approximation of runtime
    operations.
13. Keep B0 native, the B0 seed executor, the design 17.1 C0 ELF
    responsibility, and the Coda backend as distinct contracts.
