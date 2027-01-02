# Examples

Small programs to read and to change. Run the commands from the repository
root with a driver packed from this revision.

## Bootstrap language

The compiler and its tools are written in [S0](../../.x/spec/s0/README.md).
`lyr run FILE.lyr < /dev/null` runs an example. Both write the letter A.

| Example | What it shows |
| --- | --- |
| [example](example.lyr) | A function with one clause for each value of a `bool` |
| [tree](tree.lyr) | A recursive sum, a fold over it and two branches that share a subtree |

## Lyren

`lyr run FILE.lyr` compiles a [full-dialect](../../build/commands.md) file and
runs the native program. Use `lyr run --interpret FILE.lyr` for the
[reference evaluator](../../interpret/README.md). In these examples the
last line shows the value of `main`. Each file of the same name in [reject](next/reject/) makes
one mistake, and `lyr check` says where.

```sh
lyr run lyren/compiler/examples/next/frames.lyr
lyr run --interpret lyren/compiler/examples/next/tasks.lyr
lyr check lyren/compiler/examples/next/reject/tasks.lyr
```

| Example | What it shows | Rejected twin |
| --- | --- | --- |
| [steps](next/steps.lyr) | Steps below each other, and a function with one clause for each case | [A case that no clause takes](next/reject/steps.lyr) |
| [functions](next/functions.lyr) | Functions for every type, functions as values and a pipeline | |
| [failures](next/failures.lyr) | A failure in the type of a function, and `attempt` | [A failure that the type leaves out](next/reject/failures.lyr) |
| [effects](next/effects.lyr) | A question that a function leaves to its caller, and a handler that answers it | [A type that leaves the question out](next/reject/effects.lyr) |
| [owners](next/owners.lyr) | A record that is lent twice and then handed over | [A record that is used after it moved](next/reject/owners.lyr) |
| [frames](next/frames.lyr) | A length read from bytes that the caller lends | [A second byte that nothing proves](next/reject/frames.lyr) |
| [arrays](next/arrays.lyr) | An index that a guard or a mask proves | [An index that nothing proves](next/reject/arrays.lyr) |
| [tasks](next/tasks.lyr) | Two tasks in a scope | [A task that would outlive its scope](next/reject/tasks.lyr) |
| [tables](next/tables.lyr) | A table that the compiler computes | |
| [arenas](next/arenas.lyr) | Storage from a named arena | [A box that would outlive its arena](next/reject/arenas.lyr) |

`lyr build FILE.lyr` builds the program without running it. The
[transcript](next/transcript.txt) holds each command with its exact output. [Everyday
programs](../../.x/tests/evaluation/programs/) show what the dialect still lacks.

[An HTTP server](http/README.md) is a larger program in several files, with a list of
what the language still lacks for it.

## Dependent checker

`lyr check --dependent FILE` checks the types and proofs of a file without
running it. It prints nothing when all of them hold. Each file starts with a
short explanation. The file of the same name in [reject](dependent/reject/)
makes one mistake, and the checker names the type that it expected:

```sh
lyr check --dependent lyren/compiler/examples/dependent/levels.lyr
lyr check --dependent lyren/compiler/examples/dependent/reject/levels.lyr
```

