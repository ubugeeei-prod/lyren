# Self-hosted builds

[32 · Implementation and compatibility](32-toolchain.md) · [Contents](README.md) · [34 · Development artifacts and incremental reuse](34-artifacts.md)

**Accepted target, pre-alpha.** The [workspace driver](../../build/)
evaluates ordinary C0 package and workspace modules with a public root.
The [driver package](../../build/.config.lyr) uses this form. The
[dedicated reader](../../build/config.lyr) handles first-boot manifests.
The examples below use the target language, including labeled dependency
products beyond the current [build library](../../std/build/).
See [acceptance scenarios](../tests/build.jsonl).

## One language

A .config.lyr file is an ordinary Lyren module. Parse, resolve, infer,
check, format and inspect it with the same services used for other .lyr
files. A driver requests the module's designated build value at comptime.
Use one exported root of the expected build type per module. Its local
name is immaterial. Missing or competing roots fail before execution.
Helpers remain ordinary bindings. Library constructors in env.std.build
produce typed data. A module imports each name that it uses, at its top.
Nothing is imported implicitly. No function name has special syntax.

The repository root composes independent projects. For example, after
the planned component renames the workspace can look like this.

```lyren
let env.std.build.(workspace, member)

let {public} root := workspace (
  members := [
    member "lyren",
    member "coda",
    member "tono",
  ],
)
```

A project owns its targets. Here is a minimal package with a local edge.

```lyren
let env.std.build.(package, lib, binary)

let core := lib (source := "core.lyr",)

let app  := binary (
  source := "main.lyr",
  deps   := (core := core,),
)

let {public} project := package (targets := [core, app],)
```

Here `targets` enumerates build outputs. The [labeled dependency product](44-packages.md#dependency-labels)
gives the application a local import path, `env.deps.core`. In
`core := core`, the left side declares the label and the right side
refers to the library binding above. Renaming the binding alone leaves
the import path intact.

Evaluate member paths relative to the declaring module. A checkout
location is not package identity. A standalone build resolves declared
dependencies from locked inputs without requiring a parent workspace.
Workspace overrides must be explicit and participate in resolution.
A config helper must be buildable before evaluating its consumer.
Reject cycles through helper compilation as well as target cycles.

## Planning and execution

1. Start from a pinned request including target, host, profile, locked
   tools and features. Load only reachable configurations. Distinguish
   the machine evaluating the plan from the machine running the product.
2. Evaluate ordinary Lyren functions with the comptime effect checker.
   Grant only tracked observations of declared inputs. Record contents,
   directory membership in stable order and negative lookups when used.
   Reject ambient environment access, clocks, entropy, arbitrary reads,
   writes, process spawning, network access and unsafe escapes, including
   through helpers. The evaluator must enforce these limits at its host
   boundary. A declared tool invocation constructs data without running it.
3. Validate the reachable graph before executing any action. Reject
   unresolved dependencies, duplicate outputs, path escapes and cycles.
   Evaluation failure or exhausted fuel publishes no partial plan.
4. Schedule independent actions concurrently. Permit only declared tools,
   inputs and outputs. A host unable to enforce required isolation must
   fail closed. External toolchains are optional inputs to foreign builds.
   The Lyren bootstrap must not require them.
5. Apply the [incremental rules](32-toolchain.md#incremental-builds)
   separately to planning and execution. Key actions by semantic inputs,
   including tool identity, arguments, target and observed dependencies.
   If replanning yields the same action, reuse its artifact. Compare cold,
   warm and evicted builds with different worker counts.

## Development scopes

A component can own a nested .x/.config.lyr using the same language and
library. Tests, documentation and benchmarks may depend on the product.
Production planning must not discover, parse, hash or evaluate .x trees,
even via a recursive source selector. Reject explicit and indirect edges
back into development scopes, including symlink aliases. Exclude these
trees from product membership observations. A broken test configuration
cannot prevent a product build. An explicit test request must report it.
An editor can open either module independently.

## Bootstrap exit criteria

Keep the [seed and C0 handoff](32-toolchain.md#distribution-and-trust)
independent of the full evaluator. Pin a minimal ordered input list for
the first driver and its build library. Never request that driver to
evaluate the plan needed to construct itself.

Use the first capable driver to evaluate its own .config.lyr and rebuild
the compiler, driver and build library. Run the resulting driver again
in a clean checkout with the same pinned inputs, without the seed reader
or a warm cache. Compare normalized plans, interfaces, output bytes and
failure observations between the two self-builds. Record provenance.
A fixed point checks reproducibility, not correctness.

Retire the dedicated reader from normal builds only after both self-builds
agree and the acceptance suite passes. Keep any remaining first-boot
logic isolated from user configuration. The final default entry point is
`lyren build` from the root. No shell orchestration, Rust, libc, external
compiler or installed package manager is required on the freestanding
bootstrap target.

## Test protocol

Each JSON line starts from a fresh copy of the package example with valid
sources, a pinned toolchain and an empty cache. Apply the scenario setup
before requesting the indicated operation. For paired runs retain the
first cache unless instructed otherwise. Check the observation in the
trace, graph or artifacts independently of diagnostic text. Rejection
during planning must launch zero product actions. These scenarios await
the full configuration adapter.
