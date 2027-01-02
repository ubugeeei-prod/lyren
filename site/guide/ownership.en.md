# Loans and moves

Read the same book twice, then hand it over. A change to one parameter type determines whether the caller can keep using a value.

## Read the signatures {#section-1}

```lyren
let env.core.(
  mem.(ref),
  num.(u32),
  text.(str, string),
)

let env.std.io.(println)

let book := (
  title : string,
  pages : u32,
)

let title : ref book -> str :=
 // ^?
  | b -> string.view b.title

let shred : book -> u32 :=
  | b -> b.pages
```

The full dialect treats this record as an owned value. `title` borrows the book for the read. The parameter of `shred` takes ownership of the book itself. Both calls can look identical at the call site.

## Follow the owner {#section-2}

```lyren
let main :=
  | () ->
    let novel := book (title := "Lyra", pages := 212)
    println "${title novel}"
    println "${title novel}"
    shred novel
```

After the first read, `novel` is available again. After the second, it can still be passed to `shred`. That final call consumes the record and returns the page count, 212.

## Find the invalid use {#section-3}

```sh
lyr=$(cat .work/boot-path)
"$lyr" run lyren/compiler/examples/next/owners.lyr
"$lyr" check lyren/compiler/examples/next/reject/owners.lyr
```

The second example tries `shred novel + shred novel`. N30 points at the second use. If the operation only needs a page count and callers should keep the book, choose a borrowed parameter such as `ref book`. These examples require the local full dialect. S0 has different storage rules.

## Mark the last use {#order}

Imagine calling `title novel`, `shred novel` and `title novel` in that order. Check each parameter for `ref`. The first read leaves ownership with the caller. The second call consumes the book. Even borrowing it for the third call now fails.

When the operation really consumes the book, finish the reads first. If all you need is the page count, design a function that borrows the book to read it. Decide by asking whether the caller still needs the book afterward.

## Follow the title into the log {#title-view}

[Run the book example](/playground/?example=full/owners). The field `b.title` owns a `string`. The function returns a `str` view into it. Try changing the return type to `string` and the body to `b.title`. N30 points to the attempted move out of a borrowed book. Restore both lines before continuing.

Follow the first call. The view refers to the letters in the book. The log message reads those letters and has no further use for the view. The second call can read the same letters. The transcript shows `Lyra` twice, then `value 212`. The number comes from the final call to `shred`.

## Save a result for later {#saved-result}

Suppose you bind `let label := title novel` using the file's version, call `shred novel`, then print `label`. The call to `title` has finished. Why does moving the book still fail?

Draw a line from the creation of `label` to its last read. The view [keeps the loan](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/loans.md#what-keeps-a-loan) across that whole interval. Moving the book in the middle would leave the final read without its owner. Print the label first. Once its last read is over, you can move the book even if the name is still in scope.

## Double the page count with one book {#double-pages}

The [rejected sum](#section-3) needs two numbers. Can you get 424 and still consume the book exactly once?

Bind `let pages := shred novel` and return `pages + pages`. The call transfers the book once and produces 212. A `u32` copies, so both operands are available. Binding `let other := novel` instead would move the book to `other`, leaving no book at `novel` for the first call.

If the book must stay on the shelf, use a reader of type `ref book -> u32` with body `b.pages`. Its numeric result holds no loan. You can keep that 212, hand over the book later and still use the number.

## Swap two boxes and record each turn {#turn-boxes}

Imagine a device with one boxed number on each side and a counter that advances with every swap. In [MEM.OWN.203](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/ownership/owners/refilled_parts.lyr#L51-L96), the record `pair` holds two values of type `box u32` and a number `n`. Write down the left number, the right number and the counter, in that order. Start with `(1, 2, 3)`.

One assignment of `p := turn p` gives `(2, 1, 4)`, two give `(1, 2, 5)` and three give `(2, 1, 6)`. Finally `eat` multiplies the left number by 100 and the right by 10, then adds the counter. That gives the expected 216. While each field fits in one digit, the hundreds digit tells you whether the sides have switched.

[Run the turns and replacement](/playground/?example=full/turns). Each `report` borrows the current pair. Remove one turn and its report to see the score change from 216 to 125. In `replace`, remove the assignment of the new pair. N30 now points to `p` in the last call to `eat`. The reports show the numbers. The fixture records which function destroyed each box.

## Count the boxes behind each return value {#turn-drops}

When 1 comes back to the left on the second turn, is the original box still there? The argument of `turn` has type `pair`, so evaluating the right side takes the entire contents of `p`. The function `get` borrows a box to read its number. Each `box` expression makes a fresh box for that number. The assignment puts a new record into `p`.

Count the initial two boxes and six more from three turns. That makes eight. Split the fixture's `destroys` sequence into groups of `pair, box, box`. Look up the function responsible at the same positions in `drops`. The first three groups belong to `turn` and the last to `eat`. Rebuilding makes the two reads simple, at the cost of fresh storage each time. The signature of `turn` lists `alloc` and the possibility of allocation failure, `fail oom`.

## Follow an assignment that fails halfway through {#replacement-failure}

[MEM.OWN.204](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/ownership/owners/refilled_parts.lyr#L99-L143) wraps `p := bad p` in `with attempt`. The function `bad` takes the old record and fails with code 2. Execution skips the following `u32 1`, so `r` holds `err 2`. By the time the caller sees the failure, `bad` has already destroyed the old record and its two boxes.

Write a record representing `(4, 5, 6)` into the vacant place. Destroying the old boxes during this assignment would destroy them twice. After `eat` takes the new record, the program returns `(err 2, 456)`. The drop sequence lists `bad` three times and `eat` three times.

## The owner of the old record {#replacement-owner}

Omit the entire failing step and overwrite the initial record directly. Which changes will you see in the answer from `eat`, the total number of boxes destroyed and the function responsible for the first group?

In [MEM.OWN.205](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/ownership/owners/refilled_parts.lyr#L146-L183), the answer is still 456 and the total is still four boxes. This time `p` holds the old value right up to the overwrite. The function doing the assignment, `main`, destroys that group. Only the first three entries in `drops` change from `bad` to `main`.

## Sources {#section-4}

:::sources
[owners.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/owners.lyr) ·
[N30](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/owners.lyr) ·
[Transcript](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) ·
[Full dialect](https://github.com/lyren-lang/lyren/blob/main/lyren/build/commands.md)
:::
