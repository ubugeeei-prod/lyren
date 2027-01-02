# Proofs by `omega`, `simp` and `grind`

[The checker](README.md) finds three kinds of proofs itself. [omega](omega.lyr) proves
facts about natural numbers, [simp](simp.lyr) rewrites a goal by equalities that the
program names, and [grind](grind.lyr) puts together what is in scope: equal terms, lemmas,
cases and numbers. [The specification](../../.x/spec/12-kernel.md#search-by-omega-simp-and-grind)
has the rules. Examples prove [laws of lists](../examples/dependent/search.lyr) with the
first two and [laws of groups, orders and members](../examples/dependent/grind.lyr) with
the third. The cases [PRF.OMEGA](../../.x/tests/evidence/search/omega.lyr),
[PRF.SIMP](../../.x/tests/evidence/search/simp.lyr) and
[PRF.GRIND](../../.x/tests/evidence/search/grind.lyr) show what each one proves and refuses.

```lyren
let env.core.(num.(nat), proof.(grind, omega, simp))

let index : ∀ (i n : nat) -> 2 * i + 1 < 2 * n -> i < n := omega

let same :
  ∀ (f g : nat -> nat) ->
    (∀ (x : nat) -> f x = g x) -> ∀ (x : nat) -> f (f x) = g (g x) :=
  | f g h x -> simp (h)

let inverse :
  ∀ (f g : nat -> nat) ->
    (∀ (x : nat) -> g (f x) = x) -> ∀ (x y : nat) -> f x = f y -> x = y := grind
```

They stand where a proof is expected, so the goal must be known there (`E36` otherwise).
They write a term of the core language, and the kernel checks it like a written one. So
none is part of what one has to [trust](trusted.md), and an error in them can only
refuse a true goal. Lean has tactics with the same names. These here are smaller, and the
sections below say what they lack.

## Numbers

`omega` reads the facts in scope and in its argument, as in `omega (p, q)`:

- orders `x ≤ y` and `x < y`, and equalities of `nat` in both directions,
- both parts of a pair of facts,
- a refuted order, as `x ≤ y -> 1 ≤ 0`, which gives `y < x`.

The goal can be an order, an equality of numbers, a pair of goals or a function to one,
whose inputs become facts. For any other goal it looks for a contradiction among the
facts. It reads no other types, and a product of two unknown factors counts as one
unknown number, as `x * y` or `f (x + 1)`.

1. Each fact is a row `low ≤ high` with sums of multiples. Terms on both sides cancel.
   The opposite of the goal joins them, and the search has to find a contradiction.
2. Choose an unknown number. Add up each row that bounds it from below and each one that
   bounds it from above, with factors that cancel it. Drop the rows that hold it, and go
   on with the next one (Fourier and Motzkin).
3. If a number g divides all coefficients of a row, then it divides the row, and the
   constant rounds to the stronger side. `2 * x ≤ 2 * y + 1` gives `x ≤ y`.
4. A row such as `3 ≤ 0` ends the search. Only then do the rows on its way get a proof.
   If no row does, and some were rounded, the search starts again with these as well.

[number_lemmas.lyr](number_lemmas.lyr) has the two laws behind this that the kernel does
not count by itself: two orders make an equality, and an order follows if its opposite is
false. Both are proofs by induction and [opaque](README.md#opaque-definitions). Sums of
rows are [sums of proofs](numbers.md), which the kernel knows.

Rounding makes the search stronger than one over fractions, but it stays incomplete for
whole numbers: it has no cases for numbers between two bounds (Pugh's dark and grey
shadows), which Lean's `omega` lacks too. Against Z3 on 5,000 random problems with up to
four numbers it proved no false goal and left one true goal open. A proof of an equality
computes with both numbers, so neither can be an input with `@ 0` (`E49`). A proof of an
order computes with nothing.

## Rewriting

`simp (p, q)` uses its arguments and nothing else. No import and no declaration adds a
rule, so the same line proves the same goal in each module.

- An argument `∀ (x : a) -> l = r` is a rule from l to r. The name of a lemma is enough,
  and its implicit inputs follow from each place. To use one from right to left, pass a
  proof of `r = l`.
- Any other argument, as a proof v of `p x`, is an element that can close the goal. The
  rules rewrite its type too.
- A hypothesis in scope closes a goal of its own type and serves `omega`. It is no rule
  unless the program names it. Alone, `simp` proves what conversion, such a hypothesis
  or `omega` proves.

One pass goes through the goal from the inside and puts a [point](paths.md#points-of-a-path)
`p i` of a rule `p : l = r` where l stands. The result is a path from the old goal to the
new one, also below the input of a function, where no step by congruence could name it.
The passes go on until no rule applies. Then `refl`, an argument, a hypothesis or `omega`
has to prove what remains. In an equality and an order both sides are rewritten alone,
and for any other goal the proof moves back along the passes ([transport](paths.md#transport)).

A rule with premises applies if `simp` proves them, up to four deep. [The
matcher](patterns.lyr) compares forms and assigns the inputs of a rule. Conversion then
decides whether the instance is the term. In a sum, `x + 1` and `f x + g x` also match a
part, and what is left stays. In `f (x + y)` the input x takes the first term of a sum and
y the others, so a rule whose premise needs another split does not apply.

These places keep their value, since types depend on them: an argument whose function
has a result type that names it, the first part of such a pair, and the types of inputs,
motives and constructors. Two kinds of equalities are no rules: those with two sides that
are [equal by counting](numbers.md), as `x + y = y + x`, which the checker needs no rule
for, and those whose left side is an input, as `∀ (x : nat) -> x = f x`.

## Classes, lemmas and cases

`grind (p, q)` starts from all facts in scope and from its arguments. A declaration, in
this module or another one, is no fact until it is an argument. The inputs of a goal that
is a function become facts as well. It then goes round after round until the goal is
among what it knows:

1. **Classes** ([classes.lyr](classes.lyr)). Equal terms share a class, and each term has
   a path to the one that stands for its class. Two calls with equal parts are equal
   (congruence closure, Nelson and Oppen). An induction whose target equals a constructor
   computes. An equality between [constructors](constructors.lyr) is false if they
   differ, and else makes their inputs equal.
2. **Numbers** ([known.lyr](known.lyr), [merges.lyr](merges.lyr)). `omega` gets the orders
   and the equal numbers of each class. What it finds goes back: two calls `f x` and `f y`
   are equal once it proves `x = y`, and `x ≤ y` with `x = y -> 1 ≤ 0` gives `x < y`.
3. **Lemmas** ([triggers.lyr](triggers.lyr)). Each fact that is a function to a claim
   applies where its terms stand. An equality `∀ x -> l = r` waits for a term that matches
   l, in any form that the classes know (Detlefs, Nelson and Saxe). Any other lemma waits
   for the terms of its premises, or for those of its claim if it tells nothing else. A
   premise has to follow from the facts, up to four deep. If it does not yet, the lemma
   waits for it. A lemma in which no call or projection names an input, as `∀ (x y : nat)
   -> or (x ≤ y) (y ≤ x)`, needs its inputs: `grind (order m n)`.
4. **Rings** ([rings.lyr](rings.lyr)). If the lemmas say that a sum is associative and
   commutative, each term of it gets a [normal form](#commutative-rings), and terms with
   the same one are equal. The same goes for a product that spreads over the sum.
5. **Elements** ([witnesses.lyr](witnesses.lyr)). For a goal such as `(x : nat, f x = y)`
   the terms at hand that match `f x` are the elements to try.
6. **Cases.** If nothing new comes, the oldest fact that is a sum, as `or p q`, splits the
   goal. Without one, the target of an induction that waits for a constructor does, and
   then a bool without a value. Each case needs a proof.

Each round has classes and numbers first, then rings, and lemmas only if neither says
anything new. There is no induction, and no way back: a case that stays open ends the
search. The proof has each instance of a lemma that it uses and nothing of the others.

As a test of its reach it took the place of random parts of
[the theorems](../../../tests/dependent/theorems/), with the names in that part as its
arguments. Of two samples of 1,500 parts it proved 413 and 408. Many of the others are
data, or stand where the checker knows no goal.

### Commutative rings

The laws of a ring are lemmas that apply to their own results, and the terms that they
give soon fill the classes. So `grind` takes them out of the lemmas and calculates with
them instead. It knows a law by its shape ([ring_laws.lyr](ring_laws.lyr)), whatever the
functions are called, in scope, as an argument or inside a record:

| Law | Shape | Needed for |
| --- | --- | --- |
| Associative | `f (f x y) z = f x (f y z)` | The sum, and for a product too |
| Commutative | `f x y = f y x` | The sum, and for a product too |
| Spreads | `x * (y + z) = x * y + x * z` | A product |
| Zero, one | `x + 0 = x`, `x * 1 = x` | Sums with zero, products with one |
| Negative | `x + n x = 0` | `n (x + y)`, `n (n x)` and pairs that vanish |
| Absorbs | `x * 0 = 0` | `x * n y = n (x * y)` |

Each can also be turned around, as `x = x + 0`, and have its known part on the left, as
`0 + x = x`. What a missing law would say is not used: without the last row, `n y` is a
factor like any other.

A normal form is a sum of products in order, each with a negative in front or not. Parts
that are no sum or product stand in it by their class. So with `x * y = z` in scope
`x * (y + w)` and `z + w * x` are equal, and `f (x + y) = f (y + x)` for any f. The path
to the form ([ring_sums.lyr](ring_sums.lyr)) uses only the laws, and the kernel checks it
like all else.

With all of these laws, or all but the one for the negative, an equation holds in every
such ring only if both sides have the same form. So `grind` proves it unless it meets a limit first.
The laws become lemmas again once nothing else helps, which finds some sums that a fact
names in part. With facts about sums or products the search is incomplete:

- A fact joins two whole terms and is no rule for the parts of a normal form. With
  `1 + 1 = 0` the goal `x + x = 0` stays open.
- Nothing is taken away from both sides: `h : x + z = y + z` does not give `x = y`. Add
  `n z` to both, as in `grind (laws, cong (| t -> plus t (negative z)) h)`.
- A numeral is no sum of ones, and no power has a name.

[commutative_ring](../../std/proof/rings.lyr) has all of these laws in one record. The
[rational](../../std/proof/rational/README.md) and the
[real numbers](../../std/proof/real/README.md) have it as `laws`, so that
`grind laws` proves `(x - y) * (x * x + (x * y + y * y)) = x * x * x - y * y * y`.

### Goals that it refuses

A goal that is known to be data is refused: a primitive type as `nat`, a universe, a pair
of these, and a sum as `list a`. Any number would fit there, and a search should not
choose what a program computes. A sum is a goal only if each constructor has an input and
one of them takes nothing but possible proofs, as in `or p q`.

Three kinds of goals pass although a program can compute with their elements:

- **An unknown type**, as `a` or `p x` for inputs a and p. It may be a claim, and the
  search cannot know what an instance puts there.
- **A witness pair**, as `(z : nat, f z = y)`. The claim limits z, but several numbers can
  satisfy it.
- **A sum**, as `or p q`. If both p and q hold, its constructor tells which one the search
  has proved.

The kernel checks that the element has the type, but not which one it is. With
`let choose := | (a : type 0) (x y : a) : a -> grind`, the term `choose nat 1 2` is a
number that a program can compute with, and with nat in place of a the same search is
`E78`. Which element or constructor a search takes, if several fit, is not specified and
can change with the checker. So write the element if the choice matters, or state in the
type what it has to be.

## Limits

Each search counts its steps and never the time, so it ends the same way on each machine.
The numbers are part of the checker, and no program can change them yet.

| Search | Limit | Counts |
| --- | --- | --- |
| `omega` | 2,048 | Rows that the elimination makes |
| `simp` | 20,000 | Terms that the passes visit, with those for premises |
| `simp` | 256 | Passes over one term |
| `grind` | 60,000 | Records that it writes and steps without one, at most half of the free room |
| `grind` | 300 | Terms in the classes of one case |
| `grind` | 256 | Questions to `omega` |
| `grind` | 6 | Rounds of lemmas in one case |
| `grind` | 8 | Splits one below the other |

At a limit the goal fails, for `simp` even if what it has by then would do. So a rule
that applies to its own result, as `f x = f (f x)`, always fails. `E71` (omega), `E72`
(simp) and `E78` (grind) show the goal that remains, for `simp` after the last rule and
for `grind` in the case that stays open, and say whether a limit ended the search:

```text
error[E72] simp cannot prove this goal. The goal that remains is (g (g x) = x).
```

A fact that `omega` gets and cannot read has a name there. Bare numerals are numbers of
`u32`, so `1 = 3` says nothing about `nat`. With `let one : nat := 1` the fact `one = 3`
does:

```text
error[E71] omega cannot prove this goal. The goal that remains is (1 ≤ 0). The fact (1 = 3) is about u32 and not about nat.
```

None of them reads integers, words (`u32`), subtraction or division as numbers, and there
is no set of lemmas that a library can offer for `simp` or `grind`. Only `grind` has cases. [Tono](../../../tono/README.md) has
integers and cases, but its certificates are not proofs of the kernel yet
([open](../../.x/spec/13-solver.md#steps-of-linear-arithmetic)), and it does not round
sums of facts. These searches run in the arena of the checker and add no unit to it.
