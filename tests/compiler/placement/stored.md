# Programs of functions in places

The [value programs](values.md) of what the generator's guide says about [function
values in a place](../../../lyren/generate/stored.md), and what the checker and the
evaluator say of them.

| Program | Shows | Observed |
| --- | --- | --- |
| stored_sum | A sum holds functions, one with a captured number, and gives them back. | `value (11, 12, 6, 10, 5)` |
| stored_record | A table of passes, each a name and a function. | `value ("mul", 15)` |
| stored_array | Ten functions, each `add` with one argument. | `value (31, 112)` |
| stored_list | A generic fold applies a list of functions, and `map` calls each of another. | `heap+N` six times, then `value (20, 19)` |
| stored_lent | Functions that read a box go through a sum, two names and a tuple. | Each of the two boxes once, `heap-9 heap-7`, then `value 9` |
| stored_loan | A loan of the sum calls its function twice. | `value 11` |
| stored_tagged | An option, a result and a tuple hold functions of other types, one of them generic. | `value (3, 0, 5000000001, 6, "six")` |
| stored_arrows | Two arrows in one sum. | `value ((12, ""), (0, "a"))` |
| stored_letters | The arrow in `holder (a -> b)` tells `a` and `b`. | `value (5, 9, 7)` |
| stored_recursion | A function puts itself in a sum and calls it from there. | `value 10` |
| stored_owners | Functions there take a box, and one gives it back. | `heap+3 heap-3 heap+4 heap-4`, then `value (5, 5)` |
| stored_effects | Making the value logs nothing, each call does. | `log made`, `log called` twice, then `value 3` |
| stored_failure | The function there fails while main holds two boxes. | `heap-9 heap-7`, then `fail 8` |
| stored_arms | The arms of a match give a place two functions. | `value (9, 35)` |
| stored_again | Another clause takes its box, so the unit is lowered twice. | `heap+7 heap-7`, then `value (4, 15, 7, 101)` |
| stored_wide | The function holds four words. | `value 11` |
| stored_wider | Records keep one that holds five words, a call with four of five arguments and one that holds nothing. | `value (16, 17, 9)` |
| stored_widest | The function holds eight locals. | `value 37` |
| stored_shadow | A function whose inputs and locals have names that main binds too. | `value 21` |
| stored_named | A name stands for the function in an option. Another one holds more and is in no place. | `value 39` |
| stored_long | Two locals take four words. | `value 4` |
| stored_partial | A call of a local function with three of its four arguments, where the function holds three locals. | `value 76547` |
| stored_words | The function holds a tuple, a text and numbers of 64 bits. | `log abc`, `log 9000000000 8000000000`, then `value 75321` |
| stored_typed | The function holds an input, a record, an option and what a call gave. | `value 5000000131` |
| stored_untold | Two locals of two words each come out of a call that writes no result. | unsupported expression at the function |
| stored_inside | A function holds another place with a function. | unsupported expression at the function |
| stored_short | Too few arguments for the function there. | unsupported input at the call |
| stored_shown | main gives a function. | unsupported result at `main` |
| stored_once | The function takes a captured box. | unsupported expression at the function |
| stored_many | 129 functions in places. | `value 8385` |
| stored_beside_request | Functions out of an option and a pair where a handler answers a request. | `value 16` |
| stored_other | A function of a text for an arrow from a number. | unsupported expression at the function |

The checker rejects stored_other as a type error at the function, and accepts the
others but five. It leaves the captures of stored_effects, stored_failure, stored_lent
and stored_sum unsupported `generic`, and `let last := passes[1]` of stored_record, which
takes a record with a text out of the array, unsupported `expression`. For those that
pass the evaluator gives the same values and drops, but it runs neither the calls with
too few arguments of stored_wider and stored_partial nor the name in stored_named. It
gives 10 for stored_inside, 32 for stored_short, 4 for stored_untold and 6 for
stored_once.
