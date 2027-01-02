# env.std.build

A `.config.lyr` describes one package or one workspace as data.
[build.lyr](build.lyr) defines the values that it writes down. Each name is an
ordinary type or constructor, and a module imports each one that it uses at
its top. Nothing is in scope without an import. That holds for the words of the
language too: a helper from `bytes` to `lib` needs `let env.s0.mem.(bytes)`, and
the check names the missing line (E67). An unknown field, a missing one or a value
of the wrong type is a check error at its place. The
[comptime host](../../compiler/build/) checks the described value and
publishes it to the build.

## Packages

Save this package in `app/.config.lyr` and the [workspace](#workspaces) in
`.config.lyr` one directory above it. Run `lyr plan` there to see the library
`//app:core` followed by the binary `//app:main`. Planning reads the
configurations without compiling the sources.

```lyren
let env.std.build.(binary, lib, package)

let core := lib (name := "core")

let {pub} project := package (
  targets := [
    core,
    binary (name := "main", deps := [core]),
  ],
)
```

The root is the one `{pub}` value of type `package` or `workspace`. Its
name is immaterial.

To run the member tasks below, give the library and the binary these
sources. The binary imports `twice` from its own package.

`app/core.lyr`

```lyren
let env.core.num.(u32)

let {pub} twice : u32 -> u32 :=
  | value -> value + value
```

`app/main.lyr`

```lyren
let env.package.core.(twice)

let main :=
  | () -> twice 21
```

| Value | Fields | Meaning |
| --- | --- | --- |
| `package` | `targets`, `packages`, `variants`, `dialect`, `axioms` | All targets in the order of the build plan, the nested packages, the [directories of variants](../../build/packages.md#modules) and the [dialect](../../build/commands.md#dialects) of the sources, `full` or `s0` |
| `lib` | `name`, `source`, `deps`, `contracts`, `objects` | Code that other targets join |
| `binary` | `name`, `source`, `deps` | A program |
| `suite` | `name`, `source`, `deps` | A test suite |
| `external` | `package`, `name` | A library of another package |
| `generated` | `name`, `output`, `tool`, `arguments`, `inputs`, `expect` | A [file](../../build/generated.md) that one run of a pinned tool writes |
| `expectation` | `utf8_text`, `raw_bytes` | What the output of a generated target has to be. `expect` defaults to `utf8_text` |
| `tool` | `name`, `version` | A program and its exact version |

Write the fields in this order. `name`, `package`, `output`, `tool` and `version` are
required where they occur. A library, binary or suite without a `source` uses
the file of its name, here `core.lyr` and `main.lyr`. Setting
`source := "entry.lyr"` on the binary changes its file and keeps the label
`//app:main`. Lists default to `[]`. A package inherits its dialect unless it
chooses one.

A source is a path below the package. A dependency is the value of a library
that the package lists too, or an `external` one. An external target can only
be a dependency. A generated target describes one run and starts nothing. A
[build](../../build/generated.md) does that before it reads the output.

The `objects` of a library hold the C functions that it calls, one file for each target:
`objects := [(target := "aarch64-macos", file := "add.o")]`. A `target` has the name that
`foreign` gives it and stands in the list once, and the file is the output of a generated
target of the same package. A program links the objects of the libraries that it reaches
through `deps`, and only if it reaches a C function. [C code of a package](../../build/objects.md)
has an example, the key of such a program and each error.

A library offers the `{pub}` names of its source, declared there or
[passed on](../../build/packages.md#public-names-of-a-library) from another
module, so the configuration lists no names. The
[shared package](../../build/tests/packages/shared/.config.lyr) of the package
fixture has two libraries.

```lyren
let env.std.build.(lib, package)

let constant      := lib (name := "constant")

let facade        := lib (name := "facade", deps := [constant])

let {pub} project := package (targets := [constant, facade])
```

`axioms` lists the absolute names that a [dependent audit](../../compiler/dependent/modules.md#package-policies)
may admit with `--allow-axioms`. It defaults to `[]` and never enables admissions
in ordinary checks.

### Nested packages

`packages` names the packages below this one. Each lies in the directory of
its name and has its own `.config.lyr`.

```lyren
let env.std.build.(package)

let {pub} std := package (packages := ["int", "text"],)
```

If the workspace lists this package as `std`, its library `division` in
`int/.config.lyr` is `//std/int:division`. A nested package can have nested
packages of its own. `{super}` names of a package are visible in every
package of the same outermost one.

### Targets that depend on the machine

A module whose value depends on the machine that runs the product is a
function of `arch`, which is `x86_64` or `arm64`.

```lyren
let env.s0.mem.(bytes)
let env.std.build.(arch, arm64, binary, package, x86_64)

let start_source : arch -> bytes :=
  | product -> match product with
    | arm64  -> "start_arm64.lyr"
    | x86_64 -> "start_x86_64.lyr"

let {pub} project : arch -> package :=
  | product ->
    package (targets := [binary (name := "app", source := start_source product)],)
```

## Workspaces

```lyren
let env.std.build.(build, lint, member, native, profile, task, workspace)

let dev      := profile (name := "dev", backend := native)

let lint_all := task (name := "lint", action := lint)

let build_app := task (
  name   := "build",
  action := build (target := "//app:main", profile := dev),
)

let {pub} demo := workspace (
  members  := [member (name := "app", path := "app")],
  profiles := [dev],
  tasks    := [
    lint_all,
    build_app,
    task (name := "check", after := [lint_all, build_app]),
  ],
)
```

Run `lyr task check --dry-run` to inspect the steps without running them.
The plan lists `lint`, the build of `//app:main` with `dev`, then `check`.
The workspace registers only the values it lists.

| Value | Fields | Meaning |
| --- | --- | --- |
| `workspace` | `members`, `tools`, `profiles`, `tasks` | Lists that default to `[]` |
|  | `packages` | [Packages of other projects](../../build/packages.md#packages-from-git), a `git` for each. The default is `[]` |
|  | `cache` | The [budget](../../build/README.md#budget-of-the-cache) of `.work`, such as `kib 64`, `mib 512` or `gib 2`. The default is `mib 512` |
|  | `dialect` | The [dialect](../../build/commands.md#dialects) inherited by packages without a nearer declaration. Defaults to `full`. Pin `s0` for bootstrap sources |
|  | `verbatim` | Files and directories below the root, as paths without `.` and `..`, that [`lyr fmt`](../../fmt/README.md) leaves out when it lays out the workspace |
|  | `embedded` | The [programs in raw texts](../../fmt/README.md#programs-in-raw-texts) that `lyr fmt` lays out, a `raw_text` for each label |
| `raw_text` | `path`, `label` | A file or a directory below the root, and the name in front of its raw texts that are programs |
|  | `dialect` | That of the texts, `full` or `s0`. Without it they have the dialect of their file |
| `member` | `name`, `path`, `tasks` | A package's directory and the tasks that it owns |
| `git` | `name`, `repository`, `path`, `commit` | The directory of a package in one commit of a Git repository. `path` defaults to `.` |
| `profile` | `name`, `backend` | One way to build |
| `task` | `name`, `action`, `after` | An action and the tasks that must finish first |

A task without an action is a `group`, which only waits. The other actions
are

| Action | Effect |
| --- | --- |
| `lint` | Run the built-in linter on the workspace |
| `lint_rule ".x/lint/tabs.lyr"` | Run a rule program below `.x/` on the files that Git tracks |
| `build (target := "//app:main", profile := dev)` | Build a target with a profile |
| `test "//app:main"` | Build and run a target, or run a suite file below the root |
| `run ["printf", "%s", "text"]` | Run a program with exactly these arguments, without a shell |

`lyr tasks` lists exactly the tasks of the workspace, in its order. `lyr
task NAME` first runs the tasks that NAME waits for, each at most once, then the
action of NAME. Tasks that do not wait for each other
[can run side by side](../../build/README.md#native-workspace-driver), and the
report has them from left to right. Every task that another
task waits for and every profile of a build must be listed with the same
value, so a name in a row always stands for the value that the module
built. Describing a task or a program runs nothing. In the example `lyr task
check` lints and builds `//app:main` with `dev`.

A task that runs `lyr` runs the driver that runs the task. A workspace can
pin another release of it, or any other program, in its `tools`, such as
`tool (name := "cc", version := "2.1")`. A pin selects an [executable below
`LYREN_HOME`](../../build/README.md#local-toolchains) before any task or
build runs.

### Backends

The backends are `native`, `aarch64_macos`, `x64_linux`, `b0`, `wasm1`,
`wasip1`, `wasip2`, `wasip3` and `custom`, which hands the program to a
[driver of one's own](../../build/drivers.md). The second and the third are the
[targets of machine code](../../../coda/targets/README.md), and `native` is the one of
the machine that builds. A `wasip2` or `wasip3` profile
adapts its module with the listed tasks `adapt_wasip2` or `adapt_wasip3` and
`component_wit`, each a [`run` task](../../build/wasm.md#webassembly-profiles)
that waits for none.

The next three examples are separate profile declarations. To try one in
the workspace above, add any missing imports and list the profile in `profiles`
alongside `dev`.

A profile for `native`, `aarch64_macos`, `x64_linux ()`, `wasip1`, `wasip2` or `wasip3`
can ask for faster programs:

```lyren
let env.core.bool.(true)
let env.std.build.(native, profile)

let release := profile (name := "release", backend := native, optimize := true)
```

Then [Coda](../../../coda/arch/x64/README.md#programs-of-lyr-build) makes the
binaries for Linux, [macOS](../../../coda/arch/aarch64/README.md#programs) and
WASI Preview 1 to 3, which often run several times as fast. A `wasip2` or `wasip3` program
then needs [no adapter](../../build/wasm.md#webassembly-profiles). Suites do not change. With
any other backend, or with a linker of the profile, `optimize := true` is refused
(C5).

`x64_linux ()` uses the built-in linker. A profile can name another one, a
program and its arguments:

```lyren
let env.std.build.(profile, x64_linux)

let link    := ["lyr", "exec", "tools/link driver.lyr"]

let release := profile (name := "release", backend := x64_linux (linker := link))
```

A build with the profile runs the program in the root, without a shell. It
reads the compiled [B0 image](../../bootstrap/b0/) on stdin and writes the
executable to stdout, which the driver [checks](../../build/README.md#a-linker-of-a-profile)
before it publishes anything. A program without a name is refused (C5).

Each WebAssembly backend takes the
[proposals](../../build/wasm.md#target-features) that its profile permits or
forbids and leaves every other one to the backend. `wasip2 ()` decides none.

```lyren
let env.std.build.(forbid, profile, wasip1)

let scalar := [forbid "simd", forbid "threads"]

let wasi   := profile (name := "wasip1", backend := wasip1 (features := scalar))
```

Forbidding simd forbids relaxed_simd too, and forbidding threads forbids the
proposals that the validator switches with it. An unknown name (C4), a
proposal named twice (C6) or a permitted proposal that needs a forbidden one
(C5) stops the root before any row.

### Tasks of a member

Keep `app/.config.lyr` and replace the root workspace with this one.
Compare `lyr task app#test --dry-run` with `lyr task -r test --dry-run`.
Both plans build the binary before testing it. Run `lyr task app#test`
to see `value 42` with the [two sources above](#packages).

```lyren
let env.std.build.(build, member, native, profile, task, test, workspace)

let dev := profile (name := "dev", backend := native)

let build_app := task (
  name   := "build",
  action := build (target := "//app:main", profile := dev),
)

let test_app := task (
  name   := "test",
  action := test "//app:main",
  after  := [build_app],
)

let {pub} demo := workspace (
  members  := [member (name := "app", path := "app", tasks := [build_app, test_app])],
  profiles := [dev],
)
```

`lyr tasks` and `lyr task` name the tasks of a member `MEMBER#TASK`, here
`app#build` and `app#test`. `lyr task -r NAME` selects `NAME` in every member
that lists it, in member order, as one plan. Every step of that plan is
planned before the first runs, so an invalid step stops the command before
any effect. Both `lyr task app#test` and `lyr task -r test` build `//app:main`,
then run it.

A task waits for task values. When its own list has a task of that name,
that one must be the same value. Otherwise exactly one list of the
workspace, the root's or a member's, must hold the value, so the root's
`ci` can wait for `lint`, the app's `check` and the shared library's
`build`, and `lyr task ci --explain` names them `lint`, `app#check` and
`shared#build`. A value that no list holds, or that two members hold, is
refused (C8).
