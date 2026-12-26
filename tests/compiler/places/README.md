# Places of one state

A filter keeps what it knows in one block of memory, and constants of its sources say
where, as in `load_word e proof_clause`. On 25 December 2026 two changes took the same
free word of the checker for two purposes. Git saw no conflict and everything compiled,
but one feature switched the other one off, and the checker accepted nine attacks that
it had refused. Suite 72 reads the sources and refuses two constants of one program that
name the same byte of one state.

```
OVERLAP proof_clause (lyren/elaborate/arena.lyr) and elaborate_functions
(lyren/elaborate/arena.lyr) name byte 33920 of e in lyren/elaborate/check.files
```

Give one of the two another place. The others stand in the `arena.lyr` of the filter.

## What it reads

Every `.files` list below `coda`, `lyren` and `tono` is a program, so a new list needs
no entry. A list can be three files long and make a unit of eighty, since the imports
bring the rest along. The suite reads the whole unit: `.x/join.sh --files LIST` prints
its files, as the boot joins them, each with its module and package. C0 with either
layout, the dependent checker, the native tools, Tono and this suite have no list, and
[cases.lyr](cases.lyr) names their directories.

The search starts at the address of each `load_word`, `load_half`, `get` and `get4` and
of the calls that store. It follows the address back through locals, the results of
functions and the parameters of all callers, until a constant stands first in the sum.
What is added behind it only leads through a table. `size b - 16` in a function is a register at
the end of the state with the name of the function.

Only the name tells the search what an access is. So do not give one of these names to a
function that does something else. The search would take the number of a register for a
place.

Many modules have a constant with the same name, as `memory` is a register in one and a
place in another one. [links.lyr](links.lyr) reads the imports of each file and gives a
name the module that it has there. In a file without imports any declaration can be
meant.

Two numbers may be equal if they belong to different states. So the search also goes
from the variable of the state up to the callers that first hold it. Two places are in
one state if they share such a variable.

## Tables

A place for one access has the bytes that this access takes. `get4 (b, at) % 65536` looks
at two of them, and `% 256` at one. For a table the sources do
not say where it ends, so only its first byte counts. Write a constant with the name of
the table and `_end`, and the suite refuses every place in between:

```lyren
let elaborate_type_base     := 104072
let elaborate_type_base_end := 104584
```

A constant that is made of another one, as in `let point_end := point_base + 256`, says
that it belongs to it. The suite does not compare these two. So this is also how a source
says that two tables share their room on purpose:

```lyren
let {pub} ways     := places.arrivals
let {pub} measured := ways
```

The second name stands for the first one here, so `measured` may meet `arrivals` too. Say
in a comment why neither is needed while the other one is.

## What it cannot see

- A place in the middle of a table without an end. The tables of Coda have none yet.
- Whether two tables that share their room on purpose are ever in use at one time.
- An address that is a number and has no name.
- Two purposes that share one name.
- A constant that reaches an access through a later parameter counts only if it is 128
  or more and the program never calculates with it, since it can be a size or a kind.
  The number of a register is such a number too. All of them are below 128, so none
  is taken for a place, and a place below 128 is missed if only a later parameter
  brings it to its access.
- A state that is a part of a record or a tuple.

## Pairs on purpose

[cases.lyr](cases.lyr) also lists the few pairs that share a byte on purpose, each with
its reason. The suite refuses a pair of this list that is gone. At last it moves a
constant onto another one in the checker, the generator, the evaluator, Tono and the
lowerer for x86-64, and has to find each of these pairs. Before all that it judges some
small programs, a few of them with several modules.
