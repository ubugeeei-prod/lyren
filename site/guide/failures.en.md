# Recover from failure

Divide an unsigned integer into four equal parts. If a division would leave a remainder, report the number that could not be halved. Each request gets its own answer, even when an earlier request fails.

## Halve only even numbers {#halve}

Start at the bottom of [failures.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/failures.lyr). Copy the smallest operation first. Try 6 and 3 by writing their binary digits side by side.

```lyren
let env.core.(
  effect.(attempt, fail),
  failure.(oom),
  mem.(alloc),
  num.(u32),
  result.(err, ok, result),
  text.(string),
)

let env.std.io.(println)

let halve : u32 -> u32 / fail string, alloc, fail oom :=
  | n -> match n & 1 with
    | 0 -> n >> 1
    | _ -> fail "${n} is odd"
```

The mask `n & 1` keeps the lowest bit. For 6, written as 110 in binary, that bit is zero. The first clause shifts the bits one place to the right, leaving 11 in binary, or 3. For 3 the lowest bit is one. The second clause uses `fail` with the text `3 is odd`.

Shifting 3 directly would give 1 and lose the remainder. Testing the bit before shifting preserves the reason you could not split the number evenly. Zero passes the test and gives zero.

## Carry the failure through two calls {#quarter}

Place this definition above `halve`. Read the part after the slash in both signatures. Each function can give a `u32` on success or fail with a `string`.

```lyren
let quarter : u32 -> u32 / fail string, alloc, fail oom :=
  | n -> halve (halve n)
```

Work from the inner parentheses out. With 12, the first call gives 6 and the next gives 3. Stop there. The final answer can be odd because no third division is required.

With 6, the first call gives 3. The outer call then fails on 3. With 5, the inner call already fails, so the outer one gets no argument. Both calls can raise the same kind of failure. One `fail string` in the signature covers them both.

## Turn a failure into a result {#attempt}

[Try both divisions](/playground/?example=full/failures). Insert the entry point after the imports. Look at the line below each `with attempt`, one step further right. That entire calculation runs inside the attempt.

```lyren
let main :=
  | () ->
    let twelve := with attempt string
      quarter 12
    let six := with attempt string
      quarter 6
    println (told twelve)
    println (told six)
```

The [rules for results](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/results.md) give each attempt the type `result u32 string`. Write the values of `twelve` and `six` beside the two lines that pass them to `told`. The first is `ok 3`. The second is `err "3 is odd"`. Now the caller can inspect either outcome using ordinary patterns.

Try enclosing only the inner `halve` in an attempt on paper. Its output would be a result, while the outer `halve` expects a number. Keeping the attempt around the whole calculation lets both divisions work directly with numbers.

## Give both outcomes a message {#told}

Insert the missing definition of `told` between `main` and `quarter`. Follow the two values through its clauses.

```lyren
let told : result u32 string -> string / alloc, fail oom :=
  | ok n      -> "a quarter is ${n}"
  | err cause -> cause
```

The `ok` clause binds the number to `n` and inserts it into a sentence. The `err` clause takes the message already produced by `halve` and returns it unchanged. Both give `println` a string. A successful zero therefore has its own message and cannot be confused with a failed division.

## Read the recorded output {#output}

From the repository root with the local toolchain ready, run `lyr run lyren/compiler/examples/next/failures.lyr`. The [recorded output](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt#L14-L18) starts with `a quarter is 3` and `3 is odd`. The same number plays two roles here. It finishes the first calculation and prevents the second from finishing.

The last line is `value ()`. The last step of `main` logs a message. The number 3 was consumed while making the first message, so looking for `value 3` would miss the successful division.

## Exercise — put the failure first {#order}

Change the first input to 10 and the second to 8 in a working copy. Predict both messages. Then try 5 in place of 10. Can you tell from the first message which division failed?

Ten halves to 5, so the first message is `5 is odd`. The next request still gives `a quarter is 2` because the first attempt already turned its failure into data. Starting with 5 gives the same first message, this time from the inner call. To distinguish the two requests, keep the original input alongside the message.

## Exercise — repair the signature {#signature}

In [the rejected example](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/failures.lyr), `main` calls `halve 12`. That input is even. Predict whether `lyr check lyren/compiler/examples/next/reject/failures.lyr` will accept the definition.

The [N30 diagnostic](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt#L19-L23) points at the signature of `halve`. Its body still contains `fail "odd"` for other inputs. Restore ` / fail string` after the result type. This describes what the function can do. To decide what to display when it fails, use the caller’s `with attempt` and `told` as above.
