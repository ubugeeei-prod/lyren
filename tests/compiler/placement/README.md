# Placement replay

Suite 41 replays the [placement scenarios](../../../lyren/.x/tests/placement.jsonl),
the adjacent [cases.jsonl](cases.jsonl), the
[handler cases](../../../lyren/.x/tests/placement/handlers.jsonl) and
the [value programs](#value-programs)
through the [next-dialect code generator](../../../lyren/generate/).
[replay.lyr](replay.lyr) joins the parse filter from the parser
sources, `lyren/syntax/integers.lyr` and `modules.lyr`, `link.lyr`,
`columns.lyr`, `arms.lyr` and `parse.lyr` of `lyren/elaborate`, and the
generator's collect filter and generator from the parser's arena,
`lyren/elaborate/tree.lyr` and `lyren/generate`, as its README orders
them, drops comments and needless blanks from all three with
`bind_input.lyr` and compiles them.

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
| instance | direct | A tree in a field of the parameter is a tree of trees, whose outer leaf owns the inner one: `r+1 r+N`. |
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
| partial | strict | A missing argument is a partial application, which would hold a provider, unsupported. |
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
| arena_argument | local_use | An arena without a name ends with the scope of its handler, and the leaf would outlive it, so it is rejected for region. |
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
| thirteen_scopes | handlers/nested | Thirteen nested scopes around a leaf fit one generated function: `r+1`. |
| fourteen_scopes | handlers/nested | A fourteenth reaches limit 7, the levels of a function, and no program is printed. |
| match_arm | reserve | `box.init` of a match reserves the box, then only the selected arm builds: `r+N r+1`. |
| match_first | direct | A numeral arm selects its value: `r+7`. |
| match_name | direct | A final name binds the subject's value for its arm: `r+5`. |
| arm_failure | parent | A failure inside an arm cleans up as outside one: `r+1 r+2 r!N r-2 r-1`. |
| arm_held | held | A failed arm undoes only its own acquisitions, and the match then drops the held `s-7` once. |
| arm_types | payload | Every arm gives the first arm's type: rejected type at the second. |
| arm_coverage | payload | A match without a final `_` or name misses values: rejected coverage. |
| arm_twice | payload | A repeated numeral arm, which C0 refuses, is unsupported. |
| match_tree | instance | Naming a handle field makes the match consume its subject, so the leaf arm holds the whole leaf and drops it at its end: `heap+1 heap-1`. |
| arm_moves | existing | One arm moves a value, which the match gives on: `s+1`. The other would leave it to its scope, see [arms.md](arms.md). |
| match_leaf | existing | A match on a local tree: its word field builds a leaf in `s`, and the match drops the tree after the arm, `r+5 s+5 r-5`. |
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
| divide | add_tree | `6 / 3`: chapter 16 keeps `/` from integers, which divide by `div` and `quot`. |
| count_down | recursion | A function that calls itself with `n - 1` builds each leaf before its parent: `r+2 r+1 r+0 r+N r+N`. |
| match_value | match_leaf | A match owns a call's result and drops it after the arm built its value: `heap+9`, then `heap-N heap-2 heap-1`. |
| match_option | match_value | A function returns `some 6`, whose word the arm reads. A sum that copies takes no slot: `r+7`. |
| match_none | match_option | `none` takes no slot either: `r+0`. |
| match_value_failure | arm_failure | A failed arm leaves the match to drop the held value with the rest: `r!9 r-N r-2 r-1`. |
| arena_loop | local_use | A tail-recursive loop opens and closes one local arena per step, sixteen in all, and each reuses the closed one's number: `a+16 a-16` down to `a+1 a-1`. |
| providers_fifteen | provider | Fifteen providers that main names, r and s among them, fit: `p13+1`. |
| providers_sixteen | providers_fifteen | A sixteenth reaches limit 9 at its capacity, and no program is printed. |
| nesting_four | call | Four functions typed within one another fit: `heap+1`. |
| nesting_five | nesting_four | A chain of five is typed from its last function up: `heap+1`. |
| locals_sixteen | local_use | Sixteen local providers fit one function, two frame words each. |
| locals_seventeen | locals_sixteen | A seventeenth reaches limit 11 at its name. |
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
| logical_wide | fourteen_scopes | Twenty operands joined by `∧` fit one generated function beside a match and two leaves. |
| logical_wider | logical_wide | One more reaches limit 7, the levels of a function. |
| typed_local | scope_end | A local of a written type drops at its scope's end as any other: `s+7 r+1 s-7`. |
| typed_moved | twice | It moves as any other too: rejected ownership at its second use. |
| given_early | arm_moves | An arm owns `b` from its start, so a request that fails before the move drops it: `r!9 heap-2 heap-1`. |
| given_late | given_early | The failure comes after the move, and `b` still goes once. |
| given_none | given_late | The arm moves nothing, and the order is the same. |

## Value programs

Each line of a file in [lists](lists/) starts with the name of a whole unit in
[values](values/), whose `main` takes unit as the checker's and the reference
evaluator's programs do. The rest of the line is the outcome, which the replay has to
observe again. The replay generates it for request `V`, so its program prints main's
value after the outcome, and the program's output must be its `.out` file exactly. A
line `2048 * heap-N` there stands for 2,048 lines `heap-N`. A program that the
generator refuses is listed with its verdict, as a case is. [values.md](values.md)
lists what each program shows, and what the checker and the reference evaluator say
of the same unit. A `library_` program imports a module of
[lyren/std/next](../../../lyren/std/next/README.md), whose file
[programs.lyr](programs.lyr) joins before it. The list of a program is that of the
first word of its name, and the names in a list rise. [lists.lyr](lists.lyr) checks
this, finds each program that no list names and says how many ran.

To add a program, write `values/NAME.lyr` and, unless it is refused, `values/NAME.out`.
Put its line into `lists/WORD.txt`, where WORD is the name up to the first underscore, at
its place in the order of the names. A new word gets a new file, which the replay finds.

## Depth of a drop

A type that names itself allows a value as deep as the slots reach. The value
programs drop_list, drop_chain and drop_tree build a deep value and drop it,
and their `.out` files give every slot in order. A node goes before its fields
and its last field before its first. So drop_tree ends its 128 nodes from the
outside in, then its leaves from the inside out.

This is where each stage ends for a value that functions build as in these
programs. Cells are those of a list and nodes those of a tree with a leaf on
the other side. The final check belongs to the rows with an expression, since
`main` of a value program gives no list.

| Stage | Deepest value | One level more |
| --- | --- | --- |
| Checker | No bound, since a type holds no depth. It accepts 4,097 cells. | |
| Reference evaluator | 63 cells or nodes, as suite 47's [sum_deepest](../execution/cases/sum_deepest.lyr) | `limit 7` |
| Drop and final check in the program of a test | 4,096 cells or 2,047 nodes, all slots | `fail oom` |

A value written out in one expression ends sooner, and at a limit: the
generator at 11 nodes with `limit 7`, the parser at 14 cells or nodes with L4.

`slot_drop` and `claim`, the final check, in
[runtime_events.lyr](../../../lyren/generate/runtime_events.lyr) walk a value
in a loop, since only a limited number of
[calls can nest](../../../lyren/.x/spec/s0/nested-calls.md). A slot
whose other field waits goes into a list of its own, linked by the last word of
each slot, which nothing else uses. The
[program of a user](../../../lyren/generate/program.md) puts a dropped slot on a
list, and the request that takes it from there drops what it owned.
[deep](../program/deep.lyr) drops 196,608 cells that way.

A walk that calls itself for one of the two fields runs up to 8% fewer B0
instructions, but ends after 803 cells on that side.

## Controls

Each of these changes made the replay fail when it was tried.

- Request `V` prints no value: value program add_call prints `heap 0`
  and `success` alone, shorter than its `.out` file.
- A name or `_` that takes every value selects an arm by the subject's own
  head although another arm follows: bool_spare prints `log 2 5 4` and
  `value 10`, the values of the arms that nothing reaches.
- A unit argument passes a word as other arguments do: unit_input calls
  `lr_five m 0`, which takes no parameter, and C0 refuses the program.
- `none` takes the tag 1 of a failed group: option_empty's `main` gives
  `none` and the program prints `fail oom`.
- The runtime counts only status 0 as a success: option_wrap's `some 3`
  prints `fail oom` before its value.
- A literal lends no text to a str input: text_value is rejected for
  type at `"Lyren"`.
- The runtime holds 255 texts: text_table logs nothing and stops with
  `fault: text table full`.
- A local's written type goes unchecked: typed_mismatch prints
  `value 4`.
- A sum has one instance, whatever its arguments: applied_either, held and three are
  rejected for type, and applied_lists is unsupported `instance`.
- A parameter of a sum that nothing tells is a `u32` without a note of it:
  applied_guessed is rejected for type, where the evaluator runs it.
- A row keeps the type that a sum had before it was found to lie in line:
  applied_mark is rejected for type.
- A signed result is cut like an unsigned one: int_wrap logs 200 for -56.
- Signed numbers compare as they are: int_order prints `value false`.
- Two integer types that differ are always rejected: int_guessed is
  rejected for type.
- A numeral that a word does not hold is always rejected: int_outside and
  int_below are rejected for type.
- `wide_sum` drops its carry: wide_wrap logs `0` first.
- The high halves of an `i64` compare as they are: wide_order prints
  `value false`.
- `wide_same` compares the low halves alone: wide_match logs `10 20 10`.
- `keep` keeps nothing: wide_flow logs `5` first.
- `word_sum` forgets the carry of its second addition: the first line of
  quad_unsigned starts with 0 and quad_flow logs another number first.
- The rows of a signed product stop at the words of its operands: the edges of
  quad_signed give `none` where the product is the least number.
- `n <= 4` bounds an index as `n < 4` does, or a signed local needs no lower
  side: array_guard_wide and array_signed stop with `fault: index past the end
  of an array`.
- A range of a slice counts from the start of the array: slice_ranges prints
  `value (20, 20, 30, 20, 60)`.
- The start of a slice counts words and not elements: slice_kinds prints
  `value ((2, 4294967298), ` first.
- An index leaves the array that no local holds: array_order stops with `fault: a
  live array has no owner`.
- A failure arm skips the drop of an array: array_held stops with the same
  fault.
- A dropped block joins no list: array_turns stops with `fault: array space
  full`.
- A match on a result looks for what `err` carries and finds no payload:
  result_order prints `value (1, 2, 3, 40)`.
- A result of two words is the status and the value of the attempt, as one of a
  `never` is: result_levels prints `value (ok 12, err "", err "")`.
- The first of two failures names the type of both: result_mixed runs.
- An attempt keeps the variables of its body: result_parts reaches limit 6.
- `f32_key` or `f64_key` leaves negative numbers as they are: float_order logs
  ` yynn` for -1 and -2, or for minus infinity and the least number.
- `jammed` gives its word as it is: float_arithmetic logs ` yyynyy` first.
- `f64_multiplied` forgets the lowest word: the last line of float_arithmetic
  starts with `n`.
- `f64_digits` adds both words of the last remainder instead of looking at each:
  the last line of float_quotient is ` ynyyyy`, because they add up to 2^32.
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
  calls: case tail_deep traps when the frames are full, and its program
  exits with status 1 before it prints anything.
- Every word operation is emitted as `+`: case sub_wraps prints `r+1`.
- No guard ever holds: equal_guards gives 5355 and equal_options 3434.
- The guard of an arm is taken for its body when the arms' numerals get their
  type: equal_typed is unsupported at `4294967296`.
- A guard may have an effect: equal_effect logs `a` and gives 1.
- An operand of a condition takes no level of depth: the generator ends
  equal_deep with exit status 1 and no verdict.
- A guard counts only the entries that its own scope holds: equal_held gives
  3, and equal_arm stops with `fault: a live slot has no owner`.
- A match never drops a sum that no local holds: case match_value prints
  `heap+9`, then the runtime stops it with `fault: a live slot has no
  owner`.
- A closed provider keeps its number: case arena_loop prints thirteen
  steps, down to `a+4 a-4`, then the runtime stops it with `fault: provider
  table full`.
- An arm never drops what it still holds: case match_tree prints
  `heap+1`, then the runtime stops it with `fault: a live slot has no
  owner`.
- An arm that took the fields never frees the node: case mirror prints
  its eight events, then the runtime stops it with the same fault.
- The right operand of `∧` keeps the enclosing floor of the unwind stack:
  case logical_failure drops `x` inside the operand and again after it,
  and the runtime stops it with `fault: drop of a slot that is not live`.
- A decision looks for a constructor's arm from the first arm that names it,
  past an earlier `_`: value program pattern_order prints `value 33`.
- An arm that takes no field of a value never holds the value: value
  program pattern_last frees nothing, and the runtime stops it with
  `fault: a live slot has no owner`.
- The places of a decision do not count as levels: value program pattern_deeper
  gives a program, and with one more successor C0 cannot read it.
- The walks of a decision count no steps: the generator stops at value
  program pattern_steps with status 1 and no verdict.
- A declaration of any kind hides a constructor of its name in a pattern:
  value program pattern_missed says unsupported expression at `none`.
- Functions that call each other stay separate S0 functions: value program
  cycle_deep traps when the frames are full, before it prints anything.
- The unit is typed once although a function called another one still
  being typed: value program cycle_region runs, and the runtime stops it
  with `fault: a closed provider still holds a live slot`. Case
  mutual_no_heap yields a program too.
- A call passes no zeros for the inputs that its callee lacks: C0 refuses
  value program cycle_inputs.
- A function's body that is a call checks the callee's status: value program
  cycle_forward traps when the frames are full.
- A drop goes on with a first field by a call: value program drop_chain traps
  after 803 of its 2,048 drops and prints no outcome. With a call for the last
  field, drop_list does.
- A drop takes the first field before the last: value program drop_tree prints
  `heap-128` after its first `heap-N`.
- `≤` and `≥` are not negated: value program bool_order prints
  `value false`.
- `∧` is decided by true and `∨`'s word stays: value program bool_demand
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
- A call that lent a cell made for it gives its callee's result on as it is:
  C0 refuses the program of cell_tail.
- Only a unit that makes a cell gets the helpers of cells: C0 refuses the
  program of cell_unmade.
- The helpers of cells are written before those that drop a value: C0 refuses the
  program of cell_absent.
- The input of a pipeline is moved where a loan is asked for: cell_piped is
  rejected for ownership at `d`.
- A cell that waits as the input of a pipeline goes as a slot does:
  cell_piped_fails drops `k`'s slot instead of leaf 2 and stops with `fault:
  drop of a slot that is not live`.
- A write lowers its target first in a pipeline too: cell_piped_write logs
  `made` before `given`.
- Every call of a template takes its first instance: generic_same's
  `twice true` calls the text instance, whose match on a text is listed as
  `unsupported expression at match`.
- Any letter stands for a type once the collect filter has compared a
  signature with its clause: generic_foreign passes, although the checker
  reads no such field.
- A function of a cycle reads its inputs in its caller's instance:
  generic_cycle is unsupported `instance` at the `a` of `step`.
- A function that is no template reads its inputs there too: generic_plain is
  unsupported `instance` at the `tree a` of `count`.
- A parameter takes the type `u32` from a numeral without a note of it:
  generic_literal is rejected for type at `n`, where the checker accepts it.
- A numeral at the start of a pipeline takes its type before the arguments
  do: generic_piped is unsupported `instance` at `3 |> pick (u8 1)`.
- The contents of a cell stand for a word, as those of an option do:
  generic_cell is unsupported `instance` at `cell "b"`.
- A loan gives a parameter its type: generic_loan passes, and so do two loans
  from two regions, which the checker rejects.
- A clause's instance keeps no locals: closure_held ends as `rejected scope`.
- A clause also holds the names that its own inputs take, or `_`: closure_apart
  is unsupported `expression`, or `input` at `_`.
- A recursive call reads no function that an earlier pass found: closure_inner
  and closure_swapped print `value 9` and closure_instance `value 34`.
- An instance that nothing calls stays in the program: closure_same is
  unsupported `recursion` at `same`.
- An arrow asks no clause for its result: closure_widths is unsupported
  `expression` at `4294967296`.
- A function meets its arrow once, or keeps nothing that it learned there:
  closure_later is unsupported `instance` or `input` at `apply`.
- A text gives a parameter its type without a note of it: closure_literal is
  rejected for type at `n`.
- A function value of two words leaves a function: C0 refuses closure_wide.
- A function's name keeps no module: C0 refuses closure_module, which has two
  `lr_square`.
- Only a body that is itself a call or a match gives its value on as it is:
  tail_steps traps when the frames are full and tail_typed is unsupported
  `expression` at its last `other`.
- A match that a binding names leaves its function's result to the matches in
  its arms: tail_typed is rejected for type at `log size`.

## Run on Apple silicon

Build `bind` and `link` as in [native_darwin.md](../../../lyren/build/native_darwin.md)
and a native C0 from the seed. In a private copy of
[run.lyr](../native/run.lyr), replace `compile` with C0, the
lowerer and `/usr/bin/ld`. Keep the bytes that the Linux `build`
allocates to inspect each executable, since the suite shares one B0
arena of 1 MiB: before each row ran in a child, 87 rows exhausted it on
Linux, silently, while a Darwin `compile` without them still passed.
Then bind the suite like the runner does.

```text
bash .x/join.sh tests/compiler/native/{elf,units}.lyr run_darwin.lyr \
  tests/compiler/placement/{programs,replay}.lyr > suite.lyr
bind < suite.lyr > suite.link
link < suite.link > suite.o
ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o suite suite.o
./suite LOWER0 "$PWD/work"
```

The replay builds the parse filter, the collect filter and the
generator, then one program for each row and value program that the generator
does not refuse. With 150 of them runs on darwin-01 took 1 min 22 s to
3 min 34 s, 21 to 25 s of it user time. The rest, system time in the system
linker, the first run of each new executable and the processes that each row
starts, varies from run to run.
