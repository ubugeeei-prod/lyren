# Results in the next-dialect checker

What the [checker](README.md) asks of `result t e`, beside the
[other rules](rules.md). [results.lyr](results.lyr) checks it.

`result t e` is the prelude's type of ordinary data that
[chapter 21](../.x/spec/21-resources.md#typed-failure-composition) gives
the alternatives `ok`, which carries a `t`, and `err`, which carries an
`e`. The type takes both arguments; `result` alone or of one is
unsupported. `ok 7` leaves `e` to what surrounds it, so the 7 is an octet
under `: result u8 string`, and a value whose `e` nothing gives is
unsupported `generic` as `none` is. A match takes `ok p` and `err p` with
any pattern for the payload. On any other subject they are type errors,
through a loan, or while a local or a declaration that is no constructor
has the name, unsupported `pattern`. A sum of the unit may declare
constructors `ok` and `err`, which hide the prelude's.

Coverage splits a result into its two cases. `never` is the standard type
without constructors, so an alternative that would carry one has no value
and needs no arm: `ok v` alone covers a `result u32 never`. An `err _`
there is an arm that nothing reaches, unsupported as on a sum. As for a
sum, no chapter says whether a result of copyable parts copies, so its
second use is unsupported `generic` and one that holds an owner is an
ownership error, and none gives a variance, so two results agree both
ways. [TYP.MATCH](../.x/tests/types/matches/results.lyr) shows each rule.

## Propagation

`x?` checks as `match x with | ok value -> value | err cause -> fail cause`
with the prelude's words, whatever the unit declares. It consumes `x`, has
the type that `ok` carries and requests `fail e`, or nothing when `e` is
`never`. It takes the whole application before it, and each mark of `x??`
removes one layer. A value that is no result, as an option, is a type
error at it. An error that keeps a loan of what the failure drops is an
ownership error, as in `fail x`. An `e` that is not `never` but holds one,
as `option never`, is unsupported `effects`, since whether it has a value is
left to coverage. [EFF.FAIL](../.x/tests/effects/failure/postfix.lyr) shows
each rule.

## Kept scopes

`with attempt (e)` keeps its result anywhere but where a sequence discards
it. The effects of a computation name the type of its failure when they
have one: `fail (u8 3)` requests `fail u8`, a function passes on what its
body requests, a call solves an effect variable to it, and a signature may
write it, as `: u32 / fail string`. So `with attempt (risky true)` is a
`result u32 u32` for a `risky` that gives a `u32` or fails with 7, and a
body that cannot fail gives `result t never`.

An effect word has room for one region, variable or failure type. Two
different failure types, a failure beside a region, a bare `/ fail`,
the failure of a storage constructor and that of a record's initializer
leave the type unknown. A scope that
is kept is then unsupported `effects`, and so is one whose value or
payload may hold a loan or a function, since the result outlives what the
body dropped, and one that catches the failure of a generic function whose
payload has the type of its parameter. A failure of one type where a
signature writes another is unsupported too: `fail 5` is `fail u32`, and
no chapter says whether a row of `fail u8` makes the numeral an octet.
[EFF.FAIL](../.x/tests/effects/failure/kept.lyr) shows each rule.
