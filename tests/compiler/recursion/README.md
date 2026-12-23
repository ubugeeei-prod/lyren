# Recursion scenario replay

Suite 43 checks the [recursion scenarios](../../../lyren/.x/tests/recursion.jsonl)
of [recursive groups and productivity](../../../lyren/.x/spec/08-recursion.md)
as a user would. [replay.lr](replay.lr) builds the parse filter, the
[group filter](../../../lyren/elaborate/recursion.md), the
next-dialect checker's filter, the
[reference evaluator](../../../lyren/interpret/)'s filter and a
comparator made of the parser, the shared row reading of
[rows.lr](../guards/rows.lr) and [check.lr](check.lr). Each unit goes
through `bind_input.lr`, which drops indentation and whole-line comments.

For every [scenario program](../../../lyren/.x/tests/recursion/) and
[adjacent program](cases/), the suite writes its tree image with request
`I` of the parse filter and runs the group filter on it with request
`G`. The groups come first, as the specification orders them: only a
unit whose groups the filter accepts goes on to the checker, with request
`C`, and only a scenario program that the checker accepts runs in the
evaluator, with request `R`. The line keeps every verdict and the run:

```text
recursion_runtime accepted diverge same; accepted entries 0 body - drops - value 7
```

The comparator reads those lines, the scenario rows, the adjacent
[cases.jsonl](cases.jsonl) and the programs, and its output must match
[rows.txt](rows.txt). It never chooses a program or an answer by id: for
each row it reads `expect` and the line of the program whose first line
names that id. A row without a program is listed as pending, and a
program without a row fails the replay.

- The line's last verdict must spell the status. A recovered tree, a
  missing feature and an exhausted limit never pass as a rejection.
- An accepted scenario row must also complete its run.
- An adjacent case may also name the rule of a rejection, the missing
  feature of an unsupported program or the exhausted limit. Adjacent
  cases are only checked.
- A row states its observation in words, which the replay does not
  parse. The listing keeps every verdict without its offset and names
  the source at the offset, as in `rejected positivity at tree`, so
  rows.txt pins which occurrence or call each rejection found.

The checker does not read sums yet, so a program whose groups pass stops
there as unsupported. Rows `recursion_tree`, `recursion_field`,
`recursion_subterm`, `recursion_mutual_down`, `recursion_guard` and
`recursion_mutual_stream` stay pending until it reads them, and the
adjacent cases record where each accepted group stops today. Rows
`recursion_forced`, `recursion_helper` and `recursion_bad_stream` are
rejected by the group filter for `productivity`, which needs no sum in
the checker.

## Adjacent cases

