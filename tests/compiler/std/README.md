# Suites of the library modules

Suite 53 runs what checks the
[modules](../../../lyren/std/README.md#modules) of `lyren/std`. No target of a
`.config.lyr` names them yet, so neither `lyren test` nor `lyren run check`
reaches them.

[replay.lyr](replay.lyr) lists the modules, each after the ones that it
imports, and their suites. It joins every module and the
[test runtime](../../../lyren/test/README.md), each with its header, and then
one suite as its reader writes it. The compiler of this checkout builds the unit,
and the program prints its cases. A module `num/bits` is closed as
`env.package.num.bits`, so the sources are joined without an edit.

[lines.lyr](lines.lyr) is a program with `io.input` and `io.print`. It reads
[lines.txt](lines.txt) and [last.txt](last.txt) and has to print
[lines.out](lines.out) and [last.out](last.out).

Do not add a module here. Declare its library and its suite in the
`.config.lyr` of the package, and take those of this list out as they move there.

Run the suite alone as the [native replay](../native/README.md) describes, with
the parts of row 53 of [suites.lyr](../suites.lyr).
