# Evaluating a configuration module

This directory evaluates an ordinary Lyren module that computes a package
with [env.std.build](../../std/build/). It implements part of the
[self-hosted build contract](../../.x/spec/33-build.md) for the C0 dialect.
The workspace driver evaluates member modules this way, as described in
[In the workspace driver](#in-the-workspace-driver).

| File | Role |
| --- | --- |
| [root.lr](root.lr) | C0 mode: select the root by type and print its entry |
| [host.lr](host.lr) | Comptime host: read the request, publish package rows |
| [workspace.lr](workspace.lr) | Comptime host: publish a workspace's rows |

## Evaluate a module

Join `lyren/std/build/build.lr`, `host.lr`, `workspace.lr` and the
module, each of the first three closed by a [header](../../.x/spec/s0/#modules-and-imports)
such as `let env.module := env.std.build`. The paths of the other two are
`env.compiler.build.host` and `env.compiler.build.workspace`. One LF stands
between all of them.
The module sees only what it imports from these paths. Build the front
end from the nine [C0 core sources](../../bootstrap/c0/core/) followed by
`root.lr`.
The front end checks the whole unit with C0 and runs nothing in it.

```
configure < unit.lr > entry.lr
```

On success it prints the headers that close the module and import from
it, and one declaration. Append them to the unit with LF,
compile the result with C0 and run it with the pinned request on stdin.
The request line holds the package name, the evaluating host and the
product target, separated by tabs.

```lr
let env.module := env.configuration

let env.configuration.(project)
let env.compiler.build.host.(pinned_request, publish)

let main :=
  | (_ : u32) -> (
    let pinned_root_request := pinned_request 0;
    publish pinned_root_request (project pinned_root_request)
  )
```

The program writes the same records as the dedicated reader. For the
[package example](../../../tests/compiler/build/modules/literal.lr)
and the request `demo`, `arm64`, `arm64` they are

```text
package	demo	s0_7
library	core	core.lr
binary	app	main.lr
depends	app	//demo:core
```

The planner reads these rows unchanged. The
[configuration suite](../../../tests/compiler/build/ordinary.lr) compares
them with the dedicated reader's rows for the equivalent manifest and
plans `//demo:app` from them. It is member 32 of the
[native replay](../../../tests/compiler/suites.lr).

A `depends` row names a library only by label. Before writing anything,
the host therefore requires each local dependency to be a library that
the package lists, with the same name, source, dependencies and exports.
A different value under a listed name, an unlisted target or a binary
dependency stops publication with C8, like the dedicated reader.
Otherwise the planner would resolve the label to another graph than the
one the module built. An `imported` dependency publishes the label of
its own package, such as `//shared:facade`, and the planner resolves it
across packages. A package that lists an imported target stops with C5.

The [app module](../../../tests/compiler/build/modules/app.lr) describes
the app member of the CLI's
[package fixture](../../build/tests/packages/). Its rows equal the dedicated
reader's rows for the checked-in manifest, and the planner builds the same
plan for `//app:run` from either source.

## Exports

An `exported` library publishes its exports as the reader publishes a
library's `exports` list: one row per name, after the library row and
before its depends rows, with the public name and the function that it
stands for. The [shared module](../../../tests/compiler/build/modules/shared.lr)
describes the other member of that fixture. constant publishes answer as
value, and facade forwards value as result.

```text
package	shared	s0_5
library	constant	constant.lr
export	constant	value	answer
library	facade	facade.lr
export	facade	result	value
export	facade	identity	identity
depends	facade	//shared:constant
```

These are the reader's rows for the checked-in manifest, so the lock,
the plan of `//app:run` and the names that app may call stay the same.
As in the reader, a reserved or invalid public name, an invalid function
name or more than 8,192 exports stop publication with C5, and a public
name listed twice in one library with C6. The build checks that each
function exists and that the library can see it.

## Pinned tools

A generated target publishes one row with its name, output, tool, exact
version and each argument, separated by tabs. The
[tool example](../../../tests/compiler/build/modules/tool.lr) publishes

```text
generate	parser	parser.lr	gen	1.2	--grammar	lang.g
```

Evaluation only builds this description. The front end has already shown
that the root reaches no stream I/O, and plain C0 binds no host import,
so no process can start. A version follows the workspace tool pin rule,
and an argument may be empty or contain spaces but no tab, line break,
quote or backslash. A rejected value stops publication with C5. The
planner does not read generate rows yet.

## Host and target

Each architecture field is `x86_64` or `arm64`. Any other request stops
with C1 before the module runs. The evaluating host and the product
target are separate fields, so a module can select by `target_arch`
without regard to the machine that plans it. Only the selected arm of a
match runs. The [target example](../../../tests/compiler/build/modules/target.lr)
publishes `start_arm64.lr` for the request `demo`, `x86_64`, `arm64` and
`start_x86_64.lr` when the pair is reversed.

## Root selection

The root is the one exported top-level function of type
`request -> package` or `request -> workspace`. Its name is immaterial.
Export it with `let {public}`. A package root and a workspace root in
the same module compete like two package roots. The entry calls
`publish` for a package and `publish_workspace` for a workspace. A
private function of a root type is an ordinary helper. A restricted
scope such as `let {super}` keeps the name inside the package. Helpers
of other types, such as `request -> target`, never compete. C0 has no
top-level computed values yet, so a module exposes its build value as a
function of the pinned request. The front end reads declared types from
C0's symbol table after a full check, then reads the scope on each
candidate binding.

```lr
let env.std.build.(no_targets, package, request, s0_7)

let {public} project :=
  | (_ : request) -> package (s0_7, no_targets)
```

| Diagnostic | Meaning |
| --- | --- |
| C12 | No exported root. The offset is the end of the unit. |
| C13 | More than one exported root. The offset names the second. |
| C14 | The root reaches a stream read or write. The offset names the function. |

## Effects

Evaluation must not observe or change anything outside its request.
After the check, the front end marks every instruction that the root can
reach with C0's own reachability pass. A call in an arm that a run would
not take still counts. A reachable `read` or `write` instruction stops
the module with C14 before any program is built. This covers helpers at
any depth and the trapping bodies of host imports, which plain C0 never
binds. The host itself reads the request before the root runs and writes
rows only after it returns. Publication checks every name and path first,
so a rejected value leaves no rows. A trap or exhausted fuel ends the
program before publication. It prints nothing and exits 1, so it stays
distinct from a C diagnostic. A diverging root runs out of the native
fuel after about two seconds on Apple silicon.

In C0 a module can reach the outside world only through stream I/O or
the trusted host imports of the
[native backend](../backends/native/), which only the process binder
links. The [effect cases](../../../tests/compiler/build/effects.lr) join
the real import files before a module and expect C14 at the primitive
that a helper reaches.

| Scenario | Helper | C14 names |
| --- | --- | --- |
| clock | reads the monotonic clock | `host_monotonic` |
| spawn | forks and executes a generator | `host_fork` |
| ambient | reads HOME from `/proc/self/environ` | `host_open` |
| random | reads `/dev/urandom` | `host_open` |
| network | runs curl on an undeclared URL | `host_fork` |

No import exists for entropy or the network, so those two attempts are
rejected as a host read and a process launch. The diagnostic does not
name the category. Declaring the imports is harmless while the root
cannot reach them. A clock read in an arm that only x86_64 targets take
is rejected for every request.

## In the workspace driver

`lr` evaluates a member's `.config.lr` this way unless the file begins
with `let env.workspace.schema.`, which marks a manifest for the
first-boot reader. The choice reads only those bytes, so a module that
fails its check is never read as a manifest. Workspace discovery
evaluates each ordinary module on its way up for the request `package`,
`HOST`, `HOST`. A module whose rows begin with a workspace row is the
root, and any other passes like a package manifest. The package installs
the front end as `configure` and the prelude, `lyren/std/build/build.lr`
followed by `host.lr` and `workspace.lr`, as `configure.lr`.

A workspace root publishes these rows. The planner reads the rows before
the first empty line like the reader's. The tool pins follow, in the
pins reader's rows for a manifest, up to the next empty line, and the
driver resolves them before any task or build. The task reader reads
everything after the first empty line in place of a manifest and skips
the pins. A task row continues with exactly what `lr run --dry-run`
prints for the task.

```text
workspace
member	app	app
profile	dev	native

tool	lr	s0_7

task	lint	lint
task	build	build	//app:main	dev
task	check	group
after	check	lint
after	check	build
task	app#test	test	//app:main
```

The root's own tasks come first. Each member's tasks follow in member
order, named `MEMBER#TASK`, here the `test` that the app member lists.
The row of a WebAssembly profile that permits or forbids proposals ends
with a tab and the features exactly as the reader writes them for a
manifest's profile with the same fields, such as
`-simd,-relaxed-simd,-threads,-shared-everything-threads,-acquire-release-atomics`
after forbidding simd and threads. The host repeats the steps of the
reader's [feature policy](../../build/manifest.lr) in the same order, so
both forms plan and validate alike. Change the two together until the
first-boot reader retires.
Before writing anything, the host checks every name, path and argument
(C5) and refuses a name listed twice in one list (C6). The profile of a
build must be listed under its name with the same value. A task that
another waits for must be the same value as the task of that name in the
waiting task's own list, or, without one, held by exactly one other list
of the workspace. Its after row then names it in that list's scope, such
as `after ci app#check`. Anything else stops publication with C8. Task
values cannot form a cycle, because a task holds the tasks it waits for.
The rows are cached in `.work/.config/root.key` and published only when
the command succeeds, like a manifest's.

Operation 48 of the [tool helper](../../build/native/tools/) joins the
prelude and the module, runs the front end and C0, and returns the
program. A rejection comes back located in the module: the helper
subtracts the prelude's length from the offset, and a location inside
the prelude, such as a host function that writes, becomes offset 0. The
driver runs the program on the request `MEMBER`, `HOST`, `HOST` and adds
the rows to the workspace graph. From there the planner and the action
cache treat them like the reader's rows. The
[request checks](../../build/tests/requests.lr) replace the app manifest
of the CLI's package fixture with the
[app module](../../../tests/compiler/build/modules/app.lr), and the
build reuses the manifest's product. After a rejection nothing runs and
nothing is published. `lr check .config.lr` runs only the check.

The rows are cached in `.work/.config/MEMBER` under a key over the module
source, the front end, C0, the prelude and the host. A warm build reads
them back without evaluating. Any edit evaluates and plans again.

## Limits

- Modules use the C0 dialect. It has [labeled products](../../.x/spec/s0/#labeled-products),
  as in `workspace (members := ..., ...)`, and imports by name, as in
  `let env.std.build.(package, request)`, but no list literals. The unit
  is joined in a fixed order.
- A function cannot be passed as an argument in C0. A map over targets is
  written for the one function it applies.
- The front end reserves `main` and the entry's local name. A module may
  reuse any other name of the library or the host that it does not import.
- C0 keeps each value in the frame of the function that binds it, at most
  62 words. A root that binds many tasks stops with E16, so build long
  task lists in helper functions, as in the
  [typed fixture](../../build/tests/typed/root.lr).
- A workspace root's profiles take no linker yet.
- Discovery evaluates every ordinary module between the working
  directory and the root, and only the root's rows are cached. A command
  issued inside a member directory with an ordinary module evaluates that
  module on every run.
- Until requests carry a product target, the driver names the
  evaluating host as the target.
- The prelude and the module share C0's limit of 122,879 bytes.
- A generated target declares no inputs, and the planner rejects its row
  as an unknown record until the build graph has generator nodes.
