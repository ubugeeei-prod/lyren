# The face lattice against its rows and truth tables

Suite 56 checks the [face lattice](../../../lyren/compiler/dependent/faces.md)
of the cubical core. [replay.lyr](replay.lyr) joins `arena.lyr` and `faces.lyr`
with each of the two programs below. Nothing else of the checker takes part.

Run the suite alone as the [native replay](../native/README.md) describes, with
the parts of row 56 of [suites.lyr](../suites.lyr). Its directory needs `c3` and
`lower3` of suite 0.

## Rows

[rows.lyr](rows.lyr) reads [kernel.jsonl](../../../lyren/.x/tests/kernel.jsonl)
and gives one line for each row. For `kernel_meet`, `kernel_cover`,
`kernel_subsume` and `kernel_neg` it reads the scenario, computes the answer
and compares it with the row's `expect`. The other rows are pending. The
output must match [rows.txt](rows.txt), so a new row needs a line there.

[wrong.jsonl](wrong.jsonl) is the negative control. Its first row is right and
the others expect a wrong answer: a face that is true or total, one that is
not in normal form, one that lacks a cell and one at the other endpoint. The
run must fail after the last row, and its output must match
[wrong.txt](wrong.txt), which has both answers.

## Truth tables

[tables.lyr](tables.lyr) puts each of four dimensions at 0, at 1 or inside the
interval. A face is the set of the 81 points where it holds, a meet is an
intersection and a join is a union. A substitution moves the point, where a
term has a value among 0, inside and 1 as in Kleene's logic. The normal form
comes from the table alone: the assignments that it allows without any wider
one, in ascending order. A result must be exactly this list.

The program reads one byte, checks that part of the cases and writes K.

| Part | Cases |
| --- | --- |
| 0–2 | Meet, join, cover and equality for all 6,561 pairs of assignments |
| 3–11 | The same for 6,912 pairs of faces of two dimensions: the 48 of i and k with those of i and k, of k and l and of j and l |
| 12–18 | 420 terms in place of a dimension: every literal, every meet and join of two literals, the reversal of every literal and of 200 nested terms such as `(x ∧ y) ∨ z`. Each goes into 41 faces that together have every assignment |

A part takes at most two thirds of the five billion instructions of a native
program.

Fifty-five wrong versions of the library each fail in at least one part. Each
changes one place of `faces.lyr`, such as a meet that ignores a clash, a join
that keeps a subsumed assignment or a substitution into the first cell only.
Four of them are wrong for nested terms alone, for example a reversal that
takes its term for a dimension.
