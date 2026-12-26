# Loans and moves

Read the same book twice, then hand it over. A change to one parameter type determines whether the caller can keep using a value.

## Read the signatures {#section-1}

```lyren
let book := (
  title : string,
  pages : u32,
)

let title : ref book -> string :=
 // ^?
  | b -> b.title

let shred : book -> u32 :=
  | b -> b.pages
```

The full dialect treats this record as an owned value. `title` borrows the book for the read. The parameter of `shred` takes ownership of the book itself. Both calls can look identical at the call site.

## Follow the owner {#section-2}

```lyren
let main :=
  | () ->
    let novel := book (title := "Lyra", pages := 212)
    log (title novel)
    log (title novel)
    shred novel
```

After the first read, `novel` is available again. After the second, it can still be passed to `shred`. That final call consumes the record and returns the page count, 212.

## Find the invalid use {#section-3}

```sh
lyr=$(cat .work/boot-path)
"$lyr" exec lyren/compiler/examples/next/owners.lyr
"$lyr" check lyren/compiler/examples/next/reject/owners.lyr
```

The second example tries `shred novel + shred novel`. N30 points at the second use. If the operation only needs a page count and callers should keep the book, choose a borrowed parameter such as `ref book`. These examples require the local full dialect. S0 has different storage rules.

## Mark the last use {#order}

Imagine calling `title novel`, `shred novel` and `title novel` in that order. Check each parameter for `ref`. The first read leaves ownership with the caller. The second call consumes the book. Even borrowing it for the third call now fails.

When the operation really consumes the book, finish the reads first. If all you need is the page count, design a function that borrows the book to read it. Decide by asking whether the caller still needs the book afterward.

## Sources {#section-4}

:::sources
[owners.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/owners.lyr) ·
[N30](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/reject/owners.lyr) ·
[Transcript](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) ·
[Full dialect](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md)
:::
