# Placement replay

Suite 41 replays the [placement scenarios](../../../lyren/.x/tests/placement.jsonl),
the adjacent [cases.jsonl](cases.jsonl), the
[handler cases](../../../lyren/.x/tests/placement/handlers.jsonl) and
the [value programs](#value-programs)
through the [next-dialect code generator](../../../lyren/generate/).
[replay.lyr](replay.lyr) joins the parse filter from the parser
sources, `lyren/syntax/integers.lyr` and `modules.lyr`, `link.lyr` and
`parse.lyr` of `lyren/elaborate`, and the generator's collect filter and
generator from the parser's arena, `lyren/elaborate/tree.lyr`
and `lyren/generate`, as its README orders them, drops indentation,
whole-line comments and spaces that separate no two tokens from all
three with `bind_input.lyr` and compiles them.

For a row with an expression it writes a unit: the chapter's
[declarations](../../../lyren/.x/tests/placement/tree.lyr), then
`let r := arena N` with the row's `capacity_r`, `let s := arena 64`, an
adjacent case's own `declarations` and the expression as `main`. Both
providers have 64 slots unless the row says otherwise. The parse filter
writes the unit's tree image, the collect filter the table of its
declarations, the generator turns both into S0 under the
row's `restriction`, `no_heap` or `no_alloc` if it names one, C0
compiles that with the runtime and the program runs natively. Its
output must spell the row's expect: each event on its own line, then
`heap` with the heap grants and the outcome. A row that expects a
verdict must be refused with exactly those words, without the offset.
The listing keeps the word at the verdict's offset, after any opening
parentheses, as in `rejected region at a`, so rows.txt pins where each
verdict arose.

A scenario row states its expectation in words. Its realization in
[scenarios.jsonl](scenarios.jsonl) has the same id, an expression and the
observation those words describe, and runs like an event row. The stage
rows of placement.jsonl keep the stage spelling `alloc.in r e`. The
realizations and the adjacent cases spell its target, `with (alloc r) (e)`,
and the block form `let _ := with (alloc r);`.

| Row | Words | Realization | Observed |
| --- | --- | --- | --- |
| restore | only s supplies the final leaf | under `with (alloc s);`, an `attempt` around `with (alloc r) (sample ())` with r empty, then `leaf 7` | `r!1 s+7`, heap 0, success |
| strict | one s slot before entry to store | under `with (alloc s);`, `store r (leaf 42)` where `store` builds `node (t, leaf 0)` in its provider input | `s+42 r+0 r+N`, heap 0, success |
| provider_once | one event before any child request | `with (alloc (pick ())) (sample ())` where `pick` records one failed request on an empty `probe`, then gives `r` | `probe!0 r+1 r+2 r+N`, heap 0, success |
| no_heap | accept with capacity and failure tracked | `with (alloc r) (sample ())` under `no_heap`; case no_heap_full runs it with two slots | `r+1 r+2 r+N`, heap 0, success; with two slots fail oom |
| no_alloc | reject dynamic slot request | `with (alloc r) (sample ())` under `no_alloc` | rejected effect |
| escape | reject region escape | under a local `let a := arena 1;`, a root in r with its first child in a | rejected region |
| rehome | reject region escape | a leaf built in a local arena, then `with (alloc r) (x)` | rejected region |
| lifetime | retain dependency on caller region | `build r` with `build := \| (p : provider) -> (let _ := with (alloc p); sample ())`; case lifetime_local passes a local arena instead | `r+1 r+2 r+N`, heap 0, success; with a local arena rejected region |
| reserve | initializer not entered | `with (alloc r) (box.init (with (alloc s) (leaf 1)))` with r empty; case strict_reserve uses `box` instead | `r!N`, heap 0, fail oom; with `box` `s+1 r!N s-1` |

The replay never chooses a program or an answer by id. It reads each
row's expression and expect. A row the generator does not support is
listed with the missing feature. A rejection or a limit is never the
outcome of a row that expects events, and a program that does not print
the expected events fails the suite. A scenario row without a
realization is listed as pending. The listing must match
[rows.txt](rows.txt).

## Handler cases

The handler cases spell the
[first-class handlers](../../../lyren/.x/spec/28-computation.md#handler-values)
of [construction in place](../../../lyren/.x/spec/25-placement.md). They
use the same chapter, providers and events as the stage rows and are
listed after `handlers/`. Their ids repeat those of the stage rows that
observe the same trace.

| Row | Expression | Observed |
| --- | --- | --- |
| direct | `with (alloc r) (leaf 42)` | `r+42`, heap 0, success |
| block | `let _ := with (alloc r);` then `sample ()` | `r+1 r+2 r+N`, heap 0, success |
| call | `sample ()` under a handler bound as `local` | `r+1 r+2 r+N`, heap 0, success |
| nested | `s` for leaf 1 inside `r` | `s+1 r+2 r+N`, heap 0, success |
| existing | `with (alloc r) (x)` for x built in `s` | `s+42`, heap 0, success |
| parent | `r` has two slots | `r+1 r+2 r!N r-2 r-1`, heap 0, fail oom |
| reuse | three scopes of one handler value | `r+1 r+2 r+N`, heap 0, success |
| escape_handler | `alloc a` returned from the scope of a local arena `a` | rejected region at `a` |
| not_handler | `with (u32 3) (leaf 42)` | rejected type at `u32` |
| missing_body | `with (alloc r)` | rejected syntax at `with` |

A handler case states a rejection as a rule, such as
`escaping local provider`, which describes the semantic observation
apart from any diagnostic. [readings.jsonl](readings.jsonl) states the
verdict that each rule calls for in the generator's fragment and cites
the rule word for word. The reading's verdict must refine the row's, as
`rejected region` refines `rejected`. A row whose rule has no reading
is pending.

| Rule | Reading |
| --- | --- |
| escaping local provider | `rejected region`: the handler `alloc a` reaches the local arena `a`, so it cannot leave `a`'s scope, even uninstalled. The listing names `a`. |
| handler type | `rejected type`: `with` installs only a handler, and a word is none. The listing names the handler's value. |
| missing body | `rejected syntax`: chapter 28 gives every scope a parenthesized body, and the parser keeps `(scope (group (app alloc r)) (missing body))`. The listing names the scope's `with`. |

A recovered tree is otherwise unsupported, never rejected, so no parser
gap passes as one of these rejections.

## Adjacent cases

| Case | Next to | Shows |
| --- | --- | --- |
| moved_cleanup | children | Moved locals are fields of the failed request, dropped right to left. |
| scope_end | existing | An owned local still held when its scope ends is dropped there. |
| held | first | A failure drops a held local. |
| discarded | held | A discarded local is dropped at once, and a failed call then undoes nothing more. |
| subtree | parent | A built subtree is dropped whole, its fields right to left. |
| heap | direct | Without a scope the heap serves the request and counts it. |
| restored | nested | The heap serves again once the scope restored it. |
| widest | direct | The largest `u32` payload. |
| range | widest | One past it is no `u32`: full Lyren reads it at a wider type, which the sum's parameter allows, so it is unsupported. |
| twice | children | A moved local cannot move again. |
| unknown | direct | An undeclared provider is out of scope. |
| payload | call | A word cannot fill a tree field. |
| instance | direct | A tree in a field of the parameter is unsupported, not rejected. |
| block_nested | block | A scope of `s` inside the block form, then `r` again. |
| block_failure | block | A failed block restores the heap before `leaf 9`. |
| attempt_ok | restore | A discarded successful result drops its value. |
| attempt_box | attempt_ok | A failed request for a box leaves no box in the discarded result: `r!1 heap+2`. |
| attempt_box_ok | attempt_box | With a slot in r the discarded result drops the box: `r+1 r-1 heap+2`. |
| named_handler | block | Binding the handler's input by name is unsupported. |
| other_handler | block | A handler other than `alloc` and `attempt` is unsupported. |
| result_value | restore | A result cannot leave `main` yet. |
| callee_failure | strict | With r empty, `store` drops its owned input `s-42` before it reports the failure. |
| unused_input | strict | An owned input still held is dropped when the body is done. |
| word_input | strict | A `u32` input copies into two leaves. |
| provider_argument | strict | A word is no provider: rejected type. |
| partial | strict | A missing argument is a partial application, unsupported. |
| provider_field | provider_once | A constructor field of type `provider` is unsupported. |
| no_heap_full | no_heap | Under `no_heap` the arena still fails and cleans up: `r+1 r+2 r!N r-2 r-1`. |
| no_heap_block | no_heap | The block form installs a provider as a scope does. |
| no_heap_ambient | no_heap | `sample ()` with no installed provider would use the heap: rejected effect. |
| no_heap_unreached | no_heap | A function main never calls may request from the heap. |
| no_alloc_word | no_alloc | `with (alloc r) (u32 3)` requests nothing and is accepted. |
| no_alloc_unreached | no_alloc | A function main never calls may request a slot. |
| local_use | escape | A local arena's leaf is dropped inside its scope: `a+1 a-1 r+2`. |
| local_tree | rehome | A tree built in a local arena is dropped before the arena closes. |
| local_failure | escape | A full local arena fails, and its held leaf is dropped before it closes. |
| arena_argument | local_use | An arena that no binding holds, as in `alloc (arena 1)`, is valid and has no scope to close it here yet, so it is unsupported and not out of scope. |
| arena_misspelled | arena_argument | A name that nothing declares stays out of scope. |
| provider_escape | escape | A local provider itself cannot leave its scope. |
| ambient_escape | lifetime | `sample ()` under `with (alloc a);` reaches the local arena through its caller's provider. |
| lifetime_local | lifetime | `build a` with a local arena reaches it through the input. |
| strict_reserve | reserve | `box` evaluates its value first, so s grants and cleans up the leaf. |
| init_order | reserve | `box.init` reserves the box before its value: `r+N r+1`. |
| strict_order | reserve | `box` requests the box after its value: `r+1 r+N`. |
| init_failure | reserve | The value fails after the reservation, and the reserved slot returns without a cleanup event. |
| boxed_word | reserve | A box of a word is labeled by the word: `r+3`. |
| init_word | reserve | `box.init` of a word is unsupported, since the reservation promises a handle. |
| handler_once | handlers/call | A handler that a call returns is made once, under the surrounding provider, before the body: `probe!0 r+1 r+2 r+N`. |
| block_value | handlers/block | `let _ := with local;` installs a bound handler for the rest. |
| attempt_scope | handlers/block | `with attempt (e)` is the scope form of the failure handler. |
| scope_failure | handlers/parent | A failed scope inside `attempt` restores the heap before `leaf 9`. |
| reuse_scoped | handlers/reuse | A bound handler installs nothing outside its scopes: the node takes a heap slot, `r+1 r+2 heap+N`. |
| local_handler | handlers/escape_handler | A handler of a local arena may serve a scope inside the arena's own: `a+1 a-1`. |
| handler_result | handlers/escape_handler | A handler that a call makes from a local arena still reaches it. |
| provider_handler | handlers/not_handler | A provider is no handler: `alloc` makes one. |
| handler_input | handlers/not_handler | `alloc` takes a provider, not a handler. |
| unknown_handler | handlers/not_handler | A handler name the generator does not know is unsupported. |
| empty_body | handlers/missing_body | `with h ()` parses, and its body is the unit value, which requests nothing: heap 0, success. |
| bracket_body | handlers/missing_body | A body in brackets is no body, whatever the parser repaired after it. |
| missing_handler | handlers/missing_body | `with 3 (leaf 1)` lacks its handler, so `(leaf 1)` is no body either. |
| binding_body | handlers/missing_body | A binding without the rest it scopes over is a recovered tree, unsupported. |
| handler_failure | handlers/call | A handler whose making fails skips the body: `probe!0`, fail oom, and `r` grants nothing. |
| nil_tag | direct | A constructor without a payload is an immediate tag: `cons (1, nil)` takes one slot, `r+N`. |
| nil_full | second | The tag needs no slot of the full arena, and dropping the inner `cons` prints nothing for its `nil`: `r+N r!N r-N`. |
| nil_no_alloc | no_alloc | `nil` requests nothing, so `no_alloc` accepts it. |
| nil_payload | payload | A constructor without a payload takes none: rejected type at the argument. |
| eight_scopes | handlers/nested | Eight nested scopes around a leaf fit one generated function: `r+1`. |
| nine_scopes | handlers/nested | A ninth reaches limit 6, the frame words of one function, and no program is printed. |
| match_arm | reserve | `box.init` of a match reserves the box, then only the selected arm builds: `r+N r+1`. |
| match_first | direct | A numeral arm selects its value: `r+7`. |
| match_name | direct | A final name binds the subject's value for its arm: `r+5`. |
| arm_failure | parent | A failure inside an arm cleans up as outside one: `r+1 r+2 r!N r-2 r-1`. |
| arm_held | held | A failed arm undoes only its own acquisitions, and the match then drops the held `s-7` once. |
| arm_types | payload | Every arm gives the first arm's type: rejected type at the second. |
| arm_coverage | payload | A match without a final `_` or name misses values: rejected coverage. |
| arm_twice | payload | A repeated numeral arm, which C0 refuses, is unsupported. |
| match_tree | instance | Naming a handle field makes the match consume its subject, so the leaf arm holds the whole leaf and drops it at its end: `heap+1 heap-1`. |
| arm_moves | existing | An arm that moves an owned value from outside the match is not read yet. |
| match_leaf | existing | A match reads a local tree where it is: its word field builds a leaf in `s`, and its scope still drops it, `r+5 s+5 r-5`. |
| match_cons | nil_tag | The `cons` arm copies its word field: `r+N s+3 r-N`. |
| match_nil | nil_tag | An immediate tag selects its arm too: `s+9`. |
| variant_coverage | arm_coverage | Without a final `_` every constructor needs its arm. |
| variant_foreign | arm_types | A constructor of another sum is a type error. |
| moved_subject | twice | A local whose value moved away cannot be read. |
| add_wraps | widest | Addition of two words wraps: `4294967295 + 1` labels a leaf `r+0`. |
| add_field | match_leaf | A field read by a match feeds an addition: `r+5 s+6 r-5`. |
| add_tree | payload | Addition takes words: rejected type at the tree. |
| stated_result | word_input | A function may write its result type: `r+7`. |
| stated_mismatch | stated_result | A body of another type than the written one: rejected type at the body. |
| recursion | call | A function that writes its result type calls itself, each leaf before its parent: `r+0 r+1 r+2 r+3 r+N r+N r+N`. |
| recursion_failure | parent | With five slots the second parent fails, and each call drops what it holds: `r-N r-3 r-2`, then `r-1` and `r-0`. |
| recursion_nested | recursion | A recursive callee typed in the middle of a recursive caller leaves the caller free to call itself. |
| recursion_word | recursion | A function that calls itself on words: `r+5`. |
| recursion_regions | lifetime_local | A function that passes its providers on rotated may return a slot of any of them, which the typing finds in its third pass: rejected region at `a`. |
| recursion_dropped | recursion_regions | The same result dropped before the local arena closes: `a+0 a-0 heap+5`. |
| recursion_unstated | recursion | A function that calls itself without a written result type is unsupported. |
| recursion_mutual | recursion | Two functions that call each other: `r+4`. |
| mutual_no_heap | recursion_mutual | A request that a function reaches only through one still being typed: rejected effect at `start`. |
| tail_deep | recursion_word | A call from an arm of a function's body match is a tail call: 100,000 levels give `r+100000`. |
| tail_failure | recursion_failure | A failed request 1,000 tail calls deep returns its failure through each: `r!1000`, fail oom. |
| tail_held | recursion | An arm that still holds a local makes no tail call and drops it after the call: `heap+0 heap+1 heap+2 heap-2 heap-1 heap-0`. |
| tail_input | unused_input | A function that holds an owned input checks the arm's call, then drops the input: `r+1 r-1 r+5`. |
| tail_main | call | `main` itself may return the selected arm's call as it is: `heap+1 heap+2 heap+N`. |
| sub_wraps | add_wraps | Subtraction wraps: `0 - 1` labels a leaf `r+4294967295`. |
| mul_wraps | add_wraps | Multiplication wraps: `65536 * 65536` labels a leaf `r+0`. |
| mul_binds | add_field | `*` binds tighter than `+` and `-`, which group from the left: `1 + 2 * 3 - 4` is `r+3`. |
| mul_tree | add_tree | Multiplication takes words: rejected type at the tree. |
| divide | add_tree | Division, whose zero divisor chapter 16 traps or excludes by a nonzero witness, is not read yet. |
| count_down | recursion | A function that calls itself with `n - 1` builds each leaf before its parent: `r+2 r+1 r+0 r+N r+N`. |
| match_value | match_leaf | A match owns a call's result and drops it after the arm built its value: `heap+9`, then `heap-N heap-2 heap-1`. |
| match_option | match_value | A function returns `some 6`, whose word the arm reads: `r+6 r+7 r-6`. |
| match_none | match_option | `none` is an immediate tag, so the held value takes no slot and drops silently: `r+0`. |
| match_value_failure | arm_failure | A failed arm leaves the match to drop the held value with the rest: `r!9 r-N r-2 r-1`. |
| arena_loop | local_use | A tail-recursive loop opens and closes one local arena per step, sixteen in all, and each reuses the closed one's number: `a+16 a-16` down to `a+1 a-1`. |
| providers_fifteen | provider | Fifteen declared providers, r and s among them, fit: `p13+1`. |
| providers_sixteen | providers_fifteen | A sixteenth reaches limit 9 at its capacity, and no program is printed. |
| nesting_four | call | Four functions typed within one another fit: `heap+1`. |
| nesting_five | nesting_four | A fifth reaches limit 10 at its name. |
| locals_thirteen | local_use | Thirteen local providers fit one function, two frame words each. |
| locals_fourteen | locals_thirteen | A fourteenth reaches limit 6 at the first, whose close comes last, before limit 11 could. |
| mirror | match_tree | A function that takes a node's fields builds the mirrored tree and frees the node silently: `r+2 r-2 r+1 r-1`, then the new `r+N`. |
| total | mirror | Consuming a tree into a word drops each leaf as its arm ends: `heap-1 heap-2`, then `heap+3`. |
| mirror_failure | recursion_failure | With four slots the second new leaf fails: the leaf arm drops its old leaf, the node arm the new one, `r!1 r-1 r-2`. |
| take_left | match_value | An arm that takes one field drops the other, unnamed, at its end: `r-2`, and the result is the left leaf. |
| consumed_subject | moved_subject | A local that a consuming match took is moved: rejected ownership at its next use. |
| take_nested | mirror | A consuming match on a taken field takes that field's fields in turn: `r-2 r-1` from the inner arm, then `r-3` from the outer one. |
| take_failure | mirror_failure | A request that fails after an arm took both fields drops them, newest first, and the freed node prints nothing: `r!9 r-2 r-1`. |
| logical_skip | local_failure | A skipped right operand requests nothing from the full `r`: only the last leaf fails, `r!3`. |
| logical_failure | arm_held | A failure in the right operand drops what it acquired, then the held `x` once: `r!N r-2 r-1 s-7`. |
| logical_attempt | logical_failure | Under `attempt` that failure leaves `x` alone, which main gives: `s+7 r!1`. |
| logical_held | held | A local of the right operand is dropped at its end, before the match: `heap+5 heap-5 heap+6`. |
| logical_moves | arm_moves | A right operand that moves an owned value from outside is not read yet. |
| logical_left | logical_moves | The left operand always runs, so it may move one: `heap+1 heap-1 heap+2`. |
| logical_wide | nine_scopes | Thirteen operands joined by `&&` fit one generated function beside a match and two leaves. |
| logical_wider | logical_wide | A fourteenth reaches limit 6. |
| typed_local | scope_end | A local of a written type drops at its scope's end as any other: `s+7 r+1 s-7`. |
| typed_moved | twice | It moves as any other too: rejected ownership at its second use. |

## Value programs

Each name in [values.txt](values.txt) is a whole unit in
[values](values/), whose `main` takes unit as the checker's and the
reference evaluator's programs do. The replay generates it for request
`V`, so its program prints main's value after the outcome, and the
program's output must be its `.out` file exactly. A program that the
generator refuses is listed with its verdict, as a case is.
`library_bits` imports a module of [lyren/std/next](../../../lyren/std/next/README.md),
whose file [programs.lyr](programs.lyr) joins before it.

| Program | Shows | Observed |
| --- | --- | --- |
| add_call | A call of two words, `add 2 3`. | `value 5` |
| unit_main | `main` gives unit back. | `value ()` |
| unit_input | `five ()` passes nothing for the unit input. | `value 6` |
| unit_word | A word is no unit: `five 3`. | rejected type at `3` |
| word_unit | Unit is no word: `next ()`. | rejected type at `()` |
| word_entry | `main` of a word input is no entry. | unsupported entry at `x` |
| tree_value | A leaf has no report yet. | unsupported entry at `main` |
| option_some | `some x` binds the payload of `some 7`. | `value 7` |
| option_pass | A call's option goes on to a call, and `none`'s arm comes first. | `value 42` |
| option_wrap | main gives `some 3`. | `value some 3` |
| option_empty | main gives `none`, whose tag 0 is a success too. | `value none` |
| option_cover | No arm for `none`. | rejected coverage at `match` |
| option_twice | A second arm for `some` and none for `none`. | rejected coverage at `match` |
| option_nested | `some (some 3)`. | unsupported instance at `some` |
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
| text_table | 64 texts of 64 bytes, as many as the runtime holds, each logged once. | 64 logs, then `value 5` |
| text_count | A 65th text. | limit 12 |
| text_bytes | 64 texts of 4,097 bytes. | limit 12 |
| text_unicode | `"hello \u{4c}yren"`, as RUN.UNIT.006. | `value "hello Lyren"` |
| text_spelled | Escapes of a tab, a line break, `$`, a quote, a backslash, UTF-8 and a control. | the value spelled as the evaluator spells it |
| text_raw | `raw "a\nb"` keeps its backslash, as RUN.UNIT.023. | `value "a\\nb"` |
| text_lines | A multiline literal without its framing and closing indentation. | `value "line one\n  line two"` |
| text_hole | `"hello ${name}"` of a str input, as RUN.UNIT.003. | `value "hello Lyren"` |
| text_hole_word | `"count=${count ()}"`, a word in decimal, as RUN.UNIT.019. | `value "count=3"` |
| text_hole_lines | A multiline rule title with a str and a word, as RUN.UNIT.018. | `value "rule width\n  at line 88"` |
| text_hole_nested | Holes of a call that builds a text, of a literal, and in a log. | `log n=4`, then `value "ab7cd"` |
| text_hole_str | A literal with holes for a str input. | unsupported expression |
| text_built | 128 turns that build the 256 texts the runtime holds. | 128 logs, then `value 0` |
| signed_texts | Functions whose signatures type their clauses, as RUN.UNIT.024. | `value "(((((((((((((((x)))))))))))))))"` |
| signed_word | Signatures of a word and of the unit input. | `value 4` |
| signed_input | A signature whose input type is not the clause's. | unsupported declaration |
| signed_effects | A signature with the effect `log`. | `log a`, then `value 3` |
| signed_diverge | One with another effect. | unsupported declaration |
| signed_result | A body of another type than its signature's result. | rejected type at `x` |
| bool_order | `<`, `>`, `<=` and `>=` of lower, equal and higher words on both sides of 2^31. | `value true` |
| bool_less | `u32 7 < 3`. | `value false` |
| bool_demand | `&&` and `\|\|` run the right operand only when the left leaves the result open. | logs `a c d e g h i k`, then `value true` |
| bool_flow | A bool as an input, a result, a local, a subject and a final name. | `value false` |
| bool_word | A match on a bool gives a word. | `value 5` |
| bool_tail | 100,001 tail calls that pass a bool. | `value false` |
| bool_cover | No arm for `false`. | rejected coverage at `match` |
| bool_foreign | `none` in a match on a bool. | rejected type at `none` |
| bool_pattern | `true` in a match on a word. | rejected type at `true` |
| bool_left | `3 && true`. | rejected type at `3` |
| bool_right | `true \|\| 3`: the skipped operand is still checked. | rejected type at `3` |
| bool_not | `!3`. | rejected type at `3` |
| bool_mixed | `1 < true`. | rejected type at `true` |
| bool_order_bool | `true < false`, an order that no chapter gives. | unsupported expression at `true` |
| bool_equal | `==`, which chapter 10 does not give this dialect. | unsupported expression at `u32` |
| bool_unequal | `!=`, likewise. | unsupported expression at `u32` |
| bool_chain | `1 < 2 < 3`, a chain. | unsupported expression at `u32` |
| bool_option | `some true`. | unsupported instance at `true` |
| bool_field | A constructor's field of type `bool`. | unsupported field at `bool` |
| typed_word | `let b : u32 := a - 1;`, a bool and a discarded value of written types. | `value 28` |
| typed_text | Locals of `str`, `string`, unit and `option u32`. The literal lends its text to the `str`. | `log hi Lyren`, then `value 4` |
| typed_mismatch | `let b : bool := 3;`. | rejected type at `3` |
| typed_string | A string input as a local of type `str`. | rejected type at `t` |
| typed_match | A match of literals as a local of type `str`. | unsupported expression at `match` |
| typed_provider | `let p : provider := arena 3;`. | unsupported expression at `arena` |
| typed_instance | A local of a sum of `bool`. | unsupported instance at `box_of` |
| bit_model | `&`, `\|`, `^`, `~`, a shift each way and a mask of low bits, on 0, 2^31 and 2^32 - 1 and on eleven random pairs. | the lines that Python's integers give |
| bit_dynamic | A count that is no numeral, which needs a check that may fail. | unsupported expression at `n` |
| bit_width | `u32 1 << 32`. | rejected type at `32` |
| bit_truth | `true & false`, which no chapter gives. | unsupported expression at `true` |
| bit_right | `u32 1 & true`. | rejected type at `true` |
| int_wrap | `+`, `-` and `*` at each width, through inputs and results. | eight logs from `log 44` to `log 2147483647`, then `value -128` |
| int_order | Signed and unsigned orders of the same bits, with a numeral on either side. | `value true` |
| int_match | Negative numeral patterns and a final name of an `i8`. | `log 127`, `log 0`, `log -100`, then `value 97` |
| int_numerals | A numeral typed through parentheses, a sequence, a match and a written local. | five logs, then `value 65535` |
| int_tail | 256 tail calls that count a `u8` round to zero. | `value 256` |
| int_wide | `i8 128`. | rejected type at `128` |
| int_negative | `u16 (-1)`. | rejected type at the numeral |
| int_mixed | `i8 1 * u8 2`. | rejected type at `u8` |
| int_word | `u8 (u32 3)`. | rejected type at `u32` |
| int_two | `u8 (1 + 2)`. | unsupported expression at `1` |
| int_guessed | `u8 1 + n` after `let n := 3;`. | unsupported expression at `n` |
| int_arm | The pattern `(-129)` of an `i8`. | rejected type at the pattern |
| int_twice | The patterns `0` and `(-0)`. | unsupported expression at the second |
| int_cover | One arm of an `i8`. | rejected coverage at `3` |
| int_option | `some (u8 3)`. | unsupported instance at `u8` |
| int_hex | `u8 0xff`. | unsupported expression at `0xff` |
| int_field | A constructor's field of type `u8`. | unsupported field at `u8` |
| int_bits | `u8 5 & 1`: bits are read at `u32` alone. | unsupported expression at `u8` |
| int_not | `~(i16 5)`. | unsupported expression at `i16` |
| int_shift | `u8 5 << 1`. | unsupported expression at `u8` |
| int_outside | `n + (-1)` after `let n := 3;`. | unsupported expression at the numeral |
| int_below | The pattern `(-1)` of such an `n`. | unsupported expression at the pattern |
| int_masked | `n & u8 1` of such an `n`. | unsupported expression at `u8` |
| int_count | `n << 40` of such an `n`. | unsupported expression at `40` |
| int_width | `u24 3`. | unsupported name at `u24` |
| int_parameter | An input of a sum at `u24`, whose field wraps to 0. | unsupported instance at `held` |
| int_piped | Numerals as the inputs of pipelines, typed by the last input of the stage. | one log, then `value -1500` |
| equal_words | `decide_bool` of words and of bools, true and false, with a wrapped sum, a call and a comparison as operands. | `value true` |
| equal_guards | Guards on a `u32` match: an equality, a guarded numeral before the same unguarded one, and a call. Then arms of `u8` under guards. | `value 1345` |
| equal_options | A guard on the payload of `some`, and guards on a bool. | `value 1432` |
| equal_loop | 100,000 tail calls out of a match with a guard. | `value 100000` |
| equal_mixed | `true = u32 1`. | rejected type at `u32` |
| equal_number | A word as a guard. | rejected type at `n` |
| equal_cover | A guarded name alone covers nothing. | rejected coverage at `n` |
| equal_cover_bool | So does a guarded `false`. | rejected coverage at `match` |
| equal_plain | `u32 1 = 1` as a value: a proposition, which no conversion makes a bool. | unsupported expression at `u32` |
| equal_joined | `&&`, `\|\|` and `!` of equalities, in guards and in `decide_bool`. | `value 1231` |
| equal_ready | `&&` of an equality and a bool in a guard. | rejected type at `ready` |
| equal_truth | `decide_bool` of a bool. | unsupported expression at `true` |
| equal_effect | A guard that logs through a call, which the checker rejects for effect. | unsupported expression at `noisy` |
| equal_repeats | An operand calls a function that calls itself, whose termination the generator does not check. | unsupported expression at `spin` |
| equal_moves | An operand that moves an owned local. | unsupported expression at `empty` |
| equal_sum | A guarded arm of a sum. | unsupported expression at `leaf` |
| divide_model | `div`, `mod`, `quot` and `rem` by five numerals, on 0, 1, 2^31, 2^32 - 1 and four random words. | the lines that Python's integers give |
| divide_dynamic | The four by an input, on 0, 1, 2, 7, 2^31 and 2^32 - 1 and on six random pairs. | the lines that Python's integers give |
| divide_failure | `div x y` by an input that is 0, while a box is held. | `heap+7 heap-7`, heap 1, fail zero_divisor |
| divide_zero | `rem (u32 7) (u32 0)`. | rejected type at `u32` |
| divide_value | `div` alone, which no call completes. | unsupported name at `div` |
| divide_truth | `div (u32 7) true`. | rejected type at `true` |
| wide_wrap | `+`, `-` and `*` of a `u64` and an `i64` with a carry, a borrow, every part of a product and a wrap. | seven logs, then `value 9223372036854775807` |
| wide_order | Orders that either half decides, signed and unsigned. | `value true` |
| wide_match | Patterns that share one half, and a final name. | four logs, then `value 8589934599` |
| wide_flow | Both halves through inputs, a tail call, locals, a match, a dropped slot and a handled failure. | the events, `value 8589934594` |
| wide_guards | Guards on a `u64` match, and equalities of `i64`. | `value 1324` |
| wide_over | `i64 9223372036854775808`. | rejected type at the numeral |
| wide_under | `i64 (-9223372036854775809)`. | rejected type at the numeral |
| wide_negative | `u64 (-1)`. | rejected type at the numeral |
| wide_joined | `i64 1 + u64 2`. | rejected type at `u64` |
| wide_twice | The pattern `4294967299` twice. | unsupported expression at the second |
| wide_option | `some (u64 3)`. | unsupported instance at `u64` |
| wide_box | `box (i64 3)`. | unsupported expression at `box` |
| wide_more | `u128 3`. | unsupported name at `u128` |
| wide_field | A constructor's field of type `u64`. | unsupported field at `u64` |
| wide_bits | `u64 5 & 1`. | unsupported expression at `u64` |
| wide_word | `u64 1 + n` after `let n := 4294967296;`. | unsupported expression at the numeral |
| wide_payload | The payload `4294967296` of a field `u32`. | rejected type at the numeral |
| wide_inputs | A `u64` as the fourteenth input after 13 words. | `value 4294967296` |
| wide_beyond | A `u64` as the fifteenth. | unsupported input at `x` |
| wide_piped | An `i64` as the input of each stage of a pipeline. | `value -18000000000` |
| pattern_numeral | `leaf 0`, `leaf r` and `empty` in order. | `heap+0 heap-0 heap+3 heap-3`, then `value 935` |
| pattern_last | `cons (x, nil)` before `cons (_, rest)`, in a function that calls itself. | three requests, one drop, then `value 7` |
| pattern_fall | Arms that fail deep in their patterns fall to later ones, which take or drop each field once. | `heap-2 heap-5 heap-3` for the first subject, `heap-6 heap-N heap-3 heap-2` for the second, then `value 622` |
| pattern_failure | A request fails after an arm took one field apart. | `r!9 heap-2 heap-1`, then `fail oom` |
| pattern_option | `some 3`, `some n` and `none`. | `value 2081` |
| pattern_whole | A final name takes the whole sum. | `heap+4 heap-4`, then `value 4` |
| pattern_hidden | An input named `nil` hides the constructor, so `nil` is a binder. | `value 1` |
| pattern_order | `cons (_, nil)` before `cons (3, _)`, and `cons _` for both fields. | `value 32` |
| cycle_deep | `even 100001`, whose every call is a tail call of the other function. | `value false` |
| cycle_lists | `odd` and `even` take a list apart in turn. | `value true` |
| cycle_inputs | Three members with two inputs, one, and a unit beside two. | `value 22` |
| cycle_joined | Two cycles through one function form one group of three, beside a group of two. | `value 53` |
| cycle_main | `main` is a member of a group. | `value 4` |
| cycle_failure | The third request fails two calls deep. | `r+2 r+8 r!0 r-8 r-2`, then `fail oom` |
| cycle_region | A result that may lie in a closed provider only through a function still being typed. | rejected region at `a` |
| cycle_unstated | A function without a written result type is called back. | unsupported recursion at `a` |
| cycle_five | Five functions in a ring, one typed within another. | limit 10 at `e` |
| cycle_forward | A member whose whole body is a call, in a ring that 100,000 rounds run. | `value 5` |
| cycle_wide | An `i64` and nested patterns in two functions that take a list apart in turn. | the events, a log of three numbers, then `value 9223372021854775803` |
| cycle_piped | 100,000 calls round a ring as the last stages of pipelines. | `value 249999999999999` |
| pattern_cover | `cons (x, nil)` and `nil` leave longer lists over. | rejected coverage at `match` |
| pattern_foreign | `nil` where a word is. | rejected type at `nil` |
| pattern_wide | A numeral that no `u32` holds. | rejected type at the numeral |
| pattern_spare | An arm that an earlier one covers. | unsupported expression at `cons` |
| pattern_binders | `cons (x, x)`. | unsupported expression at the second `x` |
| pattern_payload | `cons` without a payload inside a payload. | unsupported expression at `cons` |
| pattern_grouped | `(2)`, `(n)` and `both (_)`: parentheses change nothing. | `heap+1 heap-1`, then `value 47` |
| pattern_named | A function named `none` hides no constructor in a pattern. | `value 4` |
| pattern_missed | So `none` alone leaves `some 4` over. | rejected coverage at `match` |
| pattern_below | `some (-1)`. | rejected type at the numeral |
| pattern_deep | Seven list cells with their numerals in one pattern. | 13 requests, as many drops, then `value 10` |
| pattern_deeper | An eighth cell. | limit 7 at `match` |
| pattern_steps | Eight arms that each test other places of a tree of three levels. | limit 4 at an arm |
| cell_region | A write through a loan of region `r`, as EFF.STATE.001. | `value 7` |
| cell_second | Two loans, as EFF.STATE.003. | `value 9` |
| cell_arm | A match arm lends a cell that it made. | `value 6` |
| cell_give | A cell moves through two functions, and `main` writes it. | `value 6` |
| cell_contents | Cells of strings and bools. | `log done`, then `value 1` |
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
| cell_entry | A cell as the value of `main`. | unsupported entry at `main` |
| sum_model | `checked.add`, `overflowing.add` and `saturating.add` on eight pairs of edge words and eight random ones, of which half overflow. | the lines that Python's integers give |
| sum_order | Both operands of `checked.add` log once, the left one first. | `log left`, `log right`, then `value none` |
| sum_partial | `checked.add (u32 1)`, a call with one operand. | unsupported input at `checked.add` |
| sum_right | `checked.add (u32 1) true`. | rejected type at `true` |
| sum_hidden | `checked.add` where a parameter is named `checked`. | unsupported expression at `checked.add` |
| difference_model | The same three forms of `sub`, on eight pairs of edge words and eight random ones. | the lines that Python's integers give |
| difference_left | `checked.sub true (u32 1)`. | rejected type at `true` |
| product_model | The same three forms of `mul`, with zero on either side and 65536 squared among the edge words. | the lines that Python's integers give |
| library_bits | Every function of [env.std.num.bits](../../../lyren/std/next/num/bits.lyr) on eight edge words and two random ones. | the lines that Python's integers give |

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
text_count and text_bytes, whose runs log every text, so limit 12 is the
generator's own. It rejects text_mixed for type at the generator's
offset: without a written result the first arm's string fixes the
match's type. text_applied and text_hole_str are unsupported there too,
at the same offsets. It accepts typed_word, typed_text, typed_match and
typed_provider, and the runs of the first two give the same values and
log, and it rejects typed_mismatch and typed_string at the generator's
offsets. It accepts the first four int programs, int_option, int_hex and
int_field, whose runs give the same values and logs, does not read the
recursion of int_tail, and rejects
int_wide, int_negative, int_mixed, int_word and int_arm at the
generator's offsets, or at the parenthesis before one, and int_cover at
its `match`. int_two and int_twice are unsupported there too, and so are
int_guessed, int_outside, int_below, int_masked and int_count, already at
their `let`. It accepts int_bits, int_not, int_shift, int_width and
int_parameter, whose runs give 1, -6, 10, 3 and `true`.
It accepts wide_wrap, wide_order and
wide_match, whose runs give the same values, and wide_option, wide_box,
wide_more, wide_field, wide_bits, wide_inputs and wide_beyond, does not read
the recursion of wide_flow, rejects wide_over, wide_under, wide_negative,
wide_joined and wide_payload as the generator does and leaves wide_twice and
wide_word unsupported. The `.out` files of the
wide programs hold numbers worked out with integers of any size.
text_built matches its numerals, which the checker
does not read yet. It accepts signed_texts and signed_word, whose runs
give the same values, and signed_effects and signed_diverge, whose runs
give `value 3`, and rejects signed_input and signed_result for type at
the signature, where the generator leaves the first unsupported and
rejects the second at its body. It rejects bool_cover, bool_foreign and
bool_pattern at the same offsets, and accepts bool_option, whose run gives
`value some true`. It does not read comparisons, `&&`, `||`, `!` and
constructors yet, so the `.out` files of the other bool programs come from
the rules, worked out by hand.
The checker accepts equal_words, equal_guards, equal_options and
equal_joined, whose runs give the same values, and equal_sum. It rejects
equal_mixed, equal_number, equal_ready and equal_cover_bool at the same
offsets, equal_cover for coverage at its `match`, equal_effect for effect
at `noisy` and equal_truth for type at `true`. equal_plain and equal_moves
are unsupported at the same offsets there.

It accepts cycle_lists and cycle_wide, whose runs give the same values. The other cycle
programs recurse on words, which nothing certifies, so without a signature
that writes `/ diverge`, which the generator does not read, the checker
leaves them unsupported, and their values come from the rules, worked out by
hand. With one it accepts cycle_main and cycle_five, whose runs give 4 and 5.

It accepts pattern_numeral, pattern_last, pattern_fall, pattern_option,
pattern_whole, pattern_hidden, pattern_order, pattern_grouped and pattern_named,
whose runs give the same values, and
pattern_failure, whose arena the evaluator does not read. The events come
from the rules, worked out by hand. It rejects pattern_cover,
pattern_foreign, pattern_wide, pattern_missed and pattern_below at the same
offsets, and leaves pattern_binders, pattern_payload and the recursion of
pattern_deep unsupported. It accepts pattern_deeper and pattern_steps, whose
runs give 0 and 9999, since the limits are the generator's own. It accepts pattern_spare,
although it leaves an arm on a sum that earlier arms cover unsupported
elsewhere: it misses some, here one whose numeral an earlier binder
covers. The run gives `value 1`.

The checker accepts cell_region, cell_second, cell_give and cell_contents,
whose runs give the same values and log, and cell_result, cell_nested and
cell_entry. It rejects cell_type and cell_word at the generator's offsets
and cell_loan and cell_moved for ownership at the `c` that moves, where
the generator names the lent one. It does not read `with (alloc r)` around
these trees, so the events of cell_owned, cell_temporary and cell_failure
follow from the evaluator's rule that a write drops the old contents in
the running call, worked out by hand.

## Controls

Each of these changes made the replay fail when it was tried.

- Request `V` prints no value: value program add_call prints `heap 0`
  and `success` alone, shorter than its `.out` file.
- A unit argument passes a word as other arguments do: unit_input calls
  `lr_five m 0`, which takes no parameter, and C0 refuses the program.
- `none` takes the tag 1 of a failed group: option_empty's `main` gives
  `none` and the program prints `fail oom`.
- The runtime counts only status 0 as a success: option_wrap's `some 3`
  prints `fail oom` before its value.
- A literal lends no text to a str input: text_value is rejected for
  type at `"Lyren"`.
- The runtime holds 63 texts: text_table logs 63 of them and stops with
  `fault: text table full`.

- A local's written type goes unchecked: typed_mismatch prints
  `value 4`.
- A sum's argument goes unread: typed_instance prints `value 3`.
- A signed result is cut like an unsigned one: int_wrap logs 200 for -56.
- Signed numbers compare as they are: int_order prints `value false`.
- Two integer types that differ are always rejected: int_guessed is
  rejected for type.
- A numeral that a word does not hold is always rejected: int_outside and
  int_below are rejected for type.
- A sum's argument of another width counts as a word: int_parameter prints
  `value false`.
- `wide_sum` drops its carry: wide_wrap logs `0` first.
- The high halves of an `i64` compare as they are: wide_order prints
  `value false`.
- `wide_same` compares the low halves alone: wide_match logs `10 20 10`.
- `wide_keep` keeps no high half: wide_flow logs `5` first.
- A numeral that nothing types is rejected where a `u32` does not hold it:
  wide_word is rejected for type.
- A result of a box is taken for a box, as before: attempt_box drops its
  status and stops with `fault: drop of a slot that is not live`.
- A provider without capacity still grants: row first prints a grant.
- `alloc.in` does not restore the previous provider: row nested
  requests leaf 2 from s.
- A scope does not restore the previous provider: row handlers/nested
  prints `s+1 s+2 s+N`.
- `alloc a` copies the provider's number into a variable that reaches
  no provider: row handlers/escape_handler yields a program instead of
  its verdict.
- Every recovered tree is rejected for syntax: case binding_body prints
  `rejected syntax` instead of `unsupported tree`.
- A match arm keeps the enclosing floor of the unwind stack: case
  arm_held prints `s-7` from the failed arm, and then the runtime stops
  it with `fault: drop of a slot that is not live` when the match drops
  `x` again.
- A match on a sum moves its subject instead of reading it: case
  match_leaf prints `r+5 s+5`, and the runtime stops it with `fault: a
  live slot has no owner`.
- A dropped node drops its fields left to right: case subtree prints
  `r-1` before `r-2`.
- `attempt` keeps the enclosing floor of the unwind stack: its failure
  arm restores the heap too, and row restore prints `heap+7`.
- A discarded result is dropped after a failure instead of a success:
  the runtime stops row restore with `fault: drop of a slot that is not
  live`.
- A call keeps its owned arguments on the caller's unwind stack until
  after the failure arm: the caller drops `leaf 42` after `store` already
  did, and the runtime stops case callee_failure with the same fault.
- An installed provider is not counted: row no_heap is rejected for
  effect.
- The scope of a local provider never rejects an escape: row escape
  yields a program instead of its verdict, and running that program
  prints `a+1 r+2 r+N`, then the runtime stops it with `fault: a closed
  provider still holds a live slot`.
- A failed `box.init` value does not return its reservation: case
  init_failure prints `r+N r!1`, then the runtime stops it with `fault: a
  reserved slot was never filled`.
- A function that calls itself is typed in one pass: case
  recursion_regions yields a program instead of its verdict, and running
  that program prints `a+0`, then the runtime stops it with `fault: a
  closed provider still holds a live slot`.
- Typing a callee in the middle of its caller does not restore the
  function being lowered: case recursion_nested is listed as
  `unsupported recursion at build`.
- Every call and match binds its status and checks it, as before tail
  calls: case tail_deep traps in B0's 255 native frames, and its program
  exits with status 1 before it prints anything.
- Every word operation is emitted as `+`: case sub_wraps prints `r+1`.
- An arm drops its guard: C0 refuses the programs of equal_guards and
  equal_options, whose arms repeat or follow a name.
- A guard may have an effect: equal_effect logs `a` and gives 1, and
  equal_repeats yields a program instead of its verdict.
- A match never drops a sum that no local holds: case match_value prints
  `heap+9`, then the runtime stops it with `fault: a live slot has no
  owner`.
- A closed provider keeps its number: case arena_loop prints thirteen
  steps, down to `a+4 a-4`, then the runtime stops it with `fault: too
  many providers`.
- An arm never drops what it still holds: case match_tree prints
  `heap+1`, then the runtime stops it with `fault: a live slot has no
  owner`.
- An arm that took the fields never frees the node: case mirror prints
  its eight events, then the runtime stops it with the same fault.
- The right operand of `&&` keeps the enclosing floor of the unwind stack:
  case logical_failure drops `x` inside the operand and again after it,
  and the runtime stops it with `fault: drop of a slot that is not live`.
- A decision looks for a constructor's arm from the first arm that names it,
  past an earlier `_`: value program pattern_order prints `value 33`.
- An arm that takes no field of a value never holds the value: value
  program pattern_last frees nothing, and the runtime stops it with
  `fault: a live slot has no owner`.
- The places of a decision do not count as open groups: value program
  pattern_deeper gives a program, and with a ninth cell C0 cannot read it.
- The walks of a decision count no steps: the generator stops at value
  program pattern_steps with status 1 and no verdict.
- A declaration of any kind hides a constructor of its name in a pattern:
  value program pattern_missed says unsupported expression at `none`.
- Functions that call each other stay separate S0 functions: value program
  cycle_deep traps in B0's 255 native frames before it prints anything.
- The unit is typed once although a function called another one still
  being typed: value program cycle_region runs, and the runtime stops it
  with `fault: a closed provider still holds a live slot`. Case
  mutual_no_heap yields a program too.
- A call passes no zeros for the inputs that its callee lacks: C0 refuses
  value program cycle_inputs.
- A function's body that is a call checks the callee's status: value program
  cycle_forward traps in the native frames.
- `<=` and `>=` are not negated: value program bool_order prints
  `value false`.
- `&&` is decided by true and `||`'s word stays: value program bool_demand
  logs `a`, `b`, `c` and never `d`.

- A write keeps the old contents of a cell alive: value program cell_owned
  prints no `r-1` before `log set` and stops with `fault: a live slot has no
  owner`.
- A dropped cell keeps its record: cell_reuse stops with `fault: cell space
  full`.
- A caller forgets the cells that it made for a call: cell_temporary stops
  with `fault: a live slot has no owner`.
- A write takes any contents: cell_region_escape prints `r+1 a+2 r-1`, then
  the runtime stops it with `fault: a closed provider still holds a live
  slot`.

## Run on Apple silicon

Build `bind` and `link` as in [native_darwin.md](../../../lyren/build/native_darwin.md)
and a native C0 from the seed. In a private copy of
[bootstrap.lyr](../native/bootstrap.lyr), replace `compile` with C0, the
lowerer and `/usr/bin/ld`. Keep the 8,424 bytes that the Linux `build`
allocates to inspect each executable, since the suite shares one B0
arena of 1 MiB: before each row ran in a child, 87 rows exhausted it on
Linux, silently, while a Darwin `compile` without them still passed.
Then bind the suite like the runner does.

```text
cat lyren/compiler/backends/native/{process,host_process}.lyr \
  lyren/build/native/host.lyr tests/compiler/core.lyr \
  tests/compiler/native/{run,elf}.lyr bootstrap_darwin.lyr \
  tests/compiler/placement/{programs,replay}.lyr > suite.lyr
bind < suite.lyr > suite.link
link < suite.link > suite.o
ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o suite suite.o
./suite LOWER0 "$PWD/work"
```

The replay builds the parse filter, the collect filter and the
generator, then 108 programs for 163 rows and 57 for the value
programs. On darwin-01 runs took 1 min 22 s to 3 min 34 s, 21 to 25 s of
it user time. The rest, system time in the system linker, the first run
of each new executable and the processes that each row starts, varies
from run to run.
