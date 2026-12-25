# Next-dialect checking

This library checks a complete next-dialect tree from the
[syntax library](../syntax/) without running it. It covers the fragment
that [pure guards](../.x/spec/06-guards.md) need: typed clauses, nominal
types, options, shared and exclusive loans, effects and ownership. S0,
C0 and the [dependent checker](../compiler/dependent/) keep their own
rules.

[lyren check --next](../build/next.md) runs
the filters below on a file or on several that it joins.

The checker does not parse. The parse filter writes a tree image, and
the checker loads it, so its unit carries only the parser's arena, not
its registers and token table. Build the parse filter from the nine
parser sources `arena.lyr`, `tokens.lyr`, `lexer.lyr`, `names.lyr`,
`blocks.lyr`, `kinds.lyr`, `expressions.lyr`, `groups.lyr` and
`clauses.lyr`, then
[integers.lyr](../syntax/integers.lyr), [modules.lyr](modules.lyr) and
[link.lyr](link.lyr), which link the [modules](modules.md) of a unit,
[columns.lyr](columns.lyr) and [arms.lyr](arms.lyr), which make
[clauses by pattern](declarations.md) one clause,
[stages.lyr](stages.lyr), which marks `comptime`, and
[parse.lyr](parse.lyr).
The checker comes in two units, since one does not fit the wide
compiler's limits with room for more rules. The first checks scopes,
types, effects and ownership and writes a *checked image*. The second,
the settling filter, reads that image with the tree image, makes the
checks that need only finished types and prints the verdict.

For the first, concatenate `lyren/syntax/arena.lyr`,
[tree.lyr](tree.lyr), then these files in this order with one LF between
files. The second starts with the first six of them.

