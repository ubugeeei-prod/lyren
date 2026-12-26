# Check, run and build the full dialect

`lyr check FILE...` checks a unit of the
[full dialect](../syntax/), and `lyr exec FILE...` runs one that the
checks accept. `lyr build FILE...` makes a
[native program](#native-programs) of it. `lyr new NAME` starts a
[project](README.md#native-binaries-in-new-projects) in this dialect. Many texts call it
the next one, since the toolchain itself is still written in S0.

## Dialects

A package says in which dialect its sources are:

```lyren
let env.std.build.(full, package)

let {pub} project := package (dialect := full,)
```

`full` is Lyren as its [specification](../.x/spec/) describes it. `s0` is
[the part of it](../.x/spec/s0/README.md) in which Lyren itself is written. The text of a
source never decides. `lyr check`, `exec`, `build` and `fmt` take the first of these
that names a dialect:

1. `--dialect full` or `--dialect s0` right behind the command.
2. The `.config.lyr` in the directory of the file, or the next one around it, up to the
   root of the [workspace](../std/build/README.md), which has the same field.
3. A file outside of every workspace is in the full dialect, and a workspace that says
   nothing has S0 sources.

The [language server](../lsp/README.md) takes the same steps for each document that an
editor opens, and it [finds the modules](../lsp/README.md#imports) that the document
imports.

A directory needs no place in the plan of the workspace for this: only its
`.config.lyr` counts. That file itself is always S0. Several files on the command line
are one unit, and the last one chooses. Each lookup is kept in `.work/.config`, so
it costs a run nothing that one could measure. A finding on a file that S0
accepts says so. The [implementation](dialect.lyr) has the rules in one place.

## Units

```text
$ lyr exec hello.lyr
hello next, 5
two\nlines
value retries 3
$ lyr check type.lyr
type.lyr:4:7  error[N30] Expected bool, found u32
  | let n : bool := f 1
  |       ^
```

The [parse filter](../elaborate/) reads the unit first, and then the
[group filter](../elaborate/recursion.md) and the checker read its tree at
the same time. The first finding in this order ends the command. A broken source
shows each of its syntax errors. `lyr exec` then runs `main` in the
[reference evaluator](../interpret/) without compiling it. Each entry of
`log` takes a line, spelled as in a literal, and the last line is main's
value. The program reads no input, but `lyr exec --host RECORD FILE...`
answers what it asks of the host from a [recorded run](../interpret/record.md).

### Modules and files

A file and all that it imports make one unit. Each file is a
[module](../elaborate/modules.md), and an import leads to one place, as in a
[package](packages.md):

| Import | File |
| --- | --- |
| `env.std.text.ascii` | `text/ascii.lyr` of the member `std` of the workspace, or else of the library that comes with `lyr` |
| `env.deps.kit.lines` | `lines.lyr` of the package `kit` of the workspace |
| `env.package.lines` | `lines.lyr` of the package that the importing file belongs to |
| `env.text.lines` | `text/lines.lyr` beside the file that the command names, if that belongs to no package |

`text/lines/lines.lyr` is `env.text.lines` as well, and `kit.lyr` in `kit` is
`env.package` for the other files there. In a package, `std` too, the directory
`.x` may hold a file instead. A part of a path that is no name becomes one with `_`: the
file `match.lyr` is `env.match_`.

```text
$ cat steps.lyr
let {pub} step : u32 -> u32 :=
  | n -> n + 1
$ cat largest.lyr
let env.std.num.u32
let env.steps.(step)

let main :=
  | () -> u32.greatest (step 1) 9
$ lyr exec largest.lyr
value 9
```

An import that leads to no file is N31, and so is one whose file is in S0, since the two
dialects make no unit yet. A file may say its module in a header at its end, such as
`let env.module := env.std.text.ascii`. If that is another one than the import, the file
does not count.

A command may name more files in front of the one with `main`. They come before those that
an import leads to, so a file can stand at any place if its header says the module.
[scale.lyr](../../tests/next/scale.lyr) ends with
`let env.module := env.demo.scale`, and [uses.lyr](../../tests/next/uses.lyr)
starts with `let env.demo.scale.(double)`:

```text
$ lyr exec scale.lyr uses.lyr
twice
value 42
$ lyr check scale.lyr misuse.lyr
misuse.lyr:4:18  error[N30] Expected u32, found bool
  |   | () -> double true
  |                  ^
```

The last file has no header. If it asks for `env.package`, the driver puts the line
`let env.package := env.deps.kit` [in front of it](../elaborate/modules.md), which no
place in a finding counts.

A finding names the file that holds it. [cli/unit.lyr](../cli/unit.lyr) looks for the
files.

### Targets

A `binary` of a package in the full dialect has its root alone as `source`. Its other files
are those that the imports lead to, so `deps` stays empty:

```lyren
let env.std.build.(binary, full, package)

let {pub} app := package (
  targets := [binary (name := "hello", source := "main.lyr")],
  dialect := full,
)
```

`lyr build //app:hello`, `lyr build` and `lyr test //app:hello` make a
[native program](#native-programs) of the host at `.work/PROFILE/app/hello`. Its profile
needs `backend := native`, with or without `optimize`, which changes nothing here.

An S0 `binary`, `library` or `suite` can depend on a `lib` in a `dialect := full`
package, and single-file S0 commands (`lyr check`, `exec`, `types`, `test`) can import
its modules. Before interface linking, the driver checks each full-dialect module with
`lsp_parse`, `next_groups`, `lsp_check` (`M`) and `lsp_settle` (`W`) and lowers it to S0
with [`next_module`](../modules/README.md). A `lib` in a `dialect := full` package also
builds standalone to `.b0lib` under a `b0` profile. The product cache key covers each
full-dialect source, its transitive full-dialect imports and the identities of those
five filters, so warm builds skip lowering while edits or filter updates rebuild. A
module that `next_module` refuses stops the build with `N38` (unsupported form, exit 2)
or `N39` (limit reached, exit 3) at its source place.

### Tests

`lyr test FILE...` takes a suite of either dialect, each by its place, or all by
`--dialect`. One in the full dialect is a program with
[env.std.testing](../std/next/testing.md), which `lyr test` compiles and runs:

```lyren
let env.package.lines.(count)
let env.std.testing.(expect, it, suite)

let main := | () -> with suite (
  with (it "counts lines") (expect "${count "one\ntwo"}" "2")
)
```

As a `binary` of the package it also runs with `lyr test //app:spec`.
[Branch coverage](../test/coverage.md#the-full-dialect) and
[mutation tests](../test/mutation.md#the-full-dialect) take both.

### Expressions at compile time

Both commands also evaluate the
[`comptime` expressions](../elaborate/stages.md) of a
unit that the checks accept, since one without a value stops a build. With
[stage.lyr](../../tests/next/stage.lyr):

```text
$ lyr check stage.lyr
stage.lyr:3:12  error[N34] comptime failed with "zero"
  |     | 0 -> fail "zero"
  |            ^
```

`lyr build` puts the values into the program. A function value or a
record has no literal there yet, so it is N38 at its `comptime`.

| Exit status | Meaning | Codes |
| --- | --- | --- |
| 0 | accepted, and the run or the build completed | |
| 1 | rejected, or a failure reached the caller of `main` or left a `comptime` expression | N1 to N20, N30, N33, N34, N37 |
| 2 | not supported yet by the checker, the evaluator or the generator | N31, N35, N38 |
| 3 | a limit of the parser, the checker, the evaluator or the generator | N21 to N28, N32, N36, N39 |

N1 to N33 are the [codes of the editor](../lsp/README.md#sources-in-the-full-dialect),
the evaluator gives [N34 to N37](../interpret/README.md#reports-for-lyr) and
the generator N38 and N39.
[transcript.txt](../../tests/next/transcript.txt) records each kind.
[cli/next.lyr](../cli/next.lyr) joins the filters.

## Native programs

`lyr build [--memory MIB] FILE... [--out PROGRAM]` checks the unit and compiles it.
Units inside the [direct Coda fragment](../coda/README.md) compile straight
from checked terms through `next_coda`, `optimize`, and the host target
(`x64_linux` to a compact static ELF on Linux, `aarch64_macos` to an arm64
Mach-O object linked with the active SDK on Apple silicon) without passing
through S0 or B0. The report of such a build ends with `through Coda`. If one of
these filters refuses the unit with a line such as `unsupported type@12` or
`limit steps@0`, the [S0 generator](../generate/README.md) compiles it, and so it does
each unit with `comptime`. On Linux [the passes of Coda](../generate/program.md#through-coda)
make most of these programs faster as well. What each of the two ways reads is ready by
then, since
[its tools](../cli/next.lyr) run beside the checks. A filter that ends in any other way
has an error. If that is `next_coda`, the build stops with
`The direct compiler failed in next_coda`. Behind it the program still has another way,
so the build takes that and says `Coda failed in optimize: G6@sum.0.2, so this program is
built without it.` Such a line is a fault of Lyren and worth an issue.
The program prints what `lyr exec` prints and needs nothing of Lyren
to run:

```text
$ lyr build total.lyr --out total
   Built  total  100136 bytes
$ ./total
adds up to 42
value 42
$ lyr build total.lyr --out total
  Reused  total  100136 bytes
```

Without `--out` it is `.work/next/total` in the current directory, named after
the last file of the command. `--out` never replaces a source file, neither one whose name ends
in `.lyr` nor one of the unit.
`.work/next/.cache` keeps the program of each unit under the digest of its
source, the tools and, on a Mac, the SDK and its linker. The `.key` beside it has
the whole source and names the others. A unit is `Reused` only if all of that is
the same, since two sources can have
[one digest](../../tests/next/twins/README.md). Builds at the same time do not
disturb each other, also those of one unit: the first one makes the program, and
the others wait for it.
You can delete the directory when no build runs.

`lyr exec --native FILE... [-- ARGUMENT...]` builds the unit in the same
way and runs the program from there with these arguments. Only a native program
reads arguments, its input and files, through the [host module](../std/next/host.md):

```text
$ lyr exec --native tests/next/host/cat.lyr -- notes.txt
some notes
```

A program of the generator has 256 MiB for its [machine](../generate/program.md) and takes
of that what it touches. `--memory` in front of the files gives it 16, 32, 64, 128, 256, 512
or 1,024 MiB, as `lyr exec --native --memory 64 FILE...` does. Linux starts no program
that asks for more than the computer has. A unit with this option always takes the
generator, since a program of `next_coda` has a size of its own. A
program with [other workers](../generate/turns.md#tasks-on-other-workers) has 15 MiB and
takes no `--memory`.

A `main` that gives an [exit](../.x/spec/30-execution.md#program-entry) says the
status of the program itself, also in the evaluator. Any other program ends with the
status that the table above gives a run. A failure that reaches the caller of `main` is 1
with `main failed with oom`, and a full table of its [machine](../generate/program.md)
is 3 with `Not completed: the text space is full`. It names no place, since a program
does not know its source. About 1,900 calls of a small function may wait for one
another, and one more is 3 with `Not completed: the call stack is full`. A function that
calls itself last is a loop and waits for nothing.

A loop without an end runs until somebody stops the program. Only one that
[the process linker](../generate/program.md#through-coda) makes, since it reads a file or
does more with the system than to write, ends with 1 and `Out of fuel` after 1,280 billion
instructions of B0, which can be a few seconds.

A program of the direct Coda way ends as any
[program of Coda](../../coda/system/README.md#how-a-program-ends) when its stack is
full: with 2 and `total: Out of stack`, after far more waiting calls. A unit whose
`main` may fail takes the way of the generator, so its program says which failure it was.

The generator compiles less than the evaluator runs. It says N38 at the first
part that it lacks, and N39 where it reaches one of its
[limits](../generate/limits.md):

```text
$ lyr build hello.lyr
hello.lyr:11:10  warning[N38] Not compiled yet: unsupported input
  |   | () : retries -> (
  |          ^
  = help: Run it in the evaluator with lyr exec.
```

It compiles functions, also generic ones and those that take or give a function,
integers, bools, texts, options of a `u32`, sums whose fields are a `u32` or a
sum, boxes, cells, arenas and `attempt`. It does not compile these yet, see the
[whole list](../generate/README.md#not-yet):

- products, records and other nominal types
- a function value that holds an owner, a provider or a handler, and a match that
  chooses between two functions
- results, `fail` and futures
- options and fields of other types, and constructors with three fields
- a `main` that gives anything but an integer, a bool, a text, `()`, an
  `exit` or an option of a `u32`
- a function with more than about 43 steps in a row, which is N39

[cli/program.lyr](../cli/program.lyr) joins the filters, and
[its programs](../generate/program.md) have a page with the memory that they
take and [how fast they are](../generate/program.md#speed).
