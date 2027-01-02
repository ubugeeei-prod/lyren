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
Check whether the two accesses actually use the same state. Passing a placeholder
for an unused argument can also make two states look like one.

On Apple silicon, `./x precheck` builds and runs this suite locally when selected.
Look for `Darwin suite 72 (places)` in `./x precheck --dry-run`.

## What it reads

Every `.files` list below `coda`, `lyren` and `tono` is a program, so a new list needs
no entry. Only the [optimizer](../../../coda/graph/README.md) and its variants for
[origins](../../../lyren/coda/origins.md) and for decisions are left out, as
[cases.lyr](cases.lyr) says:
the passes take turns in the same tables on purpose. A list can be three files long and make a unit of eighty, since the imports bring the rest along.
The suite reads the whole unit: `.x/join.sh --files LIST` prints its files, as the boot
joins them, each with its module and package. The dependent checker, the native tools,
Tono and this suite have no list, and cases.lyr names their directories.

The search starts at the address of each `load_word`, `load_half`, `get` and `get4` and
of the calls that store. C0 is full Lyren and has `word`, `octet`, `put_word` and `store`
in its [arena.lyr](../../../lyren/bootstrap/c0/core/arena.lyr) for that. These four are
common names, so they count only where they mean the ones of this file. An access like
`b[i]` is no start yet. The search follows the address back through locals, the results of
functions and the parameters of all callers, until a constant stands first in the sum.
What is added behind it only leads through a table. `size b - 16` in a function is a register at
the end of the state with the name of the function.

The search counts arguments to distinguish a memory access from an instruction
encoder. It follows calls of `load_word` and `load_half` with up to two arguments,
and of `store_word` and `store_half` with up to three. A pipe supplies the last
argument. An encoder can have the same name and take more arguments, with a
register number where an access would have an address. Keep the shorter forms
for memory accesses.

Many modules have a constant with the same name, as `memory` is a register in one and a
place in another one. [links.lyr](links.lyr) reads the imports of each file and gives a
name the module that it has there, also out of a group of imports in another one. In a
file without imports any declaration can be meant.

The [full Lyren resolver](names/names.lyr) reads the three fields of each
line before it enters the path table. A file number is still the byte
offset of its path. Only the complete first segment `package` refers to
the importing file's package. For example, in package `q`, a reference to
`env.package.a` selects `q.a`, while `env.pack.a` and `env.packets.a`
keep their absolute names. The small units give the two modules different
addresses so a wrong choice can both hide and invent an overlap.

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
- A place that only an index like `b[at]` of full Lyren uses.
- Two purposes that share one name.
- A constant that reaches an access through a later parameter counts only if it is 128
  or more and the program never calculates with it, since it can be a size or a kind.
  The number of a register is such a number too. All of them are below 128, so none
  is taken for a place, and a place below 128 is missed if only a later parameter
  brings it to its access.
- A state that is a part of a record or a tuple.
- A match arm can bind a name that also names a constant of the module. The
  search can mistake a use in the guard for that constant. Give the two
  different names, as in the guards of [previous](../../../coda/arch/aarch64/floats.lyr).

## Pairs on purpose

[cases.lyr](cases.lyr) also lists the few pairs that share a byte on purpose, each with
its reason. The suite refuses a pair of this list that is gone. At last it moves a
constant onto another one in the checker, the generator, the evaluator, Tono and the
lowerer for x86-64 and in C0, and has to find each of these pairs. Before all that it judges some
small programs, a few of them with several modules.