1. [arena.lyr](arena.lyr) holds the registers, tables, limits and verdicts
   that the [group filter](#recursive-groups) shares, and the checks that
   the settling filter makes, as the sum `unsettled`.
2. [words.lyr](words.lyr) names the codes of the prelude words and compares
   names. The [reference evaluator](../interpret/) shares it. The words
   are spelled once, as the table `install_prelude` of
   [parse.lyr](parse.lyr), so a new prelude word is one more entry, and its
   code is its place in the table.
3. [print.lyr](print.lyr) writes text, decimals and words. The evaluator
   and the guard replay share it.
4. [types.lyr](types.lyr) builds and reads type records.
5. [nodes.lyr](nodes.lyr) reads numerals, patterns and records in a tree,
   which needs no type.
6. [masks.lyr](masks.lyr) holds effect sets and what the other files read and
   make them with.
7. [unify.lyr](unify.lyr) copies and unifies types.
8. [numerals.lyr](numerals.lyr) solves the type of a numeral from what uses
   it, and gives it the default last.
9. [candidates.lyr](candidates.lyr) selects a candidate of an overload set
   by the head of its input.
10. [literals.lyr](literals.lyr) decides which numerals a scalar type holds.
11. [scope.lyr](scope.lyr) finds declarations and locals.
12. [flow.lyr](flow.lyr) joins what became of each name where the paths of
    match arms, `∧`, `∨` and failures meet.
13. [loan_types.lyr](loan_types.lyr) reads from the type of a callee which
    loans its result may keep.
14. [loans.lyr](loans.lyr) keeps the [loans](loans.md) that values hold past
    a call and marks the names whose loans the owner ended.
15. [uses.lyr](uses.lyr) tells which loans a use of a place ends, and which a
    body that runs later captures.
16. [parts.lyr](parts.lyr) tells which part of a value holds a loan.
17. [passing.lyr](passing.lyr) moves the loans of the arguments into the parts
    of a call's result. [stores.lyr](stores.lyr) tells which of them the call
    may store, and [payloads.lyr](payloads.lyr) which its failure may carry.
18. [ownership.lyr](ownership.lyr) decides how a use treats a place, walks the
    arguments of a call, whose places it lends to the call, and orders those
    of a pipeline.
19. [effects.lyr](effects.lyr) solves effect variables per call, unifies
    effects and checks handler scopes.
20. [expressions.lyr](expressions.lyr) checks names, applications, groups,
    sequences and their local bindings and clause values. A call checked
    against a type meets it before its arguments.
21. [operators.lyr](operators.lyr) checks the infix operators on integers
    and truth values and `¬`.
22. [exact.lyr](exact.lyr) checks what `nat` and `int` take less than a type
    of a fixed width, and gives numerals alone their default.
23. [bits.lyr](bits.lyr) checks the shifts, `~` and what `&`, `|` and `^` ask
    beyond the rule of a sum.
24. [division.lyr](division.lyr) checks `div`, `mod`, `quot` and `rem`.
25. [lanes.lyr](lanes.lyr) checks [vectors and masks](lanes.md).
26. [conversions.lyr](conversions.lyr) converts between integer types and
    finds in the guards around a conversion that the value fits.
27. [arrays.lyr](arrays.lyr) checks the type of an array, its literal, the
    element `xs[i]` and `stack.array t n`.
28. [slices.lyr](slices.lyr) checks the type of a slice and the range `xs[a..b]`.
29. [guards.lyr](guards.lyr) checks match arms, their patterns and guards.
30. [forms.lyr](forms.lyr) reads the type that a tree denotes.
31. [calls.lyr](calls.lyr) and [limits.lyr](limits.lyr) tell
    [how often a function may run](calls.md).
32. [kinds.lyr](kinds.lyr) binds the type parameters that braces name, and
    [polymorphic.lyr](polymorphic.lyr) reads the types of
    [polymorphic inputs](declarations.md#polymorphic-inputs).
33. [arguments.lyr](arguments.lyr) reads the type arguments that braces write.
34. [binders.lyr](binders.lyr) binds the inputs of a clause.
35. [declarations.lyr](declarations.lyr) checks clauses and declarations
    and provides `elaborate_unit`.
36. [records.lyr](records.lyr) checks record declarations with field
    initializers, the construction of records by label, the projection
    of their fields and the unit operation that a `default` call runs.
37. [sums.lyr](sums.lyr) checks declared sums, their constructors and what
    may copy.
38. [variants.lyr](variants.lyr) checks the patterns on a sum.
39. [results.lyr](results.lyr) checks the type `result t e`, its constructors
    `ok` and `err` and the patterns on them.
40. [products.lyr](products.lyr) checks products, their types and the
    patterns that take one apart.
41. [futures.lyr](futures.lyr) checks `join` and `race` over a product of
    futures.
42. [tasks.lyr](tasks.lyr) checks `with scope (e)`, `fork f` in it and `drop x`.
43. [atomics.lyr](atomics.lyr) checks atomic cells and the orders of operations.
44. [vectors.lyr](vectors.lyr) checks the operations on a
    [vector](vectors.md) and what an element may hold.
45. [regions.lyr](regions.lyr), [storage.lyr](storage.lyr),
    [writes.lyr](writes.lyr), [arenas.lyr](arenas.lyr), [owners.lyr](owners.lyr)
    and [raises.lyr](raises.lyr), in this order, reject a box or a vector that
    outlives its [arena](regions.md). The last one also checks `.await`.
46. [constants.lyr](constants.lyr) checks `comptime e` and the index of a type.
47. [main.lyr](main.lyr) is the filter. It checks the `default` calls and
    writes the checked image.

The settling filter goes on after masks.lyr with these files.

1. [scope.lyr](scope.lyr), the eleventh file above, finds the declaration that a
   name in a layout query refers to.
2. [report.lyr](report.lyr) prints a verdict.
3. [residues.lyr](residues.lyr) decides whether two numerals have one value.
4. [escapes.lyr](escapes.lyr) reads what a text literal denotes or, when it
   is quoted, spells.
5. [coverage.lyr](coverage.lyr) checks that the arms of a match cover their
   subject and that each is reachable.
6. [external.lyr](external.lyr) checks an external binding's metadata
   record, and [pairs.lyr](pairs.lyr) the import against the export of a
   symbol.
7. [bounds.lyr](bounds.lyr) checks that elements copy and that an index is
   below the length.
8. [spelling.lyr](spelling.lyr) spells the type of the declaration `target`.
9. [extents.lyr](../compiler/layout/extents.lyr) does the arithmetic of
   layouts, and [layouts.lyr](layouts.lyr) walks the types that a source
   writes with it. The evaluator and the generator join both files too.
10. [settle.lyr](settle.lyr) is the filter. It loads both images and makes
    the checks in the order in which the checker left them.

A rule belongs in the settling filter when it only reads types that the
checker has finished and no later check depends on what it finds. Add a
constructor to `unsettled` with what the check needs, call `defer` where
the checker meets the form and match it in `settle_check`. The first
check that fails gives the verdict, also over a verdict that the checker
reached later, so the split does not change which error a unit reports.

Trim each unit with
[bind_input.lyr](../build/native/bind_input.lyr) before compiling, as the
workspace builder does, and compile it with the [wide compiler](../bootstrap/c0/core/README.md#units-with-more-tokens),
which reads 655,359 bytes and 163,838 tokens. Trimmed, the checker takes
445,700 bytes and 113,300 tokens, the settling filter 119,400 bytes
and 31,800 tokens, and the parse filter 120,100 bytes and 32,800 tokens.
The [group filter](#recursive-groups) checks recursive groups before
any type, in a unit of its own.
Each filter reads a request byte first. Request `I` of the parse filter
writes the image of its source, and request `C` of the checker the checked
image `LTC1`, which [settle.lyr](settle.lyr) describes. The settling filter
reads the checked image, then the tree image. Its request `C` prints
`accepted` or the verdict and its source offset. Its request `T` prints the
same line and, after `accepted`, the type of the declaration `target`, as
in `accepted : u8 -> u8 / fail u16`. A type that holds a region, a type
parameter that no binder in it makes, two effects without an order or
anything else without a faithful spelling, see [spelling.lyr](spelling.lyr),
leaves `accepted` alone, so a line never shows part of a type. Its request `E`
writes, for a unit that `C` accepts, what the reference evaluator reads after the
tree image and the generator after its table: `LTR3`, the number of `default`
calls, then each call's node and the name node of the nominal declaration whose
unit entry it runs, then the node and the type of each numeral that was checked
against a type or got one from its uses or by default, and a zero, then the
argument of each conversion of an integer and the type that it has there, and a
zero, all as little-endian words. Every value of that type that reaches the
argument fits the type that the conversion names. The type is its width, with
65,536 more for a sign and 262,144 more for a floating one. A numeral of a `fin`
or of a fast type has no row. Any other unit makes `E` write nothing and trap.

```text
$ printf I | cat - lyren/.x/tests/guards/log.lyr | parse > log.image
$ printf C | cat - log.image | elaborate > log.checked
$ printf C | cat - log.checked log.image | settle
rejected effect@407
```

### Run the filters by hand

A boot builds every filter of this library and of the
[reference evaluator](../interpret/) and puts them in `workspace-tools`
beside `lyren`. [workspace.lyr](../../.x/workspace.lyr) holds the one list of
their files, in `next_editor_spec`, so no other page repeats it. For one
source, from the repository root:

```bash
t=$(dirname "$(cat .work/boot-path)")/workspace-tools
printf I | cat - lyren/.x/tests/guards/fallback.lyr | "$t/lsp_parse" > image
printf G | cat - image | "$t/next_groups"
printf C | cat - image | "$t/lsp_check" > checked
printf C | cat - checked image | "$t/lsp_settle"
printf E | cat - checked image | "$t/lsp_settle" > solved
printf L | cat - image solved | "$t/next_run" | "$t/next_observe"
```

To try a change without a boot, join the files of the changed filter with
one LF between files, trim the unit with
[bind_input.lyr](../build/native/bind_input.lyr), compile it with the wide
compiler, lower it and link it.

### Images

An image holds a header, the source and the node records, which load at
the addresses they had in the parser's arena. [tree.lyr](tree.lyr) names
the node kinds that its readers use, and the image carries the parser's
own codes for its first thirty-five kinds, up to the hole, so a renumbered
kind fails the load instead of misreading a tree. The row of several
effects, the one later kind that a reader reads, travels unchecked. A
malformed image is an unsupported tree.
The parse filter also writes facts that need no type into the node
records, so each is computed once and its code takes no room in the
readers: the code of the prelude word that a name spells, how many bits
the value of a numeral has, and whether a negated one is a power of two,
as `node_fact` in [arena.lyr](../syntax/arena.lyr) describes. In a complete
tree it also gives each clause under a signature what the clause leaves
out: a name alone in place of an input gets the type of that input as its
child, and a clause without a result gets a result node with an empty
span. Both point at the types in the signature, so `input_type` of
arena.lyr and the slot after the inputs answer as if the clause had written
them, and only the checker asks `writes_result` of tree.lyr. A pipeline
`x |> f a` becomes the call `f a x` there, so no reader needs a rule for it
but the order: its detail says that `x` runs first, and `piped_input` of
arena.lyr gives that input. An operator in parentheses, as `(_ + _)`,
becomes the clause that it stands for, and a call of it with both inputs the
infix expression, see [operators.md](operators.md). `comptime e` becomes a
group that `stage_mark` of arena.lyr tells apart, see
[values at build time](stages.md). This comes before the facts and the links.
Clauses under a signature that a pattern or a guard chooses among become one
clause whose body is a match, see [arms.lyr](arms.lyr), so no reader has a rule
for them either.
[integers.lyr](../syntax/integers.lyr) counts the bits, for the editor's
hover too, and the checker compares them with the width of the type. An
image starts with `LTI4`, and a reader rejects the `LTI3` images that lack
these facts.
A syntax limit makes the parse filter print only `L<reason>@<offset>`
and trap.
Both filters move the image one byte per call: the 54,776-byte unit
below has a 391,370-byte image, which took 0.21 s of user time to write
and 0.13 s to read and check. The [code generator](../generate/) loads
the same images.

## Fragment

A unit is a sequence of declarations, and each name is visible in the
whole unit. A declaration is checked on first use, so a clause can call a
later declaration. A use of a declaration whose check is still running
is recursive, and only a declaration with a written signature may be
used that way.

| Declaration | Meaning |
| --- | --- |
| `let handle := new u32` | A nominal type. `handle 1` constructs one. |
| `let retry_count := new u8 with \| () -> 3 \| (n : u8) -> n` | A nominal type built only by its constructor clauses. |
| `let alias := retry_count` | The same nominal type and constructors. |
| `let word := u32`, `let maybe := option` | A transparent alias of a scalar type, so `word 3` is `u32 3`, or of a [constructor](declarations.md#higher-kinds), so `maybe u8` is `option u8`. |
| `let step := u32 -> u32` | A transparent alias of a function type, effects included. It names no type parameter and no region, which are unsupported `generic` and `region`, and as a value it is unsupported `type`. One such as `{a : type} -> a -> a` is the type of a [polymorphic input](declarations.md#polymorphic-inputs). |
| `let f := \| (x : t) : r -> body` | One clause with typed inputs. |
| `let subtract := \| (x y : u32) -> x - y` | One clause with two inputs of the same type. |
| `let shape := \| a -> ( \| leaf a \| empty )` | A sum of at most one type parameter. Each constructor has no payload or one, which may be a product. |
| `let size : option a -> u32 := \| none -> 0 \| some x -> 1` | [Clauses by pattern](declarations.md): one function that matches its input. |
| `let same := \| (x : a) : a -> x` | A generic function: its one clause introduces the type parameter `a`, which each use instantiates. |
| `let same : a -> a := \| x -> x` | The same with a written signature, which introduces `a` for the whole declaration and gives `x` its type. A [binder](declarations.md) in braces, as in `{item : type} -> item -> item`, may give a longer name. |
| `let run : (a -> b / e) -> a -> b / e := \| f x -> f x` | A function that passes on the effects `e` of the one that it takes. |
| `let describe := \| (m : meters) -> 1 \| (s : seconds) -> true` | An overload set: one candidate per head of the first input, selected by it. |
| `let v : t := e` | A value. Top-level initialization has no effect. |
| `let env.std.default.(default)` | Imports `default`, which no module of the unit has to declare. |
| `let env.module := env.std.option` | Closes the module of the declarations before it, see [modules](modules.md). |
| `let env.std.option.(some, map)`, `let env.std.option` | Import names of a closed module, or the module itself for `option.map`. |
| `let {public} seconds := new u32` | A public binding. Its interface may name only public declarations, see [binding scopes](#binding-scopes). `{self}` is the scope of a binding without one. |
| `let size := (width : u32 := 3, height : u32 := width,)` | A record: a nominal type over labeled fields, each with an optional initializer. |
| `let wire_header := layout packed header` | The explicit packed layout of the record `header`: a different type with no implicit conversion. |
| `let c_header := layout c header`, `let line := layout (align 64) header` | The record laid out as in C, and aligned to a power of two: see [explicit layouts](#explicit-layouts). |

A type is `bool`, an integer type, a floating type, `str`, `string`, `bytes`,
`()`, a [product](products.md) `(t, u)` or `(t,)`, a nominal type, `option t`,
`result t e`, `never`, which has no value, `ref t`, `mut t`, `cell t`,
`atomic t`, `array t n`, `slice t`, `slice t n`, `box t`, `vector t`, `ptr t`,
`ptr_mut t`, a declared sum with its argument, `provider`, `fin n`,
`layout packed t`, `layout c t` or `layout (align n) t` for a record `t` or a
function `a -> b`. `ref {r} t` and `mut {r} t` name the region of a loan, which
the effect `state r` may name after it.
A function may name the effects of the call that saturates it after its
result: `a -> b / log`. The effect names are `log`, `state`, `state r`,
`async`, `fail`, `fail e`, `diverge`, `random`, `alloc`, `unsafe`, `sync`, `io`
and `fs.read`, and a row names several, as in `a -> b / log, fail`. No operation
requests `io` or `fs.read` [yet](../std/surface.md#open-questions). The prelude
supplies `true`, `false`, `some`, `none`, `ok : t -> result t e`,
`err : e -> result t e`, `cell : a -> cell a`,
`cell.set : ref (cell a) -> a -> () / state`, `atomic.new`, `atomic.load` and
the other operations on [atomic cells](atomics.md),
`log : string -> () / log`, `fail : a -> b / fail a`, which raises its
input and never returns, a constructor for each integer type, such
as `u8 : u8 -> u8` in `u8 3`, the constructors
`f32 : f32 -> f32` and `f64 : f64 -> f64`, `checked.add`, `overflowing.add` and `saturating.add` on two integers of
one type and the same forms of `sub` and `mul`, `ieee.equal` and `bits.equal`
on two numbers of one floating type, `bits.u32`, `bits.u64`, `bits.f32` and
`bits.f64`, which join a number and its bits, the storage words `box` and
`box.init : a -> box a / alloc, fail`, `arena : u32 -> provider` and `alloc`, which makes a handler of a
provider, the members of `ptr`, see the [rules](rules.md), the failure
handler `attempt` and the boundary `unsafe`. The integer types are
`u8`, `u16`, `u32`, `u64`, `u128`, `i8`, `i16`, `i32`, `i64` and `i128`,
and `u<width>` and `i<width>` for any other width from 1 to 65535, as in
`u24 3` or `i7 (-64)`. Each width and sign is a type of its own.
The floating types are `float 16`, `float 32`, `float 64` and
`float 128`; `f32` and `f64` are short names of the middle two. `fast f32`
is another type, and so is `fast` of each of the four, see the
[rules](rules.md).

An implicit input `{e : effect}` binds an effect variable, which a
function type in the same clause may name: `(f : a -> b / e)` and the
result `: b / e` or `: b / log, e`. The variable takes no argument. A
signature binds one for each unbound letter after a slash, as
[declarations.md](declarations.md) says. A row of two variables, or of the
states of two regions, is unsupported.

An expression is a name, a number, a string, an application, also with
[type arguments](declarations.md#higher-kinds) in braces, a pipeline
`x |> f a`, a sum, difference or product `a + b`, `a - b` or `a * b`, a
quotient `a / b` of floating numbers, a bit operation `a & b`, `(a | b)`,
`a ^ b` or `~a`, a shift `a << 3` or `a >> 3` by a numeral, a division
`div a 3`, `mod a 3`, `quot a 3` or `rem a 3` by one that is not zero or by
[an input](rules.md), an array `[7, 5, 12]`, its element `xs[i]`, its slice
`xs[a..b]`, or `mut xs[a..b]` for an exclusive one, a comparison
with `<`, `>`, `≤` or `≥`, a conjunction `a ∧ b`, a disjunction `a ∨ b`, a
negation `¬a`, the decision `decide_bool (a = b)`, `()`, a parenthesized
expression, a product `(a, b)` or `(a,)`, a sequence `(a; b)`, a clause value
such as `(| (h : ref handle) -> true)`, a future `future e`, `join (f, g)` or
`race (f, g)`, a task `fork f`, the postfix await `f.await`, the propagation
`e?` of a result, a field projection `p.name`, a match, a handler scope
`with h (e)` or a [layout query](#layout-queries). An arm's pattern is a name
for what it matches, `_`, `none`, `true`, `false`, `some p` with a pattern `p` for the
payload, as in `some (some n)` or `some none`, `ok p` or `err p` for a result,
a numeral such as `0xff` or `(-5)` for a subject of an integer type, a
constructor of a declared sum with a pattern for its payload, a pattern
`(p, q)` or `(p,)` for each component of a product, or a record pattern such as
`(width := w, height := _)`, and parentheses change none of them. A type may
follow a pattern, as in `(n : u32, _)`, and has to be the type there. Any arm
may have a guard, whose condition may also state an equality `x = y` or join
such statements with `∧`, `∨` and `¬`. The ASCII spellings `<=`, `>=`, `&&`,
`||` and `!` mean the same. A subject that is a `ref` or `mut` loan matches a
name, which binds the loan. No chapter says yet how a constructor matches
through a loan, as chapter 26 says how a projection reads through one, so
`some n` against a `ref (option u8)` is unsupported, not a type error.

### Explicit layouts

An [explicit layout](../.x/spec/24-layout.md#explicit-layouts) is a
distinct type whose representation is the record's, so
`wire_header (magic := 1,)` constructs one, but a `header`, a
`layout packed header`, a `layout c header` and a `layout (align 8) header`
do not convert, and two alignments make two types. An alignment takes
another explicit layout too, as in `layout (align 16) (layout c header)`,
while `packed` or `c` around one is `unsupported type`.

The fields of `layout c t` must be ones that
[chapter 35](../.x/spec/35-abi.md#native) permits in a C record: integers
of 8, 16, 32 and 64 bits, `f32`, `f64`, thin pointers, `new t` over one of
these and records under `layout c`. A field of any other type, as a `bool`,
whose place a `u8` takes there, an option, a text, a sum, a plain record or
a packed one, is rejected at its type. No chapter says whether a pointer to
a text, a slice or a function is thin, whether an aligned C record is still
one or whether a C record may hold an array, so these are unsupported there,
and so is a type parameter.

The n of `layout (align n) t` is a power of two in decimal. An n below the
alignment that `t` or a field of a plain record `t` needs is rejected at the
number. Another n, and a type whose alignment is not known, are unsupported.

A field that copies is read by value from each of these, also from a packed
record and along a path as `w.inner.y`. A loan of a field of a packed record
is rejected at the argument, since the place may lie at any address, unless
the type of the field has the alignment one. The settling filter decides
that, and a loan of a field whose alignment is not known is
`unsupported expression`.

### Layout queries

`mem.size_of t` and `mem.align_of t` give the size and the alignment of
the type `t` in bytes, and `mem.offset_of t field` where a field of a
record starts. The answers are those of `x86_64-linux-none`, the
[first native profile](../.x/spec/35-abi.md#native). Each has the target's
index type, as [chapter 24](../.x/spec/24-layout.md#a-checked-domain-per-type)
asks. The design book names it `usize` and defines it as
`uint target.index_bits`, so on this target it is `u64` itself. A query where a
`u32` is expected is a type error, since
[chapter 14](../.x/spec/14-data.md#literal-elaboration) converts no machine type
silently.
`mem` needs no import, as `ptr` needs none, and a declaration of that name
hides it.

```lyren
let header      := (magic : u32, version : u16, flags : u8,)
let wire_header := layout packed header

let main :=
  | () -> mem.offset_of wire_header flags
```

The program gives 6. A query answers for `bool`, `u8` to `u64`, `i8` to
`i64`, `f32`, `f64`, `fin n`, an option of these, a thin `ref`, `mut`,
`ptr` or `ptr_mut`, `layout packed t`, `layout c t`, `layout (align n) t`
over one of these two, and `new t` and aliases of any of them. Over a plain
record `mem.align_of` alone answers for `layout (align n) t`, since the size
and the offsets depend on the open order of the fields.
`mem.size_of wire_header` is 7 and `mem.size_of (option u32)` 8.
A name means what it means in the rest of the unit, also under the other
name that an import gave it. Everything else is `unsupported type` rather
than a number that could be wrong: a record without `layout`, since
[chapter 40](../.x/spec/40-reflection.md) leaves the order of its fields to the
layout, integers of other widths and of 128 bits, an array, a declared sum,
text, a slice, an owner of storage, a function and a type parameter. A loan
has the bytes of a pointer whatever is in the option that it lends, so
`ref (option a)` has 8, while `ref a` is unsupported, since a loan of a
slice or a text carries a length too. The checker has no word `f16` or
`f128` yet, so these names are out of scope as everywhere. A field that the
record lacks and a value in the place of the type are rejected. A query
without its arguments is `unsupported expression`.

A query is `unsupported type` when its walk nests more than twelve explicit
layouts and options, takes more than 40,000 steps or meets a type of more
than 2^30 bytes. The queries of a unit, the alignments that it asks for and
its loans of packed fields share 50,000 steps. [layouts.lyr](layouts.lyr)
counts one for each node of a type and one more for every sixteen bytes of a
name or an application. An offset walks the whole type first and then its
fields up to the one it names, so it takes up to twice the steps of a size.

## Rules

[rules.md](rules.md) states what the checker asks of a unit, rule by rule,
and [declarations.md](declarations.md) what it asks of signatures, clauses,
type parameters, sums, records and overload sets. [Results](results.md),
[products](products.md), [arrays](arrays.md), [slices](slices.md),
[vectors](vectors.md), [arenas](regions.md), [atomic cells](atomics.md),
[named operators](operators.md) and
[values at build time](stages.md) have rules of their own.

### Bytes

`bytes "..."` is a value of the type `bytes`, which by
[chapter 14](../.x/spec/14-data.md#text-representations) may hold any octet.
It borrows the octets of the literal without an allocation. `\xHH` names one
octet, `\u{H}` the UTF-8 of a scalar, and `bytes raw "..."` keeps each byte.
`bytes` and `str` are different types, so neither passes for the other. A
local or declaration named `bytes` hides the word.

The chapters leave these open, and each is unsupported: whether `bytes` is
the type `slice u8`, which also decides an index, a range and `slice.get` of
it; whether it copies, so a second use by value is unsupported, while a
`ref bytes` input reads it any number of times; a hole in a `bytes` literal; a
string literal without the word where `bytes` is expected; and the projection
of a text to its octets. `=`, a pattern on `bytes` and an array of `bytes` are
missing. As the type of a result `bytes` may hold a loan, like `str`: see
[kept loans](loans.md). [TYP.BYTES](../.x/tests/types/text/bytes.lyr) shows each decided case.

## Verdicts

The first verdict wins and carries the source offset where it arose.
A rejection names the violated rule. A recovered tree, a missing feature
or an exhausted limit is never a rejection.

| Verdict | Detail |
| --- | --- |
| `rejected` | `effect`, `ownership`, `type`, `scope`, `coverage`, `positivity`, `literal`, `termination`, `ambiguous`, `productivity`, `region`, `decision`, `operator` or `stage` |
| `unsupported` | `tree`, `binder`, `recursion`, `clauses`, `pattern`, `expression`, `type`, `effects`, `sync`, `import`, `generic`, `visibility` or `region` |
| `limit` | `declarations`, `bindings`, `types`, `steps`, `depth`, `snapshots`, `nesting`, `solutions`, `resolutions`, `references`, `calls`, `candidates`, `checks` or `loans` |

## Limits and cost

| Limit | Bound |
| --- | --- |
| `declarations` | 1,024 in 1,024 name buckets |
| `bindings` | 512 in scope, and 512 distinct numerals in a match |
| `types` | 4,096 records of 16 bytes. A use of a function copies the parts of its type that name a type parameter or an effect variable |
| `steps` | 400,000 in each filter. A step through a [layout](#layout-queries) takes eight of them |
| `depth` | room for 24 more calls in a filter, and 48 levels of a type or a parameter summary |
| `snapshots` | 4,096 bytes of moved states for match arms |
| `nesting` | 8 declarations checked within one another |
| `solutions` | 128 rows in the calls being checked: what was found for an effect variable, or what an argument allows it |
| `resolutions` | 256 `default` calls in a unit |
| `references` | 8,192 references between declarations, in the group filter |
| `calls` | 512 size-change graphs and 65,536 steps of their closure per group, in the group filter |
| `candidates` | 32 clauses of a function, an overload set or a nominal type's constructors |
| `checks` | 16,384 checks left to the settling filter, which only a crafted image exceeds |
| `loans` | 1,024 loans held at once by the values and names in use |

A clause compares its input's head with every earlier candidate, and
each selection scans the candidates, uncounted by `steps`. Without this
bound, 920 overload clauses or 1,000 constructor clauses ran out of
native fuel without a verdict. With 32, the densest unit the parser
admits, 5,120 applications that each scan 32 candidates, took 0.36 s of
user time to read and check on darwin-01, against 0.20 s when one clause
takes them all.

A declaration is checked on its first use, so a use of a later
declaration nests its check inside the user's. Each level nests 11 calls beside those of the
expression around the use, and a long chain of such uses trapped before the
`nesting` limit existed. So every walk asks
[`slack ()`](../.x/spec/s0/nested-calls.md#what-slack-answers) how many more calls can
nest before it takes a level, and ends with `limit depth` below 24.
Between two such questions the checker nests at most 23 calls, the group filter
21 and the settling filter 13. The filters used to count the frames of each
form by hand instead. Of 3,360 chains of up to eight functions that nest one of
27 forms up to 15 times around the next call, 142 then took more frames than
they counted and trapped without a verdict. Now none does.

A call walks its arguments in a tail call and ends their loans after the last
one, so an argument takes no frame of its own. Before that, eight nested
checks of calls of 21 arguments each trapped without a verdict, and so did one
call of 236 arguments
([wide_readers](../../tests/compiler/destruction/cases/wide_readers.lyr)).
Binding a clause's inputs still takes a frame for each input: a clause
of 212 inputs is accepted at the top level, and one of 220 ends with
`limit depth`.

A tree image is input like any other, and its links are not checked
when it loads. A match checked against a type takes a level of depth
without passing through synthesis, so an image whose first arm links
back to its own match ends with `limit depth`. When every match was
synthesized, each level took more native frames, and the same image
trapped before the limit. Each hole of a string must end past the text
and holes before it, so holes linked into a ring end as `unsupported
tree` where the walk meets one again. A ring of holes that all checked
used to run out of native fuel. So did a ring of a match's arms, which
reach no verdict of their own either: each arm must start past the one
before it, so the ring ends as `unsupported tree` at the first arm met
again. A parenthesized expression whose child
links back to it is unwrapped without a budget and still runs out of
native fuel.

The size that an image gives a number is not checked when it loads
either. Reading the value of a numeral pattern takes a product for each
power that its exponent adds, so `1e1000000000` with a size of one bit ran
out of native fuel. A numeral pattern of at most 256 bits must lie in the
source, add fewer than 256 powers and keep a digit after a negative
exponent, and one that does not ends as `unsupported tree`. Many numerals
may claim one long span, so one of 64 bytes or more also takes a `steps`
step for each byte before it is read.

The checker reads each guard once and keeps up to 64 comparisons with a
numeral as evidence for the [conversions](rules.md) and the indices in its
body. It leaves out any later one, so what needs it is `unsupported
expression`. When each conversion read the guards around it again, 752
conversions under four guards of 36 comparisons ran out of native fuel.

A divisor that is the name of a constant is followed to its numeral through
at most eight constants, and one further away is `unsupported expression`. A
walk through 118 of them trapped without a verdict, and since each step
searches a name, many divisions by a long chain ran out of native fuel.

The arena takes 143,648 bytes beside the syntax arena, and that of the
settling filter 218,240. On Apple silicon a 54,776-byte unit of 400
functions, each matching an option with a guarded arm, took 0.48 s of user
time to read, parse and check in one process. Parsing alone took 0.30 s.
Before declaration names were hashed, the same unit ran out of native fuel
after 1.2 s.

The names of locals are hashed into 256 chains, the newest first. In a
function of 300 locals that each read its input, the walk through all of
them for each name took 558 million B0 instructions of the checker and
2,899 million of the group filter. The chains take 77 and 126 million.

## Recursive groups

The group filter checks what
[recursive groups and productivity](../.x/spec/08-recursion.md) asks
of a unit after name resolution and before any type: it finds the
recursive groups, checks that each group of types is strictly positive
and decides whether each group of functions terminates or, when it
returns a stream, is productive. It checks the
[binding scopes](#binding-scopes) first, and a unit goes on to the
checker only once the filter accepts it. [recursion.md](recursion.md)
describes its files, rules, verdicts and limits.

### Binding scopes

Every module binding has a scope, `self` when it has none, as
[binding visibility](../.x/spec/18-interfaces.md#binding-visibility)
describes. Only `{public}` lets another [module](modules.md) of the unit
import a name. Within a module a scope changes no lookup, but a public
binding's interface must be valid throughout its audience: a
name there of a declaration bound without `{public}` is rejected for
`scope` at that name. A constructor is public with its sum. A body may
call private helpers, and it is never read. A public set whose input
names a private head, which
[exported overloads](../.x/spec/42-inference.md#interface-and-editing)
rejects, is one such error.

| Public binding | Its interface |
| --- | --- |
| `let {public} f : t := ...` | The written type `t`. |
| `let {public} f := \| (x : a) : r -> ...` | Each clause's input types and result annotation. |
| `let {public} distance := meters` | A transparent alias is the type it names, all of it. |

Scope words are contextual, so a declaration named `public` leaves
`{public}` the public scope. Each of these stops as unsupported
`visibility`, never as a rejection:

- a scope other than `self` and `public`, as `{package}` or `{super}`,
  which names an audience beyond one module, and `{public}` before an
  import or anything else but a name;
- a function clause without a result annotation or with an untyped
  input, and a value without a written type, whose interface holds an
  inferred type that this filter cannot see;
- a binder inside a type, as `(n : u32) -> array u8 n`, whose name may
  shadow a declaration for the rest of the type;
- a private name inside a public sum, record or nominal type, which may
  seal what it holds.

The [inference replay](../../tests/compiler/inference/README.md) shows
each case.

## Modules

A unit can join modules, which headers close and imports open to each other.
[modules.md](modules.md) says which names an import gives, how the parse
filter links them and what it refuses.

## Not yet

Effect rows of several variables, recursion without a signature, sums and
records over a [constructor](declarations.md#higher-kinds), type parameters of
several clauses without a pattern, of clause values and of values other than
functions, copy and drop obligations on a parameter, the group filter's
certificates in the checker, reading a cell, the obligation `sync`, written
future types, a kept `attempt` of several failure types, handler values outside
a scope, a task in any value but a product, the regions of providers, the
sequence form `let _ := with h;` of any handler but `unsafe`, randomness, usage
annotations, linear values, destructors, products with labels that no record
declares, positional and spread record arguments, projections that move a field
or lend it exclusively, the leading-dot projection function `.name`, sums of
several parameters, labeled or `lazy` payloads, copying a sum, selections inside
an import list, a selected name in a pattern that is no constructor, scopes
beyond one module and on local bindings, abstract types with default evidence, a
constructor set used as a value, candidates that split after their first input,
clauses by pattern without a signature or as an argument, numeral patterns of a
`fin`, a floating type or a loan, an index that a build computes and joining
effects inside a group's result are missing, although the parser reads several
of them. Outside a comparison and a hole a numeral whose type nothing fixes is a
`u32`, where full Lyren keeps an exact integer, and all uses of a local share
its type, where full Lyren may generalize it, see [open numerals](rules.md). Nor
do arms join their types: after an arm of a pure function one that logs is
rejected where full Lyren would give the match the type that may log. The loans
that values keep are followed inside one clause. Each is a loan of a whole name,
or of some of its elements, and not of a field in it, and a call's result keeps
loans by its type alone, see [kept loans](loans.md), which lists the uses that
are unsupported. A clause value that owns a future and never runs still ends
that future's loan unchecked. The checker never runs a program. The [reference
evaluator](../interpret/), which runs what the checker accepted, cannot run
every pointer operation. The [guard
replay](../../tests/compiler/guards/README.md), the [construction
replay](../../tests/compiler/defaults/README.md), the [judgment
replay](../../tests/compiler/judgments/README.md) and the [destruction
replay](../../tests/compiler/destruction/README.md) use both. The [inference
replay](../../tests/compiler/inference/README.md) checks overload sets and
binding scopes with the group filter and the checker and runs two of its cases.
