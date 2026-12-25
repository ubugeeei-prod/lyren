# Raw pointers

How the [reference evaluator](README.md) runs `ptr.from_ref`, `ptr.from_mut`,
`ptr.read` and `ptr.write`, which the [checker](../elaborate/rules.md) types,
as [addresses and access authority](../.x/spec/23-provenance.md) and the
[raw access model](../.x/spec/18-interfaces.md#raw-access-model) ask.
[pointers.lyr](pointers.lyr) holds the rules, and [part_places.lyr](part_places.lyr)
those for a part of a place. The RUN.PTR cases, for
[numbers](../.x/tests/evaluation/units/pointers.lyr) and
[parts](../.x/tests/evaluation/units/pointer_parts.lyr), and the `ptr_` cases of the
[execution suite](../../tests/compiler/execution/README.md) observe them.

```lyren
let main :=
  | () -> (
    let x := mut (u32 42);
    let p := ptr.from_mut x;
    with unsafe (ptr.write p 7);
    x
  )
```

This run gives `value 7`. With `let y := x;` before the write it stops as
`invalid 9`, since the owner read `x` while `p` held it exclusively.

- **Storage.** A local and an input each hold their number in a record of
  their own, which is the storage that a pointer names. A later place never
  gets the same record, so an ended pointer never becomes valid again. Reading
  a place by value copies the number, so a write reaches no copy made before.
- **Parts.** A local, an input and a name in a pattern may also hold a record, a tuple,
  an option, an array or a vector. In a unit with pointers such a value has records of
  its own all the way down. A pointer to a field, an element or the whole names the
  local and the steps from there, as `rows`, 1, `left` for `q.rows[1].left`. The indices
  run when the pointer is made, and one past the length fails as `xs[i]` does. Two
  places overlap if the steps of one begin with those of the other, and only then does
  an access of one conflict with a pointer to the other. A push, a pop and a call that
  takes a `mut` loan count as a write of the whole, and so does a move.
- **Names in patterns.** `n` of `some n` is a copy with a scope of its own, by
  [chapter 26](../.x/spec/26-destruction.md). A pointer to it lasts as long as the arm, and a
  write of the option does not reach it.
- **Origin.** A loan of a place and a pointer to it form a tree under the
  owner. `ptr.from_ref` derives a pointer that reads and `ptr.from_mut` one that
  also writes. A copy of a pointer is the same origin.
- **Conflicts.** A write through one origin ends every other one that is not
  above it in the tree, and a read ends the exclusive ones among them. Making an
  origin that writes counts as a write and making one that reads as a read. A
  use of the owner is a read. No event marks the end of a pointer, so a conflict
  shows at the next use of the pointer that it ended, and a pointer that no
  later use reaches breaks nothing.
- **The boundary.** `with unsafe (e)` runs `e` as it is, and
  `let _ := with unsafe;` changes nothing for the rest of its sequence. Every
  access is checked, inside the boundary too.

| Outcome | Access |
| --- | --- |
| `invalid 5` | through a loan whose place ended |
| `invalid 6` | through a loan that a conflicting access ended, or a call that is given one |
| `invalid 7` | a write through an origin that only reads. The checker rejects most such programs. |
| `invalid 8` | through a pointer whose place ended |
| `invalid 9` | through a pointer that a conflicting access ended |

A pointer reaches numbers and truth values, and records, tuples, options, arrays and
sums without a payload that are made of these. So no access of this fragment can be
misaligned or of storage without a value.

Unsupported are a pointer to a value with an owner in it, as a box or a vector, to a
text, a sum with a payload or a failure, to a top-level value, to a part of what an input
only lends, and to a name that a clause value captured. So are a slice of an array while
a pointer names something in it, `mem.replace` and `mem.swap`, and a captured place that
is read where it runs after a pointer to it was made: the run cannot tell when the
capture lent it.

A unit that names `ptr` or `ptr_mut` cannot run `fork`, `join` or `race` yet.
The evaluator runs their children in one order, which would hide a
[data race](../.x/spec/22-memory.md) through two pointers.

Only a unit that names `ptr` or `ptr_mut` keeps origins. In any other unit all
uses of a number share one record, as before.
