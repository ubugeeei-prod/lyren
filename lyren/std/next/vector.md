# Vectors of items

[Library modules of the next dialect](README.md)

`env.std.vector` works on a [vector](../../elaborate/vectors.md) in place: it searches
one, brings its items in order and throws some of them out. The operations of the
prelude, `vector.push`, `vector.pop`, `vector.len`, `vector.view` and `vector.empty_in`,
keep their names beside these once a program imports the module.

```text
$ cat guests.lyr
let env.std.cmp.(by, texts, words)
let env.std.vector
let env.std.vector.(found, gap)

let r     := arena 100000

let guest := (
  name : string,
  age  : u32,
)

let main :=
  | () -> (
    let xs := mut (vector.empty_in r ());
    vector.push (guest (name := "Mio", age := 31)) xs;
    vector.push (guest (name := "Ada", age := 17)) xs;
    vector.push (guest (name := "Leo", age := 19)) xs;
    vector.push (guest (name := "Eve", age := 31)) xs;
    vector.retain (| (g : ref guest) -> 17 < g.age) xs;
    vector.sort by_name xs;
    vector.sort by_age  xs;
    log (vector.look named "in:" xs);
    match vector.search by_age (guest (name := "Kim", age := 25)) xs with
      | found n -> log "Kim is as old as the guest behind the first ${n}"
      | gap n   -> log "Kim belongs behind the first ${n}"
  )

let named : string -> ref guest -> string :=
  | line g -> "${line} ${g.name}"

let by_name := texts |> by (| (g : ref guest) -> string.view g.name)

let by_age  := words |> by (| (g : ref guest) -> g.age)
$ lyr exec guests.lyr
in: Leo Eve Mio
Kim belongs behind the first 1
value ()
```

| Function | Answer |
| --- | --- |
| `at n xs` | A loan of the item behind the first `n`, or `none` |
| `first xs`, `last xs` | A loan of the item at that end, or `none` |
| `look step start xs` | `start` with a loan of each item taken in by `step`, the first item first |
| `each act xs` | Runs `act` on a loan of each item |
| `position test xs` | The place of the first item that passes, or `none` |
| `any test xs`, `all test xs` | Whether some item passes, and whether none fails |
| `least order xs` | The place of the least item, the first one of several, or `none` |
| `is_sorted order xs` | Whether no item comes before its neighbor on the left |
| `bound test xs` | How many items pass, where those that do stand before those that do not |
| `search order x xs` | `found i` with the first place of an item equal to `x`, or `gap i` with the place where `x` belongs |

| Function | Change |
| --- | --- |
| `swap i j xs` | The items at `i` and `j` trade places |
| `reverse xs` | The last item is the first one |
| `rotate n xs` | The first `n` items go behind the others |
| `truncate n xs` | The first `n` items stay |
| `retain test xs` | The items that pass stay |
| `dedup same xs` | Of neighbors that are the same, the first one stays |
| `remove n xs` | Gives the item behind the first `n`, and the others move up |
| `swap_remove n xs` | Gives that item, and the last one takes its place |
| `sort order xs` | The items stand from the first in the order to the last |
| `sort_unstable order xs` | The same, but items that the order finds equal may trade places |

- The vector is the last input, so `xs |> vector.sort order` reads as the call does. A
  function of the first table takes a loan, and one of the second table changes the
  vector of its caller, which has the effect `state` where the caller can see it.
- Nothing here takes storage or gives it back. Items change places through `mem.swap`,
  so no item is copied, and one that a function throws out is dropped at once. A vector
  keeps its capacity.
- Nothing stops the program. A place behind the last item gives `none` or changes
  nothing, and `truncate 9` of five items leaves all five.
- `sort` and `search` take an [order](README.md#orders) of loans. `search` and `bound`
  ask for items that stand in that order. Any others give some place, and an order that
  contradicts itself gives the items in some order. Each is still there once.
- Functions that add items, as `insert` and `extend`, are not here yet. `vector.push`
  gives an element back with its cause when storage is refused, and a function that
  pushes several has no way to say so: a type cannot name `alloc_error`.

`search` and `bound` look at one item for each digit that the length has in base two.
`remove` moves each item behind the place by one, and `swap_remove` moves one. For the
sorts, [steps](../../../tests/next/vectors/steps.lyr) counts how often 2,000 items are
compared. No sort can always do with less than 19,053 comparisons.

| Items | `sort` | `sort_unstable` |
| --- | ---: | ---: |
| in no order | 30,337 | 22,190 |
| in order | 2,442 | 2,000 |
| in the opposite order | 19,657 | 1,999 |
| all alike | 2,442 | 2,000 |
| in order, but the first one stands last | 2,497 | 26,217 |
| up to the middle and down again | 14,419 | 24,435 |

- `sort_unstable` parts the items around one from the middle of three, or of nine from
  50 items on, and puts fewer than 13 items in order one after another. When a part was
  cut badly too often it goes on as a heap, so no order of the items makes it
  quadratic.
- `sort` puts runs of 20 items in order and merges them in place, as SymMerge of Kim and
  Kutzner does. It turns neighbors round instead of taking a second vector, so it moves
  items more often than a merge into other storage would. [Speed](../core.md#speed) has
  the times of both.

The lines of twelve [walks](../../../tests/next/vectors/walks.lyr), each of forty changes,
come from Python's lists. [Orders](../../../tests/next/vectors/orders.lyr) runs both sorts
on each length from 0 to 60 and checks that `sort` keeps equal items in their order,
[laws](../../../tests/next/vectors/laws.lyr) runs what
[chapter 46](../../.x/spec/46-library-laws.md#items-in-place) says about them,
[edges](../../../tests/next/vectors/edges.lyr) calls the functions on no item and on one,
and [owned](../../../tests/next/vectors/owned.lyr) on items with a name and a box. The
[transcript](../../../tests/next/vectors/transcript.txt) runs them as native programs and
shows the error for an [order of another type](../../../tests/next/vectors/mixed.lyr).
