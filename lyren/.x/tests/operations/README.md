# Operation programs

These programs run rows of [operations.jsonl](../operations.jsonl)
through the [traversal library](../../../std/traversal/) and
[fixed storage](../../../std/storage.lr). Like the
[services programs](../services/README.md) each one is joined after
`arithmetic.lr`, the traversal library and
[services/io.lr](../services/io.lr). The storage programs also join
storage.lr and [storage_io.lr](storage_io.lr). The
[CLI suite](../../../build/tests/executable.lr) builds each as a
release product and requires status 0, an empty stderr and exactly the
`.out` file of the same name.

| Program | Row | Observed |
| --- | --- | --- |
| [take.lr](take.lr) | operations_zero, run-time part | `collected nothing`, 0 source pulls, over a source whose first pull overflows |
| [count.lr](count.lr) | operations_count | `counted 5`, all 6 pulls of a counted exact span |
| [fold.lr](fold.lr) | operations_fold | `sunk 5` for 10 − 3 − 2 |
| [push.lr](push.lr) | operations_push | `full, returned 9, region unchanged` at capacity 2 |
| [split.lr](split.lr) | operations_split | `10,20,30 \| nothing` for split_at 3 of three words |

Each program also runs adjacent cases. take: one item of the failing
source fails after one pull, two and three items stop without another
source pull, nine items drain the source, and zero items of an ordinary
source pull nothing. count: an empty span, a filter that keeps four of
seven items in eight pulls, an overflowing transform that fails the
count at its third pull, and a take of two from a long span. fold:
appending digits gives 132 for 3, 2 and 123 for 2, 3, a subtraction
below zero fails at item 2, an empty region keeps the initial 10, and
4294967295 is the last total that fits before the next step fails.
push: a pop makes room for the next push, popping an empty vector
reports it, a 4-byte region has capacity zero and returns its first
item, and a 3-byte one holds no vector. split: indices 0 and 1, index 4
refused, a suffix split again from its own start, a get inside and past
it, and an empty slice split at 0.

Each row's expectation was derived by hand from the pull rules in the
[traversal README](../../../std/traversal/README.md) before the first
run. Controls: a take that still polls its source when the budget is
spent prints one source pull and the overflow for the operations_zero
case; a count that stops at the first skip counts 1 of the filtered
items; a split that refuses an index equal to the length refuses the
row; a push that accepts one item past capacity traps after the second
line.

## Not covered

operations_zero also asks to discharge retained obligations, and C0
cannot observe a source's release. operations_push asks for an owned x;
words are copied, so returning x unchanged is the observable part. The
zip, zip_exact and filter rows need a pair item and exact-length
evidence, and the text, map, region and channel rows need APIs that std
does not have yet.
