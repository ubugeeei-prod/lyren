# Operations and handlers of a program

Support in the [checker](README.md), [evaluator](../interpret/), and generator for [program operations](../.x/spec/28-computation.md#operations-of-a-program) and [handlers by clauses](../.x/spec/28-computation.md#handlers-by-clauses).

```lyren
let env.core.num.(u32)

let ask : () -> u32 / ask

let give : u32 -> (() -> a / (ask, e)) -> a / e :=
  | n -> (
    | (ask () k) -> k n
    | x          -> x
  )

let main : () -> u32 :=
  | () -> with give 21
    ask () + ask ()
```

`main` evaluates to `42`. See [requests.lyr](../.x/tests/effects/handlers/requests.lyr) and [promises.lyr](../.x/tests/effects/handlers/promises.lyr).

| Form | Checker & evaluator | Generator |
| --- | --- | --- |
| `with h (body)` for function `h` | Yes | Yes |
| Returning op (`ask : () -> u32 / ask`), tail `k` with handler-input state, or work after `k` (`k n + 1`) | Yes | Yes |
| Non-returning op (`stop : u32 -> a / stop`) | Yes | Yes |
| [Host operation](host.md) (`(give_text _ _ k)`), except `give_turn` and `pass_time` | Yes | Yes |
| [Entry with parameters](#entries-with-parameters) (`get s`) | Yes | Yes |
| `let _ := with h;` (any other handler) and `let _ := with defer e;` ([delayed cleanup](results.md#delayed-cleanup)) | Yes | Yes |
| Storing or passing `k`, or an operation with `async` | No (`unsupported`) | No |

What a [type for a stored `k`](../../tests/soundness/sources/effect_papers.md#a-type-for-a-stored-rest)
would have to say, and how these rules compare with three papers, stands with the attacks.

## Limits and borrow rules

- **Plain data crossing**: operation inputs and answers must be plain data (numbers, bools, texts, bytes, and products/options/results/records/sums of them). No loans, functions, boxes, recursive sums, or type parameters cross to a handler except entry parameters and borrowed vecs of `pour_input`, `pour_file`, `pour_open`, `pour_random` (a clause may append bytes before `k`).
- **Non-returning requests lending `str`/`bytes`**: lending a local of the requesting function/clause rejects `region` (`lost_request` in [requests.lyr](requests.lyr)). Directly inside `with h (body)` (outside closures/futures), a request may lend an outer place when `h` is a unit function (optionally partially applied), a plain/aliased local holding one with a remaining input, a `match` whose arms give such values, or a local clause value (with optional leading inputs) capturing only copies/shared views of non-loan-taking places (`lasting_clauses`, `clauses_run_within`, `clauses_given` in [handler_heads.lyr](handler_heads.lyr)) — provided no given input keeps a loan and the answer contains no function ([EFF.HANDLE.192–194, 198–200, 272–277](../.x/tests/effects/handlers/lent.lyr), [282–291](../.x/tests/effects/handlers/locals.lyr), [292–296](../.x/tests/effects/handlers/local_clauses.lyr), [297–306](../.x/tests/effects/handlers/failing.lyr)). The answer holds what the request lent. If the signature of `h` names a failure with room for a loan, that failure holds it too and is judged where the scope stands, as `fail x` of the same loan is (`raise_answered` in [scoped.lyr](scoped.lyr)). An `attempt` within the scope of the owner keeps the loan in its result, and any other failure rejects `ownership` at the request, whatever the clauses really fail with. Where the type does not tell that the payload holds the text (a bare `fail`, several payloads, a payload without a `str`, clauses in a local), a failure that leaves the scope of the owner is `unsupported` at the request, however the clause fails: also through `fail` as a value ([lost_request_rethrown_by_value](../../tests/soundness/effects/lost_request_rethrown_by_value.lyr), [by_local](../../tests/soundness/effects/lost_request_rethrown_by_local.lyr), [applied](../../tests/soundness/effects/lost_request_rethrown_applied.lyr)). For a plain call of such a function `check_unnamed` in [payloads.lyr](payloads.lyr) asks at the end of the unit whether anything raises a loan, and each `fail` that is not the head of a call counts ([failure_by_value](../../tests/soundness/effects/failure_by_value.lyr)). Other lent handler inputs or non-returning ops as values are unsupported.
- **Forwarding through callers**: inside a unit function (outside closures/futures), a non-returning request may lend an input (`lookup : str -> u32 / missing`); the checker propagates lent inputs across calls and recursive groups (`if_lent` in [lent_requests.lyr](lent_requests.lyr), [EFF.HANDLE.278–281, 853–858](../.x/tests/effects/handlers/callers.lyr), up to 256 waiting calls). Lending a local aliased to a loan marks all inputs (`unsupported` for local-lending callers); partial calls lending inputs or outer places (`lookup key`) are unsupported ([lost_request_partly_given](../../tests/soundness/effects/lost_request_partly_given.lyr)); `(stop text) 1` directly under its handler passes. Functions lending inputs cannot be used as values (`apply lookup t`).
- **Returning requests & post-`k` work**: naming a request's lent input after `k` rejects `region`; post-`k` work cannot name any clause binding with room for a loan ([settled.lyr](settled.lyr)), cannot fail, and in native code holds no provider-owned value and returns plain data. An owner or a `defer` of that work ends with it, and [its effects](../../tests/soundness/effects/cleanup_after_rest.lyr) count for the row of the handler. [One made before `k`](../../tests/elaboration/handlers/owner_before_rest.lyr) ends before the rest runs, if each path from there ends with the call of `k`. An owner that work after `k` could still read, and a `defer` before `k`, are unsupported. Only names, members, and numbers may precede `k` in post-`k` expressions (`n + k n`, not `f n + k n`; bind `let m := f n;` first); post-`k` work cannot appear under another handler, inside a function, or in a non-tail `match` arm. Returning a request's loan directly works (even shadowing an outer loan); returning a captured `str`/`bytes` when the computation returns a type parameter rejects `region`; other captured borrowed answers are unsupported ([lent.lyr](../.x/tests/effects/handlers/lent.lyr)).
- **Handler state & continuation linearity**: handler inputs hold no loans, functions, or linear duties; parameterized inputs like `s` in `keep` are marked via [loanless.lyr](loanless.lyr) (and [copied.lyr](declarations.md#copies-of-a-type-parameter) if reused in `k s s`), rejecting loan instantiations as `unsupported region`. Every path through a returning clause's `match`/`∧`/`∨`/[pipeline](images.md) must call `k` exactly once, as with [other moves](rules.md) ([EFF.HANDLE.195–196](../.x/tests/effects/handlers/after.lyr), [205–212](../.x/tests/effects/handlers/promises.lyr)); inner patterns shadowing `k` hide it ([inner_names.lyr](../../tests/elaboration/handlers/inner_names.lyr)); [guards](../.x/spec/06-guards.md) cannot use `k` ([EFF.HANDLE.201–203](../.x/tests/effects/handlers/promises.lyr)). Rests colliding with constructors/shadowing or unannotated `ok`/`err`/`box` atoms follow [outcome_inputs.lyr](../../tests/elaboration/handlers/outcome_inputs.lyr). Clause effects must be known (open-row callbacks disallowed).
- **Signatures, native code & evaluator depth**: handlers by clauses require signatures (a [local function](declarations.md#local-functions) may capture locals). Native handler state supports plain data or [owners](../generate/owners.md) in tuples/records; generic handlers need all arguments at the `with` site; non-returning ops require plain data (<= 14 words total), full application, and a determined computation result type. Each handler uses 6 evaluator nesting frames (8 with post-`k` work) out of [120](../interpret/README.md#limits-and-cost): max 19 nested handlers, or 37 recursive calls under one handler (vs 39), else `limit 7`; sequential requests use no extra depth.

## How it works

The parse filter rewrites operations and handlers into internal unspellable forms:

```text
let ask : () -> u32 / ask := | () -> REQUEST ()
let stop : u32 -> a / stop := | cause -> LOST cause
let keep : u32 -> (() -> a / (get, put, e)) -> (a, u32) / e :=
  | s c -> match ANSWERS (c ()) s (| s () -> (s, s)) (| _ t -> (t, ())) with
    | (s, x) -> (x, s)
let caught : (() -> a / (stop, e)) -> result a u32 / e :=
  | c -> match ANSWERS (c ()) with | err cause -> err cause | ok x -> ok x
let give : (() -> u32 / (ask, e)) -> u32 / e :=
  | c -> SETTLED (match ANSWERS (c ()) (| n -> LATER n (| r -> r + 1)) with | x -> x)
```

Multiple non-returning ops nest `err` results (`ok` for first). [Host ops](host.md#how-it-works) become `REQUEST[TAKE_TIME] ()` when handled anywhere; `left_open` ([requests.lyr](requests.lyr)) removes `clock` only when all `clock` ops have clauses.

| Responsibility | Module(s) |
| --- | --- |
| `REQUEST`/`LOST` emission, `with` desugaring (excl. `attempt`/`unsafe`/`scope`/`alloc p`) | [operations.lyr](operations.lyr), [bodies.lyr](bodies.lyr) |
| `ANSWERS`, `join_answers`, `k` linearity/marks, `LATER`/`SETTLED`, misplaced requests | [handlers.lyr](handlers.lyr), [rests.lyr](rests.lyr), [afters.lyr](afters.lyr), [misplaced.lyr](misplaced.lyr) |
| Row entries, exclusion pairs, lent inputs, handler typing/heads/post-`k` | [requests.lyr](requests.lyr), [lent_requests.lyr](lent_requests.lyr), [scoped.lyr](scoped.lyr), [handler_heads.lyr](handler_heads.lyr), [settled.lyr](settled.lyr) |
| Runtime execution & codegen | Evaluator [requests.lyr](../interpret/requests.lyr), [settled.lyr](../interpret/settled.lyr); generator [requests.lyr](../generate/requests.lyr), [leaving.lyr](../generate/leaving.lyr), [settled.lyr](../generate/settled.lyr) |

Operations are numbered from `first_operation` ([effect_names.lyr](effect_names.lyr)). `ANSWERS` checks `c ()`, removes handled entries, and adds clause effects; unhandled entries in `main` fail. **Leaving**: non-returning ops unwind like failures (no outstanding linear [duties](duties.lyr), ignored by `attempt` via `gather_effect_word` in [effects.lyr](effects.lyr); evaluator raises `value_left`). **Row exclusion**: `(ask, e)` and `(fail u8, e)` ([results.md](results.md#one-failure-of-several)) forbid `e` from holding or hiding the named entry ([EFF.HANDLE.030](../.x/tests/effects/handlers/promises.lyr), [handler_input_hides_request](../../tests/soundness/effects/handler_input_hides_request.lyr)). An annotation in a body may add an entry that the signature lacks. If a recursive call has used the function by then, that is unsupported ([entry_kept_out_late](../../tests/soundness/effects/entry_kept_out_late.lyr)).

`(async, e)` forbids `async` in `e` the same way, and `(¬async, e)` does so where the input itself may not wait either ([excluded.lyr](excluded.lyr), [EFF.ROW.836–845](../.x/tests/effects/rows/excluded.lyr)). Each pair of a letter and an entry stands in a table of [requests.lyr](requests.lyr), under the variable that the binder of the letter made, so a use, an alias or a joined arm keeps it. The [same order](../../tests/soundness/effects/async_kept_out_late.lyr) of an annotation and a recursive call is unsupported here.

Calling an arrow with row `(¬async, more, e)` needs an immediate answer to
`more` as well as to operations supplied through `e`
([chapter 28](../.x/spec/28-computation.md#rows)). This holds for a callback
and for a declared function with that row of its own. Order makes no difference.
A call that requests an operation while a value with a linear duty is open asks the same
way ([duties.lyr](duties.lyr), [EFF.HANDLE.954–965](../.x/tests/effects/handlers/duties.lyr)).
The checker reads the expanded row, so `let web : effect := (more,)` makes
`(web, ¬async, e)` ask for the same answer. Without a letter, `¬async` is
an effect error. The exclusion follows the letter throughout the signature.
The immediate answer to a named operation belongs to the arrow that
spells the exclusion. Other operations beside `e` in the result may wait.

A default of a record asks for each construction that leaves its field out, in
whatever way it is written, as `settings (size := 7,)`, `let r : settings :=
(size := 7,)` or `default ()`. If the field is given, the default asks for nothing
([asked_by_default_second_twin](../../tests/soundness/ownership/asked_by_default_second_twin.lyr)).
In the same way a call of a constructor carries the requests of the selected candidate,
including all its guarded clauses ([asked_by_clause_twin](../../tests/soundness/ownership/asked_by_clause_twin.lyr)).

The checker records the request when that arrow runs. In `with late (f ())`,
the clause of `late` must therefore answer at once, even if the caller has
another handler for the same operation. A handler by clauses checks its
implicit call `c ()` inside `ANSWERS` in the same way. Other clauses may
wait. A request from the answering clause goes to an outer handler. If the handler has
inputs and its computation may run tasks, no clause may wait, since the next request gets
the inputs only after the answer to this one. That is `unsupported effects`, as the
checker cannot tell whether two requests meet
([linear_slow_sibling](../../tests/soundness/effects/linear_slow_sibling.lyr)).

An unmarked callback such as `more` can meet a marked input. The input
then requires an immediate answer when the callee runs it. In the other
direction, an arrow that promises an immediate answer to a named request
cannot become an unmarked arrow. The checker reports `unsupported effects`
for that conversion, including inside a record, tuple or option. This
applies both to a written row such as `(more, e)` and to the open row
`e` in `apply : (a -> b / e) -> a -> b / e`. Solving the row records the
effects but cannot say which handler will answer the callback. Even
`with soon (apply f ())` is unsupported for such an `f`.

An inferred binding `let g := f` keeps the arrow, as does a type variable
that stands for the whole arrow. A match with no expected type keeps the
promise if either arm requires it. The resulting arrow requires immediate
answers to the named requests in its combined row. Thus either order of
`more` and `f` permits a call under `soon` and rejects one under `late`
([EFF.ROW.873](../.x/tests/effects/rows/steady.lyr)). A letter alone in
`(¬async, e)` keeps its exclusion through its binder wherever `e` occurs.

Only entries that the callee passes on reach its caller. A callback can
name `more` even when the callee answers it and its result row omits it.
At a direct call the checker opens the type parameters of the declaration's
outstanding requests together with its signature, so a promise for `get a`
can become one for `get u32`. The full entry must match. For example,
`get bool` cannot account for `get u32`, and an earlier `more ()` cannot
account for a callback's `more`. An eager argument checks its own calls.
Their promises still reach the handler through a pure enclosing call.
See [EFF.ROW.846–865](../.x/tests/effects/rows/steady.lyr),
[EFF.ROW.866–872](../.x/tests/effects/rows/answers.lyr) and
[update_asks_waiter](../../tests/soundness/effects/update_asks_waiter.lyr).

A function whose callback input carries a `¬async` promise must be called
directly with all its arguments. This includes a pipeline such as
`more |> change`. A function value's type cannot tell which handler will
answer the callback when the value is called. The checker therefore reports
`unsupported effects` for a partial application, a stored function or one
passed as an argument, even if its expected type has a pure row. It checks
the name after opening any local type parameters and before the expected
type can solve the row letter.

A clause literal can leave such a promise unanswered only if a full call
applies it directly or a local `let` binds it directly. Parentheses around
the clause make no difference. The call must pass the promise on, and
each use of the local name must satisfy the same direct call rule.
For an annotated `let`, the written type must carry the promise. A mark
on the clause parameter alone is invisible to callers of the local name.
Otherwise the checker reports `unsupported effects`, even for an inline
argument such as `pass f (| g -> g ())`. A clause that answers the request
itself, as in `pass f (| g -> with soon (g ()))`, can still be passed
as a value. See [EFF.ROW.874 and 878](../.x/tests/effects/rows/steady.lyr) and
[EFF.ROW.875–877](../.x/tests/effects/rows/answers.lyr).

The checker follows curried arrows through the last argument. If a record,
tuple or other result contains a function that takes such a callback, even
a full call gives `unsupported effects`. The caller could take that function
out and pass it to a different handler. A callback with `¬async` in its own
row can still travel in a value. For example, when a function takes
`option (() -> u32 / (¬async, e))`, wrapping `more` in `some` leaves the
enclosing call responsible for the answer, just as passing a stored
`some more` does. The constructor itself never calls the callback.

If two function types in the inputs share a letter constrained by `¬async`,
one function may handle requests from the other before they reach the caller.
This also applies to two fields of one record or tuple. The checker reports
`unsupported effects` even at a direct call, before checking its arguments.
Repeating the letter in the callee's result row alone still passes the
request to the caller.

The clause made for a `with` body runs under its handler. A closure written
there can run elsewhere or remain unused. A future awaited directly, or
as a child of a directly awaited `join`, runs under the current handlers.
A stored future or closure may settle its own requests with an inner
`with`. A local wrapper may also pass on promises that its callback
input and result row expose again at each direct call.
For any other outstanding request the checker reports
`unsupported effects` at the value, including a closure passed directly to a
handler. It also stops when a call could carry the request in its result
or a promised entry is absent from the call's effects. See the
[judgment cases](../../tests/compiler/judgments/prompts/bodies.txt).
An unhandled operation in `main` still gets the host error first. Any other
outstanding request there has no caller to answer it. The host answers an operation without `async`
at once, so its requests may reach `main`. Unresolved handler values and recursive interfaces with outstanding
requests remain unsupported.

## Entries with parameters

Parameterized entries like `get u32` use `type_entry` ([types.lyr](types.lyr)) / `new_entry` ([masks.lyr](masks.lyr)). `meet_around` and `meet_entries` ([entries.lyr](entries.lyr)) unify call unknowns with enclosing rows (including handler result rows for outward clause requests, enabling `c + c` in [entry_double.lyr](../../tests/elaboration/handlers/entry_double.lyr); inner functions keep their own row, [entry_inner.lyr](../../tests/elaboration/handlers/entry_inner.lyr)). Because the evaluator dispatches by operation name alone, two instantiations (`get u32`, `get string`) in one row or hidden by a letter are `unsupported` (allowed in separate rows, [EFF.HANDLE.127](../.x/tests/effects/handlers/entries.lyr)).

Entry type parameters get a crossing note ([sent.lyr](sent.lyr), checked again in `check_parameters` at unit end): generic wrappers like `both : t -> (t, t)` using `with keep v (get (), get ())` accept plain data and reject boxes (`unsupported effects`, or loans for non-returning ops; local-function params -> `unsupported`). For native monomorphization, settling `E` supplies entry type args (and unmentioned return params via `ask_untold` / `none` args via `ask_empty_inputs` in [indices.lyr](indices.lyr)) to [told.lyr](../generate/told.lyr); handler clause inputs use `type_open` ([arena.lyr](../syntax/arena.lyr)).

## In native code

Handlers push a dynamic link chain rooted at word `36` (`link_call` dispatches handler ID; word `0` chains to enclosing link; state words follow):

```text
let lr_ask := | (m : bytes) : (u32, u32, u32) -> (request_0 m (word_at m 36) (word_at m 36))
let request_0 :=
  | (m : bytes) (top link : u32) : (u32, u32, u32) -> match link_call m link with
    | 1 -> (let _ := set_word m 36 (block_word m link 0);
            let (status, value, second) := lr3_give m (block_word m link 3);
            let _ := set_word m 36 top; (status, value, second))
    | _ -> request_0 m top (block_word m link 0)
```

Synchronous requests with no post-`k` work allocate no frame; clauses allocate from the handler's enclosing provider; links free on exit or failure. Private handlers move inputs into the clause (kept across [pauses](../generate/resumes.lyr); on cancellation the clause drops inputs and clears the call ID so helpers like `close_u4` skip double-drop). Host requests add a `0` arm calling e.g. `host_time` (omitted when `main` forbids the host). Non-returning requests unwind with status `1` via `request_left`, running cleanups/arenas until `left_past` matches its link and reads handler inputs (which [cleanup](../.x/tests/effects/host/cleanup.lyr) may have updated, EFF.HOST.078); `attempt` forwards them via `left_on` using [raised.lyr](../generate/raised.lyr). `SETTLED` installs an outer dummy link where `LATER` pushes continuation blocks run in LIFO order by `settle_N` (dropped on unwind; costs 1 block per request).

### Turns of a clause

Pausing post-`k` functions retain their unstarted tail; pause point = `65543 + answer_row` ([EFF.HANDLE.867–876](../.x/tests/effects/handlers/answers.lyr)). A turn of a clause is one of the computation that asked, wherever the handler stands: if a scope body asks, its tasks go on before the clause does, as after a `give_turn ()` in the body ([EFF.HANDLE.941–948](../.x/tests/effects/handlers/bodies.lyr)).

- **Shared handlers across children**: stateless answers pause independently. Copyable-input handlers serialize clauses (waiters evaluate args once, queue in FIFO order across ops, and wake on `k`; [EFF.HANDLE.877](../.x/tests/effects/handlers/requests.lyr)). Cancelling a clause before `k` restores prior inputs (keeping performed effects); cancelling a waiter drops its args ([EFF.HANDLE.884–885](../.x/tests/effects/handlers/meetings.lyr)).
- **Shared single-box handlers**: allowed if every op either passes the box directly unchanged as `k`'s first arg ([retained_inputs.lyr](retained_inputs.lyr); handler retains box across pauses, clause gets empty slot; whole-group cancel drops body before box vs private handler in [EFF.HANDLE.890–891](../.x/tests/effects/handlers/owned.lyr)) or replaces it via a named helper taking it as sole first arg (`k (replace s n) n`; [EFF.HANDLE.895–906](../.x/tests/effects/handlers/replacements.lyr)). Helpers may pause before consuming or chain to another helper in position 1; cancellation reclaims the box and drops helper scratch locals before clause locals ([EFF.HANDLE.912](../.x/tests/effects/handlers/handoffs.lyr), [917–918](../.x/tests/effects/handlers/chains.lyr)).
- **Codegen & limits**: [answer_boxes.lyr](../generate/answer_boxes.lyr) allows one acyclic forwarding path per clause (skipping tail calls with no saved frame on cancellation). A helper may produce a replacement before its caller pauses again, and the answer may also pause (`k (replace s n) (give_turn (); n)`): for a copyable payload the handler keeps its last committed slot live until both arguments are ready, releasing the old box on success only if replaced, and unwinding the provisional value with other locals while restoring the prior input on cancellation ([EFF.HANDLE.927](../.x/tests/effects/handlers/pending.lyr): loser computes 7, next request still starts with 3 and adds 5). The moved input stays unavailable to the clause (`EFF.HANDLE.938`, [placement traces](../../tests/compiler/placement/futures.md)). For a payload with owners, recovery still requires the original box in a saved binding so its contents cannot have moved out. Links store last inputs, busy flag, and queue ends; waiter point = `answer_row + generate_answer_limit` ([queues.lyr](../generate/queues.lyr)). Other owning inputs and non-returning ops on shared pausing handlers remain `unsupported`.
- **Owners of a cancelled clause** ([chapter 28](../.x/spec/28-computation.md#cancelled-clauses), [EFF.HANDLE.949–951, 966–972](../.x/tests/effects/handlers/cancelled_owners.lyr)): [spent_owners.lyr](spent_owners.lyr) follows each owner that a clause gets, through names, products, constructors, arms, attempts and up to four calls of checked functions.
  - It rejects a wait behind a use in the clause itself, with the reason `cancelled`. Where nothing tells what became of the owner (a function value, a `mut` loan, a future, a use inside a called function), it accepts the clause.
  - Where every wait surely has the owner whole, request `E` says so with a row of the table of resolutions, the clauses and the clauses plus one. [kept_inputs.lyr](../generate/kept_inputs.lyr) takes such clauses if each owning input is a box of something plain or an option of one. The link keeps the words of the inputs, and a cancelled turn holds their slots while the frames of the clause unwind. No other turn has a hold, so each box still goes when the clause drops it.
  - The evaluator sees at cancellation whether each box is whole ([kept_owners.lyr](../interpret/kept_owners.lyr)). If one is gone, the next request and the end of the handler are `unsupported`, where the generator does not take the clause at all.
