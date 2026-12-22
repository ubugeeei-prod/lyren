# Recursion scenario replay

Suite 43 checks the [recursion scenarios](../../../lyren/.x/tests/recursion.jsonl)
of [recursive groups and productivity](../../../lyren/.x/spec/08-recursion.md)
as a user would. [replay.lr](replay.lr) builds the parse filter, the
[group filter](../../../lyren/elaborate/README.md#recursive-groups), the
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
adjacent cases record where each accepted group stops today.

## Adjacent cases

| Case | Next to | Shows |
| --- | --- | --- |
| [codomain](cases/codomain.lr) | negative | The tree may occur in a codomain, `nat -> tree`. |
| [product](cases/product.lr) | tree | A parameterized tree holds `(tree a, tree a)`. |
| [summarized](cases/summarized.lr) | unknown | `list` keeps its parameter positive, so a rose tree may hold `list rose`. |
| [negative_summary](cases/negative_summary.lr) | unknown | `test` takes its parameter in a domain, so `test bad` hides `bad -> bool`. |
| [covariant](cases/covariant.lr) | unknown | `ref tree` is covariant, yet `ref` has no summary. |
| [opaque_free](cases/opaque_free.lr) | unknown | An opaque `f` is harmless while it holds no tree. |
| [unfolded](cases/unfolded.lr) | alias | A member alias `nat -> tree` unfolds to a positive body. |
| [family_alias](cases/family_alias.lr) | alias | An alias family outside the group keeps its parameter negative. |
| [mutual_positive](cases/mutual_positive.lr) | mutual | `a` contains `b`, and `b` contains `nat -> a`. |
| [delayed_tail](cases/delayed_tail.lr) | guard | A stream with a `lazy` tail is coinductive. |
| [nested](cases/nested.lr) | tree | `tree (tree a)` does not keep the parameter. |
| [alias_chain](cases/alias_chain.lr) | alias | 23 member aliases unfold one inside another. |
| [deep_chain](cases/deep_chain.lr) | alias | A 24th ends with `limit depth` instead of a native trap. |
| [summary_chain](cases/summary_chain.lr) | unknown | 15 types each check the next one's summary within their own. |
| [deep_summaries](cases/deep_summaries.lr) | unknown | A 16th nested summary ends with `limit depth` instead of a native trap. |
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
| [logged_bound](cases/logged_bound.lr) | same | `/ log` without `diverge` still asks for one. |
| [initial](cases/initial.lr) | runtime | A value in a group cannot retain `diverge`. |
| [guarded](cases/guarded.lr) | guard | `cons (1, ones ())` delays the call in its lazy tail: productive. |
| [mutual_guarded](cases/mutual_guarded.lr) | mutual_stream | `first` calls `second` at once, and `second` delays `first`: productive. |
| [strict_field](cases/strict_field.lr) | guard | A strict field of a coinductive constructor delays nothing. |
| [lazy_parameter](cases/lazy_parameter.lr) | helper | A visible helper's lazy parameter is no guard either. |
| [diverging_stream](cases/diverging_stream.lr) | bad_stream | The same loop under `/ diverge` retains it. |
| [endless_step](cases/endless_step.lr) | guard | An undelayed call of `spin`, which may diverge, fails the stream. |
| [hidden_step](cases/hidden_step.lr) | guard | A helper declared later that calls `spin` may diverge too. |
| [ring](cases/ring.lr) | runtime | Eight functions passing `n` on retain `diverge`, which the checker accepts. |
| [wide_ring](cases/wide_ring.lr) | runtime | Fourteen end with `limit calls` at the group's root `f0` before native fuel runs out. |
| [value_cycle](cases/value_cycle.lr) | runtime | `count : u32 := count`, a group of one value, must terminate too. |
| [cyclic_stream](cases/cyclic_stream.lr) | guard | `ones : stream := cons (1, ones)`, values alone making a stream, is unsupported. |

## Controls

Each of these changes made the replay fail.

- Checking no domain in a function type: row negative is accepted,
  `verdict: differs from the status`.
- Giving `ref` a summary: case covariant is accepted, `verdict: differs
  from the status`.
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
- Recording no unguarded edge: row forced is accepted, `verdict: differs
  from the status`.
- Taking every constructor field as lazy: case strict_field is
  accepted, `verdict: differs from the status`.
- Ignoring undelayed calls of diverging functions: case endless_step is
  accepted, `verdict: differs from the status`.
- Not passing divergence on through a function that names a diverging
  one: case hidden_step is accepted, `verdict: differs from the status`.
- Skipping groups that hold no function: case value_cycle passes the
  filter and the checker rejects it for `effect`, `verdict: names
  another rule`.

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

The trimmed group filter takes 81,556 of C0's 81,919 input bytes. On
darwin-01 a replica of the suite's harness, whose `build` links Mach-O
objects with the system linker, ran the whole suite, six compilations
and 49 programs, in 3.3 s of user time. Its wall time, 10 to 13 s, goes
mostly to the system, which starts the processes and links the units.
