# Conformance by behavior

Start with the [task loop](../../../.agents/skills/lyren-conformance/SKILL.md).
The [specification](../spec/README.md) owns the rules. A case
owns its input and expected observations. Replay owns the measured result.
A phase's status records the adapter coverage required at this revision. A
claimed pass must be reproduced. A pending phase needs an adapter and one
that a case leaves out is inapplicable, so neither earns a pass.

## Where to add a case

Use one numbered product per behavior under `<domain>/<family>/`.
Keep multiline input and structured expectations together. Put executable
adapters in [the runner directory](../runner/). The [specification](../spec/)
defines the rule. Link to it from the family index below, and append the
shard's path to [shards.txt](../runner/shards.txt), which lists every shard
that the document runner replays, in order.

This index covers selected syntax, inference, checking, effect and
resource rules. Older fixtures and JSONL manifests still feed other
suites. Before retiring one, compare its source, context, phase and
expected observations. Preserve distinct obligations even when two
examples share a program, and keep each old ID as its case's `legacy`.
Resolve conflicting expectations against the rule before counting either
as covered. Cases from tests/cases keep their IDs and observations as
[legacy cases](../runner/legacy/README.md), read by their own reader.

## Finding work

| Family | Owner | Inputs |
| --- | --- | --- |
| RUN.EGC | [Grapheme model](#grapheme-model) | [Edges](operations/unicode/edges.lr), [Hangul](operations/unicode/hangul.lr), [Joining](operations/unicode/joining.lr), [Emoji](operations/unicode/emoji.lr), [Flags](operations/unicode/flags.lr), [Contexts](operations/unicode/contexts.lr) |
| INF.TEXT | [Text operations](../spec/14-data.md#text-operations) | [Units](operations/unicode/units.lr), [Clusters](operations/unicode/clusters.lr), [Comparison](operations/unicode/comparison.lr), [Canonical](operations/unicode/canonical.lr), [Ranges](operations/unicode/ranges.lr), [Proofs](operations/unicode/proofs.lr), [Domains](operations/unicode/domains.lr) |
| RUN.LAW | [Operator models](#operator-models) | [Rotate](inference/operators/rotate.lr), [Swap](inference/operators/swap.lr), [Empty](inference/operators/empty.lr), [Merge](inference/operators/merge.lr), [Evidence](inference/operators/evidence.lr) |
| INF.OP | [Operators as functions](../spec/02-language.md#operators-as-functions) | [Functions](inference/operators/functions.lr), [Adapters](inference/operators/adapters.lr) |
| RUN.VEC | [Storage models](#storage-models) | [Growth](operations/storage/growth.lr), [Limits](operations/storage/limits.lr), [Publication](operations/storage/publish.lr), [Rollback](operations/storage/rollback.lr) |
| INF.VEC | [Collection storage](../spec/43-operations.md#collection-storage) | [Access](operations/storage/access.lr), [Guards](operations/storage/guards.lr), [Room](operations/storage/room.lr) |
| RUN.ITER | [Traversal models](#traversal-models) | [Loans](operations/traversal/loans.lr), [Polls](operations/traversal/polls.lr), [Tiles](operations/traversal/tiles.lr) |
| INF.ITER | [Traversal operations](../spec/43-operations.md#one-traversal-protocol) | [Contracts](operations/traversal/contracts.lr), [Policies](operations/traversal/policies.lr) |
| EFF.BATCH | [Scope arbitration](../spec/29-concurrency.md#scope-arbitration) | [Two-child matrix](effects/batch/) |
| EFF.FAIL | [Typed failure composition](../spec/21-resources.md#typed-failure-composition) | [syntax](effects/failure/syntax.lr), [propagation](effects/failure/propagation.lr), [identity](effects/failure/identity.lr), [selection](effects/failure/selection.lr), [scopes](effects/failure/scopes.lr), [values](effects/failure/values.lr), [boundaries](effects/failure/boundaries.lr), [ownership](effects/failure/ownership.lr), [discards](effects/failure/discards.lr) |
| SYN.PIPE | [Stage boundaries](../spec/02-language.md#stage-boundaries-and-partial-application) | [Trees and recovery](inference/pipelines/stages.lr) |
| INF.PIPE | [Pipeline evaluation](../spec/02-language.md#checking-and-evaluation) | [Inputs](inference/pipelines/inputs.lr), [Effects](inference/pipelines/effects.lr) |
| SYN.PROJ | [Projection syntax](../spec/02-language.md#projections-and-pipelines) | [Trees](syntax/inputs/projections.lr) |
| INF.PROJ | [Projection checking](../spec/02-language.md#projections-and-pipelines) | [Receivers](inference/patterns/projections.lr), [record fields](inference/patterns/records.lr), [lending](inference/patterns/lending.lr) |
| SYN.APP | [Application](../spec/02-language.md#positional-application) | [Tree product](../runner/matrix.lr) |
| SYN.INPUT | [One application rule](../spec/04-typed-clauses.md#one-application-rule) | [Clause inputs](syntax/inputs/arity.lr), [annotations](syntax/inputs/components.lr) |
| SYN.BIND | [Binding, update and equality](../spec/10-elaboration.md#binding-update-and-equality) | [Paths](syntax/bindings/paths.lr), [fields](syntax/bindings/fields.lr), [updates](syntax/bindings/updates.lr) |
| INF.PAT | [Pattern annotations](../spec/04-typed-clauses.md#pattern-annotations) | [Components](inference/patterns/components.lr), [contexts and previews](inference/patterns/contexts.lr) |
| MEM.RES | [Resource boundaries](../spec/31-cost.md#resource-boundaries) | [No root](ownership/resources/none.lr), [Owner A](ownership/resources/own_a.lr), [Owner B](ownership/resources/own_b.lr), [Weak A](ownership/resources/weak_a.lr), [Frames](ownership/resources/frames.lr), [Reuse](ownership/resources/reuse.lr) |
| INF.APP | [Inference across an application](../spec/42-inference.md#inference-across-an-application) | [Shapes](inference/application/shapes.lr), [constraints](inference/application/constraints.lr), [boundaries](inference/application/boundaries.lr) |
| INF.KIND | [Higher kinds](../spec/42-inference.md#recovering-omitted-constructors) | [Explicit arguments](inference/constructors/explicit.lr), [recovery](inference/constructors/recovery.lr), [constraints](inference/constructors/constraints.lr) |
| INF.INDEX | [Natural indices](../spec/42-inference.md#recovering-natural-indices) | [Affine](inference/indices/affine.lr), [squares](inference/indices/squares.lr), [systems](inference/indices/systems.lr), [symbolic](inference/indices/symbolic.lr), [retention](inference/indices/retention.lr) |
| INF.RANK | [Higher-rank parameters](../spec/10-elaboration.md#higher-rank-parameters) | [Domains](inference/rank/domains.lr), [conflicts](inference/rank/conflicts.lr) |
| INF.NAME | [Which names can be omitted?](../spec/10-elaboration.md#which-names-can-be-omitted) | [Shorthand](inference/names/shorthand.lr) |
| MEM.PROJ | [Field projection functions](../spec/26-destruction.md#field-projection-functions) | [Receivers](ownership/projections/receivers.lr), [Places](ownership/projections/places.lr), [Defaults](ownership/projections/defaults.lr) |
| MEM.FACT | [Evidence across mutation](../spec/26-destruction.md#evidence-across-mutation) | [Stores](ownership/evidence/stores.lr), [Places](ownership/evidence/places.lr), [Joins](ownership/evidence/joins.lr), [Guards](ownership/evidence/guards.lr) |
| MEM.ALLOC | [Placement and costs](../spec/21-resources.md#placement-and-costs), [placement](../spec/25-placement.md) | Legacy [regions](ownership/allocation/regions.lr), [pins](ownership/allocation/pins.lr), [futures](ownership/allocation/futures.lr) |
| MEM.CHECK | [Places, bits and raw memory](../spec/21-resources.md#places-bits-and-raw-memory), [external boundaries](../spec/35-abi.md), [model checks](../spec/23-provenance.md) | Legacy [machine](ownership/validation/machine.lr), [boundaries](ownership/validation/boundaries.lr), [models](ownership/validation/models.lr) |
| MEM.OWN | [Usage and lifetime](../spec/21-resources.md#usage-and-lifetime) | [Uses](ownership/owners/uses.lr), legacy [moves](ownership/owners/moves.lr), [closures](ownership/owners/closures.lr), [cleanup](ownership/owners/cleanup.lr) |
| MEM.BORROW | [Usage and lifetime](../spec/21-resources.md#usage-and-lifetime) | Legacy [borrows](ownership/borrows/borrows.lr) |
| MEM.RAW | [Places, bits and raw memory](../spec/21-resources.md#places-bits-and-raw-memory) | Legacy [pointers](ownership/raw/pointers.lr), [representation](ownership/raw/representation.lr) |
| ABI.LINK | [External boundaries](../spec/35-abi.md#binding-and-target-selection) | [Symbols](abi/link/symbols.lr), [gaps](abi/link/gaps.lr) |
| SYN.GRAMMAR | [Operators and extension scopes](../spec/02-language.md#operators-and-extension-scopes), [editing and conformance](../spec/32-toolchain.md#editing-and-conformance) | Legacy [scope](syntax/grammars/scope.lr), [expansion](syntax/grammars/expansion.lr), [parsing](syntax/grammars/parsing.lr), [runtime](syntax/grammars/runtime.lr) |
| SYN.OP | [Tokens and source spans](../spec/03-syntax.md#tokens-and-source-spans), [operators and extension scopes](../spec/02-language.md#operators-and-extension-scopes) | Legacy [names](syntax/operators/names.lr), [precedence](syntax/operators/precedence.lr), [resolution](syntax/operators/resolution.lr) |
| SYN.LIT | [Literal elaboration](../spec/14-data.md#literal-elaboration), [text representations](../spec/14-data.md#text-representations), [quotation and interpolation](../spec/14-data.md#quotation-and-interpolation) | [Holes](syntax/literals/holes.lr), [multiline strings](syntax/literals/blocks.lr), legacy [numerals](syntax/literals/numerals.lr), [values](syntax/literals/values.lr), [ranges](syntax/literals/ranges.lr), [bytes](syntax/literals/bytes.lr), [characters](syntax/literals/characters.lr), [text](syntax/literals/text.lr), [escapes](syntax/literals/escapes.lr), [interpolation](syntax/literals/interpolation.lr), [quotes](syntax/literals/quotes.lr), [scalars](syntax/literals/scalars.lr), [signed](syntax/literals/signed.lr), [unsigned](syntax/literals/unsigned.lr), byte escapes [00–1f](syntax/literals/byte_escapes_00_1f.lr), [20–3f](syntax/literals/byte_escapes_20_3f.lr), [40–5f](syntax/literals/byte_escapes_40_5f.lr), [60–7f](syntax/literals/byte_escapes_60_7f.lr), [80–9f](syntax/literals/byte_escapes_80_9f.lr), [a0–bf](syntax/literals/byte_escapes_a0_bf.lr), [c0–df](syntax/literals/byte_escapes_c0_df.lr), [e0–fe](syntax/literals/byte_escapes_e0_fe.lr) |
| RUN.NUM | [Arithmetic](../spec/14-data.md#arithmetic), [integer division](../spec/16-division.md#arithmetic) | [Fixed widths](evaluation/numbers/fixed.lr), legacy [addition](evaluation/numbers/addition.lr), [division](evaluation/numbers/division.lr), [widths](evaluation/numbers/widths.lr), [exact](evaluation/numbers/exact.lr), [floats](evaluation/numbers/floats.lr), [approximation](evaluation/numbers/approximation.lr), [constructions](evaluation/numbers/constructions.lr), [negative by negative](evaluation/numbers/negative_by_negative.lr), [negative by positive](evaluation/numbers/negative_by_positive.lr), [zero by nonzero](evaluation/numbers/zero_by_nonzero.lr), [positive by negative](evaluation/numbers/positive_by_negative.lr), [positive by positive](evaluation/numbers/positive_by_positive.lr), byte successors [00–1f](evaluation/numbers/byte_successors_00_1f.lr), [20–3f](evaluation/numbers/byte_successors_20_3f.lr), [40–5f](evaluation/numbers/byte_successors_40_5f.lr), [60–7f](evaluation/numbers/byte_successors_60_7f.lr), [80–9f](evaluation/numbers/byte_successors_80_9f.lr), [a0–bf](evaluation/numbers/byte_successors_a0_bf.lr), [c0–df](evaluation/numbers/byte_successors_c0_df.lr), [e0–fe](evaluation/numbers/byte_successors_e0_fe.lr) |
| RUN.COST | [Resource contracts and cost queries](../spec/31-cost.md), [inductive computation](../spec/08-recursion.md#inductive-computation) | Legacy [recursion](evaluation/costs/recursion.lr), [budgets](evaluation/costs/budgets.lr) |
| RUN.EVAL | [Declarations and scope](../spec/02-language.md#declarations-and-scope) | Legacy [sharing](evaluation/terms/sharing.lr), [order](evaluation/terms/order.lr), [clauses](evaluation/terms/clauses.lr), [application](evaluation/terms/application.lr) |
| RUN.UNIT | [Integrated mode](../spec/30-execution.md#integrated-mode) | [Calls](evaluation/units/calls.lr), [greetings](evaluation/units/greetings.lr), [options](evaluation/units/options.lr), [failures](evaluation/units/failures.lr), [rules](evaluation/units/rules.lr), [functions](evaluation/units/functions.lr), [texts](evaluation/units/texts.lr), [maps](evaluation/units/maps.lr), [records](evaluation/units/records.lr), [owners](evaluation/units/owners.lr) |
| EFF.STAGE | [Stages](../spec/09-types.md#stages) | Legacy [comptime](effects/staging/comptime.lr), [quotation](effects/staging/quotation.lr), [conversion](effects/staging/conversion.lr), [initialization](effects/staging/initialization.lr) |
| EFF.TASK | [Sharing and asynchronous work](../spec/21-resources.md#sharing-and-asynchronous-work), [commitment](../spec/29-concurrency.md#commitment) | Legacy [tasks](effects/tasks/tasks.lr) |
| EFF.HANDLE | [Effects and handlers](../spec/21-resources.md#effects-and-handlers), [handler values](../spec/28-computation.md#handler-values) | [Values](effects/handlers/values.lr), legacy [operations](effects/handlers/operations.lr), [resumption](effects/handlers/resumption.lr) |
| TYP.CONV | [Propositions and equality](../spec/09-types.md#propositions-and-equality), [binding visibility](../spec/18-interfaces.md#binding-visibility), [effects and handlers](../spec/21-resources.md#effects-and-handlers) | Legacy [conversion](types/conversion/conversion.lr) |
| TYP.LAYOUT | [Validity, layout and optimization 1](../spec/24-layout.md), [places, bits and raw memory](../spec/21-resources.md#places-bits-and-raw-memory), [draft 0.15, 8.11](../book/language-design.html) | [Packed](types/layout/packed.lr) |
| TYP.PROOF | [Propositions and equality](../spec/09-types.md#propositions-and-equality), [checked transport](../spec/27-transport.md) | Legacy [proofs](types/proofs/proofs.lr) |
| TYP.SPEC | [Higher kinds and dictionaries](../spec/09-types.md#higher-kinds-and-dictionaries) | Legacy [specialization](types/specialization/specialization.lr), [dictionaries](types/specialization/dictionaries.lr) |
| TYP.PROD | [Labels, spread and assignment](../spec/02-language.md#labels-spread-and-assignment), [products](../spec/07-defaults.md#products) | Legacy [labels](types/products/labels.lr), [defaults](types/products/defaults.lr), [spreads](types/products/spreads.lr), [assignment](types/products/assignment.lr) |
| TYP.MATCH | [Grouping and evaluation](../spec/02-language.md#grouping-and-evaluation), [labels](../spec/02-language.md#labels-spread-and-assignment) | [Options](types/matches/options.lr), [records](types/matches/records.lr), [Booleans](types/matches/booleans.lr) |
| TYP.USAGE | [Usage annotations](../spec/04-typed-clauses.md#usage-annotations) | [Annotations](types/usage/annotations.lr), [rejections](types/usage/rejections.lr) |
| TYP.ERASE | [Inferred erasure](../spec/10-elaboration.md#inferred-erasure-and-explicit-zero) | [Inputs](types/erasure/inputs.lr), [evidence](types/erasure/evidence.lr), [interfaces](types/erasure/interfaces.lr) |
| TYP.INDEX | [Runtime indices](../spec/10-elaboration.md#runtime-indices) | [Reads](types/indices/reads.lr) |
| TYP.TERM | [From source to an explicit term](../spec/10-elaboration.md#from-source-to-an-explicit-term) | [Steps](types/terms/steps.lr) |
| TYP.IDENT | [Binding and identity](../spec/10-elaboration.md#binding-and-identity) | [Origins](types/identity/origins.lr) |
| INF.USE | [Usage inference](../spec/10-elaboration.md#usage-inference-and-polymorphism), [higher-order use](../spec/10-elaboration.md#higher-order-use) | [Contracts](inference/usage/contracts.lr), [calls](inference/usage/calls.lr) |
| INF.VIEW | [Borrowed views](../spec/10-elaboration.md#borrowed-views) | [Built-ins](inference/views/builtins.lr), [projections](inference/views/projections.lr), [certificates](inference/views/certificates.lr) |
| PRF.REL | [Decidable guards and relation laws](../spec/10-elaboration.md#decidable-guards-and-relation-laws) | [Laws](evidence/relations/laws.lr), [deductions](evidence/relations/deductions.lr) |

Start with the first pending observation you can independently check.
For new families, search the [older corpus](../../../tests/README.md), the
[elaboration cases](../../../tests/elaboration/README.md) and compiler suites first.
Link or migrate a matching case. Never count both versions. The new index
is partial. An unindexed section has unknown coverage.

Generate the review inventory from the checkout. It includes the standard
library crosswalk even though it has no subheadings. Inspect unheaded
rules, lists, tables and exceptions under each heading. Review decisions
against the current chapter, including any later overrides.

```bash
git grep -n -E '^#{1,3} ' -- 'lyren/.x/spec/[0-9]*.md'
git grep -n '^| D' -- lyren/.x/spec/37-decisions.md
git grep -n 'pending' -- 'lyren/.x/tests/inference/*/*.lr' 'lyren/.x/tests/ownership/*/*.lr' \
  'lyren/.x/tests/effects/*/*.lr' 'lyren/.x/tests/types/*/*.lr' 'tests/compiler/*/rows.txt'
```

The chapter number is a reading order. D numbers identify historical
decisions, R numbers identify existing laws and P identifies legacy pairs.
Keep all of them stable. New IDs are DOMAIN.FAMILY.NNN. Use SYN for syntax,
INF inference, TYP checking, PRF evidence, MEM ownership and memory, EFF
effects, RUN evaluation, LIB library, ABI linkage, PKG packages, BLD builds,
OPT optimization and IDE tooling. Use the primary observable to choose one
owner. Cross-link interactions. Allocate the next unused serial in the
family, never recycle or renumber. Do not encode a verdict, stage, order
or file position. For a matrix, append the axis values to reproduce one
point. Count its obligations separately from the number of samples.

Keep a family's shards in `<domain>/<family>/`, where the domain is the
word after its code above, such as `inference/application/` for INF.APP.
Name each shard for what its cases share, such as `boundaries.lr`. A
file name carries no ID, verdict or serial, so moving a case between
shards never changes its ID.

## Authoring

Use the next-dialect products in
[constraints.lr](inference/application/constraints.lr). Each source is
self-contained. The [reader](../runner/ir.lr) parses [phase claims](../runner/claims.lr) without running its
declarations. Raw multiline strings preserve embedded escapes. Use a
longer delimiter around an embedded triple quote. Keep invalid UTF-8 as
a byte fixture in the [binary-safe corpus](../../../tests/README.md).

A case is an ID, a source and one product for each phase it observes,
in this order. A phase without a product does not apply. A case that
replaces a row of an older suite names that row's ID as `legacy`, after
its own. A source in the earlier full language of
[02-language](../spec/02-language.md) says `dialect := draft` before it,
as in TYP.IDENT.002. No adapter reads that dialect, so such a case claims
no tree, no checker sees its source and its check stays pending. An
expression checked in a context that has no syntax yet, such as a linear
owner already in scope, names it as `environment := linear` before its
source, and the shard's comments define it, as for INF.USE. No adapter
supplies an environment, so no checker sees that source either, but the
replay still parses it.

```lr
let output := (
  id := "INF.APP.010",
  source := raw """
    let apply : (a -> b) -> a -> b :=
      | f x -> f x

    let pick :=
      | (x : u8)  : bool -> true
      | (x : u32) : u32  -> x

    let target : bool := apply pick 7
    """,
  check := (
    status := pending,
    context := "bool",
    verdict := reject,
    rule := ambiguous_input,
    at := (line := 8, text := "pick"),
    message := "Specify the input of pick. Both u8 and u32 remain possible.",
  ),
)
```

- `syntax := (status, tree)` compares the entire spelled tree. A
  recovered source adds the `rule`, `at` and `message` of the missing
  node it stands for, before the tree. Recovery must preserve siblings.
- `check := (status, context, verdict, ...)` gives the type `target` is
  declared with as `context`, empty when it has none. A check that
  leaves `context` out covers its entire unit, which then needs no
  `target`, as for the module fragments of TYP.INDEX. Accept adds the
  exact `inferred` type of `target`, compared by conversion, unless the
  rules leave that type open. It may add `zero := ("n", "h")`, the inputs
  of target's own telescope that are erased, written or inferred, or
  `zero := ()` for none. A check of a unit adds neither. An accept may
  also give the `identity` of a declaration, as `identity := (name :=
  "user_id", origin := fresh)` for a new nominal origin or `origin :=
  "u64"` for that of u64, compared by origin, not by name. No adapter
  observes an identity yet, so such a check stays pending. An accept may
  also say in prose what elaboration must show, as `observation := "one
  consumption per path"`, until an adapter compares it. Reject adds the
  failed obligation as `rule`, where it fails as `at` and an
  illustrative `message`. A parser error, crash, timeout, unsupported
  feature or unrelated error never satisfies a negative case. A check
  that says `pass` names the checker that observes it right after its
  status, as `checker := next` or `checker := dependent`. A pending check
  names none.
- `execute := (status, value)` and `editor := (status, at, preview,
  message)` follow only an accepted check. Run compares the resulting
  value, spelled as Lyren writes it, as `"3"` or `"\"hello Lyren\""`.
  Keep effects, drops and allocation traces separate when observable: a
  run that records events gives them in order as `trace := ("g",)`
  instead of a value, as INF.USE.021 does, then its drops, see below, and
  `native := pass` or `pending` claims the same of compiled code, as
  RUN.UNIT.001 and 012 do. Preview checks the original type, then the
  specified edits in order against clean sessions. Check surviving
  candidates after evidence disappears.
- `at := (line, text)` counts lines from 1 in the decoded source and
  names the first occurrence of `text` on that line.

Shards are Lyren sources under the repository lint. Keep code, the lines
of a source among them, within 88 columns. Put a longer string value on
the line after its `:=`. The lint reads a multiline string as text. A
tree comes last in its product, so one that ends past the width can
leave out its comma.

A case observes a tree, a check or a reference model. A complete tree may
also come with the check of its unit, as in SYN.BIND, since the replay of
the tree parses the unit completely. The parser has an adapter, so a
syntax claim says `pass`. A check says `pass` only where the checker that
it names observes it: [the next-dialect checker](#the-next-dialect-checker)
or [the dependent checker](#the-dependent-checker). A run says `pass`
only where [the reference evaluator](#the-reference-evaluator) observes
it, and a native run only where [compiled code](#compiled-code) does.
Other checks, runs and editor observations stay `pending` until an
adapter observes them. Neither a pending nor a missing phase earns a pass.

[cases.lr](../runner/cases.lr) is the only reader of case data,
[lists.lr](../runner/lists.lr) adds request `U`,
[runs.lr](../runner/runs.lr) the claims of a run, and
[pairs.lr](../runner/pairs.lr) completes it with the requests that pair
cases with observations. It reads
each shard with the lexer alone and checks every case before any replay:
the ID is DOMAIN.FAMILY.NNN in the family of the shard's first case, each
`at` lies on its line, and each claim fits its phase. Request `T` lists
one shard, request `U` reads the lists of all shards, requires each ID
once and counts the claims of each phase, pending ones included, and
request `R` writes what an adapter must observe. The
[replay](../runner/replay.lr) reads those requests with the parser,
compares trees and checks models. A recovered source's first missing node
must lie just after the text of its finding, past spaces and tabs at
most. An error token prints no offset, so a recovery without a missing
node reports its location unchecked. Every check input must parse
completely, with `target` declared once at its `context` unless the
check covers the unit. Each request runs once per shard in a fresh
process. A shard holds at most 65,535 bytes and each decoded string
8,184. A longer one stops the reader, never a truncated copy. Never
trim an input to evade a resource limit. A pairing request reads its
shard twice in one arena of about 1 MB that nothing frees, and each
string literal that runs allocates there, as suite_input explains.
Keep a shard to about a dozen cases.

## The next-dialect checker

Every check source also goes to the next-dialect checkers of
[lyren/elaborate](../../elaborate/README.md). Request `S` with a number
writes the source of that check case. The parse filter turns it into a
tree image, and the group filter and the checker each print one line for
it. A third line follows from [the reference evaluator](#the-reference-evaluator)
and a fourth from [compiled code](#compiled-code). Request `O` takes
those four lines for every check case and pairs them, as in
`INF.APP.014 observed groups accepted, check unsupported type at 2:10`,
where a trailing source offset reads as a line and column. A filter that
fails shows its exit status, never a verdict.

- A check that names `checker := next` must hold of the checker's line
  before the line is shown, and the line then ends in `, check pass`. An
  accept must print `accepted`. The checker prints no type yet, but it
  gives a declaration with a signature exactly that type, and the replay
  requires the signature of `target` to parse as the `context`. So such
  a check may claim its `context` as `inferred`, as INF.PAT.013 does, and
  no other type and no `zero` list.
- A rejection must print the word of its rule at an offset within the
  text of its `at`, as in `rejected scope@13`. The checker's
  [report.lr](../../elaborate/report.lr) names the words. A name that
  neither the unit nor the prelude gives a meaning is `scope`, so
  `unbound_name` is scope, as INF.NAME.004 observes. The checker knows
  no kind but type, and a value where a type belongs is `type` at that
  name, so `kind_mismatch` is type, as INF.NAME.006 observes. A value of
  one type where another belongs is `type` at that value, so
  `type_mismatch` is type, as RUN.UNIT.017 observes. A label that a
  record does not declare, in a projection or a pattern, and a field of a
  scalar are `type` at the label, so `missing_field` is type, as
  INF.PROJ.017, 018 and TYP.MATCH.017 observe, and a record pattern by
  position is `type` at it, so `pattern_labels` is type, as TYP.MATCH.018
  observes. A use of a place that an earlier use moved is `ownership` at
  that use, so `use_after_move` is ownership, as INF.PROJ.020 and
  TYP.MATCH.019 observe, and so is a loan that overlaps an exclusive loan
  of the same call, so `overlapping_loans` is ownership, as INF.PROJ.025
  observes. A use that leaves more than one candidate of an overload set
  is `ambiguous`, so `ambiguous_input` is ambiguous, as TYP.TERM.007
  observes. A match whose arms leave a value of its subject uncovered is
  `coverage` at the match, so `missing_case` is coverage, as RUN.UNIT.009
  observes. A rule without a word stays `pending` there.
- Any other line is evidence, not a claim. An unsupported feature, an
  exhausted limit or a false rejection, such as `rejected scope` at the
  Greek binder of INF.NAME.002, never earns a pass.

## The reference evaluator

The [reference evaluator](../../interpret/README.md) runs `main` of a
unit with request `D` on the same image, but only once the checker prints
`accepted`. Nothing runs a unit that the checker refused, and its third
line reads `unchecked`, which the pairing requires. After an acceptance
the line shows the run, as in
`RUN.UNIT.001 observed groups accepted, check accepted, check pass, run
entries 0 body - drops - value 3, execute pass`, what each drop
destroyed after `destroys`, and the log entries of a run that logged, in
order, after `logs`, as in `logs start,note value 5` for RUN.UNIT.012. A
unit without `main` shows `run unsupported 4`, the evaluator's missing
entry. The observer spells a line break in a text as `\n`, and any line
breaks in its output would become spaces, so each run stays one line.

- A run says `pass` only after a check of the entire unit that passes
  by `next` and accepts. The run must complete, so its line starts with
  `entries`. A `value` must end it after ` value `, and a `trace` must
  give exactly its events as the log entries, so `trace := ("start",
  "note")` holds of `logs start,note value 5` and `trace := ()` of a run
  that logged nothing. `drops := ("close", "main")` names the frame that
  dropped each value, in order, `drops := ()` none, and `destroys` the
  declaration of each value destroyed, each list whole, as RUN.UNIT.036
  to 038 claim, and the line ends in `, execute pass`. A failed, invalid,
  unsupported or exhausted run, another value or other entries never
  earn a pass. A log text with a comma or ` value ` in it is ambiguous.
- The evaluator prints a text value as a literal of its decoded bytes
  spells them, with each hole rendered, so a claim of a text value spells
  that value, whatever its literal's spelling. RUN.UNIT.006 decodes
  `\u{4c}` to L and shows `"hello Lyren"`, RUN.UNIT.003 and 004 show each
  input in the hole, and the raw literal of RUN.UNIT.023 keeps the
  backslash that RUN.UNIT.021 decodes. A text nested more than 16 deep
  prints `other`, so RUN.UNIT.025 stays `pending`.
- No adapter observes events besides drops and logs, gives the evaluator
  a unit's `default` resolutions or runs a `target`, so those stay `pending`.

## Compiled code

The [generator](../../generate/README.md) writes an S0 program for the
same image and the table of its declarations, which the generator's
collect filter writes, with request `V`, again only once the checker
accepts the unit. C0 compiles it after the generator's runtime, the
native lowerer links it, and it runs on no input. Its lines, joined by
spaces, are the fourth line, as in
`native heap 0 success value 3, native pass` for RUN.UNIT.001. A unit
that the collect filter or the generator refuses shows its verdict, as
`native unsupported name at 2:13` at the `bool` of RUN.UNIT.010. A
program that C0 rejects shows `compile`, the code and the byte of the
runtime and program where C0 stopped, as in `compile E17 at byte 15873`,
so the remaining units still run. A program that fails shows its exit
status.

- A native run says `pass` under the same conditions as a run. For a
  value its line must end in `success`, then ` value ` and the claimed
  value. For a trace it must begin with one `log` and the text of each
  event, in order, then `heap`, and report `success`, as in `native log
  start log note heap 0 success value 5` for RUN.UNIT.012. A refusal, a
  rejected compile, a failed or a trapped program, `fail oom`, another
  value, other entries or any other event before `heap` never earn a
  pass.
- The generator reports a word in decimal, unit as `()`, an option of a
  word as its constructor applies and text between quotes, and refuses
  any other value. It runs a text literal, decoded, rendered and spelled
  as the evaluator decodes, renders and spells it, with holes of a word
  or a text, as in
  `native heap 0 success value "hello Lyren", native pass` for
  RUN.UNIT.002, so a native run of text stays `pending` only for a hole
  of another type, as the `u8` of RUN.UNIT.020.

## The dependent checker

Every check source and every recovered source also goes to the CLI
filter of the [dependent checker](../../compiler/dependent/README.md).
Request `W` with a number writes the source of that case. The filter's
request X checks it in the dependent grammar and prints the expanded type
of each name, inferred quantities included, or one rejection such as
`E49@17`, which a message may follow after a space, as in
`E38@20 Expected type 0, found type 1.` Request `D` takes the number,
the exit status, the reply and an empty line, as in
`TYP.USAGE.015 dependent E32 at 1:22, check pass`.

- A recovered source must be a syntax error there, E31. The line says
  whether it lies at the finding, in its text or past it after spaces
  and tabs, or elsewhere. The filter checks modules, so a fragment such
  as INF.APP.003 fails at its first byte.
- A check that names `checker := dependent` must accept, and its
  `inferred` type must be the type of the first fact named `target`,
  without the `forall` that the filter writes before each binder. Text
  equality is stricter than conversion, so a renamed binder fails. Its
  `zero` list must name the binders of that type's outer telescope that
  print `@ 0`, in order. A quantity inside a domain belongs to a nested
  function.
- A rejection that names it must report the code of its rule at an
  offset within the text of its `at`. Its README gives the codes:
  `unbound_quantity` is E32, `quantity_kind` E48, and `erased_use` and
  `unused_linear` E49. A name that no scope resolves is E32 at that name,
  so `unbound_name` and `forward_reference`, a later binder's name, are
  E32 too, as INF.NAME.007 and 012 observe. An argument outside its
  domain is E37 at it, so `input_mismatch` is E37, as PRF.REL.012
  observes. A value whose type or universe is not the declared one is
  E38, so `result_mismatch` and `level_mismatch` are E38, as PRF.REL.013
  and TYP.TERM.003 observe. A rule without a code stays `pending`.
- A pending check shows the reply and claims nothing, and so does a check
  that names the next-dialect checker.

The fragment has no shorthand type binders, products or literal
patterns, and its numerals are `u32`. A case whose rules leave a type
open, as for the numeral in TYP.USAGE.003, claims acceptance alone, or
only its zero list as TYP.ERASE.012 does.

## Grapheme model

The [reference scanner](../runner/graphemes.lr) implements the
[default extended boundary rules](../spec/14-data.md#traversal-and-chunking)
for sequences drawn from the representatives below. Each target has
`model := grapheme` and an ordered product `items` of up to 64 names.
Report the scalar offsets of all breaks including both endpoints, once
each. The empty sequence reports just 0. These internal test offsets
are independent of the byte offsets in the text API.

| Class | Representative | Class | Representative |
| --- | --- | --- | --- |
| cr | U+000D | lf | U+000A |
| ctrl | U+0000 | other | U+0061 |
| l | U+1100 | v | U+1161 |
| t | U+11A8 | lv | U+AC00 |
| lvt | U+AC01 | prepend | U+0600 |
| cons | U+0915 | link | U+094D |
| mark | U+0301 | space_mark | U+093E |
| zwj | U+200D | zwnj | U+200C |
| pic | U+1F469 | ri | U+1F1EF |

The pinned Unicode 17 properties of these representatives determine
the cases. For example mark extends an Indic context, link additionally
records a linker, and zwnj extends the cluster but resets that context.
An independent check can segment the substituted scalars with Unicode 17
and sum scalar counts per segment. Never count UTF-16 units here.

This model does not decode bytes, load a Unicode database or exercise
the library. INF.TEXT tracks those source obligations separately.
In ranges, `ok empty` denotes the empty view, `ok U+hhhh` a one-scalar
view, `ok a` a literal ASCII a and `error n` the failing byte offset.

## Operator models

[Chapter 02](../spec/02-language.md#laws-and-optimization) separates the
selected operation, a checked equation and permission to change execution.
The [interpreter](../runner/operators.lr) takes a table, subject, action
and schedule in that order. A number from 0 through 15 identifies a pure
binary operation on bits. Read its bits from low to high for inputs
(0,0), (0,1), (1,0), (1,1). For example 6 denotes XOR and 8 denotes AND.

1. A different evidence subject yields `keep subject`, even if both tables
   happen to satisfy the requested law.
2. Check rotate for associativity, swap for commutativity, empty for a
   two-sided zero identity and merge for idempotence. One counterexample
   yields `keep law`.
3. An independently blocked schedule yields `keep schedule`. A safe one
   yields `eligible`. Eligibility never obliges the optimizer to rewrite.

Each action covers all sixteen tables. Schedule safety is an input to
this bounded model. It does not analyze effects or validate production
proofs. INF.OP tracks source checking and execution separately.

## Storage models

The [storage interpreter](../runner/storage.lr) replays bounded observations
of [collection storage](../spec/43-operations.md#collection-storage). Each
source gives one target product. Decimal fields have at most four digits.
Invalid initial states and trailing events fail the harness.

- `growth` takes length, capacity, additional, stride, limit and provider.
  Limit bounds both the index and block bytes in this small target.
  Providers move, same and deny model replacement, same-address renewal
  and refusal. A request reports its byte count followed by first, renew,
  transfer or refused. Overflow, keep and logical omit the byte count
  because no request occurred. The final pair is length/capacity.
- `tail` takes length, capacity and up to 32 events. Each successful
  write extends the private prefix. Finish reports the published length
  and zero private slots. Fail and cancel report the unchanged length
  and number of values requiring cleanup. A write past room ends the
  observation with the input returned and the private prefix still live.
  Read observes attempted exposure of the tail. Grow observes a conflicting
  loan. End each trace at its first observable outcome.

These counts cannot establish destructor order, pointer validity or real
allocator behavior. INF.VEC records separate pending source judgments.
Keep the earlier fixed-capacity word operation as its own execution test.

## Traversal models

The [traversal contract](../spec/43-operations.md#one-traversal-protocol)
owns the rules. The [finite evaluator](../runner/resources.lr) reads
ordered products, independently of the compiler's iterator lowering.

* `pull` starts ready with an exact remaining count. Each event names a
  poll observation or a consumer action. An emission lends one item,
  release ends its loan and cancel stops the consumer. The final event
  may report a violation or terminal outcome. Otherwise the result is
  the next cursor state. The fixture uses a stable, single-slot lender
  with synchronous close and no independent tasks. Pending cancellation
  requires acknowledgement before close. The evaluator permits up to
  32 events. It does not exercise a real scheduler or a borrow checker.
* `tiles` takes an extent, a cut and a lane width of up to four decimal
  digits each. The result is two ordered `blocks+tail` pairs, one per
  partition. A positive width is required even for an empty input.
  These arithmetic checks cannot certify hardware support or actual loads.

The [type cases](operations/traversal/contracts.lr) and
[policy cases](operations/traversal/policies.lr) use target signatures
with only the stated capabilities. Pending checker observations never
earn model credit. Existing word traversal tests stay in
[operation programs](operations/README.md).

## Scope model

[EFF.BATCH](effects/batch/) checks [scope arbitration](../spec/29-concurrency.md#scope-arbitration).
The [batch evaluator](../runner/resources.lr) receives two reports already
available at one boundary. Each is pending, ready, caught (an error as
data) or failed (an escaping request). Signal is quiet, deadline, cancel
or both. The eight mode and signal pairs each cover all 16 report pairs.
A waiting scope has only idle cleanup. Each terminal decision is checked
with successful and failing mandatory cleanup. One race and five join
snapshots wait, giving 6 + 2 times 122 = 250 observations.

The expected string names the final outcome and both slot dispositions
in input order. Poll means eligible for later polling. Hold retains a
completed value. Deliver and deliver_err distinguish ordinary and captured
values. Release consumes a withheld value. Cancel_join requires a stop
and acknowledgement. Primary and secondary identify escaping causes.
The model assumes each unused payload has a valid discharge and all
required cleanup completes. It does not execute tasks or establish
progress, synchronization or compiler support.

[Shape](effects/batch/shapes.lr) and [composition](effects/batch/composition.lr)
cases separately track typing, evaluation and ownership. The existing
[timeline cases](concurrency.jsonl) cover events arriving in different
batches, including late cancellation. Keep the batch shards split by
cleanup outcome so observation replay fits the bootstrap arena.

## Resource models

For `model := (status, value)`, the [reference evaluator](../runner/resources.lr)
reads a closed input product from the parsed tokens. It checks the result
on every replay. No compiler check is claimed. The input is data for
the [boundary rules](../spec/31-cost.md#resource-boundaries). A model pass
does not demonstrate compiler acceptance, actual reclamation or a machine
stack measurement.

* `owners` enumerates all 32 combinations of two directed strong or weak
  links, four external roots and a possible duty due on A at exit. Both
  nodes are already constructed. Remove all other external owners and
  finish synchronous drops. Observe A. A due destructor on a live payload
  yields `overdue` first. Otherwise distinguish reachable `retained`,
  unreachable `stranded`, dead payload with live `control`, and `released`.
  A weak external root cannot rescue a stranded cycle.
* `stack` reports the exact decimal peak with `+` for a fitting budget or
  `-` for excess. Use the recurrence in chapter 31, with `interrupt`
  additional bytes allowed at any point on this stack. Zero excludes
  same-stack interference. The model admits depth 0 through 32 and one
  to four decimal digits per input. These are test harness limits.

The fixtures exclude concurrent resurrection, arbitrary graph sizes,
backend frame validation and dynamic capacity protocols. Those require
additional adapters.

## Reproduce

The [document runner](../../../tests/compiler/document/shards.lr) includes these
checks in the Linux bootstrap job. For focused runs on Linux x86-64
use Bash from the repository root with an executable private directory.
The trim step processes host code only.

```bash
set -eo pipefail
work=$(mktemp -d)
seed=lyren/bootstrap/b0/mlir/linux0.static
"$seed" < lyren/bootstrap/c0/core/compiler.b0 > "$work/c0"
chmod 700 "$work/c0"
"$work/c0" < lyren/build/native/bind_input.lr | "$seed" > "$work/trim"
chmod 700 "$work/trim"
lexer=(lyren/syntax/{arena,tokens,lexer}.lr)
common=("${lexer[@]}" lyren/syntax/{expressions,groups,clauses,output,observe}.lr)
helpers=(tests/compiler/syntax/{checks,trees}.lr)
cat "${lexer[@]}" lyren/syntax/{output,text}.lr tests/compiler/syntax/checks.lr \
  lyren/.x/runner/{ir,claims,cases,lists,runs,pairs}.lr |
  "$work/trim" | "$work/c0" | "$seed" > "$work/cases"
cat "${common[@]}" "${helpers[@]}" \
  lyren/.x/runner/{ir,graphemes,operators,storage,resources,replay}.lr |
  "$work/trim" | "$work/c0" | "$seed" > "$work/replay"
cat "${common[@]}" "${helpers[@]}" lyren/.x/runner/matrix.lr |
  "$work/trim" | "$work/c0" | "$seed" > "$work/matrix"
e=lyren/elaborate
cat "${common[@]::6}" lyren/syntax/integers.lr "$e/parse.lr" | "$work/trim" | "$work/c0" | "$seed" > "$work/parse"
cat lyren/syntax/arena.lr "$e"/{tree,words,print,arena,scope,report,groups}.lr \
  "$e"/{references,components,positivity,termination,recursion}.lr |
  "$work/trim" | "$work/c0" | "$seed" > "$work/groups"
cat lyren/syntax/arena.lr "$e"/{tree,arena,words,types,scope,ownership,effects}.lr \
  "$e"/{expressions,guards,declarations,print,report,records,main}.lr |
  "$work/trim" | "$work/c0" | "$seed" > "$work/check"
cat lyren/syntax/arena.lr "$e"/{tree,words,print}.lr \
  lyren/interpret/{arena,values,evaluate,guards,records,handlers,run,main}.lr |
  "$work/trim" | "$work/c0" | "$seed" > "$work/evaluate"
cat lyren/syntax/arena.lr "$e"/{tree,words,print}.lr lyren/interpret/arena.lr \
  lyren/syntax/{text,fragments}.lr lyren/interpret/{observe,report}.lr |
  "$work/trim" | "$work/c0" | "$seed" > "$work/observe"
g=lyren/generate
cat lyren/syntax/arena.lr "$e/tree.lr" "$g"/{arena,declarations,report}.lr \
  lyren/syntax/{text,fragments}.lr "$g/collect.lr" |
  "$work/trim" | "$work/c0" | "$seed" > "$work/collect"
cat lyren/syntax/arena.lr "$e/tree.lr" "$g"/{arena,declarations,report,emit}.lr \
  "$g"/{expressions,applications,handlers,functions,regions,boxes,matches,main}.lr |
  "$work/trim" | "$work/c0" | "$seed" > "$work/generate"
d=lyren/compiler/dependent
cat "$d"/{dialect,syntax,terms,substitution,kernel,check,facts,display}.lr \
  "$d"/{specialize,executable}.lr |
  "$work/trim" | "$work/c0" | "$seed" > "$work/dependent"
chmod 700 "$work"/{cases,replay,matrix,parse,groups,check}
chmod 700 "$work"/{evaluate,observe,collect,generate,dependent}
"$work/matrix"
printf U > "$work/lists"
while read -r leaf <&3; do
  shard=lyren/.x/tests/$leaf
  printf T | cat - "$shard" | "$work/cases" | tee -a "$work/lists"
  printf R | cat - "$shard" | "$work/cases" > "$work/requests"
  "$work/replay" < "$work/requests"
  printf O > "$work/observed"
  for ((k = 0; ; k++)); do
    printf 'S%d\n' "$k" | cat - "$shard" | "$work/cases" > "$work/source"
    test -s "$work/source" || break
    printf I | cat - "$work/source" | "$work/parse" > "$work/image"
    printf G | cat - "$work/image" | "$work/groups" >> "$work/observed"
    printf C | cat - "$work/image" | "$work/check" > "$work/checked"
    cat "$work/checked" >> "$work/observed"
    if printf 'accepted\n' | cmp -s - "$work/checked"; then
      printf L | cat - "$work/image" | "$work/evaluate" | "$work/observe" |
        paste -s -d ' ' - >> "$work/observed"
      if ! "$work/collect" < "$work/image" > "$work/table"; then
        head -n 1 "$work/table" >> "$work/observed"
      elif printf V | cat - "$work/image" "$work/table" |
        "$work/generate" > "$work/program"; then
        cat "$g/runtime.lr" "$work/program" | "$work/c0" | "$seed" > "$work/native"
        chmod 700 "$work/native"
        "$work/native" | paste -s -d ' ' - >> "$work/observed"
      else
        head -n 1 "$work/program" >> "$work/observed"
      fi
    else
      printf 'unchecked\nunchecked\n' >> "$work/observed"
    fi
  done
  printf '\n' | cat "$work/observed" - "$shard" | "$work/cases"
  for ((k = 0; ; k++)); do
    printf 'W%d\n' "$k" | cat - "$shard" | "$work/cases" > "$work/source"
    test -s "$work/source" || break
    status=0
    printf X | cat - "$work/source" | "$work/dependent" > "$work/reply" || status=$?
    { printf 'D%d\n%d\n' "$k" "$status"; cat "$work/reply"; printf '\n'; } |
      cat - "$shard" | "$work/cases"
  done
done 3< lyren/.x/runner/shards.txt
"$work/cases" < "$work/lists"
```

Count unique obligations by phase, including pending ones. The last
request prints them, as in
`phases: syntax 82 pass, check 115 pass and 577 pending, ...`, and the
document runner pins that line with the ID count, so a new case or a
claim that moves from pending to pass updates both. Report failed,
unsupported, missing and interrupted observations separately. Do not
divide passing examples by examples selected for execution and call that
language coverage. Keep the [historical report](../../../.x/coverage.md)
separate until adapter identities and denominators match.
