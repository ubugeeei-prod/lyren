# Typing and conversion for the predicative fragment

[Chapter 41](../../../lyren/.x/spec/41-semantics.md) separates a rule from
evidence about its implementation. [scope.lean](scope.lean),
[equations.lean](equations.lean) and
[rules.lean](rules.lean) model the structural rules of #11339. They use
Lean's initial environment and have no dependencies on Lyren code or
external packages.

After boot, run `./x reference_replay --jobs 1` from the repository root
with Elan on PATH. The
[CI input check](../../../.x/ci/README.md#predicative-reference-proofs)
compares the reviewed files without invoking Lean. To check changes to
the model before updating those inputs, run the module commands below.
The [toolchain](lean-toolchain) pins Lean 4.30.0. No Lake build is needed.

```sh
mkdir -p .work
out=$(mktemp -d "$PWD/.work/reference.XXXXXXXX")
cd tests/dependent/reference
lean --version
lean -j 1 -DwarningAsError=true -o "$out/scope.olean" scope.lean
export LEAN_PATH="$out"
lean -j 1 -DwarningAsError=true -o "$out/equations.olean" equations.lean
lean -j 1 -DwarningAsError=true -o "$out/rules.olean" rules.lean
lean -j 1 -DwarningAsError=true audit.lean
```

Lean should report no axiom dependencies for all printed declarations
(32 in scope, 4 in equations and 30 in rules). These include all public
theorems and both traversals. The model constructs the newest
index and splits a finite index directly. In this toolchain the default
finite numeral and elimination helpers depend on `propext`.

[The audit](audit.lean) reads the three compiled modules and checks every
declaration with `Lean.collectAxioms`, including private proofs and generated
lemmas. It checks that the only direct imports beyond `Init` are `scope`
for `equations` and `equations` for `rules`. The audit itself imports Lean's
inspection tools. These imports stay outside the model.

The full pass covers 214 declarations in `scope`, 56 in `equations` and
123 in `rules`. It includes the named checks above. The model disables
automatic constructor injectivity lemmas because Lean uses `propext` to
generate the `injEq` lemmas. To exercise the audit in a disposable copy,
remove `set_option genInjectivity false` and rebuild all three modules.
The named checks still pass, but the audit must reject the dependency.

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

## Typing rules

`Derives mode Γ t A` records a derivation using the rules below.
`exact_types` requires syntactic agreement. `conversion` also admits the
conversion rule described below. A separate `WellFormed mode Γ`
requires each entry to have a universe in the preceding context.
This separation lets weakening apply to any scoped extension. Use both
judgments for typing in a valid telescope.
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
the natural number type to a successor universe in exact mode.

## Computational conversion

[Equations](equations.lean) give the least equivalence on scoped terms
closed under every term constructor and the following rules.

| Equation | Computation |
| --- | --- |
| `levels` | Universes agree when their levels evaluate equally at every valuation. |
| `beta` | Applying a lambda instantiates its body. |
| `proj_left`, `proj_right` | Projecting a pair selects the corresponding component. |
| `bool_false`, `bool_true` | Recursion on a bit selects its branch. |
| `nat_zero`, `nat_succ` | At zero return the base. At a successor instantiate the step with the predecessor and the recursive result. |

`Term.run_step_order` checks the order of both binders. The recursive
result weakens before it replaces the inner variable. The predecessor
replaces the remaining variable. `Equation.rename_terms` and
`Equation.substitution` prove stability of the equations, including
both instantiations and equality under arbitrary level assignments.

An equation alone gives no typing evidence. Following the
[checking boundary](../../../lyren/.x/spec/11-levels.md#checking-boundary),
`Converts Γ a b A` requires both endpoints to check at A. The
`Derives.convert` rule changes a term's type only when both types have
the same universe and their equation holds. The structural proofs above
cover both modes. `Converts.beta` uses typed instantiation to check the
reduct at the instantiated fiber. Renaming, weakening, substitution and
level substitution preserve the checked comparison.

## Context conversion

`Change Γ Ξ` builds two telescopes together. Each old entry must have a
universe in its original prefix. In the new prefix both entry types must
check at that universe and convert. `Change.formed` recovers both context
formation proofs. `Change.lookup` uses conversion in reverse at the newest
variable and weakening for every older one. This makes the identity map a
typed substitution from the old telescope into the new. Consequently
`Derives.change_context` and `Converts.change_context` transport typing
and conversion without changing any terms.

The relation admits identity, reversal and level substitution.
`Change.selected_type` replaces Nat by a type computed by Boolean
recursion. This tests a change between syntactically different types.

## Boundary

The equations cover computation on the listed constructors. Intermediate
steps in a chain of scoped equations have no typing premise. This model
does not yet establish normalization, preservation under reduction,
consistency, or agreement with production conversion. It excludes eta,
global definitions, resizing, paths, cubical extensions and runtime.
It makes no certification claim for the octet model.
