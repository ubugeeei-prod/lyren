# Elaboration acceptance tests

The [next-dialect contract](../../lyren/.x/spec/10-elaboration.md) has two test layers.

## Running now

The [packaged CLI suite](../../lyren/build/tests/check.lr) runs these files
through `lr check --dependent` and `lr --ai check --dependent`. It checks
status, silence on acceptance and presence of a diagnostic on rejection.
The same source can be replayed directly, for example
`lr check --dependent tests/dependent/evidence.lr`.

| Input | Expected result |
| --- | --- |
| [evidence](../dependent/evidence.lr) | Accept identity at two types, alias conversion under an abstract family and selection by input domain. |
| [rank two](../dependent/rank_two.lr) | Use one universally quantified argument at u32 and bool in the same body. |
| [monomorphic argument](../dependent/reject/monomorphic.lr) | Reject an argument restricted to u32 even if the consumer only uses that instance. |
| [opaque index](../dependent/reject/opaque_index.lr) | Reject replacing an arbitrary index with seven. |
| [alias split](../dependent/reject/alias_split.lr) | Reject treating a transparent alias as a disjoint overload head. |
| [unknown domain](../dependent/reject/unknown_domain.lr) | Reject dispatch on a generic value, even with a single concrete caller. |
| [unused arm](../dependent/reject/unused_arm.lr) | Reject the unused clause that promises a type but returns a Boolean value. |

## Pending full-language adapter

[cases.jsonl](cases.jsonl) is a separate corpus. Each row contains an
independent UTF-8 module fragment. Use the recorded dialect and the
corresponding standard prelude. `legacy-draft` denotes the earlier full
language in [language.md](../../lyren/.x/spec/02-language.md), not S0. `next` denotes
the adopted contract. No entry point, cross-row scope or execution is needed.

Compare `expect.status` after complete elaboration and evidence checking.
If present, `expect.identity` requires a new nominal origin (`fresh`) or
the canonical underlying origin (`u64`). Compare origins, not printed
names. The `property` explains the semantic difference for reviewers.
Do not match error prose. A rejection requires the indicated failed
obligation. Parse failures on unsupported syntax, crashes, exhausted budgets
and missing capabilities never count as successful negative tests.

The same source in `legacy_head` and `next_head` must yield different
identities. Migrate the former to `migrated_head` and compare the client
in `legacy_identity` with `migrated_identity`. Both clients must still fail.
The `alias` client exercises the intentionally different new meaning.

These rows are pending until a dialect-aware adapter can observe their
contracts. Keep them outside the existing R-series pass count.

## Runtime indices

