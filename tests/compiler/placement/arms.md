# Programs of arms that take values

The [value programs](values.md) of a match whose arms move a value from outside it. The
generator's [lowering](../../../lyren/generate/lowering.md)
says who owns the value then. Each tree prints its number when it comes and when it
goes, so the lines of a run show the order.

| Program | Shows | Observed |
| --- | --- | --- |
| given_ends | One arm moves the second of three trees, and the other arm none. Both leave the rest to the end of the function, the newest first. | `heap-2 heap-3 heap-1`, `heap-6 heap-5 heap-4`, then `value (2, 1)` |
| given_nested | A match in an arm of another match. | `heap-2 heap-3 heap-1` where the inner arm moves the second, then `value (2, 10, 9)` |
| given_after | Every arm moves both trees, each in its own order, and the function goes on. | `heap-2 heap-3`, `heap-5 heap-4`, then `value (6, 21)` |
| given_own | What the pattern of an arm names goes before what the match gave the arm. | `heap-1 heap-2 heap-9` for the first call, then `value (3, 9, 7)` |
| given_built | A loop hands a list from turn to turn, and its last arm gives it back. | `heap+N` six times, then `value 321` |
| given_box | An arm that names the box of a value takes it, and gives it back or ends with it. | Each box once, `heap-5 heap-9 heap-4`, then `value 3` |
| given_kept | One arm of a match in the middle of a function moves a tree, and the other would keep it for what follows. | unsupported expression at `a` |
| given_inner | A match gives its arm the value, but that arm ends before the function does. | unsupported expression at `b` |
| given_newer | Both arms move a tree that is older than one that stays. A failure in an arm would drop them in the wrong order. | unsupported expression at `a` |

Two more look at a value through a loan, and their arms take nothing:

| Program | Shows | Observed |
| --- | --- | --- |
| shown_boxes | A function names the boxes of a list twice before the list is taken apart. | No box goes before `heap-4 heap-N heap-5` at the end, the box that the arm names first, then `value 4` |
| shown_temporary | A pattern looks two levels into a tree that is made for the call. | The tree goes after the call, `heap-4` to `heap-1`, then `value 14` |

The rows given_early, given_late and given_none of the
[adjacent cases](README.md#adjacent-cases) let a request fail before the move, after it
and in an arm without one.

The checker accepts them all, and the evaluator gives the same values, with 3 for
given_kept, 7 for given_inner and 5 for given_newer.
