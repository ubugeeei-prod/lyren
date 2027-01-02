# Text tables

[Text](text.md) · [Source](text/table.lyr) · [Mail report](examples/letter.lyr)

`env.std.text.table` lays out rows of strings. Both functions consume a
`list (list string)` in row order and borrow the list of column alignments.
Choose `left`, `middle` or `right` for each column. Missing alignments mean
`left`. A centered cell with an odd amount of spare room gets the extra
space on the right.

For example, take a heading with `item` and `count`, followed by a row
with `茶` and `3` and one with `cups` and `12`. For left and right
alignment, `table.aligned "  " sides rows` gives

```text
item  count
茶        3
cups     12
```

The [terminal width](text.md#terminal-columns) of 茶 is two cells. A combining
accent adds no cell to a letter. The same measurement applies to each line
of a cell and to each escaped Markdown cell. A short row has empty cells
at its end. No operation truncates a cell to fit a screen.

## Plain output

`aligned` inserts its first argument between columns. An LF or CRLF within
a cell starts a new line in that column. A final break finishes the current
line. The next row starts after the tallest cell. A lone CR stays in the
cell. Each output line loses trailing ASCII spaces and ends with LF, even
for a row with no cells. No rows give the empty string.

## Markdown output

`table.markdown sides rows` makes the first row the heading and adds a
rule with at least three columns of source text per cell. A pipe becomes
`\|` and an internal line break becomes `<br>`. Other Markdown keeps its
meaning. With the same input the result is

```text
| item | count |
| ---- | ----: |
| 茶   |     3 |
| cups |    12 |
```

If no row contains a cell, the result is empty. Both functions allocate
and can fail with `oom`. The Markdown function also has the `state` effect
of the [shared escaping and alignment rules](text/rules/alignment.lyr).
It edits the output buffers it creates.

The [examples](../../tests/stdlib/text/table/cells.lyr) cover empty cells,
controls, combined characters, mixed line endings and alignment.
The [native cases](../../tests/stdlib/text/table/long.lyr) compare the
byte counts of long escaped content and many short rows with the
[S0 cases](../bootstrap/text/table_spec.lyr).
