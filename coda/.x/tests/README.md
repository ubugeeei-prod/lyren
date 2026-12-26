# Coda acceptance scenarios

[F2 verifier scenarios](ownership.md) · [Extension scenarios](extensions.md)

The [rule index](../spec/index.json) selects ten existing obligations from
[execution and validation](../spec/semantics.md). The IDs below point into
[semantics.jsonl](semantics.jsonl). These are observations to check.
A row alone does not establish implementation or test coverage.

| Rule | Scope | Scenario ID |
| --- | --- | --- |
| C001 | Scalar execution | `semantics_max` |
| C002 | Execution budget | `semantics_fuel` |
| C003 | Execution budget | `semantics_fuel_ok` |
| C004 | Graph | `semantics_swap` |
| C005 | Graph | `semantics_dom` |
| C006 | Memory | `semantics_token` |
| C007 | Passes | `semantics_dead` |
| C008 | Memory | `semantics_guard` |
| C009 | Passes | `semantics_target` |
| C010 | Passes | `semantics_spill` |

Scalar cases exercise the core word contract. [semantics.jsonl](semantics.jsonl)
contains 15 scenarios (10 indexed in [index.json](../spec/index.json)). Graph, memory
and pass rows also describe target requirements. Use the
[stage contracts](../spec/contracts.md) to select an implementation.

## Refused modules

[refusals.jsonl](refusals.jsonl) has one module for each reason of a refusal. The
[fields](../spec/later.md#8-refused-modules) are explained in the specification. A case
with the status `main` has the answer of the upstream verifier. A `proposed` one belongs
to a form that no reader has yet.
