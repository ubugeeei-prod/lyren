# Input and output of the library modules

Suite 53 runs two programs. A suite cannot check them, since it has no input of
its own.

| Program | Modules of [lyren/std](../../../lyren/std/README.md#modules) | Inputs and what it has to print |
| --- | --- | --- |
| [lines.lyr](lines.lyr) | `io.input` and `io.print` | [lines.txt](lines.txt) and [lines.out](lines.out). [last.txt](last.txt), whose last line has no end, and [last.out](last.out) |
| [values.lyr](values.lyr) | `encoding.json` with `print_source` | [values.txt](values.txt) and [values.out](values.out) |

[replay.lyr](replay.lyr) joins each program with its modules by
[join.sh](../../../.x/join.sh), and the compiler of this checkout builds it. The
other modules have suites in the `.config.lyr` of their package, which
`./x std_tests` runs.

Run the suite alone as the [native replay](../native/README.md) describes, with
the parts of row 53 of [suites.lyr](../suites.lyr).
