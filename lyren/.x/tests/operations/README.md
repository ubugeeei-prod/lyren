# Operation programs

These programs run traversal rows of
[operations.jsonl](../operations.jsonl) through the
[traversal library](../../../std/traversal/). Like the
[services programs](../services/README.md) each one is joined after
`arithmetic.lr`, the library and [services/io.lr](../services/io.lr).
The [CLI suite](../../../build/tests/executable.lr) builds each as a
release product and requires status 0, an empty stderr and exactly the
`.out` file of the same name.

| Program | Row | Observed |
| --- | --- | --- |
| [take.lr](take.lr) | operations_zero, run-time part | `collected nothing`, 0 source pulls, over a source whose first pull overflows |
| [count.lr](count.lr) | operations_count | `counted 5`, all 6 pulls of a counted exact span |
| [fold.lr](fold.lr) | operations_fold | `sunk 5` for 10 − 3 − 2 |

Each program also runs adjacent cases. take: one item of the failing
source fails after one pull, two and three items stop without another
source pull, nine items drain the source, and zero items of an ordinary
source pull nothing. count: an empty span, a filter that keeps four of
seven items in eight pulls, an overflowing transform that fails the
count at its third pull, and a take of two from a long span. fold:
appending digits gives 132 for 3, 2 and 123 for 2, 3, a subtraction
below zero fails at item 2, an empty region keeps the initial 10, and
4294967295 is the last total that fits before the next step fails.

Each row's expectation was derived by hand from the pull rules in the
[traversal README](../../../std/traversal/README.md) before the first
run. Controls: a take that still polls its source when the budget is
spent prints one source pull and the overflow for the operations_zero
case; a count that stops at the first skip counts 1 of the filtered
items.

## Not covered

operations_zero also asks to discharge retained obligations, and C0
cannot observe a source's release. The zip, zip_exact and filter rows
need a pair item and exact-length evidence, and the container and text
rows need APIs that std does not have yet.
