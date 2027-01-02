# Evaluating a configuration module

This directory evaluates an ordinary Lyren module that computes a package
with [env.std.build](../../std/build/). It implements part of the
[self-hosted build contract](../../.x/spec/33-build.md) for the C0 dialect.
The workspace driver evaluates member modules this way, as described in
[In the workspace driver](#in-the-workspace-driver).

| File | Role |
| --- | --- |
| [root.lyr](root.lyr) | C0 mode: select the root by type and print the program that evaluates it |
| [host.lyr](host.lyr) | Comptime host: read the request, publish package rows |
| [layout.lyr](layout.lyr) | What a workspace says about `lyr fmt`, checked and published |
| [fetched.lyr](fetched.lyr) | The packages of a workspace that come from Git, checked and published |
| [workspace.lyr](workspace.lyr) | Comptime host: publish a workspace's rows |

## Evaluate a module

Join `lyren/std/build/build.lyr`, `host.lyr`, `layout.lyr`, `fetched.lyr`,
`workspace.lyr` and behind `--` the module with [join.sh](../../../.x/join.sh). It closes
each of the first five with a [header](../../.x/spec/s0/modules.md) such as
`let env.module := env.std.build`. The paths of the others are
`env.deps.compiler.build.host` and so on.
The module sees only what it imports from these paths. Build the front
end from the nine [C0 core sources](../../bootstrap/c0/core/) followed by
`root.lyr`.
The front end checks the whole unit with C0 and runs nothing in it.

```
configure < unit.lyr > evaluate.b0
```

On success it prints a [B0 image](../../bootstrap/b0/). Lower it and run it with
the pinned request on stdin. The request line holds the package name, the
evaluating host and the product target, separated by tabs. The program does
what this entry would do behind the unit:

```lyren
let env.core.num.(u32)

let main : u32 -> u32 :=
  | _ -> (
    let pinned := pinned_request 0;
    publish pinned project
  )
```

For a root that is a function of `arch` the last line is
`publish pinned (project (requested_arch pinned))`. The image holds only what
the entry reaches.

The program writes one record per line. For the
[package example](../../../tests/compiler/build/modules/literal.lyr)
and the request `demo`, `arm64`, `arm64` they are

```text
package	demo
library	core	core.lyr
binary	app	main.lyr
depends	app	//demo:core
```

The planner reads these rows unchanged. The
[configuration suite](../../../tests/compiler/build/ordinary.lyr) pins them
and plans `//demo:app` from them. It is member 32 of the
[native replay](../../../tests/compiler/suites.lyr). One of its
[programs](../../../tests/compiler/build/modules/rules.lyr) publishes a
workspace for each rule of `workspace.lyr`, and
[rules.txt](../../../tests/compiler/build/modules/rules.txt) lists what the
host answers.

A target without a `source` publishes `NAME.lyr`, so a row always has the path and no
reader has to know the rule. The two forms are one value, also for a dependency.

A `depends` row names a library only by label. Before writing anything,
the host therefore requires each local dependency to be a library that
the package lists, with the same name, source, dependencies, contracts and objects.
A different value under a listed name, an unlisted target or a binary
dependency stops publication with C8.
Otherwise the planner would resolve the label to another graph than the
one the module built. An `external` dependency publishes the label of
its own package, such as `//shared:facade`, and the planner resolves it
across packages. A package that lists an external target stops with C5.

The CLI's [package fixture](../../build/tests/packages/) has a root and two
members. Its `lyr.lock` starts with the rows that the three modules
publish, and the suite compares them. The
[shared member](../../build/tests/packages/shared/.config.lyr) publishes

```text
package	shared
library	constant	constant.lyr
library	facade	facade.lyr
depends	facade	//shared:constant
```

A package with [directories of variants](../../build/packages.md#modules) has a
row such as `variants	arch` for each of them behind its first row. Each is a
path of names. The host stops with C6 if one is listed twice, and with C5 if
one lies in another one.

A package that names its [dialect](../../build/commands.md#dialects) has the row
`dialect	full` or `dialect	s0` in front of these. A workspace has that row behind
the one of its cache. No plan depends on it.

Each name in `axioms` adds one `axiom` row with that name in the second
field, after the optional dialect and before variants. Use an absolute name
such as `env.deps.kit.law.admit` or `env.std.proof.law`. A relative name,
wildcard or malformed component fails with C5 and a duplicate with C6.
These rows enter the lock and the [assumption audit](../dependent/modules.md#package-policies).
The planner skips them.

No row names what a library offers. The
[sources](../../build/packages.md#public-names-of-a-library) say it.

## Shared values

C0 calls a value of a unit again at each use. A target that ten others depend on
would then be built ten times, each time with everything below it, so a graph
of targets would become a tree. The program of a module builds each value of the
unit at its first use, and later uses find its words. A graph costs its nodes and
not its paths. The [layers](../../../tests/compiler/build/modules/layers.lyr) of the
configuration suite are 21 targets, and a tree of them has a million nodes.

For that, the front end changes the code that C0 made for a value. Its first two
instructions become a call and a return. The function called there looks into a
cell, which holds the words of the value and a byte that is 1 once they are
there. If the cell is empty, it calls the rest of the old function and fills the
cell. The cells are the first memory that the program allocates. The values of
defaults and those that keep the first inputs of a call are still built at each
use.

Nothing in a module can tell that two uses share a value, unless it puts bytes
into a buffer. If the root reaches a `put`, every use builds the value again, as
in any other unit.

The host compares a dependency with the target that the package lists under its
name. Two uses of one value are one record in memory, so it compares their places
first, and a task that another waits for in the same way. S0 cannot
see a place, so `one_target` and `one_list` of the host answer false for any two
values, and the front end writes other bodies for them into the program.
Without those the rows are the same and only take longer.

## When a program stops

A program can end before its rows, because its memory or its fuel has run out or
a trap ends it. It can say no more then, so it tells on the way what it does.
If anything follows the request line, the program writes marks before the rows.
A mark is a number of three bytes, the low one first:

| Mark | Meaning |
| --- | --- |
| an offset in the unit | The building of the value declared there starts |
| 0 | The building of the value that started last has ended |
| 1 | The memory has run out |
| 16777215 | The root is built, and the rows follow |

The root counts as a value, also if it is a function of `arch`. Only values of
the module have marks, not those of the prelude. If the root reaches a `put`,
only the root has them.

The driver writes `V` after the request line. With this byte, each start and end
mark also carries the end of the arena in use, another three bytes in the same
order. The driver drops the marks before reading the rows.

The host checks fields after evaluation. For C5 and C8 in this mode it gives
the address of the rejected text or the name of the referenced value after
the `@`. The arena only grows. The last value open when that address was
allocated identifies the declaration to report, even if the field came from
another value. The driver uses the root when there is no closer mark or no
storage for the field. Without `V` these diagnostics still end in `@0`.

For a trap the driver takes the value that was still open last and reports one
of these codes at its declaration. No product or cache is written.

| Diagnostic | How the driver knows it |
| --- | --- |
| C15 | The last mark says that the memory has run out |
| C16 | The program wrote `Out of fuel` on stderr |
| C17 | Any other end, such as a division by zero, a byte outside of a buffer or [nested calls](../../.x/spec/s0/nested-calls.md) without room |

```text
app/.config.lyr:6:5  error[C15] Configuration out of memory
  | let run := binary (name := "run", source := part 0, deps := [facade])
  |     ^
  = help: It has 4 MiB. A function builds its result at each call, so name shared values.
```

The prelude asks for the 4 MiB, which also raise the budget. A package of 200 targets
fills 1 MiB. Shortly before that end the nested calls have no room any more, so such a
package got C17 at one size and C15 at another.

The mark for the memory comes from the check in the allocator of C0. The front
end sends its branch to code that writes the mark and then goes on to the trap.

## Pinned tools

A generated target publishes one row with its name, output, tool, exact
version and each argument, separated by tabs. The
[tool example](../../../tests/compiler/build/modules/tool.lyr) publishes

```text
generate	parser	parser.lyr	gen	1.2	--grammar	lang.g
expects	parser	text
input	parser	lang.g
```

The `expects` row says `text` or `bytes`, and each input has a row.

Each of the [objects](../../build/objects.md) of a library has a row behind the `depends` and
`contract` rows of that one, here from the
[objects example](../../../tests/compiler/build/modules/objects.lyr):

```text
library	core	core.lyr
depends	core	//demo:base
contract	core.lyr	adds
object	aarch64-macos	core.o
object	x86_64-linux-none	linux/core.o
```

A target without a C environment, one named twice in a library and a path that leaves the
package stop publication with C5. The planner then asks for a generated target that writes
the file.

Evaluation only builds this description. The front end has already shown
that the root reaches no stream I/O, and plain C0 binds no host import,
so no process can start. A version follows the workspace tool pin rule,
and an argument may be empty or contain spaces. Its bytes must be printable
ASCII except for double quotes and backslashes. A rejected value stops
publication with C5.
[`lyr plan`](../../build/plan.md#print-the-whole-plan) prints the row.

## Host and target

Each architecture field is `x86_64` or `arm64`. Any other request stops
with C1 before the module runs. The evaluating host and the product
target are separate fields. A root that is a function of `arch` receives
the target, without regard to the machine that plans it. Only the selected arm of a
match runs. The [target example](../../../tests/compiler/build/modules/target.lyr)
publishes `start_arm64.lyr` for the request `demo`, `x86_64`, `arm64` and
`start_x86_64.lyr` when the pair is reversed.

## Root selection

The root is the one `{pub}` value at the top level that is a `package`
or a `workspace`, or the one `{pub}` function from `arch` to either. Its
name is immaterial. A package root and a workspace root in the same module
compete like two package roots. The entry calls `publish` for a package and
`publish_workspace` for a workspace. A private value of a root type is an
ordinary helper. A restricted scope such as `let {super}` keeps the name
inside the package. Values of other types, such as `target`, never compete.
The front end reads the types from C0's symbol table after a full check,
then reads the scope on each candidate binding.

```lyren
let env.std.build.(package)

let {pub} project := package ()
```

| Diagnostic | Meaning |
| --- | --- |
| C12 | No exported root. The offset is the end of the unit. |
| C13 | More than one exported root. The offset names the second. |
| C14 | The root reaches a stream read or write. The offset names the declaration. |

## Effects

Evaluation must not observe or change anything outside its request.
After the check, the front end marks every instruction that the root can
reach with C0's own reachability pass. A call in an arm that a run would
not take still counts. A reachable `read` or `write` instruction stops
the module with C14 before any program is printed. This covers helpers at
any depth and the trapping bodies of host imports, which plain C0 never
binds. The host itself reads the request before the root runs and writes
rows only after it returns. Publication checks every name and path first,
so a rejected value leaves no rows. A trap or exhausted fuel ends the
program before publication. It prints no row and exits 1, so it stays
distinct from a C diagnostic, and the [marks](#when-a-program-stops) say
where it was. A diverging root runs out of the native
fuel after about two seconds on Apple silicon.

In C0 a module can reach the outside world only through stream I/O or
the trusted host imports of the
[native backend](../backends/native/), which only the process binder
links. The [effect cases](../../../tests/compiler/build/effects.lyr) join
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

Random input with an explicit seed is ordinary data. The
[seeded case](../../.x/tests/build/cases/seeded/.config.lyr) of the build
replay holds a generator and its seed, and the same seed gives the same plan
and the same product bytes in every clean root.

## In the workspace driver

`lyr` evaluates every `.config.lyr` this way. Workspace discovery goes up
from the working directory and evaluates a module for the request
`package`, `HOST`, `HOST` if its text holds the word `workspace`, which a
root has to import. A module whose rows begin with a workspace row is the
root, and discovery passes any other one as a package. The package installs
the front end as `configure` and the prelude, `lyren/std/build/build.lyr`
followed by `host.lyr`, `layout.lyr`, `fetched.lyr` and `workspace.lyr`, as
`configure.lyr`. A module without the word `workspace` needs only the first two,
which are `configure_package.lyr`. The rest would take the room of some sixty
libraries from it, see [Limits](#limits).

A workspace root publishes these rows. The planner reads the rows before
the `cache` row. That one has the budget in KiB and is no part of the graph,
so neither a plan nor `lyr.lock` depends on it. The tool pins follow between
two empty lines, and the driver resolves them before any task or build. The
[task reader](../../build/tasks.lyr) reads everything after the first empty
line and skips the pins. A task row continues with exactly what `lyr task
NAME --dry-run` prints for the task.

```text
workspace
member	app	app
profile	dev	native
cache	524288

tool	cc	2.1

task	lint	lint
task	build	build	//app:main	dev
task	check	group
after	check	lint
after	check	build
task	app#test	test	//app:main
```

A [package from Git](../../build/packages.md#packages-from-git) is a member, too. Its
row has the directory that `lyr pkg fetch` fills, and a `git` row behind it says from
where. The planner only checks the shape of that one.

```text
member	fletcher	.work/.packages/COMMIT+pkgs+fletcher
git	fletcher	https://github.com/lyren-lang/xlibs	COMMIT	pkgs/fletcher
```

The root's own tasks come first. Each member's tasks follow in member
order, named `MEMBER#TASK`, here the `test` that the app member lists.
The row of a WebAssembly profile that permits or forbids proposals ends
with a tab and the features in the spelling of the validator, such as
`-simd,-relaxed-simd,-threads,-shared-everything-threads,-acquire-release-atomics`
after forbidding simd and threads. The row of a `x64_linux` profile with a
linker ends with that program and its arguments, each after a tab. With
`optimize := true` the backend is `native_optimized`, `aarch64_macos_optimized`,
`x64_linux_optimized`, `wasip1_optimized`, `wasip2_optimized` or `wasip3_optimized`.
Before writing anything, the host checks every name, path and argument
(C5) and refuses a name listed twice in one list (C6). The profile of a
build must be listed under its name with the same value. A task that
another waits for must be the same value as the task of that name in the
waiting task's own list, or, without one, held by exactly one other list
of the workspace. Its after row then names it in that list's scope, such
as `after ci app#check`. Anything else stops publication with C8. Task
values cannot form a cycle, because a task holds the tasks it waits for.
The rows are cached in `.work/.config/root.key` and published only when
the command succeeds.

Operation 48 of the [tool helper](../../build/native/tools/) joins the
prelude and the module, runs the front end and returns the
program. A rejection comes back located in the module: the helper
subtracts the prelude's length from the offset, and a location inside
the prelude, such as a host function that writes, becomes offset 0. The
driver runs the program on the request `MEMBER`, `HOST`, `HOST` and adds
the rows to the workspace graph for the planner. A member's module that
returns a workspace is an error. After a rejection nothing runs and nothing is
published. `lyr check .config.lyr` runs only the check.

The rows are cached in `.work/.config/MEMBER`, and those of the root in
`root.key` beside it. Each file starts with all that its rows depend on: the
SHA-256 of `lyr`, of its helper, of the front end, of the prelude and of what
runs the program, then the host, the path of the module and its whole source. A
warm build compares all of that and reads the rows back without evaluating. A
digest of the source would not do, since anybody can write
[two sources with one](../../../tests/cli/twins/README.md). The stamp of 16 digits
in front only finds a damaged file. Any edit evaluates and plans again.

## Limits

- Modules use the C0 dialect. A function builds its result at each call, so
  give a target that many others share a name at the top level.
- A function cannot be passed as an argument in C0. A map over targets is
  written for the one function it applies.
- A module may reuse any name of the library or the host that it does not
  import, and `main` too.
- Discovery evaluates every ordinary module between the working
  directory and the root, and only the root's rows are cached. A command
  issued inside a member directory with an ordinary module evaluates that
  module on every run.
- Until requests carry a product target, the driver names the
  evaluating host as the target.
- The prelude and the module share C0's limits of 122,879 bytes and 51,136
  instructions. The word `workspace` in a module, also in a comment, brings the code
  that publishes a workspace.
