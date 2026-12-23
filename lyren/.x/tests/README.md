# Conformance by behavior

Start with the [task loop](../../../.agents/skills/lyren-conformance/SKILL.md).
The [specification](../spec/README.md) owns the rules. A case
owns its input and expected observations. Replay owns the measured result.
The status product in a case records the required adapter coverage at
this revision. A claimed pass must be reproduced. A skipped phase is
inapplicable. A pending phase needs an adapter. Neither earns a pass.

## Where to add a case

Use one numbered product per behavior under `<domain>/<family>/`.
Keep multiline input and structured expectations together. Put executable
adapters in [the runner directory](../runner/). The [specification](../spec/)
defines the rule. Link to it from the family index below.

This index covers inference and evidence across mutation. Older fixtures and JSONL manifests
still feed other suites. Before retiring one, compare its source bytes,
context, phase and expected observations. Preserve distinct obligations
and historical IDs even when two examples share a program. Resolve
conflicting expectations against the rule before counting either as covered.

## Finding work

| Family | Owner | Inputs |
| --- | --- | --- |
| SYN.APP | [Application](../spec/02-language.md#positional-application) | [Tree product](../runner/matrix.lr) |
| INF.APP | [Inference across an application](../spec/42-inference.md#inference-across-an-application) | [Shapes](inference/application/shapes.lr), [constraints](inference/application/constraints.lr), [boundaries](inference/application/boundaries.lr) |
| INF.KIND | [Higher kinds](../spec/42-inference.md#recovering-omitted-constructors) | [Explicit arguments](inference/constructors/explicit.lr), [recovery](inference/constructors/recovery.lr), [constraints](inference/constructors/constraints.lr) |
| INF.INDEX | [Natural indices](../spec/42-inference.md#recovering-natural-indices) | [Affine](inference/indices/affine.lr), [squares](inference/indices/squares.lr), [systems](inference/indices/systems.lr), [symbolic](inference/indices/symbolic.lr), [retention](inference/indices/retention.lr) |
| MEM.FACT | [Evidence across mutation](../spec/26-destruction.md#evidence-across-mutation) | [Stores](ownership/evidence/stores.lr), [Places](ownership/evidence/places.lr), [Joins](ownership/evidence/joins.lr), [Guards](ownership/evidence/guards.lr) |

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
git grep -n 'pending' -- 'lyren/.x/tests/inference/*/*.lr' 'lyren/.x/tests/ownership/*/*.lr' 'tests/compiler/*/rows.txt'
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
[shapes.lr](inference/application/shapes.lr). Each source is
self-contained. The [reader](../runner/ir.lr) parses data without running its
declarations. Raw multiline strings preserve embedded escapes. Use a
longer delimiter around an embedded triple quote. Keep invalid UTF-8 as
a byte fixture in the [binary-safe corpus](../../../tests/README.md).

- A tree compares the entire observation. Recovery must preserve siblings.
- Accept requires checking and comparing the inferred type of `target`
  by conversion. Run also compares the resulting value. Keep effects,
  drops and allocation traces separate when observable.
- Reject requires successful parsing and the intended failed obligation.
  Compare the reason and source target. Message text is illustrative.
  A parser error, crash, timeout, unsupported feature or unrelated error
  never satisfies a negative case.
- Preview checks the original type, then the specified edits in order
  against clean sessions. Check surviving candidates after evidence disappears.

The [replay](../runner/replay.lr) currently checks syntax, exact trees and the
shape of expectations. Only the syntax phase may claim pass. Recovery
checks the missing node, independent of diagnostic prose. The semantic
observations remain pending. The bootstrap host uses one arena. Keep each
existing shard at eight cases until its count guard is updated. Use a
fresh process per shard. Never trim an input to evade a resource limit.

## Reproduce

The [document runner](../../../tests/compiler/document/runner.lr) includes these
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
common=(lyren/syntax/{arena,lexer,expressions,groups,clauses,output,observe}.lr)
helpers=(tests/compiler/syntax/{checks,trees}.lr)
cat "${common[@]}" lyren/syntax/text.lr "${helpers[@]}" lyren/.x/runner/{ir,replay}.lr |
  "$work/trim" | "$work/c0" | "$seed" > "$work/replay"
cat "${common[@]}" "${helpers[@]}" lyren/.x/runner/matrix.lr |
  "$work/trim" | "$work/c0" | "$seed" > "$work/matrix"
chmod 700 "$work/replay" "$work/matrix"
"$work/matrix"
for shard in lyren/.x/tests/inference/{application,constructors,indices}/*.lr lyren/.x/tests/ownership/evidence/*.lr; do
  "$work/replay" < "$shard" >> "$work/cases.log"
done
cat "$work/cases.log"
cut -d' ' -f1 "$work/cases.log" | sort | uniq -d > "$work/duplicate"
test ! -s "$work/duplicate"
```

Count unique obligations by phase, including pending ones. Report failed,
unsupported, missing and interrupted observations separately. Do not
divide passing examples by examples selected for execution and call that
language coverage. Keep the [historical report](../../../.x/coverage.md)
separate until adapter identities and denominators match.