| Example | What it shows | Rejected twin |
| --- | --- | --- |
| [levels](dependent/levels.lyr) | One function that takes values and types | [`type 0` in `type 0`](dependent/reject/levels.lyr) |
| [constructors](dependent/constructors.lyr) | One function that joins the maps of two type constructors | [A map over `u32`](dependent/reject/constructors.lyr) |
| [ranks](dependent/ranks.lyr) | A polymorphic input that is used at two types | [An input for words only](dependent/reject/ranks.lyr) |
| [pairs](dependent/pairs.lyr) | A packet whose header gives the type of its body | [A body that is too short](dependent/reject/pairs.lyr) |
| [logic](dependent/logic.lyr) | Statements as types, with "and", "or", "if" and "some" | [A number that is not its own double](dependent/reject/logic.lyr) |
| [sums](dependent/sums.lyr) | A law for every number, by induction | [A law that is false for zero](dependent/reject/sums.lyr) |
| [paths](dependent/paths.lyr) | Symmetry, transitivity, congruence and transport as functions | [A value that does not go along its path](dependent/reject/paths.lyr) |
| [functions](dependent/functions.lyr) | Two functions with the same results are equal | [`refl` in place of that path](dependent/reject/functions.lyr) |
| [constant](dependent/constant.lyr) | A path that stays at one point equals `refl`, by an induction that computes | [`refl` in place of that proof](dependent/reject/constant.lyr) |
| [compose](dependent/compose.lyr) | One path after the other, computed for functions, and a number that moves over both | [A path followed by one that stays](dependent/reject/compose.lyr) |
| [circle](dependent/circle.lyr) | A type with a path of its own, a map that runs around it the other way, and a truncation | [`refl` in place of the path](dependent/reject/circle.lyr) |
| [equivalence](dependent/equivalence.lyr) | Two types with a map and its inverse between them are equal, and so are their function types | [A map that misses an element](dependent/reject/equivalence.lyr) |
| [elements](dependent/elements.lyr) | Paths over such a path of types, from an element of one type to its image in the other one | [An element that leads to itself](dependent/reject/elements.lyr) |
| [carry](dependent/carry.lyr) | Values, a function and a law about it move from one type to an equal one | [A value that comes to the wrong element](dependent/reject/carry.lyr) |
| [joined](dependent/joined.lyr) | A value and a function move along two paths between types, one after the other | [A value that stops after the first path](dependent/reject/joined.lyr) |
| [vectors](dependent/vectors.lyr) | A list whose type says how long it is | [An empty list where a value is needed](dependent/reject/vectors.lyr) |
| [append](dependent/append.lyr) | A list append and the law of its length | [An append that drops words](dependent/reject/append.lyr) |
| [insert](dependent/insert.lyr) | An insert into an ordered list, for every order | [The two cases of the comparison swapped](dependent/reject/insert.lyr) |
| [numbers](dependent/numbers.lyr) | Laws of sums and products by counting, one by induction, and lists whose lengths add up | [A length that is multiplied](dependent/reject/numbers.lyr) |
| [search](dependent/search.lyr) | Laws of lists by [`simp`](../dependent/search.md#rewriting) and of a range by [`omega`](../dependent/search.md#numbers) | [A goal that needs a rule without a name](dependent/reject/search.lyr) |
| [grind](dependent/grind.lyr) | A law of groups, one of the least of three numbers and one of members of lists, each by [`grind`](../dependent/search.md#classes-lemmas-and-cases) | [The same law of groups without one of its assumptions](dependent/reject/grind.lyr) |
| [clauses](dependent/clauses.lyr) | Lists and vectors by [clauses with patterns](../dependent/matches.md), and proofs that call themselves | [A vector that no clause takes](dependent/reject/clauses.lyr) |
| [incremental](dependent/incremental.lyr) | Updating a cached count after one row changes gives the same answer as counting every row again | [Subtracting one while a witness remains](dependent/reject/incremental.lyr) |
| [grid](dependent/grid.lyr) | Reads of a grid that cannot go past the end, with proofs that leave no code | [A row that starts in the wrong place](dependent/reject/grid.lyr) |
| [bounds](dependent/bounds.lyr) | A small library of laws about an order, each one [opaque](../dependent/README.md#opaque-definitions) | [A look into an opaque proof](dependent/reject/bounds.lyr) |

A line such as `let same : twice swap grid = grid := refl` is a test. The
checker computes both sides and accepts `refl` only when they agree.

In [incremental](dependent/incremental.lyr), a row holds the number of witnesses
for one rule. With counts 2, 1 and 0, two rules have evidence. Removing one
witness from the first rule leaves two rules covered. Removing the only witness
from the second instead leaves one. Giving the third rule its first witness
brings the original count to three. The proof assumes a correct initial count
and covers any replacement in any finite table. The
[report](../../../.x/coverage.md#rules-and-their-evidence) also distinguishes
stages and sides, which this example leaves out. The
[tally proofs](../../../tests/dependent/tally/README.md) add them.

The [transcript](dependent/transcript.txt) holds each command with its exact
output, and the [tests of the command line](../../build/tests/README.md) replay
it. The guide to the [dependent checker](../dependent/README.md) explains the
rules, with pages for [pairs](../dependent/pairs.md), [sums](../dependent/sums.md),
[numbers](../dependent/numbers.md) and [paths](../dependent/paths.md). [Another
page](../dependent/polymorphism.md) shows what a compiled program keeps of functions
like the first three.
