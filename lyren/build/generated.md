# Generated files

[Driver](README.md) · [Build library](../std/build/README.md)

A `generated` target of [env.std.build](../std/build/) describes one run of a pinned tool
that writes one file. A build runs it before it reads that file. So a library can have the
file as its source:

```lyren
let env.std.build.(binary, generated, lib, package, tool)

let tables := generated (
  name      := "tables",
  output    := "tables.lyr",
  tool      := tool (name := "gen", version := "1.0"),
  arguments := ["--from", "words.txt", "--to", "tables.lyr"],
  inputs    := ["words.txt"],
)

let words         := lib (name := "words", source := "tables.lyr")

let app           := binary (name := "app", deps := [words])

let {pub} project := package (targets := [tables, words, app])
```

| Field | Meaning |
| --- | --- |
| `output` | The one file that the run writes |
| `tool` | The program `LYREN_HOME/tools/NAME/VERSION/bin/NAME`, as in the [store of pinned tools](toolchains.md). The workspace need not list it |
| `arguments` | Each one arrives as it is. No shell reads them |
| `inputs` | The files that the run may read. One of them can be the output of another generated target, which then runs first |
| `expect` | `utf8_text` by default, which also refuses a zero byte, or `raw_bytes` |

All paths are below the directory of the package, and none can be a link or enter `.x`. The
[planner](plan/generators.lyr) refuses two targets with one output, a target that needs
itself and a path that leaves the package, before anything runs.

## When a generator runs

- `lyr build` brings every output up to date first. `lyr build LABEL`, `run`, `test` and
  `check` do that for the sources that they need, and `lyr build //PACKAGE:NAME` for one
  generated target. A command that takes files knows no targets and runs none.
- The [object of a library](objects.md) waits for a program that links it or a generator that
  reads it.
- `lyr plan` shows the target with its `expects` and `input` rows and runs nothing.
- A file that only an import finds is no source of a target. Name it as the
  source of a library, and every build that depends on the library makes it.
- An output stays as it is while nothing changed in the texts of the inputs, the program of
  the tool, the version, the arguments, the paths and `expect`. The key is below
  `.work/.generated`.

## What a run may do

1. lyr makes an empty directory below `.work/.generated` and copies the inputs into it.
2. The program runs there with the arguments. Its environment has only a `PATH` with the
   directory of the tool, `/usr/bin` and `/bin`. Its input is empty. What it prints goes to
   stderr of lyr.
3. It has to end with the status 0, leave the inputs as they are and write the output and no
   other file. Otherwise the build stops and says which rule was broken. The directory then
   stays for a look until the next run.
4. lyr checks `expect` and moves the file to its place in the package.

lyr does not lock the program in. One that opens a file by an absolute path, asks for the
time or uses the network breaks the key without a message. So pin tools that do not.

## Files in the package

The output lies in the package like a file that a person wrote. So imports, the editor and
`lyr check FILE` need nothing new, and `lyr lint` skips it. Leave it out of the repository
with `.gitignore`, or commit it. A committed file that is equal to a new output counts as
written. lyr never writes over a file that differs from what it wrote last, and says so. If
you commit an output, name it in `verbatim` of the workspace, so that `lyr fmt` leaves it
alone.

`lyr.lock` has the inputs and not the outputs, since these follow from the inputs and from
the rows of the target.

The [checks](tests/generated_checks.lyr) run a [generator](tests/generated/gen.sh) that
breaks each rule in turn.
