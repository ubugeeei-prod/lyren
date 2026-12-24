# Native toolchain replay

Run from the repository root with the native workspace package for
[Linux x86-64](../../../lyren/build/native/tools/README.md) or
[Apple silicon](../../../lyren/build/native_darwin.md#workspace-integration).
It compares output, diagnostics, exit codes and filesystem effects with
fixture expectations. It needs no legacy driver, interpreter or network.

## Integration

In the workspace fixture builder, concatenate the LRP4 common prefix,
`.x/native_host.lyr`, `.x/build_steps.lyr`, `.x/workspace.lyr` and the
existing workspace test files.
The latter are `diagnostics.lyr`, `cache.lyr`, `contracts.lyr`, `filter_io.lyr`
and `workspace.lyr` under `lyren/build/tests/`. Bind and link that unit.
Keep the usual workspace filters, including pins, config, tasks, help,
diagnostics, plan and C0. The filter test also requires the `wasm` sibling
and its `wasm.id` file. The builder compiles
`templates.lyr`, `lower.lyr` and `wasm1.lyr` of `lyren/compiler/backends/wasm`.

The [workspace runner](../../../lyren/build/tests/workspace.lyr) calls
`tool_tests (work, tools)` after staging the package. Use a fresh private
work directory containing the current bind and link executables. The
stage builds and runs the decision checks, builds the probe and runner,
creates a fresh fixture directory and checks for exactly
`native toolchain passed` followed by LF.

For independent builds concatenate the following in order.

| Unit | Inputs |
| --- | --- |
| Policy checks | `lyren/build/native/tools/fields.lyr`, `lyren/build/native/tools/policy.lyr`, then this directory's `policy.lyr`. Use C0 and the native filter lowerer. The program emits one LF on success and traps on a failed assertion. It also runs on Darwin using the native Darwin lowerer. |
| Probe | LRP4 common prefix followed by `probe.lyr`. |
| Runner | LRP4 common prefix, `.x/native_host.lyr`, then `fixture.lyr`, `selection.lyr`, `rejection.lyr`, `filter.lyr`, `main.lyr`. |

Invoke the runner as `toolchain PACKAGE PROBE FRESH_DIRECTORY`. All
three arguments must be absolute physical paths on the same filesystem.
Use a directory outside the package. The fixtures hard-link the trusted
package and probe to keep re-entry cheap. The test launcher uses
`/usr/bin/env -C` to start the known driver in a controlled directory.
The probe asks `/usr/bin/printenv` for the inherited PATH and compares
its bytes with the expected tool directories in order. The absence probe
uses a nonblocking open without following a final symlink on either host.
The target of each exec test passes through the driver's own launcher.

On Apple silicon, bind the probe and runner with the same binder and
linker as the [Darwin fixtures](../darwin/#bind-and-link). Use the
package's physical `workspace-tools` directory as the first argument.
The runner expects the probe and fixture paths to share that volume.

## Acceptance

- Check all 512 permission combinations, ownership, file kind, empty
  files, split environment keys, NUL rejection and empty argument tails.
- Compare the whole sorted inventory and selected rows. Verify exact
  PATH order on re-entry, sibling shadowing, literal metacharacters,
  relative paths with spaces, task failure and dry runs.
- Keep inspection and help independent of delegation. Check cwd,
  original argv, exits 23 and 127 and malformed inspection commands.
- Verify all pins before running any task or publishing a lockfile or
  manifest cache. Change the outer pin after a successful nested run.
- Reject invalid homes, linked releases and executables, empty files,
  incomplete local versions and writable bins. Reject malformed task,
  driver and validator images without a shell fallback.
- Validate real Wasm bytes and the selected PATH on cold and warm builds.
  Withdraw the validator and then supply an invalid one. The cached
  artifact must remain byte-identical.
- Search relative PATH entries from the task root. Remember permission
  errors, preserve bare argv[0], distinguish exit 127 and stop on ENOEXEC.
