# Dependent checking in Lyren

From the repository root, use the checker directly or build its standalone
entry point. These commands require a driver packed from this revision.

```
lyren check tests/dependent/identity.lyr
lyren --ai check --dependent tests/dependent/substitution.lyr
lyren check tests/dependent/overloads.lyr
lyren test //editor:overloads
lyren build //compiler:dependent
```

The first three commands check files without executing them. The fourth
runs the Lyren tests for selection and routing. The last builds the
standalone checker, which reads source bytes on stdin. The CLI and LSP
share its parser and checker. Start with the [examples](polymorphism.md).

## Checker source order

The [compiler manifest](../.config.lyr) assembles `//compiler:dependent_core`
in this order. Each file shares the same arena.

1. [arena.lyr](arena.lyr) holds the registers, the first error and the records.
2. [syntax.lyr](syntax.lyr) contains the lexer, parser and natural numbers.
3. [terms.lyr](terms.lyr) resolves names, records types, compares levels
   and reads implicit inputs off an argument's type.
4. [substitution.lyr](substitution.lyr) instantiates binders, reduces applications
   and checks conversion. Substitution keys are neutral identities. Opening a
   binder creates a fresh identity even for repeated partial applications.
5. [kernel.lyr](kernel.lyr) derives types from closed normal values and
   rechecks arguments and results of transparent calls in their lexical scopes.
   It shares substitution and conversion with the checker. Its rules for
   declared sums are in [kernel_sums.lyr](kernel_sums.lyr), the next file.
6. [paths.lyr](paths.lyr) reads `x = y` and types [path and elim](paths.md).
7. [pairs.lyr](pairs.lyr) types [dependent pairs](pairs.md) and projections,
   then [sums.lyr](sums.lyr) declares [sums](sums.md) and types induction.
8. [check.lyr](check.lyr) selects clauses, checks arguments, usage and
   declarations, then submits every definition to the kernel, including
   both overload arms.
9. [facts.lyr](facts.lyr) iterates checked occurrences and holds what the
   entries add: reading a request into the arena and the standalone
   error trap. The solver's kernel adapter stops before this file.

