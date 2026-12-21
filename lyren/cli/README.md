# Workspace configuration

The root [.config.lr](../../.config.lr) declares the workspace, members
and named build profiles. Each package has a .config.lr beside its sources.
A package imports only its declared dependencies. The [bootstrap
package](../bootstrap/.config.lr) defines `//bootstrap:core` and
`//bootstrap:compiler`. The [compiler package](../compiler/#current-compiler)
imports the core for its checker, library entry point and native compiler.
The [driver package](.config.lr) owns `//driver:pack`.

```lyren
let env.workspace.schema.(package, edition, library, binary)

let bootstrap : package = (
  edition = edition.s0_7,
)

let core : library = (
  source = "c0/core/compiler.lr",
  exports = [analyze, word, print_num, flush, nominal, compile_unit, reject, letter, identifier, save, shake],
)

let compiler : binary = (
  source = "c0/core/b0_entry.lr",
  deps = [core],
)
```

Use one binding per declaration, one field per line, a trailing comma,
and one blank line between bindings. The binding supplies the name.
Fields may appear in either order. Explicitly project each type and namespace from env.workspace.schema.
Then declare exactly one workspace
or package. Membership and package names must match.

| Scope | Type | Required fields | Optional fields |
| --- | --- | --- | --- |
| Root | workspace | extension, repository | |
| Workspace | member | path | |
| Workspace | tool | version | |
| Workspace | profile | backend (backend.native, backend.darwin_arm64, backend.linux_x64, backend.b0, backend.wasm1, backend.wasip1, backend.wasip2, backend.wasip3 or backend.llvm_ir) | features (Wasm), linker (linux_x64 binaries) |
| Package root | package | edition (edition.s0_3 through edition.s0_7) | |
| Package | binary, suite | source | deps |
| Package | library | source | deps, exports |

Source paths are relative to the package directory. A dependency is a
local library binding or a quoted "//package:target" label. Local
references may point forward. The planner resolves cross-package labels.
The configuration reader implements a declarative subset of Lyren with
labeled products and dependency lists. It accepts up to 32767 ASCII bytes
and plain strings without spaces or escapes. General expressions, filesystem
access and external packages are unavailable in this subset.

## Inspect a manifest

From the repository root on Linux x86-64, run these commands
in order. Substitute a member file on the last line to check one package.

```
set -e
work=$(mktemp -d)
seed=lyren/bootstrap/b0/mlir/linux0.static
"$seed" < lyren/bootstrap/c0/core/compiler.b0 > "$work/c0"
chmod 700 "$work/c0"
cat lyren/cli/manifest.lr lyren/cli/config.lr lyren/cli/config_entry.lr > "$work/config.lr"
"$work/c0" < "$work/config.lr" > "$work/config.b0"
"$seed" < "$work/config.b0" > "$work/config"
chmod 700 "$work/config"
"$work/config" < .config.lr
```

The [schema](manifest.lr) and [reader](config.lr) validate all declarations
before emitting tab-separated records. Diagnostics include a zero-based
source byte offset after the at sign.

| Diagnostic | Meaning |
| --- | --- |
| C1 | Unsupported input byte or file too large |
| C2 | Invalid syntax |
| C3 | Unknown type or declaration in the wrong scope |
| C4 | Unknown field for this declaration type |
| C5 | Invalid field value or unknown edition or backend |
| C6 | Duplicate binding or field |
| C7 | Missing required field |
| C8 | Local dependency is missing or is not a library |
| C9 | Missing schema projection or incorrect namespace |
| C11 | Invalid linker backend, reference, task action or dependencies |

## Plan one target

Compile [plan.lr](plan.lr) with C0. Its input begins with a label and LF,
then the records from the root and each member manifest in declaration
order. For example, the source plan for //compiler:native is

```
lyren/bootstrap/c0/core/compiler.lr
lyren/compiler/backends/native/linux_x64.lr
lyren/compiler/backends/native/compile_entry.lr
```

The planner resolves edges before walking the requested subgraph.
Dependencies appear before their consumers in declaration order.
A shared target appears once. A library can be planned independently.
Only libraries can be imported. The prototype accepts up to 65534 input
bytes including the label. Names are case sensitive. Empty path segments,
backslashes, absolute paths and dot segments are invalid.

| Diagnostic | Meaning |
| --- | --- |
| E1 | Malformed record, label, path or input length |
| E2 | Missing member or target |
| E3 | Duplicate member name or target within a package |
| E4 | Cycle reachable from the requested target |
| E5 | Dependency is not a library, or a library was requested with an unsupported build protocol or profile |
| E6 | Unknown profile or output format |

Discard output on any trap. The planner has no filesystem access.

## Build a binary

Append a tab and a profile name to the requested label before LF.
The planner then emits one line selecting a backend followed by its
ordinary source plan. In this repository, dev selects B for B0 and release
selects E for Linux x86-64 ELF. Neither implies optimization. New projects
use N for host selection. The CLI resolves N to E or M (Darwin arm64)
before a build or task runs.

For B and E, compile [the C0 core](../bootstrap/c0/core/compiler.lr),
[the Linux emitter](../compiler/backends/native/linux_x64.lr) and
[build_entry.lr](build_entry.lr) in that order, with LF between files. Feed this driver the selector line and the contents of
each planned source file separated by LF. Use only files from the member
directories. The workspace test supplies these from a fixed source set.
Use the workspace CLI below for library linkage and file access.

The [native workspace replay](../../tests/compiler/workspace/build.lr)
rebuilds the checked-in compiler from the root and member configurations.
It executes the dev and release formatters and compares their output and
entire ELF files.

## Tasks

Project task and action from env.workspace.schema in the root file.
A task has one action and an optional deps list of task bindings.
Supported actions are action.group, action.lint, action.build (target
and profile), action.test (target), and action.exec (argv).
Only action.exec accepts an external argument vector. Its first item
names a program. Each subsequent quoted string is a single argument,
including embedded spaces. There is no interpolation or implicit shell.

For an execution plan compile manifest.lr, config.lr and tasks.lr in
that order. Supply the task name, LF and the root manifest. An empty
name lists tasks. A first pass detects cycles (C10) in the selected
dependencies. A second pass emits each task once, dependencies first,
as tab-separated name, action and arguments. Empty arguments are significant.

## Run lr

For single-file `lr check FILE` and `lr build FILE > ELF`, follow the
standalone [Linux x86-64](native.md) or [Apple silicon](native_darwin.md)
replay. Both use native Lyren after the seed and emit Linux x86-64 ELF.
The Mac replay includes a separate native path to arm64 Mach-O objects.

### Packed workspace driver

From the repository root, build the [Rust adapter](lr.rs) with Rust 2021.
It uses the [B0 VM](../compiler/b0/machine.rs) to run the checked-in
C0 compiler and prepare the [tool archive](#embedded-tool-archive).
The [standalone Linux tools](../compiler/standalone/) build separately.

```
rustc --edition=2021 -O lyren/cli/lr.rs -o /tmp/boot-lr
/tmp/boot-lr --bootstrap-images /tmp/lr.images
LR_IMAGES=/tmp/lr.images rustc --edition=2021 -O --cfg lr_packed -C strip=symbols lyren/cli/lr.rs -o /tmp/lr
/tmp/lr tasks
/tmp/lr run check --dry-run
/tmp/lr run check
/tmp/lr build //bootstrap:compiler
cmp .work/dev/bootstrap/compiler.b0 lyren/bootstrap/c0/core/compiler.b0
/tmp/lr build //tooling:layout --profile release
/tmp/lr build //compiler:example --profile wasm1
/tmp/lr build //compiler:example --profile llvm_ir
```

The temporary Rust adapter supplies filesystem and process operations.
Lyren checks manifests, orders tasks and sources, and compiles each target.
The nearest enclosing workspace owns the working directory. Inspect task
plans before running unfamiliar projects. An explicit action.exec grants
the program ordinary local process permissions. Failure stops the plan.
The fmt command prints formatted text to standard output.

The packed executable carries precompiled tool images. Rebuild the archive
when editing the tools. Each profile writes under .work/PROFILE. The local
cache compares the plan, emitter, source and output contents before reuse.
For plans with exports or package boundaries it also includes the interface
linker and its complete input, with metadata and a byte count per source.
The task runner keeps the validated plans for one invocation. It reads
sources and outputs when each action runs, including after an exec task.

A successful lint task records one digest per input in `.work/lint.key`.
Each digest covers the lint tool, path and file contents. The next run
reads every file and checks changed entries again. Missing or unwritable
cache files are harmless. Standalone `lr lint` always runs the linter.

Use wasm1 for a core module with env.read and env.write imports and a run
export. The llvm_ir profile emits textual IR without invoking LLVM.

## Check type families and overloaded clauses

```
lr check tests/dependent/identity.lr
lr types tests/dependent/proof.lr
lr check tests/dependent/overloads.lr
lr --ai check tests/dependent/reject/argument.lr
```

The last command reports E37 at the argument `false`. The CLI and LSP
[select a grammar](../compiler/dependent/#selecting-a-grammar) before
checking. Use `lr check --dependent FILE` to force dependent checking of a
fragment without a marker. Use plain `lr check .config.lr` for manifests.
Neither source checker executes the file. Build and execution still use S0.

## Package lr with a native checker

On Darwin arm64 or Linux x86-64, a packager can opt into a native child
process for `lr check FILE` and `lr --ai check FILE`. Only S0 source
checks use it. Dependent checks stay in the packed Lyren filter. The CLI, diagnostic renderer, `.config.lr` checks, `types`,
LSP and workspace commands keep their existing execution paths. The
ordinary bootstrap and packed builds require no companion executable.

Start in the repository root. On **Darwin arm64**, complete the
[Apple silicon bootstrap](../bootstrap/b0/mlir/#apple-silicon) in a
separate directory. Set `tools` to its absolute path. Keep the compiler
and lowerer together. Prepare the workspace archive on either host.

```
set -e
work=$(mktemp -d)
images="$work/images"
mkdir "$work/bin"
rustc --edition=2021 -O lyren/cli/lr.rs -o "$work/boot"
"$work/boot" --bootstrap-images "$images"
```

Build the checker on Apple silicon with those native tools.

```
sdk=$(/usr/bin/xcrun --sdk macosx --show-sdk-path)
cat lyren/bootstrap/c0/core/compiler.lr lyren/compiler/check_entry.lr > "$work/check.lr"
"$tools/compiler" < "$work/check.lr" > "$work/check.b0"
"$tools/lower" < "$work/check.b0" > "$work/check.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" \
  -lSystem -o "$work/bin/lyren-check" "$work/check.o"
```

On **Linux x86-64**, use the verified `lyren-check` from the
[standalone build](../compiler/standalone/) of this same revision.
Place it at `$work/bin/lyren-check`.

For either target, select the exact trusted executable at compile time.
Finish linking and signing the checker before this step.

```
LR_IMAGES="$images" LR_CHECKER="$work/bin/lyren-check" rustc --edition=2021 -O --cfg lr_packed --cfg lr_native_check -C strip=symbols lyren/cli/lr.rs -o "$work/bin/lr"
PATH=/nonexistent "$work/bin/lr" check lyren/bootstrap/c0/core/compiler.lr
```

Ship both files in `bin` together. The driver resolves its own real
directory, requires user ownership and no group or other write access
on the directory and executable, and rejects a symlinked checker. It
compares the sibling with the embedded bytes before launching it by
absolute path with an empty environment. This costs an extra copy in
`lr` and a file read per check. Keep the package and its ancestors under
trusted control. The comparison and launch are separate operations.
Neither the project nor PATH nor a runtime `LR_CHECKER` selects a tool.

Success requires exit 0 and empty output. Exit 1 with one C0 rejection
record goes through the shared diagnostic renderer using the original
source and path. A missing or changed binary, execution failure, bare
trap or malformed reply fails the command without a VM retry. Native
traps lack VM trap names. The [offline replay](tests/check.lr) compares
both output streams and exit codes in both display modes and exercises
broken packages with a working checker in the project and on PATH.
See [Mac process measurements](../../docs/latency.md#native-checker).

## Native binaries in new projects

Use `lr new demo` to create a project or `lr init demo` in an existing
directory. Both commands create `app/main.lr` for `//app:main` and refuse
to overwrite existing files. From the project directory, run

~~~
lr build //app:main
.work/dev/app/main
lr test //app:main
lr test tests/example.lr
lr run check
~~~

The program prints `Hello, demo!`. A build without `--profile` uses the
workspace's `dev` binding. Existing manifests retain their declared
backends. New manifests use the following binding for both direct builds
and the generated build task.

~~~lr
let dev : profile = (
  backend = backend.native,
)
~~~

| Generated profile | Binary output under `.work/PROFILE/app/` |
| --- | --- |
| `dev`, `release` | `main` for the build host, selected on each invocation |
| `darwin_arm64` | `main` as arm64 Mach-O on Darwin arm64 |
| `linux_x64` | `main` as standalone Linux x86-64 ELF, also available as an explicit cross-build |
| `b0` | `main.b0` for the B0 VM |
| `wasm1`, `wasip1`, `wasip2`, `wasip3` | `main.wasm` with the selected [WebAssembly profile](#webassembly-profiles) |

`backend.native` supports Darwin arm64 and Linux x86-64. Other hosts
fail during planning. To request bytecode explicitly, run
`lr build //app:main --profile b0`. With native dev, `lr test //app:main`
builds and executes `.work/dev/app/main` from the workspace root with
empty stdin and no arguments. A failed build stops before execution.
The Lyren repository keeps its explicit `backend.b0` dev profile and
runs binaries and suites in the VM. Use a B0 profile when building a library.

On Darwin arm64, C0 emits B0 in memory. The standalone
`lyren/compiler/backends/native/darwin_arm64.lr` unit reads it and emits a
relocatable arm64 Mach-O object defining `_main`. The CLI writes `main.o`,
queries the active SDK with `/usr/bin/xcrun --sdk macosx --show-sdk-path`
and runs `/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot SDK -lSystem -o main.link main.o`.
This requires Apple's command line tools and links against libSystem.
The CLI checks the Mach-O type and architecture before publishing `main`.
It reruns the linker on each build so changes to the active SDK take effect.
An incompatible Darwin host, missing SDK, compiler error or link failure
stops the build without substituting bytecode.

## Local toolchains

Import `tool` explicitly in the workspace root. Each binding names a
program and pins one exact version. Package editions remain independent.

~~~lr
let env.workspace.schema.(workspace, tool, task, action)

let demo : workspace = (
  extension = "lr",
  repository = "local/demo",
)

let lr : tool = (
  version = "s0_7",
)

let cc : tool = (
  version = "2.1-rc3",
)

let report : task = (
  action = action.exec,
  argv = ["cc", "--version"],
)
~~~

Use an absolute `LR_HOME` pointing to a trusted, user-owned directory
outside the project. The layout for the example is
`LR_HOME/tools/cc/2.1-rc3/bin/cc` and, for an external driver,
`LR_HOME/tools/lr/s0_7/bin/lr`. Directory names can contain spaces.
Colons and control characters in `LR_HOME` are invalid. On Unix, the
store directories and named programs must belong to the current user
and must not be group- or world-writable. Use real directories and
nonempty, executable regular files. Symlinks in the store are refused.
Trust the entire contents of each selected bin directory.

Use lowercase ASCII letters and digits in a version, with single dots,
hyphens or underscores between nonempty parts. An empty value, a path,
a range or a wildcard is invalid. No tag is expanded. A tool name is a
manifest identifier. Duplicate names, missing fields, undeclared schema
types and tool declarations in member packages fail manifest validation.

| Command | Behavior |
| --- | --- |
| `lr toolchain list` | List the bundled image and usable local executables in name and version order, even outside a workspace. |
| `lr toolchain show` | Print the nearest workspace manifest path and one tab-separated name, version and location or status per declaration. Missing and unusable tools are visible. |
| `lr toolchain verify` | Check every pin without executing any tool. Success is silent. An unavailable pin gives a nonzero status. |

The bundled compiler provides exactly `lr s0_7`. A matching local
executable takes precedence. If its version directory exists but is
incomplete or unsafe, selection stops. With no `LR_HOME` only the bundled
image is available. Other versions always require the exact local
executable. An unpinned workspace keeps its current driver and PATH.
Verification checks the layout and file permissions. It cannot attest to
the contents of a local executable or guarantee that the OS can run it.

Run `lr run report` from the example workspace or a subdirectory.
Each invocation discovers the nearest enclosing workspace, walking past
package manifests. Selection runs before `tasks`, `run` (including dry
runs), `build`, workspace `test`, workspace `lint` and `pkg`. A missing
pin stops the command before any task, build or lockfile write. A selected
external lr receives the original arguments, working directory, streams
and child PATH. Its exit status is preserved. File-only commands,
help and toolchain inspection remain available for troubleshooting.

Selected bin directories precede the inherited PATH in declaration order
for task and adapter processes. Bare program names that match a binding
use the selected executable directly, including the bundled lr. Explicit
paths remain explicit. Arguments are passed literally. There are no
downloads, shell hooks, implicit project scripts or changes to the parent
shell. Changing directories alone executes nothing. Only the next lr
invocation reads the new workspace.

### Replay on Darwin

After building the packed lr above, use the same image archive and binary
for both test runs. The second run uses a native probe in temporary
workspaces to exercise PATH selection and delegation.

~~~
LR_IMAGES=/tmp/lr.images rustc --edition=2021 -O --cfg lr_packed --test lyren/cli/lr.rs -o /tmp/lr-tests
/tmp/lr-tests
rustc --edition=2021 -O lyren/cli/tests/tool_probe.rs -o /tmp/lr-probe
LR_BIN=/tmp/lr LR_PROBE=/tmp/lr-probe rustc --edition=2021 -O --test lyren/cli/tests/toolchain.rs -o /tmp/toolchain-tests
/tmp/toolchain-tests
~~~

### Measure the workspace check

Use a disposable copy of the repository without `.work`. Keep the packed
CLI outside it and use the same executable for all three runs. Time
`lr run check` twice, recording elapsed time and maximum RSS. Compare
stdout and all three B0 files between runs. The second run should report
three hits and still execute the example and both suites.

In `lyren/bootstrap/c0/core/compiler.lr`, change `hi * 65536` to
`65536 * hi` in `word`. Run the check again. This same-length edit should
change the compiler image while preserving stdout and both other images.
Only `//bootstrap:compiler` should rebuild.

## Explicit Linux x86-64 linker

Omit `linker` for the built-in standalone ELF emitter. To replace the
native lowering and final link for one profile, project `profile`,
`backend`, `task`, `action` and `tool` in the workspace and add these
bindings. Reuse an existing lr pin if present.

~~~lr
let lr : tool = (
  version = "s0_7",
)

let custom : profile = (
  backend = backend.linux_x64,
  linker = link_app,
)

let link_app : task = (
  action = action.exec,
  argv = ["lr", "exec", "native driver.lr"],
)
~~~

For this example, concatenate [linux_x64.lr](../compiler/backends/native/linux_x64.lr)
and [lower_entry.lr](../compiler/backends/native/lower_entry.lr) with a newline
between them into `native driver.lr` at the workspace root. Run
`lr build //app:main --profile custom` in a scaffolded project.

The field references one declared, dependency-free `action.exec` task.
The CLI resolves the task and tool pins from the same root manifest.
It runs the declared argv in the workspace root with ordinary process
permissions, preserving spaces and empty arguments. There is no implicit
shell, interpolation, added filename or automatic linker discovery.
Unpinned programs follow the usual task lookup rules.

The driver reads one compiled B0 v1 program on stdin and writes one
little-endian x86-64 ELF64 `ET_EXEC` to stdout. Send diagnostics to
stderr. The CLI checks the header, program table bounds and a nonempty
file-backed executable load segment. These checks cannot establish that
the program runs correctly or is free of runtime dependencies. This
protocol excludes PIE, relocatable objects, libraries, suites and other
backends. Only the CLI's extended plan supports the driver selector.

The driver runs on every build. A launch error, nonzero status or rejected
output stops publication before the CLI writes the executable or cache key.
The [focused replay](tests/linker.lr) runs in the native Linux x86-64 WASI
test driver. First [build the report driver](../../README.md#run-the-checks)
from the repository root. In that same Bash session, supply an absolute
packed lr path and a fresh private directory.

~~~bash
cat "$n"/{linux_x64,lower_entry}.lr | "$work/c0" | "$seed" > "$work/lower"
cat "$n"/{process,host_process,report_process}.lr lyren/cli/native/records.lr .x/native_host.lr lyren/cli/tests/{linker,check}.lr .x/wasi_tests.lr | "$work/bind" | "$work/link" > "$work/wasi"
chmod 700 "$work/lower" "$work/wasi"
"$work/wasi" /tmp/lr "$(mktemp -d)" --linker-only
~~~

Keep the lowerer next to the driver. The probe passes the linker input
straight to the native lowerer and appends a marker to its output.
Use `--native-only` with a fresh directory to exercise a new project's
executable, task, native tests, explicit profile, B0 and Wasm builds.
Both focused modes run offline. This LRP4 test driver currently requires
Linux, so the Darwin-specific assertions remain untested here.

## WebAssembly profiles

Run lr build //app:main --profile wasip1 in a new project. All four
profiles use the .wasm suffix. Select by the profile binding in .config.lr.

| Name | Output | Required host |
| --- | --- | --- |
| wasm1 | Core MVP module | env.read, env.write |
| wasip1 | Command module, _start and memory | wasi_snapshot_preview1 |
| wasip2 | Component exporting wasi:cli/run@0.2.x | Preview 2 adapter and WIT inspector |
| wasip3 | Component exporting wasi:cli/run@0.3.x | Preview 3 adapter and WIT inspector |

Component profiles require two explicit action.exec tasks without dependencies.
For example, provide a compatible Preview 1 command adapter file for Preview 2
and install wasm-tools on the build host, then add these declarations.

~~~lr
let adapt_wasip2 : task = (
  action = action.exec,
  argv = ["wasm-tools", "component", "new", "--adapt", "wasi_snapshot_preview1.command.wasm"],
)

let component_wit : task = (
  action = action.exec,
  argv = ["wasm-tools", "component", "wit"],
)
~~~

For Preview 3 provide an adapt_wasip3 task that converts a Preview 1
command on stdin to a Preview 3 component on stdout. No Preview 3 adapter
is bundled. Both filters run in the workspace root with ordinary process
permissions. Inspect declarations before building a third-party project.
The inspector must validate the component and print its WIT world. lr checks
the binary header and requested run export in that text before writing any
output. External filters run each time because their inputs may change.

## Local packages and frozen builds

Run these commands from anywhere in the workspace.

```
lr pkg list
lr pkg lock
lr pkg verify
lr build //bootstrap:compiler --profile dev --frozen
lr run check --frozen
```

List prints tab-separated records in declaration order. Each package
record begins a new scope. A depends row names a target in that scope and
its direct library dependency. For a library in another member, write an
explicit label such as `deps = ["//shared:constant"]`. Package resolution
checks every target, including disconnected cycles. It never contacts
a registry. The local schema has editions and no version ranges.

Commit the root `lyren.lock` generated by `lr pkg lock`. Version 1 records
the workspace graph, package editions, relative paths and dependency
edges. Input rows identify the root configuration and each declared
library or binary source in dependency order. Each contains the byte
length and two decimal checksums. Starting at one, multiply by 257 or
65599 respectively and add each byte with wrapping u32 arithmetic.
These detect accidental changes and provide no authenticity guarantee.
Member manifest formatting, undeclared files, test suites outside the
package graph, external tools and build output are outside the lock.

Verification checks exact lock bytes without rewriting them. Append
`--frozen` to build, test, run or pkg commands to verify before proceeding.
Even `lr pkg lock --frozen` only verifies. Missing inputs, a stale or
missing lock, or an invalid dependency graph stop the command before any
build cache lookup or task execution. Review edits before refreshing the
lock. Frozen mode checks inputs once and does not sandbox tasks.

### Replay the two-member fixture

The [fixture](tests/packages) has a checked-in lock. From the repository
root with lr on PATH, run the following in a disposable copy. The frozen
task must print A. The edit must invalidate even the cached build, and
both refused commands must leave the lock unchanged.

```sh
set -eu
work=$(mktemp -d)
cp -R lyren/cli/tests/packages "$work/project"
cd "$work/project"
lr pkg verify
lr pkg lock
cmp lyren.lock "$OLDPWD/lyren/cli/tests/packages/lyren.lock"
test "$(lr run check --frozen)" = A
printf '\n' >> shared/constant.lr
if lr build //app:run --frozen; then exit 1; fi
if lr pkg lock --frozen; then exit 1; fi
cmp lyren.lock "$OLDPWD/lyren/cli/tests/packages/lyren.lock"
lr pkg lock
lr pkg verify
```

### Target features

A profile may constrain the WebAssembly proposals available to its emitter
and adapters. The generated wasip1 profile starts with scalar, single-threaded
code. For example, declare a second profile for a host with SIMD support.

~~~lr
let vector_host : profile = (
  backend = backend.wasip1,
  features = (
    simd = true,
    relaxed_simd = false,
    threads = false,
    bulk_memory = true,
    tail_call = false,
  ),
)
~~~

True permits a feature. False forbids it. An omitted flag inherits the
backend or validator default. Current core emitters only generate MVP
instructions, so permitting SIMD alone cannot vectorize a program.
Restrictions are part of the build plan and cache identity.

| Area | Boolean fields |
| --- | --- |
| Arithmetic | simd, relaxed_simd, floats, saturating_float_to_int, sign_extension |
| Memory | bulk_memory, multi_memory, memory64, memory_control |
| Concurrency | threads, shared_memory, atomics, shared_everything_threads, acquire_release_atomics |
| Calls | multi_value, tail_call, stack_switching, exceptions, legacy_exceptions |
| Types | reference_types, function_references, gc, gc_types |
| Initialization | extended_const |

Shared memory and atomics use the same validator switch as threads.
Conflicting settings fail during configuration. Disabling SIMD disables
relaxed SIMD. Disabling reference types disables typed function references
and GC. Unknown keys, non-booleans and duplicate fields are errors.

For a component with explicit restrictions, declare the following task.
It is optional for MVP and Preview 1. The driver appends a single
--features argument and sends the final binary to the validator on stdin.
A failed validation prevents publication.

~~~lr
let validate_wasm : task = (
  action = action.exec,
  argv = ["wasm-tools", "validate"],
)
~~~
## CLI diagnostics

Run `lr help check` or `lr check --help` for command usage.
By default a source diagnostic includes a path, a one-based line and
byte column, a code, a source excerpt, a caret and a suggested fix.
Use `lr --ai check FILE` or `lr --ai lint FILE` for one JSON object per
diagnostic on stderr. The exit status records failure in both modes.
Program bytes, formatted source, task plans and help stay on stdout.

Located records carry severity, code, path, line, column, offset and message.
Dependent diagnostics also carry a hint. E37 and E38 include the expected
and inferred types in the message. The byte offset is zero-based. Excerpts
show up to 144 bytes and use a question mark for non-ASCII input.
For E19 the caret points at the unresolved identifier, even when the
compiler reports the next token. Lint displays up to 200 findings per file
and reports truncation. Workspace build positions refer to the concatenated
target source. Type errors in generated test code refer to the expanded
suite. Host failures without a source location carry the CLI code.

The renderer combines [common.lr](../lsp/common.lr) and diagnostics.lr with a newline.
It reads H or J followed by path, source and diagnostic packets. Each
packet begins with its byte count as a little-endian u32.

## Workspace suites

Import suite from env.workspace.schema in a package manifest. Give the
suite a source file containing an env.test block and ordinary library
dependencies. Run lr test //std:spec for a working example. The test
runtime, suite translator, resolved dependencies and source all contribute
to the cache key. A binary cannot depend on a suite. With native dev,
label suites use the same output paths as binaries. File suites such as
`lr test tests/example.lr` and the generated test task compile under
`.work/dev/.suites/`. Outside a workspace, file suites run in the B0 VM.

## Library exports and aliases

A library exposes no names outside its package until its manifest declares
them. An empty list has the same effect as omitting the field.

```lyren
let constant : library = (
  source = "constant.lr",
  exports = [value = answer],
)

let facade : library = (
  source = "facade.lr",
  deps = [constant],
  exports = [result = value, identity],
)
```

An alias puts the public spelling on the left and its implementation on
the right. A bare name uses the same spelling for both. Here constant
exports answer under the name value. Facade re-exports that binding as
result and publishes its own identity function. An application declaring
`deps = ["//shared:facade"]` can call result and identity. It must add a
direct dependency on constant to use value. Within a package, source
dependencies continue to share private implementation names.

The configuration reader rejects duplicate public names and reserved
words. It records each name and implementation in the package graph and
lock. Building validates each export against its own target or the public
names of direct dependencies. It rejects unknown implementations, private
cross-package references and ambiguous uses. The current linker only
publishes functions. It rewrites identifier tokens and preserves comments
and quoted bytes. All sources still share C0's global namespace, including
private implementation names. Avoid collisions across the entire closure.
A library must type-check with its declared dependencies alone. A binary
can still assemble mutually dependent source fragments in one package.

### Inspect a standalone artifact

Run from [tests/packages](tests/packages) with the packed lr on PATH.

```
lr build //shared:facade --frozen
lr exec check.lr < .work/dev/shared/facade.b0lib
lr run check --frozen
```

The first command builds a standalone B0 library. The second checks the
public names, distinct in-range entry points, a live constant and removal
of an unused function's sentinel. The last command exercises the alias
from another package and writes A. In a disposable copy, replace result
in app/main.lr with answer, value or unused. Each unguarded build of
//app:run must fail. Duplicating result in the facade export list must
fail while reading the manifest.

The CLI requests a metadata-bearing plan with a leading exclamation mark.
When package boundaries or exports need checking, a NUL after the backend
line signals extra fields on the source rows. The plain planner protocol
continues to produce paths for bootstrap tools. Use lr build for visibility
checks. B0 is the only standalone library profile. The .b0lib format is

1. ASCII `lyren-library`, a tab, `1` and LF.
2. Exactly one public name per line in declaration order, then an empty line.
3. One decimal B0 instruction index per name in the same order, then an empty line.
4. A B0 image with its normal header and an inert startup stub.

The [library entry driver](../compiler/library_entry.lr) (`//compiler:lib`) checks the whole unit and keeps only the functions
reachable from those public roots. The executable path still starts at main.
Consumers currently build from source. Loading a precompiled library as a
dependency and exporting nominal types remain future work.

## Embedded tool archive

The [Rust adapter](lr.rs) uses a private archive while
distributing regular B0 v1 files for compiled programs. The bootstrap
runs [pack.lr](pack.lr) (`//driver:pack`) on each tool and checks the expanded bytes against
the original before writing the archive. A packed CLI expands a requested
tool once and caches the B0 bytes in its own OnceLock.

The header is `4c 52 41 01`. For each tool in UNITS order, write the
payload length and instruction count as little-endian u32 values, then
two eight-byte checksums and the payload. The checksums cover the
compiler, unit name and source together, then the original image. They
detect stale builds and accidental corruption. Rebuild private archives
with the same Rust toolchain as the CLI.

Each instruction starts with one tag. Opcodes 0–19 use their B0 value,
followed by a little-endian u32 for Const, a little-endian u16 for Jump,
Zero and Call, and zero operand bytes otherwise. Tags 20–159 abbreviate
Const(tag − 20). Tags 160–255 abbreviate Call(tag − 160). Each tag still
represents one instruction, so absolute targets remain unchanged.

### Measurements

On M2 Max with rustc 1.98.1, using revision 7a77e84 tool inputs,
the 17 decoded images matched all 950,163 original bytes. The archive
shrank from 950,367 to 220,017 bytes and the stripped CLI from 1,870,352
to 1,126,720 bytes. A single bootstrap preparation took 40.09 s before
and 40.24 s after, with peak RSS of 6,864,896 and 7,503,872 bytes.
The CI resource check caps the archive at 350 KiB.

Fresh CLI processes were measured in alternating order after one warmup.
Times are medians of 21 runs including process startup. Peak RSS is the
median of 11 separate runs using macOS `/usr/bin/time -l`.

| Command | Before (ms) | Packed (ms) | Before RSS (KiB) | Packed RSS (KiB) |
| --- | ---: | ---: | ---: | ---: |
| --help | 5.43 | 5.58 | 3040 | 3040 |
| tasks | 151.03 | 154.68 | 6112 | 5056 |
| check lyren/compiler/examples/example.lr | 22.71 | 23.48 | 4560 | 4544 |
| run check --dry-run | 281.57 | 287.94 | 6416 | 5312 |

The archive saves space at a small first-use cost. Timings on a shared
worker can vary and are not CI thresholds.

## Native workspace regression driver

The Linux [fixture builder](../../.x/workspace.lr) uses the same C0, binder
and linker as the [report driver](../../README.md#run-the-checks). In a fresh
private directory it builds native tools, then links the common CLI command
modules with [workspace_host.lr](native/workspace_host.lr). Tool lookup
keeps the B0 bytes for cache keys while executing the corresponding ELF.
Generated programs go through the fixed lowerer and run from anonymous files.
The [test trace](tests/trace.lr) observes actual planner, interface and lint
calls. Use [quiet.lr](native/quiet.lr) in its place to omit tracing.

Use only trusted fixtures with this experimental host. It requires an
absolute driver path, Linux x86-64, executable memfds and procfs. It has no
external tool store, task subprocess adapter, scaffolding or LSP transport.
Its local cache uses two rolling checksums and must stay separate from
packed CLI caches. It does not enforce the packed CLI's path and ownership
checks. The normal packaged CLI is unchanged.

### What the fixture checks

| Source | Observable behavior |
| --- | --- |
| [diagnostics.lr](tests/diagnostics.lr) | Source spans, escaped paths, one JSON object per diagnostic, malformed input, usage and dependent checks |
| [workspace.lr](tests/workspace.lr) | Binary stdin and stdout, frozen builds and reuse |
| [cache.lr](tests/cache.lr) | Ordered tool calls, damaged artifacts, changed sources and exports, lint cache and library inspection |
| [contracts.lr](tests/contracts.lr) | Entry ownership, private names, version pins and package graph isolation |
| [filter_io.lr](tests/filter_io.lr) | Copy boundaries, EOF, exit status and partial output before a trap |

The [check job](../../.github/workflows/check.yml) builds the fixture
executable before running the packaged CLI. Each invocation gets a fresh
directory. The trace records execution separately from reading an image
for a cache key, so a warm build can assert which work it skipped.
