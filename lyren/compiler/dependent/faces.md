# Faces and systems

A face says where a cube is defined, as in `i = 0 ∨ (j = 1 ∧ k = 0)`. A system
gives values on some faces. [faces.lyr](faces.lyr) and [systems.lyr](systems.lyr)
compute with those of the [cubical core](../../.x/spec/12-kernel.md#cubical-core).
The checker has no dimensions yet, so only the tests link these libraries. They
need the records of [arena.lyr](arena.lyr) and nothing else. A user imports both
modules, as in `faces.meet` and `systems.side`.

## The face lattice

| Function | Result |
| --- | --- |
| `atom b i e` | The face `i = e` for the endpoint 0 or 1 |
| `true_face b` | The face that holds everywhere. The false face is 0 |
| `both b f g` | The meet of f and g |
| `either b f g` | The join of f and g |
| `uncovered b f g` | The first cell of f outside g, or 0 if g covers f |
| `same b f g` | Whether f and g are the same face |
| `dimension_face b r e` | The face `r = e` of a dimension term r |
| `replaced b i r f` | f with the term r in place of the dimension i |

- **Normal form.** A face is a list of assignments of endpoints to dimensions,
  in ascending order. None of them extends another. So each face has exactly
  one list, and conversion can compare the lists.
- **Meet.** `i = 0 ∧ i = 1` is false. Two assignments combine into one unless
  they disagree about a dimension.
- **Cover.** `i = 0 ∨ i = 1` does not cover the true face. In general a face
  covers a cell only if one of its own cells does.
- **Terms.** A dimension term is a dimension, an endpoint, a reversal, a meet
  or a join. `i ∧ j` is 1 where both are and 0 where either is. A join is
  dual and a reversal swaps the endpoints.
- **Conversion of terms.** The faces of a term do not determine it.
  `i ∧ ¬i` and `(i ∧ ¬i) ∧ (j ∨ ¬j)` have the same two faces, but no law of
  a De Morgan algebra equates them. Dimensions will need a normal form of
  their own.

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
