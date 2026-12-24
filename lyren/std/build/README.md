# env.std.build

[build.lr](build.lr) defines the values that an ordinary configuration
module computes. Each name is an ordinary type, constructor or function.
A module names each one that it uses in `let env.std.build.(...)` at its
top. Nothing is in scope without an import.
[Evaluate a module](../../compiler/build/) to publish its package.

| Name | Type |
| --- | --- |
| `request` | Pinned package name, evaluating host and product target |
| `host_arch`, `target_arch` | `request -> arch` |
| `arch` | `x86_64` or `arm64` |
| `edition` | `s0_3` through `s0_7` |
| `library`, `binary`, `suite` | `(bytes, bytes, targets) -> target` |
| `exported` | `(bytes, bytes, targets, exports) -> target`, a library and its exports |
| `no_exports`, `export` | The empty list and `(bytes, exports) -> exports` |
| `export_as` | `(bytes, bytes, exports) -> exports`, a public name and its function |
| `tool` | `(bytes, bytes) -> tool`, a program and its exact version |
| `no_arguments`, `argument` | The empty list and `(bytes, arguments) -> arguments` |
| `generated` | `(bytes, bytes, tool, arguments) -> target` |
| `imported` | `(bytes, bytes) -> target`, a package and one of its libraries |
| `no_targets`, `more` | The empty list and `(target, targets) -> targets` |
| `package` | `(edition, targets) -> package` |

Each list also has functions that add to its end, so a pipeline from the
empty list reads in the order of the list.

| Name | Adds |
| --- | --- |
| `add_target`, `add_export`, `add_member`, `add_profile`, `add_task`, `add_tool` | The given value |
| `add_library`, `add_binary` | The target of a name, a path and its dependencies |
| `add_package` | A member of a name and a directory, without tasks |
| `add_backend` | A profile of a name and a backend |
| `add_step` | A task of a name and an action that waits for no other |
| `add_step_after` | The same, after one listed task |
| `add_group` | A group that waits for every task listed so far |

`only` is the dependency list of one target.

A compiled target holds its name, its source path relative to the package
and its direct dependencies. A local dependency is a library that the
package lists. An imported target names a library of another package and
can only be a dependency. A generated target holds its name, its output
path, a pinned tool and literal arguments. It describes one invocation
and runs nothing. The package lists its targets in the order of the
planner rows. The module exports one root of type `request -> package`
with `let {public}`.

```lr
let env.std.build.(add_binary, add_target, library, no_targets, only, package, request, s0_7)

let {public} project :=
  | (_ : request) -> (
    let core := library ("core", "core.lr", no_targets);
    let targets_in_order := no_targets
      |> add_target core
      |> add_binary "app" "main.lr" (only core);
    package (s0_7, targets_in_order)
  )
```

An exported library also lists functions for consumers in other packages,
as a manifest's `exports` field does. `export` publishes a function under
its own name, and `export_as` publishes the function named second under
the name written first. The function can belong to a direct dependency
of the library, which is how it forwards that function. A `{public}`
function of the library's own source needs no entry, and the build
refuses a name that the library cannot see. This is the
[shared module](../../../tests/compiler/build/modules/shared.lr) of the
configuration suite.

```lr
let env.std.build.(
  add_target, export, export_as, exported, no_exports, no_targets, only, package,
  request, s0_5,
)

let {public} project :=
  | (_ : request) -> (
    let answer := export_as ("value", "answer", no_exports);
    let constant := exported ("constant", "constant.lr", no_targets, answer);
    let forwarded := export_as ("result", "value", export ("identity", no_exports));
    let facade := exported ("facade", "facade.lr", only constant, forwarded);
    package (s0_5, only constant |> add_target facade)
  )
```

## Workspaces

A workspace root exports one root of type `request -> workspace` instead.
The value lists everything that the root registers. No binding name or
declaration type registers anything by itself.

| Name | Type |
| --- | --- |
| `member` | `(bytes, bytes, tasks) -> member`: name, directory, its tasks |
| `no_members`, `more_members` | Empty list, `(member, members) -> members` |
| `native`, `b0`, `wasm1`, ... | Constructors of `backend`, named as manifest backends |
| `backend_defaults`, `permit`, `forbid` | Constructors of `wasm_features`: none decided, then `(bytes, wasm_features) -> wasm_features` |
| `profile` | `(bytes, backend) -> profile` |
| `no_profiles`, `more_profiles` | Empty list, `(profile, profiles) -> profiles` |
| `group`, `lint_workspace` | Actions without fields |
| `lint_rule` | `bytes -> action`, a rule program below `.x/` |
| `test_target` | `bytes -> action`, a test label or suite file |
| `build_target` | `(bytes, profile) -> action`, a label and its profile |
| `run_program` | `arguments -> action`, a program and its exact arguments |
| `task` | `(bytes, action, tasks) -> task`: name, action, tasks first |
| `no_tasks`, `more_tasks` | Empty list, `(task, tasks) -> tasks` |
| `no_tools`, `more_tools` | Empty list, `(tool, tools) -> tools`, the pins |
| `workspace` | `(members : members, tools : tools, profiles : profiles, tasks : tasks,) -> workspace` |

