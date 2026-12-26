# Plan targets

[plan.lyr](plan.lyr) is the workspace planner, a C0 filter without
filesystem access. Its input begins with one request line, then the
rows of the root and of each member in the order of the root's list.
Discard output on any trap.

## Plan one target

A request line holds a label. For example, the source plan for
//compiler:native is

```
lyren/bootstrap/c0/core/layout.lyr
lyren/bootstrap/c0/core/lexer.lyr
lyren/bootstrap/c0/core/modules.lyr
lyren/bootstrap/c0/core/image.lyr
lyren/bootstrap/c0/core/signatures.lyr
lyren/bootstrap/c0/core/expressions.lyr
lyren/bootstrap/c0/core/variants.lyr
lyren/bootstrap/c0/core/emit.lyr
lyren/bootstrap/c0/core/clauses.lyr
lyren/compiler/backends/native/linux_x64.lyr
lyren/compiler/backends/native/compile_entry.lyr
```

The planner resolves edges before walking the requested subgraph.
Dependencies appear before their consumers in declaration order. The linker
puts the files of a unit in the [order of their imports](packages.md#modules).
A shared target appears once. A library can be planned independently.
Only libraries can be imported. The walk looks for cycles before any edge
kind is checked, so a cycle through a binary is reported as a cycle.
Every acyclic edge to a non-library, reachable or not, is refused after that. The
planner accepts up to 524,286 input bytes including the label. Names are
case sensitive. Empty path segments, backslashes, absolute paths and dot
segments are invalid. Only a member path may be exactly `.`, which a
standalone package uses. A source is `NAME.lyr` or a
[variant](packages.md#modules) `NAME.VARIANT.lyr`, so `a.b.c.lyr` is invalid.

A `.x` directory is a [development scope](../.x/spec/33-build.md#development-scopes).
No member or source path may contain a `.x` segment. `.X` is rejected too
because it names the same directory on a case-insensitive host. The
workspace driver applies the same rule to every path it resolves below
the workspace root, including configurations, sources, caches and outputs.
Symlinks remain invalid, so an alias cannot reach a development file
either. Workspace discovery starts above the outermost `.x` component of
the working directory, so a product command issued inside a development
scope never reads a configuration there. A workspace inside a `.x` directory
is therefore not found from within it.

Only an explicit request reads a development configuration. `lyr test .x`
or `lyr test SCOPE/.x` checks `.x/.config.lyr` and reports a broken one
like any other, without planning or building anything. The configuration
service evaluates it for a package named `development`, and its rejection is
located in the module. A valid configuration without targets passes. Running
declared development targets against the product is not supported yet, so
such a configuration fails with an explicit message rather than passing.

The driver lists a [nested package](../std/build/#nested-packages) as a
member whose name holds its parents, so the planner reads the label
`//std/num:division` like any other.

## Plan a build

A request line `!LABEL PROFILE`, with a tab between the two, asks for the
plan that the driver builds and that a key covers. Its first line holds the
mode and the options of the profile, and a zero byte comes before the rows.
Each row adds tab-separated fields to the path of a unit:

| Field | Meaning |
| --- | --- |
| `4` | The place of the unit in this plan, counted from 1 |
| `2` | Its package, named by the place of the first unit of that package |
| `^arch` | A [directory of variants](packages.md#modules) that the package or one around it names, below the outermost package |
| `value=answer` | A public name and the function that it stands for |
| `@1` | A dependency by its place, which is always an earlier one |
| `%app:main.lyr` | The outermost package and the path below it |

No field depends on a target outside of the plan. So a change in the
configuration of one package leaves the products of all targets that do not
reach it alone.

One run can plan many targets. Every further line that starts with `!` before the
rows of the root is a request too, and then each request gets the output of a run
of its own and a zero byte. A wrong request fails the whole run without saying
which one it was. The driver sends all requests of a command that have no stored
plan together. After a failure it plans them one by one, so the report is that of
the first wrong target.

## Print the whole plan

`lyr plan` sends the request line `@plan` and prints one row per target of
the workspace or standalone package, dependencies first. For the package
example of the [build replay](../.x/tests/build/) it prints

```
library	//package:core	core.lyr
binary	//package:app	main.lyr
```

A row holds the kind, the label and the path in its package, separated by
tabs, so nothing in it depends on where the workspace is. A `generate`
row, from `generated` in [env.std.build](../std/build/), adds the pinned
tool, its version and the arguments of its one invocation. Planning runs
no generator. `lyr plan` takes no arguments and publishes no cache entry.
`lyr pkg` sends `@packages`, which lists source paths without generators
because a lock covers sources only.

A generator's output may neither leave its package nor enter `.x`, like a
source. A dependency on a generator is refused like one on a binary. Building one is
refused too, because no product can consume a generated file yet.

## When there is no plan

The planner then writes one line for a person and stops with a trap. `lyr` shows this
line behind `lyr: `, and in the field `message` under `--ai`. All of them are in
[reports.lyr](plan/reports.lyr), and
[a table of them](../../tests/compiler/workspace/refusals.lyr) is a test.

| Mistake | Line |
| --- | --- |
| A label is wrong | `Not a label: app:run. Write //PACKAGE:TARGET.` |
| A request names what is not there | ``Package //app has no target rum. `lyr plan` lists all targets.`` or ``No package is named //nom. `lyr plan` lists all targets.`` |
| A dependency names what is not there | `//app:run needs //shared:none, but package //shared has no such target.` |
| Two have one name | `More than one target is named //app:run.` |
| A target needs itself | `//app:left needs itself: //app:left -> //shared:base -> //app:left` |
| A dependency is no library | `//app:left needs //app:run, which is not a library.` |
| A profile is unknown or does not fit | `No profile is named fast. The workspace has dev, release.` or `A library such as //shared:base builds only with the backend b0.` |
| A path leaves its package or enters a development scope | `No path can enter a .x directory, as in .x/main.lyr` |
| A directory of variants lies in another one | `No directory of variants can lie in another one, as in x/y` |
| The requested target is a generator | `No command builds a generated file yet, such as //app:gen` |
| The request and the graph have more bytes than the planner reads | `A graph of a workspace can have 524286 bytes at most.` |
