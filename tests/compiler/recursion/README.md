# Recursion scenario replay

Suite 43 checks the [recursion scenarios](../../../lyren/.x/tests/recursion.jsonl)
of [recursive groups and productivity](../../../lyren/.x/spec/08-recursion.md)
as a user would. [replay.lr](replay.lr) builds the parse filter, the
[group filter](../../../lyren/elaborate/README.md#recursive-groups), the
next-dialect checker's filter and a comparator made of the parser, the
shared row reading of [rows.lr](../guards/rows.lr) and
[check.lr](check.lr). Each unit goes through `bind_input.lr`, which drops
indentation and whole-line comments.

For every [scenario program](../../../lyren/.x/tests/recursion/) and
[adjacent program](cases/), the suite writes its tree image with request
`I` of the parse filter and runs the group filter on it with request
`G`. The groups come first, as the specification orders them: only a
unit whose groups the filter accepts goes on to the checker, with request
`C`. The line keeps both verdicts:

```text
codomain accepted inductive nat inductive tree; unsupported expression
```

The comparator reads those lines, the scenario rows, the adjacent
[cases.jsonl](cases.jsonl) and the programs, and its output must match
[rows.txt](rows.txt). It never chooses a program or an answer by id: for
each row it reads `expect` and the line of the program whose first line
names that id. A row without a program is listed as pending, and a
program without a row fails the replay.

- The line's last verdict must spell the status. A recovered tree, a
  missing feature and an exhausted limit never pass as a rejection.
- An adjacent case may also name the rule of a rejection, the missing
  feature of an unsupported program or the exhausted limit.
- A row states its observation in words, which the replay does not
  parse. The listing keeps every verdict without its offset and names
  the source at the offset, as in `rejected positivity at tree`, so
  rows.txt pins which occurrence each rejection found.

The checker does not read sums yet, so a program whose groups pass stops
there as unsupported. Rows `recursion_tree` and `recursion_field` stay
pending until it reads them, and the adjacent cases record where each
accepted group stops today.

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

## Controls

Each of these changes made the replay fail.

- Checking no domain in a function type: row negative is accepted,
  `verdict: differs from the status`.
- Giving `ref` a summary: case covariant is accepted, `verdict: differs
  from the status`.
- Not unfolding a member alias: row alias is accepted, `verdict:
  differs from the status`.

## Run on Apple silicon

Build each unit like any C0 unit after trimming it, then run the filters
on one program.

```text
cat lyren/syntax/{arena,lexer,expressions,groups,clauses}.lr > parser.lr
cat lyren/syntax/arena.lr lyren/elaborate/{tree,words,print}.lr > loader.lr
cat loader.lr lyren/elaborate/{arena,types,scope,effects}.lr > base.lr
cat parser.lr lyren/elaborate/parse.lr | trim > parse.lr
cat base.lr lyren/elaborate/{report,groups,references,components}.lr \
  lyren/elaborate/{positivity,recursion}.lr | trim > groups.lr
cat base.lr lyren/elaborate/{expressions,guards,declarations}.lr \
  lyren/elaborate/{report,records,main}.lr | trim > checker.lr
cat parser.lr lyren/elaborate/{words,print}.lr tests/compiler/guards/rows.lr \
  tests/compiler/recursion/check.lr | trim > compare.lr
# c0, lower and ld each unit, then:
printf I | cat - lyren/.x/tests/recursion/recursion_alias.lr | ./parse > image
printf G | cat - image | ./groups
```

The trimmed group filter takes 71,169 of C0's 81,919 input bytes. On
darwin-01 a replica of the suite's harness, whose `build` links Mach-O
objects with the system linker, ran the whole suite in 11 s, including
five compilations and 18 programs.
