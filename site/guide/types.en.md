# Dependent types

A type can refer to a value. Lyren’s separate dependent checker uses that relationship to verify a statement about a number or the length of a collection.

## A number and a proof {#section-1}

```lyren
let own_double : (n : nat, 2 * n = n) := (0, refl)
 // ^?
```

The first component names a natural number `n`. The type of the second component depends on that choice. Choose zero and the remaining goal is `2 * 0 = 0`. Both sides compute to zero, so `refl` works.

Try `(1, refl)` on paper. The second component would need to establish `2 = 1`. The first component has the correct type, yet the pair fails. Compare this with S0 where a numeric equality expression computes a Boolean.

## Lengths in the result type {#section-2}

```lyren
let pair : vec u32 2 := cons (7, cons (8, nil))
let one  : vec u32 1 := cons (9, nil)
let six  : vec u32 6 := doubled pair one
 // ^?
```

This excerpt uses the definitions in `numbers.lyr`. The function `doubled` joins the two vectors in both orders and appends the results. Its length is `2 * (n + m)`. For lengths 2 and 1, that expression reduces to 6. A declaration promising 5 cannot pass.

## Check without running {#section-3}

```sh
lyr=$(cat .work/boot-path)
"$lyr" check --dependent lyren/compiler/examples/dependent/logic.lyr
"$lyr" check --dependent lyren/compiler/examples/dependent/numbers.lyr
"$lyr" check --dependent lyren/compiler/examples/dependent/reject/logic.lyr
```

Run the commands from the repository root after boot. The first two succeed silently. The last file contains the failed proof for 1. The dependent checker is separate from the full dialect’s ordinary checking path and the browser S0 compiler.

## Reduce the expression in the type {#reduce}

For `doubled pair one`, one concatenation has length `2 + 1` and the reverse has length `1 + 2`. Joining them gives 6. Swapping the inputs preserves the length but changes the first element from 7 to 9.

Predict the type of `doubled pair pair` next. Reduce `2 * (2 + 2)` to get `vec u32 8`. A proof of length alone still leaves the order of the elements open.

## Sources {#section-4}

:::sources
[Logic](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/dependent/logic.lyr) ·
[Numbers](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/dependent/numbers.lyr) ·
[Dependent checker](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/dependent/README.md)
:::
