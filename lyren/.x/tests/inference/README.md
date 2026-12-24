# Inference scenario programs

These next-dialect programs realize rows of
[inference.jsonl](../inference.jsonl) for
[deterministic inference and exported overloads](../../spec/42-inference.md).
Each one names its row in its first line. The
[inference replay](../../../../tests/compiler/inference/) checks them with
the group filter and the [next-dialect checker](../../../elaborate/) and
states, in [readings.jsonl](../../../../tests/compiler/inference/readings.jsonl),
the verdict each row's words call for.

| Row | Program | Verdict |
| --- | --- | --- |
| inference_head | [inference_head.lyr](inference_head.lyr) | Accepted. `meters` and `seconds` share u32 storage, and a meters input selects the candidate whose u32 result the caller's annotation accepts. |
| inference_alias | [inference_alias.lyr](inference_alias.lyr) | Rejected for coverage at the `word` clause: `let word := u32` is u32 itself, so the second clause could never be selected. |
| inference_range | [inference_range.lyr](inference_range.lyr) | Rejected as `ambiguous` at `256`: the numeral fits only the u64 input, yet range never splits u8 from u64. |
| inference_annotated | [inference_annotated.lyr](inference_annotated.lyr) | Rejected as a type at `256`: `u8 256` selects the u8 candidate, which no octet beyond 255 fits. |
| inference_guard | [inference_guard.lyr](inference_guard.lyr) | Rejected for coverage at `when`: the one u8 clause has a guard, which covers nothing, so the u8 group is incomplete. |
| inference_result | [inference_result.lyr](inference_result.lyr) | Rejected as `ambiguous` at `1`: the numeral fits u8 and u32, and the bool annotation of the result does not choose. |
| inference_partial | [inference_partial.lyr](inference_partial.lyr) | Dependent checker: E42 at `combine 1`, which stops before the second input that splits the set, listing both candidates. |
| inference_arrow | [inference_arrow.lyr](inference_arrow.lyr) | Dependent checker: accepted, as `bool -> u32` supplies the second input's domain and selects the bool group. |
| inference_export | [inference_export.lyr](inference_export.lyr) | Rejected for `scope` at the `meters` head by the group filter: the set is public and meters is not. |

Rows inference_partial and inference_arrow need candidates that split at
their second input, which only the [dependent checker](../../../compiler/dependent/)
reads. The replay runs them there and reports that pipeline apart. The
other rows have no program yet. Row inference_import needs two modules of
one unit, which the next-dialect checker
[links](../../../elaborate/README.md#modules). No checker here keeps edit
sessions or previews, and the inference_producer_ rows need packages built
apart.
