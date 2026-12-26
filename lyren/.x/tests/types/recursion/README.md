# Recursion cases

TYP.REC holds the cases of
[recursive groups and productivity](../../../spec/08-recursion.md).
[Suite 43](../../../../../tests/compiler/recursion/README.md) checks each
case that has a source with the
[group filter](../../../../elaborate/recursion.md), then, once the filter
accepts the groups, with the next-dialect checker, and runs each
scenario that the checker accepts in the
[reference evaluator](../../../../interpret/). Each shard groups the
cases that share a rule.

| Shard | Rule |
| --- | --- |
| [fields.lyr](fields.lyr) | A field names the group strictly positively, never in a domain. |
| [aliases.lyr](aliases.lyr) | A transparent alias that names the group belongs to it. |
| [summaries.lyr](summaries.lyr) | A type may hold the group only at a parameter that it keeps strictly positive. |
| [holders.lyr](holders.lyr) | An array, a box, a vector and a result keep their parameters strictly positive. |
| [parameters.lyr](parameters.lyr) | Each parameter has its own summary, for the first four of a family over types. |
| [mutual.lyr](mutual.lyr) | Positivity holds over the entire group, and one that also holds code is unsupported. |
| [records.lyr](records.lyr) | Record fields, initializers and nominal representations are checked like payloads. |
| [results.lyr](results.lyr) | A stated result is the declaring family, whose indices hide no occurrence. |
| [descent.lyr](descent.lyr) | A total group shrinks a decomposed input on every loop. |
| [loops.lyr](loops.lyr) | A loop that shrinks no input keeps a total group from terminating. |
| [products.lyr](products.lyr) | A let binds as an arm does, and a product pattern's parts keep the sizes of the parts in their positions. |
| [conditions.lyr](conditions.lyr) | A guard after `when` and an operand are code, and their calls count. |
| [graphs.lyr](graphs.lyr) | Size-change graphs compose, and every idempotent loop shrinks its diagonal. |
| [numbers.lyr](numbers.lyr) | A number that comes closer to a bound, such as the length of a slice, shrinks, where the path to the call proves the condition. |
| [lengths.lyr](lengths.lyr) | The length of a vector that each call lends on is a bound, and that of a `mut` one is none. |
| [requests.lyr](requests.lyr) | Only a total request or a value forbids diverge, and an escape is never certified. |
| [effects.lyr](effects.lyr) | The name of an effect or a region is no use of a declaration, and a type that an effect carries is one. |
| [guards.lyr](guards.lyr) | A corecursive call waits under a lazy field until the next observation. |
| [constructions.lyr](constructions.lyr) | A construction delays its lazy fields, labeled or not, in a sum, a record or a nominal type. |
| [consumers.lyr](consumers.lyr) | A use outside the place returned consumes the stream. |
| [heads.lyr](heads.lyr) | The head of a pattern has a name that something gives. |
| [storage.lyr](storage.lyr) | Building a payload of a recursive sum requests storage, which no signature may hide. |

## Reading a case

A case follows the [shared conventions](../../README.md#authoring) and
adds these fields before its source.

- `legacy` keeps the id that a case had before this family replaced
  `lyren/.x/tests/recursion.jsonl` and `tests/compiler/recursion/cases.jsonl`,
  such as recursion_negative for a row or codomain for an adjacent case.
  A case added since has none.
- A scenario states its acceptance row in `scenario` and the observation
  that the row expects in `observation`, in words that the replay does not
  parse. Every other case names the scenario that it stands next to in
  `neighbor`.

The `check` product states what the filters print for the source. Its
`verdict` is the group filter's, unless the case names `groups`: the
filter then accepted the unit with exactly those groups, as in
`inductive nat total even,odd`, and the verdict is the checker's.

| Verdict | Fields |
| --- | --- |
| `accept` | None. A scenario adds `execute`, the evaluator's report. |
| `reject` | `rule`, the rule broken, such as positivity, and `at`. |
| `unsupported` | `rule`, the feature missing, such as expression, and `at`. |
| `blocked` | `rule`, the limit reached, such as depth, and `at`. The check is incomplete, so it is no rejection. |

`at := (line, text)` gives the line of the verdict's offset, counting
from 1 in the decoded source, and the source at that offset: a name, or
a single byte when no name starts there. `execute` gives the evaluator's
guard `entries`, the `body` its guards selected, its `drops` and main's
`value`, each as the report prints it.

A pending case has no source yet. Its check states the status and the
verdict alone, so no finding is invented for it. The comment above it
names what the checker still lacks.

## Adding a case

Take the next unused serial, TYP.REC.303 at this revision. Put the case
after the scenario that it stands next to, in the shard of its rule, and
raise `recursion_count` in the
[replay](../../../../../tests/compiler/recursion/replay.lyr). A new shard
joins `recursion_shards` there.
