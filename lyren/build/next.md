# Check and run the next dialect

`lyren check --next FILE...` checks a unit of the
[next dialect](../syntax/), and `lyren exec --next FILE...` runs one that the
checks accept. S0 stays the default, and nothing infers the dialect.

```text
$ lyren exec --next hello.lyr
hello next, 5
two\nlines
value retries 3
$ lyren check --next type.lyr
type.lyr:4:7  error[N30] Rejected by the type check
  | let n : bool := f 1
  |       ^
```

The [parse filter](../elaborate/), the
[group filter](../elaborate/recursion.md) and the checker read the
unit in turn, and the first finding ends the command. A broken source
shows each of its syntax errors. `lyren exec --next` then runs `main` in the
[reference evaluator](../interpret/) without compiling it. Each entry of
`log` takes a line, spelled as in a literal, and the last line is main's
value. The program reads no input.

Several files make one unit, joined in the order of the command. Each is a
[module](../elaborate/README.md#modules), and any other file imports from it by
its path, whatever the order. A file names its module in a header at its end.
Without one its own path does, as in a [package](packages.md): `steps.lyr` is
`env.steps`, and both `text/lines.lyr` and `text/lines/lines.lyr` are
`env.text.lines`. The last file is the root of the unit. It needs no name and
holds `main`. A finding names the file that holds it. No command looks for a
file that an import may mean.

```text
$ lyren exec --next scale.lyr uses.lyr
twice
value 42
$ lyren check --next scale.lyr misuse.lyr
misuse.lyr:4:18  error[N30] Rejected by the type check
  |   | () -> double true
  |                  ^
```

[scale.lyr](../../tests/next/scale.lyr) ends with
`let env.module := env.demo.scale`, and [uses.lyr](../../tests/next/uses.lyr)
starts with `let env.demo.scale.(double)`. A part of a path that is no name
becomes one with `_`: `my-lib/2d.lyr` is `env.my_lib._2d`, and `match.lyr` is
`env.match_`.

Both commands also evaluate the
[`comptime` expressions](../elaborate/README.md#values-at-build-time) of a
unit that the checks accept, since one without a value stops a build. With
[stage.lyr](../../tests/next/stage.lyr):

```text
$ lyren check --next stage.lyr
stage.lyr:3:12  error[N34] comptime failed with "zero"
  |     | 0 -> fail "zero"
  |            ^
```

| Exit status | Meaning | Codes |
| --- | --- | --- |
| 0 | accepted, and the run completed | |
| 1 | rejected, or a failure reached the caller of `main` or left a `comptime` expression | N1 to N20, N30, N33, N34, N37 |
| 2 | not supported yet by the checker or the evaluator | N31, N35 |
| 3 | a limit of the parser, the checker or the evaluator | N21 to N28, N32, N36 |

N1 to N33 are the [codes of the editor](../lsp/README.md#next-dialect-sources),
and the evaluator gives [the others](../interpret/README.md#reports-for-lyren).
[transcript.txt](../../tests/next/transcript.txt) records each kind.
[cli/next.lyr](../cli/next.lyr) joins the filters.
