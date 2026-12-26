# Native workspace regression driver

The Linux [fixture builder](../../../.x/workspace.lyr) uses the same compiler,
binder and linker as the [report driver](../../../.x/checks.md).
It replaces [quiet.lyr](../native/quiet.lyr) with [trace.lyr](trace.lyr)
to observe actual planner, interface and lint calls. Both builds use
[workspace_host.lyr](../native/workspace_host.lyr) for tool lookup and cache
keys. Linux executes generated programs from anonymous files using procfs.
On Darwin the [builder](../../../.x/darwin_pack.lyr) links Mach-O objects
with the system linker.

## What the fixture checks

* [diagnostics.lyr](diagnostics.lyr) checks source spans, escaped paths,
  one JSON object per diagnostic, malformed input, usage and dependent checks.
* [workspace.lyr](workspace.lyr) checks binary stdin and stdout,
  frozen builds and reuse.
* [cache.lyr](cache.lyr) checks ordered tool calls, damaged artifacts,
  changed sources and names, lint cache and library inspection.
* [contracts.lyr](contracts.lyr) checks entry ownership, private names,
  version pins and package graph isolation.
* [filter_io.lyr](filter_io.lyr) checks copy boundaries, EOF, exit
  status, partial output before a trap and the report of exhausted fuel.

