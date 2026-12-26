# Captures

How the [reference evaluator](README.md) runs a clause value or a future
that names bindings of the frame that made it.

A clause value or a future captures, where it is made, each named
binding of the frame that makes it, ahead of what that frame captured
itself. Its body sees its own inputs and locals first, then its
captures, then the unit's declarations, even once the frame that made it
is gone. A call's arguments still run in the caller's scope, so a
caller's local never leaks into the body.

```text
$ printf L | cat - capture_escape.image | interpret | observe
entries 0 body - drops - value 5
```

Here `make` returned `(| () -> n)` and main called it after `make`'s
frame ended.

A capture shares its value, so it may own no resource and hold no
future, which `.await` consumes. The checker moves into a clause value,
where it is made, each owner that its body consumes, and lends the
owners that it only lends. The image does not carry that decision, so
the evaluator finds it again where it can. Each use of an owner inside
must be an argument of a declared function, which a `ref` or `mut`
input lends and any other input consumes, and whose clauses, when it has
several, all lend or all take their input, an argument of
`cell.set`, which lends the cell and consumes the contents, or the
future of `.await`, which consumes it. A write `p := e` or `p.x := e` lends the
owner `p`, and so does a use of its part `p.x` that such an input lends. A part that is a
number, a truth value or a text is copied, unless it goes to an input that may write it.
So is an option, a sum or a tuple whose value holds only such things. The checker moves
no part out of an owner in a clause, so the walk need not tell a copy from a move there.
A `match` or a `let` pattern on an element leaves it where it is, so it lends the owner,
or copies an element that owns nothing.
An element `p.x[i].y` is such a part, and the walk reads its indices too. The first
element where the clause is made tells for all, so nothing is told of an empty array or
vector. `vector.push` consumes what it adds and lends the vector, and the other operations
on a vector lend it.
Any other use of a part leaves the use untold. That callee
must be the one the body calls at run time: no local or capture of the
maker, no input of the clause value and no pattern of the body before that use
may spell it. An input that a type
letter types lends when the letter stands for a loan, as in
[calls](README.md#ownership-at-run-time). The body did not run yet, so the
walk reads the arguments before that one as they are written, as `size` in
`(| () -> apply size h)`: a function or a loan that the maker holds, a
declared function, alone or with some of its arguments, or a constructor.
Any other argument that may show the loan, as `view r` in
`(| () -> left (view r) h)`, a loan that the call writes in braces and a
name that a pattern of the body binds leave the use untold. The walk goes past
a local of the body, as `n` in `(| () -> (let n := size h; n + 1))`,
unless its name is a declaration's or `cell`. A local with the owner's name hides it from
the next statement of its scope on. It goes past any
other pattern that does not spell the owner, so clauses by pattern, a handler
and the arms of a `match` may lend an owner or consume it. When one arm consumes
it, the clause value owns it, whichever arm runs. The walk stops at a
twelfth nested expression that has parts, parentheses aside, so that it
stays within B0's native frames at the depth limit. Where it stops, an
owner whose name the body never spells still stays with its place.
A use of a name finds the newest binding of that name, so a binding that a newer one hides, as the arm's
binder `h` in `match n with | h -> ...` hides an input `h`, is never
named by the body and stays with its place, whatever the body does with
its namesake. An input that every clause of the clause value binds
hides a place the same way: beside a handle `f`, `(| (f : u32) -> count
f)` counts its input, and the handle stays with its place. An input that
spells the name otherwise, in one clause of several or in a type, leaves
uses that the walk, which reads names by their spelling, cannot tell
from uses of the place, so such a clause value is unsupported 5.

- An owner that every use lends stays with its place, and the capture
  keeps a view of it.
- When the uses only copy parts of an owner out, the capture keeps a copy of the
  record without what owns something, so the clause may outlive the owner. An element of
  an array counts if every index is a numeral. With any other index, and for an element of
  a vector, the capture keeps the view, as the checker has it. That copy is the
  copy that chapter 28 asks for where a borrowed capture would escape.
- An owner that a use consumes moves into an owned capture where the
  value is made: the clause value or the future then owns the handle,
  moves like a resource, and drops it when it is dropped, even if it
  never runs, as 28-computation asks of abandonment before invocation.
  The body's consuming use takes the handle out, once: a second call
  finds it moved, invalid 1. Several owners may move in, and
  28-computation builds them in the order of the body's first uses and
  releases them in reverse, whatever the order of their bindings:
  dropped unrun, `(| () -> shut file buffer)` destroys the buffer, then
  the file, and `(| () -> shut buffer file)` the file, then the buffer.
  Like any move, it conflicts with a loan of the owner that is pending
  for a call around it, as in `reserve h (apply (| () -> close h))`:
  invalid 6 where the value is made.
- What a running clause value or future owns moves on in the same way into a
  value that its body makes and that consumes it. In
  `(future (future (shut h))).await` the outer future owns the handle until it
  runs, and then the inner one does.
- An owner of a future is an owner like any other: a clause that awaits
  a captured future owns it, so calling it twice ends invalid 1 rather
  than awaiting the future twice.
- Any other owner of a resource or a future that the body names makes
  the clause value or the future unsupported 5, and so does a view of a
  future, by its spelling, even in a text or as a shadowing input.

```text
$ printf L | cat - capture_lend.image | interpret | observe
entries 0 body - drops check value 5
```

Here the clause value lent `check`'s own handle to `probe`, and
`check`'s frame dropped it after the call.

A view, such as a `ref` or `mut` input, only lends what its owner holds,
and nothing can consume a loan, so a capture keeps a view as it is, and
so the input of a lent temporary, whose callee's frame still drops it.
The body uses it as the view itself would be used: a consuming use
gives a loan, and a use after the owner dropped the resource, as when
the clause value outlived that owner, is invalid 5.

```text
$ printf L | cat - capture_view.image | interpret | observe
entries 0 body - drops own value 5
```

Here `peek`'s clause value lent its view of `own`'s handle to `probe`,
and `own`'s frame dropped the handle after the call.
