# Plan targets

[plan.lyr](plan.lyr) is the workspace planner, a C0 filter without
filesystem access. Its input begins with one request line, then the
records from the root and each member manifest in declaration order.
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
Dependencies appear before their consumers in declaration order.
A shared target appears once. A library can be planned independently.
Only libraries can be imported. The walk looks for cycles before any edge
kind is checked, so a cycle through a binary is reported as a cycle (E4).
Every acyclic edge to a non-library, reachable or not, is then E5. The
prototype accepts up to 65534 input bytes including the label. Names are
case sensitive. Empty path segments, backslashes, absolute paths and dot
segments are invalid. Only a member path may be exactly `.`, which a
standalone package uses. A source is `NAME.lyr` or a
[variant](packages.md#modules) `NAME.VARIANT.lyr`, so `a.b.c.lyr` is invalid.

A `.x` directory is a [development scope](../.x/spec/33-build.md#development-scopes).
No member or source path may contain a `.x` segment. `.X` is rejected too
because it names the same directory on a case-insensitive host. The
workspace driver applies the same rule to every path it resolves below
the workspace root, including manifests, sources, caches and outputs.
Symlinks remain invalid, so an alias cannot reach a development file
either. Workspace discovery starts above the outermost `.x` component of
the working directory, so a product command issued inside a development
scope never reads a manifest there. A workspace inside a `.x` directory
is therefore not found from within it.

Only an explicit request reads a development configuration. `lyren test .x`
or `lyren test SCOPE/.x` checks `.x/.config.lyr` and reports a broken one like
any manifest, without planning or building anything. As for a member, a
first-boot manifest goes to the manifest reader. An ordinary module is
checked and evaluated by the configuration service for a package named
`development`, and its rejection is located in the module. A valid
configuration without targets passes. Running declared development
targets against the product is not supported yet, so such a
configuration fails with an explicit message rather than passing.

The driver lists a [nested package](../std/build/#nested-packages) as a
member whose name holds its parents, so the planner reads the label
`//std/num:division` like any other.

## Print the whole plan

`lyren plan` sends the request line `@plan` and prints one row per target of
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
no generator. `lyren plan` takes no arguments and publishes no cache entry.
`lyren pkg` sends `@packages`, which lists source paths without generators
because a lock covers sources only.

A generator's output may neither leave its package nor enter `.x`, like a
source. A dependency on a generator is E5. Building one is E8, because no
product can consume a generated file yet.

| Diagnostic | Meaning |
| --- | --- |
| E1 | Malformed record, label, path or input length |
| E2 | Missing member or target |
| E3 | Duplicate member name or target within a package |
| E4 | Cycle reachable from the requested target |
| E5 | Non-library dependency or unsupported library build protocol or profile |
| E6 | Unknown profile or output format |
| E7 | Member or source path enters a development scope |
| E8 | The requested target is a generator |
