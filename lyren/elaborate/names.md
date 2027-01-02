# One name in several spellings

Chapter 3 compares names in [NFC](../.x/spec/03-syntax.md#tokens-and-source-spans), and
R228 says so: `é` is one name whether it is one scalar or an `e` with a combining accent.
[one_name.lyr](../../tests/elaboration/rules/syntax/one_name.lyr) binds it one way and uses it
the other way.

The readers of a tree compare names by their bytes and have no tables of Unicode. So the
parse filter numbers the names that need it, in the unit that all its modules make:

1. The filter looks for a combining mark in the bytes of name nodes. This includes
   [names in string holes](../../tests/elaboration/rules/syntax/mark_in_hole.lyr). Marks in
   comments and literal text do not cause the filter to allocate normalization tables.
   A name without a mark has one spelling, since no letter of the profile
   stands for another letter alone.
   [The character tests](../../tests/compiler/syntax/chars.lyr) check the byte test
   against the scalar rule for every Unicode scalar.
2. [names_alike.lyr](names_alike.lyr) takes the letters and marks of each name outside
   ASCII apart with the table of [composed.lyr](../syntax/composed.lyr) and puts the marks
   of a letter in the order of their classes. A single mark needs no sorting.
   [Marks of the same class](../../tests/elaboration/rules/syntax/mark_order.lyr)
   keep their relative order. The next letter or the end of the name ends a run.
   Two names are one if the resulting sequences agree.
3. A name with several spellings in the unit gets a number, and each node of the name
   keeps the low 13 bits above its 19-bit end and the last bit at the top of its
   start word. `node_start` and `node_end` return just the offsets. Copy both raw
   words together to preserve a [numbered name](../syntax/arena.lyr).
4. `spelled_same` in [arena.lyr](../syntax/arena.lyr) compares the bytes of two names and
   then their numbers. `spelled_sum` gives both spellings one place in a table.

The source keeps its bytes, so a message, a hover and an edit show the name as it is
written there. The filter also gives names to nodes that it makes itself. Such a node gets
the number of a name of the source only if it covers this name and no more.

The table holds the letters that [scalars.lyr](../syntax/scalars/scalars.lyr) accepts.
[composed.lyr](../../tests/compiler/syntax/composed.lyr) of the syntax tests compares them
and the order of all pairs of marks with the tables of
[std](../bootstrap/text/unicode/normal.lyr).

## Before there is a tree

The [operator pass](notation.md) reads a precedence group before there are nodes
to number. When the first group with a name outside ASCII enters the table, the
pass checks the names of tokens for marks. It compares the same ordered scalars
as the pass over nodes. The spelling of a group stays available until
the operators have their groups, even after its declaration has left the token
stream. Layout has finished by then, so its stack and the space for the future
nodes can hold those spellings.

[One group](../../tests/elaboration/rules/syntax/one_group.lyr) can have different
spellings in a bound and an operator declaration. A
[second declaration](../../tests/elaboration/refusals/repeated_group.lyr) with the
same marks in a canonically equivalent order gets N29 at the second name.

Two places still tell the spellings apart. The editor looks for uses of a name
in other files, and an import looks for the file of a module.
