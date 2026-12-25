# Value programs

What each of the [value programs](README.md#value-programs) shows and what its
run prints, then what the [checker](../../../lyren/elaborate/) and the
[reference evaluator](../../../lyren/interpret/) say of the same units.

| Program | Shows | Observed |
| --- | --- | --- |
| add_call | A call of two words, `add 2 3`. | `value 5` |
| unit_main | `main` gives unit back. | `value ()` |
| unit_input | `five ()` passes nothing for the unit input. | `value 6` |
| unit_word | A word is no unit: `five 3`. | rejected type at `3` |
| word_unit | Unit is no word: `next ()`. | rejected type at `()` |
| word_entry | `main` of a word input is no entry. | unsupported entry at `x` |
| tree_value | A leaf has no report yet. | unsupported result at `main` |
| option_some | `some x` binds the payload of `some 7`. | `value 7` |
| option_pass | A call's option goes on to a call, and `none`'s arm comes first. | `value 42` |
| option_wrap | main gives `some 3`. | `value some 3` |
| option_empty | main gives `none`, whose tag 0 is a success too. | `value none` |
| option_cover | No arm for `none`. | rejected coverage at `match` |
| option_twice | A second arm for `some` and none for `none`. | rejected coverage at `match` |
| option_nested | Options of an option, and arms that look into both. | `value (some none, some (some 2), (2, 3, 9))` |
| option_word | A word is no option: `payload 3`. | rejected type at `3` |
| prelude_log | `(log "hi"; u32 5)`: a log entry is an event. | `log hi`, then `value 5` |
| prelude_bool | A bool input and result. | `value true` |
| unknown_call | `missing 3`, a name nothing gives a meaning. | rejected scope at `missing` |
| log_call | Logs keep their order across a call. | `log start`, `log note`, then `value 5` |
| log_hole | A hole in a log's text renders its word. | `log n=4`, then `value 5` |
| log_escape | An escape in a log's text decodes to a tab, which the entry spells. | `log a\tb`, then `value 5` |
| nullary_call | `five ()` runs a nullary `five`. | `value 5` |
| nullary_extra | `five () 3` would apply the word `five ()` gives. | unsupported input at `five` |
| text_value | A literal lends its text to a `str` input, and main gives a string, as RUN.UNIT.002. | `value "hello Lyren"` |
| text_log | `log t` of a string input, which the call gives back. | `log hey`, then `value "hey"` |
| text_lent | Under `: str` the arm `"b"` is checked against str and lends its text. | `value "b"` |
| text_first | A first arm of str fixes the match's type, so `"b"` lends its text. | `value "b"` |
| text_mixed | After an arm of string, an arm of str. | unsupported expression at `name` |
| text_log_str | `log t` of a str input. | rejected type at `t` |
| text_input | A string input passed to a str input. | rejected type at `s` |
| text_applied | `str u32`, which takes an argument that str does not. | unsupported input at `str` |
| text_table | 256 texts of 64 bytes, each logged once. | 256 logs, then `value 5` |
| text_count | A table of 2,056 texts. | limit 12 |
| text_bytes | 512 texts of 32,769 bytes. | limit 12 |
| text_loop | 100,000 rounds that lend a literal. S0 copies one each time it evaluates it, so the program loads the texts once. | `value 3` |
| unit_calls | 240 calls in 7,445 bytes. The generator once read the whole source for each call. | `value 59` |
| unit_large | 31 functions, whose program takes 70 KB. | `value 72` |
| text_unicode | `"hello \u{4c}yren"`, as RUN.UNIT.006. | `value "hello Lyren"` |
| text_spelled | Escapes of a tab, a line break, `$`, a quote, a backslash, UTF-8 and a control. | the value spelled as the evaluator spells it |
| octets_spelled | A `bytes` literal with octets that are no text. | the value with `\xHH` for what is no printable ASCII character |
| octets_kept | `bytes` in a product, an option, a result and through a function. | parentheses around `bytes` inside `some` and `ok` |
| octets_match | A match on `bytes` with `_` alone. | `value 1` |
| octets_text | A `string` where `bytes` is expected. | rejected |
| text_raw | `raw "a\nb"` keeps its backslash, as RUN.UNIT.023. | `value "a\\nb"` |
| text_lines | A multiline literal without its framing and closing indentation. | `value "line one\n  line two"` |
| text_hole | `"hello ${name}"` of a str input, as RUN.UNIT.003. | `value "hello Lyren"` |
| text_hole_word | `"count=${count ()}"`, a word in decimal, as RUN.UNIT.019. | `value "count=3"` |
| text_hole_lines | A multiline rule title with a str and a word, as RUN.UNIT.018. | `value "rule width\n  at line 88"` |
| text_hole_nested | Holes of a call that builds a text, of a literal, and in a log. | `log n=4`, then `value "ab7cd"` |
| text_hole_str | A literal with holes for a str input. | unsupported expression |
| text_built | 256 turns that build the 256 texts the runtime holds. | 256 logs, then `value 0` |
| text_growth | 250 texts that each go on where the one before ends. Copied, they do not fit. | `value 251` |
| text_shared | Two texts that start with the same one, and one that starts with a part. | `value ("ab10", "ab10c", "ab10d", "b1!", "b1!-7-922337203685477580818446744073709551615")` |
| signed_texts | Functions whose signatures type their clauses, as RUN.UNIT.024. | `value "(((((((((((((((x)))))))))))))))"` |
| signed_word | Signatures of a word and of the unit input. | `value 4` |
| signed_input | A signature whose input type is not the clause's. | unsupported declaration |
| signed_effects | A signature with the effect `log`. | `log a`, then `value 3` |
| signed_diverge | A recursion on a word, whose signature admits `diverge`. | `value 500500` |
| signed_fail | A signature with the failure `fail string`. | `value 3` |
| signed_row | Several effects after one slash, in a signature and in a clause. | `log 3`, `log 2`, `log 1` and `log stored`, then `value 7` |
| signed_row_fail | A row with `log` and `fail`. | `log a`, then `value 3` |
| signed_result | A body of another type than its signature's result. | rejected type at `x` |
| bool_order | `<`, `>`, `≤` and `≥` of lower, equal and higher words on both sides of 2^31. | `value true` |
| bool_less | `u32 7 < 3`. | `value false` |
| bool_demand | `∧` and `∨` run the right operand only when the left leaves the result open. | logs `a c d e g h i k`, then `value true` |
| bool_flow | A bool as an input, a result, a local, a subject and a final name. | `value false` |
| bool_word | A match on a bool gives a word. | `value 5` |
| bool_tail | 100,001 tail calls that pass a bool. | `value false` |
| bool_cover | No arm for `false`. | rejected coverage at `match` |
| bool_foreign | `none` in a match on a bool. | rejected type at `none` |
| bool_spare | A last arm after a name or `_` that takes every bool or option. | logs `1 3 4`, then `value 9` |
| bool_pattern | `true` in a match on a word. | rejected type at `true` |
| bool_left | `3 ∧ true`. | rejected type at `3` |
| bool_right | `true ∨ 3`: the skipped operand is still checked. | rejected type at `3` |
| bool_not | `¬3`. | rejected type at `3` |
| bool_mixed | `1 < true`. | rejected type at `true` |
| bool_order_bool | `true < false`, an order that no chapter gives. | unsupported expression at `true` |
| bool_equal | `==`, which chapter 10 does not give this dialect. | unsupported expression at `u32` |
| bool_unequal | `!=`, likewise. | unsupported expression at `u32` |
| bool_chain | `1 < 2 < 3`, a chain. | unsupported expression at `u32` |
| bool_option | `some true`. | `value some true` |
| bool_field | A constructor's field of type `bool`. | `value 3` |
| typed_word | `let b : u32 := a - 1;`, a bool and a discarded value of written types. | `value 28` |
| typed_text | Locals of `str`, `string`, unit and `option u32`. The literal lends its text to the `str`. | `log hi Lyren`, then `value 4` |
| typed_mismatch | `let b : bool := 3;`. | rejected type at `3` |
| typed_string | A string input as a local of type `str`. | rejected type at `t` |
| typed_match | A match of literals as a local of type `str`. | unsupported expression at `match` |
| typed_provider | `let p : provider := arena 3;`. | unsupported expression at `arena` |
| typed_instance | A local of a sum of `bool`. | `value 3` |
| bit_model | `&`, `\|`, `^`, `~`, a shift each way and a mask of low bits, on 0, 2^31 and 2^32 - 1 and on eleven random pairs. | the lines that Python's integers give |
| bit_widths | The same operators, a mask and a `\|` with a numeral in hex and both shifts at `u8`, `i8`, `u16`, `i16` and `i32`, at the ends of each and on drawn pairs. | the lines that Python's integers give |
| bit_wide | The same at `u64` and `i64`: shifts within a half, by one and past one, and masks of which a half is zero, all ones or neither. | the lines that Python's integers give |
| bit_dynamic | `x << n` where nothing bounds `n`, so the program checks it. | `value 4` |
| bit_width | `u32 1 << 32`. | rejected type at `32` |
| bit_truth | `true & false`, which no chapter gives. | unsupported expression at `true` |
| bit_right | `u32 1 & true`. | rejected type at `true` |
| divide_model | `div`, `mod`, `quot` and `rem` by five numerals, on 0, 1, 2^31, 2^32 - 1 and four random words. | the lines that Python's integers give |
| divide_dynamic | The four by an input, on 0, 1, 2, 7, 2^31 and 2^32 - 1 and on six random pairs. | the lines that Python's integers give |
| divide_failure | `div x y` by an input that is 0, while a box is held. | `heap+7 heap-7`, heap 1, fail zero_divisor |
| divide_refused | A zero divisor that `attempt` handles, then a request that an arena refuses. | `empty!1`, then fail oom |
| divide_zero | `rem (u32 7) (u32 0)`. | rejected type at `u32` |
| divide_value | `div` alone, which no call completes. | unsupported name at `div` |
| divide_truth | `div (u32 7) true`. | rejected type at `true` |
| divide_piped | `u32 7 \|> rem (3 \|> div (u32 100))`. | `value 5` |
| divide_ordered | `say 3 \|> div (say 20)`, where `say` logs its input: the divisor runs first. | `log 3`, `log 20`, then `value 6` |
| divide_guard | A guard that divides by an input, so it may fail. | unsupported expression at `div` |
| divide_width | `div (u8 200) 7`. | `value 28` |
| divide_widths | The four on `u8`, `u16` and `u64`, by an input and by a numeral. The divisors of a `u64` have one word or two. | the lines that Python's integers give |
| divide_signs | The same on `i8`, `i16`, `i32` and `i64`, with the least number by -1 and numbers of either sign. | the lines that Python's integers give |
| sum_model | `checked.add`, `overflowing.add` and `saturating.add` on eight pairs of edge words and eight random ones, of which half overflow. | the lines that Python's integers give |
| sum_order | Both operands of `checked.add` log once, the left one first. | `log left`, `log right`, then `value none` |
| sum_piped | The input of a pipeline logs before the stage that adds to it. | six logs in the order of the text, then `value 608` |
| sum_partial | `checked.add (u32 1)`, a call with one operand. | unsupported input at `checked.add` |
| sum_right | `checked.add (u32 1) true`. | rejected type at `true` |
| sum_width | `checked.add (u8 255) 1`. | `value none` |
| sum_hidden | `checked.add` where a parameter is named `checked`. | unsupported expression at `checked.add` |
| difference_model | The same three forms of `sub`, on eight pairs of edge words and eight random ones. | the lines that Python's integers give |
| difference_left | `checked.sub true (u32 1)`. | rejected type at `true` |
| product_model | The same three forms of `mul`, with zero on either side and 65536 squared among the edge words. | the lines that Python's integers give |
| product_width | `saturating.mul (u8 200) 2`. | `value 255` |
| bounded_piped | The input of a pipeline logs before the stage that subtracts it or multiplies by it. | eight logs in the order of the text, then `value 215` |
| bounded_widths | The three forms of a sum, a difference and a product at `u8`, `u16` and `u64`, on the last results that fit and the first that do not. | the lines that Python's integers give |
| bounded_signs | The same at `i8`, `i16`, `i32` and `i64`, whose results leave the type on either side. | the lines that Python's integers give |
| library_function | `compose`, `constant`, `flip`, `on` and `same` of [env.std.function](../../../lyren/std/next/README.md#functions) on words. | `log 7 15`, `log 50 9`, `log before`, `log after`, then `value 15` |
| library_option | Each function of [env.std.option](../../../lyren/std/next/README.md#optional-values) but `filter` and `flatten`, on words. | `log 6 5`, `log 21 7` twice, each after `log spare`, then `value some 4` |
| int_wrap | `+`, `-` and `*` at each width, through inputs and results. | eight logs from `log 44` to `log 2147483647`, then `value -128` |
| int_order | Signed and unsigned orders of the same bits, with a numeral on either side. | `value true` |
| int_match | Negative numeral patterns and a final name of an `i8`. | `log 127`, `log 0`, `log -100`, then `value 97` |
| int_numerals | A numeral typed through parentheses, a sequence, a match and a written local. | five logs, then `value 65535` |
| int_tail | 256 tail calls that count a `u8` round to zero. | `value 256` |
| int_wide | `i8 128`. | rejected type at `128` |
| int_negative | `u16 (-1)`. | rejected type at the numeral |
| int_mixed | `i8 1 * u8 2`. | rejected type at `u8` |
| int_word | `u8 (u32 3)`, a conversion that the checker does not prove. | unsupported expression at `u32` |
| int_two | `u8 (1 + 2)`. | unsupported expression at `1` |
| int_alone | `1 < 2 - 3`, which exact integers make false. | unsupported expression at `1` |
| int_hole | A hole with `4294967295 + 1`, which exact integers render as 4294967296. | unsupported expression at `4294967295` |
| int_guessed | `u8 1 + n` after `let n := 3;`. | unsupported expression at `n` |
| int_arms_open | An arm `1` before an arm `i64 3`. | unsupported expression at `i64` |
| int_arms_written | An arm `u32 1` before an arm `i64 3`. | rejected type at `i64` |
| int_subject_open | `n < i8 0` for the subject `n` of `match 126 with`. | unsupported expression at `i8` |
| int_payload_open | `n + i64 3` for the payload of `some 1`. | unsupported expression at `i64` |
| int_arm | The pattern `(-129)` of an `i8`. | rejected type at the pattern |
| int_twice | The patterns `0` and `(-0)`. | unsupported expression at the second |
| int_cover | One arm of an `i8`. | rejected coverage at `3` |
| int_option | `some (u8 3)`. | `value some 3` |
| int_hex | Numerals in hex, in both cases, of four types and as a pattern. | `value (255, 4294967295, 2989, 1311768467463790320, -32768)` |
| int_field | A constructor's field of type `u8`. | `value 3` |
| int_bits | `u8 5 & 1`. | `value 1` |
| int_not | `~(i16 5)`. | `value -6` |
| int_shift | `u8 5 << 1`. | `value 10` |
| int_outside | `n + (-1)` after `let n := 3;`. | unsupported expression at the numeral |
| int_below | The pattern `(-1)` of such an `n`. | unsupported expression at the pattern |
| int_masked | `n & u8 1` of such an `n`. | unsupported expression at `u8` |
| int_count | `n << 40` of such an `n`. | unsupported expression at `40` |
| int_width | `u24 3`. | unsupported name at `u24` |
| int_parameter | An input of a sum at `u24`, whose field wraps to 0. | unsupported name at `u24` |
| int_piped | Numerals as the inputs of pipelines, typed by the last input of the stage. | one log, then `value -1500` |
| wide_wrap | `+`, `-` and `*` of a `u64` and an `i64` with a carry, a borrow, every part of a product and a wrap. | seven logs, then `value 9223372036854775807` |
| wide_order | Orders that either half decides, signed and unsigned. | `value true` |
| wide_match | Patterns that share one half, and a final name. | four logs, then `value 8589934599` |
| wide_flow | Both halves through inputs, a tail call, locals, a match, a dropped slot and a handled failure. | the events, `value 8589934594` |
| wide_over | `i64 9223372036854775808`. | rejected type at the numeral |
| wide_under | `i64 (-9223372036854775809)`. | rejected type at the numeral |
| wide_negative | `u64 (-1)`. | rejected type at the numeral |
| wide_joined | `i64 1 + u64 2`. | rejected type at `u64` |
| wide_twice | The pattern `4294967299` twice. | unsupported expression at the second |
| wide_option | `some (u64 3)`, whose payload takes two words. | `value some 3` |
| wide_box | `box (i64 3)`. | unsupported result at `main` |
| wide_more | `u128 3`. | `value 3` |
| wide_field | A constructor's field of type `u64`. | `value 3` |
| wide_bits | `u64 5 & 1`. | `value 1` |
| wide_word | `u64 1 + n` after `let n := 4294967296;`. | unsupported expression at the numeral |
| wide_payload | The payload `4294967296` of a field `u32`. | rejected type at the numeral |
| wide_inputs | A `u64` as the fourteenth input after 13 words. | `value 4294967296` |
| wide_beyond | A `u64` that starts at the fifteenth word of the inputs. | `value 4294967296` |
| wide_piped | An `i64` as the input of each stage of a pipeline. | `value -18000000000` |
| pattern_numeral | `leaf 0`, `leaf r` and `empty` in order. | `value 935` |
| pattern_last | `cons (x, nil)` before `cons (_, rest)`, in a function that calls itself. | three requests, one drop, then `value 7` |
| pattern_fall | Arms that fail deep in their patterns fall to later ones, which take or drop each field once. | `heap-2 heap-5 heap-3` for the first subject, `heap-6 heap-N heap-3 heap-2` for the second, then `value 622` |
| pattern_failure | A request fails after an arm took one field apart. | `r!9 heap-2 heap-1`, then `fail oom` |
| pattern_option | `some 3`, `some n` and `none`. | `value 2081` |
| pattern_whole | A final name takes the whole sum. | `heap+4 heap-4`, then `value 4` |
| pattern_hidden | An input named `nil` hides the constructor, so `nil` is a binder. | `value 1` |
| pattern_order | `cons (_, nil)` before `cons (3, _)`, and `cons _` for both fields. | `value 32` |
| drop_list | 2,048 cells, each the last field of the next, and the [drop](README.md#depth-of-a-drop) of them all. | 2,048 times `heap-N`, `heap 2048`, then `value 5` |
| drop_chain | 2,048 cells, each the first field of the next: more than calls can nest. | 2,048 times `heap-N`, `heap 2048`, then `value 5` |
| drop_tree | 128 nodes, each the last field of the next, over leaves with a number. | 128 times `heap-N`, `heap-0` to `heap-128`, `heap 257`, then `value 5` |
| pattern_cover | `cons (x, nil)` and `nil` leave longer lists over. | rejected coverage at `match` |
| pattern_foreign | `nil` where a word is. | rejected type at `nil` |
| pattern_wide | A numeral that no `u32` holds. | rejected type at the numeral |
| pattern_spare | An arm that an earlier one covers. | unsupported expression at `cons` |
| pattern_binders | `cons (x, x)`. | unsupported expression at the second `x` |
| pattern_payload | `cons` without a payload inside a payload. | unsupported expression at `cons` |
| pattern_grouped | `(2)`, `(n)` and `both (_)`: parentheses change nothing. | `value 47` |
| pattern_named | A function named `none` hides no constructor in a pattern. | `value 4` |
| pattern_missed | So `none` alone leaves `some 4` over. | rejected coverage at `match` |
| pattern_below | `some (-1)` against the guessed `some 3`. | unsupported expression at the numeral |
| pattern_deep | Seven list cells with their numerals in one pattern. | 13 requests, as many drops, then `value 10` |
| pattern_deeper | Fourteen successors inside one another. | limit 7 at `match` |
| pattern_steps | Fourteen arms that each test other places of a tree of three levels. | limit 4 at an arm |
| pattern_subject | `match (a) with` drops the input `a` after the arm, as `match a with` does. | `heap-N heap-3 heap-2 heap-4`, then `value 2` |
| clause_numeral | `fact` by the clauses `0` and `n`. | `value 120` |
| clause_list | The clauses `nil` and `cons (x, l)` take a list apart, one cell for each call. | two requests, no drop, then `value 7` |
| clause_between | Patterns in the second of three inputs, whose clauses name the others or write `_`. | `heap+0 heap-0 heap+4 heap-4`, then `value 713` |
| clause_order | Clauses are a match on their first input, so it drops before the second one. | `heap-N heap-3 heap-2 heap-4` if no clause names a part, `heap-6 heap-5 heap-7` with one, then `value 11` |
| clause_piped | The last stage of a pipeline is a function by clauses that calls itself. | `heap-2 heap-5`, then `value 21` |
| clause_log | Clauses with a guard, of which only the selected one logs. | `log large`, `log small`, `log none`, then `value 720` |
| clause_pair | Patterns in two inputs, which are a match on a tuple. | `value 3` |
| clause_missing | No clause takes `none`. | rejected coverage at the first bar |
| equal_words | `decide_bool` of words and of bools, true and false, with a wrapped sum, a call and a comparison as operands. | `value true` |
| equal_guards | Guards on a `u32` match: an equality, a guarded numeral before the same unguarded one, and a call. | `value 1345` |
| equal_options | A guard on the payload of `some`, and guards on a bool. | `value 1432` |
| guard_heads | Guards below two constructors, on texts, wide numbers and names of two depths. | `value ((11, 1, 2, 3, 11), (4, 5, 7, 8, 9, 10))` |
| guard_options | A guard that reads two options of a tuple, and guards on a result in an option in a sum. | `value ((1, 2, 3, 4, 5), (5, 1, 2, 5, 3, 4))` |
| guard_lent | Guards on a text and an index, behind a loan of a sum whose number is neither. | `value (5, 1, 2, 3, 4, 5)` |
| equal_loop | 100,000 tail calls out of a match with a guard. | `value 100000` |
| equal_mixed | `true = u32 1`. | rejected type at `u32` |
| equal_number | A word as a guard. | rejected type at `n` |
| equal_cover | A guarded name alone covers nothing. | rejected coverage at `n` |
| equal_cover_bool | So does a guarded `false`. | rejected coverage at `match` |
| equal_plain | `u32 1 = 1` as a value: a proposition, which no conversion makes a bool. | unsupported expression at `u32` |
| equal_joined | `∧`, `∨` and `¬` of equalities, in guards and in `decide_bool`. | `value 1231` |
| equal_ready | `∧` of an equality and a bool in a guard. | rejected type at `ready` |
| equal_truth | `decide_bool` of a bool. | unsupported expression at `true` |
| equal_effect | A guard that logs through a call, which the checker rejects for effect. | unsupported expression at `noisy` |
| equal_repeats | An operand calls a function that calls itself, whose termination the generator does not check. | unsupported expression at `spin` |
| equal_moves | An operand that moves an owned local. | unsupported expression at `empty` |
| equal_sum | A guarded arm of a sum that copies. | `value 1` |
| equal_owned | The same of one that names itself, whose slot the guard reads. | `heap-1`, then `value 1` |
| equal_named | A guarded name that is also a function's or a sum's, on a word, a bool and an option. | `value 1231213` |
| equal_wide | Guards on a match of an `i64`, beside the same numeral without one, with orders and equalities of both halves. | `value 123456` |
| equal_halves | `u64`s that share their low half are not equal. | `value 4294967300231` |
| equal_bytes | Equalities of an `i8` whose operations wrap. | `value 55` |
| equal_nested | A match on an option with guarded and unguarded arms on the same payload, tried in source order. | `value 12539467` |
| equal_calls | Guards that call a function and join its result with an equality. | `value 9000000012` |
| equal_cycle | Guards in two functions that call each other. | `value 5000000001` |
| equal_inner | A match in a guard and in the subject: the arms lend a `str`, and 100,000 calls stay tail calls. | logs `100000`, then `value "five"` |
| equal_subject | A guard that decides on an option of its own, and guards on the literal `true`. | `value 17534` |
| equal_typed | Numerals of an `i64`, a `u64`, an `i8` and a `u16` in arms with and without a guard. | logs `-5000000000 5000000000`, `4294967297 2` and `56 0`, then `value 67` |
| equal_trailing | A guarded arm after the two that cover a bool. | `value 2` |
| equal_spare | A guarded `none` after `none`. | unsupported expression at the second `none` |
| equal_held | Inside `attempt`, a guard moves an owned local. | unsupported expression at `empty` |
| equal_arm | So does one arm. | unsupported expression at `l` |
| equal_deep | Three functions of four guards inside each other. | `value true` |
| equal_bare | `3 = 3`, two numerals without a type. | unsupported expression at `3` |
| equal_signs | `i64 1 = u64 1`. | rejected type at `u64` |
| equal_guessed | `n = i64 3` after `let n := 3;`. | unsupported expression at `i64` |
| name_float | `f32 1`. | `value 1` |
| float_relation | `ieee.equal` and `bits.equal` of the two zeros of `f64`. | `value true` |
| name_input | An input and a result of the type `f64`. | `value 0x1p-1` |
| name_held | An input of a sum at `f32`, whose field rounds. | `value 16777216` |
| name_passed | `arena` as a value. | unsupported name at `arena` |
| name_exact | An input of the type `int`. | unsupported name at `int` |
| name_member | `add 3`, a member without its family. | rejected scope at `add` |
| name_value | `some` as a type. | rejected scope at `some` |
| float_rounded | Ties, a number just above one, and the ends of both ranges, as bits. | `value "yyyyy yyyyy"` |
| float_order | `<`, `≤`, `>` and `≥` at `f32` and `f64`: zeros, signs, neighbors and infinities. | logs four letters for each pair, then `value " yynn"` |
| float_least | `f32 (-2.5e-40)`, a subnormal number. | `value -0x0.0571ccp-126` |
| float_whole | The greatest `f64` below 2^64. | `value 18446744073709549568` |
| float_infinity | `f64 (-1e400)`. | `value -inf` |
| float_passed | An `f64` in calls, a match with a guard and an instance beside one at `f32`. | `value 0x1.6p+1` |
| float_mixed | `x < n` of an `f64` and a `u32`. | rejected type at `n` |
| float_wider | An `f32` where a call takes an `f64`. | rejected type at `f32` |
| float_guess | `n < x` of an `f64` after `let n := 3;`. | unsupported expression at `x` |
| float_pattern | `1` as a pattern of an `f32`. | unsupported expression at `1` |
| float_sum | `f64 0.1 + 0.2`. | `value 0x1.3333333333334p-2` |
| float_arithmetic | `+`, `-` and `*` at `f32` and `f64`: ties, numbers just above one, carries, subnormal numbers, zeros and overflow, as bits. | logs one `y` for each |
| float_invalid | `inf - inf` and `inf * 0` give one NaN, which no order holds for. | logs ` nnnn` and ` ny` twice, then `value nan` |
| float_quotient | `/` at `f32` and `f64`: thirds, a remainder far below, subnormal numbers, a tie, a zero divisor and overflow, as bits. | logs ` yyyyyy` twice |
| float_fused | `fma` at `f32` and `f64`: numbers for which two roundings differ from one, as bits, and the order of its operands. | logs ` yyyyyyy` twice, then `x y z z x y` a line each, then `value (7, 7, 4, -inf)` |
| float_fused_whole | `fma (u32 2) 3 1`. | unsupported expression at `u32` |
| float_whole_quotient | `u32 4 / 2`, since `div` divides integers. | unsupported expression at `u32` |
| float_bounded | `div (f32 3) 2`, which takes integers. | unsupported expression at `div` |
| cell_region | A write through a loan of region `r`, as EFF.STATE.001. | `value 7` |
| cell_second | Two loans, as EFF.STATE.003. | `value 9` |
| cell_give | A cell moves through two functions, and `main` writes it. | `value 6` |
| cell_contents | Cells of strings and bools. | `log done`, then `value 1` |
| cell_named | Cells of a type of its own, in a field too, and of a record with one field. | `value (2, 4, 8)` |
| cell_owned | Each write drops the old tree in place, and the scope the last one. | `r-1` before `log set`, `r-2` before `log end`, `r-N r-4 r-3` at the end |
| cell_temporary | Two cells made for a call end with it, the last first. | `r-2 r-5` before `log out` |
| cell_failure | Failed contents leave the old ones. | `empty!3 r-2 empty!6`, and `r-1` after `log after` |
| cell_reuse | 3,240 cells through 1,024 records. | `value 40` |
| cell_type | A bool for a cell of words. | rejected type at `true` |
| cell_word | A word for a loan of a cell. | rejected type at `1` |
| cell_loan | A cell moves into an argument beside its loan. | rejected ownership at `c` |
| cell_moved | A cell moves into its own new contents. | rejected ownership at `c` |
| cell_result | A function gives a loan back. | unsupported expression at `c` |
| cell_region_escape | Contents of a local arena for an older cell. | unsupported expression at `leaf` |
| cell_order | A cell made for a call after an owned argument. | unsupported expression at `cell` |
| cell_nested | A cell in a cell. | unsupported expression at `cell` |
| cell_entry | A cell as the value of `main`. | unsupported result at `main` |
| cell_tail | A call that lends a cell made for it is the whole body of an arm and of a function, and the cell goes after the callee's log. | `log word` before `r-1`, `log wide` before `r-6` and `r-8`, then `value 8589934598` |
| cell_unmade | Functions that write and drop a cell, in a unit that makes none. | `value 4` |
| cell_absent | An option, a result and a record in an option could hold a cell, and the unit makes none. Only their drops ask for its helpers. | `heap 0`, then `value 3` |
| cell_piped | A pipeline lends a local, lends a cell made for its stage and writes one. | `value 9` |
| cell_piped_fails | A piped cell waits for an argument that fails, and goes with it. | `empty!3 r-2`, and `r-1` after `log after` |
| cell_cycle | Two functions that call each other pass a loan on, with `/ state q` after their results, 100,001 times. | `value 8` |
| cell_hidden | A loan of a declared type named `cell`. | `value 3` |
| cell_piped_write | A piped write whose target runs a call: the input would run first. | unsupported expression at `made` |
| cell_wide | New contents that a `u32` does not hold. | rejected type at `4294967296` |
| cell_guard | A guard that writes a cell. | unsupported expression at `bump` |
| generic_same | Instances of `same` at text, bool and word, one calling another. | `log a`, then `value 7` |
| generic_signed | `same : a -> a` and `first : a -> b -> a` as signatures type them. | `value 3` |
| generic_unit | A parameter that stands for unit. | `log unit`, then `value ()` |
| generic_owned | An instance owns the trees it takes and drops the one it does not return. | `r+1 r+2 r+N r+3 r-3 r-N r-2 r-1`, then `value 9` |
| generic_failure | A failed request inside an instance drops its input last. | `r+1 r+4 r+5 r!N r-5 r-4 r-1`, fail oom |
| generic_moved | A tree used twice inside an instance. | rejected ownership at `x` |
| generic_region | An instance's result reaches the arena that its argument reaches. | rejected region at `p` |
| generic_tail | 100,000 tail calls of an instance to itself. | `value "hi"` |
| generic_option | `option a` of a signature and its clause, at a word. | `value 3` |
| generic_names | Names of a unit that look like an instance's. | `value 2` |
| generic_unused | A generic function that nothing calls. | `value 3` |
| generic_unread | Generic functions whose types hold a product and an option in an option, and which nothing calls. | `value 3` |
| generic_product | A call of one of them. | `value 7` |
| generic_named | Functions whose type parameters braces name, and which nothing calls. | `value 3` |
| generic_braces | A call of one of them. | unsupported expression at `same` |
| generic_deep | Thirteen nested calls. | `value 1` |
| generic_lent | `greet (same "hey")` for a `str` input, which tells the instance. | `value "hey"` |
| generic_none | `unwrap none true`, an option of a bool. | unsupported instance at `true` |
| generic_result | A parameter that no argument gives a type. | unsupported instance at `a` |
| generic_field | `tree a` at a bool. | `heap+1 heap-1`, then `value 1` |
| generic_turn | A call of `turn` with its inputs' types exchanged, inside `turn`. | unsupported recursion at `turn` |
| generic_growth | A call whose type grows each time. | unsupported recursion at `grow` |
| generic_key | A loan of a value with two parameters, where the call around tells the first one before the argument does. | `value (3, 4)` |
| generic_many | 193 sets of types for one function. | limit 14 |
| generic_foreign | A field of a letter that is no parameter of its sum. | unsupported instance at `b` |
| generic_cycle | Generic functions that call each other 100,001 times at a `u64`, and one in a cycle with a plain function. | `log a`, `log 8`, then `value 4294967299` |
| generic_guessed | `u8 (unwrap (some 3) 4)`, whose `u8` tells the instance. | `value 3` |
| generic_literal | A binding of `unwrap (some 3) 4`, whose numerals the generator takes as words, meets a `u8`. | unsupported expression at `n` |
| generic_piped | The input of a pipeline runs before the stage's own argument, and a numeral takes the type that this gives. | `log say 2`, `log say 1`, `log 2 4294967299`, then `value 3` |
| generic_cell | A parameter that stands for a cell, and one for the contents of a cell or a loan. | `log a`, then `value 8` |
| generic_loan | A loan for a parameter alone. | unsupported instance at `c` |
| generic_plain | An instance at a bool calls a plain function of a `tree a`. | `value 4` |
| arena_hex | `arena 0x2` as a declaration. | `value 3` |
| arena_hex_local | `arena 0x2` as a local. | `value 3` |
| arena_scope | `with (alloc (arena n))`, one inside another and twice in a row. | `arena+N` before each `arena-N`, then `value 12` |
| arena_handler | `let h := alloc (arena 2);` serves two scopes. | `h+1 h-1 h+2 h-2`, then `value 8` |
| arena_computed | A local as the capacity. | unsupported expression at `arena n` |
| arena_passed | `count (arena 1)`. | unsupported name at `arena 1` |
| closure_name | `compose inc (compose inc (compose inc inc))`, which nests `compose` in itself. | `value 7` |
| closure_held | Clauses that hold a word, a text and another clause, before `k` is bound again. | `log n2n2.`, then `value 126` |
| closure_hidden | A clause whose input has the name of a local. | `value 38` |
| closure_partial | Calls with one and two arguments of three, and a text lent to a `str` input. | `log hi you`, then `value 946` |
| closure_flip | Partial calls of a function that takes one. | `value 11` |
| closure_result | Functions from a call, a binding with a written arrow and a match. | `value 44` |
| closure_order | The head, its argument, the call, then the argument left over. | `log head`, `log one`, `log two`, then `value 10` |
| closure_nullary | A function of the unit input as a value. | `value 10` |
| closure_option | `map` over an option, and a clause that holds one. | `value some 10` |
| closure_owned | A function value that takes a tree, and a tree that nothing takes. | `heap+1 heap+2 heap-1 heap-2`, then `value 1` |
| closure_failure | A failed request inside a clause drops the caller's tree. | `r+5 r+1 r-1 r!2 r-5`, fail oom |
| closure_tail | 100,000 tail calls that pass a function on. | `value 100005` |
| closure_unread | A generic function that a binding names without an arrow. | unsupported instance at `f` |
| closure_owner | A clause that takes an owned tree. | `value 5` |
| closure_provider | A clause that names a handler. | unsupported input at `h` |
| closure_choice | A match whose arms give two functions. | unsupported expression at the second |
| closure_wide | A function returns a clause that holds two words. | `value 19` |
| closure_spread | A match gives a function that holds four values, a scope a clause and five tail calls another. | `r+3 r-3`, `log three` twice, then `value 5000000001` |
| closure_attempt | `attempt` around a function value. | unsupported handler at `with` |
| closure_growth | A function that passes itself a new clause around the last. | unsupported recursion at `grow` |
| closure_lent | A literal for a `b` that is a `str` in the function beside it. | `value "hey!"` |
| closure_constructor | A constructor as a value. | unsupported expression at `leaf` |
| closure_prelude | `log` as a value. | unsupported name at `log` |
| closure_word | `inc + 1`. | rejected type at `inc` |
| closure_input | A word for a function of a bool. | unsupported instance at `3` |
| closure_recursive | Recursive functions that give a function, with the base arm first and last. | `value 610` |
| closure_inner | A match inside such a function puts its call beside another function. | unsupported expression at `right` |
| closure_swapped | The same with the outer arms in the other order. | unsupported expression at `right` |
| closure_instance | The same inside an instance, for a function that was an argument. | unsupported expression at `inc` |
| closure_widths | A `u8` from the function beside it and a `u64` from an arrow type the numerals. | `log 0`, then `value 4294967296` |
| closure_wider | Clauses that hold a `u8` and both words of a `u64`, as stages of pipelines. | `log 44`, then `value 4294967302` |
| closure_apart | Clauses with `_` and with inputs that have the names of an owned local and of a second word. | `heap+3 heap+4 heap-4 heap-3`, then `value 196` |
| closure_curried | An arrow of two inputs takes a function that gives one, and two inputs share one arrow. | `value 1221` |
| closure_guessed | A literal decides `b` before the function that gives a `str`, but the input of `greet` told it already. | `value "hey"` |
| closure_literal | The same in a binding, where nothing tells the result. | unsupported expression at `n` |
| closure_module | Two modules, each with a private function `square`. | `value 14` |
| closure_later | Generic functions that wait for the argument after them, also in a call that lacks its last one. | `log late`, then `value 3` |
| closure_same | A recursive function gives its function through a generic one. | `value 4` |
| closure_effects | Signatures whose effect parameter stands for what a callback does. | `log 3`, `log 4`, `log 7`, `log 8`, then `value 59` |
| tuple_tail | 100,000 calls that pass a tuple on. | `value 200001` |
| tuple_long | A tuple of 41 words. | unsupported expression at `1` |
| tuple_owner | A pattern opens a part that is a slot. | `heap+1 heap-1`, then `value 3` |
| tuple_float | A tuple of an `f64`, an `f32` and an order, whose numerals take the types of the parts. | `value ((0x1.999999999999ap-4, false), -0, 0x1.99999ap-4)` |
| unit_value | Values of the unit: a call, an octet, and a tuple with a literal that has a hole, which a local of the same name hides. | `log at most 6`, then `value (253, 6, 2)` |
| unit_other | Names for `u32`, for a record and for a function, where an input has the name of the record. | `value (6, 9)` |
| unit_doubled | Six values, each twice the one before, so `main` computes 127 of them. | limit 7 at `b` |
| nominal_passed | Types of their own around a `u32`, an option and a record, in a field, through a function and at a parameter. | `value far trip (far meters 3, days 7, at name none)` |
| nominal_owner | `main` gives a `new (box u32)`, which owns its box. | unsupported result at `main` |
| record_tail | 100,000 calls that pass a record on. | `value counter (steps 0, total 200001)` |
| record_scope | Initializers with calls, beside locals that have the names of the fields. | `log next` four times, then `value ((3, 71, 72), (3, 4, 5))` |
| record_long | A record of 41 words. | unsupported field at the declaration's `(` |
| record_owner | `main` gives a record with a box. | unsupported result at `main` |
| lent_count_long | A function that lends a field of a record of 51 words. | unsupported field at the declaration's `(` |
| lent_count | The same with 11 words. | `heap+1 heap-1`, then `value 7` |
| call_shared | One call gives boxes of two arenas, and the one of the longer arena leaves the shorter one. | unsupported expression at the arena `s` |
| call_shared_on | The same through a function that gives one of the two boxes on. | unsupported expression at the arena `s` |
| call_escape | A call gives a number and a box of the arena that closes, and the box leaves. | rejected region at the arena `s` |
| tail_steps | 100,000 calls that end a sequence, a match inside an arm or both. | `value 50000` |
| tail_typed | The literals at the end of a function lend their texts to its `str`, and those of a match that a binding names stay strings. | `log one more` and four more entries, then `value "more"` |
| tail_owned | A leaf that the arm still holds goes after the call that ends the arm. | `heap+3 heap+2 heap+1 heap-1 heap-2 heap-3`, then `value 5` |
| name_letters | Functions, constructors and an arena with letters that no name of S0 has. | `Größe+3 Größe+4 Größe+N Größe-3 Größe-4`, `log 7`, then `value 14` |
| foreign_call | A call of a function whose body is `foreign`. | unsupported expression at `twice` |
| foreign_export | A function under an export. | `value 6` |
| foreign_value | The foreign function as an argument. | unsupported expression at `twice` |
| array_index | An index by a numeral, a mask and a guard, through a loan. | `value 12905` |
| array_bounds | Guards of a signed local with both sides, of two comparisons and of an equality. | `value ((12, 1, 1), (7, 2, 5), 3)` |
| array_kinds | Elements of 64 and 8 bits, text, bools and options, and an index of `fin 2`. | `log b\n -4294967297`, `log 0 -128`, then `value 3` |
| array_pairs | Elements that are tuples, a `fin` among their parts. | `value [(4294967296, 0x1.8p+0, (2, "4294967296")), (3, 1, (0, "b"))]` |
| array_passed | Calls take and give arrays. | `value 339` |
| array_order | Elements and an index that log, and an array that no local holds. | `log note 4`, `log note 5`, `log note 7`, then `value 5` |
| array_held | A request fails while a local, a literal and a call hold arrays. | `r+1 r!2 r-1 r!2 r!3`, then `value 6` |
| array_turns | 9,000 turns that each make an array for a call. | `value 9000` |
| array_frame | A literal of 32 elements in one function. | `value 32` |
| array_arm | One arm of two moves an array from outside. | `value 1` |
| array_attempt | An array moves into `attempt` after a request that can fail. | unsupported expression at the protected call |
| array_guessed | A numeral that a binding names indexes as a `fin 3`. | unsupported expression at `i` |
| array_widths | `[3]` that a binding names is lent as an `array u8 1`. | unsupported expression at `xs` |
| array_unproved | `xs[i]` where nothing bounds `i`, so the program checks it. | `value 3` |
| array_guard_wide | A guard `n ≤ 4` for four elements lets 4 through. | `fail bounds` |
| array_shadow | A binding of 9 hides the name that the guard bounds. | `fail bounds` |
| array_signed | `n < 4` lets an `i32` below zero through. | `fail bounds` |
| array_twice | A second use of an array that a call took. | `value 2` |
| array_copies | A write to one of two copies does not show in the other: octets, two words, records, a table and a sliced array. | `value ((4, 50, 40, 5), (1, 0, 5000000000), 134, 2299, 11724)` |
| array_lent | One call takes an array and a loan of it. | `value 2` |
| array_nested | An array of arrays. | unsupported expression at `array` |
| array_outside | `xs[2]` of two elements. | rejected type at `2` |
| array_length | Two elements for `array u32 3`. | rejected type at `[` |
| array_element | `[1, true]`. | rejected type at `true` |
| array_mixed | An `array i8 2` for an `array u32 2`. | rejected type at `ys` |
| array_open | `[none, some (u64 5000000000), none]` and others whose first elements leave the type open. | `value ((none, some 5000000000, some 3), (node 5000000002, some (some true)))` |
| array_word | `n[0]` of a word. | rejected type at `0` |
| attempt_moved | An owned local moves into `attempt` before a request that an arena refuses. | `heap+5 heap+6 r!1 heap-5 heap-6`, then `value 6` |
| attempt_owner | One would move after such a request. | unsupported expression at the protected call |
| atomic_cell | A local atomic cell and a load. | unsupported input at `u32`, the result with its effect |
| atomic_input | An input that borrows an atomic cell. | unsupported input at `u32` |
| atomic_fence | A fence without a signature around it. | unsupported expression at `atomic.fence` |
| option_kinds | Options of a record and of a text, in fields and results. | `value (entry (key 1, name none, place none), entry (key 2, name some "b", place some (point (x 3, y 4))), (0, 12))` |
| option_arms | Arms that look into the payload: a numeral, a guard, a bool and parts. | `value ((1, 2, 3), (2, 0, 1), (1, 5, 106))` |
| option_letters | A type parameter that stands for a payload or for an option. | `value (some (some 2), (true, 3, 3), (some true, some 3))` |
| option_guessed | A first arm `none` whose type only the second arm tells. | unsupported expression at `true` |
| option_unread | `match none with` and a pattern `some true`. | unsupported expression at `true` |
| option_opened | The same for the `x` of `some x`, which a match compares with `true`. | unsupported expression at `true` |
| option_array | `main` gives `some [1, 2]`. | unsupported result at `main` |
| option_wider | An option of 40 words, so 41 with its tag. | unsupported instance at the payload |
| marks_full | 48 types of `none` and 48 of arrays and their numerals, as many as the table takes. | `value 20` |
| marks_past | One type of `none` more. | limit 15 at the last `none` |
| fields_plain | Constructors that hold integers, a bool, a type of its own, an option and a record. | `value ((9, 4, 7), (6, 8, 12), 5000000000)` |
| fields_tested | Patterns that look into such fields, and a name for a whole pair. | `value (((3, 4), (5, 5)), (1, 8, 3), (1, 3))` |
| fields_wide | Fields of more than two words, whose words lie in blocks. | `value ((2, 6, 2), (6, 8))` |
| fields_refused | A request that an arena refuses after the block was filled. | `value 8` |
| clauses_guarded | Clauses that only guards tell apart, with several, owned, generic and captured inputs. | `value ((true, false, false), (2, 8, 5), (ticket 1, ticket 12), 4, (true, false))` |
| nominal_opened | Patterns that open types of their own around numerals, a text, a tuple and a record. | `value ((10, 9), ("none", "Ada"), (2, 7), 56)` |
| words_held | Three values of 14 words, and a tuple that leaves `main` where its words are. | `value ((1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13), 16)` |
| words_many | A fourth such value, after two that are gone. | `value ((1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13), 17)` |
| tuple_ends | Tuples that end a body, also one where a list waits for its drop, which comes first. | `heap-N`, then `value (4, (5, 5), (0, false, 1))` |
| enum_main | A constructor of an enumeration, whose name the program prints. | `value bright` |
| enum_arms | A match on two of them at once, and guards beside constructors. | `value ((true, false, true), (1, 3, 2, 4))` |
| enum_held | Enumerations in a record, an option, a result, a field, a box and a cell. | `heap+1`, the cells of two lists, then `value (lamp (name "desk", state dim, watts 8), (some dim, none), ok off, err 6, dim, bright)` |
| enum_array | An array of them. | `value [off, bright, dim]` |
| enum_cover | Two arms for three constructors. | rejected coverage at `match` |
| enum_other | A constructor of another enumeration. | rejected type at `shut` |
| open_told | Clauses that write no type for their input, which an arrow says. | `heap+N heap-N`, then `value (50, 5, 0, 3, dim)` |
| open_called | Functions whose arguments tell the types of their inputs, at several types. | `log a`, `log b`, then `value ((8, 144), (4, "x"), (3, (true, true)), some ("a", true))` |
| open_owned | A list for such an input, which the function might borrow. | unsupported instance at the argument |
| open_guessed | A numeral for one whose body asks for a `u8`. | unsupported expression at `u8` |
| open_held | A binding of such a clause. | unsupported instance at `add` |
| alias_behind | Names of a type and a value that stand behind their uses. | `value 6` |
| refined_alone | A [refinement](../../../lyren/elaborate/refinements.md) without the answer of the checker, which this replay does not ask. | unsupported declaration at `positive` |

The checker rejects unit_word, word_unit and option_word for type,
option_cover and option_twice for coverage and unknown_call for scope at
the same offsets, and so are text_log_str and text_input rejected for type. It
accepts prelude_log and log_call, whose runs log `hi` and `start,note` as
the programs do, prelude_bool and bool_word, whose runs give `value true`
and `value 5` as the programs do,
option_nested, whose run gives `value some (some 3)`, and word_entry,
which the evaluator does not run either: its `main` takes no unit. It
accepts text_value, text_log, text_lent, text_first, text_table,
log_escape, log_hole, the four decoded texts and the four programs with
holes, whose runs give the same values and logs, byte for byte, and
text_full, text_count and text_bytes, whose runs give their texts, so limit 12 is the
generator's own. It rejects text_mixed for type at the generator's
offset: without a written result the first arm's string fixes the
match's type. text_applied and text_hole_str are unsupported there too,
at the same offsets. It accepts typed_word, typed_text, typed_match and
typed_provider, and the runs of the first two give the same values and
log, and that of typed_provider gives 4. It rejects typed_mismatch and
typed_string at the generator's offsets. It accepts the first four int
programs, int_option, int_hex and int_field, whose runs give the same values
and logs, does not read the recursion of int_tail, and rejects int_wide,
int_negative, int_mixed and int_arm at the generator's offsets, or at the
parenthesis before one, and int_cover at its `match`.
int_word and int_twice are unsupported there too, and so are int_outside,
already at its `let`, int_below and int_count. It accepts int_bits, int_not
and int_shift, whose runs give the same values, and int_width, int_two,
int_guessed, int_masked and int_parameter, whose runs give 3, 3, 4, 1 and `true`.
It accepts int_arms_open, int_subject_open and int_payload_open, whose runs give
1, `false` and 4, and rejects int_arms_written at the same offset. It accepts
int_alone and int_hole, whose runs give `false` and `"x=4294967296"`.
It accepts sum_model, sum_order and sum_piped, whose runs give the same values
and logs, and sum_width, whose run gives `none`. It rejects sum_right at the
same offset and sum_hidden for type at `add`, since a `u32` has no such field,
and leaves sum_partial unsupported. It accepts difference_model, product_model
and bounded_piped, whose runs give the same values and logs, and
product_width, whose run gives 255, bounded_widths and bounded_signs, and
rejects difference_left at the same offset. It accepts
library_function and library_option after the file of their module, and the
runs give the same values and logs.
It accepts wide_wrap, wide_order and
wide_match, whose runs give the same values, wide_box, whose run gives
`box 3`, and wide_option, wide_more, wide_field, wide_bits, wide_inputs and
wide_beyond, does not read
the recursion of wide_flow, rejects wide_over, wide_under, wide_negative,
wide_joined and wide_payload as the generator does and leaves wide_twice and
wide_word unsupported. The `.out` files of the
wide programs hold numbers worked out with integers of any size.
It does not read the recursion of text_built.
It accepts signed_texts and signed_word, whose runs
give the same values, signed_effects, signed_fail and signed_row_fail, whose
runs give the same value and logs, signed_row, whose run gives the same value and logs, and
signed_diverge, whose run reaches limit 7. It rejects
signed_input and signed_result for type, the first at its input, which the
generator leaves unsupported at the signature, and the second at the same
offset. It accepts bool_order, bool_less,
bool_demand and bool_spare, whose runs give the same values and logs, and
bool_option and bool_field, whose runs give `value some true` and `value 3`.
It rejects bool_cover, bool_foreign, bool_pattern, bool_left, bool_right and
bool_not at the same offsets, and bool_equal and bool_unequal for their
operator. It leaves bool_order_bool and bool_chain unsupported at the same
offsets and bool_mixed at its `true`. It accepts bool_flow, whose run gives
the same value. It does not read the recursion of bool_tail, so the `.out`
file comes from the rules, worked out by hand.
The checker accepts equal_words, equal_guards, equal_options and
equal_joined, whose runs give the same values, and equal_sum, equal_owned and
equal_bare, whose runs give 1, 1 and `true`. It rejects
equal_mixed, equal_number, equal_ready and equal_cover_bool at the same
offsets, equal_cover for coverage at its `match`, equal_effect for effect
at `noisy` and equal_truth for type at `true`. equal_plain and equal_moves
are unsupported at the same offsets there. It accepts equal_named,
equal_wide, equal_halves, equal_bytes, equal_nested, equal_calls,
equal_subject, equal_typed and equal_trailing, whose runs give the same
values and logs, equal_spare, whose run gives 1, and equal_arm, whose run
gives 3. It accepts equal_deep, whose run reaches
limit 7. It rejects equal_held for ownership, since a guard takes nothing,
and equal_signs at the same offset, leaves equal_guessed unsupported at its
`let`, and does not read the recursion of
equal_cycle and equal_inner.

It accepts divide_model, divide_dynamic, divide_piped and divide_width, whose
runs give the same values and 28, and divide_failure and divide_refused, whose
runs fail as the programs do. The runs of divide_widths and divide_signs log
the same lines. It rejects divide_zero and divide_truth at
the same offsets, or at the parenthesis before one. divide_value and divide_guard are
unsupported there too, and so is divide_ordered, whose divisor is a call:
nothing says whether it may give zero.

It accepts drop_list, drop_chain and drop_tree, whose runs reach limit 7 at
the 64th cell or node, so their events come from the rules, worked out by hand.

It accepts pattern_numeral, pattern_last, pattern_fall, pattern_option,
pattern_whole, pattern_hidden, pattern_order, pattern_grouped and pattern_named,
whose runs give the same values, and
pattern_failure, whose run fails with `oom` as the program does. The events
come from the rules, worked out by hand. It rejects pattern_cover,
pattern_foreign, pattern_wide and pattern_missed at the same offsets, and leaves
pattern_below, pattern_binders, pattern_payload, pattern_spare and the
recursion of pattern_deep unsupported. It accepts pattern_deeper and
pattern_steps, whose runs give 0 and 9999, since the limits are the
generator's own.
It accepts pattern_subject, whose run gives the same value.
It accepts clause_numeral, clause_list, clause_between, clause_order,
clause_piped, clause_log and clause_pair, whose runs give the same values and
logs. It rejects clause_missing at the same offset.
The checker accepts name_float, float_relation, name_input, name_held and
name_passed, whose run gives a function, which prints as `other`. It leaves
name_exact unsupported and rejects name_member and name_value at the same
offsets.

It accepts float_rounded, float_order, float_least, float_whole, float_infinity,
float_passed, float_sum, float_arithmetic, float_invalid and float_quotient, whose
runs give the same values, and float_guess, whose run gives `true`. It rejects
float_mixed and float_wider at the same offsets and float_whole_quotient, and
leaves float_pattern and float_bounded unsupported.

The checker accepts cell_region, cell_second, cell_give, cell_contents, cell_named,
cell_unmade and cell_piped, whose runs give the same values and log, and
cell_result, cell_nested, cell_entry, cell_hidden, whose run gives 3, and
cell_piped_write, whose run logs `given`, then `made`. It rejects cell_type,
cell_word and cell_wide at the generator's offsets, cell_guard for effect at
`bump` and cell_loan and cell_moved for ownership at the `c` that moves, where
the generator names the lent one. It does not read `with (alloc r)` around
these trees, so the events of cell_owned, cell_temporary, cell_failure,
cell_tail and cell_piped_fails follow from the evaluator's rule that a write
drops the old contents in the running call, worked out by hand. Nor does it
read the recursion of cell_cycle.

The checker leaves generic_tail, turn, growth and cycle unsupported, whose recursion
nothing certifies, and generic_moved, region and foreign, and accepts every other
generic program. The evaluator gives the values and logs above for generic_same, signed,
unit, option, names, unused, unread, product, named, deep, piped, cell, plain, lent,
field and guessed, and values for generic_braces, none, result, many, literal and loan,
whose verdicts are the generator's own. It gives 9 for generic_owned and fails with
`oom` for generic_failure, as the programs do. The events of both come from the rules of
[lowering](../../../lyren/generate/lowering.md).

The checker accepts every closure program but seven. It leaves closure_tail and
closure_growth unsupported, whose recursion nothing certifies, closure_failure and
closure_attempt for their handlers and closure_word at the same offset, and it rejects
closure_input for type at its `3` and closure_literal at its `n`. The evaluator gives
the same value and logs for the others that pass. It also gives values for
closure_choice, constructor, prelude, unread, provider, inner, swapped and instance,
whose verdicts are the generator's own.

It accepts tuple_tail, tuple_long and tuple_owner. The evaluator reaches limit 7
at the first and gives the 41 numbers of the second and 3 for the third. It
accepts the four of records too. The evaluator reaches limit 5 at record_tail,
gives the value and logs of record_scope, 8 for record_long and
`holder (name "a", held box 3)` for record_owner. It accepts lent_count_long and
lent_count, whose runs give 7, and call_shared and call_shared_on, whose runs give 1. It
leaves call_escape unsupported, where the evaluator meets the box of a closed arena.

The checker accepts tail_steps and tail_typed. The run of tail_typed gives the
same value and logs, and that of tail_steps reaches limit 7. The checker leaves
tail_owned unsupported, whose recursion nothing certifies, so its events come
from the rules, worked out by hand. It accepts name_letters, whose run gives the
same value and log.

The checker accepts attempt_moved and attempt_owner. The evaluator gives 6 and 3,
and the events come from the rules of
[lowering](../../../lyren/generate/lowering.md).

The checker accepts atomic_cell, atomic_input and atomic_fence, whose runs give
7, 1 and 1.

It accepts array_index, bounds, kinds, passed, order, held and frame, whose runs
give the same values and logs, array_turns, whose run reaches limit 7, and
array_pairs, whose run is unsupported, so the values of these two come from the
rules. It also accepts array_arm, twice, copies and lent, whose runs give the same, and
array_attempt, guessed and widths, which run there and whose verdicts are the generator's own. It
rejects array_outside, length, element, mixed and word at the same offsets and
leaves the others unsupported.

It accepts the programs of options, marks and fields, nominal_opened,
clauses_guarded, words_held, words_many, tuple_ends, enum_main, enum_arms, enum_held,
and open_told, whose runs give the same values and logs, and also option_guessed,
option_array, option_wider, marks_past and unit_doubled, whose verdicts
are the generator's own. It rejects enum_cover and enum_other at the same offsets and
leaves the other four open programs unsupported. Its verdict on enum_array is that of
enum_main, and so is the run.

The programs of [functions that call each other](cycles.md), of
[results and failures](results.md), of [slices](slices.md), of
[wide integers](integers.md), of [writes](writes.md), of [storage](storage.md), of
[vectors](vectors.md), of [futures and tasks](futures.md), of [pointers](pointers.md), of
[sums that copy](variants.md), of [sums with type parameters](applied.md), of
[functions in places](stored.md), of [wide values](wide.md), of [long runs of bindings](runs.md), of [polymorphic inputs](polymorphic.md), of
[options and results with owners](owned.md), of [lent owners](loans.md) and of
[products with labels](labels.md) stand on pages of their own.
