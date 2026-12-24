# Input and output of the library modules

Suite 53 runs [lines.lyr](lines.lyr), a program with the modules `io.input` and
`io.print` of [lyren/std](../../../lyren/std/README.md#modules). It reads
[lines.txt](lines.txt) and [last.txt](last.txt) and has to print
[lines.out](lines.out) and [last.out](last.out). A suite cannot check this, since
it has no input of its own.

[replay.lyr](replay.lyr) joins the program with its modules by
[join.sh](../../../.x/join.sh), and the compiler of this checkout builds it. The
other modules have suites in the `.config.lyr` of their package, which
`./x std_tests` runs.

Run the suite alone as the [native replay](../native/README.md) describes, with
the parts of row 53 of [suites.lyr](../suites.lyr).
