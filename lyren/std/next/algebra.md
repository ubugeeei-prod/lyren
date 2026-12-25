# Monoids

[algebra.lyr](algebra.lyr) is `env.std.algebra` and follows [cmp.lyr](README.md#orders).

A monoid is a way to make one value of two, with a value to start from. `gather` uses it
to make one value of all items of a collection. The caller names the monoid, and two of
them give two answers in one pass:

```text
$ cat season.lyr
let env.std.algebra.(gather, largest, monoid, pairs, sum)
let env.std.cmp.(by, ordering, reversed, texts, then, words)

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
    team |> gather fold answers look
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

let list :=
  | a -> (
    | nil
    | cons (a, list a)
  )

let fold : (a -> b -> b / e) -> b -> list a -> b / e :=
  | _ last nil               -> last
  | step last (cons (x, xs)) -> step x (fold step last xs)
$ lyren exec --next lyren/std/next/{cmp,algebra}.lyr season.lyr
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
  order of the items. `fold` is the one of the collection, so `gather` needs no type of
  list. Its effects are those of `f`.
- A program makes its own monoid with `monoid (empty := .., combine := ..)`. Its laws are
  that `empty ()` changes nothing on either side and that the grouping of three values
  does not matter. `starts`, `ends` and `regroups` give both sides of each one.
- A `none` in a product stands for a number that is too large, so `0` times `none` is
  `some 0`. Otherwise `0`, `65536` and `65536` would give two answers in two groupings.
- `pairs` and `reversed` read their monoids. One that a function makes needs a name first,
  as `best` above.
- A monoid of texts is missing. Joining two texts allocates, and a record cannot say yet
  that its functions do. Native code has no record of functions yet, so these programs
  run in the evaluator.

[answers.lyr](../../../tests/next/algebra/answers.lyr) gathers lists with each of them,
and Python's `sum`, `prod`, `all`, `any`, `min` and `max` give the same lines. Four
[more programs](../../../tests/next/algebra/) try the laws on all triples of three values,
and [one](../../../tests/next/algebra/mixed.lyr) that mixes two answers is rejected.
