# Workspace configuration

The root [.config.lr](../../.config.lr) lists workspace metadata, member
directories and profiles. Each member has its own .config.lr declaring a
package, its edition and its targets. Directory membership gives no implicit
dependency. Use //package:target for a workspace label, independent of the
directory name. For example, //bootstrap:compiler uses //bootstrap:core.

A manifest defines a function named config from u32 to manifest. The loader
passes zero. Combine declarations with both in source order. Libraries
contribute source files and binaries supply an entry point. Paths are
relative to the owning package. An explicit depends declaration names a
local consumer and a fully qualified input. Profiles select the output format
at build time. This stage has no external registry or dependency solver.

## Inspect a manifest

From the repository root with the Linux seed at /tmp/b0, run these commands
in order. Substitute a member file for .config.lr to inspect one package.

```
{ cat src/build/manifest.lr; echo; cat .config.lr; } > /tmp/config-source.lr
/tmp/b0 src/bootstrap/c0/core/compiler.b0 5000000000 < /tmp/config-source.lr > /tmp/config.b0
/tmp/b0 /tmp/config.b0 5000000000 < /dev/null
```

The S0 compiler checks the configuration against [manifest.lr](manifest.lr).
The evaluator runs with empty input and produces tab-separated records.
Columns must be nonempty printable ASCII without spaces. Treat configurations
as executable Lyren code. This prototype does not statically enforce purity.

## Plan one target

Compile [plan.lr](plan.lr) with C0. Its input begins with a label and LF,
then the records from the root and each member manifest in declaration
order. For example, the source plan for //bootstrap:native is

```
src/bootstrap/c0/core/compiler.lr
src/bootstrap/native/linux_x64.lr
src/bootstrap/native/compile_entry.lr
```

The planner resolves edges before walking the requested subgraph.
Dependencies appear before their consumers in declaration order.
A shared target appears once. A library can be planned independently.
Only libraries can be imported. The prototype accepts up to 65534 input
bytes including the label. Names are case sensitive. Empty path segments,
backslashes, absolute paths and dot segments are invalid.

| Diagnostic | Meaning |
| --- | --- |
| E1 | Malformed record, label, path or input length |
| E2 | Missing member or target |
| E3 | Duplicate member name or target within a package |
| E4 | Cycle reachable from the requested target |
| E5 | Dependency names a binary or build requests a library |
| E6 | Unknown profile or output format |

Discard output on any trap. The planner has no filesystem access.

## Build a binary

Append a tab and a profile name to the requested label before LF.
The planner then emits one line selecting a backend followed by its
ordinary source plan. The dev profile selects B for B0. The release
profile selects E for Linux x86-64 ELF. Neither implies optimization.

Build the driver by compiling c0/core/compiler.lr and native/linux_x64.lr
from src/bootstrap followed by [build_entry.lr](build_entry.lr), with LF
between files. Feed this driver the selector line and the contents of
each planned source file separated by LF. Use only files from the member
directories. The workspace test supplies these from a fixed source set.
A filesystem CLI and external package loading remain future work.

Run the bootstrap test executable with the filter workspace::build_from_config
to rebuild the checked-in compiler, run the dev formatter and check the
release formatter ELF header from the root and member configurations.
