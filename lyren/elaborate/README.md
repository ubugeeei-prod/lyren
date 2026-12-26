# Next-dialect checking

This library checks a complete next-dialect tree from the
[syntax library](../syntax/) without running it. It covers the fragment
that [pure guards](../.x/spec/06-guards.md) need: typed clauses, nominal
types, options, shared and exclusive loans, effects and ownership. S0,
C0 and the [dependent checker](../compiler/dependent/) keep their own
rules.

[lyr check](../build/next.md) runs
the filters below on a file or on several that it joins.

The checker does not parse. The parse filter writes a tree image that the
checker loads, so its unit carries only the parser's arena. Build the parse filter from the ten
parser sources `arena.lyr`, `tokens.lyr`, `reorder.lyr`, `lexer.lyr`, `names.lyr`,
`blocks.lyr`, `kinds.lyr`, `expressions.lyr`, `groups.lyr` and
`clauses.lyr`, then
[integers.lyr](../syntax/integers.lyr), [modules.lyr](modules.lyr) and
[link.lyr](link.lyr), which link the [modules](modules.md) of a unit,
[columns.lyr](columns.lyr) and [arms.lyr](arms.lyr), which make
[clauses by pattern](declarations.md) one clause,
[scopes.lyr](scopes.lyr), which makes `let _ := with h;` a scope,
[stages.lyr](stages.lyr), which marks `comptime`,
[operations.lyr](operations.lyr), which lets an [operation](host.md) call the host,
[bodies.lyr](bodies.lyr), [handlers.lyr](handlers.lyr),
[misplaced.lyr](misplaced.lyr), [rests.lyr](rests.lyr) and [afters.lyr](afters.lyr),
which make calls of the [handlers of a unit](handlers.md),
[leaves.lyr](leaves.lyr) for what every reader asks of names and numbers,
[text_arms.lyr](text_arms.lyr), which asks for a [text in a
pattern](guards.md#text-patterns) in the guard, and [parse.lyr](parse.lyr).
The checker comes in two units, since one does not fit the wide
compiler's limits with room for more rules. The first checks scopes,
types, effects and ownership and writes a *checked image*. The second,
the settling filter, reads that image with the tree image, makes the
checks that need only finished types and prints the verdict.

The list [check.files](check.files) names the files of the first and
[settle.files](settle.files) those of the second, see [Add a file](#add-a-file). Both
start with `lyren/syntax/arena.lyr`, [tree.lyr](tree.lyr) and the first six of these.

1. [arena.lyr](arena.lyr) holds the registers, tables, limits and verdicts
   that the [group filter](#recursive-groups) shares, and the checks that
   the settling filter makes, as the sum `unsettled`.
2. [words.lyr](words.lyr) names the codes of the prelude words and compares
   names. The [reference evaluator](../interpret/) shares it. The words
   are spelled once, as the table `install_prelude` of
   [leaves.lyr](leaves.lyr), so a new prelude word is one more entry, and its
   code is its place in the table.
   [members.lyr](members.lyr) reads `str.len`, and [exits.lyr](exits.lyr) a status.
3. [print.lyr](print.lyr) writes text, decimals and words. The evaluator
   and the guard replay share it.
4. [types.lyr](types.lyr) builds and reads type records.
   [families.lyr](families.lyr) reads the types with parameters, and
   [record_families.lyr](record_families.lyr) the records among them.
   [copies.lyr](copies.lyr) tells which values copy, and [copied.lyr](copied.lyr)
   which type parameters a function copies. [loanless.lyr](loanless.lyr) tells
   which ones hold no loan, and [sent.lyr](sent.lyr) which ones go to a handler.
   [lengths.lyr](lengths.lyr) reads the index of an array or a `fin`: a number,
   or an input `n` of a declaration, and [carriers.lyr](carriers.lyr) the type that a
   refinement selects from.
5. [nodes.lyr](nodes.lyr) reads numerals, patterns and records in a tree,
   which needs no type.
6. [masks.lyr](masks.lyr) holds effect sets and what the other files read and
   make them with. [marks.lyr](marks.lyr) notes the type and the meaning of
   each node for the filters behind the checker, which read them with
   [marked.lyr](marked.lyr). The settling filter goes without.
   [rows.lyr](rows.lyr) compares and joins sets that name variables, regions and
   payloads, and solves the variables of one. [captures.lyr](captures.lyr) makes the
   sum of several failures.
7. [unify.lyr](unify.lyr) copies and unifies types, in the [walks](walks.lyr) that meet
   a shared part once. [function_regions.lyr](function_regions.lyr) tells whether a
   function lends what the type that it meets says. [region_calls.lyr](region_calls.lyr)
   gives the result of a call the region of what it was passed, or of what a function
   with some of its arguments holds, and takes from a clause without a written result the
   regions that it cannot promise. [region_names.lyr](region_names.lyr) finds the names.
8. [numerals.lyr](numerals.lyr) solves the type of a numeral from what uses
   it, and gives it the default last.
9. [candidates.lyr](candidates.lyr) selects a candidate of an overload set
   by the head of its input.
10. [literals.lyr](literals.lyr) decides which numerals a scalar type holds.
11. [scope.lyr](scope.lyr) keeps the stack of locals and finds locals and
    declarations.
12. [flow.lyr](flow.lyr) joins what became of each name where the paths of
    match arms, `∧`, `∨` and failures meet.
13. [loan_types.lyr](loan_types.lyr) reads from the type of a callee which
    loans its result may keep.
14. [loans.lyr](loans.lyr) keeps the [loans](loans.md) that values hold past
    a call and marks the names whose loans the owner ended.
15. [uses.lyr](uses.lyr) tells which loans a use of a place ends, and which a
    body that runs later captures. [usages.lyr](usages.lyr) and
    [erasure.lyr](erasure.lyr) count `x @ 0`, `x @ 1`, `x @ q` and erased inputs.
    [claims.lyr](claims.lyr) reads what an input asks to be [proved](propositions.md).
16. [parts.lyr](parts.lyr) tells which part of a value holds a loan.
17. [passing.lyr](passing.lyr) moves the loans of the arguments into a call's result.
    [stores.lyr](stores.lyr) tells which the call may store, [payloads.lyr](payloads.lyr)
    which a failure carries, [caught_loans.lyr](caught_loans.lyr) which an attempt keeps.
18. [ownership.lyr](ownership.lyr) decides how a use treats a place, walks the
    arguments of a call, whose places it lends to the call, and orders those
    of a pipeline. [callbacks.lyr](callbacks.lyr) tells when the last comes first.
19. [effects.lyr](effects.lyr) solves effect variables per call and checks
    handler scopes. [allowed.lyr](allowed.lyr) tells whether the row around a place
    lets it [fail](effects.md#checks).
20. [expressions.lyr](expressions.lyr) checks names, applications, groups,
    sequences and their local bindings and clause values. A call checked
    against a type meets it before its arguments.
21. [operators.lyr](operators.lyr) checks the infix operators on integers
    and truth values and `¬`, and [conditions.lyr](conditions.lyr) what a guard
    or `decide_bool` [states](guards.md#guards).
22. [exact.lyr](exact.lyr) checks what `nat` and `int` take less than a type
    of a fixed width, and gives numerals alone their default.
23. [bits.lyr](bits.lyr) checks the shifts, `~` and what `&`, `|` and `^` ask
    beyond the rule of a sum.
24. [division.lyr](division.lyr) checks `div`, `mod`, `quot` and `rem`, and
    [fused.lyr](fused.lyr) `fma`.
25. [lanes.lyr](lanes.lyr) checks [vectors and masks](lanes.md).
26. [conversions.lyr](conversions.lyr) converts between integer types and finds in the
    guards around a conversion that the value fits. [refinements.lyr](refinements.lyr)
    checks a [refinement](refinements.md) and what enters and leaves it.
27. [arrays.lyr](arrays.lyr) checks the type of an array, its literal, the
    element `xs[i]` and `stack.array t n`. [places.lyr](places.lyr) tells which places
    may change and [elements.lyr](elements.lyr) what a pattern takes of an element.
28. [slices.lyr](slices.lyr) checks the type of a slice and the range `xs[a..b]`.
    [part_ranges.lyr](part_ranges.lyr) does the range of a part, as `p.xs[a..b]`.
29. [guards.lyr](guards.lyr) checks arms, and [joins.lyr](joins.lyr) joins types.
30. [forms.lyr](forms.lyr) reads the type that a tree denotes.
31. [calls.lyr](calls.lyr) and [limits.lyr](limits.lyr) tell
    [how often a function may run](calls.md).
32. [kinds.lyr](kinds.lyr) binds the type parameters that braces name, and
    [polymorphic.lyr](polymorphic.lyr) reads the types of
    [polymorphic inputs](declarations.md#polymorphic-inputs), from which
    [patterns.lyr](patterns.lyr) finds the constructors they name.
    [local_types.lyr](local_types.lyr) gives a
    [local function](declarations.md#local-functions) parameters of its own.
33. [arguments.lyr](arguments.lyr) reads the type arguments that braces write.
34. [binders.lyr](binders.lyr) binds the inputs of a clause, and
    [awaited.lyr](awaited.lyr) one [whose type nothing tells](awaited.md).
35. [declarations.lyr](declarations.lyr) checks declarations, from `elaborate_unit` on.
36. [records.lyr](records.lyr) checks record declarations with field
    initializers, records by label, projections and what `default` runs.
    [record_literals.lyr](record_literals.lyr) constructs one from
    `(x := 1, y := 2)` where its type is [expected](products.md#expected-records),
    [field_moves.lyr](field_moves.lyr) follows which fields left a local and
    [demands.lyr](demands.lyr) lends one where a loan is needed. [taken.lyr](taken.lyr)
    keeps one behind a loan. [foreign.lyr](foreign.lyr) types a function whose body is
    [foreign](bindings.md#foreign-functions).
37. [sums.lyr](sums.lyr) checks declared sums and their constructors.
38. [variants.lyr](variants.lyr) checks the patterns on a sum.
39. [results.lyr](results.lyr) checks the type `result t e`, its constructors
    `ok` and `err` and the patterns on them, and so `(a | b)` with `inl` and `inr`.
40. [products.lyr](products.lyr) checks products, their types and the
    patterns that take one apart.
41. [futures.lyr](futures.lyr) checks `join` and `race` over a product of
    futures.
42. [tasks.lyr](tasks.lyr) checks `with scope (e)`, `fork f` in it and `drop x`.
    [crossing.lyr](crossing.lyr) tells what may cross to such a task.
    [duties.lyr](duties.lyr) behind them follows the values of `linear x`, and
    [destructors.lyr](destructors.lyr) finds the [destructors](declarations.md#destructors).
43. [atomics.lyr](atomics.lyr) checks atomic cells and the orders of operations.
44. [vectors.lyr](vectors.lyr) checks the operations on a
    [vector](vectors.md) and what an element may hold. [general.lyr](general.lyr) checks
    the [general `len`](slices.md#general-length) and [features.lyr](features.lyr) the
    [features of the processor](features.md). [cells.lyr](cells.lyr) checks `cell.get` and `cell.replace`,
    [exchanges.lyr](exchanges.lyr) [`mem.replace` and `mem.swap`](updates.md#replacing-and-swapping), and
    [updates.lyr](updates.lyr) the [writes](updates.md) `x := e;` and
    `p.y := e;`. [spans.lyr](spans.lyr) tells the parts of a place apart, for these
    and for loans of a field.
45. [regions.lyr](regions.lyr), [storage.lyr](storage.lyr),
    [writes.lyr](writes.lyr), [arenas.lyr](arenas.lyr), [owners.lyr](owners.lyr)
    and [raises.lyr](raises.lyr), in this order, reject a box or a vector that
    outlives its [arena](regions.md). The last one also checks `.await`.
46. [constants.lyr](constants.lyr) checks `comptime e`, and
    [indices.lyr](indices.lyr) computes the index of a type, binds
    `{n : nat}` and finds it from the arguments.
47. [host_words.lyr](host_words.lyr) lists the [operations of the host](host.md), and
    [host.lyr](host.lyr) holds their types. [requests.lyr](requests.lyr) holds those of
    the unit, [scoped.lyr](scoped.lyr) checks their [handlers](handlers.md), and
    [settled.lyr](settled.lyr) the work that follows the rest in a clause.
    [exposed.lyr](exposed.lyr) reads what a public binding shows.
48. [main.lyr](main.lyr) is the filter. It checks the `default` calls and
    writes the checked image.

The settling filter begins with [reading.lyr](reading.lyr), which imports the
[prover](../prove/README.md) and tells it what a unit computes and compares. All other
files of the filter are in one module with it. [asking.lyr](asking.lyr) asks for the
proofs of a unit and gives it the verdict `internal` if they are in doubt.
[declared.lyr](declared.lyr) reads the name of a constant for it.
[measured.lyr](measured.lyr) follows the lengths of slices, vectors and texts,
[sized.lyr](sized.lyr) that of a vector which may change,
[field_lengths.lyr](field_lengths.lyr) those that a field holds,
[matched.lyr](matched.lyr) says what an arm knows, and
[predicates.lyr](predicates.lyr) what a refinement tells of a value. After masks.lyr
come these.

1. [scope.lyr](scope.lyr), the eleventh file above, finds the declaration that a
   name in a layout query refers to.
2. [report.lyr](report.lyr) prints a verdict.
3. [residues.lyr](residues.lyr) decides whether two numerals have one value.
4. [escapes.lyr](escapes.lyr) reads what a text literal denotes or, when it
   is quoted, spells.
5. [coverage.lyr](coverage.lyr) checks that the arms of a match cover their
   subject and that each is reachable.
6. [external.lyr](external.lyr) checks an external binding's metadata
   record, and [pairs.lyr](pairs.lyr) the import against the export of a
   symbol.
7. [bounds.lyr](bounds.lyr) checks what an array may hold and that an index is
   below the length, by its type or by a proof. It decides what becomes of a place
   without a proof.
8. [spelling.lyr](spelling.lyr) spells the type of the declaration `target`.
9. [extents.lyr](../compiler/layout/extents.lyr) does the arithmetic of
   layouts, and [layouts.lyr](layouts.lyr) walks the types that a source
   writes with it. The evaluator and the generator join both files too.
10. [answers.lyr](answers.lyr) writes what request `E` gives the evaluator and
    the generator.
11. [settle.lyr](settle.lyr) is the filter. It loads both images and makes
    the checks in the order in which the checker left them.

A rule belongs in the settling filter when it only reads types that the
checker has finished and no later check depends on what it finds. Add a
constructor to `unsettled` with what the check needs, call `defer` where
the checker meets the form and match it in `settle_check`. The first
check that fails gives the verdict, also over a verdict that the checker
reached later, so the split does not change which error a unit reports.

Join each unit with [join.sh](../../.x/join.sh), as the workspace builder does,
and compile it with the [wide compiler](../bootstrap/c0/core/README.md#units-with-more-tokens),
which reads 1,310,719 bytes and 327,678 tokens. Joined, the checker takes
799,700 bytes and 158,800 tokens, the settling filter with the prover 520,500 bytes
and 107,000 tokens, and the parse filter 215,200 bytes and 44,200 tokens.
The [group filter](#recursive-groups) checks recursive groups before
any type, in a unit of its own.
Each filter reads a request byte first. Request `I` of the parse filter
writes the image of its source, and request `C` of the checker the checked
image `LTC1`, which [settle.lyr](settle.lyr) describes. Request `M` writes the
same image under the name `LTM1` and behind it the [marks](marks.lyr): for each
node its type and what a name denotes, so a filter that comes later computes no
type again. A unit with a verdict has no marks, and `M` gives it the image of `C`.
Where an index is no numeral or a value enters a refinement, both requests write the marks, since the prover reads
them, also beside a verdict.
The settling filter reads either checked image, then the tree image. Its request `C` prints
`accepted` or the verdict and its source offset. Its request `W` prints the same line
and, after a verdict, the [reason](#reasons) for it. Its request `T` prints the
line of `C` and, after `accepted`, the type of the declaration `target`, as
in `accepted : u8 -> u8 / fail u16`. A type that holds a region, a type
parameter that no binder in it makes, two effects without an order or
anything else without a faithful spelling, see [spelling.lyr](spelling.lyr),
leaves `accepted` alone, so a line never shows part of a type. Its request `E`
writes, for a unit that `C` accepts, what the reference evaluator reads after the
tree image and the generator after its table: `LTR9`, the number of `default`
calls, then each call's node and the name node of the nominal declaration whose
unit entry it runs, then the node and the type of each numeral that was checked
against a type or got one from its uses or by default, and a zero, then each product
that makes a value of the type [expected](products.md#expected-records) and the name
node of the declaration of that type, and a zero, then the
argument of each conversion of an integer and the type that it has there, and a
zero, all as little-endian words. The type is its width, with
65,536 more for a sign and 262,144 more for a floating one. A numeral of a `fin`
or of a fast type has no row. Then come the elements `xs[i]` with an index that is no
numeral, the names of the divisions whose divisor needed a proof and the shifts whose
count is no numeral, and a zero. Each index is below the length, each divisor is no zero
and each count is below the width. A place that the program has to check is not among
them. For a conversion it is the other way round: the name at its head is among them if
the program has to check that the number fits. The name `fork` is among them if its task
may run on a copy of the memory, see [tasks.lyr](tasks.lyr), and so is each `p.x` that
[moves out of p](rules.md). Then come the fields and elements that a value lends
exclusively because a type demands it, as the result `mut {r} u32` of `| p -> p.y` does,
each name that passes on its loan or is lent to a letter, as `x` in `id x`, and a zero.
Then comes what each use of a declaration gave its inputs `{n : nat}`, four words each,
and a zero: where the name of the use starts and the name node of `n`, then the name
node of an input of the declaration around the use and how often it is taken. One row
for each such input comes first, and a row with a zero and the number to add ends each
index. After the zero come the types that uses gave the type parameters which an [entry
names](handlers.md#entries-with-parameters), and a zero: where the name of the use
starts, the name node of the parameter and the type. An array literal whose elements are
options, results, sums, tuples or of a type with arguments has such a row for their type
under its own node. So has a `let` without a written type under the name that it binds,
if its value is of such a type and leaves a part open or ends in arms, and so has a
`comptime e` of such a type or of an array of them under its own node. `write_type` in
[answers.lyr](answers.lyr) lists the three words of each part of a type. Last come the
attempts around [several failures](results.md#several-failures), each by where it starts
and the type of its error, and a zero. Any other unit makes `E` write nothing and trap.

```text
$ printf I | cat - lyren/.x/tests/guards/log.lyr | parse > log.image
$ printf C | cat - log.image | elaborate > log.checked
$ printf C | cat - log.checked log.image | settle
rejected effect@407
```

### Run the filters by hand

A boot builds every filter of this library and of the
[reference evaluator](../interpret/) and puts them in `workspace-tools`
beside `lyr`. For one source, from the repository root:

```bash
t=$(dirname "$(cat .work/boot-path)")/workspace-tools
printf I | cat - lyren/.x/tests/guards/fallback.lyr | "$t/lsp_parse" > image
printf G | cat - image | "$t/next_groups"
printf C | cat - image | "$t/lsp_check" > checked
printf C | cat - checked image | "$t/lsp_settle"
printf E | cat - checked image | "$t/lsp_settle" > solved
printf L | cat - image solved | "$t/next_run" | "$t/next_observe"
```

To try a change without a boot, join the list of the changed filter, as in
`bash .x/join.sh lyren/elaborate/check.files`, compile it with the wide
compiler, lower it and link it.

### Add a file

A list `*.files` beside the sources names the files of each filter, one path a line in
the order of the unit. [join.sh](../../.x/join.sh) reads it for the boot, for the suites
and for a command by hand, so a new file is one new line in one list:

| Lists | Filters |
| --- | --- |
| [parse](parse.files), [groups](groups.files), [check](check.files), [settle](settle.files) | `lsp_parse`, `next_groups`, `lsp_check`, `lsp_settle` |
| [run](../interpret/run.files), [observe](../interpret/observe.files) | `next_run`, `next_observe` |
| [collect](../generate/collect.files), [generate](../generate/generate.files), [program](../generate/program.files) | `next_collect`, `next_generate` and what a generated program follows |
| [module](../modules/module.files) | `next_module` |
| [syntax](../lsp/syntax.files), [hover](../lsp/hover.files), [next](../fmt/next.files) | `lsp_syntax`, `lsp_hover`, `fmt_next` |

A line may name another list. `shared.files` in a directory holds what several of its
filters start with, and [parser.files](../syntax/parser.files) is the parser. A line
`--` opens the last module, and a line that starts with `//` is a comment. The replay
in the job `check` refuses a source of these directories that no list names.

### Images

An image holds a header, the source and the node records, which load at
the addresses they had in the parser's arena. [tree.lyr](tree.lyr) names
the node kinds that its readers use, and the image carries the parser's
own codes for its first thirty-five kinds, up to the hole, so a renumbered
kind fails the load instead of misreading a tree. The row of several
effects, the one later kind that a reader reads, travels unchecked. A
malformed image is an unsupported tree.
The parse filter also writes facts that need no type into the node
records, so each is computed once and its code takes no room in the
readers: the code of the prelude word that a name spells, how many bits
the value of a numeral has, and whether a negated one is a power of two,
as `node_fact` in [arena.lyr](../syntax/arena.lyr) describes. In a complete
tree it also gives each clause under a signature what the clause leaves
out: a name alone in place of an input gets the type of that input as its
child, and a clause without a result gets a result node with an empty
span. Both point at the types in the signature, so `input_type` of
arena.lyr and the slot after the inputs answer as if the clause had written
them, and only the checker asks `writes_result` of tree.lyr. A pipeline
`x |> f a` becomes the call `f a x` there, so no reader needs a rule for it
but the order: its detail says that `x` runs first, and `piped_input` of
arena.lyr gives that input. An operator in parentheses, as `(_ + _)`,
becomes the clause that it stands for, and a call of it with both inputs the
infix expression, see [operators.md](operators.md). `comptime e` becomes a
group that `stage_mark` of arena.lyr tells apart, see
[values at build time](stages.md). This comes before the facts and the links.
Clauses under a signature that a pattern or a guard chooses among become one
clause whose body is a match, see [arms.lyr](arms.lyr), so no reader has a rule
for them either. A `let` that takes a value apart stays an element of its sequence, and
[openings.lyr](openings.lyr) checks it there, see the
[rule](rules.md#bindings-of-a-pattern).
[integers.lyr](../syntax/integers.lyr) counts the bits, for the editor's
hover too, and the checker compares them with the width of the type. An
image starts with `LTI4`, and a reader rejects the `LTI3` images that lack
these facts.
A syntax limit makes the parse filter print only `L<reason>@<offset>`
and trap.
Both filters move the image one byte per call: the 54,776-byte unit
below has a 391,370-byte image, which took 0.21 s of user time to write
and 0.13 s to read and check. The [code generator](../generate/) loads
the same images.

## Fragment

A unit is a sequence of declarations, and each name is visible in the
whole unit. A declaration is checked on first use, so a clause can call a
later declaration. A use of a declaration whose check is still running
is recursive, and only a declaration with a written signature may be
used that way.

| Declaration | Meaning |
| --- | --- |
| `let handle := new u32` | A nominal type. `handle 1` constructs one. |
| `let retry_count := new u8 with \| () -> 3 \| (n : u8) -> n` | A nominal type built only by its constructor clauses. |
| `let alias := retry_count` | The same nominal type and constructors. |
| `let word := u32`, `let maybe := option` | A transparent alias of a scalar type, so `word 3` is `u32 3`, or of a [constructor](declarations.md#higher-kinds), so `maybe u8` is `option u8`. |
| `let small := refine u32 (\| x -> x < 10)` | A [refinement](refinements.md): the `u32` values for which the predicate has a proof. |
| `let step := u32 -> u32` | A transparent alias of a function type, effects included. It names no type parameter and no region, which are unsupported `generic` and `region`, and as a value it is unsupported `type`. One such as `{a : type} -> a -> a` is the type of a [polymorphic input](declarations.md#polymorphic-inputs). |
| `let f := \| (x : t) : r -> body` | One clause with typed inputs. |
| `let subtract := \| (x y : u32) -> x - y` | One clause with two inputs of the same type. |
| `let shape := \| a -> ( \| leaf a \| empty )` | A sum with a type parameter. It may have none or several. Each constructor has no payload or one, which may be a product. |
| `let size : option a -> u32 := \| none -> 0 \| some x -> 1` | [Clauses by pattern](declarations.md): one function that matches its input. |
| `let same := \| (x : a) : a -> x` | A generic function: its one clause introduces the type parameter `a`, which each use instantiates. |
| `let same : a -> a := \| x -> x` | The same with a written signature, which introduces `a` for the whole declaration and gives `x` its type. A [binder](declarations.md) in braces, as in `{item : type} -> item -> item`, may give a longer name. |
| `let run : (a -> b / e) -> a -> b / e := \| f x -> f x` | A function that passes on the effects `e` of the one that it takes. |
| `let describe := \| (m : meters) -> 1 \| (s : seconds) -> true` | An overload set: one candidate per head of the first input, selected by it. |
| `let v : t := e` | A value, also where `e` is `(x := 1, y := 2)`, which declares a record without `: t`, see [products](products.md). Top-level initialization has no effect. |
| `let env.std.default.(default)` | Imports `default`, which no module of the unit has to declare. |
| `let env.std.sized.(len)` | Imports the [general `len`](slices.md#general-length) of slices, arrays, vectors and texts. |
| `let env.std.cpu`, `let env.std.cpu.(avx2, has)` | Import the test for a [feature of the processor](features.md). |
| `let env.module := env.std.option` | Closes the module of the declarations before it, see [modules](modules.md). |
| `let env.std.option.(some, map)`, `let env.std.option` | Import names of a closed module, or the module itself for `option.map`. |
| `let {pub} seconds := new u32` | A public binding. Its interface may name only public declarations, see [binding scopes](#binding-scopes). `{self}` is the scope of a binding without one. |
| `let size := (width : u32 := 3, height : u32 := width,)` | A record: a nominal type over labeled fields, each with an optional initializer. |
| `let order := \| a -> (compare : a -> a -> u32, name : string)` | A record with a type parameter. It may have several, and a call may read a function from a field, as `o.compare x y`. |
| `let wire_header := layout packed header` | The explicit packed layout of the record `header`: a different type with no implicit conversion. |
| `let c_header := layout c header`, `let line := layout (align 64) header` | The record laid out as in C, and aligned to a power of two: see [explicit layouts](layouts.md#explicit-layouts). |

A type is `bool`, an integer type, a floating type, `str`, `string`, `bytes`,
`()`, a [product](products.md) `(t, u)` or `(t,)`, a nominal type, `option t`,
`result t e`, `(t | e)`, `never`, which has no value, `ref t`, `mut t`, `cell t`,
`atomic t`, `array t n`, `slice t`, `slice t n`, `box t`, `vector t`, `ptr t`,
`ptr_mut t`, a declared sum with its argument, `provider`, `fin n`,
`layout packed t`, `layout c t` or `layout (align n) t` for a record `t` or a
function `a -> b`. `ref {r} t` and `mut {r} t` name the region of a loan, which
the effect `state r` may name after it.
A function may name the effects of the call that saturates it after its
result: `a -> b / log`. The effect names are `log`, `state`, `state r`,
`async`, `fail`, `fail e`, `diverge`, `random`, `alloc`, `unsafe`, `sync`, `io`,
`fs.read`, `fs.write`, `process` and `clock`, and a row names several, as in
`a -> b / log, fail`. The [operations of the host](host.md) request `random` and the
last five. The prelude
supplies `true`, `false`, `some`, `none`, `ok : t -> result t e`,
`err : e -> result t e`, `inl : t -> (t | e)`, `inr : e -> (t | e)`,
`cell : a -> cell a`,
`cell.set : ref (cell a) -> a -> () / state`, with all their arguments
`cell.get : ref (cell a) -> a / state`, for an `a` that copies, and
`cell.replace : ref (cell a) -> a -> a / state`,
`mem.replace : mut a -> a -> a / state`, `mem.swap : mut a -> mut a -> () / state`, `str.len`, `str.get`, `str.slice`,
`str.bytes`, `str.from_utf8` and `string.view` on [texts](../.x/spec/14-data.md#operations-of-the-prelude),
`atomic.new`, `atomic.load` and
the other operations on [atomic cells](atomics.md),
`log : string -> () / log`, of which a call only reads the text, `fail : a -> b / fail a`, which raises its
input and never returns, a constructor for each integer type, such
as `u8 : u8 -> u8` in `u8 3`, the constructors
`f32 : f32 -> f32` and `f64 : f64 -> f64`, `checked.add`, `overflowing.add` and `saturating.add` on two integers of
one type and the same forms of `sub` and `mul`, `ieee.equal` and `bits.equal`
on two numbers of one floating type, [`fma`](rules.md) on three, `bits.u32`, `bits.u64`, `bits.f32` and
`bits.f64`, which join a number and its bits, the storage words `box` and
`box.init : a -> box a / alloc, fail oom`, `arena : u32 -> provider` and `alloc`,
which makes a handler of a provider, the types and constructors `oom`, `zero_divisor`, `bounds`,
`invalid_shift` and `out_of_range` of [what these fail with](effects.md), the members of `ptr`, see the [rules](rules.md), the failure
handler `attempt` and the boundary `unsafe`. The integer types are
`u8`, `u16`, `u32`, `u64`, `u128`, `i8`, `i16`, `i32`, `i64` and `i128`,
and `u<width>` and `i<width>` for any other width from 1 to 65535, as in
`u24 3` or `i7 (-64)`. Each width and sign is a type of its own.
The floating types are `float 16`, `float 32`, `float 64` and
`float 128`; `f32` and `f64` are short names of the middle two. `fast f32`
is another type, and so is `fast` of each of the four, see the
[rules](rules.md).

An implicit input `{e : effect}` binds an effect variable, which a
function type in the same clause may name: `(f : a -> b / e)` and the
result `: b / e` or `: b / log, e`. The variable takes no argument. A
signature binds one for each unbound letter after a slash, as
[declarations.md](declarations.md) says. A row may hold several variables, the
states of several regions and several types of failure, as in
`/ log, state r, fail u8, fail u16, e`.

An expression is a name, a number, a string, an application, also with
[type arguments](declarations.md#higher-kinds) in braces, a pipeline
`x |> f a`, a sum, difference or product `a + b`, `a - b` or `a * b`, a
quotient `a / b` of floating numbers, a bit operation `a & b`, `(a | b)`,
`a ^ b` or `~a`, a shift `a << 3` or `a >> n`, a division
`div a 3`, `mod a 3`, `quot a 3` or `rem a 3` by one that is not zero or by
[an input](rules.md), an array `[7, 5, 12]`, its element `xs[i]`, its slice
`xs[a..b]`, or `mut xs[a..b]` for an exclusive one, a comparison
with `<`, `>`, `≤` or `≥`, a conjunction `a ∧ b`, a disjunction `a ∨ b`, a
negation `¬a`, the decision `decide_bool (a = b)`, `()`, a parenthesized
expression, a product `(a, b)` or `(a,)`, a sequence `(a; b)`, a clause value
such as `(| (h : ref handle) -> true)`, a future `future e`, `join (f, g)` or
`race (f, g)`, a task `fork f`, the postfix await `f.await`, the propagation
`e?` of a result, a field projection `p.name`, a match, a handler scope
`with h (e)` or a [layout query](layouts.md#layout-queries). An arm's pattern is a name
for what it matches, `_`, `none`, `true`, `false`, `some p` with a pattern `p` for the
payload, as in `some (some n)` or `some none`, `ok p` or `err p` for a result,
[`box p`](guards.md#the-pattern-of-a-box) for a box, `()` for unit,
a numeral such as `0xff` or `(-5)` for a subject of an integer type, a
constructor of a declared sum with a pattern for its payload, a pattern
`(p, q)` or `(p,)` for each component of a product, or a record pattern such as
`(width := w, height := _)`, and parentheses change none of them. A type may
follow a pattern, as in `(n : u32, _)`, and has to be the type there. Any arm
may have a guard, whose condition may also state an equality `x = y` or join
such statements with `∧`, `∨` and `¬`. The ASCII spellings `<=`, `>=`, `&&`,
`||` and `!` mean the same. A subject that is a `ref` or `mut` loan matches a
name, which binds the loan. Any other pattern looks
[through the loan](guards.md#patterns-through-a-loan), and a name
below it is a loan of its part, or the part itself where that copies.

[layouts.md](layouts.md) has the rules for explicit layouts and layout queries.

## Rules

[rules.md](rules.md) states what the checker asks of a unit, rule by rule,
and [declarations.md](declarations.md) what it asks of signatures, clauses,
type parameters, sums, records and overload sets. [Results](results.md),
[products](products.md), [arrays](arrays.md), [slices](slices.md),
[indexes](indices.md), [written usages](usages.md), [proofs as inputs](propositions.md),
[vectors](vectors.md), [arenas](regions.md), [atomic cells](atomics.md),
[named operators](operators.md) and
[values at build time](stages.md) have rules of their own.

### Bytes

`bytes "..."` is a value of the type `bytes`, which by
[chapter 14](../.x/spec/14-data.md#text-representations) may hold any octet.
It borrows the octets of the literal without an allocation. `\xHH` names one
octet, `\u{H}` the UTF-8 of a scalar, and `bytes raw "..."` keeps each byte.
`bytes` and `str` are different types, so neither passes for the other. A
local or declaration named `bytes` hides the word.

`bytes` is the type `slice u8`. So it copies as a loan does, a part
`xs[1..4]` of an `array u8 5` passes for it, and [slices](slices.md) say how a
program reads its length, an octet and a part. As the type of a result it may
hold a loan, like `str`: see [kept loans](loans.md).

Text cannot supply `bytes` or a loan of `bytes`. Write `bytes "abc"` for
literal octets or `str.bytes s` to borrow them. Interpolation in a `bytes`
literal, equality and patterns on `bytes` remain unsupported.
[TYP.BYTES](../.x/tests/types/text/bytes.lyr) and
[TYP.SLICE](../.x/tests/types/slice/lengths.lyr) show each decided case.

## Verdicts

The first verdict wins and carries the source offset where it arose.
A rejection names the violated rule. A recovered tree, a missing feature
or an exhausted limit is never a rejection, and neither is an internal error.

| Verdict | Detail |
| --- | --- |
| `rejected` | `effect`, `ownership`, `type`, `scope`, `coverage`, `positivity`, `literal`, `termination`, `ambiguous`, `productivity`, `region`, `decision`, `operator`, `stage`, `usage`, `storage` or `evidence` |
| `unsupported` | `tree`, `binder`, `recursion`, `clauses`, `pattern`, `expression`, `type`, `effects`, `sync`, `import`, `generic`, `visibility` or `region` |
| `limit` | `declarations`, `bindings`, `types`, `steps`, `depth`, `snapshots`, `nesting`, `solutions`, `resolutions`, `references`, `calls`, `candidates`, `checks` or `loans` |
| `internal` | `proof`: the two [replays](../audit/README.md) of a proof disagree, which is a bug in Lyren |

### Reasons

A verdict names a rule and a place, which is enough for a tool and too little for a
person. So the checker also notes why it came to the verdict: one of the reasons in
[refusals.lyr](refusals.lyr) and up to two types. `reject_because` takes the reason with
the rule, and a check that calls another one first, as `meets_expected` in
[unify.lyr](unify.lyr) does, notes it with `note_reason`. The first verdict keeps its
note, and a note about two types that disagree counts for the type rule alone.

The note travels in the checked image as one more row behind the checks, and the
settling filter notes its own reasons in the same way. Its request `W` prints the word
of the reason behind the line of `C`, then each type after a TAB:

```text
rejected type@39 expects	u32	string
```

A type without a spelling, or with one of more than 64 bytes, leaves its place empty.
For an index `xs[i]` that nothing proves these are the types of `xs` and `i`, and behind
`stated` it is the source of an equality. Where a type lacks a field, the names of those
that it has follow it with a space between them, as in `part	box	width depth`. When they
take more than 120 bytes, a number counts those left out. A field that the checker does
not read yet is not among them, since it is no rejection: see `hidden_part` in
[parts.lyr](parts.lyr). [reasons.lyr](reasons.lyr) writes the line and [the editor
filter](../lsp/reasons.lyr) puts it into words. The line of `C` stays as it is, so
nothing that compares verdicts depends on a reason. Without a note the message only
names the rule. To add a reason, give it a number and a word, in the order of the
numbers, and its sentence in the editor filter. The sentence has to be true wherever the
reason is noted: replay the rejected programs of the corpora and read it for each.

## Limits and cost

[limits.md](limits.md) lists the limits of the checker and what a check costs.

## Recursive groups

The group filter checks what
[recursive groups and productivity](../.x/spec/08-recursion.md) asks
of a unit after name resolution and before any type: it finds the
recursive groups, checks that each group of types is strictly positive
and decides whether each group of functions terminates or, when it
returns a stream, is productive. It checks the
[binding scopes](#binding-scopes) first, and a unit goes on to the
checker only once the filter accepts it. [recursion.md](recursion.md)
describes its files, rules, verdicts and limits.

### Binding scopes

Every module binding has a scope, `self` when it has none, as [binding
visibility](../.x/spec/18-interfaces.md#binding-visibility) describes. Only `{pub}`
lets another [module](modules.md) of the unit import a name. Within a module a scope
changes no lookup, but a public binding's interface must be valid throughout its
audience: a name there of a declaration bound without `{pub}` is rejected for `scope`
at that name. A constructor is public with its sum. A body may call private helpers, and
no filter reads it for that. A public set whose input names a private head, which
[exported overloads](../.x/spec/42-inference.md#interface-and-editing) rejects, is one
such error.

| Public binding | Its interface |
| --- | --- |
| `let {pub} f : t := ...` | The written type `t`. |
| `let {pub} f := \| (x : a) : r -> ...` | Each clause's input types and result annotation. |
| `let {pub} distance := meters` | A transparent alias is the type it names, all of it. |
| `let {pub} f := g`, `\| (x : a) -> ...` or `: r -> ...` without a row | What the source leaves out is inferred. |

The group filter reads what the source writes. [Public
inference](../.x/spec/42-inference.md#producer-owned-public-inference) lets a binding
leave out its type or a part of it, so [exposed.lyr](exposed.lyr) reads the inferred
types once the unit is checked. A private type there, a private failure or a private
operation in a row is rejected for `scope` at the name of the binding. A function may
catch a private failure and fail with a public type.

Scope words are contextual, so a declaration named `pub` leaves `{pub}` the public
scope. Each of these stops as unsupported `visibility`, never as a rejection:

- a scope other than `self` and `pub`, as `{package}` or `{super}`, whose audience is
  more than one module, and `{pub}` before an import or anything but a name;
- an inferred type with a private refinement, which may stand for its carrier and
  its predicate, or with a part that nothing fixes, as in `let {pub} v := none`;
- a binder inside a type, as `(n : u32) -> array u8 n`, whose name may
  shadow a declaration for the rest of the type;
- a private name inside a public sum, record or nominal type, or in what `layout` and
  `refine` make a type of, which may seal what it holds.

The [inference replay](../../tests/compiler/inference/README.md) shows each case.

## Modules

A unit can join modules, which headers close and imports open to each other.
[modules.md](modules.md) says which names an import gives and how the parse filter links
them.

## Not yet

Effect rows of several variables, recursion without [written
types](recursion.md#without-a-signature), sums and
records over a [constructor](declarations.md#higher-kinds), type parameters of
several clauses without a pattern, of clause values and of values other than
functions, copy and drop obligations on a parameter, the group filter's
certificates in the checker, `cell.get` and `cell.replace` of contents that may
hold a loan or a function, the obligation `sync`, written future types, a kept `attempt` of several failure types, handler values outside
a scope, a task in any value but a product, the regions of providers,
`let _ := with defer e;`, randomness, usage annotations, linear values in parts, captures and awaits, [destructors](declarations.md#destructors),
updates of [products with labels](products.md) that no
record declares, positional and spread record arguments, a move out of a
local while another field of it is lent, the leading-dot projection function `.name`, labeled or
`lazy` payloads, a record with parameters that holds one of its
own type, a loan or a cell by its declaration, selections inside an import list,
a selected name in a pattern that is no constructor, scopes beyond one module
and on local bindings, abstract types with default evidence, a constructor set
used as a value, candidates that split after their first input, clauses by
pattern without a signature or as an argument, numeral patterns of a `fin`, a
floating type or a loan, an index that a build computes and joining effects
inside a group's result are missing, although the parser reads several of them.
Outside a comparison and a hole a numeral whose type nothing fixes is a `u32`,
where full Lyren keeps an exact integer, and all uses of a local share its type,
where full Lyren may generalize it, see [open numerals](rules.md). Nor do arms
join their types: after an arm of a pure function one that logs is rejected
where full Lyren would give the match the type that may log. The loans that
values keep are followed inside one clause. Each is a loan of a whole name, or
of some of its elements, and not of a field in it, and a call's result keeps
loans by its type alone, see [kept loans](loans.md), which lists the uses that
are unsupported. [Refinements](refinements.md) of anything but integers are missing
too. A clause value that owns a future and never runs still ends
that future's loan unchecked. The checker never runs a program. The [reference
evaluator](../interpret/), which runs what the checker accepted, cannot run
every pointer operation. The [guard
replay](../../tests/compiler/guards/README.md), the [construction
replay](../../tests/compiler/defaults/README.md), the [judgment
replay](../../tests/compiler/judgments/README.md) and the [destruction
replay](../../tests/compiler/destruction/README.md) use both. The [inference
replay](../../tests/compiler/inference/README.md) checks overload sets and
binding scopes with the group filter and the checker and runs two of its cases.
