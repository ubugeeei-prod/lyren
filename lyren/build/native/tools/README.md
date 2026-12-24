# Native workspace tools on Linux x86-64

[toolchain.lyr](../../toolchain.lyr) selects the version and establishes
trust before activation. The driver reads the current manifest with the
pins filter on every invocation. No binding survives the process. Only
the trusted driver may call these operations. Never expose them to a
workspace filter or compiled project.

## Assemble the driver

Use the current process binder. Check the first four bytes of each
process table for `LRP4` before linking. The binder is the concatenation
of [the ordered core sources](../../../bootstrap/c0/core/) and
`lyren/compiler/backends/native/process_entry.lyr`. The linker uses
`linux_x64.lyr` followed by `linux_process.lyr` from that backend.

The common prefix for each LRP4 process is the following ordered list.

1. `lyren/compiler/backends/native/process.lyr`
2. `lyren/compiler/backends/native/host_process.lyr`
3. `lyren/compiler/backends/native/report_process.lyr`
4. `lyren/build/native/records.lyr`

For the driver append these sources in order, relative to `lyren/build/`.

1. `native/paths.lyr`
2. `native/tools/argv.lyr`, `native/tools/fields.lyr`, `native/tools/bridge.lyr`
3. `native/linux.lyr`, `native/workspace_host.lyr`
4. `tests/trace.lyr` for the fixture driver or `native/quiet.lyr` for packaging
5. `component.lyr`, `workspace_graph.lyr`, `workspace.lyr`
6. `packages.lyr`, `toolchain.lyr`, `cli/runtime.lyr`, `cli/next.lyr`, `cli/lanes.lyr`,
   `cli/profile.lyr`, the lint, fmt, docs and fuzz command modules,
   `build/new.lyr`, `build/commands.lyr` and `cli/main.lyr`

The combined listing exceeds the C0 input limit. Before binding, run the
concatenation through [bind_input.lyr](../bind_input.lyr). It drops leading
spaces, whole-line comments and spaces that separate no two tokens from
the staged input. Diagnostics retain the same line numbers
but byte offsets refer to that intermediate file.

The driver stores its directory and kernel-reported executable path at
scratch offsets 4 and 8. The bridge keeps the head of the child binding
list at offset 32784, between the transfer buffer and the image cache.
The CLI calls the workspace routines directly. Only requests that cross
the process boundary carry operation numbers. The driver keeps its own
path and the selected child bindings locally.

## Stage trusted siblings

The [workspace builder](../../../../.x/workspace.lyr) runs `install_tool_host`
once per package after staging C0 and the filter lowerer. It keeps the
generator in the private work area and installs two siblings alongside lyren.

For `lyren-sys`, compile the native backend's `linux_x64.lyr` followed by
`sys.lyr` with C0. Lower the result with the filter lowerer. Run that
generator with empty input and save its 771-byte stdout as mode 0700.

For `lyren-tools`, use `tool_source` to combine the common prefix,
`lyren/std/text/utf8.lyr`, the generated checker binding, `argv.lyr`, `policy.lyr`,
`query.lyr`, `output.lyr`, `command.lyr`, `checker.lyr`, `store.lyr`,
`module.lyr`, the driver's `native/paths.lyr`, `select.lyr`, `project.lyr` and
`main.lyr` in order.

The builder hard-links `check` as `lyren-check` and embeds the final
executable's SHA-256 digest in `lyren-tools`. For an S0 check the driver
validates the directory and file metadata, then the helper hashes the
executable and checks its exit status and streams. The checker runs
with an empty environment. A manifest or dependent check does not need
that executable. On Darwin the builder selects `darwin.lyr` in place
of `query.lyr` and builds the Mach-O shim from `darwin_sys.lyr`.

The driver never searches PATH for these siblings. Treat the complete
installation and its parent directories as trusted, just like the other
native filters. The selected store still requires owned, non-shared-writable
entries at every checked level. The metadata check and execution are
separate system calls. They assume a stable store during a command.

## Process contract

The driver passes NUL-separated fields to the helper. Queries take an
operation and one operand. Commands take an operation, working directory,
PATH override or empty field, resolved program name and exact argument
tail. The helper sends diagnostics to fd 3, keeping stdout and stderr
available to the target. The bridge sends helper failures directly to
the CLI diagnostic renderer for human or JSON output.

| Operation | Effect |
| --- | --- |
| 26 | Read only LYREN_HOME, PATH or LYREN_TEST_CASE from procfs. |
| 27 | Read metadata without following links and get the effective uid. |
| 28 | Compare a canonical path with the actual driver. |
| 31 | List the usable releases of the tool store in byte order. |
| 12 | Run a declared task with inherited streams. |
| 24 | Supply binary stdin and collect stdout in anonymous files. |
| 25 | Run a custom linker as for 24, then check its x86-64 ELF stdout. |
| 30 | Forward the original CLI argument tail and working directory. |
| 36 | Run one explicit native suite path with empty stdin. |
| 43 | Verify the pinned checker, then validate its status and diagnostic. |
| 45 | Link PROGRAM.o for the active SDK between two Mach-O checks, then publish. |
| 46 | Link a lowered Darwin program privately, run it and remove it. |
| 47 | Print the active SDK path and the linker path that operation 45 uses. |
| 48 | Check an ordinary `.config.lyr` and compile its evaluation program. |
| 49 | Run `lyren new` or `lyren init` with inherited streams. |
| 50 | Resolve the manifest's tool pins, or list the store and bundled lyren. |
| 51 | List, lock or verify the package inputs for `lyren pkg` and `--frozen`. |

