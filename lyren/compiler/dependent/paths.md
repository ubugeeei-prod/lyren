# Path types and refl

The [dependent checker](README.md) has one path former and one proof of it.
`path x y` is the type of paths from `x` to `y`, the explicit form of the
next dialect's [`x = y`](../../.x/spec/10-elaboration.md#binding-update-and-equality).
Conversion alone decides whether [`refl`](../../.x/spec/09-types.md#propositions-and-equality)
inhabits it.

```lr
let id :=
  | (n : nat) : nat -> n

let id_path :=
  | (n : nat) : path (id n) n -> refl
```

- **Names.** Like `nat`, `path` and `refl` are prelude names after every
  lexical and global name, so a unit can define its own, as the solver's
  kernel adapter does with a Leibniz `path`.
- **Formation.** The left endpoint gives the carrier `a`, and `path x` is
  a function on `a`, so it can stand where `a -> type u` is expected. The
  right endpoint must inhabit `a` (E37). A path in `a : type u` lives in
  `type u` too, as [spec 11](../../.x/spec/11-levels.md#inference) states,
  so `path nat u32` lives in `type 1`. A bare `path` has no carrier (E36).
- **Introduction.** `refl` takes the left endpoint of the expected path
  type, and its own type `path x x` must convert to that type (E38, or E37
  as an argument). Any other expected type, or none, gives it no type (E38).
- **Conversion.** Paths compare carrier and endpoints. A path between `x`
  and `y` makes neither convertible to the other, and two proofs of one
  path stay apart.
- **Implicit inputs.** An argument of type `path x y` fixes the implicit
  inputs that its domain names as carrier or endpoints, as in
  `| {u : level} {a : type u} {x y : a} (h : path x y) : path x y -> h`.
- **Usage.** Endpoints index a type, so neither former demands a runtime
  value, even of an `@ 0` input. A proof is an ordinary value: an `@ 0`
  proof cannot be returned.

The [kernel](kernel.lr) derives `type u` for a path type from its carrier's
universe and `path x x` for `refl`, and checks every endpoint against the
carrier. A checker that gave `refl` its expected type would still be caught.

There is no elimination yet: no transport, path induction or symmetry, and
no `=` spelling. Without them an assumed path can only be passed on. These
programs are also rejected, although their paths are well formed:

- A numeral on the left is a `u32`, so `path 3 n` rejects a nat `n` while
  `path n 3` checks.
- A clause that binds the level of its signature,
  `forall (u : level) -> ...`, loses the expected type below that binder,
  so `refl` there needs a written result.
- Any transparent call, which includes `path x y`, fails the kernel (E38 at
  the declaration) under a level inserted for an unbound name, as in
  `| {a : type u} (x : a) : path x x -> refl`. Write `{u : level}` first.
