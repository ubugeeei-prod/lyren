# Dimension terms, faces and systems

A term such as `i ∧ (j ∨ ¬k)` is a place on a cube. A face says where a cube is
defined, as in `i = 0 ∨ (j = 1 ∧ k = 0)`, and a system gives values on some faces.
[faces.lyr](faces.lyr) and [systems.lyr](systems.lyr) compute with those of the
[cubical core](../../.x/spec/12-kernel.md#cubical-core).
The checker and its kernel use the terms as [dimensions](paths.md#points-of-a-path).
Only the tests use faces and systems yet. Both libraries need the records of
[arena.lyr](arena.lyr) and nothing else. A user imports the modules, as in
`faces.meet` and `systems.side`.

## Terms and faces

Both have one normal form. A face is the term that is 1 where the face holds, so
`i = 1` is the term i and `i = 0` is `¬i`.

| Function | Result |
| --- | --- |
| `atom b i e` | The dimension i for the endpoint 1 and `¬i` for 0. As a face it is `i = e` |
| `true_face b` | The endpoint 1, which is the face that holds everywhere. The endpoint 0 and the false face are 0 |
| `meet b r s` | The term `r ∧ s` |
| `either b r s` | The term `r ∨ s`, also the join of two faces |
| `reversed b r` | The term `¬r` |
| `replaced b env r` | The term r with the values of an environment in place of its dimensions |
| `dimension_face b r e` | The face `r = e` for the endpoint 0 or 1 |
| `both b f g` | The meet of two faces |
| `replaced_face b env f` | The face f with the values of an environment in place of its dimensions |
| `uncovered b f g` | The first cell of f outside g, or 0 if g covers f |
| `same b r s` | Whether two terms or two faces are equal |

- **Normal form.** A term is a join of meets of dimensions and reversed ones. The
  list has these meets in ascending order, and none of them has all atoms of
  another one. No law of a De Morgan algebra relates i to `¬i`, so each term has
  exactly one list, and conversion can compare the lists.
- **Meet.** `i = 0 ∧ i = 1` is false, so a face has no cell with both endpoints of
  a dimension. A term keeps such a cell, since `i ∧ ¬i` is not 0. The face
  `r = 1` is the list of r without these cells.
- **Cover.** `i = 0 ∨ i = 1` does not cover the true face. In general a face
  covers a cell only if one of its own cells does.
- **Conversion of terms.** The faces of a term do not determine it. `i ∧ ¬i` and
  `(i ∧ ¬i) ∧ (j ∨ ¬j)` have the same two faces but are two terms, so compare the
  terms.
- **Substitution.** All values take their places at once. An environment is that
  of the checker's own substitution, and the value of a dimension is a term or the
  key of another dimension.

## Systems

A tube and the methods of a path constructor are systems. A value in one is a
number of the caller, such as the record of a term, and the library never looks
into it. So the library says where two values must convert, and the caller
decides whether they do.

| Function | Result |
| --- | --- |
| `side b f v s` | The system s with the value v on the face f before it. 0 is the empty system |
| `extent_of b s` | The face where s has a value |
| `side_on b s f` | The first side of s that holds on all of f, or 0 |
| `next_overlap b f x y` | The next two sides that meet under the ambient face f, and where they do |
| `independent b i f` | Whether f has no condition on the dimension i |
| `open_box b i v s` | The base v at `i = 0` before the tube s |
| `composed b s x` | What the composition with the tube s gives on the cell x |

- **Agreement.** Walk over a system with `next_overlap` and compare the two
  values on each cell of the face that it gives. It passes over sides that meet
  nowhere under the ambient face.
- **Completeness.** A system is complete on f if `uncovered b f (extent_of b s)`
  is 0. Otherwise the cell names a missing case.
- **Composition along i.** The extent of the tube must be independent of i.
  The overlaps of the open box are where the base must agree with the tube at
  0 and where the tube must agree with itself.
- **Result.** On a cell where a side of the tube holds, a composition is the
  end of this side at 1. Where no side meets the cell, it is a transport of the
  base. On any other cell only the equations of the family can decide, and the
  library has no families.

## Errors

A full arena records E39, as for every record of the checker. The null record
then reads as the false face or the empty system, so check `failed` before you
use a result.

[The suite](../../../tests/compiler/faces/README.md) of both libraries decides the
rows of [kernel.jsonl](../../.x/tests/kernel.jsonl) and
[transport.jsonl](../../.x/tests/transport.jsonl) that ask about faces and systems
alone. It also compares both libraries with truth tables.
