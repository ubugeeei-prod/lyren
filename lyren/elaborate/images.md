# Images

An image holds a header, the source and 20-byte node records. The source
and nodes load at their addresses in the parser's arena. [tree.lyr](tree.lyr)
checks the header against the parser's first 37 kind codes, including
rows of several effects and character literals.
The root must name a record and the end must fall on a record boundary.
A wrong kind code, a misaligned offset or a short read of the source or
records gives an unsupported tree.

[tree_image.lyr](tree_image.lyr) writes an image again for the two filters that change a
tree: the [run filter](../interpret/stages.md) with the values of a build, and `next_coda`
with [code in its place](../coda/splices/README.md).

The parse filter also writes facts that need no type into the node
records, so each is computed once and its code takes no room in the
readers: the code of the prelude word that a name spells, how many bits
the value of a numeral has, and whether a negated one is a power of two,
as `node_fact` in [arena.lyr](../syntax/arena.lyr) describes. The facts on
the clauses of a [destructor](declarations.md#destructors) or a function
that owns its input, the constructor applications and the calls that take
each owner let the checker verify cleanup against resolved declarations.
On a local binding, `cleanup_value` protects a whole record until a
[later discard](owned_paths.md#discarding-a-named-owner). This duty
starts after initialization and ends with the move into the checked
destructor call. The same fact on an application marks a construction.
The `cleanup_partial` binding has the same duty but can lose a field if
the [checker](field_moves.lyr) proves that the destructor can run without
it. The [evaluator](../interpret/locals.lyr) keeps the resource live and
the [generator](../generate/owners.md#who-drops-it) guards its storage.
For a fresh mutable record, `cleanup_mutable` marks the outer application.
[initial_value](places.lyr) must resolve and unwrap the prelude `mut`.
Only the inner constructor has `cleanup_value` and needs a destination.
When a branch transfers the record to a local with a deferred field
call, `cleanup_field` on that binding disarms the whole-record duty.
A marked call, sequence or match carries the cleanup. Its first projection
identifies the owner, even inside a local initializer or a guard.
The checker keeps the projections of all arms live until cleanup, including
on cancellation. See [moving a field](owned_paths.md#moving-a-field).

A [published projection](owned_paths.md#published-field-moves) sets
`move_grant` on the defining tuple and each granted field ascription.
The resolved path identifies a field even if a client renames the type.
The linker removes the metadata from the root. Only a selected product
has the same fact on its linked declaration so [the splitter](../coda/split/ownership.lyr)
can recover its private name. On a bad promise the linker keeps the
selection with `invalid_grant` at the offending source span so the group
check can reject the provider before any client uses it.

The `cleanup_factory` fact on a function's clauses marks an owning
result, including a [returned input](owned_paths.md#return-and-branch).
The input's duty passes to the result only on a successful return.
A match on the preceding calls has a marked failure arm for the caller's
`drop`. The checker and generator skip this arm when the error type is
`never`. Two facts on `tree_try` distinguish the unconditional re-raise
of the payload in this arm (`cleanup_failure`) and a generated `?` on a
[delayed result](results.md#delayed-cleanup) (`cleanup_result`). Only
these restore the individual failure types of an implicit `attempt`.
A separate fact marks calls before a deferred transfer, which
must reach the registration. See [owned_inputs.lyr](owned_inputs.lyr).
For a direct non-resuming operation, `cleanup_exit` marks the application
outside the cleanup and its `scope_works`. The checker verifies the callee
and the absence of a failure from that work. The parse filter uses the
same shape for a tail `next state` behind an implicit local destructor
or a written [defer](../.x/tests/ownership/places/iteration_cleanups.lyr).
The prefix and `state` remain protected, so a failed state expression
also runs the destructor. Only the jump is outside the cleanup. A
declared function named `next` stays inside like any ordinary call.

For a tail match whose arms all jump, the match gives the next state.
When some arms return a value, the protected match gives `ok value`
or `err state`. A second match after the destructor returns the value
or jumps. The tag is private to the rewrite. A failure evaluating either
payload still unwinds through the cleanup. The checker tells the generator
the type under each synthetic constructor, including its other payload.
See `loop_owned_choice` and `loop_owned_branches` in
[the clause programs](../../tests/compiler/coda/next/clause_programs.txt).

In a complete tree the filter also gives each clause under a signature what it leaves
out: a name alone in place of an input gets the type of that input as its
child, and a clause without a result gets a result node with an empty
span. Both point at the types in the signature, so `input_type` of
arena.lyr and the slot after the inputs answer as if the clause had written
them, and only the checker asks `writes_result` of tree.lyr. A pipeline
`x |> f a` becomes the call `f a x` there, so no reader needs a rule for it
but the order: its detail says that `x` runs first, and `piped_input` of
arena.lyr gives that input. For a prelude or declared name behind ordinary
parentheses, the call points directly at the name. Thus `(u32) x` and
`x |> (u32)` do the same
[conversion](../../tests/elaboration/rules/numbers/grouped_conversions.lyr)
as `u32 x`. In `x |> (f a)` the callee is a call, so the group stays.
A possible local binding also keeps the group. On the first such lookup
the [parser](callee_locals.lyr) indexes declarations and potential
bindings in the retired token rows. It reads spans and children from
the current tree. A projection pipeline appends one binding whose name
is the unnumbered dot at the start of the path. When the index already
covers every earlier row, it can skip that batch and keep its answers.
Only a single dot can match that name, so such a query always scans the
whole arena. The [projection test](../build/tests/diagnostic_limits.lyr)
exercises 2,048 such pipelines inside grouped calls.
While both lists have nondecreasing end offsets and no span is
reversed, it can skip declarations ending before the name and
bindings ending outside its declaration. It still checks both ends
of every candidate. Otherwise it scans both lists in arena order.
With at least 32 candidate bindings, the parser remembers up to 256
local and nonlocal answers in the same declaration. It probes at most
eight slots before repeating the lookup. The low bit of each aligned name
address records whether the group stays.
A hit must match both source bytes and normalization number. Indexing
appended nodes discards the answers. Splitting `(x y : T)` replaces the
application `x y` under the ascription with `y`. It discards positive
answers for the former and negative ones for the latter. A numbered
binding can match other spellings, so this checks every answer. For
an unnumbered binding only its eight probe slots can match. The
[shared inputs test](../build/tests/diagnostic_limits.lyr) checks a
sequence of 2,048 splits and a newly shadowed callee.
A plain pattern or a type attached to a name preserves the
binding names and the answers. The [sequence test](../build/tests/diagnostic_limits.lyr)
calls the same grouped function in 4,096 consecutive local bindings.
After four misses with at least 128 candidates, the parser can use
the gap between the two lists for 1,024 bucket heads and up to two
links per candidate. It indexes both spelling and normalization number
and rechecks every hit. It retains the scan if the gap is too small
or a binding has an invalid span. For each declaration, the parser hashes
at most as many bytes of binding names as the length of that declaration.
Ordinary names occupy disjoint spans. Repeated generated spans can exceed
this budget, in which case the scan still applies. Splitting shared inputs also discards
the index. It expires before either list can grow.

The [unit limits test](../build/tests/limits.lyr) puts 1,024 bindings
and 8,192 grouped calls in one declaration and shadows the callee
in another, including with different spellings of the same name.
It also alternates two names with equal hashes after 2,048 bindings
and reverses which name is local in the next declaration.
Another case cycles through 512 names eight times after 2,048 bindings.
Three names have the same 64-byte ends and differ only in the middle byte.
Only one is local.

After four lookups the parser also indexes the unit list. A plain name
has a link by spelling and, if numbered, another by normalization
number. These cover both ways that names [compare equal](names_alike.lyr).
Every hit still checks the module and the actual names. Other patterns
and any suffix beyond the 8,192 links are searched directly.
The limits test runs 10,240 grouped calls after 960 bindings with
both an ASCII name and two spellings of `é`.
When a closure was already
consumed, the diagnostic points at the whole stage, even with a declaration
of the same name. See
[INF.PIPE.083 and .095](../.x/tests/inference/pipelines/order.lyr).
An operator in parentheses, as `(_ + _)`,
becomes the clause that it stands for, and a call of it with both inputs the
infix expression, see [operators.md](operators.md). `comptime e` becomes a
group that `stage_mark` of arena.lyr tells apart, see
[values at build time](stages.md). This comes before the facts and the links.
Clauses under a signature that a pattern or a guard chooses among become one
clause whose body is a match, see [arms.lyr](arms.lyr), so no reader has a rule
for them either. A `let` that takes a value apart stays an element of its sequence, and
[openings.lyr](openings.lyr) checks it there, see the
[rule](rules.md#bindings-of-a-pattern).
[integers.lyr](../syntax/integers.lyr) counts the bits, for the editor's
hover too, and the checker compares them with the width of the type. An
image starts with `LTI7`. Reject `LTI6` even though its records have the same
layout, because its header carried 35 kind codes and placed the words two
bytes earlier. `LTI5` grouped
[equality](../.x/spec/02-language.md#equality-and-comparison-precedence)
below pipelines and logical connectives. The [19-bit span end](names.md) lets a unit hold
524,287 bytes without moving the node records or reducing the 16,383 available
name numbers. Readers reject earlier images, including `LTI4`, where the low
bit of the number occupied the new end bit. Rebuild readers and writers together.
A syntax limit makes the parse filter print only `L<reason>@<offset>`
and trap.
Both filters move the image one byte per call: the 54,776-byte unit
below has a 391,370-byte image, which took 0.21 s of user time to write
and 0.13 s to read and check. The [code generator](../generate/) loads
the same images.

For [vec cleanup](owned_paths.md#vec-elements), `cleanup_vec`
on an application requires the prelude operation. On a zero-width
selection label it means the generated `pop`. The two arms of every
generated match have strictly increasing starts, as checked by
[guards.lyr](guards.lyr). For [owners in holders](owned_paths.md#return-and-branch),
`cleanup_holder` marks an application of `fail`, `some`, `ok`, `err`, `inl`, `inr`
or `future` around a nominal owner. The checker requires the head to
resolve to the prelude without local or module shadowing.
The `nominal_prefix` fact on a sequence retains the ordinary transfer
checks and permits suspension while the caller still owns its input.

## Checked imports

During a separate check, a provider can give several clients its
[checked schemes](imported_types.lyr). A function such as
`let {pub} step := | x -> increment x` gets its type from its own imports.
If `increment` takes and gives a `u32`, an importer expecting a `bool` gets
a type error at its call. A bare identity such as `let {pub} echo := | x -> x`
has one type parameter. Each use instantiates that parameter afresh.

The table covers named inputs and results of fixed integer, boolean and
unit types, including `ref` and `mut` loans of those types with no named
region. Each arrow carries its own closed effect mask. For example,
`let {pub} step := | x y -> increment (x + y)` preserves both arguments.
Calling a function that logs from a pure client still reports the effect.
A type shaped like `a -> a` alone cannot rule out a copy requirement.
Functions with such constraints, named regions, failures, named effects
or other types keep their ordinary check.

The parser and scope checker still see all selected declarations. The
driver keeps schemes only during this check, after the provider has
passed settlement. It starts with an empty table on the next invocation.
A check that evaluates a `comptime` call keeps the selected bodies for
evaluation. Running or compiling a program still requires the solutions
and marks of those bodies.

Request `S` of `lsp_check` takes a prefix length, the byte length of the
import table, the table and a tree. Each record gives a start, an exclusive
end and the byte length of one provider's schemes, followed by those schemes.
The [driver](../cli/stages.lyr) takes the ranges from the
[splitter](../coda/split/README.md#what-another-module-gets). They must be
ordered, disjoint and inside the generated prefix. An empty table is valid.

After the usual checked image, the reply carries the new schemes and their
total byte length. Each scheme starts with a header, a name length and the
UTF-8 name. The low half of the header gives the result type and the
high half counts the input words following the name in call order.
The low half of each input word gives the input type and the high half
gives that arrow's effects. A type uses the scalar kind in its low byte
and zero, `type_ref` or `type_mut` in its high byte. The parameter kind
with no input words represents the generic identity.
All words and lengths are little-endian u32. The driver removes the trailer
before settlement. Only declarations from the provider itself can be exported.
