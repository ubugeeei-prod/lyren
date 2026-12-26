# Effects and handlers

A function can ask its caller for a value. In the full dialect, the type records the question and a handler supplies the answer.

## Trace the request {#section-1}

```lyren
let rate : () -> u32 / rate

let total : u32 -> u32 / rate :=
 // ^?
  | net -> net + div (net * rate ()) 100
```

The input to `total` is a price. The result is a number. The part after the slash says the calculation can ask for a rate. The expression `rate ()` makes that request.

## Supply an answer {#section-2}

```lyren
let taxed : u32 -> (() -> a / (rate, e)) -> a / e :=
 // ^?
  | percent -> (
    | (rate () k) -> k percent
    | x           -> x
  )
```

In `with (taxed 10) (total 200)`, the first clause receives the request. Calling `k 10` resumes the suspended calculation with 10. The result is 220. Replacing 10 with 19 gives 238. The final clause passes the finished value through.

Compare `(rate, e)` with the remaining `e`. This handler answers requests for the rate. It leaves other effects for an enclosing context.

## Check the contract locally {#section-3}

```sh
lyr=$(cat .work/boot-path)
"$lyr" exec lyren/compiler/examples/next/effects.lyr
"$lyr" check lyren/compiler/examples/next/reject/effects.lyr
```

The rejected version omits `/ rate` from the type of `total`. The full checker reports N30. Handler support is partial. For example, a clause cannot store the continuation for later. These operations are unavailable in browser S0.

## Change the value passed to the continuation {#trace-rate}

Hold the price at 200 and try rates of 0, 5 and 19. Pause at `rate ()` and substitute each answer there. For 5 the remaining calculation is `200 + div (200 * 5) 100`. The three totals are 200, 210 and 238.

Pass the rate to `k`. Passing the total 210 would combine it with the price again. If the continuation is hard to visualize, copy the expression and leave a single blank where the request stood.

## Sources {#section-4}

:::sources
[effects.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/effects.lyr) ·
[N30](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/reject/effects.lyr) ·
[Transcript](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) ·
[Handlers](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/elaborate/handlers.md)
:::
