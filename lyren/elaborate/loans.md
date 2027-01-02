# Kept loans

Ten files implement post-call [borrow checking](../.x/spec/26-destruction.md#borrow-checking): [loans.lyr](loans.lyr) (loan table), [uses.lyr](uses.lyr) (loan invalidation), [loan_types.lyr](loan_types.lyr) (callee return loans), [parts.lyr](parts.lyr) (value parts), [passing.lyr](passing.lyr) (argument-to-result propagation), [stores.lyr](stores.lyr) (cell stores), [payloads.lyr](payloads.lyr) (failure loans), [lasting.lyr](lasting.lyr)/[lasting_ends.lyr](lasting_ends.lyr) ([unnamed owners](#owners-without-a-name)), and [flow.lyr](flow.lyr) (control-flow joins). Single-call loans are in [rules.md](rules.md).

## What keeps a loan

A binding retains any loans its value keeps until its last use. [Callee signatures](../.x/spec/26-destruction.md#loans-of-results-callbacks-and-failures) determine result loans independently of callee bodies (if `id : a -> a` is first seen in `bump (id x)`, [lent_numbers.lyr](lent_numbers.lyr) visits `id` first; recursive uses see the signature in progress; locals shadow; [origins.lyr](../.x/tests/ownership/places/origins.lyr)):

- **Type parameter**: keeps loans passed to that parameter (`first (view x) (view y)` keeps `x`).
- **Named region**: keeps loans from inputs with that region (`left : ref {r} t -> ref t -> ref {r} t` keeps `x`).
- **Unnamed loan**: keeps all input loans (`pick : ref t -> ref t -> ref t`).
- **Function input**: forwards its arguments' loans (`apply view (view x)` keeps `x`).
- **Loanless result** (e.g. number): keeps none.

Exclusive results (`mut u32` from `cell : mut r -> bool -> mut u32`) lock `x` until the result's last use (including inside tuples, options, or closures). Patterns and aliases keep their part's loans; field loans cover only that field ([spans.lyr](spans.lyr)), so `swap p.x p.y`, writing `p.y`, or moving `p.y` coexist with a loan of `p.x` (except empty-range loans like `p.x[0..0]`, which are unsupported). Paths through a stored shared loan forward that loan; `ref (mut t)` lends the `mut` binding's own place.

The [returned field cases](../.x/tests/ownership/projections/places.lyr)
show how the signature bounds a write. With `let n := same p.right`, only
`p.right` is lent. A write to `p.left` can precede a write through `n`.
With `let n := second p`, the signature takes the whole product. Both fields
stay lent until the last use of `n`, even when the body of `second` is
`.right`. See [field projection functions](../.x/spec/26-destruction.md#field-projection-functions).

### Result regions and callbacks

Signature regions instantiate per call ([region_calls.lyr](region_calls.lyr)). All arguments matching region `s` must share one caller region (otherwise, or if any lends a local place, the result fits no named region).

- **Nested regions** ([inner_regions.lyr](inner_regions.lyr)): `inside : option (ref {s} t) -> ref {s} t -> ref {s} t` reads `s` through syntactic `some`/`none`/`ok`/`err`/products down to typed names (containing `s` in option/result/product/array/vec/box); call or `match` args yield `unsupported region` when needed.
- **Partial calls & callbacks**: `pick y` retains `y`'s region so `let f := pick y; f x` equals `pick y x`. Forgetting this (storing in a `ref {z} t -> ref {z} t` field, or joining different-region functions in `match`/type letter) gives `unsupported region`. Passed to `thru : (ref {z} t -> ref {z} t) -> ref {z} t -> ref {z} t`, `pick y` fixes `z` (arms tell their own; loanless `same` tells nothing; effectful loan-holding callbacks -> `unsupported region`). Passing an input/local callback `f : ref {r} t -> ref {r} t` to `thru f x` fixes `z = r` up front ([chosen_regions.lyr](chosen_regions.lyr), allowing effects).
- **Subtyping & type letters**: region-polymorphic functions (`last`, `pick x`, `thru (pick x)`) fit `ref {r} t -> ref {r} t` and type letters (`ap (pick x) x`, `(ap thru (pick x)) x`, `(comp thru pick) x x` for declared calls/literals/closed names via [letter_regions.lyr](letter_regions.lyr); hidden cells like `ap (put v) (pick y)` -> `unsupported region`). Result-only regions and cell/vec/mut contents stay invariant. Shared type parts update once per call. Clauses without written results drop unpromised regions (`| (y : ref t) -> last y` becomes `ref t -> ref t`; loanless inputs like `| () -> pick y` keep theirs).
- **Curried callbacks** (`(b -> ref u32 -> u32 -> b) -> b -> b`): the callback gives a function that retains the loan; what that call gives decides, and a type parameter of the function around may stand for `b` ([tree fold](../../tests/soundness/ownership/curried_callback_tree_fold.lyr) keeps no loan in its accumulator).
- **Region-named callbacks**: `g : ref {r} t -> ref {r} t` accepts only loans of `r`, `mut {r} t` reborrowed as `ref` (not nested), and places/ranges whose last loan carries `r` (locals have none -> type error). Self-recursion refreshes signature regions except those fixed by a signature callback (and keeps result/row regions for nested options like `same : option (ref {s} t) -> option (ref {s} t)`; nested calls like `same (same x)` -> `unsupported region`).

### A field as the result

A top-level single-clause function omitting its result type (`let name_of := | (p : ref person) -> p.name`) follows [chapter 26](../.x/spec/26-destruction.md#field-projection-functions): copyable fields read, owned fields move, non-copyable fields behind `ref`/`mut` return a shared `ref` keeping `p` lent ([demands.lyr](demands.lyr), [defaults.lyr](../.x/tests/ownership/projections/defaults.lyr)). Unsupported in match arms, multi-clause fns, local closures, `let n := p.name;`, type-letter args, parameterized/stored-`mut` fields, and pipelines (`p |> .name`).

## Functions and futures

Partial applications retain given loans; closures retain captured loans; futures retain loans until awaited or dropped. Consuming a captured place transfers ownership instead of lending; reading a copyable part (`v.count`, `v[0]`) borrows `v` while in scope and leaves with a copy.

Dropping a closure that owns a pending future also drops the future. This
counts as a use of the future's loans, even if nobody calls the closure.
For example, `let q := future (size h)` borrows `h`. With
`let f := | () -> q.await`, moving `h` while `f` still owns `q` is an error.
Calling `f ()` first ends that loan. A partial application that owns `q`
has the same duty. A separate borrow used only in the closure body can
end earlier. See
[MEM.BORROW.271–274](../.x/tests/ownership/borrows/held.lyr) and
[the rule for dropping a pending future](../.x/spec/26-destruction.md#loans-of-results-callbacks-and-failures).

- **Re-entry**: because closures may run multiple times, captured loans must survive the whole body (`| () -> size v + edit x` is an ownership error at `x`, as is `future (size v + shut x)`; sequential `| () -> size x + edit x` is fine).
- **Call/await results**: calling a closure or awaiting a future keeps only the body result's loans (unless the result holds a function returning a future, which keeps the outer loans). `join (f, g)` keeps each child's loans in its component; `race (f, g)` unions both; tasks match their futures.
- **Exclusive capture**: functions returning an exclusive loan of captures or mutating captures (`| () -> bump x`) borrow themselves exclusively per call ([chapter 28](../.x/spec/28-computation.md#functions)): results cannot overlap (`both f f` and concurrent `future (f ())` fail), though sequential calls and outliving the function work.

### Tasks that nobody awaits

A dropped task (`_`, statement, pattern, unawaited path) transfers its loans to its enclosing `scope`, which may run it past body locals:

```lyren full
let env.s0.mem.(size)

let main :=
  | () -> with scope
    let h := handle 1
    let _ := spawn (future (size h))
    3
```

- Borrowing a scope-body local is an ownership error on drop; even reading a copyable local (`w + 1`) conflicts with writing `w` in the scope (while letting `w` end before the scope).
- Failures inside an inner `attempt` (or failing calls) drop tasks made there while the scope continues; scope-exiting failures cancel tasks. Outer places and `mut` inputs stay lent until scope end; single-arm drops apply after the match; uses after handled inner failures or beside failing arms are unsupported.
- `next` in a [loop](updates.md#loop-headers) drops turn tasks (which may run in later turns). Multi-scope `join`/`race`/products dropping loans needed by the outermost scope, tasks with body-ending [arenas](regions.md), and pending futures beside failing calls in an `attempt` are unsupported.

## Elements and bit fields

Loans cover whole places or element ranges (`xs[1]`, `xs[0..2]`; non-numeral bounds cover all elements; empty ranges cover none; `xs[i].x` conflicts with `xs[1]`/`xs[1].x` but not `xs[1].y`). Copies and sub-slices preserve loans ([slices.md](slices.md)); loans inside elements form one [part](#parts).

### Fields of one byte

Packed [bit fields](../.x/spec/24-layout.md#explicit-layouts) share bytes on read-modify-write. Within one computation (and single-worker `join`/`race`, [chapter 29](../.x/spec/29-concurrency.md#workers)), fields stay disjoint; across `spawn`, a bit-field loan expands to every byte it touches ([bit_fields.lyr](bit_fields.lyr)):

```lyren
let x := spawn (future (w[0].red   := 9; u32 1))

let y := spawn (future (w[0].green := 9; u32 2))
```

For `(red : u5, green : u6, blue : u5)`, writing `green` (same byte as `red`) is an ownership error (both across tasks and with the enclosing scope before `x.await`, or via prior closures/helpers); writing `blue` is allowed, and concurrent reads never conflict.

## Parts

Product components, record fields, and `ok`/`err` payloads keep loans separate recursively; patterns, projections, and `x?` extract only their part's loans (array elements form one part; single-loan-part types keep all loans). In call results, each part keeps what its type admits (`swap (view x, view y)` separates `x` and `y`; `twin : ref t -> ref t -> (ref t, ref t)` merges both). Using a whole name (`match p`, `p.left`) uses all its parts.

A field behind a loan stays where it is, be the loan the local itself (`p : ref person`) or a field on the path (`c.who : mut person` in `c.who.name`). A [pattern](elements.lyr) looks at it there. A `str` read there is a copy, which needs what it views and not the place that was lent, see [read_texts.lyr](read_texts.lyr). A name for a part that does not copy, as `let m := p.name`, would be a loan of it ([chapter 26](../.x/spec/26-destruction.md)), which is [`unsupported pattern`](../../tests/soundness/ownership/field_of_ref_named.lyr). Only a local that holds the value itself can [give a field away](owned_paths.md).

## What a call stores

Calls with `state` may store loans into a lent cell or `mut` input. Declared functions store only matching type parameters or named regions (`put : ref {r} (cell a) -> a -> () / state r`); unnamed input regions are distinct, so `| (c : ref (cell (ref t))) (x : ref t) -> cell.set c x` is unsupported unless both name `{q}`. Undeclared callees (`cell.set`, inputs, locals) may store any argument loan.

A region that the callee names is one region of the caller, as for a [result](#result-regions-and-callbacks). Each argument fits it alone, so [stored_regions.lyr](stored_regions.lyr) compares what lies in the storage with what may go there. With `put : mut (ref {q} t) -> ref {q} t -> () / state`:

- `| (s : mut (ref {p} t)) (x : ref {r} t) -> put s x` is a type error, as `s := x` is. So is every other way to this store: a pipeline, a [partial call](../../tests/soundness/ownership/region_stored_by_partial.lyr) such as `flip x`, a [function that takes `put`](../../tests/soundness/ownership/region_stored_by_callback.lyr) and a [result of two regions](../../tests/soundness/ownership/region_stored_from_pick.lyr).
- Storage without a region of its own, as `s : mut (ref t)`, takes [no loan of a caller](../../tests/soundness/ownership/region_stored_in_unnamed.lyr).
- A source whose region the call cannot [read](inner_regions.lyr) is `unsupported region`.

A local place is no storage of a caller. After `let s := mut a` with `a : ref {p} t`, the type of `s` names `p`:

- `put s x` with a loan of `r` is fine. From there on `s` may hold either loan, so [local_regions.lyr](local_regions.lyr) takes `p` out of its type. The function can still use `s`, but [cannot return it](../../tests/soundness/ownership/region_stored_in_local.lyr) as a loan of `p`. The same holds after a match if [one arm](../../tests/soundness/ownership/region_stored_in_local_in_arm.lyr) stores, and in every round of a [loop](../../tests/soundness/ownership/region_stored_in_local_in_loop.lyr).
- The other arms of that match start with the types from before it ([arm_losses.lyr](arm_losses.lyr), [MEM.BORROW.836](../.x/tests/ownership/borrows/store_paths.lyr)). In a function that may run again one arm [follows another](../../tests/soundness/ownership/region_stored_in_local_by_arms_twice.lyr), so there they do not.
- `put s` alone owes a loan of `p`, which its type says ([owed_regions.lyr](owed_regions.lyr)). Whoever calls it has to bring one, also a [function that takes it](../../tests/soundness/ownership/region_stored_by_partial_callback.lyr). With any other loan `s` loses `p`, as above. A local such as `let fill : ref t -> () / state := put s` [owes the same](../../tests/soundness/ownership/region_stored_by_partial_noted.lyr), though its written type names no region ([MEM.BORROW.837](../.x/tests/ownership/borrows/store_paths.lyr)). An annotation that [names another region](../../tests/soundness/ownership/region_stored_by_partial_annotated.lyr) is unsupported, as it would hide the debt.
- The body of a clause value is checked once but may run twice. So a store there cannot take `p` out of the type of a local that the body has [used before](../../tests/soundness/ownership/region_stored_in_local_by_second_run.lyr).
- A callback whose loan has no region, as `ref t -> ()`, may bring any loan. A store through it takes `p` away, too.

[Region names](effect_names.lyr) kept by a partial call and those required
by its storage each have room for the full set of fresh regions. Required
regions use the space above the last possible payload record and below
lists of names. The [layout test](../../tests/compiler/judgments/walked.lyr)
checks both encodings at the last fresh region.

The checker records up to 32 simultaneous changes to local regions
across open match arms. When the log is full it reports unsupported
`region` before it can lose track of a change.

- Storing a local borrow behind a loan input (`cell.set c (view h)`) is an ownership error; storing into an owned local cell is unsupported (caller loans into owned cells pass).
- Cells with room for functions (`keep c (| () -> size h)`), hidden captured cells in units with potentially matching `state`/closure calls, partial `cell.set c`, and `cell.get`/`cell.replace` on loan-holding cells are unsupported — **except** owned local cells with texts or [shared loans](updates.md#loans-in-a-place), which track stored views across `set`/`replace`/`get` (`cell_call` in [cells.lyr](cells.lyr), [MEM.BORROW.610–628](../.x/tests/ownership/borrows/cell_texts.lyr)). Type parameter `a` in `cell a` gets a [loanless](loanless.lyr) note ([cell_of_letter_keeps_loan](../../tests/soundness/ownership/cell_of_letter_keeps_loan.lyr) -> `unsupported region`).

### Functions among the inputs

A callee cannot look into a type parameter, but it may hand the value to a function that
it takes. In

```lyren
let run : (a -> b -> () / e) -> a -> b -> () / e :=
  | f x p -> f x p
```

`run set b p` may store what `b` lends in the cell `p`, though no input of `run` shows
one. So [through_functions.lyr](through_functions.lyr) reads the types of these functions
too, also in components, record fields and payloads. A function may put each of its
inputs, and what it retains, into

- its result,
- the storage that it is handed, by the type of this use, and
- the failures that it names.

What one of them gives may go into another, so the walk ends when it finds nothing new.
This tells which loans the result, a failure and each storage of the call may hold. Any
loan may go through a function that lies deeper than three declared types. Attacks:
[a vec](../../tests/soundness/ownership/stored_by_callback_in_vec.lyr),
[a letter](../../tests/soundness/ownership/stored_by_callback_in_letter.lyr),
[a retained loan](../../tests/soundness/ownership/stored_by_partial_callback.lyr),
[a record](../../tests/soundness/ownership/stored_by_callback_in_record.lyr),
[a sum](../../tests/soundness/ownership/stored_by_callback_in_sum.lyr),
[a cell of the callee](../../tests/soundness/ownership/stored_by_callback_in_own_cell.lyr)
and [a failure](../../tests/soundness/ownership/raised_by_callback.lyr)
([EFF.FAIL.472 and 473](../.x/tests/effects/failure/raised.lyr)).

## Loan endings and paths

Moving or exclusively lending an owner invalidates shared loans; any use invalidates exclusive loans. Errors report at the invalidating use only if a loan holder is used later (unassigned values and dropped pending futures or [once-at-most closures](calls.md) always count as used). Guards invalidate loans for all later arms; arm bodies are mutually exclusive. Values and raised errors cannot leave a scope/clause/sequence with a loan of local bindings or computed temporaries.

Paths unite states (`moved`, `live`, `lost_loan`, `future_lost_loan`) at joins: diverging/failing arms do not join; failing calls inside `attempt` join at its end (`fail` drops scope bindings/futures); `∧`/`∨` right operands run conditionally; `_` leaves pending futures in the subject live through the arm.

## What a callback gives

In `lend : (ref t -> a) -> a`, the callback may receive a local loan that `a` cannot name, so uses must ensure `a` holds no loan:

- **Declared calls**: check all inputs (e.g. `lend_use same (| r -> ...)` -> `unsupported region`; outer type parameters propagate to callers, allowing [loops](../../tests/soundness/ownership/callback_result_option.lyr)).
- **Functions written at the call**: if the body surely gives back its own input, as in `lend (| r -> some r)`, `lend (| r -> (| () -> size r))` or under a `let`, the call is an `ownership` error at that use ([returned_loans.lyr](returned_loans.lyr), [EFF.HOST.093–103, 115, 121–126](../.x/tests/effects/host/mapped_escapes.lyr)). The same proof rejects `kept := some r`, `vec.push r kept` and `spawn (future (size r))` for a place, a vec or a scope around the function. A vec `xs` that the function makes ends with it, so it may keep `r` by `vec.push r xs` and `xs[0] := r`. If the function gives back `xs`, `some xs` or `xs[0]`, or puts one of them into a place around it, this is an `ownership` error at the `r` that went in, as long as no step between the two names `xs`. After any other use of `xs`, as a `vec.pop`, it stays `unsupported region`. So does a cell that the function gives back, since `cell.set` may have replaced the loan. What a call in the body gives, as in `lend (| r -> id r)`, and a declared function as the callback stay `unsupported region`.
- **Values** (`id lend`, fields, args): `a` must hold neither loans nor functions ([loanless.lyr](loanless.lyr)). Unnamed closures check in place; callbacks in data/sums check recursively (unknown constructors -> `unsupported region`).
- **Callbacks receiving functions/futures** (`((() -> u32) -> a) -> a`): `a` may hold a loan in a call, but no function or future (values forbid both).
- **Region-named callbacks** (`(a -> ref {r} t -> a) -> ...`): `a` may hold `r`. Texts lack region names, so `text.split` forbids returning parts (copy or use `text.cut`).

## Owners without a name

In `size (view (open 1))` or `let v := view (open 1);`, temporary owners live until their expression/`let` ends ([chapter 26](../.x/spec/26-destruction.md#borrow-checking)):

1. Calls whose result may keep a loan assign temporary owners `place_lasting` (tagged with the owner node).
2. Loan uses check `lost_at` against `end_around`; uses past the end (or returned/loop-carried) reject with `brief` at the owner.
3. Extended owners emit a resolution row in `E` (`node`, no type, `expr + 1`); evaluator request `K` ([lasting.lyr](../interpret/lasting.lyr)) lifts them to `let t := owner;` before the expression (passed to generator; Coda keeps them to scope end). Units with destructors and `ref (open 1)` emit rows immediately.

Earlier operands must still run first (`comes_before`, `keeps_lenders`). Unsupported: behind non-liftable operands (`xs[i] + size (view (open 1))`), owners holding loans/functions, loans captured by closures/futures/tasks/cells/failures, positions forbidding `let` (defaults, proof targets), and non-plain-function builtins (`cell.set c (size (view (open 1)))`). Immediate copies (`(view (open 1)).id`) need no row. Surely returning a temporary's loan rejects `ownership`; doubtful ones give `unsupported region`.

A number without a name (`same 5`, `add (n + 1)`) needs no such row: its place lasts until the body or the `attempt` scope around the call ends. A body checks what leaves it in `leave_body`, and an `attempt` scope in `leave_attempt` ([caught_loans.lyr](caught_loans.lyr)). So `let k := add 5;` keeps the number, while `with attempt (add 5)` and `| () -> add 5` reject `ownership`.

## Open parts

[What inference of borrows would accept](inferred_loans.md) sorts valid programs that are
refused here by the reason, and names the change that would accept most of them.

The following produce `unsupported region` (never accepted):

- Functions from calls or opaque sums keeping loans past mutation/scope (`fail (make h)`); whether higher-order functions/futures retain loans after returning one; [callbacks](#what-a-callback-gives) returning unregioned loans through type parameters (`with_handle (handle 1) view`); unsupported [unnamed owners](#owners-without-a-name); [storing](#what-a-call-stores) local borrows in local cells or untyped stores; unannotated [failure loans](rules.md); per-part loans in sum payloads, past depth 4 or part 30, or in `f a` for `f = result t`; moving an unsolved-type name while lent (`let n := none; let r := view n; let p := n;`); losing a loan on an unsolved type that resolves to hold loans.

Values of `f a` ([higher kinds](declarations.md#higher-kinds)) keep loans from `f` and `a` (brace args lend nothing). Partial-application locals retain their callee's signature (`let q := second (view x); q (view y)` keeps only `y`); functions from matches/fields/calls keep all type-compatible argument loans. Patterns on [lent fields](../.x/tests/ownership/borrows/lent_fields.lyr) (`match d.p with` for `d : mut outer`) copy copyable parts and give `unsupported pattern` for non-copyable bindings.

Cases: [locals](../.x/tests/ownership/borrows/locals.lyr), [values](../.x/tests/ownership/borrows/values.lyr), [paths](../.x/tests/ownership/borrows/paths.lyr), [results](../.x/tests/ownership/borrows/results.lyr), [parts](../.x/tests/ownership/borrows/parts.lyr), [elements](../.x/tests/ownership/borrows/elements.lyr), [given](../.x/tests/ownership/borrows/given.lyr), [held](../.x/tests/ownership/borrows/held.lyr), [shown](../.x/tests/ownership/borrows/shown.lyr), [alone](../.x/tests/ownership/borrows/alone.lyr), [tasks](../.x/tests/ownership/borrows/tasks.lyr), [drops](../.x/tests/ownership/borrows/drops.lyr), [left_tasks](../.x/tests/ownership/borrows/left_tasks.lyr), [passed](../.x/tests/ownership/borrows/passed.lyr), [bodies](../.x/tests/ownership/borrows/bodies.lyr), [slices](../.x/tests/ownership/borrows/slices.lyr), [places](../.x/tests/ownership/borrows/places.lyr), [slice_calls](../.x/tests/ownership/borrows/slice_calls.lyr), [stores](../.x/tests/ownership/borrows/stores.lyr), [keepers](../.x/tests/ownership/borrows/keepers.lyr).
