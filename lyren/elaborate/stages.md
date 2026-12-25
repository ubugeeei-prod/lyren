# Values at build time

What the [checker](README.md) and the filters around it make of `comptime e`
and `(x : comptime t)`, beside the [other rules](rules.md).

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
let scale :=
  | (n : comptime u32) (x : u32) : u32 -> x * n

let main :=
  | () : u32 -> scale (comptime (u32 2 + 3)) 6
```

**The checker holds no evaluator.** The [reference evaluator](../interpret/)
that runs the unit also gives these values, between the checks and what
comes after them. A second evaluator in the checker would have to agree
with the first one on every operation, and the checker's unit has no room
for one. Each stage does what it already has the facts for.

| Filter | Its part |
| --- | --- |
| parse | [stages.lyr](stages.lyr) marks `comptime e` and `comptime t`. A unit that binds the name `comptime` keeps its own meaning of it. |
| group | [phases.lyr](phases.lyr) checks the phases by name: `e` uses no value of the running program, and a call gives each comptime input a known argument. It ends its line with ` comptime` when the unit has such an expression or input. |
| checker | [constants.lyr](constants.lyr) gives `comptime e` the type of `e` and none of its effects. `e` may fail, but logs nothing and draws no entropy. |
| evaluator | Its [stages.lyr](../interpret/stages.md) evaluates every `comptime e` of the unit, reached or not, before `main`. Request `S` does so before a check ends and request `K` before code is generated. |
| generator | Reads the image that request `K` wrote, which holds the values. What it finds at such a value, it reports at `comptime`. |

The price is that no type can depend on an evaluated value: a check comes
before every evaluation. The index of `fin` or `float` can be a numeral
under `comptime`, as in `fin (comptime 4)`, or the name of a declaration
that holds one, as in `let size := comptime 4`. The checker computes the
[operators](indices.md) of an index itself. `fin (comptime (f 2))` stays
unsupported. It needs a round that evaluates an index before the types that use
it.

- A value of the running program in `comptime e`, or as the argument of
  a comptime input, is `rejected stage` at that value. Those are the inputs
  of the clauses around it.
- `cpu.find` in `comptime e` is `rejected stage` too, as the
  [processor](features.md) that runs the program is no input of a build.
- A local of the program, as a name in a pattern, or a comptime input in
  `comptime e` is `unsupported expression`, although its value may be known.
  So is an argument without `comptime` that is no number, truth value or
  name of a declaration that holds one: no chapter says whether a closed
  pure argument counts as known.
- `(scale 4) x` and `x |> scale 4` are calls of `scale` as `scale 4 x` is.
  A call gives every comptime input its argument, and the inputs after the
  last of them may wait, as in `let quadruple := scale 4`. Any other use of
  such a function, as its bare name, is `unsupported expression`, since its
  type does not say what it asks of a call.
- A comptime input anywhere but in the one clause of a declared function
  without a signature is `unsupported binder`. So is a part of a product,
  which has no argument of its own.
- [Braces](declarations.md#higher-kinds) of a call hold types and fill no
  input, so `scale {a := u8} 4 x` gives `n` the 4. A type parameter is no value
  of the program, and `comptime e` may name it. A `comptime` inside braces is
  `unsupported type`.
- An effect of `e` other than `fail`, `log` and those of the [host](host.md), as
  the `alloc` of a recursive constructor, is `unsupported effects`: no chapter
  says which ones a build admits.
- A `comptime` that applies to nothing, as in `g comptime x`, is
  `unsupported type`, and so is then every other use in the unit.

[An array](arrays.md) is such a value too: `let table := comptime [1, f 2, 3]`
evaluates its elements once, and `table[1]` reads one of them. Request `K`
[writes it as a literal](../interpret/stages.md), so `lyren build --next` takes
it. The native program makes [the table](../generate/arrays.md#constant-tables)
once. A generated one, as
`comptime (make_table 256)`, also needs an operation that fills an array and
more steps than a build has now.
