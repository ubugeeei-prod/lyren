# Raw pointers

How the [reference evaluator](README.md) runs the operations of `ptr`, which the
[checker](../elaborate/pointers.md) types,
as [addresses and access authority](../.x/spec/23-provenance.md) and the
[raw access model](../.x/spec/18-interfaces.md#raw-access-model) ask.
[pointers.lyr](pointers.lyr) holds the rules, [part_places.lyr](part_places.lyr)
those for a part of a place and [addresses.lyr](addresses.lyr) those for the pointers that
come from another one. The RUN.PTR cases, for
[numbers](../.x/tests/evaluation/units/pointers.lyr) and
[parts](../.x/tests/evaluation/units/pointer_parts.lyr), and the `ptr_` cases of the
[execution suite](../../tests/compiler/execution/README.md) observe them.

```lyren full
let env.core.(
  mem.(mut),
  num.(u32),
  ptr.(ptr, unsafe),
)

let main :=
  | () ->
    let x := mut (u32 42)
    let p := ptr.from_mut x
    with unsafe
      ptr.write p 7
    x
```

This run gives `value 7`. With `let y := x;` before the write it stops as
`invalid 9`, since the owner read `x` while `p` held it exclusively.

- **Storage.** A local and an input each hold their number in a record of
  their own, which is the storage that a pointer names. A later place never
  gets the same record, so an ended pointer never becomes valid again. Reading
  a place by value copies the number, so a write reaches no copy made before.
- **Parts.** A local, an input and a name in a pattern may also hold a record, a tuple,
  an option, an array or a vec. In a unit with pointers such a value has records of
  its own all the way down. A pointer to a field, an element or the whole names the
  local and the steps from there, as `rows`, 1, `left` for `q.rows[1].left`. The indices
  run when the pointer is made, and one past the length fails as `xs[i]` does. Two
  places overlap if the steps of one begin with those of the other, and only then does
  an access of one conflict with a pointer to the other. Lending a scalar field or
  element to a `ref` or `mut` input keeps its path, including the index evaluated once
  at the call. A `mut` loan counts as a write of the place it takes, even if the callee
  never writes. It is only reserved while the other arguments run, so they may read the
  place, also through a pointer, and the write counts when the call starts
  ([RUN.PTR.042–044](../.x/tests/evaluation/units/pointer_calls.lyr)). A push, a pop and a move
  count as writes of the whole.
- **Names in patterns.** `n` of `some n` is a copy with a scope of its own, by
  [chapter 26](../.x/spec/26-destruction.md). A pointer to it lasts as long as the arm, and a
  write of the option does not reach it.
- **Origin.** A loan of a place and a pointer to it form a tree under the
  owner. `ptr.from_ref` derives a pointer that reads and `ptr.from_mut` one that
  also writes. A copy of a pointer is the same origin.
  The loan of a number or a truth value is in that tree as well, whether a local, a
  tuple, an option or an input has it, so a pointer from it names `x`. A field lends its
  place where the checker meets the type `ref t`, and is copied anywhere else. So each
  such type goes down to the fields that give its value before they run, see
  [lent_results.lyr](lent_results.lyr): from a result, a local, an argument or a field
  of a record through blocks, arms, tuples, options and the bodies of function values,
  as in `apply (| r -> r.w) o` or `(ref u32, ref u32)` for `(r.k, r.w)`. A function
  value without types keeps those that it meets, so a call of `| (_, y) -> addr y` lends
  what its arrow says, also after a partial application. A local keeps the type that it
  writes for each later `x := e;`. One without a type takes that of its first value, see
  [lent_writes.lyr](lent_writes.lyr): from an ascription or a declared call, and
  otherwise each later value lends where the old one did. For the result of a function
  value its clause has to tell this, by an ascription, a field, an input or a declared
  call, or one of the two results has to show that it copies nothing that could lend.
  The payload of a constructor meets the type of its declaration. The record of a number
  belongs to one place alone, so it tells the place of `r.w` and the run needs no note
  of how `r` got there. That holds
  only because each use by value is a copy, also in a unit without `mut`. A loan whose
  place the run cannot tell, as that of an element, of a part of a top-level value or of
  a temporary record, reads alike, and a pointer to it is unsupported. So is a pointer
  to a part that came by value where its type lends, as a component of
  `same (r.k, r.w)` for `same : a -> a`, also if that call ends a body. The letters of a
  record or a sum count as the types that they stand for, see
  [lent_types.lyr](lent_types.lyr), but what goes into `p : (a, a)` or `some` for
  `option a` is copied before they are known. So a pointer to it is unsupported as well,
  and so is one to a tuple that runs as the input of a pipeline before its stage tells
  that it lends, or to what `m := some x.k;` gives a local whose first value was a
  `none` of a type that the run does not know, as that of a callback. The clauses of
  `same` serve each of its uses, so they keep no type of one. Where the function itself,
  a partial application of it or `some` meets a type with a loan for such a letter, as
  `ref u32 -> ref u32`, that use is unsupported, see
  [lent_functions.lyr](lent_functions.lyr). So is one where the letter stands alone, as
  in `option a -> bool`, since the body can still compare the address of what it got. An
  input without a type counts as a letter in a function without a signature, whatever
  its name. The name of a sum, a record or a nominal type lends nothing there: its
  values met their types where they were made.
- **Conflicts.** A write through one origin ends every other one that is not
  above it in the tree, and a read ends the exclusive ones among them. Making an
  origin that writes counts as a write and making one that reads as a read. A
  use of the owner is a read. No event marks the end of a pointer, so a conflict
  shows at the next use of the pointer that it ended, and a pointer that no
  later use reaches breaks nothing.
- **Addresses.** The address of a number or a truth value is where the run keeps its
  storage, also for a field of a record. Chapter 24 leaves the order of plain fields open,
  so the distance between two of them says nothing. The field keeps its address when a
  write replaces it or the whole record. An element of an array has none here.
  An address is never zero, a place ends before the next one starts, and no later place
  gets the same one. It is no constant of the program. For a
  [binary floating format](words/formats.lyr), one element spans 2, 4,
  8 or 16 bytes at 16, 32, 64 or 128 bits respectively. An exact rational
  has no such size, and only the integer widths 8, 16, 32, 64 and 128
  have a size here. `ptr.with_address`,
  `ptr.offset` and `ptr.map_address` accept the addresses from the start of the place to
  its end, and any other one is the failure `bounds`, also where the arithmetic would wrap.
  The new pointer has the origin of the old one, so a write through either leaves the
  other valid. The start of the place gives the old pointer back. The transform of
  `ptr.map_address` runs once, before the range is checked.
  [MEM.ADDR](../.x/tests/ownership/pointers/ranges.lyr) shows these.
- **Narrowing.** `ptr.as_const p` makes an origin below `p` that only reads. It is safe
  and touches no storage, so it never stops a run, also where `p` has ended. An access
  through the new pointer stops then. A later write through `p` ends the new pointer, as a
  write ends every pointer that reads.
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
| `invalid 10` | through a pointer that is not at the start of its place, so the access would pass the end |

A pointer reaches numbers, truth values and functions that own nothing, and records,
tuples, options, arrays and sums without a payload that are made of these. So no access of this fragment can be
misaligned or of storage without a value.

Unsupported are the address of a place that holds no single number or truth value, and a
move of its pointer by anything but zero. So is each access of a register, since nothing
gives a program one. Unsupported are a pointer to a value with an owner in it, as a box
or a vec, to a text, a sum with a payload or a failure, to a top-level value, and to a
part of what an input only lends if no local holds the whole of it, as in `f (g t)` and
`f t.b`. Captured loan nodes keep their origin and check each access through it.
Captured scalar locals in a provably local closure or a `mut` place share their
enclosing place while live; potentially escaping immutable closure captures and
escaped scalar captures materialize dedicated storage on first use, staying live
while any live binding or container holds that closure. Unsupported are a slice
of an array while a pointer names something in it, `mem.replace` and `mem.swap`,
and a live captured place that is read while a live exclusive pointer or loan
names it: the run cannot tell when the capture lent it.

A pointer name in an unused import disappears from the linked tree. It does
not select origin tracking, so [mutable patterns](lent_patterns.lyr) can
still lend a part of a value in place. The scan keeps origin tracking if it
cannot finish. With tracking on, a pattern that needs a mutable part is
unsupported (loan, detail 3), including during constant evaluation. A copy
would lose the write when the arm ends.

## Tasks

A task of `spawn` and a child of `join` or `race` may point to the places that they hold
themselves, also across a turn that they give away. MEM.SHARE.601-612 show it for
[tasks](../.x/tests/ownership/sharing/workers.lyr),
[scopes and calls inside them](../.x/tests/ownership/sharing/transfers.lyr),
[joins](../.x/tests/ownership/sharing/join_slots.lyr) and
[races](../.x/tests/ownership/sharing/race_captures.lyr). The evaluator runs tasks and
children in one order, which would hide a [data race](../.x/spec/22-memory.md) through two
pointers. So an access through a pointer is `unsupported 5` whenever another worker or
sibling could conflict with it:

- Inside a `spawn`ed task, the cleanup of a cancelled child or the drop of a child result
  that nobody takes, any place bound before that turn began is refused. `run_child` and
  `drop_child` keep the number of those bindings in `run_child_base`.
- A local child of `join` or `race` stays on its parent's worker, so it keeps the
  enclosing `run_child_base` and may access an outer place when no sibling makes a
  conflicting access to an overlapping place (`MEM.SHARE.268` and
  [local pointers](../.x/tests/ownership/sharing/local_pointers.lyr)). Each active group
  records its outer-place accesses per slot in `run_slot_frame`; a second sibling that
  writes an overlapping outer place, or reads one that another sibling wrote, stops with
  `unsupported 5`, including across pauses and nested groups.
- A place belonging to another child that has paused is always refused. Its bindings wait
  outside the table then, so each origin of the place has a mark until they are back.
  Without it such a place would look as if it had ended.

A place that did end stays `invalid 8`, also if its child was cancelled or if the place
moved before the pause. The `ptr_child` cases of the
[execution suite](../../tests/compiler/execution/README.md) show each of these stops.