Two programs of the workspace fixture test tools of the package alone. The
[binder's](../../../tests/compiler/binder/input.lyr) checks what the input filter
leaves for C0 and the binder. The [lowerers'](../../../tests/compiler/lowering/replay.lyr)
runs images that no compiler writes, as filters and as processes.

The workspace fixture stages [coda.lyr](coda.lyr) as its own program.
It builds the tools of Coda with the packaged `lyr` and runs each of them on
an example.

The workspace fixture runs [projects.lyr](projects.lyr) as its own
program. It creates the three templates with `lyr new` and `lyr init`, runs
their check task and answers the `lyr new` prompts on stdin. The program of the minimal
template must print the same in the evaluator as natively. The other suites here make
their S0 projects with the template `s0`. Each
rejected request, including a closed stdin, an empty or overlong answer
and an unknown template, must create nothing. Like the request checks
below it observes only exit status, streams and files, so it also runs
against the Darwin package.

[typed.lyr](typed.lyr) runs as its own program too. It gives the package
fixture the root [typed/root.lyr](typed/root.lyr), whose tasks cover every
action. `lyr` must list, explain, dry-run and plan them as
[typed/transcript.txt](typed/transcript.txt) says, a warm
build must reuse the root's rows, and every rejected root must
stop before `.work` exists. With [typed/members.lyr](typed/members.lyr)
the members own tasks: `app#check` waits for `app#build`, `lyr run -r
build` plans both members' builds in member order, and an invalid last
step stops the plan before the first build. The root's `ci` waits for
`lint`, `app#check` and `shared#build`, and a wait for a value that no
list or two members hold is refused. With
[typed/components.lyr](typed/components.lyr) a `wasip2` profile builds a
component through `adapt_wasip2` and `component_wit` tasks that run
stand-in Lyren programs with `lyr exec`. Its `scalar` profile forbids
simd and threads, and its `validate_wasm` task runs `test`, which passes
only on the features of that profile's row. An unknown, repeated or
conflicting proposal stops the root before `.work` exists. `lyr toolchain`
shows and verifies the root's tool pins, tasks run the pinned tools, and a
missing pin stops a build before `.work` exists.

The workspace fixture also runs [requests.lyr](requests.lyr) and
[rules.lyr](rules.lyr) as one program. It rejects product edges into `.x`,
including symlink aliases and members, dependency cycles and symlinked output
directories before any product action. It checks that adding invalid
development configurations leaves a warm build untouched, that a build
requested from inside nested `.x` directories ignores them, that `lyr test
.x` reports them, and that an edited configuration which keeps the plan
replans without rerunning the action. rules.lyr covers lint tasks that run a
rule of the repository, also in a checkout that it makes with `git init`. A lint
task, a build and a task must also name a missing source and its target in the same
words. The program observes exit status, diagnostics and files on disk rather than
the trace, so it also runs against the Darwin package.

[nested.lyr](nested.lyr) runs as its own program on the workspace in
[nested](nested/.config.lyr), whose package `kit` lists a package that lists
another one. It checks the labels and the build order of nested packages,
the reach of `{super}` below the outermost package and the errors for a
missing, repeated or misplaced child.

[modules.lyr](modules.lyr) runs as its own program on the workspace in
[modules](modules/.config.lyr), where every file imports by name what it uses
of another one. Two libraries and the program each have a function `step`,
and a library names an input like a function of the program. The program,
the library and the suite must work. A program is built with each variant of a
module, and one that has both must stop with `E59`. A program is also built with
each variant of the directory [system](modules/app/system/), and one that mixes
them must stop with `E66`. The same holds for [host](modules/app/host/), whose variants
are packages. The image of the program must
stay the same if its `deps` have another order. Then each edit that leaves an
import or a scope without its module or name must stop the build with `E26` at
that place. Two functions written in blocks can each have a step of one name,
and a step with the name of a later function must stop the build with `E17` at
the step. Both programs share [copies.lyr](copies.lyr).

[single.lyr](single.lyr) runs as its own program on the same workspace, before
anything is built there. It gives `lyr check`, `lyr types`, `lyr exec`
and `lyr test` one file and a lint task one rule. Their imports must lead to
the other files, and an error must stand at its place in the file that it is
about. One of the imported files is larger than the plain C0 reads. The files of
a [`.x` directory](modules/tools/.x/) import from each other, and no other file
can import from them.

[dialects.lyr](dialects.lyr) runs `lyr exec`, `check` and `fmt` on the workspace in
[dialects](dialects/.config.lyr). A package in the full dialect has one with S0 in it,
a directory with a configuration belongs to no plan, and some files have none beside
them. Files in the full dialect find what they import in their package, beside them and
in the library, and never a file in S0. An import counts at each place that its line can
have in the eight bytes that the driver reads at once. `env.package` leads to the package of the file that says it. `lyr build` and
`lyr test` make a program of a target there and keep it until one of its files changes,
and `lyr test` runs a suite of each dialect in one command. The same files are read again after the root names a dialect, with
`--dialect`, with a mistake in a configuration and outside of every workspace.
It also tests the [mixed](mixed/.config.lyr) workspace, where an S0 binary, library and
suite depend on `dialect := full` libraries lowered through `next_module`, checking
execution, standalone `.b0lib` output, cache reuse and invalidation on source and
`next_module` changes, border checks, visibility and `N30`/`N38` refusal diagnostics.

[join.lyr](join.lyr) joins [one file](join/comments.in) with
[join.sh](../../../.x/join.sh). Each line that holds only a comment must come out
empty, so that the others keep their numbers. A multiline string must keep its
lines, also one that starts with `//`.

[darwin_units.lyr](darwin_units.lyr) compiles on Linux what a boot on Apple
silicon binds, because few pull requests run on a
[Mac](../../../.github/CONTRIBUTING.md#a-mac-in-ci). It has no list of its own.
The [boot](../../../.x/boot.sh) joins its first tools for it with
`--mac-units DIR`, and the [list of the packer](../../../.x/darwin_units.lyr) has the others,
so each unit has the text that the boot gives it. A list that names a missing
file stops the join. C0 refuses a name that a unit misses or declares twice, and
a line that asks for memory behind another one.

[coda_tools.lyr](coda_tools.lyr) sends the filters of that list through
[Coda](../../../coda/README.md), lowering each one to `aarch64_macos` and on Linux
to `aarch64_linux`, `loongarch64_linux`, `ppc64le_linux`, `riscv64_linux`,
`s390x_linux` and `x64_linux` as well.
CI starts it after `./x build`. If Coda refuses a filter, it stops with the name
and the reason. Put that line into
[refused.txt](coda_tools/refused.txt) if the filter is right and only too large, and the
reason here. A line there that Coda no longer needs stops the test too. A run ends with
the lines that it left out.

In December 2026 no line stands there. A module that is too large for one pass goes
[without it](../native_darwin.md#a-pass-that-is-too-much), and a line of the output says
so. `check_left_out` tries this with a module of the
[writer of limits](../../../tests/compiler/coda/graph/limits.lyr).
`check_floats` runs the reference rows of
[floats](../../../coda/graph/floats.md) as programs of this machine, since no filter has
floats. `check_references` does the same for [references](../../../coda/graph/references.md)
with [one module](../../../tests/compiler/coda/graph/modules/called.json).

Then [coda_native.lyr](coda_native.lyr) compares each program of Coda with one that
is made without it: on a Mac by the binder and the process linker, and on Linux by
`filter`. The output, the lines for the user and the status have to be the same.
First the filters take the inputs of [runs.txt](coda_tools/runs.txt), and on Linux
Coda's interpreter does as well. Then three filters work on the units of all filters.
After that [draw.lyr](coda_tools/draw.lyr) writes units of S0, each from a seed. A
unit has 24 programs, and each of them runs with seven inputs. They divide by
zero, leave a region, call themselves until the stack is full or spend the whole
budget. A difference names the unit, the program and the input. CI takes the seeds
1 to 6 on Linux and [on a Mac](../../../.github/CONTRIBUTING.md#a-mac-in-ci). Give
others at the end. Linux needs no SDK and no linker, so there they stand behind the
number of jobs. On a Mac `check_links` also compiles some
[functions of C](../../../tests/compiler/coda/linux/README.md#functions-of-c), links them
with programs of Coda and runs these. To run all of it:

```sh
work=$(dirname "$(cat .work/boot-path)") sdk=$(xcrun --sdk macosx --show-sdk-path)
api="lyren/build/native/records.lyr .x/native_host.lyr"
steps=$(echo .x/{build_steps,workspace,darwin_sources,darwin_units,coda_tools}.lyr)
bash .x/join.sh $api $steps lyren/build/tests/coda_{tools,native}.lyr |
  "$work/bind" | "$work/link" > "$work/coda.o"
ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" -lSystem \
  -o "$work/coda-tools" "$work/coda.o"
"$work/coda-tools" "$work/workspace-tools" "$(mktemp -d)" 6 "$sdk" /usr/bin/ld 100 140
```

The workspace fixture also boots a copy of the tree with a broken binder and then
without it. Both times the boot must
[name its step](../../bootstrap/b0/native/README.md#when-a-boot-stops) and the
reason, and leave no install behind.

[limits.lyr](limits.lyr) runs as its own program on the workspace in
[limits](limits/.config.lyr), for which it writes four large parts. A library, a
program and a suite above the limits of the plain C0 must build and run, the
program for each backend. An image that is too long to run must still build as
B0. Past each other [limit of a target](../README.md#limits-of-a-target) all
three must stop with its own message.

[budget.lyr](budget.lyr) runs as its own program on copies of the package
fixture with a small [cache](../README.md#budget-of-the-cache). The filter that
chooses what goes must give the [answers](budget/answers.txt) to one request with
several budgets. Then a build with products of an earlier name evicts the one that
was not used for the longest time, a warm build evicts nothing, and the build after
an eviction leaves the files of a cold one. A running task keeps all of them.
Through a link to the `.work` of another workspace nothing goes.

[writes.lyr](writes.lyr) builds copies of the same fixture four times: from nothing,
again without a change, behind a new comment and behind a changed body. It does so
with room for everything and with a budget of 0. It fixes which files each build may
write. With room, a build without a change writes none, and an edit writes the
product and its key. It prints the bytes of these files, how many of them were the same before, what
the build let go again and the time. A new comment writes the product again with the
same bytes.

[installs.lyr](installs.lyr) runs the program that
[removes old installs](../../bootstrap/b0/native/README.md#old-installs) after a
boot. It makes installs of a few files for each rule and one with the whole
package. That one must stay while its driver runs a program, while its language
server runs and while an editor names it, and then it must go.

[display.lyr](display.lyr) builds the [display](../../../.x/display) of `./x` with
[replay.lyr](display/replay.lyr) in place of its main file. That one hands it the lines
of a log and prints what it would draw. [frames.txt](display/frames.txt) holds the
frames, with `^` for ESC and `<` for a carriage return.

[stale.lyr](stale.lyr) runs as its own program on the workspace in
[stale](stale/.config.lyr). It gives every target an old product of 16
megabytes with a wrong key, which is more to hash than one process has fuel
for, and builds without a label. Then it checks that a failed target ends
the build with one diagnostic, that a process without fuel says so and lyr
names its target, and that a lint task sees what the task before it wrote. A
task whose steps are these builds must end in the same way, and a build must
wait for a lint task that it names. A wrong label between two others must be
reported as if it came alone, before a target is built. Two sources with
[one hash](../../../tests/next/twins/README.md), and two graphs with one, must not
get the product or the plan of each other.
In a second workspace, [lanes](lanes/.config.lyr), this program is the linker
too. It waits until as many targets are linked at once as `--jobs` allows and
fails if there are more. One run of the planner must be enough for all of them.
Any number of jobs must give the same report, for `lyr build` and for
`lyr run`. An `exec` step between two builds fails if a target is linked
beside it.

[check.lyr](check.lyr) also builds a [native program](../next.md#native-programs)
in a fresh directory, runs it and looks for the report of a unit that has not
changed, of one that has and of a damaged program.

[transcript.lyr](transcript.lyr) replays [next/transcript.txt](../../../tests/next/transcript.txt)
in the directory of its sources. Each line `$ ARGS` runs `lyr ARGS`, and
its stdout, stderr and exit status must be the lines that follow. A library
module with many runs has a transcript beside its programs, as
[next/num](../../../tests/next/num/transcript.txt). The
[lanes](../../../tests/lanes/transcript.txt) of `lyr test` and the
[examples](../../compiler/examples/README.md) of the next dialect and of the
dependent checker have a transcript too, and so have the
[examples of the standard library](../../std/examples/README.md). An empty transcript fails. The
[driver](../../../.x/cli_tests.lyr) of [check.lyr](check.lyr) also profiles the suite
of [modules](modules/.config.lyr), where each function must keep its file and line.
Then it replays all transcripts, on Linux and on a
[Mac](../../../tests/compiler/darwin/README.md#run-it). typed.lyr reads its
transcript with the same functions.

The [check job](../../../.github/workflows/check.yml) builds the fixture
executable before running the packaged CLI. Each invocation gets a fresh
directory. The trace records execution separately from reading a tool identity
for a cache key, so a warm build can assert which work it skipped.
