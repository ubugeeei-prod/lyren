# Provenance replay

Suite 40 runs the [provenance scenarios](../../../lyren/.x/tests/provenance.jsonl)
through the [pointer library](../../../lyren/bootstrap/provenance/). For each row with a
[program](../../../lyren/.x/tests/provenance/), [replay.lyr](replay.lyr) joins
the program with the files that it imports, compiles the unit with the suite's
C0 and runs it with empty stdin. The program must exit 0 with an empty stderr.
The first word it prints must be `allowed` when the row allows the access and
`refused` when it does not.

C0 may also reject the unit. That counts only for a denied row, only as
the type mismatch E11 and only at a place inside the program, never inside
the library. The [offset reader](scan/diagnostic.lyr) requires one or more
decimal digits that fit in a `u32` and the closing LF. Without the LF,
`E11@10` used to be read as offset 1. The offset may name EOF, but it
cannot extend into unused space in the read buffer. The listing records the
location relative to the first line of the program:

```text
integer rejected E11 at line 18, column 54
```

A program's first line must repeat its row's id and scenario. A row
without a program is listed as pending. After the rows the suite runs the
adjacent programs that need a unit of their own, last the
[byte model](../../../lyren/.x/tests/provenance/README.md#byte-model)
cross-check. The whole listing must match [rows.txt](rows.txt).

The [scanner](scan/scan.lyr) runs in full Lyren through
[`next_module`](../../../lyren/modules/README.md). Use `bash .x/join.sh`
with the suite tools when joining the replay. Each field search stops
at the current line end, even for a partial key. To check this in a
scratch copy, cut the first row after `"all` and keep the second row
intact. Expect `provenance: row without allow` before any program runs.
The `allow` value must be a complete `true` or `false` followed by a comma
or closing brace on the same line. Change `true` to `truex` in a scratch
row to get `provenance: invalid allow value`. The old reader accepted it
based on its first byte. The same delimiter rule applies after the closing
quote of `id` and `scenario`. These strings use no escaped quotes.

On Darwin, build the runner as CI does, with the binder and the Darwin
process linker, and replace `build` in a private copy of
`tests/compiler/native/run.lyr` so that it lowers to a Mach-O object and
calls `/usr/bin/ld`. Put `c3` and `lower3` in the directory you pass as
the second argument.
