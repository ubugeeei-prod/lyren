# Plan for higher sums and univalence

The [checker](README.md) has dimensions, [paths by points](paths.md#points-of-a-path),
[transport](paths.md#transport) and [composition](paths.md#composition), which were the
first steps of this plan. This page says which rules come next, in which order
and what the kernel has to check.
Each step moves its part into [chapter 12](../../.x/spec/12-kernel.md#cubical-core)
and [paths.md](paths.md). The rules are those of
[CCHM](https://arxiv.org/abs/1611.02108v1) and of
[Coquand et al.](https://arxiv.org/abs/1802.01170v2)

## De Morgan, not cartesian

- Chapter 12 asks for the rules of CCHM, a free De Morgan algebra of dimensions
  and faces made of endpoints. Cartesian rules need faces such as `i = j`, which
  the lattice of [suite 56](../../../tests/compiler/faces/README.md) does not have.
- Induction along a path p needs the path from the start to `p i`. With `∧` it is
  `| j -> p (i ∧ j)`, so an induction is one transport. Cartesian rules have to
  build it by composition.
- [Chapter 27](../../.x/spec/27-transport.md) wants an inverse for each path and
  checks both ends of it. With `¬` that is `| i -> p (¬i)`, whose ends are those
  of p by conversion, and no composition is involved.
- The price is a normal form for terms, since `i ∧ ¬i` is not 0. It is
  [that of a face](faces.md#terms-and-faces), but a cell may hold both endpoints
  of a dimension. The face `r = 1` is r without such cells.

## Faces of paths

`x = y` stays the only path type. Its elements are those of the identity types in
section 9.1 of CCHM: a path together with a face where it is known to be constant.
`refl` is the constant path, so its face is true. The face of a clause `| i -> t` that
a program writes is false.

- No program writes a face. It grows only when `elim` moves a path, and where it
  becomes true the path is `refl`. That can happen in a substitution, which knows no
  type. So `refl` keeps its point alone.
- [Chapter 27](../../.x/spec/27-transport.md) wants the identity at a constant path.
  That is `refl` here, and `| i -> x`
  [does not convert to it](../../.x/spec/12-kernel.md#paths-by-points). `elim` alone
  [proves that both are equal](../examples/dependent/constant.lyr).

## What computes today

Transport and composition are two operations, as in section 3.4 of Coquand et al. The
composition along a line of types is a term made of both, as in their lemma 5.
[Chapter 12](../../.x/spec/12-kernel.md#transport) has the rules for each type. These
stay until a later step or for good:

- An element of a family with an index does not move or compose, because an input that
  moves can change the index of its constructor.
- A box in a universe stays until step 5. It is not its base, even if no side holds or
  all sides are constant. With Glue the box is a type of its own there.
- A box over an assumed type stays for good, and so does one without a side. Only the
  numbers have a rule for sides that do not change, because each path in them is
  constant.

[Suite 56](../../../tests/compiler/faces/README.md) has a library for systems of values.
The checker does not use it, since a side of a term is compared by conversion on each
cell and not by its record.

## What the kernel checks

It derives the type of each record from its parts, as it does now. For paths, transports
and boxes chapter 12 says which premises it asks.

- **Cells.** To check something on a cell, the kernel puts the endpoints of the
  cell in place of its dimensions, in the term, its type and the scope. The null
  face has no cell, so it needs no check.
- **Calls.** `elim` erases its path when it reduces, as `p r` does with p. It leaves
  the evidence that a call leaves today, so the kernel checks what the result no
  longer shows.
- **Shared code.** Reductions and conversion stay in `substitution.lyr`, which
  the kernel shares with the checker.

The kernel has 890 lines of its own and shares 1,620 with the checker.
[The trusted base](trusted.md) says what a fault there proves. Transport added 60 lines
to the kernel and 145 to the shared ones, and composition 70 and 290. For the others
it is an estimate:

| Step | Kernel | Shared lines |
| --- | --- | --- |
| 3 | 80 | 60 |
| 4 | 40 | 30 |
| 5 | 100 | 200 |

Glue adds equivalences, a face for all i and the six-part composition of section 6.2.
It gets files of its own, so that a reader can see which laws depend on it. Univalence
is then a program and not a rule.

No proof of normalization covers this exact calculus. The limits on depth and
records (E39) stop a conversion that does not end.

## The erased program

Paths, dimensions and faces leave no data. A closed transport over the formers
above is computed before code is made. One that stays, along a variable or a
changing index, is refused (E47) like an induction that stays today. Higher sums
exist only while the checker computes, as all declared sums do. The fragment has
no owned values, so chapter 27's rules for them are not touched.

## Higher sums

An alternative can end in a path between two elements of its sum. Each end is
an input or an earlier constructor. The eliminator is still `elim`, and its
method for such an alternative is a path over the motive.

```text
let circle : type 0 := (
  | base
  | loop : base = base
)

elim p b l : ∀ (x : circle) -> p x
b          : p base
l          : path {| i -> p (loop i)} b b
```

```text
let truncated :=
  | (a : type u) : type u -> (
    | point a
    | squash {x y : truncated a} : x = y
  )

elim p f q : ∀ (x : truncated a) -> p x
f          : ∀ (y : a) -> p (point y)
q          : ∀ {x : truncated a} -> ∀ (r : p x) ->
             ∀ {y : truncated a} -> ∀ (s : p y) -> path {| i -> p (squash i)} r s
```

```text
let quotient :=
  | (a : type u) (r : a -> a -> type u) : type u -> (
    | class a
    | related {x y : a} (r x y) : class x = class y
    | flat {x y : quotient a r} {c d : x = y} : c = d
  )

elim p f g h : ∀ (x : quotient a r) -> p x
f            : ∀ (x : a) -> p (class x)
g            : ∀ {x y : a} -> ∀ (w : r x y) ->
               path {| i -> p (related w i)} (f x) (f y)
h            : ... -> path {| j -> path {| i -> p (flat j i)} k l} m n
```

- `elim p b l (loop i)` is `l i` by conversion, not only up to a path.
- In h, k and l are the hypotheses for x and y. Those for c and d are
  `m : path {| i -> p (c i)} k l` and `n : path {| i -> p (d i)} k l`. So a path
  between elements of the sum becomes a place where the sum may stand.
- `flat 0` is c by the end in its type, as `p 0` is x for a variable p. It is not
  `| i -> flat 0 i`. That is `| i -> c i`, whose face is false, while c can be
  `refl`. So `flat j` is an element of its own and not a path that unfolds.
- The face of `flat j` is `(j = 0 ∧ f) ∨ (j = 1 ∧ g)`, where f is the face of c and
  g that of d. A variable has no known face. So `elim` along `flat j` stays until
  neither c nor d is one.
- A `comp` in a higher sum is an element of its own. `elim` maps it to a
  composition in the motive.

## Steps

| Step | Accepted | Rejected |
| --- | --- | --- |
| 3. Circle, suspension | `loop` after `loop`, a map that turns the circle | A missing `loop`, a loop with another base |
| 4. Truncation, quotient | Maps into a type whose elements are all equal | A map that tells two related elements apart |
| 5. Glue | `not` as a path from `bool` to `bool` that takes `true` to `false` | A path from a map that is no equivalence |

Each step has its cases, an example in the package and the rows of
[kernel.jsonl](../../.x/tests/kernel.jsonl) and
[transport.jsonl](../../.x/tests/transport.jsonl) that it decides. The kernel's
[mutations](../../../tests/compiler/evidence/mutations.md)
change every field of each new record. For each premise above, one of them must
print K once that premise is taken out. The generator of damaged evidence for
[#12](https://github.com/ubugeeei-prod/lyren/issues/12) learns the record in the
same pull request.
