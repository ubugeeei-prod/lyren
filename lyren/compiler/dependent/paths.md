# Path types, refl and elim

The [dependent checker](README.md) has one path former, one proof of it and
one way to use a proof.
`x = y`, or `path x y`, is the type of paths from `x` to `y`, as in
[chapter 10](../../.x/spec/10-elaboration.md#binding-update-and-equality).
Conversion alone decides whether [`refl`](../../.x/spec/09-types.md#propositions-and-equality)
inhabits it.

```lyren
let id :=
  | (n : nat) : nat -> n

let id_path :=
  | (n : nat) : id n = n -> refl
```

- **Names.** Like `nat`, `path`, `refl` and `elim` are prelude names after every
  lexical and global name, so a unit can define its own, as the solver's
  kernel adapter does with a Leibniz `path`.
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
- **Conversion.** Paths compare carrier and endpoints. A path between `x`
  and `y` makes neither convertible to the other, and two proofs of one
  path stay apart.
- **Implicit inputs.** An argument of type `x = y` fixes the implicit
  inputs that its domain names as carrier or endpoints, as in
  `| {u : level} {a : type u} {x y : a} (h : x = y) : x = y -> h`.
- **Usage.** Endpoints index a type, so neither former demands a runtime
  value, even of an `@ 0` input. A proof is an ordinary value: an `@ 0`
  proof cannot be returned.

The [kernel](kernel.lyr) derives `type u` for a path type from its carrier's
universe and `x = x` for `refl`, and checks every endpoint against the
carrier. A checker that gave `refl` its expected type would still be caught.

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
- **Computation.** `elim p d refl` is `d`. Along an assumed path the term
  stays, so `refl` cannot prove that it equals `d`, even for a constant
  motive.
- **Usage.** Both the method and the path are used once. An `@ 0` input can
  be neither, except in a type. The motive is erased.
- **Code.** The [specializer](specialize.md) emits only terms without paths.
  The inputs of `main` are words and operations on words, so every proof
  there has reduced to `refl` and every induction to its method. An
  induction that stays is rejected (E47).

[lyren/std/proof/path.lyr](../../std/proof/README.md#proofs-about-paths) builds transport,
symmetry, transitivity and congruence on `elim`.

The kernel's rule has three premises: the path has a path type, the motive
has the type above for that carrier and start, and the method inhabits
`p x refl`. Every use passes through a transparent call, so the kernel also
checks an induction that has already reduced, with its path still a
variable. The [mutations](../../../tests/compiler/evidence/README.md#rechecking-closed-evidence)
93 to 106 break each premise. The [cases](../../.x/tests/evidence/paths/induction.lyr)
pin what the checker accepts.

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
