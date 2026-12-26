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
[env.std.build](../std/build/) and publishes the one `{pub}` value that is
a `package`. The workspace member supplies the package name.
The module imports every name that it uses from the library, and its
imports come first. A name that it does not import is E19.
For example, the [formatter](../fmt/.config.lyr) has one executable, which
reads two libraries. Its module also names libraries of the
[std packages](../std/) with `external`. Without those it reads:

```lyren
let env.std.build.(binary, lib, package)

let table := lib (name := "table")

let align := lib (name := "align", deps := [table])

let {pub} project := package (
  targets := [
    table,
    align,
    binary (name := "fmt", deps := [align]),
  ],
)
```

For a larger example, [this package](.config.lyr) builds its task reader
and its help text from one [list of commands](command_names.lyr). Its
interfaces binary depends on the [two forms of a unit](interfaces/modules.lyr),
on what a command for [one file](interfaces/single.lyr) and [its
places](interfaces/places.lyr) need, on [what all of them read
alike](interfaces/scan.lyr), on [its input reader](interfaces/input.lyr) and on
the [steps of a block](../compiler/README.md#steps-of-a-block), which are no
declarations. Each file imports the names that it uses. The
reader marks with `{super}` what the parent module and its other children
import. Its unmarked helpers stay private to the reader. A file can import from
the libraries that its target depends on, and [binding
scopes](packages.md#scopes) control which of their names.

Run `./x build //driver:interfaces` from the repository root to check the
boundary. Run `"$(cat .work/boot-path)" pkg list` to inspect the targets
and direct dependencies of every package.

## How lyr reads a configuration

The [configuration evaluator](../compiler/build/#in-the-workspace-driver)
compiles each `.config.lyr`, finds the one `{pub}` value that is a package
or a workspace and runs the module to print its rows. The planner reads
those rows. A workspace root lists its members, profiles and tasks as values,
so reading it shows every task that lyr can run and the order of its steps.
The modules of members without cached rows are evaluated side by side, one for
each processor. The rows keep the order of the members, and an error is the one
of the first member that fails.

A module with no workspace above it is a standalone package: the one member,
named `package` at `.`, of a root in its own directory. Its labels are
`//package:TARGET` wherever the directory is. That root has no pins and the
native `dev` and `release` profiles. `lyr build` without a label builds
every binary of the workspace or package in graph order with `dev`. Each one
uses the plan, key and product of its own label, so a later labeled request
reuses them.

Every target of such a build has a process of its own, because hashing the
sources and products of all of them can take more fuel than one process has.
`lyr build --jobs N` builds up to N of them at a time, from 1 to 64. The
default is the number of processors, as for
[several tests](../test/README.md#several-targets).
`lyr build --jobs N --profile NAME` builds them with another profile. lyr plans all targets
before it builds the first one. The report of each target is written whole and
in graph order, so N never changes it.

The first target in that order that fails ends the build with status 1. No
other target starts after a failure, but lyr waits for those that are being
built. After a trap, such as `lyr: Out of fuel after 20 billion steps`, lyr
adds `Stopped while building //PKG:ID`.

A mistake in the text of a module is an ordinary compiler diagnostic at its
place, and so are C12 to C14. The values are checked when the module runs,
so C1 to C8 point at its first byte. C15 to C17 point at the value that the
module was building [when it stopped](../compiler/build/README.md#when-a-program-stops).

| Diagnostic | Meaning |
| --- | --- |
| C1 | A request names an unknown architecture |
| C4 | A profile names an unknown WebAssembly proposal |
| C5 | Invalid name, path, label, version or program, or `optimize` with a backend that has none |
| C6 | A list holds the same name twice |
| C8 | A value uses a library, task or profile that is not listed |
| C12 | The module exports no `package` or `workspace` |
| C13 | The module exports more than one root |
| C14 | The root of the module reaches stream I/O |
| C15 | The module needs more than 1 MiB of memory |
| C16 | The module runs out of fuel, mostly because a function never ends |
| C17 | The module stops, as at a division by zero |

## Plan targets

The [planner](plan.md) resolves labels, edges and paths without file
access. `lyr plan` prints one row per target of the workspace or package,
dependencies first, and builds nothing. What the planner refuses it
[names in one line](plan.md#when-there-is-no-plan).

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

lyr compiles with the packaged `c0_wide`, C0 with
[room for more source](../bootstrap/c0/core/README.md#units-with-more-tokens). A
library goes through the `library` filter, which has the same limits. A target
is one unit: its own source, those of its dependencies and, for a suite, the
test runtime.

| Limit of a target | Past it |
| --- | --- |
| 1,000,000 bytes of sources with their comments | A message without a place, or `T1` for a file suite |
| 327,678 tokens | `E5` |
| 16,384 different names, with those of its locals and labels | `E3` |
| 455,000 instructions before C0 removes unreachable code | `E6` |
| 65,536 instructions of the image, for LLVM, WebAssembly and `lyr profile` | A message with their number |

`lyr build`, `lyr test`, `lyr exec` and `lyr profile` share these
limits. `lyr check` and `lyr types` read the unit of
[one file](packages.md#one-file) with those of C0, so up to 1,310,719 bytes. The [templates](templates/) and the
[configuration](../compiler/build/) have the limits of the plain C0: 122,879
bytes, 33,097 tokens, 4,096 names and 51,136 instructions. The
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

Each member of a workspace can list tasks of its own. `lyr tasks` names
them `MEMBER#TASK` after the root's tasks, and `lyr run app#test` runs one
of them. `lyr run -r test` selects `test` in every member that lists it,
in member order, as one plan in which a shared step runs once. The plan
of every step is checked before the first runs, so an unknown task or
an invalid target fails the command before any action. A task can wait
for a task of another list, such as a root `ci` for `app#check`, when
exactly one list holds that value. Every task runs in the workspace root.
A name that no list holds is a mistake on the command line, so its reply
gives no place in the configuration. It suggests the closest task, or
`lyr plan` for `lyr run plan`.

## Run lyr

For single-file `lyr check FILE` and `lyr build FILE > ELF`, follow the
standalone [Linux x86-64](native.md) or [Apple silicon](native_darwin.md)
replay. Both use native Lyren after the seed and emit Linux x86-64 ELF.
The Mac replay includes a separate native path to arm64 Mach-O objects.

### Native workspace driver

Build the package on [Linux x86-64](../../.x/checks.md) or
[Apple silicon](native_darwin.md#workspace-integration). Add the directory
containing the `lyr` symlink to PATH and keep its `workspace-tools` directory
beside it. The driver links the platform process imports and CLI sources
together. It cannot be built as an ordinary S0 binary target.

At the repository root, `./x` lists tasks and `./x check` runs the check
group. The root `.config.lyr` lists every command in its workspace value.
Evaluating the module does not run those tasks. `lyr run NAME` plans each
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
| `exec` | every step before it. It runs alone, on lyr's own streams |

Two steps with the same action wait for each other as well. The report of each
step is written whole and in the order of the plan, so N never changes it. A
line `Run  NAME` names the step whose report comes next.

Use `./x check --explain` to see each step and its direct dependencies
without running any actions. For example, `smoke` waits for `stage`.
Even though `check` also lists `stage`, it runs only once. For scripts,
`./x check --dry-run` prints tab-separated rows. The [launcher](../../x.sh)
builds [tasks.lyr](../../.x/tasks.lyr) with the driver of the last boot, and that
program delegates to `lyr tasks`, `lyr build` and `lyr run`. The [Linux replay guide](../../.x/checks.md)
also compares the compiler image with the seed.

The nearest enclosing workspace owns the working directory. Inspect task
plans before running unfamiliar projects. A `run` action grants the
program ordinary local process permissions. The first step of the plan that
fails ends it with status 1. After a failure only steps before it in the plan
still start, so N does not change which failure is reported. lyr waits for
those after it that already run, but they are not in the report.
The fmt command prints [formatted text](../fmt/README.md) to standard output, in
the [dialect](next.md#dialects) of the package. `--blocks` writes the sequences of S0 in [blocks](../fmt/blocks.md). With `--write` it lays files
out in place, and `--check` fails if one would change.

The driver launches native tools from its own directory. Rebuild the
package after editing the tools. Keep the executables and their `.id`
files together in a trusted location. Each profile writes under
`.work/PROFILE`. The `.key` beside a product has all that the product depends on:
the plan, the interface linker and its complete input, with metadata and a byte
count per source, and the SHA-256 of each tool, of `lyr` itself and of its helper
`lyr-tools`. So another version of one of them makes the product again. lyr compares all of it before
reuse. A digest of the input would not be enough, since anybody can write
[two sources with one digest](../../tests/next/twins/README.md). The key also has the
digest of the product, which finds a damaged one. While a build replaces a product,
the key is empty and locked. So an interrupted build leaves nothing that counts, and
two builds of one target cannot mix a product with the key of the other.
The task runner keeps the validated plans for one invocation. It reads
sources and outputs when each action runs, including after an exec task.

Planning has its own cache. All plans are stored in `.work/.config/plans.key`,
behind the digests of lyr and of the planner and the whole graph. A command
compares all of that, since two graphs can have one hash, and then looks for the
plan of its request. New plans are published with the rows of the modules only
when the command succeeds, and those of another graph then go. A command reuses
a stored plan without running the planner only when the rows of every module came
from the cache. Any edit to a `.config.lyr` plans again, even one that keeps the
rows, and the actions can still be reused. All plans that a command has to make
come from [one run](plan.md#plan-a-build) of the planner. `lyr pkg` and
`--frozen` lock checks always run the planner.

A successful lint task records the path and the text of each input in
`.work/lint.key`, behind the digests of lyr and of the lint tool. The next run
reads every file, compares it with its entry and checks the changed ones again.
Missing or unwritable cache files are harmless. Standalone `lyr lint` always
runs the linter.

A task with a rule keeps [its own stamp](../lint/README.md#cache), which has
the rule program and the objects of the files in Git. Every lint task divides the
files that it has to check into [groups](../lint/README.md#trust-and-limits), each
in a process of its own. These processes and the steps beside them share the N of
`--jobs`.

Use wasm1 for a core module with env.read and env.write imports and a run
export. The llvm_ir profile emits textual IR without invoking LLVM.

### Budget of the cache

What lyr keeps below `.work` may take 512 MiB. The [`cache` of a
workspace](../std/build/README.md#workspaces) states another budget, and
`--cache SIZE` before the command one for a single `build`, `run` or `test`:

```sh
lyr --cache 64MiB build
```

SIZE is a number of at most nine digits and `KiB`, `MiB` or `GiB`. If the files
take more, lyr deletes some of them after the command has succeeded and
reports ` Evicted  3 entries  5 KiB`, or `{"evicted":3,"kib":5}` under `--ai`.
What was not used for the longest time goes first, then what is larger. These
can go:

- a product with its key, once no target of the workspace has its name;
- the rows of a package that the workspace no longer lists;
- the stamp of a lint rule, and the programs of file suites and of `--linked`.

Products of present targets, rows of present modules and files that lyr did not
make always stay, even over the budget. A budget of 0 lets the rows and the plans
go too and leaves only the products. Evicted files are made again when a command needs them,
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

`lyr docs FILE` writes an HTML page from the `///` comments above
top-level declarations without compiling the file. See
[API documentation](docs.md) for the comment format and limits.

## Check type families and overloaded clauses

```
lyr check tests/dependent/identity.lyr
lyr types tests/dependent/proof.lyr
lyr check tests/dependent/overloads.lyr
lyr --ai check tests/dependent/reject/argument.lyr
```

The last command reports E37 at the argument `false`. The CLI and LSP
[select a grammar](../compiler/dependent/#selecting-a-grammar) before
checking. Use `lyr check --dependent FILE` to force dependent checking of a
fragment without a marker. Use plain `lyr check .config.lyr` for a configuration.
Neither source checker executes the file.

For an executable, the workspace driver selects the same grammar after
linking the sources. On a cache miss it checks every dependent declaration,
then [specializes main](../compiler/dependent/specialize.md) to S0 before
invoking the selected backend. The executable cache key covers the scanner
and specializer together. Libraries and test suites retain their own input
formats.

Try `lyr exec tests/dependent/specialize/partial.lyr` for a silent identity
program. The [examples](../compiler/dependent/polymorphism.md) run the same
way. The entry point has type `u32 -> u32`. A checked fragment without
an entry point gives E45 on execution. Workspace interface validation
can reject a missing root earlier with E26. E46 reports an unsupported
entry type. Build offsets refer to the linked unit, with one newline
between files. A failed check leaves the last successful build intact.

## Package lyr with a native checker

Both builders install `lyr-check` beside the driver and pin its SHA-256
digest in [lyr-tools](native/tools/). For an S0 source check, lyr verifies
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

Run `lyr new` to choose a name and a template. The first two are in the
[full dialect](next.md).

| Template | Content |
| --- | --- |
| `app`, the default | A program, a module `greeting` of its own and a [suite](../std/next/testing.md) for that |
| `minimal` | A program of one file |
| `s0` | A program and a suite in [S0](../.x/spec/s0/README.md), with the profiles below for other machines, WebAssembly and bytecode |

Each template writes a [workspace](../std/build/#workspaces) in the root
`.config.lyr` and a package in `app/.config.lyr`. The workspace lists the
tasks `check`, `lint` and `build`, and `test` where there is a suite.

For scripts use `lyr new demo` or `lyr new demo --template minimal`.
Use `lyr init demo` in an existing
directory. Both commands create `app/main.lyr` for `//app:main` and refuse
to overwrite existing files. From the project directory, run

~~~
lyr exec app/main.lyr
lyr build //app:main
.work/dev/app/main
lyr test //app:main
lyr test tests/greeting.lyr
lyr run check
~~~

The program prints `Hello, demo!`. A build without `--profile` uses the
workspace's `dev` profile. The generated build task names the same value.

~~~lyren
let dev := profile (name := "dev", backend := native)
~~~

The template `s0` has more profiles, since a package in the full dialect has native
products only.

| Profile of `s0` | Binary output under `.work/PROFILE/app/` |
| --- | --- |
| `dev`, `release` | `main` for the build host, selected on each invocation |
| `aarch64_macos` | `main` as arm64 Mach-O on Darwin arm64 |
| `x64_linux` | Standalone Linux x86-64 ELF `main`, including cross-builds |
| `b0` | `main.b0` for native lowering |
| `wasm1`, `wasip1`, `wasip2`, `wasip3` | `main.wasm` with the selected profile |

See [WebAssembly profiles](wasm.md#webassembly-profiles) for adapter selection.
`optimize := true` in a profile for Linux, macOS, WASI Preview 1 or the host
[makes faster programs](../std/build/README.md#backends).

`native` supports Darwin arm64 and Linux x86-64. Other hosts
fail during planning. To request bytecode explicitly, run
`lyr build //app:main --profile b0`. With native dev, `lyr test //app:main`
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

A task that runs `lyr` runs the driver that runs the task. A workspace can
pin exact versions of its other tools. [toolchains.md](toolchains.md)
describes the `tool` values, the store in `LYREN_HOME` and the
`lyr toolchain` commands.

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
`lyr run check` twice, recording elapsed time and maximum RSS. Compare
stdout and the B0 files between runs. The second run should report `Reused`
for every product and still execute the example and the suites.

In `lyren/bootstrap/c0/core/lexer.lyr`, change `hi * 65536` to
`65536 * hi` in `word`. Run the check again. This same-length edit should
change the images of the compiler and of its suite while preserving stdout and
every other image. Only `//bootstrap:compiler` and `//bootstrap:spec` should
rebuild.

## A linker of a profile

A profile whose backend is `x64_linux ()` uses the built-in standalone ELF
emitter. The `linker` field replaces the native lowering and the final
link with a program of the project:

```lyren
let link   := ["lyr", "exec", "native driver.lyr"]

let custom := profile (name := "custom", backend := x64_linux (linker := link))

let {pub} demo := workspace (
  members  := [member (name := "app", path := "app")],
  profiles := [custom],
)
```

For this example, let [.x/join.sh](../../.x/join.sh) join `linux_x64.lyr`,
`linux_code.lyr`, `linux_records.lyr`, `linux_segments.lyr` and
`program_entry.lyr` of the [native backend](../compiler/backends/native/) into
`native driver.lyr` at the workspace root. Run
`lyr build //app:main --profile custom` in a project of the template `s0`.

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
test driver, and tries a profile with `optimize` too. First run `./x boot` from the repository root and set
[`$work`](../../.x/checks.md) to its directory. In that same Bash
session, use the driver of the boot and a fresh private directory.

~~~bash
bash .x/join.sh lyren/build/native/records.lyr .x/{native_host,test_shell}.lyr \
  lyren/build/tests/linker.lyr .x/wasi_tests.lyr |
  "$work/bind" | "$work/link" > "$work/wasi"
chmod 700 "$work/wasi"
"$work/wasi" "$work/lyr" "$(mktemp -d)" --linker-only
~~~

The probe passes the linker input straight to `workspace-tools/lower`
and appends a marker to its output.
Use `--native-only` with a fresh directory to exercise a new project's
executable, task, native tests, explicit profile, B0 and Wasm builds.
Both focused modes run offline. This LRP7 test driver currently requires
Linux, so the Darwin-specific assertions remain untested here.

## WebAssembly profiles

See [WebAssembly targets](wasm.md) for the available profiles, component
adapters and per-profile feature switches.

## Check, run and build the next dialect

`lyr check FILE...`, `lyr exec FILE...` and
`lyr build FILE...` take the files of one next-dialect unit. See
[their results and exit statuses](next.md).

## Local packages and frozen builds

See [Packages and public names](packages.md) for dependency resolution,
lock verification and a two-package example.

## CLI diagnostics

Run `lyr help check` or `lyr check --help` for command usage.
By default a source diagnostic includes a path, a line and a column, a code, a
source excerpt, a caret and a suggested fix. Lines and columns start at one, and
a column counts characters.
Use `lyr --ai check FILE` or `lyr --ai lint FILE` for one JSON object per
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
message names a source that lyr cannot read or that a tool stopped on. If a
target has the source, its label follows, as in
`Missing source file app/core.lyr of //app:core`. A tool without fuel first writes
a plain line with its limit, such as `fmt: Out of fuel after 5 billion steps`.

Build the renderer in this order.

1. [memory.lyr](memory.lyr) asks for the memory that a large unit with many
   findings needs. With only small units it can stay out.
2. [common.lyr](../lsp/common.lyr) reads packets, escapes JSON and supplies
   the dependent messages shared with the editor, and
   [spelling.lyr](../lsp/spelling.lyr) names a character that S0 does not take.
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
an env.test block and ordinary library dependencies. Run lyr test
//std:spec for a working example. The test runtime, suite translator,
resolved dependencies and source all contribute to the cache key. A binary
cannot depend on a suite. With native dev, label suites use the same output
paths as binaries. File suites such as `lyr test tests/example.lyr` and
the test task of the template `s0` compile under `.work/dev/.suites/`. Outside a
workspace, lyr lowers the file suite to a native program that runs from
memory. `lyr --linked test FILE` runs it from a file in `.work/linked`,
which a profiler or a debugger can open. The option also works for `exec`,
for configurations and on Linux. Either way the suite's [report](../test/)
goes to stdout and names each failed expectation by file, line and column. A
failed case makes lyr exit with status 1. Set `LYREN_TEST_CASE` to run
only the cases whose titles contain its text.

## Public names of a library

[Declare the names](packages.md#public-names-of-a-library) in the source of the
library and [inspect the result](packages.md#inspect-a-standalone-artifact).
