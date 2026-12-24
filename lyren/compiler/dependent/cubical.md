# Plan for dimensions, transport and higher sums

The [checker](README.md) has no dimensions yet, only the two libraries of
[faces and systems](faces.md). This page says which rules it will get, in which
order and what the kernel has to check. Each step moves its part into
[chapter 12](../../.x/spec/12-kernel.md#cubical-core) and [paths.md](paths.md).
The rules are those of [CCHM](https://arxiv.org/abs/1611.02108v1) and of
[Coquand et al.](https://arxiv.org/abs/1802.01170v2)

Today `refl` is the only closed path. So nothing proves that two functions with
equal values are equal, as [chapter 9](../../.x/spec/09-types.md#cubical-boundary)
does:

```text
let fun_ext :
  ∀ {a : type u} ->
  ∀ {b : a -> type v} ->
  ∀ {f g : ∀ (x : a) -> b x} ->
  (∀ (x : a) -> f x = g x) -> f = g :=
  | h i x -> h x i
```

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
- The price is a normal form for terms, since `i ∧ ¬i` is not 0. It is a list
  of cells like a face, but a cell may hold both endpoints of a dimension. The
  records, the order and the join of `faces.lyr` stay as they are. Only the meet
  must keep such a cell. The face `r = 1` is r without them.

## Paths

`x = y` stays the only path type. Its elements are those of the identity types
in section 9.1 of CCHM: a path together with a face where it is known to be
constant.

| Text | Meaning |
| --- | --- |
| `refl` | The constant path, whose face is true |
| `\| i -> t` | The path with the point t at the dimension i. Its face is false |
| `p i`, `p 0`, `p (¬i)`, `p (i ∧ j)`, `p (i ∨ j)` | The point of p there |
| `path {\| i -> a i} x y` | Paths over a line of types, from `x : a 0` to `y : a 1` |

- **Ends.** For `p : x = y` the point `p 0` is x and `p 1` is y by conversion.
- **Binders.** A binder without a type takes it from the expected type. That is
  a dimension where a path is expected, and an input where a function is. Without
  an expected type it is an error (E36).
- **Dimensions.** They are neither values nor types and have no usage. A
  dimension where a value belongs is rejected, and so is the reverse (E37).
- **Faces.** No program writes one. A face grows only when `elim` moves a path,
  and where it becomes true the path is `refl`.
- **Constant paths.** Chapter 27 wants the identity at a constant path. That is
  `refl` here. `| i -> x` does not convert to it. Otherwise every transport along
  a constant line would be the identity, which CCHM had to give up (section 9.1).
  `elim` alone proves that both are equal, once step 2 is in.
- **Eta.** The body of `fun_ext` is `| x -> f x` at 0, and that must convert to
  f. So functions get their eta rule in step 1: `| x -> t` converts to g if t
  converts to `g x`, in either order and also for an implicit input. Two neutral
  functions still compare as they do now. Paths and pairs get no such rule.

## Transport and composition

Two operations compute, as in section 3.4 of Coquand et al. Composition along a
line of types is a term made of both, as in their lemma 5.

- `tr a f x` moves `x : a 0` to `a 1`. The line a must be constant on the face
  f, and there the result is x.
- `comp a [f -> u] x` closes a box in one type a. The base x agrees with the
  side u at 0 on the face f, and there the result is u at 1.

This choice keeps step 2 small. The induction of CCHM is one transport with the
face of the proof, and systems wait for step 3. For a proof h with the points
`w i` and the face f:

```text
elim p d h = tr (| i -> p (w i) (h' i)) f d
h' i       = | j -> w (i ∧ j), constant on f ∨ (i = 0)
```

Chapter 12 names the equations of CCHM, which has one operation. Step 2 changes
that sentence. The table shows what each former of today gets. `back i` is y moved
from `b 1` to `b i`, and `on i` is `x.0` moved from `b 0` to `b i`.

| Type | `tr` of x with the face f | `comp` of x with sides u |
| --- | --- | --- |
| Any, where f is true or a side holds | x | The side at 1 |
| `u32`, `bool`, `nat` | x | The literal or constructor that x and all sides share |
| `∀ (y : b i) -> c i y` | `\| y -> tr (c i (back i)) f (x (back 0))` | Input by input |
| `(y : b i, c i y)` | `(tr b f x.0, tr (c i (on i)) f x.1)` | The first component, then the second over its path |
| Declared sum | Constructor by constructor, each input along its own type | The same, if x and all sides have one constructor |
| Family with an index | Stays | Stays |
| `l i = r i` | In step 3, if x is `refl` or `\| i -> t`: a `comp` with the sides l at 0 and r at 1. It is constant where f holds and x was | Two more sides for the ends. It is constant where a side holds whose end is constant |
| `type u` | x | x without sides. Otherwise it stays until step 5 |
| A variable or another neutral type | Stays | Stays |

A family stays because an input that moves can change the index of its
constructor. An induction along `refl` does not reach this table, so today's
programs keep their results.

## What suite 56 already has

| Library | Use |
| --- | --- |
| `true_face`, `atom`, `both`, `either`, `same` and `uncovered` of `faces` | The faces of paths and transports, as they are |
| `dimension_face` and `replaced` of `faces` | The same on the new normal form of terms |
| `independent` of `systems` | A face must not mention the dimension that its record binds |
| `side`, `extent_of`, `side_on`, `next_overlap`, `open_box` and `composed` of `systems` | Step 3, as they are. A value is the record of a term |

New are the normal form of terms and everything about types. The libraries only
say where two values must agree, and the kernel compares them.

## What the kernel checks

It derives the type of each record from its parts, as it does now. i is fresh in
each row.

| Record | Premises | Type |
| --- | --- | --- |
| Dimension term | Normal form. Each key is a dimension of the scope | None |
| `path {a} x y` | `a i` is a type, `x : a 0`, `y : a 1` | The universe of `a i` |
| `\| i -> t` with the face f | `t : a i`. f does not mention i. On each cell of f, t and a do not depend on i | `path {a} (t 0) (t 1)` |
| `p r` with both ends | p is a path. The ends are those of its type | `a r` |
| `tr a f x` | `a i` is a type and `x : a 0`. f does not mention i. On each cell of f, `a i` converts to `a 0` | `a 1` |
| `comp a [f -> u] x` | `x : a`. No face mentions i. On each cell of f, `u : a` and u at 0 converts to x. Two sides agree where they meet | a |

- **Cells.** To check something on a cell, the kernel puts the endpoints of the
  cell in place of its dimensions, in the term, its type and the scope. The null
  face has no cell, so it needs no check.
- **Calls.** `p r` erases p when it reduces, and `elim` erases its path. Both
  leave the evidence that a call leaves today, so the kernel checks what the
  result no longer shows.
- **Shared code.** Reductions and conversion stay in `substitution.lyr`, which
  the kernel shares with the checker.

The two files of the kernel have 1,015 lines now. They use about 490 lines of the
checker's others: substitution, conversion, records, levels and long numerals.
The rules for sums suggest this growth. It is an estimate:

| Step | Library that becomes trusted | Kernel | Shared lines |
| --- | --- | --- | --- |
| 1 | `faces.lyr`, 169 lines | 110 | 90 |
| 2 | | 40 | 130 |
| 3 | `systems.lyr`, 75 lines | 140 | 120 |
| 4 | | 40 | 30 |

Step 5 starts only if the kernel then has at most 1,400 lines. Glue adds
equivalences, a face for all i and the six-part composition of section 6.2, about
300 lines. Univalence is then a program and not a rule.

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
| 1. Dimensions | `fun_ext` and its inverse, `\| i -> f (p i)`, `\| i -> p (¬i)` | An end that does not match, `\| i -> i`, `p i` for an unknown i |
| 2. Transport | `elim` along `fun_ext` computes a number. The example is the proof of `(\| i -> x) = refl` | `refl` for a transport along a variable |
| 3. Composition, circle | `loop` after `loop`, a map that turns the circle | A missing `loop`, a loop with another base, two sides that disagree |
| 4. Truncation, quotient | Maps into a type whose elements are all equal | A map that tells two related elements apart |
| 5. Glue | `not` as a path from `bool` to `bool` that takes `true` to `false` | A path from a map that is no equivalence |

Each step is one pull request with its cases, an example in the package and the
rows of [kernel.jsonl](../../.x/tests/kernel.jsonl) and
[transport.jsonl](../../.x/tests/transport.jsonl) that it decides. The kernel's
[mutations](../../../tests/compiler/evidence/README.md#rechecking-closed-evidence)
change every field of each new record. For each premise above, one of them must
print K once that premise is taken out. The generator of damaged evidence for
[#12](https://github.com/ubugeeei-prod/lyren/issues/12) learns the record in the
same pull request.
