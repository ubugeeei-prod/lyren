# Contracts and open decisions

This map separates current behavior from design intent. A passing prototype
test does not settle the design of the full language. Book pages below refer
to [draft 0.15](book/language-design.pdf).

See the [English specification](../spec/README.md) and [decision queue](../spec/open.md) for the full draft and unresolved contracts.

## Native distribution

The default native toolchain and standalone executables, starting with the
MLIR bootstrap seed, must be statically linked and free of libc, CRT startup
objects, external libraries and a required language runtime. Static libc
also violates this contract. The Rust reference must use no_std, without an
allocator or third-party crates. A kernel ABI is still required on hosted
targets. Explicit application FFI is a separate opt-in boundary.

The first implemented target is [Linux x86-64 B0](../lyren/bootstrap/b0/).
Its build checks the linker's inputs, program headers, dynamic dependencies
and unresolved symbols. Apply the same checks to the [native ELF prototype](../lyren/bootstrap/native/), which lowers validated B0 images directly.
The host compiler, linker, CI, test harnesses and temporary models have
separate dependencies. The [native C0 prototype](../lyren/bootstrap/native/) reproduces itself. No stable release exists for C0 or
later stages. A Wasm module has its own import contract.

## Where to look before changing semantics

| Area | Source | Status and boundary |
| --- | --- | --- |
| Bootstrap | [Stages](../lyren/bootstrap/), [B0](../lyren/bootstrap/b0/), [S0](../lyren/bootstrap/s0/), [C0](../lyren/bootstrap/c0/) | B0 executes images. S0 revision 2 is the compiler-writing dialect. Check which examples are hand translations. |
| Binding, application, grouping and formatting | pp. 7–13, 25–31, 285; R139–R188 | Shared syntax is a design goal. S0 has one argument per call, explicit types and restricted patterns. |
| Ownership, allocation, destruction and concurrency | pp. 50–94, 286–289; R001–R025, R061, R069–R095 | No required tracing collector. The S0 invocation arena cannot establish full-language borrow safety. |
| Inference, effects and proofs | pp. 32–49, 95–101, 117–125; R026–R068; [core](../spec/core.lr), [contracts](../spec/contracts.lr) | Draft fragments. Proof checking, higher-dimensional composition and resource-preserving transport remain incomplete. |
| Visibility, nominal identity and standard library | pp. 102–116, 130–199 | Book examples and design proposals. No complete executable module or standard library contract. |
| Numbers, text, precedence and syntax extensions | pp. 290–294; R096–R138, R189–R269 | S0 accepts ASCII only. Its named types and reserved words are local to that dialect. |
| Plectra, editor, ABI, packages and builds | pp. 295–320; [architecture](design.md), [IR](../plectra/), [models](../tests/) | Standalone Wasm emitter and restricted document prototype. Native ABI, editions and incremental builds are not implemented end to end. |

## Differences to keep visible

- S0 revision 2 accepts unsigned integer slash and traps on division by
  zero. [decimal.lr](../lyren/bootstrap/c0/decimal.lr) uses this operation.
  Full-language [R127](../spec/index.json) rejects slash on resolved
  integers. Treat S0 slash as an explicit dialect exception until a versioned
  migration to an integer quotient is specified. Do not infer general
  Lyren syntax from the S0 parser.
- The S0 examples place compile-time rejection and runtime traps in one
  column. Record these outcomes separately when connecting a compiler.
  A trap, a compiler crash and rejection are distinct observations.
- The book predates the working seed. Use the stage-specific documents for
  implemented behavior. Record disagreements rather than silently changing
  language expectations to fit a prototype.

## Coverage

The [rule index](../spec/index.json) links to a finite [test corpus](../tests/).
The [audit](../.x/audit.py) checks identities and data shape, not semantic
equivalence between prose and tests. [Issue 22](https://github.com/ubugeeei-prod/lyren/issues/22)
tracks independent positive and negative evidence. The book contains proposals
that have no rule ID. No artifact claims to reconstruct every historical vote.

For a change, state the affected stage, rule or book section, old and new
observable behavior, and the executable examples. If the contract is still
open, say so. Preserve supported earlier inputs across versioned changes.
