# Writes of a place

How the [checker](README.md) treats an assignment to a
[mutable place](rules.md#mutable-places). For `xs[i] := e;` see [arrays](arrays.md).

```lyren
let main :=
  | () ->
    let i := mut (u32 1)
    let j := i
    i := i + 1
    (i, j)
```

This gives `(2, 1)`, since a copy keeps what it had.

`x := e;` and `p.y := e;` check `e` first, which may read the place, and then use the
whole local exclusively, see [updates.lyr](updates.lyr). `x` is a place that `mut` made
or a `mut` input, whose write has the effect `state`. A write through a `ref` is a type
error, and one of any other name an ownership error.

- A write to a field with a [refinement](refinements.md) needs a proof, although a read
  of the field gives a value of the carrier.
- What a guard or a match found of the local holds no longer, also after one arm that
  writes it, so `xs[i]` needs a new guard.
- A loan with a later use blocks the write. A function or a future that reads a place of
  `mut` has a shared loan of it, by [chapter
  28](../.x/spec/28-computation.md#functions). Where it leaves the scope of the place it
  takes a copy, as before.
- The checker follows loans of the whole local. So after `p.y := e;` a use of any older
  loan of `p` is unsupported, also of one that lends only `p.x`.
- Unsupported are a value that does not copy, whose old value would be dropped, one that
  holds a loan or lies in an arena, a whole array, a write in a function or a future
  that captured the place, one through a loan in a field, and `(x, y) := e`.

[SYN.BIND](../.x/tests/syntax/bindings/writes.lyr) has the writes that run, those of a
[field](../.x/tests/syntax/bindings/written_fields.lyr) and the
[blocked](../.x/tests/syntax/bindings/blocked.lyr) ones.
