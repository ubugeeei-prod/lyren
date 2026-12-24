# Provenance replay

Suite 40 runs the [provenance scenarios](../../../lyren/.x/tests/provenance.jsonl)
through the [pointer library](../../../lyren/std/ptr/).
[replay.lyr](replay.lyr) joins `origin.lyr`, `loan.lyr`, `foreign.lyr` and
`device.lyr` into one library file. For each row with a
[program](../../../lyren/.x/tests/provenance/), it joins that library,
`io.lyr` and the program, compiles the unit with the suite's C0 and runs
it with empty stdin. The program must exit 0 with an empty stderr. The
first word it prints must be `allowed` when the row allows the access
and `refused` when it does not.

C0 may also reject the unit. That counts only for a denied row, only as
the type mismatch E11 and only at a byte inside the program, never inside
the library. The listing records the byte offset within the program:

```text
integer rejected E11 at program byte 557
```

A program's first line must repeat its row's id and scenario. A row
without a program is listed as pending. After the rows the suite runs the
adjacent programs that need a unit of their own, last the
[byte model](../../../lyren/.x/tests/provenance/README.md#byte-model)
cross-check. The whole listing must match [rows.txt](rows.txt).

On Darwin, build the runner as CI does, with the binder and the Darwin
process linker, and replace `build` in a private copy of
`tests/compiler/native/run.lyr` so that it lowers to a Mach-O object and
calls `/usr/bin/ld`. Put `c3` and `lower3` in the directory you pass as
the second argument.
