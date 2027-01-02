# Checked transport of owned values

[26 · Partial moves and destruction](26-destruction.md) · [Contents](README.md) · [28 · Computations and retained state](28-computation.md)

This contract restricts executable elimination of paths. A mathematical
equivalence alone cannot establish preservation of a runtime resource.
Keep ordinary paths, univalence and higher constructors available in the
pure fragment. Never turn logical equality into an ABI or ownership cast.

## Admissible execution

1. Form the family and check its faces, endpoints and universes in the
   kernel. Check both endpoints even if one implementation is unreachable.
   At a constant path use identity transport. Moving a linear argument
   through identity still consumes it exactly once.
2. Erase a reindexing only with a checked representation argument.
   Compare valid inhabitants, layout, alignment, drop requirements,
   address spaces, live loans, usage and capabilities at both ends.
   An erased index change cannot alter the executable representation.
   Equal byte sizes alone do not suffice. A changed retained length needs
   its own computation and bounds justification.
3. For executable transport along ua, check the equivalence and the
   computation witness relating transport to the forward map. For a
   resource-bearing family also require checked forward and inverse
   realizers respecting the resource contract below. Retain executable
   maps when they compute. Boolean negation must still flip true to false.
   Never promote a propositional computation theorem to a reduction rule.
4. Require all other executable transports to have a checked interpretation
   in the supported fragment. Block unsupported composition, missing
   evidence or dependent layout changes before lowering. Never infer an
   unchecked cast from a hole. A representation-changing operation that
   allocates or can fail belongs in an explicit effectful function.

## Reindexing a value

The [core binding](17-library.md) `env.core.proof.cast` has this schema,
with `a` a discrete integer index type (`nat`, a mathematical integer or
a fixed-width integer). Its proof input is explicit and erased.

```text
cast : {p : a -> type v} -> {x y @ 0 : a} -> (h @ 0 : x = y) -> p x -> p y
```

Determine the source type of `t` and expected result of `cast h t`
independently of the missing family. A declared result, argument position
or local annotation can supply the expectation. Do not search later uses.
Without that expectation require an explicit family. With a supplied
family check both applications directly.

For an omitted family, compare source and target after transparent
conversion, with the endpoints of `h` fixed. Keep equal subterms unchanged.
At a difference matching `x` on the left and `y` on the right, abstract
that whole pair over one fresh index. Otherwise descend together through
identical rigid type constructors, labels and argument positions. Respect
binder scope, nominal identity and opacity. Reject every unexplained
difference. Check the resulting family and both endpoints in the kernel.
There is no backtracking, inferred symmetry or rewrite by a nearby lemma.

For `h : n = m` the expected result `(token m, token n)` selects only
the first index of `(token n, token n)`. Expecting `(token m, token m)`
selects both. Neither follows from an unannotated `let u := cast h t`
alone. See the [examples](../tests/types/proofs/casts.lyr).

Require rule 2 above for the whole change, including the representation
of every live field. On success evaluate `t` once with its ordinary effects
and transfer its duties once. No test, allocation, copy or destructor is
introduced. This operation cannot cast between type paths or stand in for
a computing `transport`.

For a resource-bearing equivalence, call the chosen forward or inverse
function explicitly in a program. Its signature and body have the ordinary
usage, effect and cleanup checks. An equivalence proof never registers
these functions as implicit realizers for rule 3. In this profile there is
no direct executable `transport (ua e)` of an owner. Keep the pure
[computation laws](#checked-examples), including Boolean negation.
See [#10255](https://github.com/lyren-lang/lyren/issues/10255) and
[RUN.PROG.148–149](../tests/evaluation/programs/owner_proofs.lyr).

## Preservation obligations

For each direction check a single input-to-output transfer of linear
duties, including pending close results and partial state. Preserve
nonduplication, alias restrictions, initialized projections, provenance,
pinning and outlives bounds. Never turn shared permission into exclusive
permission. The destination cleanup must discharge the same obligations
exactly once on every exit. Realizers for pure transport must be total
and pure. Check their captures as well as their signatures.

Identity, inverse and composition must preserve these obligations.
Compose checked forward maps in path order and inverse maps in reverse
order. Require coherence on all overlapping faces, including ownership
at the joins. The kernel checks the evidence independently. Evidence
without runtime content can disappear only after those checks. An erased
witness cannot supply a retained instruction or select a destructor.

## Higher boundaries

For a higher constructor check each face after substituting its interval
endpoint. Compare restrictions on every nonempty intersection in the
same checked family. For an eliminator check that each higher method
restricts to the already supplied lower methods after substitution. A
circle eliminator must include the loop case with the correct base image
at both ends. Matching only points is insufficient. Reject unknown or
inconsistent boundary obligations. Do not assume uniqueness of paths.

This is a conservative acceptance boundary. See the [kernel profile](12-kernel.md) for composition and supported higher inductive types.
[Cases](../tests/transport.jsonl) describe independent kernel and lowering
judgments. Check the stated stage even when a later optimizer can erase
the entire term. A [model of systems](../../../tests/compiler/faces/README.md)
decides the four about boundaries. The others await an adapter.

## Checked examples

The dependent checker observes four parts of this contract.

- [PRF.POINT.002](../tests/evidence/paths/points.lyr) checks both ends
  of function extensionality by conversion.
- [PRF.GLUE.060](../tests/evidence/paths/moves.lyr) proves both inverse
  laws of Boolean negation and the coherence needed by `ua`. Transport
  sends true to false and false to true. The endpoints of the type path
  are both `bool`, so erasing it to the identity would fail both checks.
- [PRF.HIGHER.001 and 010](../tests/evidence/sums/higher.lyr) check a
  circle eliminator that reverses its loop and reject a loop method
  whose endpoints differ from the image of the base.
- [PRF.PATH.012, 014 and 015](../tests/evidence/paths/induction.lyr)
  carry an input of usage one across a path. One use transfers the duty.
  Two uses would give it to both results. Zero uses would abandon it.

These last checks decide usage in the source. Observing calls of an
actual destructor, the lifetime of a loan or a change of representation
requires the corresponding execution or lowering adapter. The
[face model](../../../tests/compiler/faces/rows.txt) keeps those rows
pending.
