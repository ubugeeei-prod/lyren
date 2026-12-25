# Trees in order

[Library modules of the next dialect](README.md)

`env.std.tree` holds items in the order that a program gives. It is a set of them, and
a map where an item holds a key and more. Finding an item, putting one in and taking
one out look at a few items alone: at most six of 31, and nine of 100.

```text
$ cat phones.lyr
let env.std.cmp.(by, ordering, texts)
let env.std.list
let env.std.tree

let entry := (
  name  : string,
  phone : string,
)

let main :=
  | () -> (
    let book :=
      tree.empty ()
        |> tree.insert by_name (entry (name := "Mio", phone := "555 0101"))
        |> tree.insert by_name (entry (name := "Ada", phone := "555 0102"))
        |> tree.insert by_name (entry (name := "Leo", phone := "555 0103"));
    let moved := entry (name := "Ada", phone := "555 0199");
    let book  :=
      book
        |> tree.insert by_name moved
        |> tree.remove (named "Leo");
    book
      |> tree.to_list
      |> list.each listed
  )

let by_name := texts |> by (| (e : ref entry) -> string.view e.name)

let named : str -> ref entry -> ordering :=
  | name e -> texts name (string.view e.name)

let listed : ref entry -> () / log :=
  | e -> log "${string.view e.name}: ${string.view e.phone}"
$ lyren exec --next lyren/std/next/cmp.lyr lyren/std/next/list.lyr \
    lyren/std/next/tree.lyr phones.lyr
Ada: 555 0199
Mio: 555 0101
value ()
```

| Function | Answer |
| --- | --- |
| `empty ()` | A tree without items |
| `t \|> insert order x` | `t` with `x`, which replaces an item that the order finds equal |
| `t \|> remove wanted` | `t` without the wanted item, or `t` as it is |
| `t \|> take wanted` | `taken (x, rest)` with the wanted item, or `absent t` |
| `has wanted t` | Whether the wanted item is there |
| `find wanted t` | A loan of the wanted item, or `none` |
| `pop t` | `first (x, rest)` with the first item in the order, or `nobody` |
| `size t` | The number of items |
| `look step start t` | `start` with a loan of each item taken in by `step`, in order |
| `of_list order xs`, `to_list t` | The items as a tree, and in their order as a list |
| `t \|> union order more` | The items of both. Of two equal ones that of `more` stays |

- An order compares two items. `wanted` looks at one item and says where the wanted one
  lies as seen from it: `less` for before it, `equal` for here and `greater` for behind
  it. So a map is asked with its key alone, as `named "Leo"` does above.
- One tree has one order. A tree does not know which function that is, so a program that
  inserts by two orders gets a tree that finds some of its items and not others. Every
  item stays in it, and nothing stops the program.
- `insert`, `remove`, `take`, `pop`, `union` and the lists use the tree up, and an item is never
  copied. `has`, `find`, `size` and `look` take a loan.
- Make trees with these functions. The constructors are there for a match, and a tree
  that a program writes with them has to keep its sides in balance and in order.
- `pop` makes a queue of the tree where the least item leaves first.

The two sides of an item differ in height by one at most. No number in the tree says
so: an item holds its sides as `left`, `even` or `right`, for the side that is higher.
An item takes one slot, and its sides take a second one. `insert`, `remove` and `pop`
build the way down to one item anew, and `size`, `look` and the lists walk the whole
tree.

[Walks](../../../tests/next/tree/walks.lyr) of 60 calls agree with sets in Python, and
after each call the program measures all sides and compares them with their names.
[Heights](../../../tests/next/tree/heights.lyr) puts sorted items in, the worst case of
a tree without balance. The [transcript](../../../tests/next/tree/transcript.txt) runs
these and the others beside them, and shows the type error for an order where `remove`
wants [a place](../../../tests/next/tree/unplaced.lyr).

There is no walk over a part of the order yet. A native program has trees of any item,
as [maps](map.md) use them, if something tells the type of an empty tree before a
pipeline goes on. So `tree.insert order x (tree.empty ())` runs, and
`tree.empty () |> tree.insert order x` is unsupported unless the stage is a function
with a written type. The reference evaluator runs both, and stops at trees of more than
a few items, the depth of its calls.
