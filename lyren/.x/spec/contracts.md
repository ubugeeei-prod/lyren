# Contracts and open decisions

This map separates current behavior from design intent. A passing prototype
test does not settle the design of the full language. Book pages below refer
to [draft 0.15](../book/language-design.html).

See the [English specification](README.md) and [decision queue](39-open.md) for the full draft and unresolved contracts.

## Native distribution

The default native toolchain and standalone executables, starting with the
bootstrap seed for Linux, must be statically linked and free of libc, CRT startup
objects, external libraries and a required language runtime. Static libc
also violates this contract. A kernel ABI is still required on hosted
targets. Explicit application FFI is a separate opt-in boundary.

CI inspects the shipped [Linux x86-64 seed](../../bootstrap/b0/) for
dynamic dependencies and unresolved symbols. The [native handoff](../../compiler/standalone/)
rebuilds the standalone compiler and checker as static ELF executables.
The [workspace CLI](../../build/#run-lyr) launches native filters and
relies on system utilities for some filesystem and hashing operations.
[Darwin binaries](../../compiler/backends/native/darwin_arm64.md)
link libSystem. [Wasm](../../compiler/backends/wasm/) has its own
import contract. No stable compiler release exists.

## Where to look before changing semantics

| Area | Source | Status and boundary |
| --- | --- | --- |
| Bootstrap | [Stages](../../bootstrap/), [B0](../../bootstrap/b0/), [S0](s0/), [C0](../../bootstrap/c0/core/) | B0 executes images. S0 revision 7 is the compiler-writing dialect. The [early probes](../../../tests/bootstrap/c0/) preserve hand translations. |
| Binding, application, grouping and formatting | pp. 7–13, 25–31, 285; R139–R188 | Shared syntax is a design goal. S0 has curried calls, typed inputs, inferred or declared results and restricted patterns. |
| Ownership, allocation, destruction and concurrency | pp. 50–94, 286–289; R001–R025, R061, R069–R095 | No required tracing collector. The S0 invocation arena cannot establish full-language borrow safety. |
| Inference, effects and proofs | pp. 32–49, 95–101, 117–125; R026–R068; [core](core.lyr), [contracts](contracts.lyr) | Draft fragments. Proof checking, higher-dimensional composition and resource-preserving transport remain incomplete. |
| Visibility, nominal identity and standard library | pp. 102–116, 130–199 | Book examples and design proposals. No complete executable module or standard library contract. |
| Numbers, text, precedence and syntax extensions | pp. 290–294; R096–R138, R189–R269 | S0 accepts ASCII only. Its named types and reserved words are local to that dialect. |
| Coda, editor, ABI, packages and builds | pp. 295–320; [architecture](00-design.md), [IR](../../../coda/), [models](../../../tests/) | The [driver](#execution-paths) lowers checked Lyren programs to Coda. The editor reads Lyren and S0. Native ABI, editions and incremental builds are not implemented end to end. |

## Execution paths

[Source selection](33-build.md#source-selection) defaults to Lyren. An explicit
S0 selection or a configuration file uses the bootstrap reader. The
[dependent checker](../../compiler/dependent/) has a separate entry point.

For a [project binary](33-build.md#project-commands), the selected label
determines the root, imports and contracts for checking, interpretation,
native execution and WASI. In the [dependency replay](../../build/tests/undeclared/transcript.txt),
`lyr run --interpret --bin main` prints `42`. Selecting `bare` instead
rejects the same file with E26 in both run modes.

For a file or project target with independent imports, `lyr check` prepares an
[interface per module](../../coda/split/README.md). It checks each
application module with the declarations selected by its imports.
[Small units](../../build/tests/separate_frames.lyr) use the same
interfaces as units beyond the parser limits. Standard library modules
are supplied as dependencies. A cycle keeps its joint termination check.
Explicit lists and files with their own module headers keep joint
diagnostics while they fit the parser and checker.
For `lyr check`, [checked imports](../../elaborate/images.md#checked-imports)
can supply inferred functions of scalar or borrowed scalar inputs with
closed effect masks, and the generic identity. Both batched and
individual cuts use the same provider ranges. A `comptime` call still
has its body for evaluation. Other inferred functions still require
checking their selected bodies.

The [driver](../../cli/next.lyr) settles the checked tree before execution.
The [reference evaluator](../../interpret/) reads the tree and its solution.
Direct [native](../../cli/program.lyr) and [WASI](../../cli/webassembly.lyr)
builds lower the marked tree through [Coda](../../coda/). Some units still
require [generation](../../generate/) or [separate compilation](../../cli/separate.lyr).

When a unit exceeds a joined limit, the evaluator and WASI builds
[select the bodies](../../coda/split/README.md#code-that-runs-early)
that the entry point needs, including functions that native code can
link from a separate object. The selected code must fit one checked
tree and cannot refer to an object stub. The [two-provider replay](../../build/tests/separate_compile.lyr)
compares the evaluator and native code on both sides of the token limit.
The [command test](../../../.x/command_tests.lyr) also runs all three WASI profiles.
See [one checked program](33-build.md#one-checked-program).

Native and WASI commands [expand splices](../../cli/spliced.lyr) and
check the resulting tree again. If the checker or Coda refuses the
expanded tree, lowering retries the original checked program.
The [staged command](../../../tests/compiler/wasm/commands/spliced.lyr) must give
the same result in the evaluator and all four builds.

Every `comptime` expression must have a value before `main` starts,
even when no call from `main` reaches it. The evaluator checks this as
part of a run. [Lowering](../../cli/stages.lyr) checks it while writing
the valued tree. Both must report [the same failure](../../build/tests/separate_declarations.lyr)
at its original location. A check alone still evaluates these expressions.

Wasm Core and [WIT components](../../cli/world.lyr) lower the marked tree
with the same checked `comptime` values. The [component replay](../../../tests/compiler/wasm/world/transcript.txt)
checks that failed evaluation reports N34 before world matching. A missing
export still reports N40.

## Differences to keep visible

- S0 revision 7 accepts unsigned integer slash and traps on division by
  zero. [decimal.lyr](../../../tests/bootstrap/c0/decimal.lyr) uses this operation.
  Full-language [R127](rules/11-division-and-precision.json#L18) rejects slash on resolved
  integers. Treat S0 slash as an explicit dialect exception until its
  [migration](16-division.md#bootstrap-transition) to an integer quotient. Do
  not infer general Lyren syntax from the S0 parser.
- Both dialects bind with `:=` and write equality as `=`. In S0 it compares
  two u32 values and gives a bool. In Lyren it forms a
  [path type](10-elaboration.md#binding-update-and-equality), which a guard
  can decide. Both dialects reject the earlier spellings, `==` for the
  comparison and `=` for a binding.
- The S0 examples place compile-time rejection and runtime traps in one
  column. Record these outcomes separately when connecting a compiler.
  A trap, a compiler crash and rejection are distinct observations.
- The book predates the working seed. Use the stage-specific documents for
  implemented behavior. Record disagreements rather than silently changing
  language expectations to fit a prototype.

## Coverage

The [rule index](38-rules.md) links to a finite [test corpus](../../../tests/).
The [audit](../../../.x/audit.lyr) checks identities and data shape, not semantic
equivalence between prose and tests. [Issue 22](https://github.com/lyren-lang/lyren/issues/22)
tracks independent positive and negative evidence. The book contains proposals
that have no rule ID. No artifact claims to reconstruct every historical vote.

For a change, state the affected stage, rule or book section, old and new
observable behavior, and the executable examples. If the contract is still
open, say so. Preserve supported earlier inputs across versioned changes.