| Case | Next to | Shows |
| --- | --- | --- |
| [codomain](cases/codomain.lr) | negative | The tree may occur in a codomain, `nat -> tree`. |
| [product](cases/product.lr) | tree | A parameterized tree holds `(tree a, tree a)`. |
| [summarized](cases/summarized.lr) | unknown | `list` keeps its parameter positive, so a rose tree may hold `list rose`. |
| [negative_summary](cases/negative_summary.lr) | unknown | `test` takes its parameter in a domain, so `test bad` hides `bad -> bool`. |
| [covariant](cases/covariant.lr) | unknown | `ref tree` is covariant, yet `ref` has no summary. |
| [future_held](cases/future_held.lr) | unknown | The prelude's `future` keeps its parameter positive, like `option`. |
| [mut_opaque](cases/mut_opaque.lr) | unknown | `mut` has no summary either: `mut tree` is rejected. |
| [cell_opaque](cases/cell_opaque.lr) | unknown | Nor has `cell`: `cell tree` is rejected. |
| [labeled_payload](cases/labeled_payload.lr) | tree | `node (left : tree, right : tree)`: labeled parts are checked by their types. |
| [labeled_negative](cases/labeled_negative.lr) | negative | A label hides nothing: `visit : tree -> u32` puts `tree` in a domain. |
| [either_positive](cases/either_positive.lr) | tree | Each side of a binary sum is checked, so `tree \| u32` is positive. |
| [either_negative](cases/either_negative.lr) | negative | `(tree -> u32) \| u32` puts `tree` in a domain on one side. |
| [effect_codomain](cases/effect_codomain.lr) | field | The effects in `u32 -> tree / log` are no type: `tree` is in the codomain. |
| [effect_domain](cases/effect_domain.lr) | negative | `tree -> u32 / log` keeps `tree` in the domain. |
| [opaque_free](cases/opaque_free.lr) | unknown | An opaque `f` is harmless while it holds no tree. |
| [unfolded](cases/unfolded.lr) | alias | A member alias `nat -> tree` unfolds to a positive body. |
| [family_alias](cases/family_alias.lr) | alias | An alias family outside the group keeps its parameter negative. |
| [mutual_positive](cases/mutual_positive.lr) | mutual | `a` contains `b`, and `b` contains `nat -> a`. |
| [delayed_tail](cases/delayed_tail.lr) | guard | A stream with a `lazy` tail is coinductive. |
| [nested](cases/nested.lr) | tree | `tree (tree a)` does not keep the parameter. |
| [alias_chain](cases/alias_chain.lr) | alias | 23 member aliases unfold one inside another. |
| [deep_chain](cases/deep_chain.lr) | alias | A 24th ends with `limit depth` instead of a native trap. |
| [endless_alias](cases/endless_alias.lr) | alias | `wrap := option (wrap \| tree)` unfolds into itself: `rejected type`. |
| [alias_mut](cases/alias_mut.lr) | alias | An alias of the prelude type `mut tree` unfolds, and `mut` has no summary. |
| [value_family](cases/value_family.lr) | tree | A family over a value, `\| (n : nat) -> ( ... )`, is not checked yet: unsupported `type`. |
| [summary_chain](cases/summary_chain.lr) | unknown | 15 types each check the next one's summary within their own. |
| [deep_summaries](cases/deep_summaries.lr) | unknown | A 16th nested summary ends with `limit depth` instead of a native trap. |
| [second_parameter](cases/second_parameter.lr) | unknown | `pair a b` takes `b` in a domain, so `pair u32 tree` offends in the second position. |
| [first_parameter](cases/first_parameter.lr) | unknown | `pair tree u32` puts `tree` in the first position, which `pair` keeps positive. |
| [lazy_summary](cases/lazy_summary.lr) | guard | `wrap tree` with `wrap := \| a -> ( \| w (lazy a) )` delays a tree, which no summary records: unsupported `type`, not a total `depth`. |
| [strict_summary](cases/strict_summary.lr) | subterm | The same `wrap` without `lazy`: `tree` is inductive and `depth` total. |
| [lazy_list](cases/lazy_list.lr) | unknown | A rose over a lazy list holds roses in the delayed tail: unsupported `type`. |
| [record_negative](cases/record_negative.lr) | negative | A record's field `next : node -> u32` puts `node` in a domain. |
| [record_option](cases/record_option.lr) | tree | A field `tail : option cell` is positive; the checker leaves the recursive record unsupported. |
| [record_initializer](cases/record_initializer.lr) | unknown | A field typed by its initializer `(none : option (link -> u32))` is checked too. |
| [record_stated](cases/record_stated.lr) | tree | The type `(none : option link)` states is the field's, and it is positive. |
| [record_lambda](cases/record_lambda.lr) | negative | `next := \| (l : link) -> 0` states no type and has `link` in a domain. |
| [nominal_negative](cases/nominal_negative.lr) | negative | The representation of `new (knot -> u32)` puts `knot` in a domain. |
| [nominal_option](cases/nominal_option.lr) | tree | `new (option chain)` is positive. |
| [record_forest](cases/record_forest.lr) | mutual | A sum and a record that hold each other form one positive group. |
| [record_mutual](cases/record_mutual.lr) | mutual | The same group with a field `tree -> u32` is negative through the record. |
| [descent](cases/descent.lr) | subterm | `length` recurses on the tail its match binds: total. |
| [mutual_descent](cases/mutual_descent.lr) | mutual_down | `even` passes `n`, `odd` its predecessor: every loop shrinks. |
| [level](cases/level.lr) | mutual_down | Both pass `n` on, so the loop through both keeps its size. |
| [rebuilt](cases/rebuilt.lr) | subterm | `length (cons (h, t))` rebuilds a value of the same size. |
| [viewed](cases/viewed.lr) | subterm | The tail that a helper returns has no proved size. |
| [aliased](cases/aliased.lr) | subterm | `let tail := t` keeps the tail's size: total. |
| [whole](cases/whole.lr) | same | A name that binds the whole subject keeps its size. |
| [stream_tail](cases/stream_tail.lr) | subterm | A payload of a coinductive sum is no smaller. |
| [known_caller](cases/known_caller.lr) | escape | Passing `count` to a visible `apply` still lets it escape. |
| [unannotated](cases/unannotated.lr) | runtime | Without a signature nothing asks for a total function. |
| [two_input_diverge](cases/two_input_diverge.lr) | runtime | `u32 -> u32 -> u32 / diverge` admits diverge on the arrow two inputs saturate. |
| [logged_bound](cases/logged_bound.lr) | same | `/ log` without `diverge` still asks for one. |
| [initial](cases/initial.lr) | runtime | A value in a group cannot retain `diverge`. |
| [diverge_first](cases/diverge_first.lr) | same | `g` admits `diverge` and comes first, `f` asks to be total: the loop rejects `f`'s signature. |
| [ring](cases/ring.lr) | runtime | Eight functions passing `n` on retain `diverge`, which the checker accepts. |
| [wide_ring](cases/wide_ring.lr) | runtime | Fourteen end with `limit calls` at the group's root `f0` before native fuel runs out. |
| [value_cycle](cases/value_cycle.lr) | same | `let count : u32 := count`: values alone must terminate too. |
| [value_pair](cases/value_pair.lr) | same | Two values that need each other. |
| [cyclic_stream](cases/cyclic_stream.lr) | guard | A stream value that names itself in its lazy tail is productive. |
| [stream_helper](cases/stream_helper.lr) | guard | So is a stream value that delays a call of a function returning it. |
| [stream_pair](cases/stream_pair.lr) | bad_stream | Two stream values that are each other loop without a constructor. |
| [strict_value](cases/strict_value.lr) | forced | A stream value in a strict field of its own constructor. |
| [fifth_input](cases/fifth_input.lr) | subterm | A descent in the fifth input, which no graph keeps, is unsupported, not rejected. |
| [wide_first](cases/wide_first.lr) | subterm | The same five inputs with the descent in the first are total. |
| [ackermann](cases/ackermann.lr) | mutual_down | `m` shrinks, or `m` stays and `n` shrinks: a lexicographic descent is total. |
| [unordered](cases/unordered.lr) | mutual_down | `ack m (ack p n)` keeps `m` in the outer call and gives it no smaller `n`. |
| [three_streams](cases/three_streams.lr) | mutual_stream | `a` and `b` pass on at once and `c` delays `a`: no unguarded loop. |
| [three_unguarded](cases/three_unguarded.lr) | bad_stream | With `c` calling `a` at once the loop through all three is unguarded. |
| [guarded](cases/guarded.lr) | guard | `cons (1, ones ())` delays the call in its lazy tail: productive. |
| [mutual_guarded](cases/mutual_guarded.lr) | mutual_stream | `first` calls `second` at once, `second` delays `first`: no unguarded loop. |
| [unfolded_stream](cases/unfolded_stream.lr) | guard | The place returned runs through a sequence's end and a second constructor. |
| [strict_field](cases/strict_field.lr) | forced | A strict field of a coinductive constructor delays nothing. |
| [logged_stream](cases/logged_stream.lr) | guard | A result `stream / log` is a stream with its effects aside: productive. |
| [lazy_parameter](cases/lazy_parameter.lr) | helper | A visible helper's `lazy` input is no guard. |
| [shadowed_cons](cases/shadowed_cons.lr) | helper | An input named `cons` is no constructor. |
| [passed_stream](cases/passed_stream.lr) | forced | A constructor passed to a helper is not in the place returned. |
| [descending_skip](cases/descending_skip.lr) | bad_stream | An unguarded loop is rejected even when it shrinks `n`. |
| [diverging_stream](cases/diverging_stream.lr) | bad_stream | The loop of row bad_stream under `/ diverge` retains it. |
| [endless_step](cases/endless_step.lr) | guard | A call of `spin`, which may diverge, is left to the checker's effects. |
| [consumed_tail](cases/consumed_tail.lr) | mutual_stream | `f` forces the tail that `ones` yields, which guarded `ones`' call of `f`. |
| [matched_stream](cases/matched_stream.lr) | mutual_stream | So does `first` with a match on what `second` yields. |
| [consumed_value](cases/consumed_value.lr) | bad_stream | The value `b` forces the tail of the value `a`, which is `b`. |
| [outside_stream](cases/outside_stream.lr) | guard | A stream of another group may be consumed: that group is productive on its own. |
| [indexed_family](cases/indexed_family.lr) | tree | `nil : ilist a zero` and `cons (a, ilist a n) : ilist a (succ n)` refine the index. |
| [grouped_result](cases/grouped_result.lr) | unknown | A result in parentheses, and results that keep `a` leave `list`'s summary positive. |
| [hidden_index](cases/hidden_index.lr) | tree | `leaf : shape (shape u32)` hides `shape` in an index. |
| [foreign_result](cases/foreign_result.lr) | tree | A constructor of `tree` states `nat`: `rejected type`. |
| [member_result](cases/member_result.lr) | mutual | A constructor of `a` states `b`, another member. |
| [flat_result](cases/flat_result.lr) | tree | A sum in no group is held to its own family as well. |
| [shared_constructor](cases/shared_constructor.lr) | tree | Two sums cannot both declare `leaf`: a constructor is a declaration of the unit. |
| [clause_descent](cases/clause_descent.lr) | subterm | The input pattern `(succ n)` decomposes the input: `drain n` is total. |
| [clause_whole](cases/clause_whole.lr) | same | An input pattern `m` binds the whole input, so `drain m` keeps its size. |
| [swapped_descent](cases/swapped_descent.lr) | mutual_down | `f n m` swaps the inputs and shrinks `m`: no call shrinks the input it fills, yet the loop composed with itself does. |
| [swapped_same](cases/swapped_same.lr) | same | `f n m` without a smaller input gives back the same inputs after two calls. |
| [two_level](cases/two_level.lr) | subterm | `skip rest`, where two matches bind `rest` inside the tail: total. |
| [nested_input](cases/nested_input.lr) | subterm | The input pattern `(succ (succ n))` decomposes twice: `f n` is total. |
| [product_subject](cases/product_subject.lr) | mutual_down | `match (m, n) with \| (succ p, q) -> f p q`: each part keeps its input's size, so `p` is smaller than `m`. |
| [product_second](cases/product_second.lr) | same | `\| (x, succ r) -> f r (succ (succ r))` shrinks `n`, not `m`, and `f zero 5` never ends. |
| [implicit_input](cases/implicit_input.lr) | subterm | `{e : effect}` takes no argument, so `drain p` is a full call on a smaller `n`: total. |
| [parenthesized_argument](cases/parenthesized_argument.lr) | subterm | `drain (n)` keeps the size of `n` inside the parentheses: total. |
| [lambda_input](cases/lambda_input.lr) | same | The input of a local `g := \| (succ m) -> f m` has no size, and `f (succ n)` calls `f (succ n)` through it. |
| [split_family](cases/split_family.lr) | tree | A family split into one clause per index is no function: unsupported `type`. |
| [split_negative](cases/split_negative.lr) | negative | The same form with a field `bad n -> u32` is not accepted either. |
| [split_later](cases/split_later.lr) | negative | Nor is it when only the second clause yields the sum, after `\| zero -> u32`. |
| [grouped_clause](cases/grouped_clause.lr) | subterm | A later clause `(drain n)` in parentheses is no sum: `drain` stays a total function. |

