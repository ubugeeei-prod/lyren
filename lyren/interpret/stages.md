# Values at build time

How the [reference evaluator](README.md) gives the `comptime` expressions of
a unit their values. [Its rules](../elaborate/stages.md) are those of the
filters before it, and [stages.lyr](stages.lyr) holds the code.

Every request that runs a unit first evaluates its `comptime` expressions,
in the order of the tree, an inner one before the one around it, also in
code that `main` never reaches. Each is evaluated once, and every use reads
that value from the table of resolutions, which holds 256 records. Past
them a use evaluates its expression again, to the same value.

Request `S` stops there and prints `accepted`, for a check that runs no
program. Request `K` writes the tree image again with each value as a
literal in the place of its expression, for the [generator](../generate/),
which knows nothing of `comptime`. It writes the literals once every
expression has its value, since an outer expression reads the scalar of an
inner one. [built.lyr](built.lyr) writes `true`, `false`, a text, an integer of
8 to 128 bits, an `f32` or an `f64`, and an array or a tuple of these. It writes a
floating number as its bits, `bits.f64 4602678819172646912` for 0.5, which also spells
an infinity and each NaN.
[composed_literals.lyr](composed_literals.lyr) writes `()`, options, results, sums, records
and functions of the unit, as a program would: `some 3`, `circle 2` or
`point (x := 1, y := 2)`. Bytes are `bytes "a\xff"`, a function with some of its arguments
is `add (40)`, and clauses that hold nothing are written in `comptime e` itself, where
their names mean the same, so they stay as they are. A name in one stands for its declaration, whatever a local
there is called. An integer of another type than
`u32` stands after the name of its type, as in `u8 7`, and in an array the first
element alone does, as in `[u8 7, 9]`. Under the written type of a `let` a number
needs no name, and neither does one in a record or a sum without type parameters, whose
declaration tells its type.

A `none`, an `err "no"` or a constructor does not tell the whole type of the value. The
checker does, in the [answers](../elaborate/README.md) that the generator reads after the
table, and `tell_stages` in [told.lyr](../generate/told.lyr) marks the literal with it. So
it does with a `fin n`, whose literal is the digits alone, and with a text that is a
`str`. A type that holds a loan or a type parameter has no mark, so a `none` there is an
`option u32`.

Any other value is unsupported there: a `float 16`, a `float 128` and a fast type, and
clauses that hold a local or that a function of the unit gives, see
[functions as values at build time](../generate/stored.md#from-the-build). The checker
refuses a declared `comptime [1, 2]` whose use would tell the type, as it does without
`comptime`. A unit that binds `bits`, `f32` or `f64` itself, also as a local, has no
literal for a floating number. A value that owns a resource, a loan or a future is unsupported for
every request, since the program may use it many times. A function value can
still keep a view of a resource that the build dropped. Resources get their
numbers once for the build and `main`, so a call of it is `invalid 5`, as it
is at run time.

A function that asks `cpu.find` for a [feature](../elaborate/features.md) has no value here:
the build would keep the answer of its own processor. It is `comptime unsupported 2`.

An expression without a value stops the build and `main` does not run:
[chapter 16](../.x/spec/16-division.md) and
[chapter 30](../.x/spec/30-execution.md) say that an unhandled failure
at comptime gives no value. The line names the phase, as in
`comptime failed "zero"@174` or `comptime limit 6@252`. What the failure
owns is dropped then, as what a failure of `main` owns is. If it holds a
number that [no type has rounded](floats.md#literals), the build ends as a
run does, `comptime unsupported 1`. A value may hold one, which takes its
type where the program uses it.

`lyr` shows [the row of a run](README.md#reports-for-lyr) there, also for
a unit without `main`. A limit comes without the advice to compile the
program, since `lyr build` takes these values from the evaluator.

All of a unit's values together may take 1,000,000 of the 2,000,000 steps. No
chapter gives a number. This one leaves `main` as many again and keeps the
whole run within the native fuel. The other limits are shared with `main`,
so a build that fills the value records leaves `main` fewer.
