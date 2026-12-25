# Functions in parts

A run of bindings nests nothing, so 200 in a row pass, plain, by pattern or mixed.
[locals.lyr](locals.lyr) takes the elements in a loop. Where they have filled the
function that is being written, that one ends with a call and the rest of the sequence
follows in the next:

```lyren
let lr_main :=
  | (m : bytes) : (u32, u32) -> (
    let v1 := 1;
    let v2 := v1 + 1;
    ...
    part_1 m v32
  )
// The rest of main.
let part_1 :=
  | (m : bytes) (v1 : u32) : (u32, u32) -> (
    let v2 := v1 + 1;
    ...
```

- **Inputs.** A part takes the words that the rest still names, and those of each value
  that has to be dropped or undone. The others stay behind, so only the words that live
  at one time have to fit a function, about 40 of them.
- **Owners.** A part owns those values from its start, as a callee owns its arguments.
  It drops them at the end of the sequence, the newest first, and undoes them where a
  step fails, so the events are those of one function.
- **Bodies.** The body of a function ends with its last part. The call of a part is a
  tail call, which takes no frame, and the generator writes one text after the other.
- **Arms and other sequences.** Behind them the function goes on, so their part is
  written behind it, and its status and value come back. Each such part takes a level
  of depth. A part of an arm that moves an owner from outside takes it like the arm.
- **The last element.** It ends its function, so it stays there. Only if the names or the
  levels do not suffice is the unit lowered again with parts that begin early, a last
  element included. That costs the program some calls without a frame, and a program that
  fits without it keeps its code. See `run_again` in [taken.lyr](taken.lyr).
- **Behind a local arena.** The arena ends after the rest of the sequence, so that rest
  ends no body and its part has to come back. If the second lowering does not fit, a third
  one begins parts early there too. The values that live in the arena go in the part, or
  behind it, and always before the arena ends. If the third does not fit either, the
  message is that of the second.
- **Words without names.** In such a second run a copy that only the next call reads takes
  no names if they would not fit: the call has `(cell_read m v1)` as an argument. So has
  one that takes a result, with `(kept m 0)`, and the cells made of a result. A part that
  begins right behind a call fetches the words of the result itself. An element of an
  array is read in the call too, and a field of it alone has names. Nothing
  may run between the two, so `f b (g b)` needs the names if `g` may write `b`. Each
  argument that waits for a read makes the frame larger, by up to 16 bytes. See
  [late.lyr](late.lyr).
- **More than eight drops** in one place are one sum of calls, which takes one name.

## What still ends with a limit

A single expression has to fit a function: each step in it that can fail opens a group for
the rest, so eight reads as `xs[i + 1]` in one sum fit. Bind some of them first.

True nesting keeps its limits: groups, calls and matches inside one another end with
[limit](limits.md) 5 or 7, and more live words than
a function holds with limit 6. Two forms of long blocks end with limit 7 too: one that
is the value of a binding and moves an owner from outside, since nobody would drop the
owner if the part failed before, and one whose value is what a handler returned. An arm
that may leave an owner for the code after the match counts as the first form.

The [programs](../../tests/compiler/placement/runs.md) show these.
