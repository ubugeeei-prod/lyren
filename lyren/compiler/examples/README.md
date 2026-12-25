# Examples

Small programs to read and to change. Run the commands from the repository
root with a driver packed from this revision.

## Bootstrap language

The compiler and its tools are written in [S0](../../.x/spec/s0/README.md).
`lyren exec FILE < /dev/null` runs an example. Both write the letter A.

| Example | What it shows |
| --- | --- |
| [example](example.lyr) | A function with one clause for each value of a `bool` |
| [tree](tree.lyr) | A recursive sum, a fold over it and two branches that share a subtree |

## Dependent checker

`lyren check --dependent FILE` checks the types and proofs of a file without
running it. It prints nothing when all of them hold. Each file starts with a
short explanation. The file of the same name in [reject](dependent/reject/)
makes one mistake, and the checker names the type that it expected:

```sh
lyren check --dependent lyren/compiler/examples/dependent/levels.lyr
lyren check --dependent lyren/compiler/examples/dependent/reject/levels.lyr
```

| Example | What it shows | Rejected twin |
| --- | --- | --- |
| [levels](dependent/levels.lyr) | One function that takes values and types | [`type 0` in `type 0`](dependent/reject/levels.lyr) |
| [constructors](dependent/constructors.lyr) | One function that joins the maps of two type constructors | [A map over `u32`](dependent/reject/constructors.lyr) |
| [ranks](dependent/ranks.lyr) | A polymorphic input that is used at two types | [An input for words only](dependent/reject/ranks.lyr) |
| [pairs](dependent/pairs.lyr) | A packet whose header gives the type of its body | [A body that is too short](dependent/reject/pairs.lyr) |
| [sums](dependent/sums.lyr) | A law for every number, by induction | [A law that is false for zero](dependent/reject/sums.lyr) |
| [paths](dependent/paths.lyr) | Symmetry, transitivity, congruence and transport as functions | [A value that does not go along its path](dependent/reject/paths.lyr) |
| [functions](dependent/functions.lyr) | Two functions with the same results are equal | [`refl` in place of that path](dependent/reject/functions.lyr) |
| [vectors](dependent/vectors.lyr) | A list whose type says how long it is | [An empty list where a value is needed](dependent/reject/vectors.lyr) |
| [append](dependent/append.lyr) | A list append and the law of its length | [An append that drops words](dependent/reject/append.lyr) |
| [insert](dependent/insert.lyr) | An insert into an ordered list, for every order | [The two cases of the comparison swapped](dependent/reject/insert.lyr) |

A line such as `let same : twice swap grid = grid := refl` is a test. The
checker computes both sides and accepts `refl` only when they agree.

The [transcript](dependent/transcript.txt) holds each command with its exact
output, and the [tests of the command line](../../build/tests/README.md) replay
it. The guide to the [dependent checker](../dependent/README.md) explains the
rules, with pages for [pairs](../dependent/pairs.md), [sums](../dependent/sums.md)
and [paths](../dependent/paths.md). [Another page](../dependent/polymorphism.md)
shows what a compiled program keeps of functions like the first three.
