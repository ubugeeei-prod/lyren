# Native toolchain replay

Run from the repository root on Linux x86-64. The suite uses the current
[workspace host and tool package](../../../lyren/cli/native/tools/README.md).
It compares output, diagnostics, exit codes and filesystem effects with
fixture expectations. It needs no legacy driver, interpreter or network.

## Integration

In the workspace fixture builder, concatenate the LRP4 common prefix,
`.x/native_host.lr`, `.x/workspace.lr` and the existing workspace test files.
The latter are `diagnostics.lr`, `cache.lr`, `contracts.lr`, `filter_io.lr`
and `workspace.lr` under `lyren/cli/tests/`. Bind and link that unit.
Keep the usual workspace filters, including pins, config, tasks, help,
diagnostics, plan and C0. The filter test also requires the `wasm` sibling
and its `wasm.id` file. The builder compiles
`lyren/compiler/backends/wasm/lower.lr` followed by `wasm1.lr`.

The [workspace runner](../../../lyren/cli/tests/workspace.lr) calls
`tool_tests (work, tools)` after staging the package. Use a fresh private
work directory containing the current bind and link executables. The
stage builds and runs the decision checks, builds the probe and runner,
creates a fresh fixture directory and checks for exactly
`native toolchain passed` followed by LF.

For independent builds concatenate the following in order.

| Unit | Inputs |
| --- | --- |
| Policy checks | `lyren/cli/native/tools/fields.lr`, `lyren/cli/native/tools/policy.lr`, then this directory's `policy.lr`. Use C0 and the native filter lowerer. The program emits one LF on success and traps on a failed assertion. It also runs on Darwin using the native Darwin lowerer. |
| Probe | LRP4 common prefix followed by `probe.lr`. |
| Runner | LRP4 common prefix, `.x/native_host.lr`, then `fixture.lr`, `selection.lr`, `rejection.lr`, `filter.lr`, `main.lr`. |

Invoke the runner as `toolchain PACKAGE PROBE FRESH_DIRECTORY`. All
three arguments must be absolute physical paths on the same filesystem.
Use a directory outside the package. The fixtures hard-link the trusted
package and probe to keep re-entry cheap. The test launcher uses GNU env
to start the known driver in a controlled directory and environment.
The target of each exec test passes through the driver's own launcher.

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

A successful cross-link only verifies code generation. Run this suite
on Linux before retiring the two Rust fixtures.
