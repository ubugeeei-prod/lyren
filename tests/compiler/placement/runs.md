# Programs of long runs of bindings

The [value programs](values.md) of what the generator's guide says about
[functions in parts](../../../lyren/generate/parts.md).

| Program | Shows | Observed |
| --- | --- | --- |
| runs_owned | A function of 180 bindings with 30 leaves. A pattern takes two of them apart and a call takes others. | each request and drop, those at the end from the newest leaf to the oldest, then `value 160687` |
| runs_refused | The arena refuses the eleventh leaf, in a late part. | `r!N`, the ten drops, the newest first, then `value 7` |
| runs_arms | The arms of a match in a loop hold long runs, and each takes a leaf from outside. | each turn drops its leaves, then `value 181` |
| runs_inner | A block that is the value of a binding holds a run, and so does the rest behind a local arena. | the leaf in the arena goes before the arena closes, then `value 128` |
| runs_many | 60 leaves that live to the end. | limit 6 at `leaf` |
| runs_moved | A long block that is the value of a binding takes a leaf from outside. | limit 7 at the `let` that starts the part |
| runs_products | Two boxes in a pair that no name takes, and a record with three, live over the end of a part. | the names go first, then the pair, then `value 51` |
| words_past | Five values of 14 words that all live to the end. | limit 6 at `row` |
| last_reads | The last element makes five values, and each read in it can fail. | `value (1, 5000000000, 9, 5000000010, 8)`, in parts |
| last_kept | A box lives over seven reads that can fail, the most that fit. | `heap+50 heap-50`, then `value 42`, without a part |
| last_owner | One read more, so the last element goes to a part, which drops the box. | `heap+50 heap-50`, then `value 52`, in parts |
| last_fails | The last read fails in the part. | `heap+50 heap-50`, then `fail bounds`, in parts |
| literal_names | Five arrays of two `option u64`, which give the names of their elements back. | `value (5000000001, 0)` |
| literal_around | An array holds values from before it, and both are read behind it. | `value (7, 9, 9000000000, 9)` |
| literal_fails | Arrays whose elements can fail. | `value (3, 3)` |

The checker accepts them all but runs_arms, which it leaves unsupported `recursion`,
long or short. The runs of all but runs_many, runs_moved and
words_past give the same values.
