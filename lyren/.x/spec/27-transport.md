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
