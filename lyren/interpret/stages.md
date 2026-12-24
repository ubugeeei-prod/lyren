# Values at build time

Every request that runs a unit first evaluates its `comptime` expressions,
in the order of the tree, an inner one before the one around it, also in
code that `main` never reaches. Each is evaluated once, and every use reads
that value from the table of resolutions, which holds 256 records. Past
them a use evaluates its expression again, to the same value.

Request `S` stops there and prints `accepted`, for a check that runs no
program. Request `K` writes the tree image again with each value as a
literal in the place of its expression, for the
[generator](../generate/), which knows nothing of `comptime`. It writes a
`u32`, `true` and `false`. A number of another scalar, or of none that a
type shows, and any other value are unsupported there. A value that owns a
resource, a loan or a future is unsupported for every request, since the
program may use it many times.

An expression without a value stops the build and `main` does not run:
[chapter 16](../.x/spec/16-division.md) and
[chapter 30](../.x/spec/30-execution.md) say that an unhandled failure
at comptime gives no value. The line names the phase, as in
`comptime failed "zero"@174` or `comptime limit 6@252`.

All of a unit's values together may take 20,000 of the 40,000 steps. No
chapter gives a number. This one leaves `main` as many again and keeps the
whole run within the native fuel. The other limits are shared with `main`,
so a build that fills the value records leaves `main` fewer.
