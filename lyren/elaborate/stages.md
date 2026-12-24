# Values at build time

`comptime e` is evaluated before the program runs, as
[Stages](../.x/spec/09-types.md#stages) asks, and the program holds its
value. An input `(x : comptime t)` takes a value that is known then.
`comptime` takes the whole application after it, as
[R040](../.x/tests/effects/staging/comptime.lyr) writes it: `comptime f x`
is `comptime (f x)`, and `comptime f x + 1` adds 1 to that value. As an
argument it needs parentheses, `g (comptime f x)`: application associates
left, so `g comptime x` gives `g` two arguments. The rule is one for types
too, so `(o : comptime option u32)` needs none.

```lyren
let scale := | (n : comptime u32) (x : u32) : u32 -> x * n

let main := | () : u32 -> scale (comptime (u32 2 + 3)) 6
```

**The checker holds no evaluator.** The [reference evaluator](../interpret/)
that runs the unit also gives these values, between the checks and what
comes after them. A second evaluator in the checker would have to agree
with the first one on every operation, and the checker's unit has no room
for one. Each stage does what it already has the facts for.

| Filter | Its part |
| --- | --- |
| parse | Marks `comptime e` and `comptime t`. A unit that binds the name `comptime` keeps its own meaning of it. |
| group | Checks the phases by name: `e` uses no value of the running program, and a call gives each comptime input a known argument. It ends its line with ` comptime` when the unit has such an expression or input. |
| checker | Gives `comptime e` the type of `e` and none of its effects. `e` may fail, but logs nothing and draws no entropy. |
| evaluator | Evaluates every `comptime e` of the unit, reached or not, before `main`, with requests `S` and `K` before a check ends or code is generated. |
| generator | Reads the image that request `K` wrote, which holds the values. |

The price is that no type can depend on an evaluated value: a check comes
before every evaluation. The index of `fin` or `float` can be a numeral
under `comptime`, as in `fin (comptime 4)`, or the name of a declaration
that holds one, as in `let size := comptime 4`. `fin (comptime (f 2))` and
an index whose name has a written type stay unsupported. They need a round
that evaluates an index before the types that use it, and `nat`, which is
the type of an index.

- A value of the running program in `comptime e`, or as the argument of
  a comptime input, is `rejected stage` at that value. Those are the inputs
  of the clauses around it.
- A local of the program or a comptime input in `comptime e` is
  `unsupported expression`, although its value may be known. So is an
  argument without `comptime` that is neither written out nor the name of
  a known declaration: no chapter says whether a closed pure argument
  counts as known.
- A function with a comptime input that is used other than in a complete
  call is `unsupported expression`. A comptime input anywhere but in the
  one clause of a declared function without a signature is `unsupported
  binder`.
- An effect of `e` other than `fail`, `log` and `random`, as the `alloc` of
  a recursive constructor, is `unsupported effects`: no chapter says which
  ones a build admits.
- A `comptime` that applies to nothing, as in `g comptime x`, is
  `unsupported type`, and so is then every other use in the unit.

A generated table, as `comptime (make_table 256)`, needs array types,
literals and indexing in the checker and the evaluator, an array literal
that request `K` can write, constant data in the generator, its integer
widths for elements that are no `u32`, and more steps than a build has now.
