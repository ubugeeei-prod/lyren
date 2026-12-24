# env.std.build

A `.config.lyr` describes one package or one workspace as data.
[build.lyr](build.lyr) defines the values that it writes down. Each name is an
ordinary type or constructor, and a module imports each one that it uses at
its top. Nothing is in scope without an import. An unknown field, a missing
one or a value of the wrong type is a check error at its place. The
[comptime host](../../compiler/build/) checks the described value and
publishes it to the build.

## Packages

```lyren
let env.std.build.(binary, lib, package)

let core := lib (name := "core", source := "core.lyr")

let {public} project := package (
  targets := [
    core,
    binary (name := "app", source := "main.lyr", deps := [core]),
  ],
)
```

The root is the one `{public}` value of type `package` or `workspace`. Its
name is immaterial.

| Value | Fields | Meaning |
| --- | --- | --- |
| `package` | `targets`, `packages`, `edition` | All targets in the order of the build plan, the nested packages and the S0 revision of the sources |
| `lib` | `name`, `source`, `deps`, `exports`, `aliases` | Code that other targets join |
| `binary` | `name`, `source`, `deps` | A program |
| `suite` | `name`, `source`, `deps` | A test suite |
| `external` | `package`, `name` | A library of another package |
| `generated` | `name`, `output`, `tool`, `arguments` | A file that one run of a pinned tool writes |
| `tool` | `name`, `version` | A program and its exact version |
| `alias` | `name`, `function` | A public name for a function of another name |

Write the fields in this order. `name`, `source`, `package`, `output`,
`tool`, `version` and `function` are required. Every other field is a list
that defaults to `[]`, and `edition` defaults to `s0_7`.

A source is a path below the package. A dependency is the value of a library
that the package lists too, or an `external` one. An external target can only
be a dependency. A generated target describes one run and starts nothing.

A `{public}` function of a library's own source is visible to other packages
without an entry. `exports` lists functions that the library forwards from a
direct dependency, and `aliases` gives a function another public name. The
build refuses a name that the library cannot see. The
[shared package](../../build/tests/packages/shared/.config.lyr) of the
package fixture uses both.

```lyren
let env.std.build.(alias, lib, package)

let constant := lib (
  name    := "constant",
  source  := "constant.lyr",
  aliases := [alias (name := "value", function := "answer")],
)

let facade := lib (
  name    := "facade",
  source  := "facade.lyr",
  deps    := [constant],
  exports := ["identity"],
  aliases := [alias (name := "result", function := "value")],
)

let {public} project := package (targets := [constant, facade],)
```

### Nested packages

`packages` names the packages below this one. Each lies in the directory of
its name and has its own `.config.lyr`.

```lyren
let {public} std := package (packages := ["num", "text"],)
```

If the workspace lists this package as `std`, its library `division` in
`num/.config.lyr` is `//std/num:division`. A nested package can have nested
packages of its own. `{super}` names of a package are visible in every
package of the same outermost one.

### Targets that depend on the machine

A module whose value depends on the machine that runs the product is a
function of `arch`, which is `x86_64` or `arm64`.

```lyren
let env.std.build.(arch, arm64, binary, package, x86_64)

let start_source :=
  | (product : arch) : bytes -> match product with
    | arm64  -> "start_arm64.lyr"
    | x86_64 -> "start_x86_64.lyr"

let {public} project :=
  | (product : arch) ->
    package (targets := [binary (name := "app", source := start_source product)],)
```

## Workspaces

```lyren
let env.std.build.(build, lint, member, native, profile, task, tool, workspace)

let dev      := profile (name := "dev", backend := native)

let lint_all := task (name := "lint", action := lint)

let build_app := task (
  name   := "build",
  action := build (target := "//app:main", profile := dev),
)

let {public} demo := workspace (
  members  := [member (name := "app", path := "app")],
  tools    := [tool (name := "lyren", version := "s0_7")],
  profiles := [dev],
  tasks    := [
    lint_all,
    build_app,
    task (name := "check", after := [lint_all, build_app]),
  ],
)
```

The value lists everything that the workspace registers. No binding name or
declaration type registers anything by itself.

| Value | Fields | Meaning |
| --- | --- | --- |
| `workspace` | `members`, `tools`, `profiles`, `tasks` | Lists that default to `[]` |
| `member` | `name`, `path`, `tasks` | A package's directory and the tasks that it owns |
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

`lyren tasks` lists exactly the tasks of the workspace, in its order. `lyren
run NAME` first runs the tasks that NAME waits for, from left to right
and each at most once, then the action of NAME. Every task that another
task waits for and every profile of a build must be listed with the same
value, so a name in a row always stands for the value that the module
built. Describing a task or a program runs nothing. In the example `lyren run
check` lints, then builds `//app:main` with `dev`.

The workspace pins `lyren` to `s0_7`, which `lyren toolchain show` reports as
bundled. A pin selects an executable below `LYREN_HOME` exactly as a manifest's
`tool` declaration does, before any task or build runs.

### Backends

The backends are `native`, `darwin_arm64`, `linux_x64`, `b0`, `wasm1`,
`wasip1`, `wasip2`, `wasip3` and `llvm_ir`. A `wasip2` or `wasip3` profile
adapts its module with the listed tasks `adapt_wasip2` or `adapt_wasip3` and
`component_wit`, each a `run` task that waits for none, as a manifest's
tasks of those names do.

`linux_x64 ()` uses the built-in linker. A profile can name another one, a
program and its arguments:

```lyren
let link    := ["lyren", "exec", "tools/link driver.lyr"]

let release := profile (name := "release", backend := linux_x64 (linker := link))
```

A build with the profile runs the program in the root, without a shell. It
reads the compiled [B0 image](../../bootstrap/b0/) on stdin and writes the
executable to stdout, which the driver [checks](../../build/README.md#a-linker-of-a-profile)
before it publishes anything. A program without a name is refused (C5).

Each WebAssembly backend takes the proposals that its profile permits or
forbids, by the names of a manifest's
[features](../../build/wasm.md#target-features), and leaves every other one
to the backend. `wasip2 ()` decides none.

```lyren
let scalar := [forbid "simd", forbid "threads"]

let wasi   := profile (name := "wasip1", backend := wasip1 (features := scalar))
```

The profile row then lists the same features as a manifest profile with
`simd = false` and `threads = false`: forbidding simd forbids
relaxed_simd, and forbidding threads forbids the proposals that the
validator switches with it. An unknown name (C4), a proposal named twice
(C6) or a permitted proposal that needs a forbidden one (C5) stops the
root before any row.

### Tasks of a member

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

let {public} demo := workspace (
  members  := [member (name := "app", path := "app", tasks := [build_app, test_app])],
  profiles := [dev],
)
```

`lyren tasks` and `lyren run` name the tasks of a member `MEMBER#TASK`, here
`app#build` and `app#test`. `lyren run -r NAME` selects `NAME` in every member
that lists it, in member order, as one plan. Every step of that plan is
planned before the first runs, so an invalid step stops the command before
any effect. Both `lyren run app#test` and `lyren run -r test` build `//app:main`,
then run it.

A task waits for task values. When its own list has a task of that name,
that one must be the same value. Otherwise exactly one list of the
workspace, the root's or a member's, must hold the value, so the root's
`ci` can wait for `lint`, the app's `check` and the shared library's
`build`, and `lyren run ci --explain` names them `lint`, `app#check` and
`shared#build`. A value that no list holds, or that two members hold, is
refused (C8).
