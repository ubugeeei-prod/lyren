# Programs of results and failures

The [value programs](values.md) of what the generator's guide says about
[results](../../../lyren/generate/results.md), and what the checker and the
evaluator say of them.

| Program | Shows | Observed |
| --- | --- | --- |
| result_match | Arms of results of words, options and unit, read in place. | `log 1 8 7 2`, `value "2 4 5 6"` |
| result_order | The arm of `err` stands first, before a name or `ok`. | `value (2, 1, 30, 4)` |
| result_guard | A guard on an arm of a result. | `value 3` |
| result_wide | An `i64` in `ok` and text in `err`. | `log -4294967297`, `value "none"` |
| result_report | A result in a result. | `value err (err -5)` |
| result_nested | An option in it. | `value ok (ok (some 3))` |
| result_twice | Two calls take the same result, which copies. | `value 6` |
| result_arms | Some arms read a result from outside, others leave it. | `value [10, 6, 8, 14]` |
| result_loop | 9,001 turns each make a result and pass it on. | `value err (4500, 1)` |
| result_never | `result u8 never` needs no arm for `err`. | `value 7` |
| result_fail | `main` raises text after a log. | `log 6`, heap 0, `fail "odd 3"` |
| result_stated | `main` leaves out the failure that its call raises. | `value 1` |
| result_levels | A text passes up to three calls. Both arms of a match raise one. | `value (ok 12, err "low", err "high")` |
| result_parts | A failure of five words leaves a call that returns three. | `log 18446744073709551615`, then `value err (1, "two", some 4294967299)` |
| result_letters | Instances of one function raise a text and a word. | `value (ok 3, err "x", err 1)` |
| result_again | An arm of a kept attempt raises another type. | `value (err (some "in"), ok 4)` |
| result_try | `x?` twice in one expression, and a kept attempt. | `value "16 zero"` |
| result_high | An `i64` through `x?` and a kept attempt. | `value -12884901887` |
| result_kept | Attempts that a call keeps. | `value 115` |
| result_picked | `attempt e` takes one of three failures that leave an arena. | `value (ok (err 7), err "one", ok (ok 103), err (8589934592, -3))` |
| result_several | `main` may fail with an octet or with text. | heap 0, `fail "three"` |
| result_scopes | A failure leaves a scope of `alloc`. | `value (err "zero", ok 1)` |
| result_grown | A kept attempt around a leaf of the heap. | `heap+4 heap-4`, then `value ok 4` |
| result_dropped | A failure drops a leaf in an attempt, and that of `main` the leaf it holds. | `heap+8 heap+3 heap-3 heap-8`, then `fail (5, "seven")` |
| result_release | A failure while two constructors hold leaves of an arena. | `r-8 r-7` at the failure, then heap 0, `value 3` |
| result_discard | Attempts that drop an array, raised or given. | `value 5` |
| result_block | Attempts that a sequence around them discards, in four forms. | `r+1 r-1` to `r+3 r-3`, then `r!4`, `value 15` |
| result_untyped | `ok 7` with no type around it. | unsupported expression at `ok` |
| result_items | `main` gives an `err` of an array. | unsupported result at `main` |
| result_owned | A function takes a result of a tree and gives one. An arm takes a leaf out. | `heap+1 heap+2 heap+N heap-2 heap-1`, then `value 1` |
| result_ways | Two boxes and a list live at a caught failure, at one that goes on to `main` and at none. | Each box once, then `value (ok 20, err 6, ok 70)` |
| result_unread | A scope drops the results that nobody reads, the newest first. | `heap+1 heap+2 heap-2 heap+3 heap-3 heap-1`, then `value 5` |
| result_room | A kept attempt around an arena that is full. | `r+N` twice, `r!N`, `r-N` twice, then `value 100` |
| result_moved | A match takes the box of a result, and another one reads the result. | rejected ownership at the second use |
| result_left | The box in a result reaches the arena of the function that gives it. | rejected region at the arena |
| result_captured | A clause takes a result that owns a box. | `heap+3 heap-3`, then `value 1` |
| result_twofold | A kept attempt around a result that owns a box. | `heap+3 heap-3`, then `value 4` |
| result_shown | `main` gives a result that owns a box. | `heap+3`, then `value ok (box 3)` |
| result_opened | A constructor holds a result, which `x?` opens. | `heap+0 heap+1 heap+5 heap-0 heap-1 heap-5`, then `value (ok 3, err "bad", ok 5)` |
| result_fields | Patterns look into results that constructors hold. | `log 12`, 100, 3, 7, 8, 205, 6, 6 and 9 |
| result_proved | Attempts around divisors that the checker proved, and around one that a letter of a row lets fail. | `log counted`, then `value (100, 15, 15, 100, 300, 400)` |
| result_discarded | A sequence discards attempts that give tuples with boxes and cells, fail before or halfway, and ask a full arena. | after `log nested`: `heap+6 heap-6`, then `value 1` |
| result_field | A constructor holds a result of an array. | `heap 0`, then `value 11734` |
| result_tree | `fail` of a sum that names itself. | unsupported expression at `fail` |
| result_storage | A kept attempt around a request of an arena. | `r+3 r-3`, then `value 1` |
| result_served | The same through the provider of a caller, with no arm for `err`. | rejected coverage at `match` |
| result_mixed | A kept attempt around failures of two types. | unsupported handler at `with` |
| result_operand | `1 + fail "x"`. | unsupported expression at `fail` |
| result_cover | No arm takes `err`. | rejected coverage at `match` |
| result_foreign | An arm `ok n` for an option. | rejected type at `ok` |
| result_plain | `x?` of an option. | rejected type at `some` |
| result_payload | `ok true` for a `result u32 u8`. | rejected type at `true` |

The checker accepts the programs of results that pass but result_release and block,
and their runs give the same values and logs, and `failed` with the same value for
result_fail and dropped. The run of result_loop reaches limit 7, so its value comes
from the rules, as do the values and events of those two and the events of the
others. It rejects result_cover, foreign, plain, payload, moved and served with the same
rules and accepts result_untyped, items, field, tree, captured, twofold and shown,
which run there. It leaves result_left, mixed and operand unsupported.
