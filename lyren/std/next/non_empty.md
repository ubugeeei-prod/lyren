# Lists that have an item

[Library modules of the next dialect](README.md)

`env.std.non_empty` holds lists with at least one item. A [list](list.md) may be empty,
so its least item may be missing, and each function that asks for one has to say what
happens then. Here somebody has looked already, and the type remembers it.

```text
$ cat youngest.lyr
let env.std.cmp.(by, texts, words)
let env.std.list
let env.std.list.(cons, nil)
let env.std.non_empty

let person := (
  name : string,
  town : string,
  age  : u32,
)

let main :=
  | () -> (
    let ada := person (name := "Ada", town := "Oslo", age := 17);
    let mio := person (name := "Mio", town := "Kobe", age := 31);
    let eve := person (name := "Eve", town := "Kobe", age := 28);
    cons (ada, cons (mio, cons (eve, nil)))
      |> list.sort by_town
      |> non_empty.group by_town
      |> list.map (non_empty.least by_age)
      |> list.each greeted
  )

let by_town := texts |> by (| (p : ref person) -> string.view p.town)

let by_age  := words |> by (| (p : ref person) -> p.age)

let greeted : ref person -> () / log :=
  | p -> log "${string.view p.town}: ${string.view p.name}"
$ lyren exec --next lyren/std/next/cmp.lyr lyren/std/next/list.lyr \
    lyren/std/next/non_empty.lyr youngest.lyr
Kobe: Eve
Oslo: Ada
value ()
```

`group` makes the lists here, and a group has somebody in it, so `least` gives a person
and no `option`.

| Function | Answer |
| --- | --- |
| `of_list xs` | The items as such a list, or `none` where there are none |
| `group order xs` | The neighbours that the order finds equal, a list for each group |
| `to_list xs` | The items as a list |
| `head xs` | A loan of the first item |
| `size xs` | The number of items, at least 1 |
| `map f xs` | `f` of each item |
| `merge f xs` | `f` of the first two items, then of that and the third, and so on |
| `least order xs` | The first item in the order, and of equal ones the earliest |

- A value is `starts (first, later)`, where `later` is a list. A program may write that
  itself where it has a first item at hand.
- `group` looks at neighbours alone, so sort by the same order first where equal items
  stand apart. `xs |> list.sort order |> non_empty.group order` has one group for
  each value that the order tells apart, and the items of a group keep their order.
- `least (cmp.reversed order)` gives the greatest item.
- `head` and `size` take a loan. The others use the list up, and an item is never
  copied. What `least` leaves is dropped.

`least` and `merge` ask for no storage. `to_list` takes one slot, `map` two for each
item behind the first, and `group` two for each item, which a
[test](../../../tests/next/non_empty/cost.lyr) counts. All of them walk the list once.

[Groups](../../../tests/next/non_empty/groups.lyr),
[rows](../../../tests/next/non_empty/rows.lyr) and [the way to a list and
back](../../../tests/next/non_empty/looked.lyr) are compared with Python, among them the
groups of all 27 lists of three items out of three. The
[transcript](../../../tests/next/non_empty/transcript.txt) runs them. It also shows the
type error of a program that asks [a plain
list](../../../tests/next/non_empty/unsure.lyr) for its least item.

A native program calls `size`, `map`, `merge`, `least` and `to_list` on items of type
`u32`. It has no `head`, `of_list` and `group` yet.
