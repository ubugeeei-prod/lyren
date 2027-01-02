# Effects and handlers

A function can ask its caller for a value. The function type records the question and a handler supplies the answer.

## Trace the request {#section-1}

```lyren
let env.core.(arith.(div), num.(u32))

let rate : () -> u32 / rate

let total : u32 -> u32 / rate :=
 // ^?
  | net -> net + div (net * rate ()) 100
```

The input to `total` is a price. The result is a number. The part after the slash says the calculation can ask for a rate. The expression `rate ()` makes that request.

## Supply an answer {#section-2}

```lyren
let env.core.num.(u32)

let taxed : u32 -> (() -> a / (rate, e)) -> a / e :=
 // ^?
  | percent -> (
    | (rate () k) -> k percent
    | x           -> x
  )
```

In the block of `with taxed 10`, the first clause receives the request of `total 200`. Calling `k 10` resumes the suspended calculation with 10. The result is 220. Replacing 10 with 19 gives 238. The final clause passes the finished value through.

Compare `(rate, e)` with the remaining `e`. This handler answers requests for the rate. It leaves other effects for an enclosing context.

## Check the contract locally {#section-3}

```sh
lyr=$(cat .work/boot-path)
"$lyr" run lyren/compiler/examples/next/effects.lyr
"$lyr" check lyren/compiler/examples/next/reject/effects.lyr
```

The rejected version omits `/ rate` from the type of `total`. The checker reports N30. Handler support is partial. For example, a clause cannot store the continuation for later. These operations are unavailable in browser S0.

## Change the value passed to the continuation {#trace-rate}

Hold the price at 200 and try rates of 0, 5 and 19. Pause at `rate ()` and substitute each answer there. For 5 the remaining calculation is `200 + div (200 * 5) 100`. The three totals are 200, 210 and 238.

Pass the rate to `k`. Passing the total 210 would combine it with the price again. If the continuation is hard to visualize, copy the expression and leave a single blank where the request stood.

## Follow both results back to main {#two-results}

