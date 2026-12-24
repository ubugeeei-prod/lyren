# Level cases

TYP.LEVEL holds the cases of
[universe schemas and conversion](../../../spec/11-levels.md).
[Suite 46](../../../../../tests/compiler/levels/README.md) checks each case
that has a source with the [dependent checker](../../../../compiler/dependent/).
Each shard groups the cases that share a rule.

| Shard | Rule |
| --- | --- |
| [universes.lyr](universes.lyr) | A universe lives in its successor, never in itself or in a larger universe. |
| [formation.lyr](formation.lyr) | The universe of a dependent function, pair or path type. |
| [maxima.lyr](maxima.lyr) | Maxima compare by their canonical form, also in the function types formed in them. |
| [constraints.lyr](constraints.lyr) | Level unknowns and their constraints. |
| [eligible.lyr](eligible.lyr) | An unbound one-letter name in a level of a signature or clause input is a level parameter. |
| [instances.lyr](instances.lyr) | Each use of a schema instantiates it afresh. |
| [implicit.lyr](implicit.lyr) | An implicit input takes its type and level from the next argument. |
| [named.lyr](named.lyr) | A named argument fills an implicit input or a level. |
| [runtime.lyr](runtime.lyr) | No level is a runtime value. |
| [prefix.lyr](prefix.lyr) | Level binders form a prefix. |
| [boundary.lyr](boundary.lyr) | A check that a limit stops is blocked, never rejected. |
| [reflexivity.lyr](reflexivity.lyr) | `refl` inhabits a path exactly when its endpoints convert. |

## Reading a case

A case follows the [shared conventions](../../README.md#authoring) and
adds these fields before its source.

- `legacy` keeps the id that a case had before this family replaced
  `lyren/.x/tests/levels.jsonl` and `tests/compiler/levels/cases.jsonl`,
  such as levels_zero for a row or zero_formation for an adjacent case.
  A case added since has none.
- A scenario states its acceptance row in `scenario` and the observation
  that the row expects in `observation`, as independent mathematical
  judgments. Every other case names the scenario that it stands next to
  in `neighbor` and follows it in the listing.
- `dialect := dependent` gives `source` the grammar of the dependent
  fragment, so a case claims no next-dialect `syntax` phase. The checker
  parses the source as part of its check. No case runs or opens in an
  editor.

The `check` product states what the dependent checker prints. Its
`context` is the type that the last declaration of the source is written
with, empty for a clause. That declaration gives the interface a client
sees, as `target` does in other families.

| Verdict | Fields |
| --- | --- |
| `accept` | `inferred`, the type printed for the last declaration. |
| `reject` | `rule`, the diagnostic code, `at` and `message`. |
| `blocked` | The same for E39, a source, arena or depth limit. The check is incomplete, so it is no rejection. |

`at := (line, text)` gives the line of the diagnostic's offset, counting
from 1 in the decoded source, and the source at that offset: a name or a
single byte. An empty text is the end of the program, where a limit
found while checking the last declaration is reported. `message` is the
exact text that the checker prints after the offset, empty when it
prints none.

A pending case has no source yet. Its check states the status, an empty
context and the verdict alone, so no finding is invented for it. The
comment above it names what the dependent fragment still lacks.

## Adding a case

Take the next unused serial, TYP.LEVEL.114 at this revision. Put the
case after the scenario that it stands next to, in the shard of its rule.
Raise `level_count` in the [replay](../../../../../tests/compiler/levels/replay.lyr),
and list a new shard in `level_shard`.
