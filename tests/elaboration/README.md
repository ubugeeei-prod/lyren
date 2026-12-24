# Elaboration acceptance tests

The [next-dialect contract](../../lyren/.x/spec/10-elaboration.md) has two test layers.

## Running now

The [packaged CLI suite](../../lyren/build/tests/check.lyr) runs these files
through `lyren check --dependent` and `lyren --ai check --dependent`. It checks
status, silence on acceptance and presence of a diagnostic on rejection.
The same source can be replayed directly, for example
`lyren check --dependent tests/dependent/evidence.lyr`.

| Input | Expected result |
| --- | --- |
| [evidence](../dependent/evidence.lyr) | Accept identity at two types, alias conversion under an abstract family and selection by input domain. |
| [rank two](../dependent/rank_two.lyr) | Use one universally quantified argument at u32 and bool in the same body. |
| [monomorphic argument](../dependent/reject/monomorphic.lyr) | Reject an argument restricted to u32 even if the consumer only uses that instance. |
| [opaque index](../dependent/reject/opaque_index.lyr) | Reject replacing an arbitrary index with seven. |
| [alias split](../dependent/reject/alias_split.lyr) | Reject treating a transparent alias as a disjoint overload head. |
| [unknown domain](../dependent/reject/unknown_domain.lyr) | Reject dispatch on a generic value, even with a single concrete caller. |
| [unused arm](../dependent/reject/unused_arm.lyr) | Reject the unused clause that promises a type but returns a Boolean value. |

## Cases moved to the conformance tree

