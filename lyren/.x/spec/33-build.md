# Self-hosted builds

[32 · Implementation and compatibility](32-toolchain.md) · [Contents](README.md) · [34 · Development artifacts and incremental reuse](34-artifacts.md)

**Accepted target, pre-alpha.** The [workspace driver](../../build/)
evaluates ordinary C0 package and workspace modules with a public root,
such as the [driver package](../../build/.config.lyr). A configuration has
no other form. The examples below use the target language, including
labeled dependency products beyond the current [build
library](../../std/build/). See [acceptance scenarios](../tests/build.jsonl).

## One language

A .config.lyr file is an ordinary Lyren module. Parse, resolve, infer,
check, format and inspect it with the same services used for other .lyr
files. A driver requests the module's designated build value at comptime.
Use one exported root of the expected build type per module. Its local
name is immaterial. Missing or competing roots fail before execution.
Helpers remain ordinary bindings. Library constructors in env.std.build
produce typed data. A module imports each name that it uses, at its top.
Nothing is imported implicitly. No function name has special syntax.

The repository root composes independent projects. For example, the
workspace can look like this.

```lyren
let env.std.build.(workspace, member)

let {pub} root := workspace (members := [member "lyren", member "coda", member "tono"],)
```

A project owns its targets. Here is a minimal package with a local edge.

