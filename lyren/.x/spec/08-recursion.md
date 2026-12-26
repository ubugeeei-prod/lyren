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
The prelude gives one to the parameter of `option`, `box` and `vector`, to both
parameters of `result` and to the element type of `array`, whose values own
what they hold of it, and to that of `future` and `lazy`, whose values
compute it. `ref`, `mut`, `cell` and the pointer types have none.

## Inductive computation

Track strict subterms introduced by positive constructor decomposition.
Aliases preserve that relation. Rebuilding a same-sized value, following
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
let factorial : u64 -> u64 :=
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
* A vector or slice length is stable through shared or exclusive access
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
