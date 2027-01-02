# Walk a tree

Build a binary tree and print the text at each leaf from left to right.

:::hint Which leaf comes first?
The left child of `root` is another branch. Follow its left child to find the first letter.
:::

```lyren
let env.core.(
  effect.(log),
  io.(print, println),
  text.(string),
)

let tree := (
  | leaf   string
  | branch (tree, tree)
)

let main :=
  | () -> (
    let left := branch (leaf "A", leaf "B");
    let root := branch (left, leaf "C");
    walk root;
    println ""
  )

let walk : tree -> () / log :=
  | leaf text     -> print text
  | branch (a, b) -> (
    walk a;
    walk b
  )

```

:::play ex-tree
Open in Playground
:::

## Run it {#section-1}

Run the example. The leaves hold `"A"`, `"B"` and `"C"`. Each call to `print` writes one of them. The final `println ""` adds a newline after `ABC`.

## Finish one branch at a time {#section-2}

At a branch, `walk a` finishes before `walk b` begins. At the root this means printing both `A` and `B` before visiting `C`. The `/ log` on the type of `walk` tells you that a call can print. Each clause returns `()`.

## Visit the right child first {#section-3}

Change the two calls in the branch clause to `walk b;` followed by `walk a`. Does only the root change order?

:::answer Check your answer
You get `CBA` and a newline. The root visits `C` first. The same arm runs again at the inner branch, so `B` comes before `A` there too.
:::

## Reuse a branch {#sharing}

In [Shared branches](/playground/?example=full/tree), each leaf holds a
number. Each branch adds the sums of two children. Number the rows from
zero. Row 2 adds 15 and 17. Row 4 uses that 32 once, and row 5 uses it
again. The table of sums grows to `[15, 17, 32, 1, 33, 65]`. The final
sum fits in one ASCII byte and prints as `A`.

Change `leaf 1,` to `leaf 2,` to print `B`. Undo the edit and change
`leaf 15` to `leaf 16`. Why does that print `C`? Both paths through
row 2 contribute an extra one, even though the program computes the sum
in row 2 only once.

Now make row 4 refer to itself with `branch (4, 3)`. At that point the
table has only four entries, so `child` reports `expected an earlier row`.

## Sources {#section-4}

:::sources
[Lyren · Output](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/spec/30-execution.md#output)
:::