[display.lyr](display.lyr) renders normal forms and diagnostic details as the
separate `//compiler:display` library. Only units that print types link it.
Append [main.lyr](main.lyr) for the standalone checker. For
[specialization](specialize.md), append `specialize.lyr` and
`specialize_main.lyr`. The [editor](../../lsp/README.md) router selects the
grammar with [dialect.lyr](dialect.lyr). The renderer uses `common.lyr`,
`response.lyr`, the checker, `display.lyr` and `render.lyr`. The overload test
joins `dialect.lyr`, the checker and `overload_tests.lyr`. It locates the selected
function through the same checked occurrences used by hover. The [goal
reporter](#goals-at-a-cursor) joins `dialect.lyr`, the checker, `display.lyr`,
`goals.lyr` and `goals_main.lyr`. No tool links [faces.lyr](faces.lyr) yet, the
[face lattice](faces.md) of the cubical core.

The packaged [CLI entry](executable.lyr) links `dialect.lyr`, the checker sources
above, `display.lyr` and `specialize.lyr`. It reads a single request byte followed
by raw source. A selects the grammar automatically, D forces dependent checking
and T requests checked occurrences. X forces dependent checking and requests the
expanded preview of those occurrences. An LF requests executable specialization.
For workspace builds the first file separator supplies that LF, so the first
source byte is at offset zero. Only this entry prints a rejection as a line of
its own and the expanded preview, so it defines both printers itself. The
renderer and the goal reporter link `display.lyr` without them, which spares each
67 tokens and leaves their images unchanged.

These units sit at the limits of C0. The overload test compiles the
dialect scan, the checker and its own cases as one unit, so the checker
leaves rendering to `display.lyr`. The CLI and editor filters and the
overload test exceed C0's former 81,919 source bytes, so the Linux and Darwin
builders drop indentation and whole-line comments first, which leaves
the image unchanged. `lyren build` filters any larger unit the same way, so
`//editor:render` and `//editor:overloads` build from their workspace
targets. The standalone checker and the specializer still fit as plain
sources.

C0 also stops at 33,097 tokens per unit, and trimming removes none. The
tightest units are the solver's kernel adapter, which joins `arena.lyr`
through `check.lyr` with the `solver*.lyr` files, and the goal reporter.
The [resource report](../../../.x/resources.lyr) also fails a packaged
tool above 32,585 tokens, which bounds the editor's `lsp_render` and the
CLI's `specialize` filter. Count all of them before growing the core. A
curried call such as `level b 0 0` costs fewer tokens than the product
call `level (b, 0, 0)` and compiles to the same image, so the term,
substitution and display helpers take curried inputs. For the same
reason the core writes `: u32` as a result type only where C0 needs
one, on a function that an earlier definition or the function itself
calls (E28). A `: bool` or product result stays written. A record's
tag is read with `tag_of b term`, which costs half the tokens of
`get (b, term)`, about 280 in each unit that joins the core, and one
call: the boundary case of thirteen wraps took 0.23 to 0.24 s instead
of 0.22 s on darwin-01. A byte inside a record, such as the binder marks
at `record + 2`, is still read with `get`. The solver
adapter's prelude tables match bare numerals, since a typed arm such as
`(0 : u32)` costs four more tokens and builds the same image. `next_fact`,
`origin_of`, `print_slice`, `report_error`, `display_type` and
`type_fields` keep one product input, since the editor's renderer and
overload test call them too. The overload test finds a declaration's
value with `lookup` and `bucket` itself, so the core keeps no helper for
it.

S delegates the original source to S0 before checking. Successful checks
return D, followed by TSV for T. Successful specialization returns an S0
program. A dependent error ends the request without a success marker.

The checker accepts a source fragment without an entry point. It checks all
declarations in order and never runs the input. Success is silent. On the
first error the standalone entry writes `E<code>@<offset>\n` and calls
`write 256` to trap. Offsets count bytes from zero in the original input.
The CLI renders the diagnostic with a source location on stderr.
Add `--ai` before `check` for one JSON object per diagnostic.

## Selecting a grammar

Ordinary `lyren check`, `lyren types` and editor snapshots use the same
[token scan](dialect.lyr). The scan skips line comments, escaped
quoted bytes and whitespace. It recognizes a ranked `type`, a `: level`
annotation, `forall (` or `∀ (`. S0 has no `@` or braces, so either one selects
dependent checking at once. S0 has no `nat` or `usage` type either, so
`: nat` and `: usage` count like `: level`. S0 declarations can bind these
names, including forward references. For example, `let level := u32`
keeps `: level` an S0 annotation and a function called `type` can still
take a number. Binding any of `level`, `nat` or `usage` keeps all three
annotations in S0, as in the [contract fragment](../../.x/spec/contracts.lyr)
that defines `usage`.
A ranked annotation such as `: type 0` selects dependent checking even in
mixed input. See [S0 names](../../../tests/dependent/s0_names.lyr).

A later typed clause can belong to either grammar. The scan keeps that
choice open until it has seen the rest of the unit. Literal patterns,
wildcards, untyped arms, strings, commas, semicolons and arithmetic select
S0 in the absence of a stronger marker. A lone `_` is a wildcard even in
`(_ : u32)`. A name such as `_input` is a binder.

For otherwise ambiguous rows, the scanner remembers the first occurrence
of each name. An application before a later declaration selects S0, as
does a first use of `size` or `alloc` as a function. A parameter with that
spelling takes precedence, including in a group like `(next x : u32)`.
The scan compares exact spellings and probes at most 16 slots per name.
It reserves 384 bytes below 512 source bytes and 6,144 bytes otherwise.
It does not resolve scopes. An earlier unrelated binder or a full probe
can hide a forward call. Without a positive S0 marker the dependent
checker resolves the overload or reports an error.

Unmarked fragments keep S0 semantics. Use `--dependent` to check one
explicitly as a dependent fragment. The choice applies to the entire
unit and a rejection ends the check. The two fragments do not combine
S0 arithmetic or execution with dependent terms. A file named
`.config.lyr` uses the manifest reader.

`lyren types` and hover publish occurrences only after every declaration
checks. The [proof example](../../../tests/dependent/proof.lyr) instantiates
a polymorphic identity at `p n`. Changing the index of the witness
[breaks the result](../../../tests/dependent/reject/proof.lyr). A separate
[negative example](../../../tests/dependent/reject/result.lyr) checks the
outer signature even when the body satisfies its local annotation.
Path types, `refl` and `elim` are the only proof [primitives](paths.md).

## Grammar

```text
unit        = declaration*
declaration = "let" name [":" (expr | "level")] ":=" initializer
initializer = expr | "(" alternative+ ")"
alternative = "|" name [atom]
clause      = "|" group+ [":" result] "->" expr
group       = "(" binder+ ":" (expr | "level") ")"
            | "{" binder+ ":" (expr | "level") "}"
binder      = name ["@" quantity]
quantity    = "0" | "1" | name | "(" quantity ")"
expr        = clause [clause] | "forall" group+ "->" expr | equality ["->" expr]
result      = "forall" group+ "->" result | equality
equality    = pipeline ["=" pipeline]
pipeline    = application ("|>" application)*
application = atom argument*
argument    = atom | "{" name ":=" expr "}"
atom        = name | decimal | "true" | "false" | "u32" | "bool"
            | "type" rank | "(" expr ")" | rank | pair | atom "." ("0" | "1")
pair        = "(" [name ":"] expr "," expr ")"
rank        = decimal | name | "max" rank rank | "(" rank ["+" decimal] ")"
name        = [a-z_][a-z0-9_]*
decimal     = [0-9]+
```

Use non-NUL ASCII and `//` comments. `∀` and `→` read as `forall` and `->`.
Keywords and a lone `_` are reserved. Newlines have no grammatical role.
`x |> f a` is `f a x`. Application and pipes associate left, arrows right.
Parenthesize an arrow in a clause result, as in `: (a -> a) -> f`.
Parentheses also group one argument, so `id 1 (type 0) bool` supplies three.
Use `(u + 1)` for a successor and `max u v` for a maximum, as in
`type (max u (v + 1))`. A `: level` alias also accepts a bare `u + 1`.

## Checking rules

- Each name must be in scope before use. Definitions are transparent and
  nonrecursive. A parameter may shadow an earlier definition. Repeating a
  name in one binder sequence or at top level is an error. All names in a
  group share a domain checked before the group enters scope.
- Leading `level` parameters form a prenex schema as in
  [the level rules](../../.x/spec/09-types.md#levels-and-dependent-terms).
  They can be specialized one at a time or aliased. An ordinary Pi cannot
  quantify over levels or return a schema. Levels cannot be passed as
  values. Numerals in level positions denote constants. A numeral checked
  against `nat` keeps its exact value there, as in `let big : nat :=
  4294967296`. Elsewhere it inhabits `u32`, including when nothing is
  expected, so `let n := 7` gives `n : u32`. Use `let zero : level := 0`
  for a named level.
- `type u` inhabits `type (u + 1)`. `u32` and `bool` inhabit `type 0`.
  Pi formation takes the maximum of the domain and codomain levels, the
  same level that `max` writes. A maximum drops a level that the other
  one bounds for every assignment, so `max (u + 1) (max u 1)` is `u + 1`,
  while `max u 1` stays apart from `u`. A successor raises both levels,
  so `(max u v) + 1` is `max (u + 1) (v + 1)`. Conversion checks equality
  of these symbolic maxima. Each maximum is kept as a chain with one
  level per base, the constant first and then the variables in the order
  their binders were opened, so `max v u` and `max u v` print alike as
  `(max u v)` and `max u 1` prints as `(max 1 u)`. Universes are
  non-cumulative, so neither `id 0 (type 0)` nor `id 1 u32` checks.
- Each ordinary argument must inhabit the next domain. The checker
  substitutes it into the codomain and the function body, freshening
  remaining binders and reducing applications exposed by substitution.
  It compares Pi types under a shared fresh variable. Partial applications
  retain the remaining parameters. Result annotations are optional.

For example, the following declarations exercise grouped parameters,
type-valued functions, partial application and a value-dependent domain.

```lyren
let first :=
  | (u : level) (a b : type u) (x : a) (y : b) : a -> x

let select := first 1 (type 0) (type 0) bool

let flag : select u32 := false

let family :=
  | (n : u32) : type 0 -> bool

let use :=
  | (p : u32 -> type 0) (n : u32) (x : p n) : p n -> x

let result : bool := use family 3 flag
```

Replacing the body of `use` with `true` fails. Its declaration must hold
for an arbitrary `p`, even though this call specializes `p` to `family`.

## Theorems with quantifiers

A proposition is a type and its proof a term, so a theorem is a
declaration whose signature quantifies with `forall` and whose clause
binds one input per quantifier and premise. A law of a relation is a
function from its carrier and relation to such a type, a schema over the
levels of both. Applying the law gives the premise or result it states.

```lyren
let symmetric :=
  | (v u : level) (a : type v) (r : a -> a -> type u) : type (max v u) ->
    ∀ (x y : a) -> r x y -> r y x

let transitive :=
  | (v u : level) (a : type v) (r : a -> a -> type u) : type (max v u) ->
    ∀ (x y z : a) -> r x y -> r y z -> r x z

let euclidean :
  ∀ (v u : level) (a : type v) (r : a -> a -> type u) ->
    symmetric v u a r -> transitive v u a r ->
    ∀ (x y z : a) -> r x y -> r x z -> r y z :=
  | (v u : level) (a : type v) (r : a -> a -> type u)
    (sym : symmetric v u a r) (trans : transitive v u a r)
    (x y z : a) (h : r x y) (k : r x z) : r y z ->
    trans y x z (sym x y h) k
```

A use instantiates the quantifiers by application, as `trans y x z`
does. A wrong proof fails where its term stops fitting: E37 at an
argument outside its domain, such as a second `h` where `trans x y x`
needs `r y x`, E38 at a body that proves another proposition, and E32 at
a name that the statement does not bind, as in a proof of reflexivity
from symmetry and transitivity alone. The [deduction cases](../../.x/tests/evidence/relations/deductions.lyr)
check these and apply the laws to implication on `type 0` and to Leibniz
equality on `u32`, deducing `same 2 3` from `same 1 2` and `same 1 3`.
The fragment has no `prop`, so a relation takes its values in `type u`.
Without recursion there is no induction. Each `forall` needs a type.

## Implicit inputs

Braces mark an implicit input, a level or a type, as in the
[motivating example](../../.x/spec/11-levels.md) of universe schemas:

```lyren
let id :=
  | {u : level} {a : type u} (x : a) : a -> x

let small := id nat

let larger := id (type 0)
```

A positional argument fills the first explicit input. The checker infers
that argument once, at that input's multiplier, and reads each implicit
input before it off the argument's type. If the explicit domain is the
implicit `a`, then `a` is that type. If the domain is `type u`, then `u`
is the level of that type. A function type is read through its domain,
then through a codomain that is the same at every input, so `(f : a -> b)`
fixes both. A domain `path x y` fixes its carrier and both endpoints. A
level `u` in the domain of an implicit `{a : type u}` is the sort of `a`'s
value: one above the level of a universe, zero for a primitive type, the
level that a type variable or an applied family has, as `v` for
`t : type v`, and for a function type the maximum of both sides, its input
bound to its domain. So `small` fixes `a` as `type 0` and `u` as 1, and
`larger` fixes `a` as `type 1` and `u` as 2. Each use instantiates the
schema afresh.

A filled type must inhabit its domain (E37). The argument is then checked
against the filled domain (E37). An implicit input that no rule
determines is never guessed: the argument reports E36. The filled values
become ordinary arguments of the call, so the kernel rechecks them with
the call's other inputs. A level can no longer be passed positionally to
an implicit `{u : level}`. Write `(u : level)` for that.

A first-class use of such a function where an explicit function type is
expected, as in `let on_nat : ∀ (x : nat) -> nat := id` or as an
argument, reads its implicit inputs off that type's domain in the same
way. Without an expected function type it keeps its schema. Conversely, a
clause checked against an implicit input that it does not bind takes the
input from the expected type under the signature's name, so
`let pick : ∀ {a : type 0} -> ∀ (x : a) -> a := | (x : a) -> x`
checks. The leading level binders of a signature form a schema, as those
of a clause do, so the chapter's `id` can be declared as
`∀ {u : level} -> ∀ {a : type u} -> ∀ (x : a) -> a` with
the clause `| (x : a) -> x`. Schemas convert binder by binder.

[Eligible signature names](../../.x/spec/10-elaboration.md#which-names-can-be-omitted)
abbreviate level binders. While a declaration's signature checks, a
one-letter name `a` to `z` in a level that no local or global binds
becomes a level parameter at its first occurrence, so
`∀ {a : type u} -> ∀ (x : a) -> a` declares the same schema as
`∀ {u : level} -> ∀ {a : type u} -> ∀ (x : a) -> a`. Such
names become implicit level binders after the written leading ones, in
the order of their first occurrence, and later occurrences share them.
A binder of the signature reserves its name, so a level inserted for that
name, even in the binder's own domain, was a forward reference (E32
there). A longer name stays unbound, a known binding of another kind is
not reinterpreted (E34) and an inserted level cannot also be a type
(E34). The word at 65600 holds the chain of inserted levels, which ends
at 1, and zero there means no signature.

The typed inputs of a clause are a handwritten signature too, so a
declaration given by one clause inserts the levels of its inputs in the
same way: `let pick := | {a : type u} (x : a) : a -> x` has the interface
`∀ {u : level} -> ∀ {a : type u} -> ∀ (x : a) -> a`, and
its value takes `u` as a leading implicit level. The chain is paused
while the clause's body checks, since a body is no signature, so
`| (n : u32) -> type v` still reports E32 at `v`. The levels that the
inputs inserted are locals of the result and the body, as in
`| {a : type u} (x : a) : type u -> a`. A typed result, a pair of
clauses and a clause inside an expression insert no levels yet, and
neither does a free type name such as `a` in `a -> a`. Bare `type`
without a level, generalization and constraints between unknown levels
are not supported.

A [named argument](../../.x/spec/10-elaboration.md#binding-update-and-equality)
such as `keep {u := 2} 3` or `id {u := 1} {a := type 0} nat` fills the
next input instead. That input must be implicit and carry the same name,
else E36. A level is read as written, and a type is checked against the
input's domain (E37). The label's fact is that domain. A named argument
may also skip one implicit level `u` when the named input follows it and
has the domain `type u`: in `id {a := nat} 42`, `u` is the level of
`nat`'s type and `nat` then fills `a`. A named argument only follows a
function, so `{a := u32}` alone is a syntax error (E31).

## Usage annotations

The [next-dialect notation](../../.x/spec/04-typed-clauses.md#usage-annotations)
writes a usage after each binder name, in clause inputs and in `forall`
domains. Braces mark implicit binders. The prelude supplies `nat` and
`usage` in `type 0` after every lexical and global name.

```lyren
let ignore := | (n @ 0 : nat) -> 7

let forward := | (k @ 0 : nat) -> ignore k

let shared :=
  | {q : usage} (f : ∀ (v @ q : nat) -> nat) (x @ q : nat) -> f x
```

- In `(x @ 1 y : nat)` only `x` has a usage. A missing quantity, a second
  `@`, any other literal and the superseded prefix `(0 x : nat)` are
  syntax errors (E31).
- A name after `@` resolves before its own binder and must be an earlier
  `usage` parameter. An unknown or later name reports E32, any other kind
  E48. Level binders take no usage.
- The checker multiplies each use of a local by its position: zero in
  types and in arguments to an `@ 0` input, unchanged for `@ 1`, `q` for
  `@ q` and unrestricted elsewhere. An `@ 0` input then needs no use, an
  `@ 1` input exactly one and an `@ q` input exactly one use at `q`.
  Otherwise E49 names the binder. Products other than `q` times `q` are
  unrestricted, which only rejects more programs.
- The usage and braces belong to the binder key. Substitution keeps them
  and conversion compares them, so a function that reads its input cannot
  stand in for `∀ (v @ 0 : nat) -> u32`.
- A positional argument fills only explicit inputs. No argument type
  determines an implicit usage parameter, so a call through one reports
  E36, see [implicit inputs](#implicit-inputs). Clauses split only at an
  explicit input whose shared prefix agrees in usage and braces (E41).
- After its body checks, an unannotated clause input without runtime
  demand is inferred as zero, for implicit inputs too. Bit 1 of byte two
  of its key records that. A call through this binder supplies the
  argument at multiplier zero, so a zero also flows through a chain of
  unannotated functions. A function parameter or a declared signature
  publishes its own binders, which stay unrestricted. A common input of
  two clauses keeps an inferred zero only if both clauses infer it.
  Conversion and the kernel ignore the bit, so a function with an
  inferred zero still fits an unannotated function type.
- Request X prints the same facts as T and adds `@ 0` after the name of
  each input with an inferred zero, as the expanded preview. T, hover and
  diagnostics show only written usages.

Any other unannotated input stays unrestricted. This fragment does not
infer linear or shared usage, erase arguments, check runtime resources or
recheck usage in the kernel. See the
[acceptance replay](../../../tests/compiler/evidence/README.md#usage-annotations).

## Static selection

See the [typed clauses example](../../.x/spec/04-typed-clauses.md#checked-subset).
Parenthesize an anonymous clause expression used as an argument. Both
arms have fresh scopes. The checker can carry alternatives through a
common prefix of a call, but every value use must resolve uniquely.
Only input types participate. The result is checked after selection.

Syntax tag 27 groups one or two clauses. A checked set pairs a value
(tag 28, two checked entries) with its type (tag 29, two signatures and
the number of shared inputs remaining). On a parsed name, the second
field holds the type. The third holds the name hash on a declaration and
the normal value on a use. The global table keeps both alternatives.
A selected occurrence keeps the full ordinary function and its signature.
Application uses `apply` and `instance` as usual.
Specialization can consume the resulting normal term without inspecting
an overload set or generating a type test.

## Goals at a cursor

An editor can ask what the checker knows at a cursor: the binders in
scope and the type it expects there. In the [proof example](../../../tests/dependent/proof.lyr)
a cursor on `witness` in `identity (p n) witness` has the hypotheses
`p : (u32) -> type 0`, `n : u32` and `witness : (p n)`. Its goal is
`(p n)`, the domain of `identity` instantiated at `p n`.

Build the reporter like the CLI filter. Join `dialect.lyr`, the checker
sources, `display.lyr`, `goals.lyr` and `goals_main.lyr` with one LF between
files, drop indentation and whole-line comments with
[bind_input.lyr](../../build/native/bind_input.lyr) and compile with C0. Its
input is the cursor as a little-endian u32 byte offset, then the source.
It selects the grammar as `lyren check` does, checks a dependent unit without
running it and writes one line of JSON. The line is wrapped here.

```json
{"status":"checked","cursor":174,
 "name":{"start":174,"text":"witness","type":"(p n)"},
 "context":{"kind":"name","start":174,"name":"witness","type":"(p n)",
  "hypotheses":[{"names":["p"],"type":"(u32) -> type 0"},
   {"names":["n"],"type":"u32"},{"names":["witness"],"type":"(p n)"}],
  "goal":"(p n)"}}
```

- `status` is `checked` once every declaration and the kernel's recheck
  pass and `rejected` after an error. Source that the grammar scan gives
  to S0 has no goals and reports `s0`. An `error` carries the code and
  byte offset, and for a mismatch the expected type and the type found.
- `name` is the checked name whose spelling contains the cursor or ends
  at it, with the type the checker gave it, as in hover.
- `context` comes from the checker itself. While it checks, `check.lyr`
  keeps the binder or term checked in context that starts last at or
  before the cursor, the scope it was checked in and the type expected
  there. In a declaration's header the declaration name stands in. `kind`
  is `declaration`, `binder`, `name` or `term`, and `start` is the offset.
- `hypotheses` lists that scope, outermost first. Binders checked against
  one shared domain share a line, as in `a b : type u`. A written usage
  stays with its name, as in `n @ 0`. An inner binder with the same
  spelling marks the outer one with `✝`, since source can no longer name it.
  Inside a signature the list leaves out the levels inserted for its
  [eligible names](#implicit-inputs), which only the checked type shows.
- `goal` is the expected type. A call head or an annotation that the
  checker synthesizes has none. At a binder it is the function type that
  the clause must still have from that binder on, as before an
  introduction, and in a declaration header it is the written signature.
  Without a signature neither has a goal. In the proof example's
  `identity`, the binder `x` has the hypothesis `t : type 0` and the goal
  `(t) -> t`.

After a rejection the context is the state the checker reached before
the error, which can lie before the cursor. It stays local to that
revision and never justifies a proof. The source limit is the checker's
65,535 bytes. A request shorter than four bytes or a cursor past the
source traps before any output.

The arena keeps where nodes start but not where they end. A cursor in
whitespace or on a closing parenthesis therefore reports the nearest node
to its left. A declaration's header starts at its `let`: the reporter
looks back from the name over spacing for the keyword, so a cursor on
`let` belongs to the declaration that it starts. A comment between `let`
and the name hides the keyword, and the header then starts at the name.
The 16 bytes from 65604 hold the probe: the cursor, then the node, scope
and expected type. Only the reporter sets the cursor and reads the slot. Elsewhere the cursor is zero, which no syntax node starts at, or
bytes of a request already consumed, and nothing reads what the probe
writes there.

### Skipping rejected declarations

A declaration rejected before the cursor's one would leave the cursor
without a context, so the reporter skips it, as Lean goes on to the next
command after a failed one. It finds declarations lexically: each starts
with `let` at the start of a line, and a rejected one ends where the next
one starts. The reporter replaces that declaration's bytes, except line
feeds, with spaces, clears the registers, the global buckets and the
probe as the solver bridge does, and checks again up to the end of the
cursor's declaration. Offsets and lines stay where they were.

```lyren
let a : type 0 := 7

let b := | (x : u32) : u32 -> x
```

On the last `x` the first check stops at `7` with E38. The second check
runs without `a` and reaches `x`:

```json
{"status":"rejected","cursor":51,"error":{"code":38,"offset":18},
 "recovery":{"skipped":[{"start":0,"code":38,"offset":18}]},
 "name":{"start":51,"text":"x","type":"u32"},
 "context":{"kind":"name","start":51,"name":"x","type":"u32",
  "hypotheses":[{"names":["x"],"type":"u32"}],"goal":"u32"}}
```

- `status` and `error` still describe the whole unit. The first check's
  types went with its arena, so after a skip the error keeps only its
  code and offset. The unit stays rejected, so nothing it skipped can
  justify a proof.
- `recovery.skipped` lists each skipped declaration's `let` offset with
  the code and offset that stopped its check. A skipped declaration is
  out of scope below it, so a use of its name skips that declaration too
  (E32). If the last check also stopped, `recovery.error` carries its
  error with types, and `name` and `context` are its partial state.
- Every check runs before the first byte of output. A trap, such as the
  checker's fuel, leaves no partial reply.

Recovery keeps the last check's state and stops when

- the error lies in the cursor's own declaration or after it,
- the check already reached the cursor's declaration, as when the kernel
  rejects a unit after a complete pass,
- a skip would not lie past the previous one,
- the arena is full, since it would fill again,
- eight declarations are skipped, or
- the next check could take the bytes read past 98,304. A rejected check
  counts up to where it stopped and the next one up to the end of the
  cursor's declaration. Past the source limit the first check stops at
  65,535, so nothing is checked again.

A local `let` at the start of a line also counts as a declaration's
start, so a check after a skip can end inside the declaration that holds
it. Its context is then the partial state before that point, and
`recovery.error` says where the check stopped.

On darwin-01 a unit of 63,913 bytes, a rejected first line and 2,500
declarations after it takes 0.47 s natively with one skip. With a valid
first line it takes 0.46 s. The 98,304-byte bound limits a request to one
and a half times the source limit. Without it, eight rejected
declarations at the end of a 64 KB unit ran out of fuel after 1.3 s.
[Suite 37](../../../tests/compiler/evidence/README.md#goals-at-a-cursor)
replays the cases.

## Diagnostics and tests

Rechecking begins only after source checks succeed. The kernel visits
definitions in source order, including unused ones. It checks each
signature and derives the value's type without looking up source names.
For a source application that reduces a lambda, the root substitution
retains the lambda, argument and result entry. Each result entry holds
the local context and identifies the call that produced it. Even two
calls returning the same value must keep their own evidence.
The kernel checks the body with a fresh parameter before
substituting the argument. For example, a constant function could erase
an invalid application. Consecutive calls under the same binders share
a reconstructed scope. If they also apply the same lambda, the kernel
checks its body once.

Each argument must still satisfy its domain. The kernel repeats the
substitution and compares the result with the retained value. It checks
that value against its recorded type even when a later call discards it.

A numeral checked against `nat` is a copy whose second field holds that
type. The kernel derives `nat` for such a numeral, since every numeral
denotes a natural number, and `u32` for any other numeral that fits.
Neither the mark nor its absence can make a numeral fit a type it does
not inhabit.

It uses the remaining arena as scratch and releases those records before
the editor or specializer reads the result. Invalid evidence reports E38
at the definition name. Exhausting the arena or depth budget reports E39.
Either failure suppresses all occurrences and generated code. See the
[mutation tests](../../../tests/compiler/evidence/#rechecking-closed-evidence)
for the limits of this check.

| Code | Meaning |
| --- | --- |
| 30 | Invalid byte, punctuation or decimal overflow |
| 31 | Unexpected token or end of input |
| 32 | Unknown name |
| 33 | Duplicate declaration or parameter |
| 34 | Invalid level, misplaced level binder or escaping schema |
| 35 | Expected a type |
| 36 | Argument supplied to a non-function, an implicit input or path level that the argument leaves open, `path` without an endpoint, `elim` without a motive or a pair component whose type has no known universe |
| 37 | Argument, method or pair component type mismatch, or a projection of no pair |
| 38 | Declared type or result mismatch, or `refl` where no path type is expected |
| 39 | Source, arena or recursion depth limit |
| 40 | Overlapping variable clauses |
| 41 | First unequal domains lack disjoint primitive heads |
| 42 | Missing input or expected function domain for selection |
| 43 | Input type matches neither candidate |
| 44 | Different numbers of declared inputs |
| 48 | Usage annotation names no earlier usage parameter, or annotates a level |
| 49 | Body does not use an input as its written usage requires |
| 58 | A payload mentions its sum outside a strictly positive place |

The [native CLI tests](../../build/tests/diagnostics.lyr) check the four
[examples](../../../tests/dependent/) and reject 17 invalid terms in
both human and JSON modes. They cover specialization, variable capture,
types returned by functions, symbolic universes and numeric levels beyond
a machine word. The [packaged checker tests](../../build/tests/check.lyr)
also exercise ordinary checks, native packages and incremental LSP edits.
The [level replay](../../../tests/compiler/levels/README.md) checks each
[level case](../../.x/tests/types/levels/README.md) that this fragment
can state: the scenarios of chapter 11 and the cases next to them.

The maximum source size is 65,535 bytes. The 964,096-byte arena holds up to
44,719 records after the header, the source buffer, the word of a signature's
inserted levels and the 16-byte [goal probe](#goals-at-a-cursor), followed by
1,024 buckets for global names. Hash collisions compare the full spelling.
Display uses ellipses for large terms, long names and long numerals.
Conversion retains the full values. Parsing, checking and conversion share
a depth guard of 40 nested operations. A `u32` literal must fit 32 bits.
Neither `nat` literals nor universe levels have a fixed ceiling. Offsets below one billion are
immediate. Larger offsets use base 10^9 limbs in the same bounded arena.
Normalization can consume substantial space, and native programs also
have an instruction budget. Substitution leaves an application or binder
as it is when no binding can occur in it, since a key is allocated before
every term that contains it. Opening `a -> a` with a fresh key therefore
keeps a shared `a`. A substitution that reaches the variable still copies
each use, and the kernel reconstructs the type of a shared term at each
use. When `wrap a = a -> a` is applied through `twice`, the work doubles
with each application: thirteen check in 0.22 s on darwin-01 and
fourteen exhaust the arena (E39). The
[level replay](../../../tests/compiler/levels/README.md) pins both.

This fragment requires written universe levels, apart from the one-letter
level names that a signature or a declaration's clause inputs leave
unbound. It omits bare `type` inference, usage inference beyond zero, eta
conversion, local lets, patterns, tactics, recursive functions, arithmetic
on values and code generation.
