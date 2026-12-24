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
its registers and token table. Build the parse filter from the six
parser sources `arena.lyr`, `tokens.lyr`, `lexer.lyr`, `expressions.lyr`,
`groups.lyr` and `clauses.lyr`, then
[integers.lyr](../syntax/integers.lyr), [modules.lyr](modules.lyr) and
[link.lyr](link.lyr), which link the [modules](#modules) of a unit, and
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
6. [masks.lyr](masks.lyr) holds effect sets.
7. [unify.lyr](unify.lyr) copies and unifies types.
8. [candidates.lyr](candidates.lyr) selects a candidate of an overload set
   by the head of its input.
9. [literals.lyr](literals.lyr) decides which numerals a scalar type holds.
10. [scope.lyr](scope.lyr) finds declarations and locals.
11. [ownership.lyr](ownership.lyr) decides how a use treats a place, lends
    places to calls and keeps the moved states that match arms start from.
12. [borrows.lyr](borrows.lyr) keeps the loans of the elements that a
    [slice](#slices) borrows, also past the call or name that took them.
13. [effects.lyr](effects.lyr) solves effect variables per call, unifies
    effects and checks handler scopes.
14. [expressions.lyr](expressions.lyr) checks names, applications, groups,
    sequences and their local bindings and clause values. A call checked
    against a type meets it before its arguments.
15. [operators.lyr](operators.lyr) checks the infix operators on integers
    and truth values and `¬`.
16. [bits.lyr](bits.lyr) checks the shifts, `~` and what `&`, `|` and `^` ask
    beyond the rule of a sum.
17. [arrays.lyr](arrays.lyr) checks the type of an array, its literal,
    `stack.array` and the element `xs[i]`.
18. [slices.lyr](slices.lyr) checks the type of a slice and the range `xs[a..b]`.
19. [division.lyr](division.lyr) checks `div`, `mod`, `quot`, `rem`, `/` and `%`.
20. [conversions.lyr](conversions.lyr) converts between integer types and
    finds in the guards around a conversion that the value fits.
21. [guards.lyr](guards.lyr) checks match arms, their patterns and guards.
22. [forms.lyr](forms.lyr) reads the type that a tree denotes.
23. [declarations.lyr](declarations.lyr) checks clauses and declarations
    and provides `elaborate_unit`.
24. [records.lyr](records.lyr) checks record declarations with field
    initializers, the construction of records by label, the projection
    of their fields and the unit operation that a `default` call runs.
25. [sums.lyr](sums.lyr) checks declared sums, their constructors and what
    may copy.
26. [variants.lyr](variants.lyr) checks the patterns on a sum.
27. [results.lyr](results.lyr) checks the type `result t e`, its constructors
    `ok` and `err` and the patterns on them.
28. [main.lyr](main.lyr) is the filter. It checks the `default` calls and
    writes the checked image.

The settling filter goes on after masks.lyr with these files.

1. [report.lyr](report.lyr) prints a verdict.
2. [residues.lyr](residues.lyr) decides whether two numerals have one value.
3. [escapes.lyr](escapes.lyr) checks the escapes of a text literal and of a
   `bytes` literal, which also has `\xHH`.
4. [coverage.lyr](coverage.lyr) checks that the arms of a match cover their
   subject and that each is reachable.
5. [external.lyr](external.lyr) checks an external binding's metadata
   record.
6. [bounds.lyr](bounds.lyr) checks that elements copy and that an index is
   below the length.
7. [settle.lyr](settle.lyr) is the filter. It loads both images and makes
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
179,100 bytes and 46,400 tokens, the settling filter 58,100 bytes
and 15,800 tokens, and the parse filter 82,400 bytes and 23,000 tokens.
The checker emits 56,710 of the 65,536 instructions that a unit may have.
The [group filter](#recursive-groups) checks recursive groups before
any type, in a unit of its own.
Each filter reads a request byte first. Request `I` of the parse filter
writes the image of its source, and request `C` of the checker the checked
image `LTC1`, which [settle.lyr](settle.lyr) describes. The settling filter
reads the checked image, then the tree image. Its request `C` prints
`accepted` or the verdict and its source offset. Its request `E` writes,
for a unit that `C` accepts, the resolutions that the reference evaluator
reads after the tree image: `LTR1`, the number of `default` calls, then
each call's node and the name node of the nominal declaration whose unit
entry it runs, as little-endian words. Any other unit makes `E` write
nothing and trap.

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
printf L | cat - image | "$t/next_run" | "$t/next_observe"
```

To try a change without a boot, join the files of the changed filter with
one LF between files, trim the unit with
[bind_input.lyr](../build/native/bind_input.lyr), compile it with the wide
compiler, lower it and link it.

### Images

An image holds a header, the source and the node records, which load at
the addresses they had in the parser's arena. [tree.lyr](tree.lyr) names
the node kinds that its readers use, and the image carries the parser's
own codes for its first thirty-five kinds, up to the hole, the last one
that a reader reads, so a renumbered kind fails the load instead of
misreading a tree. A malformed image is an unsupported tree.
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
arena.lyr gives that input.
[integers.lyr](../syntax/integers.lyr) counts the bits, for the editor's
hover too, and the checker compares them with the width of the type. An
image starts with
`LTI4`, and a reader rejects the `LTI3` images that lack these facts.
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
| `let word := u32` | A transparent alias: the scalar type itself, and `word 3` is `u32 3`. |
| `let f := \| (x : t) : r -> body` | One clause with typed inputs. |
| `let subtract := \| (x y : u32) -> x - y` | One clause with two inputs of the same type. |
| `let shape := \| a -> ( \| leaf a \| empty )` | A sum of at most one type parameter. Each constructor has no payload, one field or a pair. |
| `let same := \| (x : a) : a -> x` | A generic function: its one clause introduces the type parameter `a`, which each use instantiates. |
| `let same : a -> a := \| x -> x` | The same with a written signature, which introduces `a` for the whole declaration and gives `x` its type. |
| `let describe := \| (m : meters) -> 1 \| (s : seconds) -> true` | An overload set: one candidate per head of the first input, selected by it. |
| `let v : t := e` | A value. Top-level initialization has no effect. |
| `let env.std.default.(default)` | Imports `default`, which no module of the unit has to declare. |
| `let env.module := env.std.option` | Closes the module of the declarations before it, see [modules](#modules). |
| `let env.std.option.(some, map)`, `let env.std.option` | Import names of a closed module, or the module itself for `option.map`. |
| `let {public} seconds := new u32` | A public binding. Its interface may name only public declarations, see [binding scopes](#binding-scopes). `{self}` is the scope of a binding without one. |
| `let size := (width : u32 := 3, height : u32 := width,)` | A record: a nominal type over labeled fields, each with an optional initializer. |
| `let wire_header := layout packed header` | The explicit packed layout of the record `header`: a different type with no implicit conversion. |

A type is `bool`, an integer type, a floating type, `str`, `string`, `bytes`, `()`, a nominal type,
`option t`, `result t e`, `never`, which has no value, `ref t`, `mut t`,
`cell t`, `array t n`, `slice t`, `slice t n`, `box t`, `vec t`, `ptr t`, `ptr_mut t`, a declared sum
with its argument, `provider`, `fin n`, `layout packed t` for a
record `t` or a function `a -> b`. `ref {r} t` and `mut {r} t` name the region of a
loan, which the effect `state r` may name after it.
The packed layout is a distinct type whose representation is the
record's, so `wire_header (magic := 1,)` constructs one, but a `header`
and a `layout packed header` do not convert. Only the packed modifier is
read here; `layout c` and `layout (align n)` remain unsupported. A
function may name the effects of the call that saturates it after its
result: `a -> b / log`. The effect names are `log`, `state`, `state r`,
`async`, `fail`, `fail e`, `diverge`, `random`, `alloc` and `unsafe`. The prelude
supplies `true`, `false`, `some`, `none`, `ok : t -> result t e`,
`err : e -> result t e`, `cell : a -> cell a`,
`cell.set : ref (cell a) -> a -> () / state`,
`log : string -> () / log`, `fail : a -> b / fail a`, which raises its
input and never returns, a constructor for each integer type, such
as `u8 : u8 -> u8` in `u8 3`, the constructors
`f32 : f32 -> f32` and `f64 : f64 -> f64`, `checked.add`, `overflowing.add` and `saturating.add` on two integers of
one type, the storage words
`box` and `box.init : a -> box a / alloc, fail`,
`arena : u32 -> provider` and `alloc`, which makes a handler of a
provider, the members of `ptr`, see the [rules](rules.md), the failure
handler `attempt` and the boundary `unsafe`. The integer types are
`u8`, `u16`, `u32`, `u64`, `u128`, `i8`, `i16`, `i32`, `i64` and `i128`,
and `u<width>` and `i<width>` for any other width from 1 to 65535, as in
`u24 3` or `i7 (-64)`. Each width and sign is a type of its own.
The floating types are `float 16`, `float 32`, `float 64` and
`float 128`; `f32` and `f64` are short names of the middle two.

An implicit input `{e : effect}` binds an effect variable, which a
function type in the same clause may name: `(f : a -> b / e)` and the
result `: b / e`. The variable takes no argument.

An expression is a name, a number, a string, an application, a pipeline
`x |> f a`, a sum, difference or product `a + b`, `a - b` or `a * b`, a bit operation
`a & b`, `(a | b)`, `a ^ b` or `~a`, a shift `a << 3` or `a >> 3` by a
numeral, an array `[7, 5, 12]`, its element `xs[i]`, a division `div a 3`, `mod a 3`, `quot a 3` or `rem a 3` by one
that is not zero or by [an input](rules.md), a comparison with `<`, `>`, `≤` or `≥`, a conjunction `a ∧ b`,
a disjunction `a ∨ b`, a negation `¬a`, the decision `decide_bool (a = b)`,
`()`, a parenthesized expression, a sequence
`(a; b)`, a clause value such as `(| (h : ref handle) -> true)`, a
future `future e`, its postfix await `f.await`, the propagation `e?` of a
result, a field projection
`p.name`, a match or a handler scope `with h (e)`. An arm's pattern is a
name for what it matches, `_`,
`none`, `true`, `false`, `some p` with a pattern `p` for the payload,
as in `some (some n)` or `some none`, `ok p` or `err p` for a result,
a numeral such as `0xff` or `(-5)` for a subject of an integer type, a
constructor of a declared sum with
a pattern for its field or `(p, q)` for its pair, or a record pattern such as
`(width := w, height := _)`, and parentheses change none of them. Any
arm may have a guard, whose condition may also state an equality
`x = y` or join such statements with `∧`, `∨` and `¬`. The ASCII
spellings `<=`, `>=`, `&&`, `||` and `!` mean the same. A subject that is a `ref` or `mut` loan matches a
name, which binds the loan. No chapter says yet how a constructor
matches through a loan, as chapter 26 says how a projection reads
through one, so `some n` against a `ref (option u8)` is unsupported,
not a type error.

## Rules

[rules.md](rules.md) states what the checker asks of a unit, rule by rule,
and [declarations.md](declarations.md) what it asks of signatures, clauses,
type parameters, sums, records and overload sets.

### Arrays

`array t n` holds `n` values of `t`, and the length is part of the type,
as the shape of [chapter 21](../.x/spec/21-resources.md#placement-and-costs)
is. Two lengths make two types. The length is a decimal numeral that fits a
word. A literal checked against the type must have that many elements, each
checked against `t`; without one the first element gives `t`, so a numeral
first, as in `[7, 5]`, is unsupported. Elements must copy, and no array is an
element of another yet.

`xs[i]` reads an element in place, also through a `ref` or `mut` loan, and
lends `xs` while the index runs. By
[chapter 30](../.x/spec/30-execution.md#operation-preconditions) the index is
below the length. A numeral or a `fin m` settles that: `xs[3]` of an
`array u8 3` is a type error, also where the program never reads it. Any
other integer needs a guard around it or a mask that proves the bound, as
an explicit conversion does: `n when n < 4 -> xs[n]`, `xs[i & 3]`, and for a
signed `n` also `n >= 0`. Without a proof it is unsupported, since nothing
checks a bound at run time yet. Indexing a text is a type error, by
[chapter 14](../.x/spec/14-data.md#text-representations). No chapter says
whether an array copies, so a second use by value is unsupported, as it is for
a sum. [TYP.ARRAY](../.x/tests/types/arrays/elements.lyr) shows each case.

`xs[i] := e;` writes an element. `xs` is a local that `let xs := mut e;`
bound to an array, or an exclusive loan of an array or a slice, such as an
input `s : mut (slice u8 2)`. The index has the bound rule of a read, and `e`
runs after it and has the type of the elements. The write is an exclusive use
of that element when `e` has run, so `e` may still use a slice that the write
then makes stale, and a slice of other elements stays usable. Writing through
a loan adds the effect `state`, by
[chapter 21](../.x/spec/21-resources.md#effects-and-handlers), and a write
through a shared loan is a type error. An array that a plain `let` or a
declaration bound is not written by name, an ownership error, since
[chapter 02](../.x/spec/02-language.md) gives `mut` for a mutable place. Whether
`mut xs[a..b]` may lend such an array is open, and the checker accepts it, as
it accepts `mut h` of a plain `h`. Writing an owned input or a name of a
pattern is unsupported, and so are `xs[a..b] := e`, `mut e` of a value that is
no array and an update of a whole local.
[TYP.ARRAY](../.x/tests/types/arrays/writes.lyr) shows each case.

`let buf := stack.array t n;` binds an array of `n` values of `t` in the
frame of its function, which [chapter 21](../.x/spec/21-resources.md#placement-and-costs)
bounds and which no loan of it leaves. It is an `array t n`, so slices, loans
and moves follow the rules above. No chapter says what the elements hold at
first, so `t` is an integer type, for which every content is a value, and the
evaluator stops as unsupported at a read of an element that nothing wrote.
`let buf := mut (stack.array t n);` also lets `buf[i] := e` write. Any other
place for the call is unsupported, as in `f (stack.array u8 4)`, and so is a
length that is no numeral. A local or declaration named `stack` hides the word.
[TYP.ARRAY](../.x/tests/types/arrays/storage.lyr) shows each case.

### Slices

`xs[a..b]` borrows the elements of an array or a slice from `a` up to `b`,
without `b`, by [chapter
21](../.x/spec/21-resources.md#places-bits-and-raw-memory). It copies none. With
two numeral bounds its type is `slice t n` for their difference `n`, so
`xs[1..4]` of an `array u8 5` is a `slice u8 3`, and `xs[5..5]` is empty.
Otherwise the length is hidden, a `slice t`, which a `slice t n` also passes
for. `mut xs[a..b]` borrows the elements exclusively and gives a `mut (slice t
n)`. Of a shared loan or a shared slice that is a type error. An input `mut
(slice t)` takes `xs[a..b]` exclusively without the word, as any `mut` input
does.

A range past the length or one that runs backwards is a type error. Besides
numerals, the forms `0..n` and `i..c` with a numeral `c` are checked when a
mask, a `fin` or a guard proves the bound, as for `xs[i]`. Any other bound is
unsupported. Chapter 30 lets `xs[i]` request `fail bounds` and names no failure
for a range, so an unproven range waits for a rule. The bounds may have any
integer type, as an index may.

A slice keeps its elements borrowed as long as a name that holds it is used, by
[chapter 21](../.x/spec/21-resources.md#usage-and-lifetime) and the conflict
table of [chapter 26](../.x/spec/26-destruction.md#borrow-checking). Ranges that
share no element do not conflict. An access that conflicts makes the name stale,
and a later use of that name is an ownership error at the access. Copies of a
shared slice, a slice of a slice and the result of a call with one argument
borrow the same elements. No slice of an array leaves the scope of the array. A
call with several arguments does not say which loan its result keeps, so a
conflict with one is unsupported, and so are a clause value or a future that
uses a name that holds a slice, a match whose arms give slices, a range of a
field, of a text or of an array without a name, and `length`, `slice.at` and
`slice.split_at`. An array where a slice is expected is unsupported too, since
[chapter 10](../.x/spec/10-elaboration.md#borrowed-views) withholds that view
until user views exist. [TYP.SLICE](../.x/tests/types/slice/ranges.lyr) and
[MEM.BORROW](../.x/tests/ownership/borrows/slices.lyr) show each case.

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
of a text to its octets. `=` and a pattern on `bytes` are missing.
[TYP.BYTES](../.x/tests/types/text/bytes.lyr) shows each decided case.

## Verdicts

The first verdict wins and carries the source offset where it arose.
A rejection names the violated rule. A recovered tree, a missing feature
or an exhausted limit is never a rejection.

| Verdict | Detail |
| --- | --- |
| `rejected` | `effect`, `ownership`, `type`, `scope`, `coverage`, `positivity`, `literal`, `termination`, `ambiguous`, `productivity`, `region`, `decision` or `operator` |
| `unsupported` | `tree`, `binder`, `recursion`, `clauses`, `pattern`, `expression`, `type`, `effects`, `sync`, `import`, `generic`, `visibility` or `region` |
| `limit` | `declarations`, `bindings`, `types`, `steps`, `depth`, `snapshots`, `nesting`, `solutions`, `resolutions`, `references`, `calls`, `candidates` or `checks` |

## Limits and cost

| Limit | Bound |
| --- | --- |
| `declarations` | 1,024 in 1,024 name buckets |
| `bindings` | 512 in scope, 512 distinct numerals in a match, and 128 loans of elements |
| `types` | 4,096 records of 16 bytes |
| `steps` | 400,000 in each filter |
| `depth` | 48 nested checks of expressions, unifications, type expressions and parameter summaries, a stage of a pipeline counted twice |
| `snapshots` | 4,096 bytes of moved states for match arms |
| `nesting` | 8 declarations checked within one another |
| `solutions` | 128 solved effect variables in the calls being checked |
| `resolutions` | 256 `default` calls in a unit |
| `references` | 8,192 references between declarations, in the group filter |
| `calls` | 512 size-change graphs and 65,536 steps of their closure per group, in the group filter |
| `candidates` | 32 clauses of a function, an overload set or a nominal type's constructors |
| `checks` | 16,384 checks left to the settling filter, which only a crafted image exceeds |

A clause compares its input's head with every earlier candidate, and
each selection scans the candidates, uncounted by `steps`. Without this
bound, 920 overload clauses or 1,000 constructor clauses ran out of
native fuel without a verdict. With 32, the densest unit the parser
admits, 5,120 applications that each scan 32 candidates, took 0.36 s of
user time to read and check on darwin-01, against 0.20 s when one clause
takes them all.

A declaration is checked on its first use, so a use of a later
declaration nests its check inside the user's. Each level takes about 13
of the 255 native frames that B0 code has, and a chain of 26 such uses
trapped before the `nesting` limit existed. Within the parser's own
nesting limits, the deepest expression inside eight nested checks still
ends with a verdict. A call walks its arguments in a tail call and ends
their loans after the last one, so an argument takes no frame of its
own. Before that, eight nested checks of calls of 21 arguments each
trapped without a verdict, and so did one call of 236 arguments
([wide_readers](../../tests/compiler/destruction/cases/wide_readers.lyr)).
Binding a clause's inputs still takes a frame for each input: a clause
of 236 inputs ends with a verdict at the top level, and one of 244 traps.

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

The arena takes 107,560 bytes beside the syntax arena, and that of the
settling filter 214,144. On Apple silicon
a 54,776-byte unit of 400 functions, each matching an option with a
guarded arm, took 0.48 s of user time to read, parse and check in one
process. Parsing alone took 0.30 s. Before declaration names were
hashed, the same unit ran out of native fuel after 1.2 s.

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
describes. Only `{public}` lets another [module](#modules) of the unit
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

A unit can join modules, as [S0](../.x/spec/s0/README.md#modules-and-imports)
does. A header `let env.module := env.path` names the module of the
declarations before it and closes it. Another module, above or below it,
says where each name is from:

```lyren
let {public} env.builtin.(none, option, some)

let {public} or_one : option u32 -> u32 :=
  | (value : option u32) -> match value with
    | none   -> 1
    | some x -> x

let env.module := env.demo.option

let env.demo.option

let env.demo.option.(some)

let main :=
  | () -> option.or_one (some 3)
```

- `let env.path.(name, ...)` imports the listed names, which the module
  then writes alone.
- `let env.path` imports the module by the last name of its path, so
  `option.or_one` is the declaration `or_one` in it. Only a name with a dot
  after it means the module, so a type or a value may have the same name,
  as `option` does here, but no declaration of the importing module. Before
  a dot the module wins over a local of its name, as in S0, and after it a
  local of the name `or_one` hides nothing. A pattern selects a constructor
  the same way, as in `| shapes.line n -> n`.
- `let env.path.(local := name)` imports `name` and calls it `local`, so two
  modules may give one name. Types, constructors and prelude words take a new
  name the same way. An element of a list is either of the two forms.
- `let {public} env.path.(name, ...)` imports the names and gives them to
  other modules too. Each keeps the declaration that it had.
- `env.builtin` stands for the prelude, whose words stay in scope without
  an import.

Only `{public}` declarations can be imported, and a public sum gives its
constructors, each under its own name. The last module has no header, and
`main` is looked up there. A unit without headers is one module.

The parse filter links the unit once, after the parse, and writes the
result into the tree image. A name of a closed module, or one imported from
it, holds the number of the module that declares it, so the group filter,
the checker, the evaluator and the generator compare that number with the
spelling when they look a declaration up and need no other rule. Headers
and imports that link are no longer in the tree, and a unit without either
has the image it had. `option.or_one` is one name with the span of the
selection, which no local is spelled like, and a name that an import renamed
keeps its own span, where findings point. Both have the name that the module
gives as their child, which `denoted_name` in
[arena.lyr](../syntax/arena.lyr) reads for a lookup.
[modules.lyr](modules.lyr) describes the table of what each module gives.

These are rejected for `scope`: a name that its module does not give, at
the name; a local name imported twice, or both imported and declared, at the
second; an import after a declaration, one from the module itself, a second
import of one module and a second header of one path, at the path. A name
that modules only pass on to each other is one that none of them gives. A
path that no closed module of the unit has is the missing feature `import`,
since the unit cannot tell whether that module exists, and so are an empty
list, a selection inside a list, as `(option.map)`, and an import with any
scope but `{public}`. An input without a written type cannot take the name
of a renamed import yet, unsupported `binder`. A unit holds at most 126
closed modules, and a header past them is unsupported too.
LIB.MOD shows each rule, for [imports](../.x/tests/library/modules/imports.lyr),
the [order](../.x/tests/library/modules/order.lyr) of modules,
[patterns](../.x/tests/library/modules/patterns.lyr) and
[renames](../.x/tests/library/modules/renames.lyr). The pass hashes the names
that each closed module gives. Importing 480 of 1,200 names takes 1.47 of the
5 billion units of native fuel, 1.26 of them for the parse and the 1,200
declarations.

## Not yet

Effect rows of several variables, recursion without a signature, type
parameters of several clauses, of clause values and of values other than
functions, copy and drop obligations on a parameter, the group filter's
certificates in the checker, reading a cell, `sync`, written future types,
a kept `attempt` of several failure types, handler values outside a scope, the
regions of providers, the sequence form `let _ := with h;`, randomness,
usage annotations, linear values, one-shot clause values, destructors,
products other than records, positional and spread record arguments,
projections that move a field or lend it exclusively, the leading-dot
projection function `.name`, sums of several parameters, wider, labeled or
`lazy` payloads, copying a sum, selections inside an import list, a selected
name in a pattern that is no constructor, scopes beyond one module and on local
bindings, abstract types with default evidence, a constructor set used as
a value, candidates that split after their first input, literal clauses,
numeral patterns of a `fin`, a floating type or a loan, joining effects
inside a group's result and running an overload set or a function of
several clauses, also a candidate that an expected type chose, are
missing, although the parser reads several of them. A numeral without an expected type is a
`u32` at once, where full Lyren solves its constraints before it
defaults the literal. Nor do arms join their types: after an arm of a
pure function one that logs is rejected where full Lyren would give the match the
type that may log. A loan ends when its call returns even if the result
keeps it, as a `ref` result, an option of a loan or a partial
application can, unless it lends an [array or a slice](#slices), and a
clause value or a future that uses a place keeps no loan of it: both need
regions. Only a raise reads the loan that a
call's result keeps, see failure payloads, so a clause that returns
`same h` for an owned input `h` is still accepted. The checker never
runs a program. No unit can construct a vec yet, and the
evaluator cannot run `box`, `box.init`, `arena`, `alloc` or a pointer
operation. The
[reference evaluator](../interpret/) runs what it accepted, and the
[guard replay](../../tests/compiler/guards/README.md), the
[construction replay](../../tests/compiler/defaults/README.md), the
[judgment replay](../../tests/compiler/judgments/README.md) and the
[destruction replay](../../tests/compiler/destruction/README.md) use
both. The [inference replay](../../tests/compiler/inference/README.md)
checks overload sets and binding scopes with the group filter and the
checker and runs two of its cases.
