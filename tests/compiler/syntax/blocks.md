# Block tests

Two programs of the [syntax tests](README.md) check
[the layout of sequences](../../../lyren/.x/spec/03-syntax.md#layout-of-sequences).
[blocks.txt](blocks.txt) holds sources with blocks beside their explicit forms,
and [blocks.lyr](blocks.lyr) reads them on standard input. Each such
source gives the tree of its explicit form, with LF and with CRLF, and keeps
that tree through its layout, which is written out too unless the source is
its own layout. The sources marked `broken` must recover with the trees written
beside them. They have a line at the column of no step, a missing body, a `let` without
a step behind it, a stray semicolon, or a bar, a pipe or a body further left
than what it continues. The tree of such a line shows the column to reach and
holds what stands there. The program itself writes the sources with tabs, one
with columns above 255, and a bar in the hole of a string, which must not take
the column of a bar that the arena held before. The summary, such as
`blocks: 25 programs read as their signs, 24 recovered`, must have the numbers of
the lines that start a case, which the runner counts. Each kind of token that
starts no step has a line here that fails without its rule.

A second run reads [unclosed.txt](unclosed.txt), whose sources lack a closing sign.
Their trees were written by hand from the
[rules for such groups](../../../lyren/syntax/unclosed.md). Each keeps the steps, clauses and
elements behind the group, and has no other missing node or error.

A third run reads [steps.txt](steps.txt), whose steps lack the
[semicolon between them](../../../lyren/syntax/steps.md). Each tree is the one of the
same source with a `;` at the places of the missing nodes. The last two cases are
controls: another error and two fields without a comma keep the first reading.

A fourth run reads [ungrouped.txt](ungrouped.txt), whose steps and constructors lack the
[parentheses around them](../../../lyren/syntax/ungrouped.md), and arms of several steps
that lack their own. Three cases are controls: clauses that lack an arrow, a bar at the
column of no arm and a bar without an arrow.

The `b` mode of [drawn.lyr](drawn.lyr) draws 120 programs and writes each twice
from the same draws, once with signs and once with columns, comments and line
breaks at random places. A bar, a pipe and a body start no line further left
than allowed. Both give the same nodes, and the layout settles with its steps at
their levels. A layout that puts what follows a body behind a
comment at the column of that body fails there with `layout changed the tree`,
since the line would be a step of its own.