```lyren
let env.std.build.(package, lib, binary)

let core          := lib (source := "core.lyr",)

let app           := binary (source := "main.lyr", deps := (core := core,))

let {pub} project := package (targets := [core, app],)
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

1. Start from a pinned request including [target](35-abi.md#names-of-targets), host,
   profile, locked tools and features. Load only reachable configurations. Distinguish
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
   An external driver may define a whole target. It reads a documented form
   of the program, a B0 image or a WASI Preview 1 module, from stdin. The
   build checks what it writes before publication. No other form between two
   steps of the compiler is a contract. See the
   [drivers](../../build/drivers.md) and the
   [generated files](../../build/generated.md) of this stage. The latter run
   in a private directory with only their declared inputs, but nothing stops
   a tool that opens an absolute path.
5. Apply the [incremental rules](32-toolchain.md#incremental-builds)
   separately to planning and execution. Key actions by semantic inputs,
   including tool identity, arguments, target and observed dependencies.
   If replanning yields the same action, reuse its artifact. Compare cold,
   warm and evicted builds with different worker counts.

## Development scopes

A component can own a nested .x/.config.lyr using the same language and
library. The .x directory is a package of its own, so `env.package` starts
there in each of its files. Tests, documentation and benchmarks may depend on
the product.
Production planning must not discover, parse, hash or evaluate .x trees,
even via a recursive source selector. Reject explicit and indirect edges
back into development scopes, including symlink aliases. Exclude these
trees from product membership observations. A broken test configuration
cannot prevent a product build. An explicit test request must report it.
An editor can open either module independently.

## Source selection

Select the language before reading an ordinary source. A command line
override for a file unit or an explicit editor setting takes precedence.
Otherwise walk from the root source's directory up to the workspace root,
inclusive. Use the first package or workspace that **declares** a dialect.
Omission inherits. If there is no declaration, use **full Lyren**, also
for a standalone package or a loose file. A unit passed as a list of files
has its root last. Format each independent document at its own path.

A configuration cannot choose its own reader. During bootstrap the driver
and editor always read `.config.lyr` as S0, even under a file override.
The [successor driver](32-toolchain.md#retiring-s0) uses the pinned Lyren
edition of the build library. In both cases the value of `dialect` in that
module applies to the sources it governs. An error resolving a required
configuration stops selection. Neither a comment, an import, a parse error
nor a successful check in a second language can change the selection.

For example, with no declaration anywhere, `let main := | () -> 65`
reports `value 65` on a full file run and under explicit interpretation.
An import of `env.s0.io` in the same unit fails. During migration an
explicit `dialect := s0` still gives the old program its byte stream,
which is empty for that definition of `main`. Removing the field restores
the full observations on a warm build. See the [project](../../build/tests/projects.lyr),
[package](../../build/tests/dialects.lyr) and [editor](../../../tests/compiler/lsp/imports.lyr)
checks and [migration instructions](../../build/commands.md#dialects).

## One checked program

For a fixed revision, edition, target and declared inputs, every consumer
of a unit must agree on the following decisions.

1. Resolve the same roots and imports. Check each producer against its
   imports and give consumers its [checked interface](18-interfaces.md#interface-contracts).
   An importer cannot reopen the producer's inference by joining source
   texts or supplying a different expected type.
2. Fix overloads, inferred types, effects, evidence, usage, captures,
   exit and cleanup obligations before erasure. Keep transparent terms
   available to conversion. Record target queries and comptime observations.
   Kernel rechecking validates evidence independently. It never selects a
   different solution. A package check includes its [laws](55-laws-and-goals.md#the-gate).
3. Check, interpretation, replay, native and Wasm lowering consume those
   decisions. No process boundary or serialized tree is required. Share
   work by [query identity](34-artifacts.md#query-identity). A partial
   editor snapshot may report incomplete judgments for that revision.
   It cannot certify a product or supply evidence from a previous buffer.

A program can pass checking and require an unsupported backend operation.
Report the phase and distinguish an invalid program, an unsupported
operation, a resource limit and a compiler fault. Only an explicit
unsupported operation or a documented local lowering limit may select
another equivalent lowering of the same checked input. Discard any partial
output first. Respect the requested target, mode, budgets and capabilities.
A failed proof, failed verification, malformed response, cancellation or
unexpected tool exit stops the request. Never restart a program after a
host effect, publish an unchecked product or silently interpret a failed
native build. An optional optimization may retain its last verified input
under the [optimization contract](32-toolchain.md#optimization-budgets).

Apply the [native fuel rule](30-execution.md#native-programs-and-fuel)
to full-dialect products from `build`, `run` and `exec` in every profile.
Direct compilation, generation followed by lifting, and generation
followed by linking must all preserve it. A route that can only emit
a metered program is unsupported. Resolve that before publication or
launch. Never switch routes after entry. Separate instrumented products
from ordinary ones in [cache identity](34-artifacts.md#query-identity),
including any accounting policy or bound embedded in the product.

## Bootstrap exit criteria

Keep the [seed and C0 handoff](32-toolchain.md#distribution-and-trust)
independent of the full evaluator. Pin a minimal ordered input list for
the first driver and its build library. Never request that driver to
evaluate the plan needed to construct itself.

Use the first capable driver to evaluate its own .config.lyr and rebuild
the compiler, driver and build library. Run the resulting driver again
in a clean checkout with the same pinned inputs and without a warm cache.
Compare normalized plans, interfaces, output bytes and failure observations
between the two self-builds. Record provenance. A fixed point checks
reproducibility, not correctness.

Keep the logic of the first boot isolated from user configuration. The final
default entry point is `lyr build` from the root. No shell orchestration,
Rust, libc, external compiler or installed package manager is required on
the freestanding bootstrap target.

## Project commands

The driver reads the package graph around the caller. A new full-dialect
application has native `dev` and `release` profiles. Existing workspaces keep
their declared backends. Selecting `--release` means `--profile release`.

- `lyr check` checks every declared binary and library root and its imports,
  including a library unused by a binary. Do not scan unlisted siblings.
  The bootstrap driver still checks S0 libraries only through reachable
  binaries when there are binaries. Check runs no tasks and publishes no
  executable.
- `lyr build` builds all binaries under `dev` unless a profile is selected.
  It names and leaves out a binary whose dialect the backend of that profile
  cannot make. With the label of such a binary it is an error.
- `lyr test` runs declared suite labels and targets of test actions once each.
  Test files are relative to the workspace root. A task name alone does not
  make an action a test. No tests is a successful empty run.
- `lyr run [--bin NAME | FILE.lyr] [-- args]` selects a binary of the
  enclosing member, or of the workspace outside a member. Require exactly
  one match, including with an explicit name. Build it as for its label and
  selected profile, which must produce a native host program. Start it in
  the caller's working directory with the arguments after the separator.
  Preserve standard streams and exit status. Build messages go to stderr.
- `lyr run --interpret [--bin NAME]` selects the same binary, including
  its declared dependencies and contracts. Use its source plan as for
  `check`, without a build profile or a native product. Reject S0 targets,
  profile options and program arguments before execution.
- A file selects a source unit. `lyr exec FILE.lyr` has the same semantics.
  In the full dialect compile ahead of time, including with the optional
  `--native` spelling. A native failure stops the command. Only explicit
  `--interpret` selects reference evaluation, and `--host RECORD` selects
  recorded replay. Neither takes program arguments. The dialect option
  precedes the mode, and native memory and stack options precede the files.
  S0 still takes one source, reads stdin and runs its compiled image.
- `lyr task NAME` and `lyr task -r NAME` select tasks. Keep `lyr run NAME`
  and `lyr run -r NAME` as aliases for tasks. A binary of the same name
  never changes the meaning of a task invocation.

See the [project tests](../../build/tests/projects.lyr) and
[file transcript](../../../tests/stdlib/host/transcript.txt).

## Test protocol

Each JSON line starts from a fresh copy of the package example with valid
sources, a pinned toolchain and an empty cache. Apply the scenario setup
before requesting the indicated operation. For paired runs retain the
first cache unless instructed otherwise. Check the observation in the
trace, graph or artifacts independently of diagnostic text. Rejection
during planning must launch zero product actions. The
[build replay](../tests/build/README.md) sends each scenario to the driver
and reports those that it cannot complete as unsupported.
