# Checking, computation and evidence

[11 · Universe schemas and conversion](11-levels.md) · [Contents](README.md) · [13 · Independent proof solver](13-solver.md)

## Logical elaboration

Resolve operands and the expected sort before selecting a connective.
On bool, ∧ and ∨ use the lazy right argument and ¬ is complement.
On propositions, ∧ forms a product, ∨ forms the propositional
truncation of a sum and ¬ is implication to void. Check the operands
are propositions. Do not truncate arbitrary data implicitly. In particular,
elimination of a logical disjunction into data requires a proof that the
target is a proposition. Use an ordinary sum for inspecting a choice.
A guard accepts either resolved reading subject to the
[guard contract](06-guards.md). Reject an unresolved choice. Never try a
decision procedure to select a reading. A general Path is not a proposition.

## Search profile 1

Give each omitted proof a separate default of 4096 logical attempts.
An explicit nonnegative override is an input to elaboration. Zero disables
search. Checking supplied evidence and kernel conversion use no attempts.
Visit obligations in declaration order then left-to-right subterm order,
after ordinary type constraints settle. On a blocked metavariable wait for
its inputs. Do not commit provisional proofs from speculative overloads.

Charge one before each attempted direct assumption, reflexivity proof,
theory candidate or explicit rule application, successful or not. Visit
local evidence newest first in lexical binder order, then reflexivity,
then applicable built-in theories in this order: propositional, congruence,
linear natural, integer, rational, fixed-width, polynomial, constructor.
Use the [solver's pinned row order](../../../tono/README.md#search) for
natural goals, which [linear arithmetic](13-solver.md#search) extends. Charge
one per attempted complete assignment in finite enumeration. Charge shared
subgoals as if visited without a cache. A theory profile must publish its
candidate enumeration and certificate checker before activation.
Unsupported theories contribute no proofs. Include the profile and enabled
theories in the interface build inputs.

After built-ins, use explicitly scoped rules in declaration order with
breadth-first expansion, oldest pending subgoal first. Break ties by the
stable rule identity then premise position. Reject cyclic certificates.
The first success in this logical order wins regardless of worker timing.
An invalid certificate is an error. A budget stop is inconclusive.
A memory or time limit can interrupt, never alter a completed answer.
Do not charge a single step for an unbounded nested solver call.

## Cubical core

Use the pure rules of [Cohen et al., CCHM](https://arxiv.org/abs/1611.02108v1)
for interval substitution, systems, composition, Glue and universes,
with the [predicative level rules](11-levels.md). In a conflict keep the
smaller fragment and reject the unsupported term. No additional kernel
equations from tactics, compiler optimizations or ownership evidence.

- Dimensions form a free De Morgan algebra. Normalize negation inward
  using involution and De Morgan laws. Use distributivity, absorption,
  bounds and idempotence. Never assume i joined with its reversal is 1.
- Faces form the bounded distributive lattice on endpoint atoms with
  opposite endpoints of the same name meeting to false. Normalize to
  an antichain of consistent finite endpoint assignments. Conjunction
  merges compatible assignments, disjunction takes union, and a weaker
  assignment subsumes its extensions. The empty family is false and
  the singleton empty assignment is true. Endpoints do not cover the
  interval. Substitute dimensions before normalization. For a meet,
  endpoint 1 requires both factors and endpoint 0 either factor. Dualize
  for join and swap endpoints under reversal.
- Check a system on every inhabited overlap under the ambient face.
  Ignore impossible overlaps. Require coverage of the requested face.
  For composition along fresh i with family A, extent independent of i,
  tube u and base a, check u in A under the extent and a in A at zero.
  Require conversion of the base and tube at zero there. The result
  inhabits A at one and restricts to u at one on the extent. A total
  tube reduces to its endpoint. Empty extent gives transport, not an
  arbitrary cast. Two operations compute, as in section 3.4 of
  [Coquand et al.](https://arxiv.org/abs/1802.01170v2): transport along a line
  that is constant on a face, and composition in one type. The composition along
  A is the term made of both, by lemma 5 there. Each computes by the former of
  the type, including contravariant domain filling for functions, dependent
  second components for pairs, endpoint constraints for paths and Glue for the
  universe. A neutral head remains stuck unless a face equation applies.
- Function extensionality maps a pointwise path h to the path whose
  value at i and x is h x at i. Require matching dependent endpoints.
  For e from A to B, ua e uses B as base, gluing A by e on i=0 and B
  by identity on i=1. Require a checked equivalence at a common level.
  Expose transport along ua as the forward map via a checked computation
  path. Do not install an extra judgmental equation. Erasure or execution
  must also satisfy [resource transport](27-transport.md).
- Admit the circle, suspensions and pushouts by the indexed rules for
  those constructions in [Coquand et al.](https://arxiv.org/abs/1802.01170v2).
  Include homogeneous composition and check its elimination clause.
  Point and dimension constructors compute on their own methods subject
  to every boundary. Require small, strictly positive data. Reject
  arbitrary user rewrite rules, higher recursive occurrences through
  unknown families and HIT signatures without checked composition and
  elimination rules. Do not assume uniqueness of identity proofs.

The [dependent checker](../../compiler/dependent/) has dimensions, as
[paths by points](#paths-by-points), with [transport](#transport) and
[composition](#composition) for the induction along them. It has
[sums with paths](#sums-with-paths) and the type `ua e` at each point, as a
[glued type](#glued-types), but no transport along it yet.
[Its plan](../../compiler/dependent/cubical.md) says in which order the rest comes and
what the kernel checks. [A library](../../compiler/dependent/faces.md#systems) already
computes with the systems of this section.

## Eta for functions

A clause converts to a function if both agree at a fresh input. This is the
stage contract of the [dependent checker](../../compiler/dependent/README.md):

```text
(| (x : a) -> t) and g convert if t and g x do, for a fresh x : a
```

- The rule holds in either order, below several inputs, for an implicit input and
  where the type of the result depends on x. Usage and braces belong to the type,
  which both sides share.
- Two variables or calls still convert only as terms. So `refl` does not prove
  that two functions are equal because their values are. That needs
  [a path by its points](#paths-by-points).
- [Pairs](#dependent-pairs) have such a rule, and paths have none.

## Paths by points

A path has a point at each dimension, and a clause gives a path by its points. This
is the stage contract of the
[dependent checker](../../compiler/dependent/paths.md#points-of-a-path):

```text
path {| i -> a} x y : type u                    for a : type u, x : a at 0, y : a at 1
| i -> t : path {| i -> a} (t at 0) (t at 1)    for t : a
p r : a at r                                    for p : path {| i -> a} x y
r = 0 | 1 | i | ¬r | r ∧ r | r ∨ r

p 0 converts to x, p 1 to y and (| i -> t) r to t at r
```

- The line `{| i -> a}` can have another type at each dimension i. `x = y` is the
  type of the paths over a line that is one type everywhere.
- A dimension is neither a value nor a type and has no usage. One where a value
  belongs is rejected, and so is a value where a dimension belongs (E37).
- A path does not use its ends, so `refl` can join an erased value to itself. Whoever
  reads an end uses it: for `p : x = y`, `p 0` uses p and x, and `p 1` uses p and y. Any
  other point uses p alone (E49).
- Two terms r convert if they have one normal form in the free De Morgan algebra of
  the [cubical core](#cubical-core). So `¬(i ∧ j)` is `¬i ∨ ¬j`, but `i ∧ ¬i` is not 0.
- The ends of a clause must convert to those of the path type that is expected (E38).
  Without an expected type a clause of names alone is no path (E36).
- Two clauses convert if their points at a fresh dimension do, as clauses of
  functions do at a fresh input. No other path converts to a clause, so a variable p
  stays apart from `| i -> p i`, and `refl` from `| i -> x`. Otherwise a transport
  along every constant line would be the identity by conversion, as an induction along
  `refl` is its method. CCHM does not have that (section 9.1).
- `refl` and `elim` take paths in one type. A line of types that is the same at a
  fresh dimension as at 0 is one type.
- A point of a variable path keeps both ends of that path, since `p r` becomes one
  of them once r does. The kernel compares them with the ends in the type of p.

## Path induction

The stage contract of the [dependent checker](../../compiler/dependent/paths.md) is
one eliminator with the prelude name `elim`:

```text
elim p : p x refl -> ∀ {z : a} -> ∀ (h : x = z) -> p z h
p      : ∀ (z : a) -> x = z -> type v
```

- The motive p fixes the carrier a, the start x and the level v. It maps
  every end and every path from x to a type. Any other motive is rejected.
- `elim p d refl` is d by conversion. Along a clause `| i -> t` it is a
  [transport](#transport) of d. Along any other path the term is neutral. A path adds
  no conversion between its endpoints.
- The kernel derives the type of `elim p d h` from h, the motive and the
  method, and rechecks each. It never trusts the endpoints that the
  checker read.
- d moves to the result once, as an [identity transport](27-transport.md#admissible-execution)
  does. h decides whether the term computes, so neither d nor h is erased.
  Code is emitted only for a term without paths. An induction along refl
  leaves none, and neither does a transport that computes. An induction along a
  variable and a transport that stays are rejected.

In CCHM, an induction built from composition reduces on refl only up to a path. The
identity types of its section 9.1 give the conversion above. An element of one is a
path with a face where it is known to be constant. `x = y` is that type here.

## Transport

A transport moves a value along a line of types. No program writes one, or its face.
Both come from an induction along a path by its points. This is the stage contract of
the [dependent checker](../../compiler/dependent/paths.md#transport):

```text
tr {| i -> a} [f] x : a at 1    for x : a at 0, and a that does not depend on i where f

elim p d (| i -> t) = tr {| i -> p t (h i)} [g] d
h i                 = | j -> t at (i ∧ j), constant where g or i = 0
```

Here g is the face where `| i -> t` is known to be constant. It is false for a clause
that a program writes. With `b r` for the type b at r:

```text
tr {| i -> a} [f] x                    = x    where f holds
tr {| i -> type u} [f] x               = x    also for u32, bool, nat and a sum
                                              without parameters or indices
tr {| i -> ∀ (y : b i) -> c i y} [f] g
  = | (y : b 1) -> tr {| i -> c i (y to i)} [f] (g (y to 0))
tr {| i -> (y : b i, c i y)} [f] (x, z)
  = (tr {| i -> b i} [f] x, tr {| i -> c i (x to i)} [f] z)
```

- **Places.** `y to i` is y moved from b 1 back to b i, and `x to i` is x moved from
  b 0 to b i. Both are transports, over the part of the line up to i. So they are
  constant where that part has no length, and there they are y and x.
- **Sums.** A constructor of a sum with parameters moves input by input, like a pair of
  them. Its result is the same constructor at the parameters at 1.
- **What stays.** The term is neutral over a variable or another neutral type, over an
  order, for a path that is assumed and for an element of a sum with parameters that is
  no constructor. It is so for each element of a family with an index, since an input that
  moves can change the index. A pair that is a variable moves by its projections.
- **Conversion.** A transport that stays converts to one with the same face, a line
  that has the same types and an equal x. It does not convert to x, even if the line is
  one type at every i. Such a line is not known to be constant, as `| i -> x`
  [is not refl](#paths-by-points). `elim` proves that both paths are equal, and
  [an example](../../compiler/examples/dependent/constant.lyr) shows how.
- **Usage.** One that stays uses x and each path whose points are in the line. All else
  in the line is a type.
- **Faces.** Where the face of a path holds everywhere, the path is refl. The kernel
  asks for each cell of a face whether the point at i converts to the point at 0, with
  the endpoints of the cell in place of its dimensions.

A transport along [`ua`](#glued-types) stays too, until the
[plan](../../compiler/dependent/cubical.md) comes to its rule.

## Composition

A composition closes a box in one type. Its base is x, and each side u is a point for
every i on a face f, which starts at x. No program writes one. It comes from the
transport of a path, whose ends move as well. This is the stage contract of the
[dependent checker](../../compiler/dependent/paths.md#composition):

```text
comp a [f -> u, g -> v] x : a    for x : a, with u : a at every i where f holds,
                                 v : a where g does, u at 0 = x, v at 0 = x,
                                 and u = v where both hold

tr {| i -> path {| j -> a i j} (l i) (r i)} [f] p
  = | j -> box {| i -> a i j} [f] [f -> p j, j = 0 -> l i, j = 1 -> r i] (p j)
box {| i -> a i} [f] [g -> u] x
  = comp (a 1) [g -> tr {| k -> a (i ∨ k)} [f ∨ i = 1] u] (tr {| i -> a i} [f] x)
```

A path moves so if it is `refl` or given by its points. The result is constant where f
holds and p was constant. For `[f -> u]` in place of all sides, and `b y` and `c x` for
the types behind an input:

```text
comp a [f -> u] x                    = u at 1    where f holds
comp (∀ (y : b) -> c y) [f -> u] g   = | y -> comp (c y) [f -> u y] (g y)
comp (y : b, c y) [f -> u] p
  = (to 1, box {| i -> c (to i)} [f -> u.1] p.1)
to i                                 = comp b [f -> u.0 at (i ∧ k), i = 0 -> p.0] p.0
comp (path {| j -> a j} l r) [f -> u] p
  = | j -> comp (a j) [f -> u j, j = 0 -> l, j = 1 -> r] (p j)
```

- **Paths.** The last rule needs p and each u to be `refl` or given by points. The
  result is constant where f holds and u at 1 is constant.
- **Numbers.** Over `nat`, `u32` and `bool` the result is x if each side is x at every
  i. A proof of an order is x.
- **Sums.** Over a sum without an index and without [paths](#sums-with-paths), equal
  constructors in x and in all sides are composed input by input, like a pair of the
  inputs.
- **What stays.** Any other composition is neutral. So is one in a universe, and one
  without a side that holds. In particular `comp a [] x` does not convert to x over a
  type that is assumed.
- **Conversion.** Two compositions that stay convert if their types, their bases and
  their sides do, in the same order and on the same faces.
- **Kernel.** It checks a side on each cell of its face. There it puts the endpoints
  of the cell in place of the dimensions, in the side, in a, in x and in the types of
  all variables in scope. The side has to be a point of a and to start at x. Two sides
  have to agree on each cell that both have.

With it a proof can go [over two paths](../../compiler/examples/dependent/compose.lyr)
one after the other.

## Glued types

A glued type is a type b with an equivalence from another type on each of some faces.
Where such a face holds, it is that other type. No program writes one. It comes from
the prelude name `ua`, which takes an equivalence to a path between its types. This is
the stage contract of the
[dependent checker](../../compiler/dependent/paths.md#equal-types):

```text
ua f g s c d : a = b    for a, b : type u, f : a -> b and
  g : b -> a
  s : ∀ (y : b) -> y = f (g y)
  c : ∀ (y : b) (x : a) (q : y = f x) -> g y = x
  d : ∀ (y : b) (x : a) (q : y = f x) -> path {| i -> y = f (c y x q i)} (s y) q

ua f g s c d = | i -> glue b [i = 0 -> (a, f, g, s, c, d), i = 1 -> (b, same)]

glue b [r -> (t, e), ..] : type u    for b : type u, with t : type u and e an
                                     equivalence from t to b where r holds
glue b [r -> (t, e), ..] = t         where r holds
```

- **Equivalence.** For each y the pair of g y and s y is one x with a path from y to
  f x, and c and d lead from it to each other one. So the fibers of f are contractible,
  as section 6 of [CCHM](https://arxiv.org/abs/1611.02108v1) asks. The parts are
  inputs of their own, which needs no pairs. `same` is the equivalence of b with
  itself.
- **Two inverses.** A map with an inverse on both sides is not enough. It is if the two
  proofs [fit together](../../compiler/examples/dependent/equivalence.lyr), and then c
  and d follow by induction along q.
- **Ends.** `ua f g s c d` is a at 0 and b at 1 by conversion. At another place it is
  neither, also if a and b are one type and f is the identity. An element of a or b is
  no element of it (E38).
- **Domains.** The map has a plain function type `a -> b`, without a usage and without a
  result that depends on the input. Both types live in one universe. Everything else is
  rejected (E37). `ua` without a map has no type (E36).
- **Usage.** A value can move along the path by the map, so `ua` uses f and the four
  proofs, and none of them can be erased (E49). It does not use a and b.
- **Conversion.** Two glued types convert if the types b do and if they have the same
  faces in the same order with equal types, maps and proofs. So the paths of two maps
  differ, and so do those of two proofs about one map.
- **What stays.** A transport along a line of glued types and a composition in one are
  neutral, and no code comes from them (E47). No term makes an element of a glued type
  from its parts yet.
- **Kernel.** It checks each equivalence on each cell of its face, with the endpoints of
  the cell in place of the dimensions in the equivalence, in b and in the types of all
  variables in scope. It states the types of the four proofs itself. Two sides must have
  the same equivalence on each cell that both have.

## Dependent pairs

The checker reads [a pair type](09-types.md) as one of two components. Its stage
contract gives the projections the numbers 0 and 1:

```text
(x : a, b x) : type (max u v)    a : type u, b : a -> type v
(l, r)       : (x : a, b x)      l : a, r : b l
p.0          : a                 p : (x : a, b x)
p.1          : b p.0
```

- A pair takes its type from outside. Without one, `(l, r)` is the type of
  pairs without a label if both components are types. Otherwise it is a
  pair of such a type. No pair guesses a dependent fiber.
- `(l, r).0` is l and `(l, r).1` is r by conversion. A projection of a
  neutral pair is neutral.
- `(l, r)` converts to any p of its type if l converts to `p.0` and r to `p.1`. So
  `(p.0, p.1)` is p, also for an assumed p. Two pairs that are both assumed convert
  only as terms.
- The label x belongs to the [identity of the type](02-language.md#labels-spread-and-assignment),
  so `(x : a, b)`, `(y : a, b)` and `(a, b)` do not convert to each other.
- The kernel keeps the type with each pair, since the components do not
  determine it. It checks that this type is well formed and that l and r
  inhabit a and `b l`. A projection rechecks the pair that it reduces.
- A longer product nests to the right: `(a, b, c)` is `(a, (b, c))`, as a type and as
  a value. The label of the last component belongs to the identity of the type too.
- `p.x` selects the component with the label x and is the projection, or the
  projections, that lead to it. `(x := l, y := r)` is `(l, r)` against a type with
  these labels in this order. The kernel sees no labels in either.
- Spread and patterns need the full rules of chapter 2 and are rejected here.

## Declared sums

The [checker](../../compiler/dependent/sums.md) reads a
[sum with named alternatives](02-language.md#products-sums-and-nominal-identity)
as the whole value of a top-level declaration with a written universe. Its
stage contract gives the sum its constructors and an induction, which has
the prelude name `elim` like that over paths:

```text
let t : type u := (
  | c
  | d a
)

c      : t
d      : a -> t
elim p : ∀ (c : p c) (d : ∀ (y : a) -> p r -> ... -> p (d y)) (x : t) -> p x
p      : t -> type v
```

- Each r is a component of the payload y that is of type t, in order, so d
  receives one hypothesis for each. With `a := (t, t)` they are `p y.0` and
  `p y.1`.
- `elim p c d` at a constructor is the method of that constructor, applied
  to its payload and to the inductions over the components. At any other
  element it is neutral. An induction adds no conversion between elements.
- Two declarations are two types, and two constructors are two values, even
  with the same alternatives.
- The sum must be [strictly positive](08-recursion.md#inductive-declarations)
  in each payload. This stage takes it as the whole payload, as a component
  of a pair or as the codomain of a function, and nowhere else. Pairs and
  functions nest.
- A component `f : ∀ (z : e) -> t` gives d the hypothesis
  `∀ (z : e) -> p (f z)`. At a constructor `elim p c d` supplies
  `| (z : e) -> elim p c d (f z)` for it.
- A payload lives in the universe of its sum or a smaller one. The motive
  can lead to any universe, so an induction can compute a type.
- The kernel derives the universe, each constructor's type and each
  method's type from the declaration alone. It checks the declaration
  itself once, before any use, with its own test of strict positivity.

A clause before the alternatives gives the sum parameters. A function type
before its universe gives it indices, which each alternative can state:

```text
let t :=
  | (a : b) : (i -> type u) -> (
    | d {y : c} (z : t a j, e) : t a k
  )

d      : ∀ {a : b} -> ∀ {y : c} -> (z : t a j, e) -> t a k
elim p : ∀ (d : m) -> ... -> ∀ {n : i} -> ∀ (x : t a n) -> p n x
p      : ∀ (n : i) -> t a n -> type v
m      : ∀ {y : c} -> ∀ (w : (z : t a j, e)) -> p j w.0 -> p k (d {y := y} w)
```

- A constructor takes the parameters as implicit inputs, then those that
  the alternative binds in braces. A parameter can be a level. The type
  expected of a constructor's call fixes them before its payload checks.
- Every occurrence of t in the declaration has the parameters a, so one
  induction is about a single a. Only the index differs. Neither j nor k
  can mention t.
- An alternative without a result builds t at its parameters. With an index
  it must state one. No index is guessed.
- An index lives in the universe of the sum or a smaller one, like a
  payload. A family can define paths between two indices, and a path in a
  larger carrier belongs to a larger universe.
- The declared payload decides which components are of type t. With
  `some : a -> option a` an element of `option (option nat)` gives the
  method no hypothesis.
- A sum without alternatives, `match` and recursive functions over a
  declared sum are not part of this stage.

Sums whose declarations need each other are one group, as chapter 8 says for
every recursive dependency. This stage finds it by the names that they use,
wherever they stand in the unit. Any other declaration that needs itself back
is rejected at the use that closes the cycle, since this stage has no recursive
functions:

```text
let t := | (a : type 0) : type 0 -> ( | c (a, s a) )
let s := | (a : type 0) : type 0 -> ( | n | d (t a, s a) )

elim (p, q) : ∀ (c : m) (n : q n) (d : k) -> r
m           : ∀ (w : (a, s a)) -> q w.1 -> p (c w)
k           : ∀ (w : (t a, s a)) -> p w.0 -> q w.1 -> q (d w)
r           : (∀ (x : t a) -> p x, ∀ (y : s a) -> q y)
```

- The families are declared first, then all constructors. No family's type
  can mention a sum of its group, and all have the same parameters.
- An occurrence of any sum of the group must be where one of the sum itself
  could be, at the parameters of the declaration. So the cycle through
  `s -> nat` in t and t in s is negative.
- An induction takes a tuple of motives, at most one for each sum of the
  group, and gives the tuple of their functions in the same order. Its
  methods are those of the constructors of these sums, in the order of the
  declarations. A single motive gives a single function.
- A component of a sum without a motive gives no hypothesis. So an induction
  about one sum of a group needs no method for the others.
- The kernel takes the group from the list of constructors that its sums
  share. This list starts with one of the oldest sum, and no sum of the group
  mentions a younger one that is not in it. So groups depend only on older
  groups.

## Sums with paths

An alternative of a [declared sum](#declared-sums) can end in a path between two
elements of the sum. `elim` takes a path over the motive for it. This is the stage
contract of the [dependent checker](../../compiler/dependent/sums.md#sums-with-paths):

```text
let t := | (a : b) : type u -> (
  | c d
  | s {x y : t a} (z : e) : l = r
)

s      : ∀ {a : b} -> ∀ {x y : t a} -> ∀ (z : e) -> l = r
elim p : ∀ (c : m) (s : n) (x : t a) -> p x
n      : ∀ {x : t a} (h : p x) {y : t a} (k : p y) (z : e) ->
         path {| i -> p (s z i)} (elim p c s l) (elim p c s r)

elim p c s (s z i) = s h k z i    with h = elim p c s x and k = elim p c s y
elim p c s (comp (t a) [f -> u] x)
  = box {| i -> p (to i)} [f -> elim p c s u] (elim p c s x)
```

- **Elements.** `s z` is a path without points of its own, and `s z i` is an element of
  the sum that is l at 0 and r at 1. It is not l elsewhere, so `s z` is not `refl` by
  conversion.
- **Ends.** l and r are elements of `t a` made of inputs and of the constructors before
  s. An end cannot hold an induction over t, since that would need the method for s.
- **Methods.** In the type of a method the inductions at the ends are computed. At a
  constructor that is its method, and at an input x the hypothesis h. At `f z`, for an
  input f with values in t a, it is the hypothesis for f at z.
- **Boxes.** A [composition](#composition) in such a sum is an element of its own, also
  if its base and all sides are the same constructor. An induction gives the box of the
  values, over `to i`, the part of the composition up to i. In a sum without paths
  constructors are still composed input by input.
- **Transport.** Along a line of parameters a constructor that is no path moves input by
  input. A point of a path and a box stay.
- **Not here.** A family with an index has no such alternative (E38), and no alternative
  ends in a path between paths or takes a path in its own sum (E38, E58). So pushouts and
  truncations to propositions are in, and quotients to sets are not.
- **Kernel.** It derives l and r with the constructors before s alone. It computes the
  type of the method from the methods that it has checked before.

## Numbers

`2 * (m + n)` and `n + m + (m + n)` are one number, whatever m and n are, and no
program should have to prove it. So conversion compares natural numbers by a normal
form: a sum of products, each with a numeral that counts it.

```lyren
let square :=
  | (m n : nat) : (m + n) * (m + n) = m * m + 2 * m * n + n * n -> refl
```

- **Conversion.** Two numbers with equal normal forms are equal by conversion. The
  order and the grouping of the parts do not matter, and a factor is any other term of
  type `nat`, compared by conversion itself. No fact of the context takes part, such as
  a proof of `m = n` among the inputs. So conversion stays decidable, and such a proof
  has to be used by a program.
- **Operands.** `+` and `*` take two values of type `nat`. A `u32` can wrap around and
  has other laws. After a level, `+` and a numeral still give a successor.
- **Order.** For two numbers, `x ≤ y` is a type in `type 0`. `x < y` is the type
  `x + 1 ≤ y`, and `≥` and `>` exchange the sides. `refl` proves `x ≤ y` if the normal
  form of y has each product of x at least as often. That holds for `m ≤ 3 * m + n`. It
  does not hold for `n ≤ n * n`, which is true and needs a proof.
- **Induction.** `elim` applied to a motive `p : nat -> type v` is the function
  `| (z : p 0) (s : ∀ (n : nat) -> p n -> p (n + 1)) (n : nat) -> elim p z s n`.
  `elim p z s 0` is z, and `elim p z s (n + 1)` is `s n (elim p z s n)`. So it
  computes on a numeral. For a number that is not known it takes a step only if the
  numeral at the end of its normal form is one or more: `elim p z s (n + 2)` takes two
  steps, and `elim p z s (m + n)` none.

A law that holds for all numbers but not by counting takes induction:

```lyren
let cong := opaque
  | {x y : nat} (h : x = y) (f : nat -> nat) : f x = f y ->
    elim (| (z : nat) (q : x = z) -> f x = f z) refl h

let sum : nat -> nat := elim (| (n : nat) -> nat) 0 (| (n s : nat) -> s + n + 1)

let step := opaque
  | (n : nat) (h : 2 * sum n = n * (n + 1)) : 2 * sum (n + 1) = (n + 1) * (n + 2) ->
    cong h (| x -> x + 2 * n + 2)

let law :=
  | (n : nat) : 2 * sum n = n * (n + 1) ->
    elim (| (n : nat) -> 2 * sum n = n * (n + 1)) refl step n
```

### Proofs of orders

`refl` proves an order by counting. All others follow from orders that are known, and
the operations of numbers build their proofs:

```lyren
let cell :=
  | (i j w h : nat) (p : i < h) (q : j < w) : i * w + j < h * w -> w * p + q

let squares :=
  | (a b : nat) (h : a ≤ b) : 2 * a * b ≤ a * a + b * b -> h * h
```

- **Sum.** For `h : a ≤ b` and `k : c ≤ d`, `h + k` proves `a + c ≤ b + d`.
- **Product.** `h * k` proves `a * d + b * c ≤ a * c + b * d`, which says that b - a times
  d - c is not negative. A number n next to a proof stands for a proof of `0 ≤ n`, so
  `n * h` proves `n * a ≤ n * b`. The product of two numbers is always a number, and a
  proof and a number have no sum.
- **Counting.** A proof of `p ≤ q` also proves `x ≤ y` if `y + p` has all products of
  `x + q` at least as often. This step has no sign. It happens where the type of a proof
  is known, as for an argument or the body of a clause with a result type.
- **Refutation.** Let x have all products of `y + 1` at least as often. Then no number
  satisfies `x ≤ y`, and for a motive `p : x ≤ y -> type v` the function `elim p` is
  `| (h : x ≤ y) : p h -> elim p h`. It has no method. So an arm that cannot run needs
  no value. The contradiction has to show for all numbers: `n < n` has a refutation, and
  `n ≤ 0` has none, since it holds for 0.
- **Conversion.** Two proofs of one order are equal by conversion. Nothing can tell them
  apart, since an order has no elimination but its refutation. So `(i, h)` and `(i, k)`
  are one element of `(i : nat, i < n)`, whatever h and k are.
- **Usage.** An order has no value when the program runs, and no code comes from its
  proof. So a proof can use erased inputs, and nothing counts how often an input that
  proves an order is used.

These rules prove all that [certificates](13-solver.md#search) of sums and products can.
A proof by contradiction starts from a split, `x ≤ y` or `y < x`. That is a program by
induction over both numbers and no rule.

## Opaque definitions

A law is used for its type. If conversion could still see its proof, each proof
that uses a law would carry the proofs of all laws below it. So a declaration can
close its body:

```lyren
let start := opaque
  | (n : nat) : n = n -> refl
```

`opaque` has this meaning only right after the `:=` of a top-level declaration and
in front of a body, as [`new`](10-elaboration.md#binding-and-identity) has its own.
Anywhere else it is a name like any other. A bar after it there starts the clauses of
a body, so group the bits of a name, as in `let y := (opaque | 4)`.

- Check the body against its type like any other. From then on the name is a
  constant of that type. It has no rule of computation, so `start 3` converts to
  itself alone and not to `refl`. Two opaque definitions with the same body are two
  constants.
- An opaque definition is no evidence for itself, also not through others. The
  kernel takes its type only after it has verified the body.
- The body is still there for the code. Closing it changes what conversion sees,
  not what the program does.
- A sum has constructors that must be seen, a level stands in types that compute
  with it, and two clauses need the type of their argument. None of them can be
  opaque.

Leave the word out where a type computes with the definition, as with a function in
an index or a path along which a value moves. The type of the result cannot decide
this. A path type can have more than one element, and `cong f refl` is `refl` only
as long as `cong` is open. The checker could close a definition on its own if it knew
that any two elements of the result type are equal. It has no such types yet.

## Soundness obligations

The trusted mathematical judgment is a small, independently specified
core. Treat elaboration, search, macros, inference and optimization as
untrusted. Before claiming soundness, publish machine-checked statements
and proofs for each supported fragment, with the following dependencies.

1. Prove weakening, substitution for terms, levels and dimensions, face
   restriction, conversion congruence and preservation of well-formed
   contexts. Prove checking sound relative to these declarative judgments.
2. For closed pure terms establish preservation and canonicity at nat
   and bool, and consistency (no closed inhabitant of void). Establish
   normalization and decidability for each advertised conversion fragment.
   Prove composition stable under substitution and Glue and HIT boundary
   equations coherent. A metatheorem for a different calculus is insufficient.
3. For a well-typed runtime configuration with a valid store and linear
   obligations, each step preserves typing, live permissions and cleanup
   ownership. A maximal run returns, emits an admitted effect, suspends
   under its protocol or diverges where allowed. Exclude stuck safe
   accesses and data races under stated scheduler and foreign assumptions.
4. Relate erasure to retained observations by simulation. Prove each
   lowering pass or check a translation certificate against source and
   target semantics, including traces, failure, resource bounds and ABI.
   Unsafe imports and device behavior are explicit hypotheses.

Keep a theorem ledger keyed by statement, semantic revision, dependencies,
checker build and admitted axioms. A missing proof, placeholder, circular
self-justification or unreviewed assumption blocks certification. Use
independent replay from a pinned checker outside the candidate compiler.
Publish the trusted base, including checker execution and hardware. The one of
the dependent checker is [written down](../../compiler/dependent/trusted.md).
A self-host fixed point or finite test pass certifies none of these claims.
