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

The [Lyren linker](visits/links.lyr) resolves each dependency
before walking the requested subgraph. It appends the edge to its
source's list and remembers the first edge to a non-library. This
avoids a second scan of the graph. It finishes resolving all labels,
including those of later requests, before the walk reuses the trie.
Dependencies appear before their consumers in declaration order. The linker
puts the files of a unit in the [order of their imports](packages.md#modules).
A shared target appears once. A library can be planned independently.
Only libraries can be imported. The first walk reports cycles
before the planner reports the saved edge, so a cycle through a binary
is reported as a cycle. [Suite 9](../../tests/compiler/workspace/refusals.lyr)
checks the precedence of missing labels, cycles and wrong edge kinds.
Every acyclic edge to a non-library, reachable or not, is refused after that. The
planner accepts up to 524,286 input bytes including the label. Names are
case sensitive. Empty path segments, backslashes, absolute paths and dot
segments are invalid. Only a member path may be exactly `.`, which a
standalone package uses. A source is `NAME.lyr` or a
[variant](packages.md#modules) `NAME.VARIANT.lyr`, so `a.b.c.lyr` is invalid.

The [Lyren row scanner](visits/visits.lyr) selects the tag by the
first word and returns it with three offsets in the graph. The matched
word gives the position of the first tab without another scan. The
offsets name the first field after the tag, the value (the same field
for a row like `package`) and the next row. Only profile options and
generator arguments can contain spaces. The scanner checks the tool and
version before skipping arguments.
[Suite 9](../../tests/compiler/workspace/refusals.lyr) distinguishes a space
inside the version from a missing field.

The [indexer](visits/links.lyr) checks each row in declaration order.
It validates a path before binding the name and records the outermost
member for a nested package. It returns the field offsets to the S0
reporter, which quotes the whole field on failure. [Suite 9](../../tests/compiler/workspace/refusals.lyr)
checks that an invalid path wins over a duplicate name and a missing
outer member wins over a request for an unknown profile.

After indexing the graph, the scanner reads each request and returns the
offsets of its optional profile and the following line. The two link words
at a request hold the next line and the selected mode. Later passes follow
those links even after label lookup has replaced the colon with a zero.
The [Lyren linker](visits/links.lyr) selects all profiles before
resolving any requested label. It handles built-in modes directly. For
an unrecognized word it returns the backend offset, the next request and
any repeated name to the driver. The driver compares the word with its
machine names and returns the code and delimiter. This keeps the writer
within the [one-buffer limit](../modules/README.md#the-border). Both paths
check the first backend before reporting a repeated name. [Suite 9](../../tests/compiler/workspace/refusals.lyr)
checks this order even after a cached selection.

The same module finds the first slash in a nested package name and the
first colon in a request or dependency label. It checks the leading
`//` and both nonempty parts before replacing the colon with a zero
for the two trie lookups. On refusal the whole label stays available
for the diagnostic. Neither scan reads into the owner table.

Tags and backend names use the same whole-word test. A tab or line feed
ends the word inside the graph. Neither a longer name like `wasip10` nor
a matching prefix up to the owner table counts. The planner still gets the
machine names from [targets.lyr](targets.lyr) and distinguishes a linker
after `x64_linux` by the tab that follows it.

The first request for a profile saves its backend code and the position
of that delimiter in the tag and owner tables at the backend offset.
That offset is inside a profile row, past its three owner words. Requests
can share both values even when they select different targets. The
[linker](visits/links.lyr) chooses the marker and option offset for each
target. When [three targets](../../tests/compiler/workspace/build.lyr)
share a profile, a library keeps just `L` while a binary and a suite keep
their options. A bare request cannot select a library profile or pass a
linker command.

Unrequested profiles do not trigger backend diagnostics.
[Suite 9](../../tests/compiler/workspace/plan.lyr) repeats a linker profile
around other plans and checks its arguments twice.

The [Lyren path scanner](visits/visits.lyr) reads the member, source
and variant directory fields directly in the graph buffer. It stops at the
first invalid segment or the field delimiter. A delimiter must lie inside the
graph, before the owner table. The planner quotes the whole field on error.
[Suite 9](../../tests/compiler/workspace/build.lyr) checks the order of
refusals and that dots in a directory do not count against the file name.

The [Lyren trie](visits/visits.lyr) indexes members, target names,
profiles and variant directories. A new suffix occupies consecutive bytes
of the input. At each byte except its last, the tag table records the next
letter. Its child is one byte ahead. Row tags are below 32, and a backend
code lies outside the name, so neither can be mistaken for a continuation.
A branch uses the result table for its first explicit child and the link
table for siblings. A prefix can itself name a row. The last lookup
precedes the first write of a plan to the result table. [Suite
9](../../tests/compiler/workspace/visits.lyr) checks branches, prefixes,
distinct roots and a missing terminator at the boundary.

The [visit table](visits/visits.lyr) uses one byte per node. An unseen node
becomes active (0 → 1) before the walk visits its dependencies. It becomes
complete (1 → 2) when they have places in the plan. A later visit to 1 reports
a cycle and a visit to 2 reuses the place. The root comes last in the order.
When consecutive requests name that same root, the [planner](visits/links.lyr)
keeps the order and places. It still checks each profile and renders each
reply separately. Before switching roots it resets each completed node
(2 → 0) and clears the first place of each package in that order.
The linker assigns this place on the first rich reply for the root, even
if the first request was bare. Nested members use the outermost member's
slot. For each edge the linker reads the place of the linked library.
The [renderer](plan/units.lyr) only writes these numbers.

The Lyren walk follows the dependency lists without a call frame
per target. Once linking finishes, an active target keeps its parent in
the slot that used to hold its last edge. The next word, at the second
byte of the target tag, keeps the edge to resume in that parent. No row
or name starts inside a tag. Finishing a target replaces its parent with
its place in the plan. The first edge and all successor links stay intact
for cycle reports, unit metadata and later requests.

Each turn follows one edge or finishes one target. Each has its own row,
so the graph byte bound also bounds the turns in one walk. [Suite
9](../../tests/compiler/workspace/build.lyr) checks all 1,024 paths of
a chain in reverse and the complete cycle with a final back edge.

The Lyren module checks each local transition with `refine`. At run
time `advance` first checks the table bounds and the expected byte. A failed
check leaves the buffer alone. [Suite 9](../../tests/compiler/workspace/visits.lyr)
exercises both ends of the table, a stale phase and an invalid byte.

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
`//bootstrap/int:division` like any other.

## Plan a build

A request line `!LABEL PROFILE`, with a tab between the two, asks for the
plan that the driver builds and that a key covers. Its first line holds the
mode and the options of the profile, and a zero byte comes before the rows.
For suites, rich plans emit `T` for `b0`, `NT` for `native`, `PT` for
`native_optimized`, `XT` for `x64_linux_optimized` and `AT` for
`aarch64_macos_optimized`. Bare requests keep `T` for `b0`, `native` and
`native_optimized`, and reject explicit optimized targets.
A [driver of one's own](drivers.md) has `Q` for `custom_b0` and `R` for `custom_wasi`. The
suffix, the first bytes in base 16 and the command follow, with tabs between them.
Each row adds tab-separated fields to the path of a unit:

| Field | Meaning |
| --- | --- |
| `4` | The place of the unit in this plan, counted from 1 |
| `2` | Its package, named by the place of the first unit of that package |
| `^arch` | A [directory of variants](packages.md#modules) that the package or one around it names, below the outermost package |
| `value=answer` | A public name and the function that it stands for |
| `@1` | A dependency by its place, which is always an earlier one |
| `%app:main.lyr` | The outermost package and the path below it |

A nested package inherits variant directories from the nearest enclosing
member, including those that member inherited. Only a complete member name
before a slash counts. Intervening directories need no member rows.
The [Lyren walk](visits/visits.lyr) stores the inherited head at
the second byte of the member tag. New local rows go before that head.
The first comparison indexes the enclosing member's directories in a trie.
The saved value of a variants row points to its only field. For a member,
the saved value begins just after the name and tab, so the difference
from the start of its name skips the same prefix and slash in a nested
member. Neither operation needs to scan a directory twice to find its start.
The planner walks each new directory path relative to that member.
A slash or the end of the path marks a directory boundary,
so `os` and `os2` are disjoint while `os` and `os/linux` overlap.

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
tool, its version and the arguments of its one invocation. Below it an
`expects` row says `text` or `bytes` and an `input` row names each input. Below a library
an `object` row has the target and the file of each of its [objects](objects.md). Planning
runs no generator. `lyr plan` takes no arguments and publishes no cache entry.

[generators.lyr](plan/generators.lyr) compares whole paths, so an input leads to the
generator that writes it in any package. The linker keeps that edge in the `input` row.
So the same walk puts a generator behind those that it needs and reports a cycle. Two
generators of one file are refused in any request.

`lyr` sends `@steps` for the [runs](generated.md) in this order. A `generate` row then has
the label, the directory of the package, the output, the tool, the version and the
arguments. An `input` row ends with the label of its generator, if it has one. An `object`
row has the label and the directory of the library, the target and the file. The plan
of a generated target is the line `K` and the path of the output. `lyr pkg` sends
`@packages` for the paths of all sources and inputs without the outputs of generators.

A generator's output may neither leave its package nor enter `.x`, like a
source. A dependency on a generator is refused like one on a binary. A library with the
output as its source is a dependency instead. A generator of the same package has to write
the object of a library, for whatever target, in any plan of the workspace.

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
| Two generators with one output | `//app:one and //app:two both write gen/a.lyr` |
| No generator writes an object of a library | `//app:add needs add.o for aarch64-macos, but no generated target of its package writes that file.` |
| The request and the graph have more bytes than the planner reads | `A graph of a workspace can have 524286 bytes at most.` |