## Controls

Each of these changes made the replay fail.

- Checking no domain in a function type: row negative is accepted,
  `verdict: differs from the status`.
- Giving `ref` a summary: case covariant is accepted, `verdict: differs
  from the status`.
- Taking `future` out of the prelude heads that keep their parameter:
  case future_held is `rejected positivity at tree`.
- Reading a binary sum, or the effects after a result, as an opaque
  type: case either_positive, or effect_codomain, is `rejected
  positivity at tree`.
- Counting an implicit input as an argument: case implicit_input becomes
  `accepted inductive nat diverge drain`, and the listing differs from
  rows.txt.
- Each of these fails exactly one case, which every other fixture
  survives: giving a name in parentheses no size (parenthesized_argument),
  reading the result one arrow before the saturated one
  (two_input_diverge), keeping a result's effects when asking whether it
  is a stream (logged_stream), accepting an alias that unfolds into
  itself (endless_alias) and forgetting that `mut` names a type
  (alias_mut).
- Checking every parameter of a summary at the first one's position:
  case second_parameter becomes `accepted inductive tree`.
- Declaring a constructor without the check for a name already
  declared: case shared_constructor becomes `accepted inductive tree
  inductive bush`.
- Giving the inputs of every clause list a size, a local function's
  among them: case lambda_input becomes `accepted inductive nat total
  f`, though it never ends.
