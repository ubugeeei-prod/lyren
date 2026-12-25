# Universe schemas and conversion

[10 · Elaboration and checked evidence](10-elaboration.md) · [Contents](README.md) · [12 · Checking, computation and evidence](12-kernel.md)

**Next dialect.** A schema binder ranges over finite universe levels at
declaration instantiation. It is a separate judgment, even when printed
as `{u : level}`. It is not a value binder in a dependent function.
Allow a prefix of explicit or inferred schema binders before the term
telescope. Never store, return, inspect or dispatch on such a level at
runtime. A first-class function obtained from a schema has instantiated
levels. Higher-rank type quantification still works at checked levels.

```lyren
let id : {u : level} -> {a : type u} -> a -> a :=
  | x -> x

let small  := id nat
let larger := id (type 0)
```

For small, a is type 0 and u is 1. For larger, a is type 1 and u is 2.
Each use freshens the schema. No runtime argument carries either level.

## Level expressions

The kernel accepts zero, schema variables, successor and binary maximum.
Numerals abbreviate successors of zero. Normalize to a constant floor
and a finite map of variables to natural offsets. Evaluate by taking
the maximum of the floor and every assigned level plus its offset.
Successor increments all entries including the floor. Maximum combines
floors and keeps the larger offset for each common variable. Canonicalize
by raising the floor to at least every offset, since levels are nonnegative.
Sort by binder position and compare canonical forms modulo binder renaming.
Use exact arithmetic. Resource exhaustion never wraps a level.

For example, max(u + 1, u, 1) normalizes to u + 1. The forms u and
max(u, 1) differ at zero. A strict self-bound u + 1 <= u is impossible.
The bound u <= u is harmless. Inequalities used in solving constraints
do not create a subtyping or implicit lifting rule.

## Inference

1. Bare type introduces a level metavariable. Explicit schema parameters
   are rigid. Equal repeated names share a binder within a signature.
   Create fresh flexible instances at independent uses.
2. A universe at u has sort type (u + 1). For a dependent function or
   pair with domain of sort type u and fiber of sort type v, use type
   (max u v). Thus binding a type in type u contributes u + 1. A path
   between elements of a fixed type in type u also lives in type u.
3. Substitute solved equations, normalize and collapse mutually implied
   equalities. Reject inconsistent constraints, including strict cycles.
   Never orient a disjunction by declaration order. For example, with
   unknowns x and y, max(x, y) = 1 alone fixes neither variable.
4. Generalize remaining eligible independent signature levels under the
   ordinary generalization restrictions. Verify the constraints for every
   assignment to the resulting schema. At use sites require uniquely
   determined observable levels. Report an unresolved obligation when
   incomparable choices remain. Never silently choose zero or insert
   a lift. No unsolved metavariables may reach a checked interface.
5. Export canonical schemas in dependency order. Expanded queries expose
   instantiations. Reordering maximum arguments cannot invalidate a client
   through a changed level fingerprint alone.

## Checking boundary

Compare terms at a common checked type. Use only kernel computation
rules and admitted terminating transparent definitions. Keep opaque
definitions closed across optimization and cache boundaries. Local
rewrites and external evidence must yield checked terms. A path proof
cannot make two neutral endpoints definitionally equal.

Keep conversion resources separate from proof-search resources. An
implementation limit suspends or rejects the current check as incomplete.
Never cache it as disequality, reuse it to refute a proposition, choose
another overload or publish a partially checked interface. Explicit
evidence remains checkable with automation disabled.

[Cases](../tests/types/levels/README.md) use independent mathematical judgments.
Variables are rigid unless identified as unknowns. A blocked judgment
requires further information and cannot be published as accepted.
[Suite 46](../../../tests/compiler/levels/README.md) checks each case that has
a source with the [dependent checker](../../compiler/dependent/). No claim
about the bootstrap dialect follows.
