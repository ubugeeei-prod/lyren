# Tono and the Lyren kernel

The [kernel adapter](../lyren/compiler/dependent/solver/solver.lyr) reads the
same frames. For each replay command it states the original goal under
its variables and facts in the dependent checker's language, rebuilds
the certificate as a term and runs the existing checker, whose recheck
is the kernel. The adapter itself is not trusted. A wrong term is no proof of the goal
that the kernel sees.

It prints `K` only after kernel acceptance, the checker diagnostic on a
rejection, or `U` and a reason before the kernel runs:

| Reason | Meaning |
| --- | --- |
| 1 | Malformed |
| 2 | A premise that is not earlier |
| 3 | An unknown rule |
| 4 | A shape without a reconstruction |
| 5 | A wrong number of premises or parameters |
| 6 | A sort outside of the goal's theory, such as wrapping words |
| 8 | No room for the text of the term |

A refusal while declaring holds for the rest of the frame. Rule 1 becomes
a hypothesis. The goal picks one prelude. Each definition in it is a term that the
kernel checks with every obligation.

## Naturals in the kernel

Naturals, their sums and products and their order are the checker's
[own](../lyren/.x/spec/12-kernel.md#numbers). So a goal reads as the client sent it, and a
constant can be any word. The proofs of orders have
[rules](../lyren/.x/spec/12-kernel.md#proofs-of-orders) in the kernel too:

- Rule 2 is the sum of its premises, each times its weight. It has no premise if the
  goal holds by counting, and then `refl` proves it.
- [Rule 11](bounds.md#rule-11) assumes that the goal fails and adds its terms, which are
  products of a weight, variables and proofs. The sum proves `1 <= 0`. A term of numbers
  alone is left out. The sum has the same sign without it.

The bound of an index into a grid, `i * w + j < h * w`, has this proof. n2 is the
negated goal, h1 says that `i < h`, and h2 that `j < w`:

```lyren
other (i * w + j + 1) (h * w) (| n2 -> 1 * n2 + 1 * w * h1 + 1 * h2)
```

The prelude defines `other` by a split. `decide y x` is a program by induction over both
numbers, and the refutation of `1 ≤ 0` closes the arm of the negated goal:

```lyren
let either :=
  | (x y : nat) : type 0 -> (
    | low  (x ≤ y)
    | high (y < x)
  )

let other := opaque
  | (x y : nat) (no : y < x -> 1 ≤ 0) : x ≤ y ->
    elim (
      | (e : either x y) -> x ≤ y
    ) (
      | (h : x ≤ y) -> h
    ) (| (h : y < x) -> elim (| (q : 1 ≤ 0) -> x ≤ y) (no h)) (decide y x)
```

A disjunction is a declared sum of the prelude, `or a b`, with the constructors `left`
and `right`:

- Rule 12 is its elimination with one function for each side. Rule 9 names the input of
  the function around it that has the same form.
- [Rule 13](bounds.md#rule-13) is `one_of x y b (| n -> n)`, which starts from the same
  split as `other`. The second comparison b follows from the negation of the first one by
  counting.

So the six nodes for [`a <= a * a`](bounds.md#rule-13) become this proof:

```lyren
elim (| (e : or (a ≤ 0) (1 ≤ a)) -> a ≤ a * a) (
  | c5 -> other a (a * a) (| n2 -> 1 * n2 + 1 * c5)
) (
  | c5 -> other a (a * a) (| n4 -> 1 * n4 + 1 * c5 * c5 + 1 * c5)
) (one_of a 0 (1 ≤ a) (| n -> n))
```

The adapter computes no row and compares no weight. If the numbers do not add up, the
kernel refuses the sum (E37 or E38).

## Paths in the kernel

A path is the checker's own `x = y`. Every carrier is a
`type 0` binder and a function a variable of its arrow type. A path
between elements of such a carrier lives in `type 0` too, so proofs of
proofs at any depth need nothing more. `same`, `symm`, `trans` and `ap`
are ordinary terms built from path induction, and nothing identifies two
proofs of one path. Rules 4 to 7 become these four, applied to the terms of their
premises. [Laws and induction](#induction-in-the-kernel) need no
declared type.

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
fact use it, because every binder counts towards the depth of 200.

## What the kernel lacks

Tono accepts these certificates in a replay, but the kernel does not check them:

| Certificate | Refusal | Cause |
| --- | --- | --- |
| An integer | U6 | A type of integers with sums, products and an order. |
| Eight-bit cases | U6 | A finite type with an eliminator, or a computation the kernel can run. One case split has up to 65,536 assignments. |
| Another connective than `or` | U6 | Terms for falsity, `not`, `and` and `->`. |
| Many facts in one sum | E39 | Room for the records of the [checker](../lyren/compiler/dependent/README.md). Each partial sum has a normal form of its own. Fifteen facts about 16 variables pass in a chain. If the goal is the sum of their variables, thirteen facts pass and fourteen do not. |

A premise that several nodes share is written once per use, so a proof can become longer
than its certificate. Each run checks one selected frame, so one obligation never uses
the fuel of another. The costliest frame of the scenarios takes 2.6 of the 20 billion
fuel units of the adapter, which is less than 0.1 s on Apple silicon.

The [induction rows](../tests/solver/README.md) nest 29 to 39 of the 200 levels that the
checker has. A long proof by induction, or one with many laws, stops at that depth or at
the end of the arena with E39.