- Checking the payloads of a family over a value as if its parameter
  were a type: case value_family becomes `accepted inductive nat
  inductive vec`, `verdict: names another rule`.
- Reading a labeled part of a payload as no type, as the filter did:
  case labeled_payload is `rejected positivity at tree`; reading every
  labeled part as positive accepts labeled_negative.
- Asking only a group's first member whether it requests a total
  signature: case diverge_first becomes `accepted diverge g,f`, and the
  checker then rejects `f` for `effect`, `verdict: names another rule`.
- Letting a summary pass a parameter under `lazy`, as the filter did:
  case lazy_summary becomes `accepted inductive tree total depth`,
  though a tree may go on forever, and lazy_list `accepted coinductive
  llist inductive rose`.
- Not unfolding a member alias: row alias is accepted, `verdict:
  differs from the status`.
- Counting an equal input as shrinking: row same becomes `accepted total
  same; rejected effect` and case level `verdict: differs from the
  status`.
- Ignoring members that escape: row escape becomes `accepted total run;
  rejected effect` and case known_caller `verdict: names another rule`.
- Letting payloads of coinductive sums shrink: case stream_tail is
  accepted, `verdict: differs from the status`.
- Checking a summary without a level of depth: case deep_summaries is
  accepted, `verdict: differs from the status`.
