# Programs with the library modules

Suite 53 runs programs that need input. A suite cannot check them, since it has
none of its own.

| Program | Modules of [lyren/std](../../../lyren/std/README.md#modules) | Inputs and what it has to print |
| --- | --- | --- |
| [lines.lyr](lines.lyr) | `io.input` and `io.print` | [lines.txt](lines.txt) and [lines.out](lines.out). [last.txt](last.txt), whose last line has no end, and [last.out](last.out) |
| [values.lyr](values.lyr) | `encoding.json` with `print_source` | [values.txt](values.txt) and [values.out](values.out) |
| The programs in [make](../../../lyren/bootstrap/text/unicode/make/) | [text.unicode](../../../lyren/bootstrap/text/unicode/README.md#make-a-table-again) | [kinds.txt](unicode/kinds.txt), [clusters.txt](unicode/clusters.txt), [cases.txt](unicode/cases.txt) and [forms.txt](unicode/forms.txt) in [unicode](unicode/), a few lines of the data files under the digests of the whole files, and beside them the tables of these lines |

A program that prints a table also has to stop with status 1 at an input that
does not start with the digests.

[make/searched.lyr](../../../lyren/bootstrap/text/unicode/make/searched.lyr) reads no input. What it
prints has to be the [tables](../../../lyren/std/text/normal/forms.lyr) of
`env.std.text.normal`, so nobody can change these by hand.

[replay.lyr](replay.lyr) joins each program with its modules by
[join.sh](../../../.x/join.sh), and the compiler of this checkout builds it. The
other modules have suites in the `.config.lyr` of their package, which
`./x std_tests` runs.

Run the suite alone as the [native replay](../native/README.md#run-one-suite-again)
describes.
