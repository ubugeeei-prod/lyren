# Faces and systems against their rows and truth tables

Suite 56 checks the [faces and systems](../../../lyren/compiler/dependent/faces.md)
of the cubical core. [replay.lyr](replay.lyr) builds the three programs below, which
are modules of the checker's package and import `arena.lyr`, `faces.lyr` and
`systems.lyr`. Nothing else of the checker takes part.

Run the suite alone as the [native replay](../native/README.md#run-one-suite)
describes. Its directory needs `c3` and `compact` of suite 0.

## Rows

[rows.lyr](../../../lyren/compiler/dependent/tests/faces/rows.lyr) reads [kernel.jsonl](../../../lyren/.x/tests/kernel.jsonl)
and [transport.jsonl](../../../lyren/.x/tests/transport.jsonl) and gives one line
for each row. The output must match [rows.txt](rows.txt), so a new row needs a
line there. A row that asks for more than faces and systems is pending.

- **Faces.** For `kernel_meet`, `kernel_cover`, `kernel_subsume` and
  `kernel_neg` the program reads the scenario, computes the answer and compares
  it with the row's `expect`.
- **Systems.** Nine rows describe a tube, a path or the methods of a circle in
  words. [problems.jsonl](problems.jsonl) has a reading of each, which is a
  problem with its answer. [problems.lyr](../../../lyren/compiler/dependent/tests/faces/problems.lyr) has the grammar and
  solves it. A reading ends with the scenario and the expectation of its row
  word for word, so a changed row needs a new reading. Both must reject or
  neither.
- **Cases.** The same file has 24 problems without a row. They vary the
  readings, for example with a loop that closes, a corner where both sides
  agree or a face that no side covers.

`u : [k=0 -> c]; compose k [i=0 -> u] a` is the reading of `kernel_bad_base`. The
value u is c where k is 0. The base of the composition along k is a, and its tube
is u on the face i=0. So a and u must agree on i=0 and k=0, but there u is c.

A value has no type here, so a reading leaves out what a row says about types.
`kernel_empty` is a transport for every family, varying or not. `kernel_fun` fixes
a point x, where h is a path from f to g. The checker decides the whole row with
[PRF.POINT.002](../../../lyren/.x/tests/evidence/paths/points.lyr). Whether a type
makes a composition compute stays open, and the answer is then `composition`.

[wrong.jsonl](wrong.jsonl) is the negative control. Its first row is right and
every other row, reading and case has one fault: a wrong answer, other words
than its row, a verdict unlike that of the row, or no row at all. The run must
fail after the last line, and its output must match [wrong.txt](wrong.txt).

## Truth tables

[tables.lyr](../../../lyren/compiler/dependent/tests/faces/tables.lyr) puts each of four dimensions at 0, at 1 or inside the
interval. A face is the set of the 81 points where it holds, a meet is an
intersection and a join is a union. A substitution moves the point, where a
term has a value among 0, inside and 1 as in Kleene's logic. The normal form
comes from the table alone: the assignments that it allows without any wider
one, in ascending order. A result must be exactly this list.

Kleene's logic does not tell the term `i ∧ ¬i` from `(i ∧ ¬i) ∧ (j ∨ ¬j)`, so
[terms.lyr](../../../lyren/compiler/dependent/tests/faces/terms.lyr) has a finer
table for terms. No law relates i to `¬i`. So a term over i and j is a monotone
function of the four truth values `¬i`, i, `¬j` and j, and each of these 168
functions is a term.

Both programs read one byte, check that part of the cases and write K. These are
the parts of `tables.lyr`:

| Part | Cases |
| --- | --- |
| 0–2 | Meet, join, cover and equality for all 6,561 pairs of assignments |
| 3–11 | The same for 6,912 pairs of faces of two dimensions: the 48 of i and k with those of i and k, of k and l and of j and l |
| 12–18 | 420 terms in place of a dimension: every literal, every meet and join of two literals, the reversal of every literal and of 200 nested terms such as `(x ∧ y) ∨ z`. Each goes into 41 faces that together have every assignment |
| 19–27 | All 729 systems with three sides on nine faces of k and l, which include none, all, two edges and the whole boundary: the extent and whether it depends on k or l, then the overlaps and the side that holds under each of the nine faces, and the composition on each of the nine assignments |

Each of the 12 parts of `terms.lyr` has 14 of the 168 terms. The normal form is
checked for the reversal of each term, for its faces, and with i and j exchanged
or j in the place of i. Each term meets and joins 42 others and is compared with
them. Four times two terms take the places of i and j, and one of them does so by
a call.

A part takes at most three quarters of the five billion instructions of a native
program.

## Wrong versions

The suite was tried on all versions of the libraries that change one word and
still build. Such a change takes another field, name, operation, endpoint or
order, or it drops a guard. So a join keeps a subsumed assignment, a reversal
keeps an endpoint or a walk forgets the ambient face. There are 493 of
`faces.lyr` and 80 of `systems.lyr`.

The truth tables refuse 463 and 73 of them. One more has the base of the open box
at the wrong end, which the rows and cases notice. The other 36 compute the same
as the libraries, for example with another position in a cell or another constant
in a match that has only guards.