`lr tasks` lists exactly the tasks of the workspace, in its order. `lr
run NAME` first runs the tasks that NAME waits for, from left to right
and each at most once, then the action of NAME. Every task that another
task waits for and every profile of a build must be listed with the same
value, so a name in a row always stands for the value that the module
built. Describing a task or a program runs nothing.

```lr
let env.std.build.(
  add_group, add_package, add_profile, add_step, add_tool, build_target,
  lint_workspace, native, no_members, no_profiles, no_tasks, no_tools, profile, request,
  tool, workspace,
)

let {public} demo :=
  | (_ : request) -> (
    let dev := profile ("dev", native);
    let steps := no_tasks
      |> add_step "lint" lint_workspace
      |> add_step "build" (build_target ("//app:main", dev))
      |> add_group "check";
    workspace (
      members := no_members |> add_package "app" "app",
      tools := no_tools |> add_tool (tool ("lr", "s0_7")),
      profiles := no_profiles |> add_profile dev,
      tasks := steps,
    )
  )
```

Here `lr tasks` lists `lint`, `build` and `check`, and `lr run check`
lints, then builds `//app:main` with `dev`. The workspace pins `lr` to
`s0_7`, which `lr toolchain show` reports as bundled. A pin selects an
executable below `LR_HOME` exactly as a manifest's `tool` declaration
does, before any task or build runs. The backends are `native`,
`darwin_arm64`, `linux_x64`, `b0`, `wasm1`, `wasip1`, `wasip2`, `wasip3`
and `llvm_ir`. A `wasip2` or `wasip3` profile adapts its module with the
listed tasks `adapt_wasip2` or `adapt_wasip3` and `component_wit`, each a
dependency-free `run_program`, as a manifest's tasks of those names do.
A profile takes no linker yet.

Each WebAssembly backend carries the proposals that its profile permits
or forbids, by the names of a manifest's
[features](../../build/wasm.md#target-features). `backend_defaults` leaves
every other proposal to the backend.

```lr
let scalar := forbid ("simd", forbid ("threads", backend_defaults));
let wasi := profile ("wasip1", wasip1 scalar);
```

The profile row then lists the same features as a manifest profile with
`simd = false` and `threads = false`: forbidding simd forbids
relaxed_simd, and forbidding threads forbids the proposals that the
validator switches with it. An unknown name (C4), a proposal named twice
(C6) or a permitted proposal that needs a forbidden one (C5) stops the
root before any row.

A member lists the tasks that it owns. `lr tasks` and `lr run` name them
`MEMBER#TASK`. `lr run -r NAME` selects `NAME` in every member that lists
it, in member order, as one plan. Every step of that plan is planned
before the first runs, so an invalid step stops the command before any
effect.

A task waits for task values. When its own list has a task of that name,
that one must be the same value. Otherwise exactly one list of the
workspace, the root's or a member's, must hold the value, so the root's
`ci` can wait for `lint`, the app's `check` and the shared library's
`build`, and `lr run ci --explain` names them `lint`, `app#check` and
`shared#build`. A value that no list holds, or that two members hold, is
refused (C8).

```lr
let env.std.build.(
  build_target, member, more_members, more_profiles, more_tasks, native, no_members,
  no_profiles, no_tasks, no_tools, profile, request, task, test_target, workspace,
)

let {public} demo :=
  | (_ : request) -> (
    let dev := profile ("dev", native);
    let build := task ("build", build_target ("//app:main", dev), no_tasks);
    let test := task ("test", test_target "//app:main", more_tasks (build, no_tasks));
    let app := member ("app", "app", more_tasks (build, more_tasks (test, no_tasks)));
    workspace (
      members := more_members (app, no_members),
      tools := no_tools,
      profiles := more_profiles (dev, no_profiles),
      tasks := no_tasks,
    )
  )
```

Here `lr tasks` lists `app#build` and `app#test`. Both `lr run app#test`
and `lr run -r test` build `//app:main`, then run it.
