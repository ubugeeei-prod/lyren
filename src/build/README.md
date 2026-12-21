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
local consumer and a fully qualified input. Profiles currently supply names
only. This stage has no external registry or dependency solver.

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
