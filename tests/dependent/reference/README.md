# Scoped syntax for the predicative fragment

[Chapter 41](../../../lyren/.x/spec/41-semantics.md) separates a rule from
evidence about its implementation. [scope.lean](scope.lean) is a reference
model for the first step of #11339. It uses Lean's initial environment and
has no dependencies on Lyren code or external packages.

Run these commands from the repository root with Elan on the path.
The [toolchain](lean-toolchain) pins Lean 4.30.0. No Lake build is needed.

```sh
cd tests/dependent/reference
lean --version
lean -j 1 -DwarningAsError=true scope.lean
```

Lean should report that all 28 declarations named in the final
`#print axioms` commands have no axiom dependencies. These include all
public theorems and both traversals. The model constructs the newest
index and splits a finite index directly. In this toolchain the default
finite numeral and elimination helpers depend on `propext`.

## What the proofs cover

In `Term u d n`, the three counts are the level schema, dimension context
and term context lengths. Each variable is a finite index in its own
context. This fragment has no dimension constructors. Term index zero is
the newest binder. Renaming or substituting under a binder keeps zero
fixed and shifts outer variables. The substitution also weakens every
replacement under the binder.

| Rule | Model | Evidence |
| --- | --- | --- |
| [Universe schemas](../../../lyren/.x/spec/11-levels.md#level-expressions) | `Level.eval` gives zero, a variable, successor and maximum their natural number meanings | `Level.eval_subst` and `Level.equal_subst` preserve evaluation and equality under instantiation |
| Dependent products and sums | The domain uses the original context and the fiber extends it once | `Term.rename_comp` and `Term.subst_comp` lift the pointwise premise over the fiber |
| Function introduction and elimination | A lambda extends the context once. Application keeps both operands at the same depth | `Term.instantiate_weaken` removes a fresh binder unused by the body. `Term.instantiate_under_lam` checks capture avoidance under a second lambda |
| Natural and Boolean elimination | A motive binds the scrutinee. A natural successor branch binds the predecessor and the induction hypothesis in that order | `Term.instantiate_under_step` shifts the replacement twice. The composition proofs lift their premises twice |
| Pair introduction, projections and empty elimination | All immediate subterms use the current context | The same structural induction covers both operands and each projection |

The proofs quantify over substitutions into any target scope. The
mixed laws `Term.subst_rename` and `Term.rename_subst` allow a renaming on
either side of substitution. Identity and composition use pointwise
hypotheses, so they do not require an equality of functions.

## Looking up a variable

A telescope stores each entry in the scope of its predecessors. For
`Γ, x : A`, looking up `x` returns `A` weakened once. Looking up an older
variable weakens the type found in `Γ` once as well. This keeps free indices
in both types pointing to their original entries.

`Context.Preserves` says that renaming a variable's type gives the type at
its renamed index. Identity, weakening and composition preserve lookup.
Under a new binder the target telescope must add the renamed domain
(`Context.extend_renaming`). Instantiating level variables commutes with
lookup and preserves the same renaming (`Context.lookup_levels` and
`Context.preserve_levels`).

For an application, the codomain is instantiated with the argument.
`Term.rename_instantiate` and `Term.subst_instantiate` show that renaming or
substituting the result gives the same syntax as acting on the argument
and lifting the action over the binder of the codomain.

## Boundary

These are laws of scoped syntax. Declaring a type requires further
judgments for well-formed telescopes, typing and conversion. The model
does not yet prove preservation of those judgments, context conversion,
normalization or correspondence with a production checker. It has no
cumulativity rule, resizing, path operations, cubical extensions or runtime.
It makes no certification claim for the octet model.
