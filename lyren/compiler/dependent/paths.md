# Path types, refl, points and elim

In the [dependent checker](README.md) `x = y`, or `path x y`, is the type of paths
from `x` to `y`, as in
[chapter 10](../../.x/spec/10-elaboration.md#binding-update-and-equality).
A path is `refl` or is given by [its points](#points-of-a-path), and
[`elim`](#path-induction) uses it. Conversion alone decides whether
[`refl`](../../.x/spec/09-types.md#propositions-and-equality) inhabits a path type.

```lyren
let id :=
  | (n : nat) : nat -> n

let id_path :=
  | (n : nat) : id n = n -> refl
```

- **Names.** Like `nat`, `path`, `refl` and `elim` are prelude names after every
  lexical and global name, so a unit can define its own.
- **Notation.** `=` binds more tightly than an arrow and forms no chain
  (E31), so a nested path type needs parentheses. A numeral on its left
  takes the type of the right endpoint, as in `3 = n`. Messages and hover
  print a path type as `(x = y)`.
- **Formation.** The left endpoint gives the carrier `a`, and `path x` is
  a function on `a`, so it can stand where `a -> type u` is expected. The
  right endpoint must inhabit `a` (E37). A path in `a : type u` lives in
  `type u` too, as [spec 11](../../.x/spec/11-levels.md#inference) states,
  so `path nat u32` lives in `type 1`. A bare `path` has no carrier (E36).
- **Introduction.** `refl` takes the left endpoint of the expected path
  type, and its own type `x = x` must convert to that type (E38, or E37
  as an argument). Any other expected type, or none, gives it no type (E38).
- **Conversion.** Path types compare carrier and endpoints. A path between `x`
  and `y` makes neither convertible to the other, and two proofs of one
  path stay apart.
- **Implicit inputs.** An argument of type `x = y` fixes the implicit
  inputs that its domain names as carrier or endpoints, as in
  `| {u : level} {a : type u} {x y : a} (h : x = y) : x = y -> h`.
- **Usage.** Endpoints index a type, so neither former demands a runtime
  value, even of an `@ 0` input. Whoever reads an end [uses it](#usage-of-an-end).
  A proof is an ordinary value: an `@ 0` proof cannot be returned.

The [kernel](kernel_paths.lyr) derives `type u` for a path type from its carrier's
universe and checks every endpoint against the carrier. `refl` keeps its point x
alone. The kernel derives `x = x` for it at the type of x, so a checker that gave
`refl` its expected type would still be caught.

## Points of a path

A path has a point at each place between its ends. A clause gives a path by its
points, with a dimension `i` for the place. [Chapter 12](../../.x/spec/12-kernel.md#paths-by-points)
has the contract.

```lyren
let fun_ext :
  ∀ {a : type 0} ->
    ∀ {b : a -> type 0} ->
    ∀ {f g : ∀ (x : a) -> b x} -> (∀ (x : a) -> f x = g x) -> f = g :=
  | h i x -> h x i

let back : ∀ {a : type 0} -> ∀ {x y : a} -> x = y -> y = x :=
  | p i -> p (¬i)

let along :
  ∀ {a : type 0} ->
    ∀ {b : a -> type 0} ->
    ∀ (f : ∀ (x : a) -> b x) ->
    ∀ {x y : a} -> ∀ (p : x = y) -> path {| i -> b (p i)} (f x) (f y) :=
  | f p i -> f (p i)
```

- **Clause.** Where a path is expected, the next name of a clause is a dimension.
  In `| h i x -> h x i` the name `h` is an input, `i` a dimension and `x` an input of
  the functions f and g. At 0 the clause gives `| x -> f x` and at 1 `| x -> g x`.
  These must convert to the ends of the path type, or E38 names `i`.
- **Point.** `p r` is the point of the path p at r. `p 0` and `p 1` are its ends by
  conversion, whatever p is.
- **Dimensions.** r is `0`, `1`, a dimension or made of others with `¬`, `∧` and `∨`,
  which can also be written `!`, `&&` and `||`. They bind as in the
  [next dialect](../../syntax/README.md#grammar).
  A dimension is no value, so `| x i -> i` is rejected, and so is `p n` for a nat n
  (E37).
- **Line.** `path {| i -> a} x y` goes from `x : a` at 0 to `y : a` at 1, and the type
  a can differ in between. `refl` and `elim` take a path in one type. They reject a
  line that varies, even if its ends agree.
- **Conversion.** Two clauses are equal if their points are. A path p that is a
  variable is not equal to `| i -> p i`, and `refl` not to `| i -> x`.
- **Implicit inputs.** An argument of a path type over a line fixes both ends and the
  type at 0, but not the line.
- **Usage.** A dimension has no usage. A clause is one value, so it uses `x @ 1` once
  in `| i -> x`. `p 0` uses p and also [the end](#usage-of-an-end) that it gives.
- **Code.** The point of `refl` or of a clause is computed. An induction along a clause
  is a [transport](#transport). It has no code (E47) if that stays.

A clause converts to a function by [its values](../../.x/spec/12-kernel.md#eta-for-functions),
so the ends of `fun_ext` are f and g. Without that rule they would be `| x -> f x`
and `| x -> g x`.

The kernel's rules are in [kernel_paths.lyr](kernel_paths.lyr). A clause is a record
with the key of its dimension and the point, and a dimension term is a list as in
[faces.md](faces.md#terms-and-faces). The cases for
[points](../../.x/tests/evidence/paths/points.lyr) and
[lines](../../.x/tests/evidence/paths/lines.lyr) pin what the checker accepts. The
[damaged evidence](../../../tests/compiler/evidence/mutations.md)
breaks each premise of the kernel once.

## Path induction

[Chapter 12](../../.x/spec/12-kernel.md#path-induction) gives the contract.
`elim p` takes a motive `p : ∀ (z : a) -> x = z -> type v` and is
the function `| (d : p x refl) {z : a} (h : x = z) : p z h`.

```lyren
let carry :=
  | (f : nat -> type 0) (x y : nat) (h : x = y) (w : f x) : f y ->
    elim (| (z : nat) (q : x = z) -> f z) w h
```

- **Motive.** Its own type fixes the carrier, the start `x` and the level.
  A motive that returns no type, takes no path or lets the start move is
  rejected (E37). A bare `elim` has no motive (E36).
- **Method and path.** They are ordinary arguments. A method that does not
  inhabit `p x refl` and a path from elsewhere are rejected (E37). The end
  is read off the path. A bare `refl` gives no path type, so name a proof
  before passing it here.
- **Computation.** `elim p d refl` is `d`. Along a clause such as `fun_ext h` it is
  a [transport](#transport) of `d`. Along an assumed path the term stays, so `refl`
  cannot prove that it equals `d`, even for a constant motive.
- **Usage.** Both the method and the path are used once. An `@ 0` input can
  be neither, except in a type. The motive is erased.
- **Code.** The [specializer](specialize.md) emits only terms without paths.
  The inputs of `main` are words and operations on words, so every proof
  there has reduced to `refl` and every induction to its method. An
  induction or a transport that stays is rejected (E47).

[lyren/std/proof/path.lyr](../../std/proof/README.md#proofs-about-paths) builds transport,
symmetry, transitivity and congruence on `elim`.

The kernel's rule has three premises: the path has a path type, the motive
has the type above for that carrier and start, and the method inhabits
`p x refl`. Every use passes through a transparent call, so the kernel also
checks an induction that has already reduced, with its path still a
variable. The [mutations](../../../tests/compiler/evidence/mutations.md)
93 to 106 break each premise. The [cases](../../.x/tests/evidence/paths/induction.lyr)
pin what the checker accepts.

## Transport

An induction along a path by its points moves its method along a line of types. At
each point of the path the motive gives one type of that line.
[Chapter 12](../../.x/spec/12-kernel.md#transport) has the rules.

```lyren
let fun_ext :=
  | (f g : nat -> nat) (h : ∀ (n : nat) -> f n = g n) : f = g -> (| i n -> h n i)

let carry :=
  | (f g : nat -> nat) (h : ∀ (n : nat) -> f n = g n) (r : f 2 = 5) : g 2 = 5 ->
    elim (| (k : nat -> nat) (q : f = k) -> k 2 = 5) r (fun_ext f g h)
```

- **By the type.** A number, a `bool` and a type stay what they are. A function takes
  its input back to the start of the line, and its result moves to the end. A pair moves
  component by component, and a constructor of a sum with parameters input by input.
  A path moves point by point, and there it is a [composition](#composition).
- **What stays.** `carry` is accepted, but its proof stays, because r is assumed. So
  does a value of an assumed type, an element of a family with an index and an element
  of a sum with parameters that is no constructor. Such a term prints as
  `(transport {| i -> a} x)`, which no program can write.
- **Constant lines.** A line that is one assumed type at every point still keeps the
  transport. Only `refl` is known to be constant. So `| i -> x` and `refl` are two paths
  for conversion. [A program](../examples/dependent/constant.lyr) proves that they are
  equal.
- **Implementation.** [transport.lyr](transport.lyr) computes for the checker and the
  kernel. A transport keeps the line, the face where it is known to be constant and x.
  The kernel derives the type at the end of the line. For that the line must be one of
  types, x must have the type at the start, and on each cell of the face the line must
  not change. The cases for [transport](../../.x/tests/evidence/paths/transport.lyr) and
  the [damaged evidence](../../../tests/compiler/evidence/mutations.md) test this.

## Usage of an end

`refl` is a path from n to n also for an `@ 0` input n. So the end of a path can give a
value that nobody was allowed to use, and the count has to come where the end is read:

```lyren
let same : ∀ (n @ 0 : nat) -> n = n :=
  | (n @ 0 : nat) -> refl

let read :=
  | (n : nat) : nat -> same n 0
```

- **An end.** For `p : x = y`, `p 0` uses p and all that x uses, `p 1` p and all that y
  uses. With `n @ 0` in `read` it is rejected (E49). In a type and in an argument for an
  `@ 0` input it uses nothing, as everything there.
- **Another place.** `p i` uses only p. It belongs to a clause around it, which is a
  path with ends of its own.
- **A transport.** One that stays uses its element and each path whose points its line
  goes through. The rest of the line is a type.
- **Normal forms.** The checker counts in the normal form of the end. So `m * 0` does not
  use m, while `m * (n + k)` uses it twice and is rejected for `m @ 1`. Two
  [joined paths](#composition) hold their ends, so they use them.

Only [the count](uses.lyr) knows this. The kernel does not look at usage in a body.

## Composition

A path has ends, so its points alone do not say how it moves. The ends move as well,
and they close a box with the point as its base. That gives one path after the other,
[with its points](../examples/dependent/compose.lyr).

```lyren
let along :=
  | {a : type 0} {x y : a} (p : x = y) : x = y -> (| i -> p i)

let join :=
  | {a : type 0} {x y : a} (p : x = y) {z : a} (q : y = z) : x = z ->
    elim (| (w : a) (r : y = w) -> x = w) (along p) (along q)
```

- **Points.** An assumed path has no points that the checker knows, so its transport
  stays. `along p` has them, and `join p q` is a path by its points then.
- **By the type.** Chapter 12 has [the rules](../../.x/spec/12-kernel.md#composition).
  Functions, pairs, constructors and paths are composed part by part, and numbers do not
  change.
- **What stays.** Over an assumed type and in a
  [sum with paths](sums.md#sums-with-paths) the box prints as
  `(compose {| i -> f -> u, g -> v} x)`, with x as the base and the sides u and v on the
  faces f and g. No program can write that either. So `join p (| i -> y)` is not p by
  conversion, and [the kernel says so](../examples/dependent/reject/compose.lyr).
- **Size.** A pair whose second type names the first component moves over the places of
  that one. Where such pairs hold paths between paths again, the normal form multiplies
  with each level and can end in E39.
- **Implementation.** [composition.lyr](composition.lyr) computes for the checker and the
  kernel, next to transport.lyr. The [cases](../../.x/tests/evidence/paths/composition.lyr)
  and the [damaged evidence](../../../tests/compiler/evidence/mutations.md) test each rule
  and each premise of the kernel.

## Equal types

`ua` takes an equivalence between two types to a path from one to the other. An
equivalence is a map f with an inverse g and three proofs. They say that each y comes
from one x alone, which is g y.

```lyren
let itself :=
  | (a : type 0) : a = a -> (
    ua (| (x : a) -> x) (| (x : a) -> x) (| (y : a) -> refl)
      (| (y x : a) (q : y = x) -> q)
      (| (y x : a) (q : y = x) -> elim (
        | (z : a) (r : y = z) -> path {| i -> y = r i} refl r
      ) refl q)
  )

let start :=
  | (a : type 0) : itself a 0 = a -> refl
```

- **The proofs.** [Chapter 12](../../.x/spec/12-kernel.md#glued-types) has their types.
  [An example](../examples/dependent/equivalence.lyr) makes the last two from the usual
  laws `y = f (g y)` and `g (f x) = x`, if these fit together.
- **Between the ends.** `itself a` starts and ends at a, but between them it is a type
  of its own. So it is not `refl` by conversion. A glued type prints as
  `(glue {i -> (t, f)} a)`, with the map f from t to a on the face i. No program can
  write that.
- **What computes.** `ua f g s c d` is a at 0 and b at 1. Nothing moves along it yet. An
  induction along it is accepted, but its transport stays, and `refl` does not prove that
  the result is f x. [The plan](cubical.md#glued-types) has the rule.
- **Implementation.** [glue.lyr](glue.lyr) makes a glued type for the checker and the
  kernel, [univalence.lyr](univalence.lyr) has the type of `ua` and
  [kernel_glue.lyr](kernel_glue.lyr) the rule of the kernel. The
  [cases](../../.x/tests/evidence/paths/glue.lyr), the
  [attacks](../../../tests/soundness/README.md) and the
  [damaged evidence](../../../tests/compiler/evidence/mutations.md) test each premise.

## Limits

These programs are rejected, although their paths are well formed:

- `path` reads its left endpoint first, and a numeral there is a `u32`. So
  `path 3 n` rejects a nat `n`, while `3 = n` and `path n 3` check.
- A clause that binds the level of its signature,
  `∀ (u : level) -> ...`, loses the expected type below that binder,
  so `refl` there needs a written result.
- A transparent call fails the kernel (E38 at the declaration) under a level
  inserted for an unbound name, be it of a function, `elim`, `p.0` or `path`.
  So `| {a : type u} (x : a) : path x x -> refl` fails, while the same clause
  with `x = x` checks. Write `{u : level}` first.
