# Programs of wide values

The [value programs](values.md) of what the generator's guide says about the
[40 words](../../../lyren/generate/README.md) of a value, and what the checker and the
evaluator say of them. tuple_long, record_long and option_wider there have one word more.

| Program | Shows | Observed |
| --- | --- | --- |
| row_tuple | A tuple of 40 words, the most that a value has. | `value (1, 2, 3, ..., 40)` |
| row_option | A result with 39 words behind its tag. | `value err (1, 2, 3, ..., 39)` |
| row_full | A record of 40 words is made, given on and held by a function value. | `value 5000001010` |
| row_parts | A function value holds 40 words that a call gave and its call follows, so the function goes on in parts. | `value 46` |
| row_owner | The last of 40 words is a box. | `heap+5 heap-5 heap+6 heap-6`, then `value 90` |
| row_given | An input whose last word of 40 is a box. | `heap+5 heap-5`, then `value 1` |
| row_last | A box at the 14th word of the inputs. | `heap+20 heap-20`, then `value 20` |
| row_past | A box at the 15th word. | `heap+20 heap-20`, then `value 20` |
| row_boxed | Two records of 31 words are alive at once, each in a box. | `heap+105 heap+N heap+160 heap+N heap-105 heap-160`, then `value (51, 216, 6)`. A box that a pattern opens tells no drop |
| row_held | A function value with 41 words. | unsupported input at `ends` |
| rows_copied | A record of 20 words is copied and changed, and the next calls read it from its cells. | `value (103124, 110012, 2085, 2190)` |
| rows_changed | A part saves the first argument before the second writes the same cells. | `value (103229, 2085, 2190)` |
| rows_order | The same with 16 words, where they fit: a call, a call in a call, an arm and an index behind the copy. | `value ((103225, 1619), (206340, 1619), (103116, 1619), ok 103121, err bounds)` |
| rows_escape | The last word of a 31-word result is a box. Naming it in the next part preserves its local arena. | rejected region at `a` |
| rows_intervening | A pipeline part returns 31 words before another argument overwrites the kept words or fails. | `pass` before `later` and one box dropped on each path, then `value (123, err 42)` |
| rows_lent | Two 20-field mutable records (39 and 40 words) pass as `ref` across repeated, nested, piped, mutated and tail calls without spending caller frame words, while 2,500-turn recursive `ref` tail calls over local, returned-field, selected, 21-place and split-part prefix-input scopes stay frameless and zero-word call results survive loop and part splits. | balanced vec allocations, then `value (ok (59, 59, 61, 23, 29), (ok 140, ok 64), (5000, 2502, 3770, 2500, 820, 18))` |
| rows_both | Two records of 20 words, each in cells made from what a call gave. | `value (103203, 110203, 2085)` |
| rows_picked | A call takes one such record from a local and one from another call, and the function goes on in a part before the result has names. | `value (2190, 103)` |
| rows_read | One expression reads five elements of 20 words and a field of a sixth. | `value 10223` |
| owners_most | A record with 14 boxes and four numbers between them. | each box requested and dropped once, then `value 18` |
| owners_past | A record with 15 boxes. | unsupported input at `r` |
| owners_ends | A box at both ends of a record of 40 words. | `heap+100 heap+200 heap-200 heap-100`, then `value 338` |
| owners_mixed | Two inputs of 11 words have their boxes between numbers. | six boxes, each dropped once, then `value 1063` |
| owners_fails | The same callee fails while it holds a box of each. | the same drops, then `fail bounds` |
| owners_apart | Two boxes behind 15 numbers. The result is the one from the heap, not the one from the arena that closes. | `a+2 heap+1 a-2 heap-1`, then `value 1` |
| owners_escape | The result is the other one. | rejected region at `a` |
| owners_held | The result comes out of an option behind the numbers. | `a+2 heap+1 a-2 heap-1`, then `value 1` |
| owners_held_escape | That option holds the box from the arena. | rejected region at `a` |

The checker rejects owners_escape for `region` as the generator does,
since the callee gives back the box of `a`. It leaves owners_held_escape
and rows_escape unsupported for `region`. It accepts the other programs,
including owners_apart and owners_held, whose
callee never reads the input that the box of `a` fills, see
[inputs that a callee never reads](../../../lyren/elaborate/regions.md#inputs-that-a-callee-never-reads).
The evaluator gives the same values for the ones that the checker accepts, 19 for
owners_past and 1004 for row_held.

After [building the toolchain](../../../README.md#get-started), run this from
the repository root to exercise the [pipeline split](../../../lyren/generate/parts.md)
in rows_intervening. [`--generator`](../../../lyren/build/commands.md#native-programs)
selects the generator.

```sh
lyr=$(cat .work/boot-path)
"$lyr" exec --native --generator 64 tests/compiler/placement/values/rows_intervening.lyr
```

The command prints `pass` and `later` twice, then `value (123, err 42)`.
The first call adds the ends of both rows and the boxed value,
`(42 + 51) + (7 + 16) + 7 = 123`. In the second, `later` fails before
`take` runs. The [placement trace](values/rows_intervening.out) shows one
`heap-7` for each call.
