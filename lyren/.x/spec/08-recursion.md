# Recursive groups and productivity

[07 · Construction and derived defaults](07-defaults.md) · [Contents](README.md) · [09 · Elaboration, computation and proof](09-types.md)

Check recursive dependencies as strongly connected components after name
resolution. Record dependencies through transparent aliases and elaborated
implicit arguments. A storage indirection guarantees neither positivity
nor termination. No runtime effect handler may turn divergent code into
kernel computation.

## Inductive declarations

For each constructor, strip its outer telescope and check each field type
for strict positivity in the entire group. Require the result to be the
declared family with its parameters preserved. Indices may refine the
result but must not hide another occurrence of the recursive family.
A direct recursive field or a product of positive fields is admissible.
Under a function type require the domain free of the group and recursively
check the codomain. Double negation does not repair a negative occurrence.
Reject recursive occurrences in opaque or unknown type constructors unless
the parameter has a checked strict-positivity summary. Ordinary covariance
does not establish that summary. Verify summaries at the defining origin.
The prelude gives one to the parameter of `option`, `box` and `vec`, to both
parameters of `result` and to the element type of `array`, whose values own
what they hold of it, and to that of `future` and `lazy`, whose values
compute it. `ref`, `mut`, `cell` and the pointer types have none.

## Nested types

A field can have the group in a parameter of an older inductive type, as the list of
trees in `node (list (tree a))`. The summary of that parameter comes from the
constructors of the older type. Put the field's argument in place of the parameter and
check each of them as a constructor of the group. One failure refuses the field, so a
parameter to the left of an arrow, a function parameter and an abstract type are no
place for the group. Two negative occurrences do not cancel out.

The group must have its own parameters inside the nested type as well. An index of the
older type cannot mention the group. In a parameter the group stands as a type alone, so
a nested type mentions no constructor of the group. A nested type is part of the group
for recursion, so an induction can have a motive for it and a call into its elements
descends.

An implementation may translate the declaration to a group with a further type for each
nested one. Constructors, motives and methods keep the types of the source. The
translation needs checked functions between a nested type and its stand-in, and checked
proofs that these are inverse to each other. It adds no reduction to the kernel. A
nested type that a stage cannot translate is refused, not taken for a regular one.

