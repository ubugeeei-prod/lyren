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
| runs_nested | The scope of one arena lies in that of another one, with writes through elements that own boxes. | the inner vector goes before the inner arena ends, then the outer one, then `value (3, 2, 3, 40, 6)`, in parts |
| runs_scope_fails | The last expression behind an arena fails in a part. | the vector goes, then the arena ends, then `fail bounds`, in parts |
| runs_scope_owner | The value behind an arena is a box from outside. | the vector goes and the arena ends, and the box lives on until `value 7244`, in parts |
| words_past | Five values of 14 words that all live to the end. | limit 6 at `row` |
| last_reads | The last element makes seven values, and each read in it can fail. | `value (5000000001, 5000000009, 10, 5000000010, 5000000011, 10000000010, 8)`, in parts |
| last_kept | A box lives over seven reads that can fail, the most that fit. | `heap+50 heap-50`, then `value 42`, without a part |
| last_owner | One read more, so the last element goes to a part, which drops the box. | `heap+50 heap-50`, then `value 52`, in parts |
| last_fails | The last read fails in the part. | `heap+50 heap-50`, then `fail bounds`, in parts |
| sure_deep | A failure comes three calls deep, past calls that cannot fail, while two boxes live. | `heap+77 heap+1 heap-1 heap+3 heap-3 heap-77`, then `value (19, 900, 78)` |
| sure_letter | The effect letter of a generic function is a failure in one instance and nothing in the other. | `heap+7 heap-7`, then `value (13, 1, 900)` |
| sure_mutual | Two functions call each other, and only one has a step that fails. | `heap+3 heap-3`, then `value (10, 7, 903)` |
| sure_argument | A call in an attempt cannot fail, but its argument can, while the attempt holds a box or not. | each box dropped once, then `value ((7, 13), (900, 900))` |
| sure_self | A function calls itself in an inner match and fails in a later step, and one that calls itself never fails. | the boxes of each depth, the innermost first, then `value (19, 900, 55)` |
| sure_option | A result whose first word is the tag of an option comes from a call without a check. | `heap+9 heap-9`, then `value (9, 4, none, some 4)` |
| sure_sum | 19 calls in one sum, the most that fit where none can fail. | `value 209` |
| rows_wide | A record of 30 words whose last one is a box goes into a box, and an arena refuses it once. | each box and record dropped once, `r!N`, then `value (44, 900, 50)` |
| rows_turned | Records and tuples made of the words of each other, of numbers, a text and a `none`. | `value ((8, 5000000000, 7), (8, 6000000000, 5), 11, 7000000000, "low", some 3)` |
| rows_dropped | Options and results that hold numbers beside a box, dropped as a whole, also by a failure. | the newer box first each time, then `value (6, 900, 1)` |
| rows_grid | A grid of two rows of 30 words moves in one arm and stays in the other, beside words that change. | `value (139, 34, 5000000000, 1, 112, 8, 6000000000)` |
| literal_names | Five arrays of two `option u64`, whose words are numbers, which take no names. | `value (5000000001, 0)` |
| literal_calls | Three arrays of three records of eight words that a call gives. Each array gives the names of its elements back, and a sum has no part for them. | `value 54` |
| literal_around | An array holds values from before it, and both are read behind it. | `value (7, 9, 9000000000, 9)` |
| literal_fails | Arrays whose elements can fail. | `value (3, 3)` |

The checker accepts them all but runs_arms, which it leaves unsupported `recursion`,
long or short. The runs of all but runs_many, runs_moved and
words_past give the same values.