- Checking no field of a record: case record_negative becomes `accepted
  inductive node`, `verdict: differs from the status`, and so do
  record_initializer and record_mutual.
- Checking no representation of a nominal type: case nominal_negative
  becomes `accepted inductive knot`, `verdict: differs from the status`.
- Reading no type that an initializer states, as the filter did: case
  record_stated is `rejected positivity at link`.
- Checking no initializer without a stated type: case record_lambda
  becomes `accepted inductive link`.
- Delaying every field of a coinductive constructor: case strict_field
  becomes `accepted coinductive stream productive ones`.
- Letting a constructor delay outside the place returned: case
  passed_stream becomes `accepted coinductive stream productive ones`.
- Finding constructors without the locals in scope: case shadowed_cons
  becomes `accepted coinductive stream productive ones`.
- Admitting unguarded loops that shrink, as termination does: case
  descending_skip becomes `accepted inductive nat coinductive stream
  productive count`.
- Leaving groups of values alone undecided: cases value_cycle and
  value_pair are accepted, `verdict: differs from the status`. Checking
  groups with stream values for termination: case stream_helper is
  `rejected termination at ones`.
- Rejecting a failing loop in spite of a member wider than its graphs:
  case fifth_input is `rejected termination at skip`, `verdict: differs
  from the status`.
