# Scoped syntax and typing for the predicative fragment

[Chapter 41](../../../lyren/.x/spec/41-semantics.md) separates a rule from
evidence about its implementation. [scope.lean](scope.lean) and
[rules.lean](rules.lean) model the structural rules of #11339. They use
Lean's initial environment and have no dependencies on Lyren code or
external packages.

Run these commands from the repository root with Elan on the path.
The [toolchain](lean-toolchain) pins Lean 4.30.0. No Lake build is needed.

```sh
mkdir -p .work
out=$(mktemp -d "$PWD/.work/reference.XXXXXXXX")
cd tests/dependent/reference
lean --version
lean -j 1 -DwarningAsError=true -o "$out/scope.olean" scope.lean
LEAN_PATH="$out" lean -j 1 -DwarningAsError=true rules.lean
```

Lean should report that the 32 declarations printed by the first file
and the 14 printed by the second have no axiom dependencies. These include all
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

## Exact typing

`Derives Γ t A` records a derivation using the rules below. Its context
is scoped. A separate `WellFormed Γ` requires each entry to have a universe
in the preceding context. This separation lets weakening apply to any
scoped extension. Use both judgments for typing in a valid telescope.
`WellFormed.lookup` proves that every type found there has a universe.

| Rule in `Derives` | Premises and result |
| --- | --- |
| `var`, `universe_rule` | Read the type from the telescope. A universe at ℓ belongs to the universe at its successor. |
| `pi`, `sigma` | A domain at ℓ and a fiber at k under the domain form a type at max(ℓ,k). |
| `lam`, `app` | Check both formation premises and the body at the fiber. Application checks the argument and substitutes it into the fiber. |
| `pair`, `fst`, `snd` | Check both formation premises, the first component at the domain and the second at the instantiated fiber. The [second projection](../../../lyren/.x/spec/12-kernel.md#dependent-pairs) substitutes the first projection. |
| `nat`, `zero`, `succ`, `nat_rec` | Naturals live at level zero. Check the base at P(0) and the step under k and ih of type P(k), with result P(succ k). |
| `bool`, `bit`, `bool_rec` | Booleans live at level zero. Check the branches at P(false) and P(true). Both recursors require a type family P and return P applied to the scrutinee. |
| `empty`, `abort` | The empty type lives at level zero. Elimination requires a target type and an inhabitant of the empty type. |

`Derives.rename_terms` and `Derives.weakening` transport a derivation
along a lookup-preserving map. `TypedSub` requires each replacement
to have the substituted type of its source variable. Under that premise,
`Derives.substitution` substitutes levels and terms simultaneously in
the term and its type. Discharging a binder (`Derives.instantiate_body`)
and changing only the levels (`Derives.levels`) are special cases.
`WellFormed.levels` transports the context formation proof as well.

Three checks distinguish rules that agree on closed examples.
`Derives.identity` refers to an older type under a lambda.
`Term.step_family` uses a nonconstant motive to distinguish the predecessor
from the induction hypothesis. `Derives.no_cumulativity` rules out assigning
the natural number type to a successor universe in this system.

## Boundary

These judgments use syntactically exact types. Conversion, context
conversion, normalization, preservation under reduction and correspondence
with a production checker remain open. The model excludes resizing, paths,
cubical extensions and runtime. It makes no certification claim for the
octet model.
