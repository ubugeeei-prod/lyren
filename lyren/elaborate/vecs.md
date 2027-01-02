# Vecs in the Lyren checker

Rules that the [checker](README.md) enforces on `vec t`, beside the [other
rules](rules.md). [vecs.lyr](vecs.lyr) checks the covered part of [collection
storage](../.x/spec/43-operations.md#collection-storage), and the
[evaluator](../interpret/storage.md#vecs) runs it.

```lyren full
let env.core.(
  array.(vec),
  mem.(arena, mut),
  num.(u8),
)

let r := arena 9

let main :=
  | () -> (
    let xs : vec u8 := mut (vec.empty_in r ());
    let _ := vec.push 250 xs;
    xs[0] := 7;
    xs[0]
  )
```

## Operations and ownership

- **Construction (`vec.empty_in`, `vec.empty`).** `vec.empty_in r ()` returns an empty
  vec backed by provider `r` without requesting slots yet. `r` must be a place outliving
  the vec; `vec.empty_in (arena 3) ()` is rejected for `region` because the arena ends
  with the call. A provider returned by a call or `match` may be any provider passed
  into it. The vec type records its region like a box (see [storage
  regions](regions.md)). `vec.empty ()` selects the active `alloc` handler's provider
  (or the heap outside a handler) and adds the `alloc` effect because the result retains
  that provider even though construction allocates no slots. Both constructors share the
  [empty index and lifetime checks](../.x/tests/operations/storage/access.lyr).
- **Mutable places.** `let xs := mut (e);` introduces a mutable place ([chapter
  2](../.x/spec/02-language.md#declarations-and-scope)); pushing into a plain `let` is
  rejected for `ownership`. Pushing into an owning input or pattern name is unsupported
  (no spec chapter specifies mutability there), as is `mut` before anything other than a
  call returning a vec.
- **Growing (`vec.push`, `vec.append`).**
  - `vec.push e xs` evaluates `e`, borrows `xs` exclusively, adds `alloc`, and returns
    `result () (t, alloc_error)`. On provider refusal it returns `e` with the error
    without raising. `xs`'s type determines `e`'s type (e.g., `250` as `u8`), or the
    first element determines an unannotated vec's type. For a [local vec of
    owners](owned_paths.md#vec-elements), discarding the result closes a refused element
    before the next statement.
  - `vec.append part xs` takes a `slice t` (`ys[0..3]`, `vec.view ys`, or `str.bytes
    text`), borrows `xs` exclusively, copies all elements in one allocation request, and
    returns `result () alloc_error` (leaving `xs` unchanged on refusal). Non-copyable
    element types are `copy` errors; appending a view of `xs` itself is an `ownership`
    error. The copy of an element with an array has an array of its own
    ([RUN.STORE.190–192](../.x/tests/evaluation/units/vec_appends.lyr)). For an
    unannotated vec, the slice determines the element type.
- **Copying (`vec.repeat`, `vec.copy_within`, `slice.copy`).** `vec.repeat x n xs`
  evaluates `x` and `n : u32`, borrows `xs` exclusively, adds `n` copies with one request
  and returns `result () alloc_error` as `vec.append` does. `vec.copy_within from to count
  xs` takes three `u32`, borrows `xs` exclusively and returns `()`. It changes nothing unless
  both runs are there. `slice.copy from to` takes a slice and an exclusive one of the same
  element type, copies as many elements as both have and returns `()`. All three need
  elements that copy, without arrays in them (see
  [vec_appends.lyr](../.x/tests/ownership/allocation/vec_appends.lyr)).
- **Shrinking (`vec.pop`, `vec.truncate`, `vec.shrink`).** `vec.pop xs` borrows `xs` exclusively and
  returns `option t` (`none` if empty); the popped element belongs to the caller and may
  originate from any arena allowed for the vec's elements. `vec.truncate n xs` takes `n
  : u32`, borrows `xs` exclusively, drops elements past the first `n` (for any element
  type), and returns `()`. `vec.shrink n xs` borrows `xs` alike and leaves it the slots for
  its elements, and for `n` of them if that is more. It asks no provider, so its only
  effect is `state`. Popped or refused-push elements may retain loans stored
  inside the vec, never a loan of the vec itself, so `xs` is immediately free
  (`end_call` in [passing.lyr](passing.lyr)).
- **Moving (`vec.turn`, `vec.pour`).** `vec.turn from middle to xs` takes three `u32`
  values, borrows `xs` exclusively, and returns `()`. `vec.pour n ys xs` takes `n :
  u32`, borrows `ys` then `xs` exclusively, and returns `result () alloc_error`. Both
  vecs share one element type (either informs the other) and accept any element type;
  elements enter like `vec.push` (see [stores.lyr](stores.lyr) and
  [writes.lyr](writes.lyr)).
- **Reading (`vec.len`, `vec.capacity`, `xs[i]`).** `vec.len xs` and `vec.capacity xs`
  return `u32` (standing for the target index type). `xs[i]` copies copyable elements
  and lends non-copyable ones; borrowing an element or part borrows `xs`, so concurrent
  pushes or writes are `ownership` errors. A `match` or `let` pattern on a non-copyable
  element (or part) reads in place ([elements.lyr](elements.lyr)) and may bind copyable
  parts; binding non-copyable parts, `let p := xs[0]`, or passing `xs[0]` by value is an
  `ownership` error (unsupported if left open by a type parameter).
- **Writing (`xs[i] := e;`).** Replaces an element in a sequence, borrowing `xs`
  exclusively before `i` runs (`i` and `e` may read `xs` but not mutate it). `e` may
  only exchange elements or parts (e.g., `xs[i] := mem.replace xs[j] e;`, where `i` and
  `j` may be equal) so no element moves out.
- **Fields (`p.xs[i]`, `p.xs[i] := e;`).** Supported for field vecs, nested `q.p.xs[i]`,
  and through `mut` inputs. Writing lends only `p.xs` (`e` may write `p.n`, not `p` or
  `p.xs`). Guards on `vec.len p.xs` prove indices ([below](#proofs-about-a-length));
  otherwise the index requests `fail bounds`. `f p.xs[0]` (for a `mut` input), `mem.swap
  p.xs[0] p.xs[1]`, and `p.ys[0].x := e;` work normally; `p.rows[0][1] := e;` (vec of
  arrays) is unsupported.
- **Exclusive element loans.** `f xs[i]` (for a `mut` input) and `f xs[i].x` lend in
  place as in an [array](updates.md). While active (until last use if returned), pushes,
  pops, moves of `xs`, calls taking `xs`, and any potentially aliasing index are
  `ownership` errors because [growth may relocate
  slots](../.x/spec/26-destruction.md#storage-obligations). `f xs[0] xs[1]` is allowed;
  `f xs[i] xs[j]` is not. Effects match `xs[i] := e;`. Stored owners cannot live in an
  arena ending before `xs`. Behind `ref (vec t)`, exclusive element loans are type
  errors; `xs[i].x := e;` follows the same rules ([updates.md](updates.md)), except it
  is unsupported behind `ref`.
- **Views (`vec.view`, slices).** `vec.view xs` borrows `xs` as `slice t`
  ([slices.md](slices.md)); `xs` cannot change, move, or end while used. Views of
  unnamed vecs are unsupported. `xs[a..b]` borrows a subslice and `mut xs[a..b]` allows
  element writes without changing length, preserving length proofs on `xs` (whereas
  passing `mut xs` invalidates them).
- **Effects.** Push, pop, and write mutate storage; on a caller-lent vec they require
  `state` like `cell.set` ([chapter
  21](../.x/spec/21-resources.md#effects-and-handlers)), so `mut (vec u8) -> () / alloc`
  cannot push. Mutating a private local vec adds no `state`.
- **Bounds.** Because `vec t` hides length, `xs[i]` adds `fail bounds` ([chapter
  30](../.x/spec/30-execution.md#indexing)) unless proved. Where scope may establish
  length (after a guard, in an arm, or in a `let` not yet exclusively lent), the
  [prover](../prove/README.md) must show `i < vec.len xs`; unproved accesses retain the
  check if the row [permits failure](effects.md#checks), else they are unsupported or
  effect errors. Non-integer or negative indices, `vec.len xs`, `vec.capacity xs`, and
  any index into a local from `vec.empty_in` or `fixed` still known to be empty are type
  errors (checked before the access borrows `xs`, including writes and exclusive loans;
  an earlier exclusive loan, capture, or guard can end emptiness knowledge; see
  [MEM.ALLOC.863–869](../.x/tests/ownership/allocation/vec_bounds.lyr)). Calls returning
  a shared vec loan have no stable length across calls, so inferred rows include `fail
  bounds`; indexing borrows through the result and the owner still drops on success or
  failure. Numerals above max `u32` are unsupported.
- **Loans inside elements.** `vec t` has no region slot for loans, futures, or
  providers, so elements holding them require extra tracking:
  - *Loan-free values* (hole-free text literals, numbers, loan-free locals, top-level
    names, and tuples/records/constructors of these, e.g., `vec.push (entry (key := 1,
    name := "a")) xs` or `xs[0] := "b";`) are accepted whenever the element type can
    only hold text loans ([unowned.lyr](unowned.lyr)).
  - *Local vec loan tracking.* `vec.push` and `xs[i] := e;` allow borrowing values
    (`string.view text`, `str.slice`, `str` inputs, and shared loans such as `ref h` or
    `bytes`, also in an option or a product) into a local vec; the vec absorbs those
    loans like a local cell ([vec_loans.lyr](vec_loans.lyr)). A vec bound before
    `text` cannot hold its view; moving `text` while the vec remains live is an
    `ownership` error; `vec.pop`, indexing, and views preserve those loans. `vec.pour n
    ys xs` transfers `ys`'s loans to `xs` when both are locals. Generic calls like `keep
    : a -> mut (vec a) -> ()` or `wrap : a -> vec a` propagate argument loans to the
    caller's vec and return type (`vec_known`). A push of `ref {q} t` into an input `mut
    (vec (ref {q} t))` does so too (`gives_to_vec`). Other vecs behind inputs or captures,
    views of temporaries, and `mem.swap` on loan-bearing vecs stay unsupported (see
    [vec_texts.lyr](../.x/tests/ownership/allocation/vec_texts.lyr), MEM.ALLOC.730–733,
    750–766;
    [vec_moved_views.lyr](../.x/tests/ownership/allocation/vec_moved_views.lyr),
    767–778).
  - *Shared references.* Local vecs absorb loans of shared references to plain copyable
    values in `vec.push h xs`; later vec uses keep the loan live and `vec.pop` preserves
    the borrow ([MEM.ALLOC.870–871](../.x/tests/ownership/allocation/vec_pops.lyr),
    [MEM.ALLOC.872](../.x/tests/ownership/allocation/vecs.lyr)).
- **Vecs of arrays.** For `vec (array t n)`, and for records with arrays, `xs[i][j] := e;`,
  `xs[i][j][k] := e;`, `xs[i].words[j] := e;` and ranges like `xs[i][1..3]` or `mut
  xs[i].words[1..3]` stay in the element
  ([RUN.STORE.193–194](../.x/tests/evaluation/units/vec_appends.lyr)). Only `i` needs a
  guard on `vec.len xs`; the type bounds the others. A range lends its elements, so `xs`
  may not grow or shrink meanwhile, while other rows and the elements beside the range can
  change ([MEM.ALLOC.910–912](../.x/tests/ownership/allocation/vec_ranges.lyr)). Behind a
  second index the loans are not told apart (see [spans.lyr](spans.lyr)), so `mut
  xs[i][j][k]` beside a live loan of another element of `xs[i][j]` is unsupported.
- **Vecs of vecs.** `vec (vec t)` (and records/options/sums containing vecs) own their
  inner vecs; each inner provider must outlive the outer vec. `vec.push e xs[i]`,
  `xs[i][j] := e;`, and `f xs[i]` (for `mut (vec t)`) borrow `xs` so it cannot grow;
  `vec.len xs[i]` and `xs[i][j]` read it. Guards on `vec.len xs` prove `xs[i]`; literal
  indices can also track inner lengths (below); for variable indices, lend `xs[i]` to a
  guarded helper. `xs[i][1..2]` of an inner vec is unsupported. Pushing a fresh
  `vec.empty_in r ()` into a local `vec (vec (ref u32))` carries no loans and does not
  establish reference lifetimes in an arbitrary row.
- **Functions.** `vec.push f xs` accepts declared functions or pure clauses capturing
  only copyable immutable values, or (when pushed directly into a local vec) shared
  references to such values, whose loans the vec retains
  ([MEM.ALLOC.873–875](../.x/tests/ownership/allocation/vec_functions.lyr)). Function
  locals, partial applications, and `xs[i] := f;` are unsupported.
- **Generic functions.** A generic function like `add : a -> mut (vec a) -> ()` checks
  instantiated element types `a` once the enclosing declaration finishes checking (for
  `vec a`, `f a` where `f` may be `vec`, and sums/records containing `vec a`). Loans are
  unsupported there; vecs of valid elements are allowed. For [pull
  sources](../../tests/stdlib/iter/nested_fill.lyr) repeating cursor types, memoizing
  visited shared types rules out vecs before descending into both sides; [callbacks
  taking a vec](../../tests/stdlib/vecs/storage/borrowed_callback.lyr) still run the
  element check. `mem.swap xs[i] xs[j]` works on a caller's `vec a`
  ([updates.md](updates.md#replacing-and-swapping)).

## Proofs about a length

```lyren full
let env.core.(
  array.(vec),
  effect.(diverge, state),
  mem.(mut),
  num.(u32),
)

let double : mut (vec u32) -> u32 -> () / state, diverge :=
  | xs i when i < vec.len xs -> (
    xs[i] := xs[i] * 2;
    double xs (i + 1)
  )
  | _ _ -> ()
```

`double` omits `fail` because its guard proves both accesses. Length facts hold
unconditionally for a `ref` vec or one never exclusively lent, and for any other vec
while its name appears only in `vec.len xs`, `xs[i]`, `xs[i] := e;`, or shared
arguments. `ref xs` and aliases (`let ys := ref xs;`) share that length until [the vec
changes](../../tests/soundness/numbers/length_of_other_name.lyr)
([twin](../../tests/soundness/numbers/length_of_other_name_twin.lyr)); a [user function
named `ref`](../../tests/soundness/numbers/length_behind_own_ref.lyr) lends nothing.

A [literal without holes](../../tests/soundness/numbers/length_in_text_twin.lyr)
preserves the guard, even in a
[field assignment](../../tests/soundness/numbers/length_after_text_twin.lyr).
An [earlier pop](../../tests/soundness/numbers/length_after_text.lyr) can still
invalidate it. The [proof reader](reading.lyr) treats a text with holes separately
because [a hole can resize the vec](../../tests/soundness/numbers/length_in_text.lyr).
The unit value `()`
[preserves the guard](../../tests/soundness/numbers/length_after_unit_twin.lyr) too, also
as [an arm of a match](../../tests/soundness/numbers/length_in_unit_arm_twin.lyr). A call
that returns it can still
[end the length](../../tests/soundness/numbers/length_in_unit_arm.lyr).

[sized.lyr](sized.lyr) drops length facts on other uses, in earlier arms, and across
function entry/exit. Calls taking a distinct vec or record (`cut ys`) preserve `xs`'s
length because active exclusive loans are disjoint, though an argument-established
length ends when a call takes that vec/record. Pipeline inputs run before their stage,
so their [effects/queries](../../tests/soundness/numbers/length_behind_pipe.lyr) apply
to every stage argument. Indices bound by `some`, `ok`, or `err` (e.g., `some i when i <
vec.len xs -> xs[i]`) are supported (`some_outcome` in [matched.lyr](matched.lyr)). See
[vec_guards.lyr](../.x/tests/evaluation/units/vec_guards.lyr) and `index_*`/`length_*`
in [soundness tests](../../tests/soundness/README.md).

- **Direct calls.** The reader follows checked parameter types in argument order
  ([twin](../../tests/soundness/numbers/length_mixed_inputs_twin.lyr)). Passing a local
  to `ref` keeps its and its fields' lengths ([`p.n := read_n
  p`](../../tests/soundness/numbers/field_length_in_call_twin.lyr)), whereas `mut`
  ([`cut p`](../../tests/soundness/numbers/field_length_in_call.lyr)) can shorten them.
  Later arguments may still [read a guarded element](../../tests/cli/reserved.lyr)
  before an earlier `mut` loan activates, and the call ends the bound before returning
  (even [inside another argument](../../tests/elaboration/refusals/activated.lyr)); shared
  arguments cannot restore a lost bound. Tracking stops at braced or unknown inputs.
- **Push and append.** Direct `vec.push x xs` and `vec.append part xs` preserve existing
  elements even [on allocation
  failure](../../tests/soundness/numbers/length_during_push_twin.lyr).
  [growing.lyr](growing.lyr) reads the old length after the first argument because [that
  argument may shrink `xs`](../../tests/soundness/numbers/length_during_push.lyr). On
  `ok`, push adds 1 and append adds slice length ([empty
  slice](../../tests/soundness/numbers/empty_append.lyr),
  [twin](../../tests/soundness/numbers/empty_append_twin.lyr)); discarding the result
  proves no growth. `push` and `try_push` of `env.std.vec` follow this rule, but
  `try_push` may find [no slot](../../tests/soundness/numbers/length_after_try_push.lyr).
- **Checked growth helpers.** A single-clause helper forwarding both inputs to
  `vec.push`/`vec.append`, matching the result, returning `()` on `ok`, and calling
  `fail` on `err` proves growth by
  [1](../../tests/soundness/numbers/length_after_add_twin.lyr) or [slice
  length](../../tests/soundness/numbers/length_after_extend_twin.lyr) on normal return
  (returning on both arms [leaves
  checks](../../tests/soundness/numbers/length_after_add.lyr)).
- **Fresh vecs, builders, and inner slots.** For `let xs := mut (vec.empty_in r ());`,
  [inserted.lyr](inserted.lyr) tracks the next insertion index; a checked helper push
  places a [moved vec](../../tests/soundness/numbers/moved_inner_twin.lyr) there and
  later pushes [preserve earlier
  slots](../../tests/soundness/numbers/inserted_inner.lyr) (outer and inner indices
  still need separate proofs; fallible pushes keep earlier elements but drop the next
  index). [vec_builders.lyr](vec_builders.lyr) recognizes single-clause builders
  creating a fresh vec, pushing one item via a checked helper, and returning that local
  ([ignoring refusal](../../tests/soundness/numbers/built_inner.lyr) fails; for nominal
  records, only [the selected field's
  initializer](../../tests/soundness/numbers/member_inner.lyr) supplies the bound). At
  literal indices, [assignment](../../tests/soundness/numbers/changed_inner_twin.lyr),
  [`mem.replace`](../../tests/soundness/numbers/replaced_inner_twin.lyr), and
  [`mem.swap`](../../tests/soundness/numbers/traded_inner_twin.lyr) propagate known
  lengths; writes to unknown indices drop saved elements; `with alloc` preserves
  incoming lengths while tracking [inner
  writes](../../tests/soundness/numbers/scoped_inner.lyr). The table holds 8 rows per
  proof (branch-local; overflow falls back to normal proofs).
- **Exchange and replace helpers.**
  - [vec_exchanges.lyr](vec_exchanges.lyr): a single unguarded clause forwarding both
    arguments to `mem.swap` swaps known lengths for [`trade x
    y`](../../tests/soundness/numbers/forwarded_swap_twin.lyr) and [`(trade x)
    y`](../../tests/soundness/numbers/grouped_swap_twin.lyr) (a second swap [breaks
    it](../../tests/soundness/numbers/forwarded_swap.lyr)). A helper building a fresh
    `ys`, pushing one nonempty vec (passing only names other than `ys` and numerals to
    the builder), and swapping `xs[i]` with `ys[0]` proves `xs[i]` exists with [positive
    length](../../tests/soundness/numbers/returned_swap_twin.lyr) on normal return (not
    [other slots](../../tests/soundness/numbers/returned_slot.lyr)).
  - Wrappers for
    [`mem.replace`](../../tests/soundness/numbers/forwarded_replace_twin.lyr) (new value
    first or last) preserve the previous length on the [returned
    vec](../../tests/soundness/numbers/replace_result_twin.lyr) at literal slots when
    the replacement is a name or `vec.empty_in p ()` with a named provider (general
    expressions can [mutate the
    slot](../../tests/soundness/numbers/replace_result.lyr)). A [fresh mutable
    local](../../tests/soundness/numbers/mut_replace_result_twin.lyr) inherits that
    length independently of later
    [pops](../../tests/soundness/numbers/mut_replace_result.lyr). Binding the old value
    from replacing a literal slot with a checked nonempty vec and returning `()` proves
    [both bounds](../../tests/soundness/numbers/returned_replace_twin.lyr) (an [empty
    replacement](../../tests/soundness/numbers/returned_replace.lyr) gives no positive
    length).
- **Prefix-preserving helpers.** [vec_prefixes.lyr](vec_prefixes.lyr) proves that a
  single unguarded two-input helper that only grows or measures a mutable vec preserves
  its old elements (e.g.,
  [destination](../../tests/soundness/numbers/shifted_prefix_twin.lyr) vs shrinking
  [source](../../tests/soundness/numbers/shifted_prefix.lyr)), following at most one
  further helper with a 64-node budget. Possible growth drops the next insertion index;
  [shared inputs](../../tests/soundness/numbers/measured_prefix_twin.lyr) keep it under
  shared-loan rules.
- **Pop and truncate.** Direct `vec.pop xs` on a local with known length leaves empty
  vecs empty and decrements nonempty ones: `1 < vec.len xs` proves [`xs[0]` after 1
  pop](../../tests/soundness/numbers/length_after_pop_twin.lyr), not
  [`xs[1]`](../../tests/soundness/code/proved_numeral_then_pop.lyr) or [`xs[0]` after 2
  pops](../../tests/soundness/numbers/length_after_pop.lyr); [`3 < vec.len
  xs`](../../tests/soundness/numbers/length_after_three_pops.lyr) proves `xs[0]` after 3
  pops. Direct `vec.truncate n xs` (with known old length and numeral or known immutable
  local `n`) sets length to `min(old, n)`: reading `xs[1]` requires [both above
  1](../../tests/soundness/numbers/truncate_length_twin.lyr) and `n > old` cannot grow
  the vec. Both rules apply to [in-place
  loans](../.x/tests/operations/storage/loans.lyr) (`vec.pop (mut xs)`, `vec.truncate n
  (mut xs)`, `vec.push x (mut xs)`), allow proving later indices when the signature
  omits `fail bounds` ([displaced
  vecs](../../tests/soundness/numbers/pop_displaced_twin.lyr); [truncating to
  0](../../tests/soundness/numbers/pop_displaced.lyr) drops the proof; inferred rows
  keep the effect), and apply to literal-indexed inner vecs via
  [field_lengths.lyr](field_lengths.lyr) ([truncate
  inner](../../tests/soundness/numbers/truncate_inner_twin.lyr); [aliasing
  `xs[i]`](../../tests/soundness/numbers/truncate_alias.lyr) drops recorded inner
  lengths).
- **Field lengths.** `i < vec.len p.xs` (and `q.p.xs`) persists behind `ref` or
  never-exclusively-lent locals, and for other `p` while `p` appears only in
  length/element accesses, element/other-field writes (e.g., `p.xs[i].y := e;`, `p.a.y`,
  `p.b.x`), shared arguments, or numeric fields. [field_writes.lyr](field_writes.lyr)
  checks paths after the right-hand side runs (so popping `p.a.x` there ends the proof,
  as do writes to `p.a.x`, `p.a`, or `p`, pushes, and exclusive calls; see
  [MEM.FACT](../.x/tests/ownership/evidence/lengths.lyr)).
  [field_lengths.lyr](field_lengths.lyr) holds 8 lengths per declaration; overflow
  requires `fail bounds`.

## Fixed storage and tail guards

[vec_storage.lyr](vec_storage.lyr) checks direct calls imported from `env.std.vec`
([chapter 43](../.x/spec/43-operations.md#collection-storage)):

- **`fixed` owners.** `fixed` takes an element type (8/16/32/64-bit integer, `bool`,
  `char`, `f32`, `f64`, or `unit`/`()`), a literal extent `<= 65535` (part of the type),
  and `()`. Supported calls: `try_push`, `pop`, `view`, `spare`, and
  [members](../.x/tests/operations/storage/members.lyr) `vec.len`, `vec.capacity`,
  `vec.view`, `vec.pop`, `vec.truncate`, `vec.turn`. Only growable vecs support `push`,
  `append`, and `reserve`. Calls require a named owner with copyable, loan-free,
  owner-free elements (or an [in-place loan](../.x/tests/operations/storage/loans.lyr)
  like `vec.len (ref xs)` or `vec.pop (mut xs)`; mutating calls reject `ref xs`).
  `reserve` also takes a [field](../../tests/stdlib/vecs/storage/reserved_field.lyr) of a
  record, but no [element](../../tests/stdlib/vecs/storage/reserved_element.lyr) of a vec.
- **Pouring.** `vec.pour n ys xs` [moves
  elements](../.x/tests/operations/storage/pours.lyr) from fixed `ys` into growable `xs`
  (inferring `xs`'s element type if omitted). A fixed `xs` is a type error even if
  elements fit. Pour keeps `ys`'s slots and may shorten `ys`, invalidating prior guards
  on both vecs.
- **Indexing and ranges.** `xs[i]` follows growable rules
  ([elements.lyr](../.x/tests/operations/storage/elements.lyr)); length never exceeds
  extent, so `xs[3]` on extent 3 is a type error, free slots hold no element, and
  unproved indices request `fail bounds`
  ([beyond.lyr](../../tests/stdlib/vecs/storage/beyond.lyr)). `xs[a..b]` and `mut
  xs[a..b]` follow [slices.md](slices.md)
  ([ranges.lyr](../.x/tests/operations/storage/ranges.lyr)); on extent 3, `xs[0..4]` is
  a type error while `xs[3..3]` is an empty checked range
  ([overrun.lyr](../../tests/stdlib/vecs/storage/overrun.lyr)). Live slices block
  `try_push`, `pop`, and `spare`.
- **Growth.** [`try_push`](../.x/tests/operations/storage/try_pushes.lyr) adds 1 or
  finds all slots [in use](../../tests/soundness/numbers/length_after_full_push.lyr):
  `err` proves the last slot, and `xs[0]` needs no guard. For `s` slots, lengths go from
  `n` to `m` with `s * n + s <= s * m + n`, not with a [`∨`](../prove/README.md#cases).
- **Tail guards (`spare`, `write`, `put`, `finish`).** `spare` borrows the owner
  exclusively until cleanup or `finish`. Checked `write` may return the element; `put`
  invokes [vec_room.lyr](vec_room.lyr) to prove free capacity:
  - A fresh fixed owner starts with its full extent free. On a growable owner,
    propagating `(reserve k xs)?` (literal `k`), the `ok` arm of a `match` on it, or
    code after a `match` whose other arms all `fail` guarantees `>= k` free slots
    ([granted.lyr](../.x/tests/operations/storage/granted.lyr)). Smaller reservations
    preserve larger guarantees; ignoring `reserve` adds none.
  - On a growable owner the elements may own storage, as `box u32` does: `reserve` and
    `spare` take any element that `push` takes. An unfinished guard drops what it wrote,
    the last element first. So the effects of their destructors count where a guard may
    end, also behind a call that writes a letter's elements. A guard takes a [new
    owner](owned_paths.md#vec-elements) with a destructor as `push` does.
  - Direct [moves](../.x/tests/operations/storage/moves.lyr) transfer the loan and room
    (`let held := tail; let rest := mut held`; `mut tail` reborrows under [chapter
    21](../.x/spec/21-resources.md)).
  - Each possible insertion or private write spends 1 slot even if its result is
    ignored. `pop`, `view`, `reserve`, indexing, and members other than
    `vec.push`/`vec.append`/`vec.pour` spend 0. `pour` spends destination slots and adds
    no source room because allocation may fail
    ([pours.lyr](../../tests/stdlib/vecs/storage/pours.lyr)). Arguments before the owner
    and pipeline inputs run first and can invalidate room
    ([room_behind_pipe.lyr](../../tests/soundness/numbers/room_behind_pipe.lyr));
    [in-place loans](../../tests/stdlib/vecs/storage/loans.lyr) spend like bare names. A
    guard inherits the owner's bound; only `finish` returns remaining room, while an
    unfinished guard leaves the owner unchanged
    ([remaining.lyr](../../tests/stdlib/vecs/storage/remaining.lyr)).
  - Unrelated steps preserve room
    ([remaining.lyr](../.x/tests/operations/storage/remaining.lyr)); plain `match` arms
    start from the post-scrutinee bound and merge with the minimum across arms; guard
    conditions or unknown uses touching owner/tail drop the bound. Loops/clauses require
    a fresh guard (and fresh fixed owner, or an in-loop `reserve` for growable owners)
    per turn ([room.lyr](../.x/tests/operations/storage/room.lyr),
    [guards.lyr](../.x/tests/operations/storage/guards.lyr)).

## Not yet

- `reserve` needs a known element layout in the
  [evaluator](../interpret/storage.md#vecs) and
  [generator](../generate/vecs.md#fixed-storage-and-tail-guards), so a
  [first use](../../tests/stdlib/vecs/storage/reserved_first.lyr) that leaves the element
  open runs through Coda alone. [Collectors](../std/iter.md#collecting-into-a-vec) take slices or explicit folds.
- Partially applied or first-class primitive members are unsupported. `alloc_error` has
  no specified constructors or copyability, so only a name or `_` matches it and a
  second use is unsupported.
- Fixed owners do not support owning elements. Tail guards, `pop` of `env.std.vec` and
  `?` end prior index/range proofs on both. A guard reaches past seven pushes in a row
  ([limits](../prove/README.md#limits)); without one, filling four slots by `try_push`
  does not prove `xs[3]`. Owners inside larger expressions (`vec.len xs + 1`,
  `xs[0..vec.len xs]`) keep no free slots for later `put`.
- Nested loans (`mut (mut xs)`) are unsupported. Self-recursive functions must write
  bare `i < vec.len xs` rather than `vec.len (ref xs)` to prove termination.
- Lengths bound via `let` (`let n := vec.len xs; xs[n]`), behind conversions, or via
  another name for the same vec are not refuted statically, and an arm that pushes
  leaves length open in later arms; all raise `bounds` at run time.

### Test suites

- [vecs.lyr](../.x/tests/ownership/allocation/vecs.lyr) (MEM.ALLOC from 101 on),
  [vec_regions.lyr](../.x/tests/ownership/allocation/vec_regions.lyr),
  [vec_appends.lyr](../.x/tests/ownership/allocation/vec_appends.lyr),
  [vec_truncates.lyr](../.x/tests/ownership/allocation/vec_truncates.lyr),
  [vec_functions.lyr](../.x/tests/ownership/allocation/vec_functions.lyr).
- [vec_inner.lyr](../.x/tests/ownership/allocation/vec_inner.lyr) (`inner_vec_*`),
  [vec_bounds.lyr](../.x/tests/ownership/allocation/vec_bounds.lyr),
  [vec_lent.lyr](../.x/tests/ownership/allocation/vec_lent.lyr),
  [vec_fields.lyr](../.x/tests/ownership/allocation/vec_fields.lyr),
  [vec_places.lyr](../.x/tests/ownership/allocation/vec_places.lyr),
  [vec_field_parts.lyr](../.x/tests/ownership/allocation/vec_field_parts.lyr),
  [vec_field_guards.lyr](../.x/tests/ownership/allocation/vec_field_guards.lyr)
  (`field_*`).
