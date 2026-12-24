# Native workspace regression driver

The Linux [fixture builder](../../../.x/workspace.lr) uses the same compiler,
binder and linker as the [report driver](../../../.x/checks.md).
It replaces [quiet.lr](../native/quiet.lr) with [trace.lr](trace.lr)
to observe actual planner, interface and lint calls. Both builds use
[workspace_host.lr](../native/workspace_host.lr) for tool lookup and cache
keys. Linux executes generated programs from anonymous files using procfs.
On Darwin the [builder](../../../.x/darwin_pack.lr) links Mach-O objects
with the system linker.

## What the fixture checks

* [diagnostics.lr](diagnostics.lr) checks source spans, escaped paths,
  one JSON object per diagnostic, malformed input, usage and dependent checks.
* [workspace.lr](workspace.lr) checks binary stdin and stdout,
  frozen builds and reuse.
* [cache.lr](cache.lr) checks ordered tool calls, damaged artifacts,
  changed sources and exports, lint cache and library inspection.
* [contracts.lr](contracts.lr) checks entry ownership, private names,
  version pins and package graph isolation.
* [filter_io.lr](filter_io.lr) checks copy boundaries, EOF, exit
  status and partial output before a trap.

The workspace fixture stages [coda.lr](coda.lr) as its own program.
It builds the Coda compiler and RPN sample with the packaged `lr` and
runs the native Coda replay against them.

The workspace fixture runs [projects.lr](projects.lr) as its own
program. It creates both templates with `lr new` and `lr init`, runs
their check task and answers the `lr new` prompts on stdin. The minimal
template's typed root must list its tasks and explain and plan `check`
exactly like the app template's manifest. Each
rejected request, including a closed stdin, an empty or overlong answer
and an unknown template, must create nothing. Like the request checks
below it observes only exit status, streams and files, so it also runs
against the Darwin package.

[typed.lr](typed.lr) runs as its own program too. It gives the package
fixture the typed root [typed/root.lr](typed/root.lr) or the manifest
[typed/manifest.lr](typed/manifest.lr), which declares the same tasks.
Both must list, explain, dry-run, plan and run the same tasks, a warm
build must reuse the typed root's rows, and every rejected root must
stop before `.work` exists. With [typed/members.lr](typed/members.lr)
the members own tasks: `app#check` waits for `app#build`, `lr run -r
build` plans both members' builds in member order, and an invalid last
step stops the plan before the first build. The root's `ci` waits for
`lint`, `app#check` and `shared#build`, and a wait for a value that no
list or two members hold is refused. With
[typed/components.lr](typed/components.lr) a `wasip2` profile builds a
component through `adapt_wasip2` and `component_wit` tasks that run
stand-in Lyren programs with `lr exec`. Its `scalar` profile forbids
simd and threads, and its `validate_wasm` task runs `test`, which passes
only on the features that a manifest's profile with the same fields
publishes. An unknown, repeated or conflicting proposal stops the root
before `.work` exists. A typed root's tool pins are
shown, verified and bound like a manifest's, and a missing pin stops a
build before `.work` exists.

The workspace fixture also runs [requests.lr](requests.lr) as its
own program. It rejects product edges into `.x`, including symlink
aliases and members, dependency cycles and symlinked output directories
before any product action. It checks that adding invalid development
configurations leaves a warm build untouched, that a build requested
from inside nested `.x` directories ignores them, that `lr test .x`
reports them, and that a manifest edit which keeps the plan replans
without rerunning the action. It observes
exit status, diagnostics and files on disk rather than the trace, so it
also runs against the Darwin package.

[nested.lr](nested.lr) runs as its own program on the workspace in
[nested](nested/.config.lr), whose package `kit` lists a package that lists
another one. It checks the labels and the build order of nested packages,
the reach of `{super}` below the outermost package and the errors for a
missing, repeated or misplaced child.

[stale.lr](stale.lr) runs as its own program on the workspace in
[stale](stale/.config.lr). It gives every target an old product of three
megabytes with a wrong key, which is more to hash than one process has fuel
for, and builds without a label. Then it checks that a failed target ends
the build with one diagnostic and that lr names a target whose process ran
out of fuel.

[transcript.lr](transcript.lr) replays [next/transcript.txt](../../../tests/next/transcript.txt)
in the directory of its sources. Each line `$ ARGS` runs `lr ARGS`, and
its stdout, stderr and exit status must be the lines that follow. The
driver of [check.lr](check.lr) runs it after its own checks, on Linux and
on Darwin.

The [check job](../../../.github/workflows/check.yml) builds the fixture
executable before running the packaged CLI. Each invocation gets a fresh
directory. The trace records execution separately from reading a tool identity
for a cache key, so a warm build can assert which work it skipped.
