# Raw pointers

How the [reference evaluator](README.md) runs `ptr.from_ref`, `ptr.from_mut`,
`ptr.read` and `ptr.write`, which the [checker](../elaborate/rules.md) types,
as [addresses and access authority](../.x/spec/23-provenance.md) and the
[raw access model](../.x/spec/18-interfaces.md#raw-access-model) ask.
[pointers.lyr](pointers.lyr) holds the rules. The
[RUN.PTR](../.x/tests/evaluation/units/pointers.lyr) cases and the `ptr_`
cases of the [execution suite](../../tests/compiler/execution/README.md)
observe them.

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

A pointer reaches whole numbers and truth values only, so no access of this
fragment can be misaligned, out of bounds or of storage without a value.

Unsupported are a pointer to a resource, a text, an option, a product or an
array, to a field or an element, to a top-level value, and to a name that a
pattern bound or a clause value captured. So is a captured place that is read
where it runs after a pointer to it was made: the run cannot tell when the
capture lent it.

A unit that names `ptr` or `ptr_mut` cannot run `fork`, `join` or `race` yet.
The evaluator runs their children in one order, which would hide a
[data race](../.x/spec/22-memory.md) through two pointers.

Only a unit that names `ptr` or `ptr_mut` keeps origins. In any other unit all
uses of a number share one record, as before.
