# Local toolchains

A workspace can pin the exact versions of its programs. This page continues
the [workspace configuration](README.md).

A [workspace root](../std/build/#workspaces) lists its pins as values. Each
one names a program and one exact version. Package editions remain
independent.

~~~lyren
let env.std.build.(member, run, task, tool, workspace)

let report := task (name := "report", action := run ["cc", "--version"])

let {public} demo := workspace (
  members := [member (name := "app", path := "app")],
  tools   := [
    tool (name := "lyren", version := "s0_7"),
    tool (name := "cc",    version := "2.1-rc3"),
  ],
  tasks   := [report],
)
~~~

## Install a tool

Use an absolute `LYREN_HOME` pointing to a trusted, user-owned directory
outside the project. The layout for the example is
`LYREN_HOME/tools/cc/2.1-rc3/bin/cc` and, for an external driver,
`LYREN_HOME/tools/lyren/s0_7/bin/lyren`. Directory names can contain spaces.
Colons and control characters in `LYREN_HOME` are invalid. On Unix, the
store directories and named programs must belong to the current user
and must not be group- or world-writable. Use real directories and
nonempty, executable regular files. Symlinks in the store are refused.
Trust the entire contents of each selected bin directory.

Use lowercase ASCII letters and digits in a version, with single dots,
hyphens or underscores between nonempty parts. An empty value, a path,
a range or a wildcard is invalid (C5). No tag is expanded. A tool name has
small letters, digits and underscores, and a name listed twice is C6. A
package pins no tools.

## Inspect the pins

* `lyren toolchain list` lists the bundled image and usable local executables
  in name and version order, even outside a workspace.
* `lyren toolchain show` prints the path of the nearest root `.config.lyr` and
  one tab-separated name, version and location or status per pin.
  Missing and unusable tools are visible.
* `lyren toolchain verify` checks every pin without executing any tool.
  Success is silent. An unavailable pin gives a nonzero status.

The bundled compiler provides exactly `lyren s0_7`. A matching local
executable takes precedence. If its version directory exists but is
incomplete or unsafe, selection stops. With no `LYREN_HOME` only the bundled
image is available. Other versions always require the exact local
executable. An unpinned workspace keeps its current driver and PATH.
Verification checks the layout and file permissions. It cannot attest to
the contents of a local executable or guarantee that the OS can run it.

## Run a task with the pinned tools

Run `lyren run report` from the example workspace or a subdirectory.
Each invocation discovers the nearest enclosing workspace, walking past
packages. Selection runs before `tasks`, `run` (including dry
runs), `build`, workspace `test`, workspace `lint` and `pkg`. A missing
pin stops the command before any task, build or lockfile write. A selected
external lyren receives the original arguments, working directory, streams
and child PATH. Its exit status is preserved. File-only commands,
help and toolchain inspection remain available for troubleshooting.

Selected bin directories precede the inherited PATH in the order of the pins
for task and adapter processes. Bare program names that match a binding
use the selected executable directly, including the bundled lyren. Explicit
paths remain explicit. Arguments are passed literally. There are no
downloads, shell hooks, implicit project scripts or changes to the parent
shell. Changing directories alone executes nothing. Only the next lyren
invocation reads the new workspace.
