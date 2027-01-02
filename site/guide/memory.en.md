# Memory and lifetimes

This page explains when a caller can use a value again after a call, and when its storage is given back. Trace who owns the value, where each borrowed view is used for the last time and which arena supplied the storage.

## Ownership, copies and moves {#ownership}

A record copies if all its fields copy. In [owners.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/owners.lyr), the page count is a `u32`, but the title is a `string` that owns its text. Passing the whole book by value moves it. The parameter type tells you what happens even when the function reads only one field.

```lyren
let env.core.(
  mem.(ref),
  num.(u32),
  text.(str, string),
)

let title : ref book -> str :=
  | b -> string.view b.title

let shred : book -> u32 :=
  | b -> b.pages
```

The caller writes `title novel` twice and then `shred novel`. The two shared loans let it print `Lyra` twice. The last call takes ownership and returns 212. In [the rejected version](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/owners.lyr), N30 marks the second `novel` in `shred novel + shred novel`. The first call already took the entire record. A function that only needs to inspect the page count can take `ref book` instead.

## Shared and exclusive loans {#loans}

A `ref t` input borrows for reading. A `mut t` input needs exclusive access to a place that can change. A shared loan cannot supply it. While an exclusive loan is still needed, even a read of the same place by another route conflicts. A call can also return a value that keeps a loan alive.

Read the [result type](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/loans.md) to find which loans survive. For `pick : ref t -> ref t -> ref t`, using the result of `pick x y` keeps both inputs borrowed because either could supply the result. A tuple or an option holding the result carries that obligation too. Returning a count such as `u32` keeps neither loan.

## Named regions and the last use {#regions}

In `left : ref {r} t -> ref t -> ref {r} t`, the repeated `r` connects the result to the first input. If you keep `left x y` for later, that result still borrows `x`. It leaves `y` free. The checker uses the signature at the call site, even if you can see which argument the body returns.

The [region rules](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/rules.md) also use names for writes. A write through `mut {r} t` has effect `state r`. The broader `state` covers that effect. The converse fails because an unspecified write could affect a different region.

## Slice ranges and bounds {#slices}

`xs[a..b]` borrows elements starting at `a` and stopping before `b`. With numeral bounds, `packet[1..4]` on an array of four bytes has type `slice u8 3`. A parameter of type `ref (slice u8)` can read the view without knowing its length in advance. `slice.len` counts elements as a `u32`. Write the range explicitly. The [checker](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/slices.md) does not yet supply a slice automatically for an array.

In [frames.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/frames.lyr), `packet[0..1]` is a valid loan. Reading index 1 of that view would still go past its end. The guard `2 ≤ slice.len xs` proves both reads. [Weakening it to 1](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/frames.lyr) gives N30 at the second read. For a dynamic range, establish `a ≤ b` and `b ≤ slice.len xs` or allow the runtime bounds failure where the checker can insert a check.

## Box allocation and arena capacity {#allocation}

[arenas.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/arenas.lyr) selects a provider for two allocations. The capacity counts slots. A box owns its payload and uses one slot.

```lyren
let env.core.(mem.(alloc, arena, box), num.(u32))

let main :=
  | () ->
    let scratch := arena 4
    with alloc scratch
      let first  := box 1
      let second := box 2
      count first second

let count : box u32 -> box u32 -> u32 :=
  | a b -> 2
```

`count` returns the literal 2. It never measures the remaining capacity. With only one slot the second request would fail with `oom` before `count` could return. The [reference evaluator](https://github.com/lyren-lang/lyren/blob/main/lyren/interpret/storage.md) never falls back to the heap on exhaustion. Even dropping a box leaves its slot spent in this arena. `box e` evaluates `e` before requesting storage. `box.init e` requests storage first and skips `e` if that request fails.

## Escaping an arena through a cell {#escape}

Locals end in reverse binding order. In [reject/arenas.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/arenas.lyr), the cell `kept` is bound before `scratch`. Storing `box 1` in that cell under `with alloc scratch` would leave the cell holding a box after its arena ended. Discarding the result of `cell.set` still leaves the box in the cell.

The [transcript](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) records N30 at `with`. Adding slots cannot extend a lifetime. To keep only a count, finish using the boxes inside the scope and return the number as above. The [storage rules](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/regions.md) distinguish this rejected escape from unsupported cases such as using `mem.replace` to put the box in an older place.

## Exercise — find the conflicting element {#exercise}

Take the mutable array `[1, 2, 3, 4]` in the [slice tests](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/ownership/borrows/slices.lyr). Bind `a` to `mut xs[0..2]` and `b` to `mut xs[2..4]`. What does `a[0] + b[1]` give? Can you start `b` at 1 if the final expression still reads only those two positions?

The original sum is 5. Moving the boundary makes both loans claim index 1, even though the final addition would read original indices 0 and 2. The whole ranges matter. Save `a[0]` as a number before borrowing `b` and never use `a` again. The loans now run in succession and the new sum is 4. For unknown bounds the checker conservatively assumes overlap.