- Checking the diagonal of every loop, idempotent or not: case
  swapped_descent is `rejected termination at f`, `verdict: differs from
  the status`, while every other fixture passes.
- Closing no graphs: case level fails first, and case swapped_same
  becomes `accepted inductive nat total f`.
- Giving the parts of a product subject no size, as the filter did:
  case product_subject is `rejected termination at f`, `verdict: differs
  from the status`.
- Giving every part of a product pattern the size of the subject's first
  part: case product_second becomes `accepted inductive nat total f`.
- Counting the name of a value in a delayed place as an edge: case
  cyclic_stream becomes `rejected productivity at ones`.
- Recording a use that consumes a member's stream as an unguarded edge:
  case consumed_tail is accepted, `verdict: differs from the status`,
  and so are matched_stream and consumed_value.
- Accepting any head of a stated result: case foreign_result is
  accepted, `verdict: differs from the status`.
- Not reading a stated result's arguments as references: case
  hidden_index is no group, `verdict: names another rule`.
- Reading those arguments while a parameter's summary is checked: case
  grouped_result is rejected, `verdict: differs from the status`.
- Binding a clause's inputs without reading their constructors, as the
  filter did: case clause_descent is rejected, `verdict: differs from
  the status`.
- Reading the name of a typed input as a constructor: case shadowed_cons
  is accepted, `verdict: differs from the status`.
- Reading a family split on its indices as a function: case split_family
  becomes `accepted inductive nat diverge ilist; unsupported expression`,
  `verdict: names another rule`.
- Looking for a sum in the first clause only: case split_later becomes
  `accepted inductive nat total bad; unsupported expression`, `verdict:
  names another rule`.

## Run on Apple silicon

Build each unit like any C0 unit after trimming it, then run the filters
on one program.

```text
cat lyren/syntax/{arena,lexer,expressions,groups,clauses}.lr > parser.lr
cat lyren/syntax/arena.lr lyren/elaborate/{tree,words,print}.lr > loader.lr
cat parser.lr lyren/elaborate/parse.lr | trim > parse.lr
cat loader.lr lyren/elaborate/{arena,scope,report,groups,references}.lr \
  lyren/elaborate/{components,positivity,termination,recursion}.lr \
  | trim > groups.lr
cat loader.lr lyren/elaborate/{arena,types,scope,ownership,effects}.lr \
  lyren/elaborate/{expressions,guards,declarations,report,records,main}.lr \
  | trim > checker.lr
cat loader.lr lyren/interpret/{arena,values,evaluate,guards,records}.lr \
  lyren/interpret/{run,observe,main}.lr | trim > evaluator.lr
cat parser.lr lyren/elaborate/{words,print}.lr tests/compiler/guards/rows.lr \
  tests/compiler/recursion/check.lr | trim > compare.lr
# c0, lower and ld each unit, then:
printf I | cat - lyren/.x/tests/recursion/recursion_runtime.lr | ./parse > image
printf G | cat - image | ./groups
printf C | cat - image | ./checker
printf R | cat - image | ./evaluator
```

The trimmed group filter takes 81,909 of C0's 81,919 input bytes. On
darwin-01 a replica of the suite's harness, whose `build` links Mach-O
objects with the system linker, ran the whole suite in 12 to 15 s while
other builds shared the machine, including six compilations and 117
programs.