The rows of the former cases.jsonl are conformance cases with their IDs
as `legacy`. The eight rows of [binding and identity](../../lyren/.x/spec/10-elaboration.md#binding-and-identity),
from `alias` to `migrated_head`, are TYP.IDENT.001 to 008 in the
[identity shard](../../lyren/.x/tests/types/identity/origins.lyr). Their
`property` notes are its comments. The two rows of the earlier full
language say `dialect := draft`, which no adapter reads, and the three
declarations alone claim their `identity`, a new nominal origin
(`fresh`) or that of `u64`, compared by origin, not by name. All stay
pending. The same source in `legacy_head` and `next_head` must yield
different identities, `migrated_head` migrates the former, and both
clients, `legacy_identity` and `migrated_identity`, must still fail.

The rows of [omitted names](../../lyren/.x/spec/10-elaboration.md#which-names-can-be-omitted),
from `latin` to `later`, are now INF.NAME.001 to 012 in the
[name shard](../../lyren/.x/tests/inference/names/shorthand.lyr), and the
rows of the [steps to an explicit term](../../lyren/.x/spec/10-elaboration.md#from-source-to-an-explicit-term),
from `inferred` to `escape`, are TYP.TERM.001 to 013 in the
[term shard](../../lyren/.x/tests/types/terms/steps.lyr), with their former
IDs as `legacy`. Each claims the check of its unit, and each rejection a
rule and place.

## Runtime indices

The cases of the [runtime index rules](../../lyren/.x/spec/10-elaboration.md#runtime-indices)
are [TYP.INDEX](../../lyren/.x/tests/types/indices/reads.lyr). They replace
the `runtime_` rows of the former cases.jsonl, keep those IDs as `legacy` and
name the rule that each rejection breaks.

## Borrowed views

The rows of the former views.jsonl, one public oracle per scenario under
the [view contract](../../lyren/.x/spec/10-elaboration.md#borrowed-views),
are now INF.VIEW.001 to 022 in the [view shards](../../lyren/.x/tests/inference/views/),
with their former IDs as `legacy` and their sources byte for byte. Each
is an expression checked in the `environment` that its case names, the
row's context, which the shard comments define. Each accepted row's core
adjustment is the case's `observation`, and each rejection names a rule,
a place and, as its message, the row's failed obligation. A missing
checker feature, broken setup or parser failure is unsupported. All are
pending, and all are required for publication, beyond the internal
built-in milestone of [builtins.lyr](../../lyren/.x/tests/inference/views/builtins.lyr).

## Higher-rank parameters

The rank rows are now INF.RANK.001 to 014 in the
[rank shards](../../lyren/.x/tests/inference/rank/), with their former IDs
as `legacy`. Each accepted case states the whole inferred type of
`target`, whose first domain is the row's expected one, and each
rejection a rule and place of the
[contract](../../lyren/.x/spec/10-elaboration.md#higher-rank-parameters).
All are pending: they await the full-language adapter, including implicit
insertion and inference from independently known whole-function uses.
Also compare the inferred core of `from_use` with `written` up to binder
renaming and omitted arguments, and never reorder runtime results. The
two explicit CLI controls above run today.

## Binding, update and equality

The `syntax_` rows are now SYN.BIND.001 to 018 in the
[binding shards](../../lyren/.x/tests/syntax/bindings/), with their former
IDs as `legacy`. The conformance runner compares each tree, which keeps
the roles of the [next dialect](../../lyren/.x/spec/10-elaboration.md#binding-update-and-equality),
and lays each source out again. Three are syntax errors. Each other case
also claims the check of its unit, and each rejection a rule and place.
All checks are pending. An immutable update must reach permission
checking, never a syntax failure. The values that `syntax_float`,
`syntax_update` and `syntax_swap` give when run, noted beside them, need
execution, which type checking alone cannot establish.

## Decidable guards and relation laws

The `relation_` rows are now PRF.REL.001 to 010 in the
[relation shard](../../lyren/.x/tests/evidence/relations/laws.lyr), with
their former IDs as `legacy`. They use the
[law schemas](../../lyren/.x/spec/10-elaboration.md#partial-and-full-equality)
as prelude assumptions, and the shard's comments keep the conditions of
their pending checks: strict primitive reduction for the floating cases,
guard runs at 0 and 1, and failures that only the named rule satisfies.

## Erasure

The rows of the [zero-use rules](../../lyren/.x/spec/10-elaboration.md#inferred-erasure-and-explicit-zero)
are now TYP.ERASE.001 to 022 in the
[erasure shards](../../lyren/.x/tests/types/erasure/), with their former
IDs as `legacy`. Each `zero` list names exactly the erased declared
inputs of target, which the conformance runner compares with the expanded
type that the dependent checker prints. Still pending there: the
serialized interface, retained arguments in the core, independently of
later machine-code optimization, and published interfaces that a client
imports separately. The `freeze` and `regression` cases check the old
client in one module with each version of target instead.

For `strict_read` inject a reader recording its calls. Require one read
before the result, including when no value reaches the erased parameter.
For `bound` compare the generated operation with an already justified
direct load. Neither the proof nor a redundant bound check should remain.
Run under development and release settings. Unavailable preview, replay,
proof or lowering support is pending, never a passing observation.

## Usage

The rows of the former usage.jsonl, on [usage inference](../../lyren/.x/spec/10-elaboration.md#usage-inference-and-polymorphism)
independently of annotation spelling, are now INF.USE.001 to 022 in the
[usage inference shards](../../lyren/.x/tests/inference/usage/), with
their former IDs as `legacy` and their sources byte for byte. Each is a
fresh expression checked in the `environment` that its case names, which
the shard comments define, or a clause that binds its own inputs. Each
row's observation is the case's `observation` or `message`, each
rejection names a rule and place, and the two strict rows claim the trace
of their run. All await a usage-aware adapter.

## Usage annotations

The binder rows of the [next-dialect notation](../../lyren/.x/spec/04-typed-clauses.md#usage-annotations)
are now TYP.USAGE.001 to 019 in the
[usage shards](../../lyren/.x/tests/types/usage/), with their former IDs
as `legacy`. The conformance runner checks their trees and pairs each
one with the dependent checker. Still pending there: reparse after
formatting and compare binder count, implicitness, explicit quantity
attachment and resolved references. The formatter must not copy the
first quantity onto the second name. Rename q in the forwarding example
and check both uses, including the nested domain. Keep inferred
quantities out of formatted source. The spelling-independent
[usage cases](#usage) remain valid.

## Independent solver

[Solver scenarios](solver.jsonl) specify the [solver contract](../../lyren/.x/spec/13-solver.md).
These are pending semantic fixtures, independent of source and diagnostic
syntax. Each row starts fresh. Names are arbitrary variables of the stated
sort. Abstract variables have no extra laws. Use exact natural arithmetic
or unsigned eight-bit wrapping as indicated. Only the indicated facts are
available. Use sufficient fuel unless the operation overrides it.

A base names an earlier problem to set up before the operation. Check
counterexamples against all premises and the negated conclusion.

- `checked` requires successful independent replay and, for Lyren,
  kernel acceptance of the original goal.
- `open` leaves an obligation unsolved. A countermodel is optional.
- `invalid` rejects injected evidence without fallback.
- `identical` compares successful normalized evidence and logical cost.

### Linear arithmetic

[Arithmetic cases](arithmetic.jsonl) state the planned
[linear arithmetic](../../lyren/.x/spec/13-solver.md#linear-arithmetic) in the
form of the solver scenarios, with these additions:

- `step` is the [step](../../lyren/.x/spec/13-solver.md#steps-of-linear-arithmetic)
  that a case waits for.
- `int` is the sort of exact integers, and `int n` reads a natural as one.
  `symbols` lists the variables of another sort than the row's.
- A goal can be `false`, and a fact can join two comparisons with `or`.

No suite reads this file. All cases are pending until their step moves them to a
file that the [solver replay](../compiler/solver/) reads, together with its
expected report. The cases of step 1 are now the `chain_` and `two_routes` rows
of the [adjacent scenarios](../solver/adjacent.jsonl), and those of step 4 the
`join` and `unequal` rows. `join_dead` stays here: the left side of its fact
contradicts the other fact, and the search for such a proof belongs to step 3.
Replay accepts one that is written by hand. There `checked` means only that a
separate session replays the certificate. Whether the kernel accepts it is
[recorded apart](../solver/README.md#kernel-checks). `chain_full`, `two_routes`
and the cases of step 4 are `checked` there although the kernel adapter refuses
them.

`divisor_zero` and `divisor_large` give evidence that replay must refuse. The
divisor is the weight of the negated goal, and divisor zero leaves that goal
out. Then only facts that contradict each other give a proof. Those of
`dead_branch` do, so its proof has divisor zero. Those of `cancel` do not, so
`divisor_zero` is refused.

A case `x_gap` weakens a fact or strengthens the goal of `x`, and its
`counterexample` shows that no proof may exist.

Run through the [second client](../solver/) by hand, the solver with steps 1 and
4 gives this result:

| Result | Cases |
| --- | --- |
| As expected | `cancel_gap`, `halve_gap`, `middle_gap`, `subslice_gap`, `ratio_gap`, `live_branch`, `scale_nat` |
| Open instead of proved | `cancel`, `halve`, `middle`, `subslice`, `ratio`, `dead_branch`, `join_dead` |
| Not supported by the client or the solver | The other 12 |