In the [local run](#section-3), why does the transcript end in `value ()` when the two totals are 220 and 238? Start inside the first log message. The operation returns 10 to the multiplication. The product is 2000, the tax is 20 and the handler's last clause receives 220. That number fills the hole in the message.

The second message starts a fresh calculation at 200. Its product is 3800, so it prints 238 after the country name. The last action of `main` is to log that message. Its result is `()`. To inspect the number directly, replace the body of `main` with `with taxed 19` followed by `total 200`. Now the result itself is 238.

What if the first message shows 620 for a rate of 5? Work backwards. The extra 420 is twice 210, so the [continuation](#trace-rate) received 210 as its percentage. Pass 5 instead. The calculation itself will add 10 to the price.

## Find the boundary that needs a rate {#missing-rate}

The [rejected program](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/effects.lyr) already wraps its call in `with taxed 10`. Why does N30 point to the signature of `total`?

Read from the request outwards. The multiplication needs a number, so `rate ()` must run before the multiplication finishes. Nothing inside `total` answers it. A caller reading `u32 -> u32` would have no warning that it needed a handler. Restore `/ rate` there. Only after crossing the [handler](#section-2) can the caller leave that request out of its own row.

## Give one item a different rate {#nearest-rate}

Price two items at 200 each. Put the whole sum under `taxed 10` and wrap just the second `total 200` in `with taxed 19`. Which of the two handlers sees the second request?

The [nearest matching handler](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/effects/handlers/requests.lyr) answers. The first item costs 220. The inner handler supplies 19 for the second, so 238 enters the sum and the bill is 458. The outer handler receives no further request for that item. Remove the inner handler and the two separate requests both get 10, giving 440. One entry in the effect row can cover several requests.

## Count an interrupted import as an attempt {#count-attempts}

An importer uses the number of attempts to decide whether to retry a row. If it stops on the first row, the caller needs both the failure and a record of that first attempt. Open [the ordered case in EFF.HANDLE.016](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/effects/handlers/requests.lyr#L91-L130). Which function gives the caller enough information, `main` or `other`?

Both call `work`. It reads the current count with `get ()`, adds one, sends the new count to `put` and always interrupts the job with `stop ()`. Its effect row lists all three operations. The handler `keep` handles the two counter operations and `caught` handles the interruption.

## Separate the two arguments that resume the job {#counter-arguments}

Draw two columns on paper. Label them “count to remember” and “answer to the requesting expression”. Fill them from left to right with the two arguments after `k` in each clause of `keep`. Starting at zero, `k s s` in the `get` clause puts 0 in both columns. The addition uses the right zero. The left zero stays in memory until the next request.

Next comes `put 1`. The call `k t ()` puts 1 on the left and `()` on the right. Once the write finishes, `work` can proceed without getting the new count back. Now look at the `stop` clause. An underscore occupies the continuation's place. There is no next row to fill in. The handler `caught` returns `err ()` without resuming the job.

## Decide where to wrap the failure {#counter-order}

In `main`, the inner `caught` returns `err ()`. The outer `keep` receives that value as `x` in its final clause. Read the left column and form `(x, s)`. This gives the fixture's expected `(err (), 1)`. The caller can use 1 to decide whether to retry.

In `other`, `keep` sits inside. The interruption reaches the outer `caught` without returning to the clause that builds the pair. In the type `result ((), u32) ()`, only the success case has room for a count. We can deduce that this failure gives `err ()`. That tells us neither that the count went back to zero nor that any external writes were undone.

## Count only successful rows {#counter-policy}

Start at 4 and replace the final `stop ()` with `()`. What does each function return? Which type would you choose to make a count available for reporting only on success?

The first function wraps the success first, giving `(ok (), 5)`. The second builds the pair first, giving `ok ((), 5)`. With the second type, the caller can extract 5 only in the success branch. Restore the interruption with the same starting count. Now the first gives `(err (), 5)` and the second gives `err ()`. The difference determines which counts the report can include.

## Which row stopped the import? {#import-rows}

[Run the importer](/playground/?example=full/import_rows). Both reports use the same `load`. It adds the quantities one line at a time. Before parsing a line, `add` records an attempt with `put (get () + 1)`.

The third line is `?`. The audit prints `attempted 3`, so we know which line to fix. The summary can report only the error. Neither report includes the partial total of 20.

Replace `?` with `3` and run again. Both reports now give 30 units for four rows. Try `4294967295` instead. That quantity fits in a `u32`, but adding it to 20 fails. Which report still tells you where to look?

## Read a long effect row {#named-rows}

The [HTTP server](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/http/app.lyr) can refuse a request or run out of memory. Only the first failure becomes an HTTP error reply. In this smaller example, input 0 reports a missing note with code 4. Input 1 deliberately raises a memory failure. Which failure leaves the handler in `respond`?

```lyren
let env.core.(
  effect.(attempt, diverge, effect, fail, state),
  failure.(oom),
  mem.(alloc),
  num.(u8, u32),
  result.(err, ok),
)

let note_store : effect := (state, alloc, fail oom)

let read : u32 -> u32 / note_store, fail u8, diverge :=
  | 0 -> fail (u8 4)
  | 1 -> fail (oom ())
  | n -> n

let respond :=
  | (n : u32) : u32 -> match with (attempt u8) (read n) with
    | ok value -> value
    | err _    -> 404

let {pub} reply : u32 -> u32 / state, alloc, fail oom, diverge :=
  | n -> respond n

let main :=
  | () -> (reply 0, with (attempt oom) (reply 1), reply 7)
```

Start at `read`. Expand `note_store` to get `state, alloc, fail oom`. Two more entries follow in the signature, `fail u8` and `diverge`. Naming the shared work leaves the additions visible. These five entries say what a call may do. One call can use fewer.

In `respond`, the clause gives the input and result types and leaves the effects to inference. The handler removes only `fail u8`, so the inferred row is `state, alloc, fail oom, diverge`. The public signature of `reply` states those four entries explicitly. If the shared row grows later, the checker can point out the change at this boundary.

Save this program as `notes.lyr` and run `lyr run notes.lyr`. The result is `(404, err oom, 7)`. The first failure reaches the handler in `respond`, the second reaches the handler in `main`, and the last call succeeds.

Try two edits separately. Remove only `fail oom` from `reply`. The diagnostic names the call that still needs it.

```text
Calling respond can raise oom. Handle it here or include fail oom in the result row
```

Restore that entry. Now import `log` from `env.core.effect` and add it to `note_store`. Leave every function body alone. Why does the checker point at `reply` again? The signature of `read` now permits logging. The handler in `respond` still handles only `fail u8`, so the new effect reaches the public boundary. Compare [the four cases](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/effects/rows/named.lyr) in EFF.ROW.832–835.

## Sources {#section-4}

:::sources
[effects.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/effects.lyr) ·
[N30](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/effects.lyr) ·
[Transcript](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) ·
[Handlers](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/handlers.md)
:::