For operation 26 a leading equals byte distinguishes an empty value from
an absent variable. Only ENOENT yields the missing kind for operation 27.
Operation 31 walks the store in one process. It skips names with a
newline and entries that break the tool name or version rules, then
prints a tab-separated tool, version and executable for each release
whose directory, `bin` directory and executable pass the operation 27
checks. An inspection error stops the walk, and the driver prints none
of its rows. Operation 25 rereads stdout only after the linker exits
successfully. Operation 30 preserves the driver's exit code.
Operation 50 reads LYREN_HOME and the pin rows on stdin and checks each
pin as operation 31 checks a release. Mode 0 prints the pins for `lyren
toolchain show`. Modes 1 and 2 stop at the first missing or unusable
pin, and mode 2 prints the ID, executable and `bin` directory that the
driver binds, with empty fields for the bundled lyren. Mode 3 prints the
bundled lyren and then operation 31's rows for `lyren toolchain list`. Operation 36
gives the test program LYREN_TEST_CASE on stdin, an empty stdin without it,
and the driver's own stdout, so its report streams as it runs. A failure
adds only the path and exit status on fd 3.
Operation 43 prints nothing for an accepted source and the checker's
`E<code>@<offset>` line without its LF for a rejection. Operation 45
takes the absolute PROGRAM path. It asks xcrun for the SDK path and
refuses one that is not absolute or holds a control byte. Before linking,
PROGRAM.o must be an arm64 Mach-O object. The linker runs with the
inherited environment. It is `/usr/bin/ld`, or the absolute path in
`LYREN_LD` when that is set and not empty. Afterwards PROGRAM.link must be an arm64
executable, and only then does `/bin/mv -f` replace PROGRAM. Linux
helpers refuse it. Operation 47 prints the same checked SDK path, NUL and
the linker path. The driver keys a Darwin product by them, so another SDK
or linker relinks.

Operation 46 reads a little-endian object length, the object and the
program's input on stdin. It writes the object into a new directory from
`mktemp -d /private/tmp/lyren.XXXXXXXX`. A child performs the operation 45
checks around the linker and execs the program on the remaining input,
with the response as stdout and without fd 3. The parent then removes the
three known files and the directory and exits with the program's status.
A link failure reaches the driver on fd 3. A failing program is a result
the driver flags, as for a failing filter. Linux helpers refuse it.

Operation 48 reads an ordinary configuration module on stdin and prefixes
the packaged `configure.lyr` prelude. It runs the sibling `configure` front
end on that unit and then `c0` on the unit and the printed entry, and
writes the B0 program to stdout. Both siblings get an empty environment
and must leave stderr empty. A rejection exits 1 with one `C` or `E`
line, whose offset the helper moves from the unit into the module. A
location in the prelude becomes offset 0. Any other failure reaches the
driver on fd 3. The helper runs nothing from the module.

Operation 49 takes the driver's working directory and lyren's original
arguments, and it keeps the driver's stdin, stdout and stderr. Without a
name, `lyren new` asks for one and for the template on stderr and reads
each answer through LF on stdin, while `lyren --ai new` fails instead.
`lyren init` names the project after its directory. The sibling `scaffold`
filter rejects an invalid name before it writes a record. Before
creating anything the helper rejects an empty or duplicate file name, an
existing or inaccessible file and, for `lyren new`, an existing directory.
It then creates the directory and each file with `O_EXCL` and prints the
project directory. A failed write can leave earlier files of the same
invocation. Every failure reaches the driver on fd 3, naming the path
when there is one. An exit without a diagnostic is a helper failure,
not a result.

Operation 51 reads `1` or `0` for `--frozen`, the `lyren pkg` action, the
absolute workspace directory and the graph on stdin, separated by NUL.
It runs the sibling planner on `@packages`. `list` then prints the
graph, `lock` writes `lyren.lock` and prints its path, and `verify`
compares that file with a fresh lock without rewriting it. Under
`--frozen` the driver has already verified, so `lock` and `verify` do
nothing. Each input row stamps the file at its workspace path, as
[the lock format](../../packages.md#local-packages-and-frozen-builds)
describes. The whole lock is computed before the file is written. A
planner rejection, a missing input, a missing or stale lock and an
unknown action reach the driver on fd 3.

Only an explicitly requested, unbound bare task or adapter name searches
PATH. Relative components resolve in the requested directory. A permission
error is remembered while trying later candidates. An invalid executable
format stops the search immediately. The shim calls chdir and execve
directly. It marks the errno descriptor close-on-exec, so a real exit
127 remains distinguishable from a failed launch.

The host needs procfs, GNU `/usr/bin/readlink` and `/bin/ls --zero`.
These fixed metadata commands run with empty environments. LRP4 limits
each packed request to 32768 bytes including helper fields and NULs.
Large inventories must fit the S0 arena. Supervised delegation preserves
normal exit codes, mapping signals to 128 plus the signal number. Some
uncommon system errors use a generic diagnostic. There is no timeout,
output limit or process isolation.

See the [native test instructions](../../../../tests/compiler/tools/README.md)
for staging and the Linux acceptance criteria.
