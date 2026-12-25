# Workspace configuration

The root [.config.lyr](../../.config.lyr) is an ordinary module of
[env.std.build](../std/build/#workspaces). Its workspace value lists the
members, the named build profiles and the tasks. Each package has a
.config.lyr beside its sources.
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
reads two libraries. Its module also names libraries of the
[std packages](../std/) with `external`. Without those it reads:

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

For a larger example, [this package](.config.lyr) builds its task reader
and its help text from one [list of commands](command_names.lyr). Its
interfaces binary depends on the [two forms of a unit](interfaces/modules.lyr),
on what a command for [one file](interfaces/single.lyr) and [its
places](interfaces/places.lyr) need, on [what all of them read
alike](interfaces/scan.lyr) and on [its input
reader](interfaces/input.lyr). Each file imports the names that it uses. The
reader marks with `{super}` what the parent module and its other children
import. Its unmarked helpers stay private to the reader. A file can import from
the libraries that its target depends on, and [binding
scopes](packages.md#scopes) control which of their names.

Run `./x build //driver:interfaces` from the repository root to check the
boundary. Run `"$(cat .work/boot-path)" pkg list` to inspect the targets
and direct dependencies of every package.

## How lyren reads a configuration

The [configuration evaluator](../compiler/build/#in-the-workspace-driver)
compiles each `.config.lyr`, finds the one `{public}` value that is a package
or a workspace and runs the module to print its rows. The planner reads
those rows. A workspace root lists its members, profiles and tasks as values,
so reading it shows every task that lyren can run and the order of its steps.
The modules of members without cached rows are evaluated side by side, one for
each processor. The rows keep the order of the members, and an error is the one
of the first member that fails.

A module with no workspace above it is a standalone package: the one member,
named `package` at `.`, of a root in its own directory. Its labels are
`//package:TARGET` wherever the directory is. That root has no pins and the
native `dev` and `release` profiles. `lyren build` without a label builds
every binary of the workspace or package in graph order with `dev`. Each one
uses the plan, key and product of its own label, so a later labeled request
reuses them.

Every target of such a build has a process of its own, because hashing the
sources and products of all of them can take more fuel than one process has.
`lyren build --jobs N` builds up to N of them at a time, from 1 to 64. The
default is the number of processors, as for
[several tests](../test/README.md#several-targets). lyren plans all targets
before it builds the first one. The report of each target is written whole and
in graph order, so N never changes it.

The first target in that order that fails ends the build with status 1. No
other target starts after a failure, but lyren waits for those that are being
built. After a trap, such as `lyren: Out of fuel`, lyren adds
`Stopped while building //PKG:ID`.

A mistake in the text of a module is an ordinary compiler diagnostic at its
place, and so are C12 to C14. The values are checked when the module runs,
so the other codes point at its first byte.

| Diagnostic | Meaning |
| --- | --- |
| C1 | A request names an unknown architecture |
| C4 | A profile names an unknown WebAssembly proposal |
| C5 | Invalid name, path, label, version or program |
| C6 | A list holds the same name twice |
| C8 | A value uses a library, task or profile that is not listed |
| C12 | The module exports no `package` or `workspace` |
| C13 | The module exports more than one root |
| C14 | The root of the module reaches stream I/O |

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

For B, compile the contents of each planned source file, separated by LF,
with [the C0 core](../bootstrap/c0/core/). For E, lower that image with the
[compact lowerer](../compiler/backends/native/README.md#compact-linux-programs).
Use only files from the member directories. The workspace test supplies these
from a fixed source set. Use the workspace CLI below for library linkage and
file access.

The [native workspace replay](../../tests/compiler/workspace/build.lyr)
rebuilds the checked-in compiler from the root and member configurations.
It executes the dev and release formatters, made by the ordinary and the
compact lowerer, and compares their output.

### Limits of a target

lyren compiles with the packaged `c0_wide`, C0 with
[room for more source](../bootstrap/c0/core/README.md#units-with-more-tokens). A
library goes through the `library` filter, which has the same limits. A target
is one unit: its own source, those of its dependencies and, for a suite, the
test runtime.

| Limit of a target | Past it |
| --- | --- |
| 1,000,000 bytes of sources with their comments | A message without a place, or `T1` for a file suite |
| 655,359 bytes without comments on lines of their own and spare blanks | `E1` |
| 163,838 tokens | `E5` |
| 260,000 instructions before C0 removes unreachable code | `E6` |
| 65,536 instructions of the image, for LLVM, WebAssembly and `lyren profile` | A message with their number |

lyren drops those comments only from a unit above 655,359 bytes. The place of a
diagnostic then refers to the shorter lines.

`lyren build`, `lyren test`, `lyren exec` and `lyren profile` share these
limits. `lyren check` and `lyren types` read the unit of
[one file](packages.md#one-file) with those of C0, so up to 655,359 bytes with
all comments. The [templates](templates/) and the
[configuration](../compiler/build/) have the limits of the plain C0: 122,879
bytes, 33,097 tokens and 51,136 instructions. The
[limit checks](tests/limits.lyr) build a target on both sides of each limit.

## Tasks

A workspace lists its [tasks](../std/build/#workspaces) as values. A task has
a name, an action and the tasks that it waits for, in order. Its action is
`group`, `lint`, `lint_rule`, `build`, `test` or `run`. Only `run` starts a
program of the project. The first item of its list names the program, and
each other one is a single argument, including embedded spaces. There is no
interpolation or implicit shell. A `lint_rule` runs a [repository
rule](../lint/README.md) from `.x` on the files that Git tracks.

Only the listed tasks are commands. The [task reader](tasks.lyr) plans them
from the task rows of the evaluated root. To try it, compile
command_names.lyr and tasks.lyr in that order. Supply the task name, or
nothing for a list, then LF and what the root prints from its first empty
line on. It prints each task once, dependencies first, as tab-separated
name, action and arguments. Empty arguments are significant.

Each member of a workspace can list tasks of its own. `lyren tasks` names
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
Evaluating the module does not run those tasks. `lyren run NAME` plans each
task that NAME waits for from left to right, then the task's own action. Each
is one step of the plan, also when several tasks wait for it. A group only
waits for its dependencies.

The steps run side by side, up to `--jobs N` at a time, from 1 to 64. The
default is the number of processors, as for
[several tests](../test/README.md#several-targets). A step starts when the tasks
that its own task waits for have finished. Some steps wait for more, whether or
not a task names the other step.

| Step | Also waits for |
| --- | --- |
| lint | the last `exec` before it |
| build | the last `exec` and the tests before it |
| test | the last `exec` and the builds before it |
| `exec` | every step before it. It runs alone, on lyren's own streams |

Two steps with the same action wait for each other as well. The report of each
step is written whole and in the order of the plan, so N never changes it. A
line `Run  NAME` names the step whose report comes next.

Use `./x check --explain` to see each step and its direct dependencies
without running any actions. For example, `smoke` waits for `stage`.
Even though `check` also lists `stage`, it runs only once. For scripts,
`./x check --dry-run` prints tab-separated rows. The [launcher](../../x.sh)
delegates to `lyren tasks` and `lyren run`. The [Linux replay guide](../../.x/checks.md)
also compares the compiler image with the seed.

The nearest enclosing workspace owns the working directory. Inspect task
plans before running unfamiliar projects. A `run` action grants the
program ordinary local process permissions. The first step of the plan that
fails ends it with status 1. After a failure only steps before it in the plan
still start, so N does not change which failure is reported. lyren waits for
those after it that already run, but they are not in the report.
The fmt command prints formatted text to standard output: S0 by default,
the next dialect with [--next](../fmt/README.md). With `--write` it lays files
out in place, and `--check` fails if one would change.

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
published with the rows of the modules only when the command succeeds. A
command reuses a stored plan without running the planner only when the rows
of every module came from the cache. Any edit to a `.config.lyr` plans
again, even one that keeps the rows, and the actions can still be reused.
All plans that a command has to make come from [one run](plan.md#plan-a-build)
of the planner. `lyren pkg` and `--frozen` lock checks always run the planner.

A successful lint task records one digest per input in `.work/lint.key`,
behind one for the lint tool.
Each digest covers the lint tool, path and file contents. The next run
reads every file and checks changed entries again. Missing or unwritable
cache files are harmless. Standalone `lyren lint` always runs the linter.

A task with a rule keeps [its own digests](../lint/README.md#cache), which cover
the rule program and the objects of the files in Git. Every lint task divides the
files that it has to check into [groups](../lint/README.md#trust-and-limits), each
in a process of its own. These processes and the steps beside them share the N of
`--jobs`.

Use wasm1 for a core module with env.read and env.write imports and a run
export. The llvm_ir profile emits textual IR without invoking LLVM.

### Budget of the cache

What lyren keeps below `.work` may take 512 MiB. The [`cache` of a
workspace](../std/build/README.md#workspaces) states another budget, and
`--cache SIZE` before the command one for a single `build`, `run` or `test`:

```sh
lyren --cache 64MiB build
```

SIZE is a number of at most nine digits and `KiB`, `MiB` or `GiB`. If the files
take more, lyren deletes some of them after the command has succeeded and
reports ` Evicted  3 entries  5 KiB`, or `{"evicted":3,"kib":5}` under `--ai`.
What was not used for the longest time goes first, then what is larger. These
can go:

- a product with its key, once no target of the workspace has its name;
- the rows of a package that the workspace no longer lists;
- stored plans, the digests of a lint rule, and the programs of file suites and
  of `--linked`.

Products of present targets, rows of present modules and files that lyren did not
make always stay, even over the budget. A budget of 0 lets the rows go too and
leaves only the products. Evicted files are made again when a command needs them,
with the same bytes.

`.work/.config/use.log` lists what the commands used, the latest last. A command
looks at the sizes only if it adds something to that list, has another budget or
runs with `--linked`. So a warm build costs nothing more, and a product that has
grown counts from the next look on.

Nothing is deleted while another command runs in the workspace. Each command holds
a shared lock on the directory that has `.work`, and only one that gets the
exclusive lock deletes anything. What was left goes with the next one. If `.work`
is a symbolic link, the lock is on the directory of its owner, so the owner deletes
nothing meanwhile, and nothing goes through the link.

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
fragment without a marker. Use plain `lyren check .config.lyr` for a configuration.
Neither source checker executes the file.

For an executable, the workspace driver selects the same grammar after
linking the sources. On a cache miss it checks every dependent declaration,
then [specializes main](../compiler/dependent/specialize.md) to S0 before
invoking the selected backend. The executable cache key covers the scanner
and specializer together. Libraries and test suites retain their own input
formats.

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
checker. Configuration and dependent checks use separate filters.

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

Both templates write a [workspace](../std/build/#workspaces) in the root
`.config.lyr` and a package in `app/.config.lyr`. The workspace lists the
tasks `check`, `lint`, `build` and `test`, and `lyren run check --explain`
prints the same plan for both templates.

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
workspace's `dev` profile. The generated build task names the same value.

~~~lyren
let dev := profile (name := "dev", backend := native)
~~~

| Generated profile | Binary output under `.work/PROFILE/app/` |
| --- | --- |
| `dev`, `release` | `main` for the build host, selected on each invocation |
| `darwin_arm64` | `main` as arm64 Mach-O on Darwin arm64 |
| `linux_x64` | Standalone Linux x86-64 ELF `main`, including cross-builds |
| `b0` | `main.b0` for native lowering |
| `wasm1`, `wasip1`, `wasip2`, `wasip3` | `main.wasm` with the selected profile |

See [WebAssembly profiles](wasm.md#webassembly-profiles) for adapter selection.

`native` supports Darwin arm64 and Linux x86-64. Other hosts
fail during planning. To request bytecode explicitly, run
`lyren build //app:main --profile b0`. With native dev, `lyren test //app:main`
builds and executes `.work/dev/app/main` from the workspace root with
empty stdin and no arguments. A failed build stops before execution.
Each new program gets a file of its own, which then takes the place of the
earlier one. So a program may still run while its target is built again. It
keeps the file that it was started from.

The Lyren repository keeps its explicit `b0` dev profile and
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

A task that runs `lyren` runs the driver that runs the task. A workspace can
pin exact versions of its other tools. [toolchains.md](toolchains.md)
describes the `tool` values, the store in `LYREN_HOME` and the
`lyren toolchain` commands.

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
stdout and the B0 files between runs. The second run should report `Reused`
for every product and still execute the example and the suites.

In `lyren/bootstrap/c0/core/lexer.lyr`, change `hi * 65536` to
`65536 * hi` in `word`. Run the check again. This same-length edit should
change the images of the compiler and of its suite while preserving stdout and
every other image. Only `//bootstrap:compiler` and `//bootstrap:spec` should
rebuild.

## A linker of a profile

A profile whose backend is `linux_x64 ()` uses the built-in standalone ELF
emitter. The `linker` field replaces the native lowering and the final
link with a program of the project:

```lyren
let link   := ["lyren", "exec", "native driver.lyr"]

let custom := profile (name := "custom", backend := linux_x64 (linker := link))

let {public} demo := workspace (
  members  := [member (name := "app", path := "app")],
  profiles := [custom],
)
```

For this example, let [.x/join.sh](../../.x/join.sh) join `linux_x64.lyr`,
`linux_code.lyr`, `linux_records.lyr`, `linux_segments.lyr` and
`program_entry.lyr` of the [native backend](../compiler/backends/native/) into
`native driver.lyr` at the workspace root. Run
`lyren build //app:main --profile custom` in a scaffolded project.

The list is the program and its arguments. The CLI runs it like the `run`
action of a task: in the workspace root with ordinary process permissions,
with the root's tool pins, and with spaces and empty arguments preserved.
There is no implicit shell, interpolation, added filename or automatic
linker discovery.

The program reads one compiled [B0 image](../bootstrap/b0/) on stdin and writes one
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
bash .x/join.sh lyren/build/native/records.lyr .x/{native_host,test_shell}.lyr \
  lyren/build/tests/linker.lyr .x/wasi_tests.lyr |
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

## Check, run and build the next dialect

`lyren check --next FILE...`, `lyren exec --next FILE...` and
`lyren build --next FILE...` take the files of one next-dialect unit. See
[their results and exit statuses](next.md).

## Local packages and frozen builds

See [Packages and public names](packages.md) for dependency resolution,
lock verification and a two-package example.

## CLI diagnostics

Run `lyren help check` or `lyren check --help` for command usage.
By default a source diagnostic includes a path, a line and a column, a code, a
source excerpt, a caret and a suggested fix. Lines and columns start at one, and
a column counts characters.
Use `lyren --ai check FILE` or `lyren --ai lint FILE` for one JSON object per
diagnostic on stderr. The exit status records failure in both modes. It
is 1 except for [next-dialect sources](next.md).
Program bytes, formatted source, task plans and help stay on stdout.

Located records carry severity, code, path, line, column, offset and message.
Dependent diagnostics also carry a hint. E37 and E38 include the expected
and inferred types in the message. The byte offset is zero-based. An excerpt
shows up to 144 cells of the line. A question mark stands for a byte that is no
UTF-8 and for a character that would change what the terminal shows, such as a
control character or a mark that turns the line around.
For E19 the caret points at the unresolved identifier. Lint displays up to 200
findings per file and reports truncation. Workspace build positions refer to
the concatenated target source. Type errors in generated test code refer to the
expanded suite. Host failures without a source location carry the CLI code. Their
message names a source that lyren cannot read or that a tool stopped on. A tool
without fuel first writes a plain line such as `fmt: Out of fuel`.

Build the renderer in this order.

1. [memory.lyr](memory.lyr) asks for the memory that a large unit with many
   findings needs. With only small units it can stay out.
2. [common.lyr](../lsp/common.lyr) reads packets, escapes JSON and supplies
   the dependent messages shared with the editor.
3. [messages.lyr](messages.lyr) maps compiler, configuration, lint and test
   codes to titles and hints.
4. [utf8.lyr](../std/text/utf8.lyr) and [excerpt.lyr](excerpt.lyr) show the
   line and place the caret below a character, which can take two cells or none.
5. [diagnostics.lyr](diagnostics.lyr) locates the source span and renders
   the message and any type details as text or JSON.

The renderer reads H or J followed by path, source and diagnostic packets. Each
packet begins with its byte count as a little-endian u32.

## Workspace suites

Declare a suite with `suite` in a package module, as the [standard
library](../std/.config.lyr) does. Give the suite a source file containing
an env.test block and ordinary library dependencies. Run lyren test
//std:spec for a working example. The test runtime, suite translator,
resolved dependencies and source all contribute to the cache key. A binary
cannot depend on a suite. With native dev, label suites use the same output
paths as binaries. File suites such as `lyren test tests/example.lyr` and
the generated test task compile under `.work/dev/.suites/`. Outside a
workspace, lyren lowers the file suite to a native program that runs from
memory. `lyren --linked test FILE` runs it from a file in `.work/linked`,
which a profiler or a debugger can open. The option also works for `exec`,
for configurations and on Linux. Either way the suite's [report](../test/)
goes to stdout and names each failed expectation by file, line and column. A
failed case makes lyren exit with status 1. Set `LYREN_TEST_CASE` to run
only the cases whose titles contain its text.

## Public names of a library

[Declare the names](packages.md#public-names-of-a-library) in the source of the
library and [inspect the result](packages.md#inspect-a-standalone-artifact).

## Embedded tool archive

The [archive replay](../../tests/compiler/archive/runner.lyr) tests the
[encoder](pack.lyr) and an independent
[decoder](../../tests/compiler/archive/expand.lyr). The installed driver reads no
archive. Its filters are already native.

The [test catalog](../../tests/compiler/archive/catalog.lyr) starts with
`4c 52 41 09`. The first byte of a payload is the
[memory](../bootstrap/b0/README.md#memory) of the program in MiB, and the
instructions follow. Tags 20 through 155 encode constants 0 through 135.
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
conditional jumps. Longer jumps and all other calls name their target, a
number below 131,072. Two bytes hold one below 65,535. A larger one follows
the bytes `ff ff` as a word.

The catalog covers the shared filters, Darwin lowerer and Linux
driver. Each entry contains two little-endian u32 values for payload
length and instruction count, two 32-byte SHA-256 digests for the source
key and expanded image, then the payload. Only the driver has an 88-byte
LRP4 prefix. The replay verifies the expanded bytes and cached handles,
rejects malformed input and enforces a 512 KiB limit on the catalog.

See the [native workspace regression suite](tests/).
