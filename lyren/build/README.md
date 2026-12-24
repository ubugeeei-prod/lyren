# Workspace configuration

The root [.config.lyr](../../.config.lyr) is an ordinary module of
[env.std.build](../std/build/#workspaces). Its workspace value lists the
members, the pinned driver, the named build profiles and the tasks. Each
package has a .config.lyr beside its sources.
A package imports only its declared dependencies. The [bootstrap
package](../bootstrap/.config.lyr) defines `//bootstrap:core` and
`//bootstrap:compiler`. The [compiler package](../compiler/#current-compiler)
imports the core for its checker, library entry point and native compiler.
The [driver package](.config.lyr) owns `//driver:pack`.

## Package modules

Use an ordinary Lyren module for a new package. The driver supplies
[env.std.build](../std/build/) and publishes the one `{public}` value that is
a `package`. The workspace member supplies the package name.
The module imports every name that it uses from the library, and its
imports come first. A name that it does not import is E19.
For example, the [formatter](../fmt/.config.lyr) has one executable, which
reads two libraries.

```lyren
let env.std.build.(binary, lib, package)

let table := lib (name := "table", source := "table.lyr")

let align := lib (name := "align", source := "align.lyr", deps := [table])

let {public} project := package (
  targets := [
    table,
    align,
    binary (name := "fmt", source := "fmt.lyr", deps := [align]),
  ],
)
```

For a larger example, [this package](.config.lyr) builds the manifest
readers against one decoder. Its interfaces binary has a direct dependency
on [its input reader](interfaces/input.lyr). The reader uses `{super}` for
functions used by the parent module. Its unmarked helpers stay private to
the child module. A dependency orders the sources, and [binding scopes](packages.md#library-exports-and-aliases)
control which names the consumer can use.

Run `./x build //driver:interfaces` from the repository root to check the
boundary. Run `"$(cat .work/boot-path)" pkg list` to inspect the targets
and direct dependencies of both forms of configuration.

## First-boot manifests

A first-boot manifest uses the dedicated reader. The following rules apply
to that format.

Use one binding per declaration, one field per line, a trailing comma,
and one blank line between bindings. The binding supplies the name.
Fields may appear in either order. Explicitly project each type and
namespace from `env.workspace.schema`. Then declare exactly one workspace
or package. Membership and package names must match.

| Scope | Type | Required fields | Optional fields |
| --- | --- | --- | --- |
| Root | workspace | extension, repository | |
| Workspace | member | path | |
| Workspace | tool | version | |
| Workspace | profile | backend | features (Wasm) |
| Package root | package | edition (edition.s0_3 through edition.s0_7) | |
| Package | binary, suite | source | deps |
| Package | library | source | deps, exports |

Choose a profile backend from `backend.native`, `backend.darwin_arm64`,
`backend.linux_x64`, `backend.b0`, `backend.wasm1`, `backend.wasip1`,
`backend.wasip2`, `backend.wasip3` or `backend.llvm_ir`.

Source paths are relative to the package directory. A dependency is a
local library binding or a quoted "//package:target" label. Local
references may point forward. The planner resolves cross-package labels.
The configuration reader implements a declarative subset of Lyren with
labeled products and dependency lists. It accepts up to 32767 ASCII bytes
and plain strings without spaces or escapes. General expressions, filesystem
access and external packages are unavailable in this subset.

A member's `.config.lyr` can instead be an ordinary module of
[env.std.build](../std/build/). Every member file that does not begin
with `let env.workspace.schema.` goes to the
[configuration evaluator](../compiler/build/#in-the-workspace-driver),
and the planner reads its rows like the reader's. A root can be an
ordinary module too when its root function returns a
[workspace](../std/build/#workspaces). It lists its members, profiles and
tasks as values, so reading it shows every task that lyren can run and the
order of its steps.

An ordinary module with no workspace above it is a standalone package:
the one member, named `package` at `.`, of a root in its own directory.
Its labels are `//package:TARGET` wherever the directory is. That root
has no pins and the native `dev` and `release` profiles.
`lyren build` without a label builds every binary of the workspace or
package in graph order with `dev`. Each one uses the plan, key and
product of its own label, so a later labeled request reuses them. A
first-boot package manifest still needs a workspace.

Every target of such a build has a process of its own, because hashing the
sources and products of all of them takes more fuel than one process has.
The first target that fails ends the build with its status. A runtime trap
is silent, so lyren then reports `Stopped while building //PKG:ID`.

## Inspect a manifest

From the repository root on Linux x86-64, run these commands in order.
The last line reads the repository's last first-boot root manifest, kept
as test data. Substitute another first-boot manifest to check one package.

```
set -e
work=$(mktemp -d)
seed=lyren/bootstrap/b0/mlir/linux0.static
"$seed" < lyren/bootstrap/c0/core/compiler.b0 > "$work/c0"
chmod 700 "$work/c0"
cat lyren/build/manifest.lyr lyren/build/config.lyr lyren/build/config_entry.lyr \
  > "$work/config.lyr"
"$work/c0" < "$work/config.lyr" > "$work/config.b0"
"$seed" < "$work/config.b0" > "$work/config"
chmod 700 "$work/config"
"$work/config" < tests/compiler/workspace/data/root.txt
```

The [schema](manifest.lyr) and [reader](config.lyr) validate all declarations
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
| C12 | An ordinary module exports no `package` or `workspace` |
| C13 | An ordinary module exports more than one root |
| C14 | The root of an ordinary module reaches stream I/O |

A workspace command reads its uncached member manifests with one
[batch reader](manifests_entry.lyr) process. Each input frame is a
manifest's decimal byte count, LF and contents. Each reply is that
manifest's records followed by an empty line. A rejected manifest ends
the output with the same diagnostic as the single reader.

## Plan targets

The [planner](plan.md) resolves labels, edges and paths without file
access. `lyren plan` prints one row per target of the workspace or package,
dependencies first, and builds nothing. Planner errors are E1 to E8.

## Build a binary

Append a tab and a profile name to the requested label before LF.
The planner then emits one line selecting a backend followed by its
ordinary source plan. In this repository, dev selects B for B0 and release
selects E for Linux x86-64 ELF. Neither implies optimization. New projects
use N for host selection. The CLI resolves N to E or M (Darwin arm64)
before a build or task runs.

For B and E, compile [the C0 core](../bootstrap/c0/core/),
[the Linux emitter](../compiler/backends/native/linux_x64.lyr) and
[build_entry.lyr](build_entry.lyr) in that order, with LF between files.
Feed this driver the selector line and the contents of
each planned source file separated by LF. Use only files from the member
directories. The workspace test supplies these from a fixed source set.
Use the workspace CLI below for library linkage and file access.

The [native workspace replay](../../tests/compiler/workspace/build.lyr)
rebuilds the checked-in compiler from the root and member configurations.
It executes the dev and release formatters and compares their output and
entire ELF files.

## Tasks

In a first-boot root manifest, project task and action from
env.workspace.schema. A task has one action and an optional deps list
of task bindings.
Supported actions are action.group, action.lint, action.build (target
and profile), action.test (target), and action.exec (argv).
Only action.exec accepts an external argument vector. Its first item
names a program. Each subsequent quoted string is a single argument,
including embedded spaces. There is no interpolation or implicit shell.
A lint task can name a [repository rule](../lint/README.md) from `.x` in `rule`.

For an execution plan compile command_names.lyr, manifest.lyr, config.lyr
and tasks.lyr in that order. Supply the task name, or nothing for a list,
LF and the root manifest. A first pass detects cycles (C10). A second one
emits each task once, dependencies first, as tab-separated name, action
and arguments. Empty arguments are significant.

A typed root lists its tasks in its [workspace](../std/build/#workspaces)
value instead. Only the listed tasks are commands, and each task names
the tasks it waits for in order. The driver passes the task rows that the
module published, starting with the LF that ends its graph rows, in place
of the manifest. `lyren tasks`, `--explain` and `--dry-run` print the same
bytes as for a manifest that declares the same tasks in the same order.
Its tool pins select executables exactly as a manifest's `tool`
declarations do.

Each member of a typed root can list tasks of its own. `lyren tasks` names
them `MEMBER#TASK` after the root's tasks, and `lyren run app#test` runs one
of them. `lyren run -r test` selects `test` in every member that lists it,
in member order, as one plan in which a shared step runs once. The plan
of every step is checked before the first runs, so an unknown task or
an invalid target fails the command before any action. A task can wait
for a task of another list, such as a root `ci` for `app#check`, when
exactly one list holds that value. Every task runs in the workspace root.
A name that no list holds is a mistake on the command line, so its reply
gives no place in the configuration. It suggests the closest task, or
`lyren plan` for `lyren run plan`.

## Run lyren

For single-file `lyren check FILE` and `lyren build FILE > ELF`, follow the
standalone [Linux x86-64](native.md) or [Apple silicon](native_darwin.md)
replay. Both use native Lyren after the seed and emit Linux x86-64 ELF.
The Mac replay includes a separate native path to arm64 Mach-O objects.

### Native workspace driver

Build the package on [Linux x86-64](../../.x/checks.md) or
[Apple silicon](native_darwin.md#workspace-integration). Add the directory
containing the `lyren` symlink to PATH and keep its `workspace-tools` directory
beside it. The driver links the platform process imports and CLI sources
together. It cannot be built as an ordinary S0 binary target.

At the repository root, `./x` lists tasks and `./x check` runs the check
group. The root `.config.lyr` lists every command in its workspace value.
Evaluating the module does not run those tasks. `lyren run NAME` visits each
task that NAME waits for from left to right before running the task's own
action. It visits a shared dependency once. A group only waits for its
dependencies.

Use `./x check --explain` to see each step and its direct dependencies
without running any actions. For example, `smoke` waits for `stage`.
Even though `check` also lists `stage`, it runs only once. For scripts,
`./x check --dry-run` prints tab-separated rows. The [launcher](../../x.sh)
delegates to `lyren tasks` and `lyren run`. The [Linux replay guide](../../.x/checks.md)
also compares the compiler image with the seed.

The nearest enclosing workspace owns the working directory. Inspect task
plans before running unfamiliar projects. An explicit action.exec grants
the program ordinary local process permissions. Failure stops the plan.
The fmt command prints formatted text to standard output: S0 by default,
the next dialect with [--next](../fmt/README.md).

The driver launches native tools from its own directory. Rebuild the
package after editing the tools. Keep the executables and their `.id`
files together in a trusted location. Each profile writes under
`.work/PROFILE`. The local cache compares the plan, emitter, source and
output contents before reuse.
For workspace builds it also includes the interface
linker and its complete input, with metadata and a byte count per source.
The task runner keeps the validated plans for one invocation. It reads
sources and outputs when each action runs, including after an exec task.

Planning has its own cache. Each plan is stored in `.work/.config/plan.*`
with a stamp over the planner, the request and the graph, and is
published with the manifest entries only when the command succeeds. A
command reuses a stored plan without running the planner only when every
manifest came from its cache entry. Any edit to a tracked manifest plans
again, even one that keeps the rows, and the actions can still be reused.
`lyren pkg` and `--frozen` lock checks always run the planner.

A successful lint task records one digest per input in `.work/lint.key`.
Each digest covers the lint tool, path and file contents. The next run
reads every file and checks changed entries again. Missing or unwritable
cache files are harmless. Standalone `lyren lint` always runs the linter.
A task with a rule keeps its own digests, which cover the rule program.

Use wasm1 for a core module with env.read and env.write imports and a run
export. The llvm_ir profile emits textual IR without invoking LLVM.

### Generate API documentation

`lyren docs FILE` writes an HTML page from the `///` comments above
top-level declarations without compiling the file. See
[API documentation](docs.md) for the comment format and limits.

## Check type families and overloaded clauses

```
lyren check tests/dependent/identity.lyr
lyren types tests/dependent/proof.lyr
lyren check tests/dependent/overloads.lyr
lyren --ai check tests/dependent/reject/argument.lyr
```

The last command reports E37 at the argument `false`. The CLI and LSP
[select a grammar](../compiler/dependent/#selecting-a-grammar) before
checking. Use `lyren check --dependent FILE` to force dependent checking of a
fragment without a marker. Use plain `lyren check .config.lyr` for manifests.
Neither source checker executes the file.

For an executable, the workspace driver selects the same grammar after
linking the sources. On a cache miss it checks every dependent declaration,
then [specializes main](../compiler/dependent/specialize.md) to S0 before
invoking the selected backend. The executable cache key covers the scanner
and specializer together. Library exports and test suites retain their
own input formats.

Try `lyren exec tests/dependent/specialize/partial.lyr` for a silent identity
program. The [examples](../compiler/dependent/polymorphism.md) run the same
way. The entry point has type `u32 -> u32`. A checked fragment without
an entry point gives E45 on execution. Workspace interface validation
can reject a missing root earlier with E26. E46 reports an unsupported
entry type. Build offsets refer to the linked unit, with one newline
between files. A failed check leaves the last successful build intact.

## Package lyren with a native checker

Both builders install `lyren-check` beside the driver and pin its SHA-256
digest in [lyren-tools](native/tools/). For an S0 source check, lyren verifies
the directory and file metadata before asking the helper to verify and
launch the checker. Keep the installation and its ancestors trusted and
stable throughout use. Neither the project nor PATH can supply a missing
checker. Manifest and dependent checks use separate filters.

The checker receives the source on stdin in an empty environment. Success
means exit 0 and empty output. A rejection is exit 1 with a single
`E<code>@<offset>` line on stdout. A mismatch, unexpected stderr, trap
or malformed reply fails the command. The [offline checks](tests/check.lyr)
verify human and JSON diagnostics against fixed expectations and repeat
the failure cases with a decoy on PATH.

## Native binaries in new projects

Run `lyren new` to choose a name and template. The default `app` includes
cross-compilation profiles. Choose `minimal` for a native development
profile, the same example and tests. Both support `lyren run check`.

The minimal template writes a [typed workspace](../std/build/#workspaces).
Its root `.config.lyr` and `app/.config.lyr` are ordinary modules of
env.std.build, and the root's value lists the tasks `check`, `lint`,
`build` and `test`. `lyren run check --explain` prints the same plan for
both templates. The app template still writes manifests.

For scripts use `lyren new demo` or `lyren new demo --template minimal`.
Use `lyren init demo` in an existing
directory. Both commands create `app/main.lyr` for `//app:main` and refuse
to overwrite existing files. From the project directory, run

~~~
lyren build //app:main
.work/dev/app/main
lyren test //app:main
lyren test tests/example.lyr
lyren run check
~~~

The program prints `Hello, demo!`. A build without `--profile` uses the
workspace's `dev` binding. Existing manifests retain their declared
backends. New manifests use the following binding for both direct builds
and the generated build task.

~~~lyren
let dev : profile = (
  backend = backend.native,
)
~~~

| Generated profile | Binary output under `.work/PROFILE/app/` |
| --- | --- |
| `dev`, `release` | `main` for the build host, selected on each invocation |
| `darwin_arm64` | `main` as arm64 Mach-O on Darwin arm64 |
| `linux_x64` | Standalone Linux x86-64 ELF `main`, including cross-builds |
| `b0` | `main.b0` for native lowering |
| `wasm1`, `wasip1`, `wasip2`, `wasip3` | `main.wasm` with the selected profile |

See [WebAssembly profiles](wasm.md#webassembly-profiles) for adapter selection.

`backend.native` supports Darwin arm64 and Linux x86-64. Other hosts
fail during planning. To request bytecode explicitly, run
`lyren build //app:main --profile b0`. With native dev, `lyren test //app:main`
builds and executes `.work/dev/app/main` from the workspace root with
empty stdin and no arguments. A failed build stops before execution.
The Lyren repository keeps its explicit `backend.b0` dev profile and
lowers binaries and suites to native code before execution. Use a B0
profile when building a library.

On Darwin arm64, C0 emits B0 in memory. The standalone
`lyren/compiler/backends/native/darwin_arm64.lyr` unit reads it and emits a
relocatable arm64 Mach-O object defining `_main`. The CLI writes `main.o`,
and the [tool helper](native/tools/) links it with `/usr/bin/ld`, or the
linker that `LYREN_LD` names by absolute path, for arm64
and macOS 13.0 against libSystem in the SDK that `xcrun` reports. This
requires Apple's command line tools. The helper checks that `main.o`
is an arm64 relocatable object and `main.link` an arm64 executable, then
replaces `main`. A failed check leaves the previous `main` in place.
The product's key includes the active SDK path and the linker's path. A
build with the same inputs, SDK and linker reuses `main`, and selecting
another SDK or linker relinks it. An in-place update of either keeps its
path, so remove `main` to relink after one.
An incompatible Darwin host, missing SDK, compiler error or link failure
stops the build without substituting bytecode.

## Local toolchains

Import `tool` explicitly in the workspace root. Each binding names a
program and pins one exact version. Package editions remain independent.
A [typed root](../std/build/#workspaces) lists the same pins as values,
such as `[tool (name := "cc", version := "2.1-rc3")]`, and they work as
described below.

~~~lyren
let env.workspace.schema.(workspace, tool, task, action)

let demo : workspace = (
  extension = "lyr",
  repository = "local/demo",
)

let lyren : tool = (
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

Use an absolute `LYREN_HOME` pointing to a trusted, user-owned directory
outside the project. The layout for the example is
`LYREN_HOME/tools/cc/2.1-rc3/bin/cc` and, for an external driver,
`LYREN_HOME/tools/lyren/s0_7/bin/lyren`. Directory names can contain spaces.
Colons and control characters in `LYREN_HOME` are invalid. On Unix, the
store directories and named programs must belong to the current user
and must not be group- or world-writable. Use real directories and
nonempty, executable regular files. Symlinks in the store are refused.
Trust the entire contents of each selected bin directory.

Use lowercase ASCII letters and digits in a version, with single dots,
hyphens or underscores between nonempty parts. An empty value, a path,
a range or a wildcard is invalid. No tag is expanded. A tool name is a
manifest identifier. Duplicate names, missing fields, undeclared schema
types and tool declarations in member packages fail manifest validation.

* `lyren toolchain list` lists the bundled image and usable local executables
  in name and version order, even outside a workspace.
* `lyren toolchain show` prints the nearest workspace manifest path and one
  tab-separated name, version and location or status per declaration.
  Missing and unusable tools are visible.
* `lyren toolchain verify` checks every pin without executing any tool.
  Success is silent. An unavailable pin gives a nonzero status.

The bundled compiler provides exactly `lyren s0_7`. A matching local
executable takes precedence. If its version directory exists but is
incomplete or unsafe, selection stops. With no `LYREN_HOME` only the bundled
image is available. Other versions always require the exact local
executable. An unpinned workspace keeps its current driver and PATH.
Verification checks the layout and file permissions. It cannot attest to
the contents of a local executable or guarantee that the OS can run it.

Run `lyren run report` from the example workspace or a subdirectory.
Each invocation discovers the nearest enclosing workspace, walking past
package manifests. Selection runs before `tasks`, `run` (including dry
runs), `build`, workspace `test`, workspace `lint` and `pkg`. A missing
pin stops the command before any task, build or lockfile write. A selected
external lyren receives the original arguments, working directory, streams
and child PATH. Its exit status is preserved. File-only commands,
help and toolchain inspection remain available for troubleshooting.

Selected bin directories precede the inherited PATH in declaration order
for task and adapter processes. Bare program names that match a binding
use the selected executable directly, including the bundled lyren. Explicit
paths remain explicit. Arguments are passed literally. There are no
downloads, shell hooks, implicit project scripts or changes to the parent
shell. Changing directories alone executes nothing. Only the next lyren
invocation reads the new workspace.

### Replay the native workspace

On Linux x86-64 the [workspace suite](tests/workspace.lyr) builds the driver,
then starts the [LSP client](../../tests/compiler/lsp/main.lyr) and the
[toolchain replay](../../tests/compiler/tools/). Both exercise the installed
commands in fresh directories. The probe checks argument boundaries, selected
versions, PATH order and the bytes a child receives on stdin.

The [toolchain replay](../../tests/compiler/tools/) also runs on Apple silicon.

### Measure the workspace check

Use a disposable copy of the repository without `.work`. Keep the native
CLI outside it and use the same executable for all three runs. Time
`lyren run check` twice, recording elapsed time and maximum RSS. Compare
stdout and all three B0 files between runs. The second run should report
three hits and still execute the example and both suites.

In `lyren/bootstrap/c0/core/lexer.lyr`, change `hi * 65536` to
`65536 * hi` in `word`. Run the check again. This same-length edit should
change the compiler image while preserving stdout and both other images.
Only `//bootstrap:compiler` should rebuild.

## A linker of a profile

A profile whose backend is `linux_x64 ()` uses the built-in standalone ELF
emitter. The `linker` field replaces the native lowering and the final
link with a program of the project:

```lyren
let link   := ["lyren", "exec", "native driver.lyr"]

let custom := profile (name := "custom", backend := linux_x64 (linker := link))

let {public} demo := workspace (
  members  := [member (name := "app", path := "app")],
  tools    := [tool (name := "lyren", version := "s0_7")],
  profiles := [custom],
)
```

For this example, concatenate [linux_x64.lyr](../compiler/backends/native/linux_x64.lyr)
and [lower_entry.lyr](../compiler/backends/native/lower_entry.lyr) with a newline
between them into `native driver.lyr` at the workspace root. Run
`lyren build //app:main --profile custom` in a scaffolded project.

The list is the program and its arguments. The CLI runs it like the `run`
action of a task: in the workspace root with ordinary process permissions,
with the root's tool pins, and with spaces and empty arguments preserved.
There is no implicit shell, interpolation, added filename or automatic
linker discovery.

The program reads one compiled B0 v1 image on stdin and writes one
little-endian x86-64 ELF64 `ET_EXEC` to stdout. Send diagnostics to
stderr. The CLI checks the header, program table bounds and a nonempty
file-backed executable load segment. These checks cannot establish that
the result runs correctly or is free of runtime dependencies. This
protocol excludes PIE, relocatable objects, libraries, suites and other
backends. The planner hands the command only to the CLI's extended plan.

The program runs on every build. A launch error, nonzero status or rejected
output stops publication before the CLI writes the executable or cache key.
The [focused replay](tests/linker.lyr) runs in the native Linux x86-64 WASI
test driver. First [build the report driver](../../.x/checks.md)
from the repository root through the `probes pack` step. In that same Bash
session, use the staged driver and a fresh private directory.

~~~bash
cat "$n"/{process,host_process,report_process}.lyr lyren/build/native/records.lyr \
  .x/native_host.lyr .x/test_shell.lyr lyren/build/tests/linker.lyr .x/wasi_tests.lyr |
  "$work/bind" | "$work/link" > "$work/wasi"
chmod 700 "$work/wasi"
"$work/wasi" "$work/lyren" "$(mktemp -d)" --linker-only
~~~

The probe passes the linker input straight to `workspace-tools/lower`
and appends a marker to its output.
Use `--native-only` with a fresh directory to exercise a new project's
executable, task, native tests, explicit profile, B0 and Wasm builds.
Both focused modes run offline. This LRP4 test driver currently requires
Linux, so the Darwin-specific assertions remain untested here.

## WebAssembly profiles

See [WebAssembly targets](wasm.md) for the available profiles, component
adapters and per-profile feature switches.

## Check and run the next dialect

`lyren check --next FILE` and `lyren exec --next FILE` take a source of the
next dialect. See [their results and exit statuses](next.md).

## Local packages and frozen builds

See [Packages and public names](packages.md) for dependency resolution,
lock verification and a two-package example.

## CLI diagnostics

Run `lyren help check` or `lyren check --help` for command usage.
By default a source diagnostic includes a path, a one-based line and
byte column, a code, a source excerpt, a caret and a suggested fix.
Use `lyren --ai check FILE` or `lyren --ai lint FILE` for one JSON object per
diagnostic on stderr. The exit status records failure in both modes. It
is 1 except for [next-dialect sources](next.md).
Program bytes, formatted source, task plans and help stay on stdout.

Located records carry severity, code, path, line, column, offset and message.
Dependent diagnostics also carry a hint. E37 and E38 include the expected
and inferred types in the message. The byte offset is zero-based. Excerpts
show up to 144 bytes and use a question mark for non-ASCII input.
For E19 the caret points at the unresolved identifier, even when the
compiler reports the next token. Lint displays up to 200 findings per file
and reports truncation. Workspace build positions refer to the concatenated
target source. Type errors in generated test code refer to the expanded
suite. Host failures without a source location carry the CLI code. A
source that lyren cannot read is one of them, and its message names the path.

Build the renderer in this order.

1. [common.lyr](../lsp/common.lyr) reads packets, escapes JSON and supplies
   the dependent messages shared with the editor.
2. [messages.lyr](messages.lyr) maps compiler, configuration, lint and test
   codes to titles and hints.
3. [diagnostics.lyr](diagnostics.lyr) locates the source span and renders
   the message and any type details as text or JSON.

The renderer reads H or J followed by path, source and diagnostic packets. Each
packet begins with its byte count as a little-endian u32.

## Workspace suites

Declare a suite with `suite` in a package module, as the
[standard library](../std/.config.lyr) does, or import suite from
env.workspace.schema in a first-boot manifest. Give the suite a source
file containing an env.test block and ordinary library dependencies.
Run lyren test //std:spec for a working example. The test
runtime, suite translator, resolved dependencies and source all contribute
to the cache key. A binary cannot depend on a suite. With native dev,
label suites use the same output paths as binaries. File suites such as
`lyren test tests/example.lyr` and the generated test task compile under
`.work/dev/.suites/`. Outside a workspace, lyren lowers the file suite to a
temporary native program. Either way the suite's [report](../test/)
goes to stdout and names each failed expectation by file, line and
column. A failed case makes lyren exit with status 1. Set `LYREN_TEST_CASE`
to run only the cases whose titles contain its text.

## Library exports and aliases

[Declare a public interface](packages.md#library-exports-and-aliases)
and [inspect the resulting library](packages.md#inspect-a-standalone-artifact).

## Embedded tool archive

The [archive replay](../../tests/compiler/archive/runner.lyr) tests the
[encoder](pack.lyr) and an independent
[decoder](../../tests/compiler/archive/expand.lyr). The installed driver reads no
archive. Its filters are already native.

The [test catalog](../../tests/compiler/archive/catalog.lyr) starts with
`4c 52 41 07`. Tags 20 through 155 encode constants 0 through 135.
Tag 156 encodes consecutive zero-operand instructions 17 and 3.
Tag 157 encodes 256. Tags 158 and 159 use the next byte plus 16 as
the forward distance for an unconditional or conditional jump.
Tags 160 through 191 encode a constant followed by a
call to record 4. Tags 192 through 223 do the same for record 65.
The low five bits select a byte offset in steps of four from 0 to 124.
The pair still counts as two instructions and either can be a branch
target. Tags 224 and 225 encode the respective calls alone.
The next 15 tags encode forward jumps of 1 through 15 records
relative to the current instruction. The last 15 do the same for
conditional jumps. Longer jumps keep their 16-bit absolute target.

The catalog covers the shared filters, Darwin lowerer and Linux
driver. Each entry contains two little-endian u32 values for payload
length and instruction count, two 32-byte SHA-256 digests for the source
key and expanded image, then the payload. Only the driver has an 84-byte
LRP4 prefix. The replay verifies the expanded bytes and cached handles,
rejects malformed input and enforces a 416 KiB limit on the catalog.

See the [native workspace regression suite](tests/).
