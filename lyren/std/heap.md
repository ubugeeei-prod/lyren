# The first of many

[Standard library modules](modules.md)

`env.std.heap` keeps items of which the first in an order is always at hand. A push and a
pop compare a few items and leave the rest as they lie, so a program that needs the next
errand, the shortest way so far or the ten greatest numbers does not sort after each change.
The [queue](queue.md) gives items back as they came, and the [tree](tree.md) keeps all of
them in order.

```text
$ cat errands.lyr
let env.std.(cmp.(by, words), heap, heap.(heap))

let r := arena 100000

let errand := (
  name : string,
  hour : u32,
)

let main :=
  | () -> (
    let day : heap errand := mut (heap.empty_in r);
    heap.push by_hour (errand (name := "bank",   hour := 14)) day;
    heap.push by_hour (errand (name := "bakery", hour := 8))  day;
    heap.push by_hour (errand (name := "doctor", hour := 11)) day;
    heap.push by_hour (errand (name := "cinema", hour := 20)) day;
    match heap.first day with
      | none   -> log "a free day"
      | some e -> log "first ${e.name} at ${e.hour}";
    heap.update by_hour (
      | (e : mut errand) -> (
        e.hour := 15;
      )
    ) day;
    all_of day
  )

let all_of : mut (heap errand) -> () / state, diverge, log :=
  | day -> match heap.pop by_hour day with
    | none   -> log "and home"
    | some e -> (
      log "${e.name} at ${e.hour}";
      all_of day
    )

let by_hour := words |> by (| (e : ref errand) -> e.hour)
$ lyr exec errands.lyr
first bakery at 8
doctor at 11
bank at 14
bakery at 15
cinema at 20
and home
value ()
```

A heap does not know its order. Each function that moves items takes it first, a function
that gives an `ordering` as those of `env.std.cmp` do, and one heap has one order. The first
item is the least one, so `cmp.reversed order` keeps the greatest at hand. `order` and `h`
are these inputs.

| Function | Answer |
| --- | --- |
| `size h` | How many items the heap has |
| `first h` | A loan of the first item, or `none` |
| `look step start h` | `start` with a loan of each item taken in by `step` |

| Function | Change |
| --- | --- |
| `empty_in r` | A new heap, whose storage comes from the provider `r` |
| `of_vec order xs` | A heap of the items of a vec, in the storage that they have |
| `push order x h` | The heap has one item more |
| `pop order h` | Gives the first item, or `none` |
| `push_pop order x h` | Gives what `push` and then `pop` would, and asks for no storage |
| `update order act h` | `act` changes the first item where it lies, and the item goes to its new place |
| `clear h` | No item stays, and the storage does |

- **Order.** Items that are equal in the order come in no order of their own. Where the
  first to come should be the first to go, count the items and let the count decide between
  equal ones. `look` takes the items as they lie, and only the first has a place that the
  order gives it.
- **The greatest few.** Push until the heap has as many items as wanted, and give it each
  further one with `push_pop`. The least of them goes each time, and the storage of the heap
  is all that this takes.
- **Loans.** What `first` gives is a loan of the heap. The heap cannot change
  [while it is in use](../../tests/stdlib/heaps/kept.lyr), and a heap behind a `ref`
  [cannot change at all](../../tests/stdlib/heaps/shared.lyr). `update` is the way to
  change the first item.
- **Storage.** The items stand in one [vec](vec.md), which grows to twice its size.
  Nothing gives storage back before the heap ends. An item may be anything that a vec
  takes from a generic function.
- **Refused storage.** `push` fails with `oom` where the provider refuses. The heap
  [has what it had](../../tests/stdlib/heaps/refused.lyr), and the new item is gone.
- **An order that fails.** The failure ends the call in the middle. Every item is still
  [in the heap](../../tests/stdlib/heaps/failure.lyr) then, but for the one that `pop` took,
  and the first one may no longer come before the others. Items in order are a heap, so
  `vec.sort order h.items` mends that.
- **An order that contradicts itself.** Each call still ends, and no item is lost.

[heap.lyr](heap.lyr) keeps the items as a tree in the vec: the children of the item at
`i` are at `2i + 1` and `2i + 2`, and none comes before it. An item that has to go down goes
to a leaf first, past the child that comes first each time, and then up to its place. The
last item of the vec fills the gap of a `pop`. It was a leaf, so it seldom goes up far,
and one comparison for each level is enough on the way down.

How often a heap of 1,000 items [compares](../../tests/stdlib/heaps/steps.lyr) two of them:

| Items | `of_vec` | 1,000 `push` | 1,000 `pop` | 1,000 `push_pop` |
| --- | ---: | ---: | ---: | ---: |
| in no order | 1,652 | 2,122 | 8,674 | 8,668 |
| rising | 1,985 | 999 | 8,784 | 10,976 |
| falling | 1,490 | 7,987 | 8,889 | 1,000 |
| all alike | 1,491 | 999 | 8,967 | 1,000 |

No sort of 1,000 items can always do with less than 8,530 comparisons.

The lines of twelve [walks](../../tests/stdlib/heaps/walks.lyr), each of many changes to a
heap, come from a model in Python, and so do the numbers above.
[Laws](../../tests/stdlib/heaps/laws.lyr) runs what
[chapter 46](../.x/spec/46-library-laws.md#the-first-in-place) says, and
[owned](../../tests/stdlib/heaps/owned.lyr) has texts and boxes in a heap. The
[transcript](../../tests/stdlib/heaps/transcript.txt) runs them as native programs.
[Speed](core.md#speed) has the times beside three other languages.
