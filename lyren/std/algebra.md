# Monoids

[algebra.lyr](algebra.lyr) is `env.std.algebra` and follows [cmp.lyr](modules.md#orders).

A monoid is a way to make one value of two, with a value to start from. `gather` uses it
to make one value of all items of a collection. The caller names the monoid, and two of
them give two answers in one pass:

```text
$ cat season.lyr
let env.core.(
  mem.(alloc, ref),
  num.(u32),
  option.(option, some),
  text.(str, string),
)
let env.std.(
  algebra.(gather, largest, monoid, pairs, sum),
  cmp.(by, ordering, reversed, texts, then, words),
  list,
  list.(cons, nil),
)

let player := (
  name  : string,
  score : u32,
)

let main :=
  | () -> (
    let best    := largest rank;
    let answers := pairs sum best;
    let ada     := player (name := "Ada", score := 90);
    let bob     := player (name := "Bob", score := 72);
    let grace   := player (name := "Grace", score := 90);
    let team    := cons (ada, cons (bob, cons (grace, nil)));
    team |> gather list.fold answers look
  )

// The score for the sum, and the player for the best one.
let look : player -> (option u32, option player) :=
  | p -> (some p.score, some p)

let rank : ref player -> ref player -> ordering :=
  | x y -> (words |> by score |> then (texts |> reversed |> by name)) x y

let score : ref player -> u32 :=
  | p -> p.score

let name : ref player -> str :=
  | p -> string.view p.name
$ lyr run --interpret season.lyr
value (some 252, some (player (name "Ada", score 90)))
```

| Monoid | `combine` | `empty ()` |
| --- | --- | --- |
| `sum`, `product` | Adds or multiplies two `option u32`, `none` if the answer is too large | `some 0`, `some 1` |
| `all`, `any` | `∧` and `∨` | `true`, `false` |
| `smallest order`, `largest order` | The one of two values that comes first or last, or the only one | `none` |
| `orders ()` | The first order, and the second for equal values | All values are equal |
| `reversed m` | That of `m` with its inputs exchanged | That of `m` |
| `pairs m n` | The first parts with `m` and the second ones with `n` | A pair of both |

- `gather fold m f items` turns each item into a value with `f` and combines them in the
  order of the items. `fold` is the one of the collection, as `list.fold`, so any type
  that a program can fold will do. The effects are those of `f`, the first item first.
- A program makes its own monoid with `monoid (empty := .., combine := ..)`. Its laws are
  that `empty ()` changes nothing on either side and that the grouping of three values
  does not matter. `starts`, `ends` and `regroups` give both sides of each one.
- A `none` in a product stands for a number that is too large, so `0` times `none` is
  `some 0`. Otherwise `0`, `65536` and `65536` would give two answers in two groupings.
- `pairs` and `reversed` read their monoids. One that a function makes needs a name first,
  as `best` above.
- A monoid of texts is missing. Joining two texts allocates, and a record cannot say yet
  that its functions do. Native code supports records that hold functions, but not the
  partial application in `reversed`: `swapped m.combine` reads a function from an input
  record and stores the resulting closure in the returned record. It runs in the
  evaluator; see [the generator's stored-function limits](../generate/stored.md#not-yet)
  and [#232](https://github.com/lyren-lang/lyren/issues/232).

[answers.lyr](../../tests/stdlib/algebra/answers.lyr) gathers lists with each of them,
and Python's `sum`, `prod`, `all`, `any`, `min` and `max` give the same lines. Four
[more programs](../../tests/stdlib/algebra/) try the laws on all triples of three values,
and [one](../../tests/stdlib/algebra/mixed.lyr) that mixes two answers is rejected.
