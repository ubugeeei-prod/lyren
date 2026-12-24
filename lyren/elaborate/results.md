# Results in the next-dialect checker

What the [checker](README.md) asks of `result t e`, beside the
[other rules](rules.md). [results.lyr](results.lyr) checks it.

`result t e` is the prelude's type of ordinary data that
[chapter 21](../.x/spec/21-resources.md#typed-failure-composition) gives
the alternatives `ok`, which carries a `t`, and `err`, which carries an
`e`. The type takes both arguments. `result` of one is unsupported, and
alone it is an unbound name, as `option` is. `ok 7` leaves `e` to what
surrounds it, so the 7 is an octet under `: result u8 string`, and a value
whose `e` nothing gives is unsupported `generic` as `none` is.

A match takes `ok p` and `err p` with any pattern for the payload. On any
other subject they are type errors, through a loan, or while a local or a
declaration that is no constructor has the name, unsupported `pattern`. A
lone `ok` or `err` binds the value like any other name. A sum of the unit
may declare constructors `ok` and `err`, which hide the prelude's.

Coverage splits a result into its two cases. `never` is the standard type
without constructors, so an alternative that would carry one has no value
and needs no arm: `ok v` alone covers a `result u32 never`. An `err _`
there is an arm that nothing reaches, unsupported as on a sum, wherever it
stands among the arms.

As for a sum, no chapter says whether a result of copyable parts copies, so
its second use is unsupported `generic` and one that holds an owner is an
ownership error, and none gives a variance, so two results agree both ways.
[TYP.MATCH](../.x/tests/types/matches/results.lyr) shows each rule.
