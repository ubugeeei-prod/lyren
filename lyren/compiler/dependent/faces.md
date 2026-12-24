# The face lattice

A face says where a cube is defined, as in `i = 0 ∨ (j = 1 ∧ k = 0)`.
[faces.lyr](faces.lyr) computes with the faces of the
[cubical core](../../.x/spec/12-kernel.md#cubical-core). The checker has no
dimensions yet, so only the tests link this library. It needs the records of
[arena.lyr](arena.lyr) and nothing else.

| Function | Result |
| --- | --- |
| `atom_face b i e` | The face `i = e` for the endpoint 0 or 1 |
| `true_face b` | The face that holds everywhere. The false face is 0 |
| `both_faces b f g` | The meet of f and g |
| `either_face b f g` | The join of f and g |
| `uncovered b f g` | The first cell of f outside g, or 0 if g covers f |
| `same_face b f g` | Whether f and g are the same face |
| `dimension_face b r e` | The face `r = e` of a dimension term r |
| `replaced_face b i r f` | f with the term r in place of the dimension i |

- **Normal form.** A face is a list of assignments of endpoints to dimensions,
  in ascending order. None of them extends another. So each face has exactly
  one list, and conversion can compare the lists.
- **Meet.** `i = 0 ∧ i = 1` is false. Two assignments combine into one unless
  they disagree about a dimension.
- **Cover.** A system is complete if `uncovered` gives 0 for its extent and
  the join of its faces. Otherwise the cell names a missing case.
  `i = 0 ∨ i = 1` does not cover the true face.
- **Terms.** A dimension term is a dimension, an endpoint, a reversal, a meet
  or a join. `i ∧ j` is 1 where both are and 0 where either is. A join is
  dual and a reversal swaps the endpoints.
- **Conversion of terms.** The faces of a term do not determine it.
  `i ∧ ¬i` and `(i ∧ ¬i) ∧ (j ∨ ¬j)` have the same two faces, but no law of
  a De Morgan algebra equates them. Dimensions will need a normal form of
  their own.
- **Errors.** A full arena records E39, as for every record of the checker.
  The null record then reads as the false face, so check `failed` before
  you use a result.

[Its suite](../../../tests/compiler/faces/README.md) replays the four face rows
of [kernel.jsonl](../../.x/tests/kernel.jsonl) and compares every operation with
truth tables over four dimensions.
