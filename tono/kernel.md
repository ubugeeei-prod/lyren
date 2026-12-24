# Tono and the Lyren kernel

The [kernel adapter](../lyren/compiler/dependent/solver/solver.lyr) reads the
same frames. For each replay command it states the original goal under
its variables and facts in the dependent checker's language, rebuilds
the certificate as a term and runs the existing checker, whose recheck
is the kernel. The goal picks one prelude, and only its definitions give
the goal its meaning. Naturals are Church numerals, defined up to the
largest declared constant, and `le` is the least relation closed under
reflexivity and successor; `le_refl`, `le_step`, `le_down` and
`le_trans` are ordinary definitions the kernel checks with every
obligation. A path is the checker's own `x = y`. Every carrier is a
`type 0` binder and a function a variable of its arrow type. A path
between elements of such a carrier lives in `type 0` too, so proofs of
proofs at any depth need nothing more. `same`, `symm`, `trans` and `ap`
are ordinary terms built from path induction, and nothing identifies two
proofs of one path. [Laws and induction](#induction-in-the-kernel) need no
declared type.

It prints `K` only after kernel acceptance, the checker diagnostic on a
rejection, or `U` and a reason before the kernel runs: 1 malformed,
2 premise not earlier, 3 unknown rule, 4 shape without a reconstruction,
5 weight or premise count, 6 sort outside the goal's theory, such as
wrapping words, 7 numeral beyond the kernel depth, 8 capacity. A
refusal while declaring holds for the rest of the frame. Rule 1 becomes
a hypothesis. Rule 2 is rebuilt for a closed conclusion by `le_step`
from `le_refl`. With weight one on one premise `le p u`, the same upper
bound and a goal bound g at most eight successors below p, it is
`le_down` applied that many times. With weight one on each of two
premises `le p m` and `le q u`, where q is at most eight successors
above m, it is `le_trans p m u` over the first premise and the lowered
second one, lowered again to the goal's bound. Other combinations, such
as `bounds_sum`, are refused with reason 4. Rules 4 to 7 become `same`,
`symm`, `trans` and `ap`, applied to the terms of their premises. A
premise that several nodes share is written once per use. The kernel's
depth guard of 40 limits numerals to 24 and nested path rules to about as
many. A chain of ten facts passes, since it nests four rules deep. Each
run checks one selected frame, so one obligation never uses the fuel of
another. The costliest frame of the scenarios takes 5.5 of the 10 billion fuel
units of the adapter, which is less than 0.2 s on Apple silicon. Propositions have no
reconstruction: their connectives become terms every printer refuses, so a
replay that states one is refused with reason 6. That includes a disjunction of
comparisons among the facts, so no proof by [cases](README.md#cases) reaches the
kernel yet. Neither does one with [bounds](bounds.md), since the rules 11 and 13 have
no reconstruction (reason 3). A replay that declares an integer is refused before that
(reason 6).

## Induction in the kernel

A goal with laws or constructors is stated for every type that has them.
The constructors of a carrier come with its induction principle, one more
binder with a case for each of them. For `0 + n = n` the statement is

```lyren
∀ (c0 : type 0) (v0 : c0) (v1 : c0 -> c0) (v2 : c0 -> c0 -> c0) (v3 : c0)
  (i16 :
    ∀ (x : c0) (p : c0 -> type 0) (m0 : p v0)
      (m1 : ∀ (a0 : c0) (r0 : p a0) -> p (v1 a0)) -> p x)
  (h1 : ∀ (v6 : c0) -> v2 v6 v0 = v6)
  (h2 : ∀ (v6 v7 : c0) -> v2 v6 (v1 v7) = v1 (v2 v6 v7)) ->
  v2 v0 v3 = v3
```

Rule 8 applies a law to its elements. Rule 9 names the claim about an input
of a case, as `r0` does above. Rule 10 applies the principle to the
variable, the claim as a function of it and one proof per constructor. The
principle is no axiom. The host supplies it with `elim` when it uses the
proof for its own type, so it cannot use a proof that leaves out one of its
constructors:

```lyren
let num : type 0 := (
  | zero
  | succ num
)

let plus :=
  | (m n : num) : num ->
    elim (| (x : num) -> num) m (| (x r : num) -> succ r) n

let by_cases :=
  | (x : num) (p : num -> type 0) (m0 : p zero)
    (m1 : ∀ (a0 : num) (r0 : p a0) -> p (succ a0)) : p x ->
    elim p m0 m1 x

let zero_plus :=
  | (n : num) : plus zero n = n ->
    goal_proof num zero (| (x : num) -> succ x) plus n by_cases
      (| (m : num) : plus m zero = m -> refl)
      (| (m k : num) : plus m (succ k) = succ (plus m k) -> refl)
```

The statement binds a variable only when the constructors, the goal or a
fact use it, because every binder counts towards the depth of 40.

## What the kernel lacks

Replay accepts `double`, `bounds_sum` and `many_names`, but the kernel
does not check them. The missing proofs were written by hand to find the
cause of each gap.

| Certificate | Refusal | Cause |
| --- | --- | --- |
| A chain of four or more natural facts | E39 | Capacity, as for the weights below. A chain of three passes and needs 4.4 to 5.5 billion fuel units, for which the adapter asks for 2 MiB. More facts in scope or larger numerals can also fill the arena. |
| A node of bounds, rule 11 | U3 | Arithmetic on naturals: sums and products with their laws, their order, and that a comparison holds or fails. The adapter would need a proof that the terms add up to less than zero. |
| One of two comparisons, rule 13 | U3 | The same arithmetic, and a term for `or`. |
| An integer | U6 | A type of integers with the same arithmetic. |
| A strict bound that only the second premise gives, such as `i < n` from `i <= j` and `j < n`, or the inner node `j + 1 < n` of `chain_tight` | U4 | A rule of the adapter that nobody has written. It drops the strictness of the second premise. |
| Weight above one, a pair that is no chain, a wider upper bound | U4, U5 | Capacity of the [checker](../lyren/compiler/dependent/README.md). It unfolds every definition, so proofs about Church numerals grow too large. |
| Constant above 24 | U7 | Arithmetic on `nat` literals. The kernel holds a literal of any size but has no successor, sum or order on it. Its depth guard of 40 counts each successor of a numeral. |
| A disjunction among the facts | U6 | A term for `or` and its elimination, which the adapter does not have. Without the disjunction in scope it stops at rule 12 (U3). |
| Eight-bit cases | U6 | A finite type with an eliminator, or a computation the kernel can run. One case split has up to 65,536 assignments. |

The gap of weights is not a missing rule. Two bounds add up without an axiom
once each variable comes with its own induction principle, the usual
definition of a natural. The proof has to move one summand past another:

- The lemmas before that step use 3.6 billion fuel units, 1.6 of them for the
  prelude that the adapter prints today.
- The step itself fills the arena of 960,000 bytes (E39), even when every
  lemma it uses is assumed.

An inductive `nat` with an eliminator, or definitions that stay folded
until a comparison needs them, would remove this cause. Stated for any
type with Peano's axioms, `m + n = n + m` does check today, with 2.4
billion units. The adapter does not use that form, because it would
change what the goal says.

The depth guard counts binders as well as nested applications, so the
number of names and facts also bounds what the kernel can check. The
induction rows of the [scenarios](../tests/solver/README.md) reach a depth
of 29 to 39. A longer proof by induction, or one with more laws, stops at
the guard or at the end of the arena with E39.
