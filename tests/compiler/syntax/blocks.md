# Block tests

Two programs of the [syntax tests](README.md) check
[the layout of sequences](../../../lyren/.x/spec/03-syntax.md#layout-of-sequences).
[blocks.txt](blocks.txt) holds sources with blocks beside their explicit forms,
and [blocks.lyr](blocks.lyr) reads them on standard input. Each of the 24
sources gives the tree of its explicit form, with LF and with CRLF, and keeps
that tree through its layout, which is written out too unless the source is
its own layout. Eleven more have a line at the column of no step, a missing
body, a `let` without a step behind it or a stray semicolon, and must recover
with the trees written beside them. Tabs come from the program itself. The
summary is `blocks: 24 programs read as their signs, 11 recovered`. Each kind of
token that continues a step at any column has a line here that fails without
its rule.

The `b` mode of [drawn.lyr](drawn.lyr) draws 120 programs and writes each twice
from the same draws, once with signs and once with columns, comments and line
breaks at random places. Both give the same nodes, and the layout settles with
its steps at their levels. A layout that puts what follows a body behind a
comment at the column of that body fails there with `layout changed the tree`,
since the line would be a step of its own.
