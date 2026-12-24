# Kept loans

[loans.lyr](loans.lyr) implements the part of
[borrow checking](../.x/spec/26-destruction.md#borrow-checking) that
follows a loan past the call that took it. [rules.md](rules.md) states
the loans of one call.

A value may keep a loan past the call that took it, and the name it is
bound to keeps it as long as the name is used. By its type, the result of
a call may keep the loan of every input, unless it is a loan of a named
region that the input does not have: `v` in `let v := pick x y;` keeps
both for `pick : ref t -> ref t -> ref t`, and only that of `x` for `ref
{r} t -> ref t -> ref {r} t`. A result that holds no loan, as a number,
keeps none. The body of the callee is never read. A lent field of a record
is a loan of the record that owns it, but a field that holds a shared loan
only passes that loan on. A partial application keeps the loans it was
given, a clause value those of the places that its body lends, a future
those until it ends or is dropped, and a name that a pattern binds those
of the subject. Another name for a value keeps the same loans.

Moving the owner or lending it exclusively ends a shared loan of it, and
any use of it ends an exclusive one. That use is accepted by itself. Only
if a name that held the loan is used later is it an ownership error, at
the use that ended the loan. So `let v := view x; shut x; size v` is
rejected at `shut x`'s argument, and `let n := size v; shut x; n` is
accepted, as chapter 26 keeps a loan live only while a later use may reach
it. After a match a name has lost its loan if an arm ended it. A value
that no name holds yet is always used later, so `after (view x) (shut x)`
is rejected, and dropping a pending future uses its loans.

A value may not leave a clause, an arm or a clause value with a loan of
what is bound there: `keep : t -> ref t` with the body `view h` is an
ownership error at `view h`. Two parts are left open and unsupported:
whether a function or a sum that a call gives keeps a loan that its type
does not show, once the owner has changed, and how long a temporary lent
to a call lives, once the call's result is used. A temporary that may be
copied, as a number, is lent without that check, and only a failure whose
payload keeps the loan rejects it, see [rules.md](rules.md).
[MEM.BORROW](../.x/tests/ownership/borrows/locals.lyr) and its
[values](../.x/tests/ownership/borrows/values.lyr) show each case.