The [nested inductive design](48-mathematical-foundations.md#nested-inductive-types)
records the target support and proof obligations for elaborating regular
nested declarations into checked mutually inductive families.

The [dependent checker](../../compiler/dependent/sums.md#nested-types) does this for its
[declared sums](12-kernel.md#declared-sums). It declares one more sum s of the group for
each nested type and gives the kernel terms over that:

```text
let list := | (a : type u) : type u -> ( | nil | cons (a, list a) )
let tree := | (a : type u) : type u -> ( | leaf a | node (list (tree a)) )

s a          : type u,  with  nil' : s a  and  cons' : (tree a, s a) -> s a
node         : list (tree a) -> tree a
node xs      = node' (to xs)
to, back     : list (tree a) -> s a,  s a -> list (tree a)
law xs       : back (to xs) = xs
law' y       : to (back y) = y
elim (p, q)  : ∀ (l : ∀ (x : a) -> p (leaf x)) (n : m) (e : q nil) (c : k) -> r
m            : ∀ (xs : list (tree a)) -> q xs -> p (node xs)
k            : ∀ (x : (tree a, list (tree a))) -> p x.0 -> q x.1 -> q (cons x)
r            : (∀ (t : tree a) -> p t, ∀ (xs : list (tree a)) -> q xs)
```

- The kernel checks s with its group, and to, back and both laws as ordinary inductions.
  No source can name s, node' or these functions.
- The types of node, of the motives and of the methods are those of the source.
- A motive can be about a nested type at the parameters of the group. Its methods
  are those of the constructors of the older sum. The nested types contribute
  their methods in the order of their first occurrences. In each family,
  place the remaining families after its methods unless a path builds a
  nested point at an end. Then insert them just before the first such path.
  Apply the same rule within each inserted family. A component gives no
  hypothesis when its family has no motive.
- `elim (p, q) l n e c` at a constructor of closed lists is its method at the source's
  arguments and at the inductions over the components. At `node xs` and `cons (t, xs)`
  with a variable xs the same holds by conversion if the motives do not depend on their
  elements. Else the value comes back along `law xs`, which is no conversion.
- With `kids : tree a -> list (tree a)` and `kids (node xs) := xs`, `kids (node xs)` is
  `back (to xs)`. So for a variable xs `kids (node xs) = xs` needs an induction like law.
- The older sum may itself have nested types. For example, a constructor of
  `grove` can take a `tree grove`. Check strict positivity through every older sum.
  The induction can have motives for `grove`, `tree grove` and `list (tree grove)`
  in any order. If a constructor also takes a `list (tree grove)` directly, both
  uses share one motive and one set of methods, in the place of the first use.
  A dependent result comes back along the inverse laws of each translation.
  See the [examples with two and three layers](../tests/evidence/sums/layers.lyr).
- An older sum can have [paths](12-kernel.md#sums-with-paths) in the sum itself.
  Each end is an input, a projection of one or an earlier point of that sum.
  A field that needs translation can be an input, a projection, a pair formed
  component by component, another earlier point of the same sum or a point
  of an unindexed nested type. Its type after translation must match the field
  of the copy. Other fields can stay unchanged.
- For example, a `tree a` can have `loop : node nil = leaf`. When `grove` takes
  a `tree grove`, the list methods still precede the method for `loop`. Its first
  end uses the written `nil` and the result for `nil` in the list motive.
  The same rule applies to a list built on a variable tail. See
  [paths in a copied tree](../tests/evidence/sums/copied_ends.lyr).
- The maps take a path to the corresponding path, point by point. Their inverse
  laws agree at each end with the law for the input or the earlier point.
  In an induction, use the hypothesis for an input and the method for a point.
  In `pair (x, y) = pair (y, x)` the second method application takes the
  hypotheses for `y` and then `x`, even when their types agree.
  See [suspension and truncation](../tests/evidence/sums/nested_paths.lyr)
  and [paths that exchange fields](../tests/evidence/sums/nested_ends.lyr).
- At `up (up x)`, if `lift` is the method for `up` and `r` the hypothesis
  for `x`, induction gives `lift (up x) (lift x r)`. The inner point supplies
  its own inverse law for that field of the outer point. See
  [points applied to points](../tests/evidence/sums/composed_ends.lyr).
- A path in the group being declared can use the same forms of fields at an
  earlier point. In `loop {xs : list tree} : node xs = leaf`, the two occurrences
  of `xs` get the same translation. With a motive for the list the induction
  starts at the method for `node` applied to `xs` and its hypothesis. The method
  in the group transports this result along the inverse law for the list.
  See [paths through a nested input](../tests/evidence/sums/payload_paths.lyr).
- A path of the new group can also build a value of an unindexed nested type
  from earlier points, inputs and their projections.
  For `leaf`, `node`, `loop : node nil = leaf`, the methods of `elim (p, q)`
  are for `leaf`, `node`, `nil`, `cons`, then `loop`. Given methods `l`, `n`,
  `e`, `c` for the four points, the path method starts at `n nil e`. At
  `node (cons (leaf, nil))` it starts at `n (cons (leaf, nil)) (c (leaf, nil) l e)`.
  See [nested points at path ends](../tests/evidence/sums/fresh_ends.lyr).
- At `node (cons (leaf, xs))`, use the hypothesis `h : q xs` in the result
  `n (cons (leaf, xs)) (c (leaf, xs) l h)`. The inverse law for this list
  uses the step for `xs`. At `node (cons (node xs, xs))`, the two uses of
  `xs` supply `n xs h` and `h` to `c`. See
  [lists with variable tails](../tests/evidence/sums/tail_ends.lyr).
- The older sum can have a [square](12-kernel.md#sums-with-paths)
  `flat {x y : t} {p q : x = y} : p = q`. Both maps act on the two paths
  point by point. With a motive for the nested type, the method takes
  each of `x`, `y`, `p`, `q` followed by its hypothesis. Its result runs
  from the hypothesis for `p` to that for `q` over the rows of the square.
  With no such motive there is no method for the square. See
  [squares in a copy](../tests/evidence/sums/copied_squares.lyr).
- Refused with E58: the group in an index or at other parameters, a nested type that
  mentions a constructor of the group or an input of its own constructor, one that a later
  input mentions, and other path constructors in the older sum.

## Inductive computation

Track strict subterms introduced by positive constructor decomposition.
Aliases preserve that relation. So does a capture of a
[text pattern](14-data.md#evidence-and-cost): it is strictly smaller than its
subject if any fixed piece of the pattern is nonempty, and equal to it if the
pattern is one hole. The result of an extractor in a hole has no relation.
Rebuilding a same-sized value, following
an arbitrary pointer or applying an unproved view does not establish it.
Compose argument relations across mutual calls. For the structural
fragment use size-change termination. Every idempotent self-call relation
in the finite composition closure must have a strictly descending diagonal
on a well-founded argument. Include every possible callee. An unknown
higher-order recursive escape needs a separate checked termination
argument. A checked well-founded proof may justify other total recursion.

If certification fails, a runtime definition may carry diverge where
allowed. It cannot reduce during conversion or discharge a proof goal.
Reject a requested total signature that cannot be justified. A tail call
and a finite stack estimate are independent of termination.

For a runtime call check [depth and effects](31-cost.md#depth-and-effects)
separately. Descent through a tree proves termination but leaves its height
open. A height index with a checked ceiling can bound the same traversal.
Conversely, verified frame reuse can bound an infinite loop. A kernel
reduction never requests a runtime stack failure.

The dependent checker takes [a part of this rule](12-kernel.md#clauses-with-patterns):
each call has a hypothesis of an induction. It refuses inputs that change places
and mutual recursion (`E75`, `E32`).

## Recursion on numbers

A call may also bring a number closer to a bound. Take an input `n` of an
integer type and a bound that every call of the loop leaves as it is, which
is a numeral, an input that the calls pass on unchanged or the length of such an
input, as `slice.len xs` or `str.len s`. The distance between the two is a
well-founded argument. These arguments in the place of
`n` make it smaller, where the path to the call proves the condition:

| Argument | Condition | Bound |
| --- | --- | --- |
| `n - k` for a numeral `k` above 0 | `b + k ≤ n` | `b` |
| `n + k` for a numeral `k` above 0 | `n < b`, and `n + k` does not wrap | `b` |
| `div n k` for a numeral `k` above 1 | `0 < n` | 0 |
| `n >> k` for a numeral `k` above 0 | `0 < n` | 0 |
| `rem m n` or `mod m n` for any `m` | `0 < n` | 0 |

```lyren
let env.core.(
  effect.(fail),
  failure.(stack_full),
  num.(u32, u64),
)

let factorial : u64 -> u64 / fail stack_full :=
  | 0 -> 1
  | n -> n * factorial (n - 1)

let sum : u32 -> u32 -> u32 :=
  | i total when i < 101 -> sum (i + 1) (total + i)
  | _ total              -> total
```

The first clause of factorial takes 0, so the second proves `1 ≤ n`. In sum
the guard proves `i < 101`, and no `u32` below another one wraps when it
grows by 1. The same facts count as for [a division](16-division.md): clauses
that took a numeral, a guard that holds and what a failed guard leaves. A possibly replaced
slice supplies no stable bound. See [stable projections](#stable-projections). Without
the fact the call has no relation, since `n - 1` at 0 is the largest number of
an unsigned type.

The multiplication in `factorial` waits for the recursive result. The type
alone permits up to 2^64 − 1 such transfers. The example allows the
[capacity check](31-cost.md#logical-stack-charges) to fail. The
[termination case](../tests/types/recursion/numbers.lyr) TYP.REC.251 asks
only about descent. [MEM.RES.051](../tests/ownership/resources/depth.lyr)
also asks whether a closed pure row suffices to run it.

A distance takes part in size-change termination like any other argument. A
number that is read again through a loan or a cell gives no relation, since a
write may lie between the reads. A function that no rule certifies still runs
with `diverge` in its type. See the
[everyday programs](../tests/evaluation/programs/numbers.lyr) on numbers.

### Stable projections

Track a measure from entry to each recursive edge, including work before
the guard, argument evaluation, aliases and earlier calls on that path.
A field path and a reborrow identify their original place. Forget a fact
on any path that may invalidate it. At a join retain only common facts.

* A positive constructor part reached through an exclusive loan is
  strictly smaller at decomposition. A write to it or an ancestor, or
  an exclusive escape that may rebuild it, kills that relation. Passing
  the part to this recursive call checks descent before transferring
  the loan. Reusing it after an earlier such call needs fresh evidence.
* A vec or slice length is stable through shared or exclusive access
  when the same path reaches the next entry and no operation may change
  that length. Element writes and writes to disjoint fields preserve it.
  Replacement, push, pop, swap of the owner or an unknown exclusive call
  on an overlapping place kill it. A checked preservation summary can
  discharge this obligation. Rechecking a guard after growth alone does
  not bound growth across calls.

A missing edge fact is unknown. Keep the ordinary size-change test on
the whole recursive group. A different decreasing argument can suffice.

## Productive observations

For coinductive streams, allow recursive calls only under a delayed
recursive field of a checked coinductive constructor. Count only a delay
that survives until the next external observation. An immediately forced
thunk contributes no guard. A strict constructor or an ordinary lazy
parameter alone is insufficient. Admit mutual groups only when deleting
the certified guarded edges leaves no cycle. Each next observation must
perform terminating work before yielding the constructor. Inspect helper
bodies or require checked productivity summaries. Reject unknown guards.

Unfold a productive definition only for a demanded observation. Never
normalize an entire infinite stream or assume equality of streams from
a finite prefix. Runtime streams with effects keep those effects and
cleanup duties. This rule grants no general corecursive reduction under
paths or arbitrary higher constructors.

[Cases](../tests/types/recursion/) are independent judgments. Arrows in field
examples denote function types inside a field. Check the complete group,
not a single favored definition. [Suite 43](../../../tests/compiler/recursion/)
checks them with the group filter and records each one that is unsupported.