The [runtime index rules](../../lyren/.x/spec/10-elaboration.md#runtime-indices)
use an abstract reader. Check without supplying a host implementation.
The checker must never invoke the reader, including during conversion.

- Compare `runtime_packet` with `runtime_other_read` and
  `runtime_direct_effect`. A bound result may appear in a type. Neither
  a fresh result nor a computation can stand in for that same index.
- Compare `runtime_same` with `runtime_different`. Reusing a name preserves
  identity. An identical call expression does not.
- Compare `runtime_snapshot` with `runtime_live_place`. The copy is stable
  across assignment. The mutable place is ineligible even before a write.
- `runtime_stack_escape` retains a loan into a dead frame. Reject it
  independently of whether its companion value can escape.

When executable, instrument the accepted packet with a reader returning
three, followed by a provider of three bytes. Require one read, one call
with three and a pair containing that length and those bytes. Do not
count this execution check as covered by a type-check result alone.

## Borrowed views

[views.jsonl](views.jsonl) has one public oracle per scenario under the
[view contract](../../lyren/.x/spec/10-elaboration.md#borrowed-views). Each source is
the expression to check in a fresh scope. The harness supplies the listed
context. Compare the accepted core adjustment or the failed obligation,
independent of message wording. A missing checker feature, broken setup or
parser failure is unsupported. These are pending conformance scenarios.

- Provide initialized places `buf : array u8 8` (exclusive access allowed),
  `shared : ref (array u8 8)`, `exclusive : mut (array u8 8)` and
  `words : array u32 8`. Use `read` and `edit` on shared and exclusive
  slice loans of u8 respectively. `inspect` takes a shared array loan.
  All three return unit. `hold` takes two exclusive u8 slice loans.
- Provide a nominal `packet` with an initialized payload and a place
  `msg : packet`. `project` explicitly lends its payload as a shared
  u8 slice. `direct` designates that checked projection. `none` registers
  nothing. `array_only` designates only a shared array projection.
  `competing` designates two different direct projections for the same key.
- Invalid candidate contexts replace the direct projection with the
  indicated defect. Fail at registration or evidence checking. A later
  missing-view error alone does not establish rejection of the defect.
- `dispatch` has two disjoint nominal input heads, shared loans of
  `header` and `trailer`. In `header_only` the packet can lend only a
  header. This must not select an overload. `get_msg ()` records one
  evaluation and returns a shared packet loan valid throughout the call.

The internal built-in milestone can exercise the `builtin` rows alone.
It has no separate expected answers. All rows are required for publication.
For accepted insertions compare explicit and inferred lowering, including
evaluation count, effects, allocation, metadata and retained payload.

## Higher-rank parameters

[rank.jsonl](rank.jsonl) follows the module protocol of cases.jsonl.
Each row stands alone. Compare `expect.domain`, when present, with the
first parameter type of `target` up to checked conversion. The expected
name refers to an alias in the same row. Compare the inferred core of
`from_use` with `written` up to binder renaming and omitted arguments.
In `reordered` only the domain comparison remains the same. Never reorder
runtime results. Require rejection for the recorded semantic reason,
independent of diagnostics. Unknown syntax is unsupported.

The public [contract](../../lyren/.x/spec/10-elaboration.md#higher-rank-parameters)
has one oracle. The two explicit CLI controls above run today. The rows
here await the full-language adapter, including implicit insertion and
inference from independently known whole-function uses.

## Binding, update and equality

The `syntax_` rows in [cases.jsonl](cases.jsonl) target the
[next dialect](../../lyren/.x/spec/10-elaboration.md#binding-update-and-equality).
Compare syntax roles before and after formatting. A grouped list of
paths must retain two positional fields. A single labeled field keeps
its trailing comma. Reject a missing outer comma even with a nested pair.
An immutable update must reach permission checking. Do not accept a
syntax failure as evidence that the permission check works.

Check `syntax_neutral` without an equality dictionary. In `syntax_float`
also observe false for the Boolean when execution is available. Compare
`syntax_swap` against (2, 1) and `syntax_update` against 2 when run.
Type checking alone cannot establish those runtime observations. The
next dialect has no default double-equality operator.

## Decidable guards and relation laws

The `relation_` cases in [cases.jsonl](cases.jsonl) use the
[law schemas](../../lyren/.x/spec/10-elaboration.md#partial-and-full-equality)
as prelude assumptions. Expand each schema at its stated carrier before
checking. No comparison dictionary for arbitrary types is in scope.
The closed floating examples require strict, checked primitive reduction.
Until it exists, report unsupported instead of counting a failed reduction
as evidence against reflexivity. Use one fixed quiet NaN encoding.

In addition to the type-check result, check guard evaluation at 0 and 1
and compare each closed Boolean with its runtime result. In the negative
law cases a syntax error or missing library definition cannot satisfy the
oracle. The required failures are mismatched relation indices and attempted
substitution without a path.

## Erasure

[erasure.jsonl](erasure.jsonl) exercises the [zero-use rules](../../lyren/.x/spec/10-elaboration.md#inferred-erasure-and-explicit-zero).
Use fresh next-dialect modules. Inspect the checked `target` interface
before specialization. Each `zero` list names exactly the erased declared
inputs of that definition. Check both the expanded preview and serialized
interface. Verify retained arguments in the core, independently of later
machine-code optimization. Rejections require the stated semantic cause.

When `previous` is present, publish that source first. Compare its public
`target` contract with the new source. Both modules must type check in
isolation. Compare the erasure portion of the interface, then replay the
old client against the new interface. A source-level success cannot
satisfy a compatibility observation alone.

For `strict_read` inject a reader recording its calls. Require one read
before the result, including when no value reaches the erased parameter.
For `bound` compare the generated operation with an already justified
direct load. Neither the proof nor a redundant bound check should remain.
Run under development and release settings. Unavailable preview, replay,
proof or lowering support is pending, never a passing observation.

## Usage

[usage.jsonl](usage.jsonl) tests [usage inference](../../lyren/.x/spec/10-elaboration.md#usage-inference-and-polymorphism)
independently of annotation spelling. Each row is a fresh expression in
a supplied environment. For linear, affine and zero contexts, bind x under that contract.
The `infer` rows instead bind x or f in the source. Compare the inferred
contract or obligation before optimization. A reject row requires the
specified semantic failure. Unsupported operations never count as rejection.

- b is an unknown Boolean. An owner permits shared inspection and transfer
  by `finish` or `cancel_ticket`. It cannot be copied. Ordinary owners admit
  automatic cleanup. A linear promise requires explicit discharge.
- `request` returns a fallible result. The enclosing scope permits failure.
  The guaranteed cleanup scenario registers a one-shot
  consuming cleanup before any failure. Check normal and exceptional exits.
- `consume_once` is a one-shot callback with a linear capture. `visit`
  is a total strict traversal of its entire input with no cancellation or
  early termination. `lazy_map` stores the callback without invoking it.
- In the strict scenarios `g` records a single event and returns an ordinary
  copyable number. `ignore` discards it and `duplicate` returns it twice.
  Compare the event trace, not just the type. Inference, exit checking and
  execution are separate observations. All cases await a usage-aware adapter.

## Usage annotations

[binders.jsonl](binders.jsonl) covers the [next-dialect notation](../../lyren/.x/spec/04-typed-clauses.md#usage-annotations).
Each row is a fresh module. Check `expect.status` and the stated semantic
observation. For positive rows, reparse after formatting and compare
binder count, implicitness, explicit quantity attachment and resolved
references. Compare the grouped and expanded rows up to renaming. The
formatter must not copy the first quantity onto the second name. Rename
q in the forwarding example and check both uses, including the nested
domain. Keep inferred quantities out of formatted source.

For negative rows distinguish parsing, resolution, kind and usage errors.
A parser that rejects every at-sign has no coverage of the latter three.
As with the migrated [erasure rows](erasure.jsonl), these examples await
a next-dialect adapter. The spelling-independent usage cases remain valid.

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
