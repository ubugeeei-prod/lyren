# Lyren code generation

Translates a complete Lyren unit from [lyren/syntax/](../syntax/) to S0 source
for C0, B0, and native backends. Covers the [placement
fragment](../.x/spec/25-placement.md): recursive sums, constructors, typed recursive
functions, local bindings, 1–128-bit integers, `bool`, unit, providers as values,
preallocated providers, and [first-class
handlers](../.x/spec/28-computation.md#handler-values) (`alloc p`, `attempt`, `with h
(e)`, `let _ := with h;`, plus legacy `alloc.in p e` used in
[placement.jsonl](../.x/tests/placement.jsonl)). Requests payload slots in evaluation
order and unwinds on failure. The generator resolves declarations itself.
Its [requirements for recursion](#recursive-calls) differ from those of the
[checker](../elaborate/recursion.md#without-a-signature).

- **Linear values and destructors.** [duties.lyr](../elaborate/duties.lyr) enforces
  single use of `linear` values (same representation as their payload); a [`linear x`
  pattern](openings.lyr) binds the operand without reading tags or fields, and
  [as a part](linear_parts.lyr) of a product it reads as `x`. [Local
  destructors](../elaborate/declarations.md#destructors) already appear as cleanup-scope
  `drop` calls; before transfers, [matches.lyr](matches.lyr) lowers guarding matches
  (only the success arm runs when error is `never`).
  [drop_before_call.lyr](../../tests/compiler/placement/values/drop_before_call.lyr)
  tests releasing record fields when a read fails.

## Integer lanes

[Lane lowering](lanes.lyr) uses packed [array blocks](arrays.md) for the byte
orders of [chapter 35](../.x/spec/35-abi.md#byte-order-of-lanes). A load copies
the range once. The checker supplies the integer form on the member name even
when a later use determines it. Little endian keeps the block and big endian
reverses each group in the owned copy. Four `u32` lanes still cross the SHA
interface as four words. The [memory cases](../.x/tests/evaluation/lanes/memory.lyr)
exercise both orders, signed reads, integer equality and floating bit patterns.

## Filter architecture and pipeline

Generation runs in four filters (fitting C0 limits) over the parse filter's tree image:
`collect` ([collect.files](collect.files)) writes a declaration table (`LTD6`).
`next_load` ([load.files](load.files)) reads the request letter, image + table
(+ optional `settle` `E` answers), checks them and passes its tables on
([state.lyr](state.lyr), no format to keep). `next_generate`
([generate.files](generate.files)) restores them, lowers the functions and passes the
tables on again. `next_finish` ([finish.files](finish.files)) adds the entry, the helpers
and all else that follows from the tables, and writes the S0. Each passes on a refusal in
front of it and ends with 1 too, so the pages here say `next_generate` for all three
([adding a file](../elaborate/README.md#add-a-file)). Sequential bootstrap builds
`next_module` first, lowering [hex.lyr](../std/num/words/hex.lyr),
[indices/words.lyr](indices/words.lyr), [scalars/binary.lyr](scalars/binary.lyr),
[ownership](scalars/ownership.lyr) and [shape layout](scalars/shapes.lyr)
for all four filters and
[phases/phases.lyr](phases/phases.lyr) for `generate` (kept first so their imports
precede S0 declarations). The Full classifier distinguishes order, logic, bit
joins, shifts and arithmetic. The [mixed operator
test](../../tests/compiler/placement/values/bit_branches.lyr) uses all five.
Equality remains a proposition. A shift only takes its value type from the
left operand, and division does not wrap.

[Ownership](scalars/ownership.lyr) reads just the type code. A string owns
its contents directly. Products and closures carry a mark when one of
their parts owns storage. A slot can own a sum or a box. Keep these
tests together so the four filters agree on what a call can borrow. See
[the closure case](../../tests/compiler/placement/values/closure_owner.lyr) and
[the escaping box](../../tests/compiler/placement/values/owners_held_escape.lyr).
[Products](products.lyr) still needs the arena to read individual parts.

An optional `M` before the request letter selects the Apple silicon profile.
The CLI sends `MP` for a generated Mac program, and `NP` for one for Windows, whose
questions about a terminal have the answer `none`. An `F` stands there for a module of
WebAssembly, as in `FC`, whose [references have four
bytes](../elaborate/layouts.md#layouts-of-a-webassembly-module). Tests can use `MV` and `Mv` to
exercise the guaranteed SHA-256 feature, and `V` and `v` for the portable path.
See [processor evidence](../elaborate/features.md). A `T` in front of both, as in `TMP`,
makes a program that [tells which clauses ran](covered.lyr), for
[branch coverage](../test/coverage.md#how-it-works) of a suite that Coda refuses.

[Shift scales and low masks](scalars/masks.lyr) enter through [parts.files](parts.files).
A word has only low bits set exactly when it shares no bits with its wrapping
successor. The [mask test](../../tests/compiler/placement/values/bit_masks.lyr)
covers both endpoints, a sparse mask and a dynamic operand. The writer handles
an all-ones mask before taking any remainder, since its successor is zero.

The Full word reader scans decimal and hexadecimal
literals within the syntax arena. It reports overflow at the first digit that cannot
fit. [names.lyr](names.lyr) converts arena offsets to source positions and asks the
syntax reader to decode characters. See the [word boundary
test](../../tests/compiler/placement/values/int_boundary.lyr).
[Wide numerals](wide.lyr) reuse the Full reader up to the first carry. The
[remaining digits](../../tests/compiler/placement/values/int_resume.lyr)
start with the digit that caused the carry, using the same radix. The S0
adapter still owns the multiword registers and step counter.

The Full reader also checks the cached integer's extension against the requested
width. This covers the [partial byte and sign bit](../../tests/compiler/placement/values/int_extra_width.lyr)
as well as the [internal width of exact integers](exact.lyr). A `fin` still
checks its low word against the bound before requiring all higher bits to be zero.

The lists of all parts of the generator use `--used` to keep shared helpers that their
entry points reach. That of `next_generate` has the line `--called` too, see
[limits.md](limits.md#room-for-the-generator-itself). What the generator finds out once
from the tables, before it lowers the first function, can go into [load.lyr](load.lyr). Text that needs
no expression of the source goes behind [finish.lyr](finish.lyr). A new source needs a
line in [parts.files](parts.files), which `next_generate` and `next_finish` share.
C0 counts instructions before dropping unused functions. After a change to a list, run
`./x room` and compare the `c0_wide` images with and without `--used`. The images should
be identical.
See [the room check](../coda/README.md#room-for-next_coda).

- **Shared ([shared.files](shared.files)):** parser arena, tree loader,
  [arena.lyr](arena.lyr), [registers.lyr](registers.lyr), [names.lyr](names.lyr),
  [declarations.lyr](declarations.lyr), [written_types.lyr](written_types.lyr),
  [rows.lyr](rows.lyr), [applied.lyr](applied.lyr), [kinds.lyr](kinds.lyr),
  [products.lyr](products.lyr), [labels.lyr](labels.lyr), [targets.lyr](targets.lyr),
  [composed.lyr](composed.lyr), [indices.lyr](indices.lyr),
  [own_lengths.lyr](own_lengths.lyr), [usages.lyr](usages.lyr),
  [erased_proofs.lyr](../syntax/erased_proofs.lyr), [letters.lyr](letters.lyr),
  [named_products.lyr](named_products.lyr), [report.lyr](report.lyr).
- **Collect only:** [text.lyr](../syntax/text.lyr),
  [fragments.lyr](../syntax/fragments.lyr), [literals.lyr](literals.lyr),
  [sums.lyr](sums.lyr) ([sums.md](sums.md)), [reach.lyr](reach.lyr),
  [collect.lyr](collect.lyr), [signed_sets.lyr](signed_sets.lyr),
  [asked.lyr](asked.lyr), [lock_types.lyr](lock_types.lyr).
- **Load only:** [linear_parts.lyr](linear_parts.lyr), [load.lyr](load.lyr),
  [load_main.lyr](load_main.lyr). Its list has some of the generator modules as well.
- **Finish only:** [finish.lyr](finish.lyr).
- **Generator modules:**
  - *Core & control:* [emit.lyr](emit.lyr), [known.lyr](known.lyr),
    [expressions.lyr](expressions.lyr), [locals.lyr](locals.lyr),
    [openings.lyr](openings.lyr), [parts.lyr](parts.lyr),
    [part_names.lyr](part_names.lyr) ([parts.md](parts.md)),
    [iterations.lyr](iterations.lyr) ([loop states](parts.md#loop-states)),
    [values.lyr](values.lyr), [aliases.lyr](aliases.lyr), [late.lyr](late.lyr),
    [room.lyr](room.lyr) ([program.md](program.md)), [functions.lyr](functions.lyr),
    [entry.lyr](entry.lyr), [passes.lyr](passes.lyr), [drafts.lyr](drafts.lyr),
    [recursion.lyr](recursion.lyr), [main.lyr](main.lyr).
  - *Data & matches:* [tuples.lyr](tuples.lyr), [owners.lyr](owners.lyr)
    ([owners.md](owners.md)), [records.lyr](records.lyr),
    [field_moves.lyr](field_moves.lyr), [sealed.lyr](sealed.lyr),
    [clause_groups.lyr](clause_groups.lyr), [built.lyr](built.lyr),
    [options.lyr](options.lyr), [features.lyr](features.lyr)
    ([features.md](../elaborate/features.md)), [results.lyr](results.lyr)
    ([results.md](results.md)), [holders.lyr](holders.lyr) ([holders.md](holders.md)),
    [variants.lyr](variants.lyr), [constructors.lyr](constructors.lyr),
    [shown_sums.lyr](shown_sums.lyr), [matches.lyr](matches.lyr),
    [numerals.lyr](numerals.lyr), [given.lyr](given.lyr), [perhaps.lyr](perhaps.lyr),
    [taken.lyr](taken.lyr), [one_of.lyr](one_of.lyr)
    ([stored.md](stored.md#arms-that-give-different-functions)), [moves.lyr](moves.lyr),
    [value_copies.lyr](value_copies.lyr), [patterns.lyr](patterns.lyr),
    [kept_lengths.lyr](kept_lengths.lyr), [decisions.lyr](decisions.lyr),
    [guards.lyr](guards.lyr) ([guards.md](guards.md)).
  - *Generics, closures & effects:* [instances.lyr](instances.lyr),
    [uses.lyr](uses.lyr), [applied_results.lyr](applied_results.lyr),
    [closures.lyr](closures.lyr), [lending.lyr](lending.lyr),
    [copied_parts.lyr](copied_parts.lyr), [checked_parts.lyr](checked_parts.lyr),
    [arrows.lyr](arrows.lyr) ([polymorphic.md](polymorphic.md)),
    [callbacks.lyr](callbacks.lyr) ([CPU evidence](../.x/tests/abi/cpu/evidence.lyr)),
    [arrow_sets.lyr](arrow_sets.lyr), [kinds_match.lyr](kinds_match.lyr),
    [higher.lyr](higher.lyr), [signatures.lyr](signatures.lyr), [stored.lyr](stored.lyr)
    ([stored.md](stored.md)), [dispatch.lyr](dispatch.lyr), [rooms.lyr](rooms.lyr),
    [measures.lyr](measures.lyr), [payloads.lyr](payloads.lyr),
    [failures.lyr](failures.lyr), [raised.lyr](raised.lyr),
    [applications.lyr](applications.lyr), [calls.lyr](calls.lyr),
    [handlers.lyr](handlers.lyr), [captures.lyr](captures.lyr), [host.lyr](host.lyr)
    ([host.md](../elaborate/host.md), [host_words.lyr](../elaborate/host_words.lyr)),
    [requests.lyr](requests.lyr)
    ([handlers.md](../elaborate/handlers.md#in-native-code)),
    [leaving.lyr](leaving.lyr), [settled.lyr](settled.lyr).
  - *Concurrency & memory:* [futures.lyr](futures.lyr), [pauses.lyr](pauses.lyr)
    ([turns.md](turns.md)), [resumes.lyr](resumes.lyr), [tasks.lyr](tasks.lyr),
    [joins.lyr](joins.lyr), [loops.lyr](loops.lyr), [away.lyr](away.lyr),
    [regions.lyr](regions.lyr), [result_places.lyr](result_places.lyr),
    [boxes.lyr](boxes.lyr), [boxed_futures.lyr](boxed_futures.lyr),
    [counts.lyr](counts.lyr) ([counts.md](counts.md)), [cells.lyr](cells.lyr),
    [atomics.lyr](atomics.lyr), [mutexes.lyr](mutexes.lyr)
    ([local](counts.md#local-mutexes)/[shared](counts.md#shared-mutexes)),
    [channels.lyr](channels.lyr), [met_items.lyr](met_items.lyr).
  - *Numbers & layout:* [comparisons.lyr](comparisons.lyr),
    [operators.lyr](operators.lyr), [bits.lyr](bits.lyr), [integers.lyr](integers.lyr),
    [exact.lyr](exact.lyr), [conversions.lyr](conversions.lyr), [told.lyr](told.lyr),
    [wide.lyr](wide.lyr), [helpers.lyr](helpers.lyr), [bounds.lyr](bounds.lyr),
    [floats.lyr](floats.lyr) (joins
    [interpret/literals.lyr](../interpret/literals.lyr)), [division.lyr](division.lyr),
    [overflow.lyr](overflow.lyr), [queries.lyr](queries.lyr)
    ([extents.lyr](../compiler/layout/extents.lyr),
    [layouts.lyr](../elaborate/layouts.lyr)).
  - *Places, arrays, vecs & texts:* [elements.lyr](elements.lyr)
    ([arrays.md](arrays.md#loads-and-stores)), [places.lyr](places.lyr),
    [fillers.lyr](fillers.lyr), [keepers.lyr](keepers.lyr)
    ([owners.md](owners.md#arrays-in-lent-records)), [pointers.lyr](pointers.lyr),
    [empty_places.lyr](empty_places.lyr)
    ([owners.md](owners.md#places-that-begin-empty)), [last_calls.lyr](last_calls.lyr),
    [exchanges.lyr](exchanges.lyr) ([owners.md](owners.md#places)),
    [kept_temps.lyr](kept_temps.lyr), [loan_types.lyr](loan_types.lyr),
    [loan_values.lyr](loan_values.lyr), [loan_fields.lyr](loan_fields.lyr),
    [lent_elements.lyr](lent_elements.lyr),
    [lent_rows.lyr](lent_rows.lyr), [small_places.lyr](small_places.lyr),
    [arrays.lyr](arrays.lyr),
    [nested.lyr](nested.lyr) ([inner arrays](arrays.md#inner-arrays)),
    [flat_elements.lyr](flat_elements.lyr) ([records with
    arrays](arrays.md#records-with-arrays-as-elements)),
    [shown_arrays.lyr](shown_arrays.lyr), [debug.lyr](debug.lyr),
    [slices.lyr](slices.lyr), [octets.lyr](octets.lyr), [general.lyr](general.lyr),
    [vecs.lyr](vecs.lyr) ([vecs.md](vecs.md)), [open_vecs.lyr](open_vecs.lyr),
    [appends.lyr](appends.lyr), [row_copies.lyr](row_copies.lyr),
    [vec_turns.lyr](vec_turns.lyr),
    [writes.lyr](writes.lyr), [whole_arrays.lyr](whole_arrays.lyr) ([whole
    arrays](arrays.md#whole-arrays)), [storage.lyr](storage.lyr),
    [tables.lyr](tables.lyr), [choices.lyr](choices.lyr), [texts.lyr](texts.lyr),
    [evidence.lyr](evidence.lyr).

### Table format, requests, and runtime join

Join units with [join.sh](../../.x/join.sh). `collect` outputs magic `LTD6`,
stored-function word count, counts of declarations/providers, float-type flag,
declaration records, name buckets, text counts/records/bytes, constructor field product
types, and sum parameter instantiations (empty table for recovered/empty trees).
`generate` reads request byte + image + table (+ optional
[settle.lyr](../elaborate/settle.lyr) `E` output supplying numeral types, expected
records, overload choices, conversions/checks, and inferred call lengths;
without `E`, untyped numerals
default to `u32`, only identity conversions run, and refined `main` is `unsupported
declaration`). Malformed inputs report `unsupported tree@0` before emitting code ([Suite
41](../../tests/compiler/placement/)). On failure either filter prints one verdict line
and traps.

For a direct call to a declared overload set, [callbacks.lyr](callbacks.lyr)
uses the clause selected by the checker if it belongs to that set and has
no guard. Otherwise it keeps the ordinary selection by the first input
and preserves the group of guarded clauses. In
[TYP.CLAUSE.255 and 256](../.x/tests/types/clauses/overloads.lyr), the
checker knows the nominal type of a match or destructured local before
the arguments run. Without its answer the generator refuses these calls.

| Request | Mode | Runtime joined |
| --- | --- | --- |
| `G`, `H`, `A` | Unrestricted / `no_heap` / `no_alloc` (no value report) | Placement runtime (`runtime.lyr`, `runtime_texts.lyr`, `runtime_integers.lyr`, `runtime_quotients.lyr`, `runtime_marks.lyr`, `runtime_utf8.lyr`, `runtime_elements.lyr`, `runtime_vecs.lyr`, `runtime_turns.lyr`, `runtime_counts.lyr`, `runtime_rooms.lyr`, `runtime_events.lyr`, `runtime_trace.lyr`) |
| `V`, `W` | Print [`main`'s value](#values) / + [poll workers](../build/web/workers.md) | Placement runtime |
| `S`, `R` | Program [that rests](turns.md#a-program-that-rests) / Worker variant | Rest/poll runtime |
| `P`, `C` | User program (requires `main`) / single-worker | [Program runtime](program.md) |

Lowercase request letters disable [drafts](drafts.lyr) for comparison testing. If the
first generated line says `with floats`, join [floats.files](floats.files) after
`runtime_quotients.lyr`; if it ends with `with host`, join the [recorded
run](../interpret/record.md#who-reads-it) files before the program. Units whose group
line ends with ` comptime` must first pass through evaluator request `K`
([stages.md](../interpret/stages.md), including [owners that live
on](../interpret/stages.md#owners-that-live-on)); `collect` rejects leftover `comptime`
as `unsupported expression`.

When changing a helper listed in
[reals.files](../../tests/compiler/coda/lift/programs/reals.files),
regenerate [Coda's instruction patterns](../../coda/lift/README.md#floating-numbers)
and run [suite 62](../../tests/compiler/coda/lift/README.md). Even a change to a
match subject can shift branch targets while preserving every arithmetic result.

```text
$ printf I | cat - unit.lyr | parse > unit.image
$ printf C | cat - unit.image | elaborate > unit.checked
$ printf E | cat - unit.checked unit.image | settle > unit.solved
$ printf K | cat - unit.image unit.solved | interpret > unit.staged   # if comptime
$ collect < unit.image > unit.table
$ printf G | cat - unit.image unit.table unit.solved | generate > program.lyr
```

## Example

```lyren
let env.core.mem.(alloc, arena)

let tree :=
  | a -> (
    | leaf a
    | node (tree a, tree a)
  )

let sample :=
  | -> node (leaf 1, leaf 2)

let r := arena 3

let main :=
  | -> with alloc r
    sample ()
```

Both leaves allocate before `node`; a failed `slot_place` drops held fields
right-to-left (comments name constructors). Non-S0 identifiers (e.g. `readFile`, `α`)
mangle to `lrx_<offset>`. With 3 slots this prints `r+1`, `r+2`, `r+N`, `heap 0`,
`success`, `value node (leaf 1, leaf 2)`; with 2 slots: `r+1`, `r+2`, `r!N`, `r-2`,
`r-1`, `heap 0`, `fail oom`. Recursive functions with a written result type (e.g.,
`build : u32 -> tree u32`) and mutually recursive functions work the same way (7 slots:
`r+0..3` then three `r+N`; 5 slots: `r-N`, `r-3`, `r-2`, `r-1`, `r-0`).

## Values

Unit-taking `main` (`let main := | () -> add 2 3`) runs natively under request `V`,
reporting `heap 0`, `success`, and `value 5` (`lr_main` takes only the machine `m`).
Without `main`, tests run top-level `let target : t := e` as `| : t -> e`; user programs
(`P`/`C`) require `main` (`unsupported entry`).

Reported values match the evaluator: decimal integers, `true`/`false`, `()`, quoted
strings (`value "hello Lyren"` for RUN.UNIT.002), `none`/`some x`/`some (some 3)`, `ok
7`/`err "zero"`, tuples (`(74, (true, ()))`, `(3,)`), labelled products (`(a := 1, b :=
2)`), records (`point (x 3, y 4)`), array literals, and slot sums (`cons (1, cons (2,
nil))`, `some (cons (4, nil))`). Fields may contain sums, boxes, and arrays (array
elements may own texts at most); only success prints a value; other types are
unsupported under `V`. Options never allocate slots: in
[panic_free_fallback.lyr](../.x/tests/execution/interpret/panic_free_fallback.lyr),
`option u32` passes tag (`v1`: `0`=`none`, `2`=`some`) and payload (`v2`) directly
([lowering.md](lowering.md)).

## Recursive calls

The [generator](recursion.lyr) reads the result of a recursive call from the
clause or the function signature. For example, in
[`INF.NAME.646`](../.x/tests/inference/names/recursive.lyr), the checker infers
the type of `fact`. The interpreter and the default native path both produce
`(120, 120)`. Running the same program with `lyr exec --native --generator 64`
reports `N38` at the recursive call.

Keep the body and change the header of `fact` to see which type is needed.

| Header | Generator |
| --- | --- |
| `let fact := \| n ->` | Unsupported recursion |
| `let fact := \| (n : u32) ->` | Unsupported recursion |
| `let fact := \| n : u32 ->` | `(120, 120)` |
| `let fact : u32 -> u32 := \| n ->` | `(120, 120)` |

The [corpus replay](../.x/tests/README.md#the-reference-evaluator) uses
this generator for its `native` field. A successful run through the default
native path alone cannot establish that claim.

## Fragment

| Declaration | Meaning |
| --- | --- |
| `let t := \| a -> ( \| c a \| d (t a, t a) )` | Parameterized sum ([sums.md](sums.md#type-parameters)) |
| `let f := \| -> body` / `\| () -> body` | Nullary or unit-input function |
| `let f := \| (p : provider) (t : tree u32) -> body` | Typed-input function |
| `let f := \| (n : u32) : tree u32 -> body` | Written result (allows recursion) |
| `let f : u32 -> string := \| n -> body` | Signature-typed single clause (allows recursion) |
| `let same := \| (x : a) : a -> x` | Monomorphized generic (`linear a` lays out as `a`) |
| `let apply := \| (f : a -> b) (x : a) : b -> f x` | Higher-order function (instantiated per function value) |
| `let r := arena 3` | Preallocated counting provider (3 slots) |
| `let header := (magic : u32, flags : u8 := 0)` | Record; parameterized records via `\| a b -> ...` ([sums.md](sums.md#records-with-type-parameters)) |
| `let word := u32`, `let start := next` | Type, function, or value alias |
| `let pair := (u64, u64)` | Product type alias (also with `: type`) |
| `let words := chain u32` | [Applied type alias](../.x/tests/types/identity/applied_names.lyr). The generator reads the type arguments at each use. |
| `let token := \| (n : nat) -> new u32` | [Type with an index](../elaborate/declarations.md) (lowers as `new u32`; a number before the content runs and is dropped, any other index is `unsupported input`) |
| `let positive := refine u32 (\| x -> x > 0)` | [Refinement](../elaborate/refinements.md) (erased; carrier is number, sum, or tuple; [second predicate](../elaborate/transitions.md) also erased) |
| `let limit : u32 := next 5` | Pure top-level value (recomputed at use; accepts `{a := u32}` or expected type) |
| `let port := new u16` | Nominal wrapper around tuple-part type |
| `let wire := layout packed header` | Explicit layout wrapper (lowers as record; answers layout queries) |
| `let main := \| () -> body` | Entry point (nullary or unit input) |

All declarations support [modules](../elaborate/modules.md) and visibility scopes (`let
{pub} f := ...`).

- **Types and sizes.** Inputs accept 1–128-bit integers, `nat`/`int`
  ([exact.md](exact.md), 5 words), strict [floats](lowering.md) and non-contracting
  [fast floats](../interpret/floats.md#fast-types), `bool`, `str`, `string`, `option t`
  (1 + payload words), `provider`, `cell t`, `atomic t`, `box t`, `rc t`,
  `arc t`, `mutex t`, `guard t`, declared sums, `()` (0 words), `ref t`/`ref {r} t`, and
  `mut t` (except cells). `u64`/`i64`/`f64` take 2 words; integers take ceil(bits/32);
  `float 128` and [`rational` literals](rationals.lyr) take 4. The generator
  reduces decimal and hexadecimal rationals before checking that the numerator
  fits in `i64` and the positive denominator in `u64`. Larger reduced values
  and rational arithmetic give `unsupported expression`. Other single inputs
  take 1 word. Max 14 owners in function
  inputs (owning option/result/inline sum or provider counts as 1), max 40 words per
  value (limit 16 for a tuple or record), [57 word names](limits.md) per function
  (`box` takes 1 name until opened). A [box of unit](../.x/tests/evaluation/units/unit_boxes.lyr)
  owns a slot with no payload words. See
  [arrays.md](arrays.md), [results.md](results.md), [vecs.md](vecs.md).
- **Tuples, records, loans.** Parts/fields accept numbers, `bool`, `()`, `str`,
  `string`, options, results, tuples, and records of these. `ref t` on copyable types
  copies; `mut t` on plain/composite copyable types passes [place records](lowering.md)
  (copies if containing text); `ref (a -> b)` passes like `a -> b` (owning captures and
  non-empty `mut (a -> b)` missing).
- **Generics & unannotated inputs.** Undeclared letters in single-clause functions stand
  for numbers, `bool`, `str`, `string`, `()`, `provider`, options, tuples, records,
  sums, boxes, cells, vecs, `ref string`, `ref (box t)`, `ref (vec t)`, `mut (array t
  n)`, `mut (vec t)`. For [shared
  loans](../../tests/compiler/placement/values/lent_cell.lyr) like `ref {r} (cell
  (option a))`, the inner option determines `a` (`cell a` by value needs an earlier
  argument). Unused generics are not typed. Unannotated inputs inherit arrow or argument
  types ([chapter 10](../.x/spec/10-elaboration.md#which-names-can-be-omitted));
  unannotated local clauses stay open unless solved ([polymorphic.md](polymorphic.md)).
- **Signatures & braces.** Arrows match clause inputs (`()` for unit); parenthesized
  arrows allowed after braces. Effects accepted: `log`, `state`, `state r`, `fail e`,
  `async`, `sync`, `diverge`, `alloc`, `unsafe`, [host effects](../elaborate/host.md),
  and effect parameters (only `fail e` affects lowering). `{n : nat}` instantiates per
  [length](arrays.md#lengths-that-a-call-finds); longer [braced type
  parameters](../../tests/compiler/placement/values/generic_braces.lyr) (`{item :
  type}`) are marked by [usages.lyr](usages.lyr) before erasure.
- **Functions, futures, scopes, unsafe.** Function values accept declarations, clauses,
  partial calls, and parenthesized operators (`(_ - _)` desugared to `| x y -> x - y`;
  [operators.md](../elaborate/operators.md)). `future e` delays `e` until `.await`.
  For a direct `future t` input, the [instance](instances.lyr) keeps the
  concrete code and captures supplied by the call. The result type alone
  cannot identify the suspended expression. See
  [INF.PIPE.122 and INF.PIPE.126](../.x/tests/inference/pipelines/effects.lyr).
  `with scope (e)` runs `spawn f` tasks sequentially; `with (scope n) (e)` runs up to `n
  - 1` tasks on [other workers](turns.md#tasks-on-other-workers) in user programs (1 in
  tests); `join`/`race` combine futures/tasks. `with unsafe (e)` enables
  `ptr.read`/`ptr.write`.
- **Constructor values.** [built.lyr](built.lyr) makes a function at the first use of
  a payload constructor, `some`, `box` or the name of a type declared with `new`.
  [The executable cases](../.x/tests/evaluation/units/constructor_values.lyr)
  store constructors in locals and records and pass them to `map`.
- **Expressions & matches.** Covers integer/text/raw/multiline literals (interpolations
  take integers/`bool`/`char`/floats up to 64 bits/texts), `string`, `()`, constructors (0, 1, or pair payloads;
  self-recursive/owning sums use slots, others copy via [sums.md](sums.md)),
  `none`/`some`, tuples, `log`, calls, pipelines (`b |> f a` evaluates `b` before `a`),
  wrapping `+`/`-`/`*`, `checked`/`overflowing`/`saturating` arithmetic,
  `div`/`mod`/`quot`/`rem` (non-zero literal), [layout
  queries](../elaborate/layouts.md#layout-queries), `&`/`|`/`^`/`~`/`<<`/`>>`,
  `<`/`>`/`<=`/`>=`, `ieee.equal`/`bits.equal`, `bits.*`, `&&`/`||`/`!`, `decide_bool (a
  = b)`, `cell`/`atomic`/`mutex` ops, `mem.replace`/`mem.swap`, `box`/`box.init`, `alloc
  p`/`attempt`/`with`/`alloc.in`, local `arena slots`
  ([reservation.lyr](../../tests/programs/reservation.lyr)), sequences (`let x : t :=
  e;`, `let _ := with h;`), and exhaustive matches (with optional guards) on integers,
  texts, functions, bools, options, results, tuples, records, boxes, and sums (local
  names shadow constructors; prelude `option`/`some`/`none` yield to unit-declared
  ones).

## Lowering, runtime, and limits

- **Lowering:** every function takes the machine `m` and returns `(status, word1,
  word2)`; see [lowering.md](lowering.md).
- **Runtime:** joined shared files hold slots, texts, and providers; see
  [runtime.md](runtime.md).
- **Limits:** exceeded bounds end with `limit <n>`; see [limits.md](limits.md).

## Verdicts

First verdict wins with source offset (`rejected type@312`). Missing features, limits,
and recovered trees never reject—except a `with h` scope missing its body, which rejects
as `syntax` (`(let x := with (alloc r))` stays `unsupported tree`). Unknown names reject
as `scope`; unimplemented [prelude words](../elaborate/words.lyr) (e.g. `await`) and
integers `> 128` bits report `unsupported name`. Unconstrained type parameters and
pipeline-leading `none` use checker answers
([handlers.md](../elaborate/handlers.md#entries-with-parameters)) or report `unsupported
instance`; `none` and partial constructors (`left true`) also infer from later
arguments. [Foreign functions](../elaborate/bindings.md#foreign-functions) report
`unsupported expression` (native Coda keeps [rule
7](../.x/spec/35-abi.md#foreign-functions)); top-level values reaching foreign calls
cannot recompute per use.

| Verdict | Detail |
| --- | --- |
| `rejected` | `scope`, `type`, `ownership`, `effect`, `region`, `syntax`, `coverage` |
| `unsupported` | `tree`, `declaration`, `recursion`, `input`, `field`, `expression`, `instance`, `entry`, `result`, `name`, `handler`, [`poll import`](../build/web/promises.md) |
| `limit` | Exceeded [limit](limits.md) number |

## Not yet

- **Handlers & clauses:** non-supported [program handlers](../elaborate/handlers.md),
  binding handler inputs (`let x := with h;`), handler-typed inputs, multi-type
  constructor clauses (`new u32 with | (n : u8) -> 1 | (n : u32) -> n`), multi-clause
  patternless functions outside [clause_groups.lyr](clause_groups.lyr), constructors or
  prelude words as first-class functions (except `built.lyr` cases), and gaps in
  [function values](lowering.md), [stored places](stored.md#not-yet),
  [tasks/joins](lowering.md), and cancellation outside [supported cleanup
  cases](turns.md#children-that-pause).
- **Types & values:** [owning products](owners.md#not-yet), initializer-only record
  fields except ones referencing earlier fields (`(a : u8 := 1, b := a)`), sum/record
  params inferred only from later uses or generic numerals, type parameters for unlisted
  loans (`ref (array t n)`), `cell a` by value before `a` is known, type letters
  inferred from call-made owner loans, `decide`, non-integer/bool equality or
  first-class equality, `==`/`!=` ([chapter
  10](../.x/spec/10-elaboration.md#binding-update-and-equality)), non-numeric orders,
  integer `/`, printing `float 16` or `float 128`,
  `float 128` and integers of more than two words in string holes, unbounded
  `nat`/`int` sums,
  scaled integers `> 2` words, `str`-checked matches not returning literals in all
  arms, freeing built texts, and unprintable `V` result types.
- **Cells, memory & staging:** `cell.get` of slotted values, returning cell loans,
  nested/field cells, cell writes expanding reachable providers, guards calling
  functions with local cells, pointers to owners, explicit region annotations,
  destination-naming direct initializers, pinning, [long blocks](parts.md) moving outer
  owners, and gaps in [arrays](arrays.md), [vecs](vecs.md#not-yet),
  [results](results.md#what-is-missing), and [holders](holders.md#not-yet).
- **Recursion & effects:** [recursion without a written result type](#recursive-calls),
  implicit `{e : effect}`, and termination checking. The programs in the
  [placement replay](../../tests/compiler/placement/README.md) do not bound call depth.
