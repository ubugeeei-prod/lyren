# Vecs of items

[Standard library modules](modules.md)

`env.std.vec` works on a [vec](../elaborate/vecs.md) in place: it searches
one, brings its items in order and throws some of them out. The operations of the
prelude, `vec.push`, `vec.append`, `vec.repeat`, `vec.copy_within`, `vec.pop`, `vec.truncate`, `vec.shrink`, `vec.len`,
`vec.view`, `vec.empty` and `vec.empty_in`, keep their names once a program imports
the module.

`vec.empty ()` keeps the current allocation provider. `vec.empty_in r ()`
selects `r`. Both start at capacity zero. To copy a slice into a new vec
use `vec.collect part` or `vec.collect_in r part`, also available from
[env.std.iter](iter.md#collecting-into-a-vec). For an unknown number of
items, [env.std.iter.pull](iter.md#pulling-one-step-at-a-time) grows the
vec as the source emits them. To use only the free slots and keep the
remaining source, [fill the vec](iter.md#filling-the-free-slots) instead.

Both execution modes run the named imports of `fixed`, `try_push`, `pop`,
`view`, `push`, `reserve`, `spare`, `write`, `put` and `finish`. See the
[element and ownership rules](../elaborate/vecs.md#fixed-storage-and-tail-guards),
[fixed slots](../../tests/stdlib/vecs/storage/published.lyr),
[members](../../tests/stdlib/vecs/storage/members.lyr),
[elements](../../tests/stdlib/vecs/storage/elements.lyr),
[ranges](../../tests/stdlib/vecs/storage/ranges.lyr),
[pours](../../tests/stdlib/vecs/storage/pours.lyr) and
[loans in place](../../tests/stdlib/vecs/storage/loans.lyr) of a fixed vec,
[moving a tail](../../tests/stdlib/vecs/storage/moved.lyr) and
[two writes after reservation](../../tests/stdlib/vecs/storage/reserved.lyr).
Write the element type when reserving before the first insertion.

```text
$ cat guests.lyr
let env.core.(
  mem.(arena, mut, ref),
  num.(u32),
  text.(string),
)

let env.std.(
  cmp.(by, texts, words),
  io.(println),
  vec,
  vec.(found, gap),
)

let r     := arena 100000

let guest := (
  name : string,
  age  : u32,
)

let main :=
  | () -> (
    let xs := mut (vec.empty_in r ());
    let _  := vec.push (guest (name := "Mio", age := 31)) xs;
    let _  := vec.push (guest (name := "Ada", age := 17)) xs;
    let _  := vec.push (guest (name := "Leo", age := 19)) xs;
    let _  := vec.push (guest (name := "Eve", age := 31)) xs;
    vec.retain (| (g : ref guest) -> 17 < g.age) xs;
    vec.sort by_name xs;
    vec.sort by_age  xs;
    println (vec.look named "in:" xs);
    match vec.search by_age (guest (name := "Kim", age := 25)) xs with
      | found n -> println "Kim is as old as the guest behind the first ${n}"
      | gap n   -> println "Kim belongs behind the first ${n}"
  )

let named : string -> ref guest -> string :=
  | line g -> "${line} ${g.name}"

let by_name := texts |> by (| (g : ref guest) -> string.view g.name)

let by_age  := words |> by (| (g : ref guest) -> g.age)
$ lyr exec --interpret guests.lyr
in: Leo Eve Mio
Kim belongs behind the first 1
value ()
```

| Function | Answer |
| --- | --- |
| `at n xs` | A loan of the item behind the first `n`, or `none` |
| `first xs`, `last xs` | A loan of the item at that end, or `none` |
| `look step start xs` | `start` with a loan of each item taken in by `step`, the first item first |
| `look_chunks n step start xs` | The same with slices of `n` items, the last of which has what is left |
| `look_runs same step start xs` | The same with a slice for each run of neighbors that are the same |
| `each act xs` | Runs `act` on a loan of each item |
| `position test xs` | The place of the first item that passes, or `none` |
| `any test xs`, `all test xs` | Whether some item passes, and whether none fails |
| `least order xs` | The place of the least item, the first one of several, or `none` |
| `is_sorted order xs` | Whether no item comes before its neighbor on the left |
| `bound test xs` | How many items pass, where those that do stand before those that do not |
| `search order x xs` | `found i` with the first place of an item equal to `x`, or `gap i` with the place where `x` belongs |
| `search_pure order x xs` | The same place as `search` for a pure order |

| Function | Change |
| --- | --- |
| `swap i j xs` | The items at `i` and `j` trade places |
| `reverse xs` | The last item is the first one |
| `rotate n xs` | The first `n` items go behind the others |
| `truncate n xs` | The first `n` items stay, and the last one goes first. This is the operation of the prelude |
| `shrink n xs` | The items stay, and room for `n` of them if that is more. This is the operation of the prelude |
| `release xs` | All items go, and their room too |
| `retain test xs` | The items that pass stay |
| `dedup same xs` | Of neighbors that are the same, the first one stays |
| `grow n make xs` | Adds `n` items. `make i` gives the one that stands at `i` |
| `fill x n xs` | Adds `n` copies of `x`, a number or a `bool` |
| `resize x n xs` | The vec has `n` items, the new ones of which are copies of `x` |
| `copy_within from to count xs` | Copies so many items to [another place](#runs-of-items). This is an operation of the prelude |
| `insert n x xs` | Puts `x` behind the first `n` items, or behind all of fewer, and gives `ok ()`. Without room it gives `err x` |
| `remove n xs` | Gives the item behind the first `n`, and the others move up |
| `swap_remove n xs` | Gives that item, and the last one takes its place |
| `split_off n ys xs` | The items of `ys` behind the first `n` go to the end of `xs` |
| `extend ys xs` | The same with all items of `ys` |
| `sort order xs` | The items stand from the first in the order to the last |
| `sort_unstable order xs` | The same, but items that the order finds equal may trade places |

- The vec is the last input, so `xs |> vec.sort order` reads as the call does. A
  function of the first table takes a loan, and one of the second table changes the
  vec of its caller, which has the effect `state` where the caller can see it.
- Only `grow`, `fill`, `resize`, `insert`, `split_off` and `extend` take storage, and only `shrink`
  and `release` give some back. Those two need no `alloc`, as they ask no provider, and
  the vec keeps the one that it has. To give back all free slots write `vec.shrink 0 xs`. Items move, so no item is copied but the one of `fill`, and one
  that a function throws out is dropped at once. Otherwise a vec keeps its capacity. Where the
  provider refuses, all but `insert` fail with `oom`, and each
  [vec has what it had](../../tests/stdlib/vecs/moves.lyr). If `make` fails, the
  items that it gave before stay. In [grow.lyr](../../tests/stdlib/vecs/grow.lyr)
  both failures give `oom` on the fifth item. The provider leaves the vec empty and a
  failing `make` leaves four items.
- Nothing stops the program. A place behind the last item gives `none` or changes
  nothing, and `truncate 9` of five items leaves all five. Slices of no items would never
  end, so `look_chunks 0` gives `start`.
- `look_chunks` and `look_runs` need items that a [slice](../elaborate/slices.md) can
  hold: numbers and what is made of them, and texts. No slice holds vecs or boxes yet.
- `sort`, `search` and `search_pure` take an [order](modules.md#orders) of loans.
  Both searches need items sorted by that order. For `bound`, the items that pass
  must come first. Otherwise each operation gives some place.
  A sort with a contradictory order still keeps each item once.
- `vec.append part xs` of the prelude adds the items of a slice, if they copy, and
  `extend` those of a vec, which gives them away. Both ask for all slots at once.
  `vec.push` gives an item back with the cause of the refusal and `insert` without it,
  since a type cannot name `alloc_error` yet.

Both searches and `bound` take at most one step per binary digit of the length
to find the boundary. If an item stands there, both searches compare it again
for equality.
`insert` and `remove` move each item behind the place by one, all in one step of the
[prelude](../elaborate/vecs.md), `vec.turn`. `swap_remove` moves one item. For the
sorts, [steps](../../tests/stdlib/vecs/steps.lyr) counts how often 2,000 items are
compared. No sort can always do with less than 19,053 comparisons.

| Items | `sort` | `sort_unstable` |
| --- | ---: | ---: |
| in no order | 21,449 | 21,851 |
| in order | 2,157 | 2,000 |
| in the opposite order | 16,107 | 1,999 |
| all alike | 2,157 | 2,000 |
| of seven kinds | 16,406 | 10,086 |
| in order, but the first one stands last | 2,183 | 22,239 |
| up to the middle and down again | 11,202 | 24,889 |

- `sort_unstable` parts the items around one from the middle of three, or of nine from
  50 items on, and puts fewer than 13 items in order one after another. When a part was
  cut badly too often it goes on as a heap, so no order of the items makes it
  quadratic. One scan from the left compares each item with the pivot at the front
  and trades it with the first item that is not less. It does so whatever the answer
  is, which then only decides how far the lesser items reach. So the time does not
  depend on [guessing the answer](../../.x/bench/containers.md#a-partition-without-a-guess).
  Where nothing is less than the pivot, a second scan gathers the items equal to it.
  They are in place then.
  [An interrupted partition](../../tests/stdlib/vecs/interrupted.lyr) checks
  the order of comparisons on boxes. With 60 as pivot, 20, 50, 40 and 30 gather
  behind it. The comparison with 10 fails, so 10 and the two boxes behind it stay
  where they were.
- [`sort`](vec/stable.lyr) puts runs of 256 items in order. The search for an
  insertion point halves the range up to twice per call. It probes the same
  midpoints as before and goes right on ties. One turn brings the item to
  its place behind all its equals. Then it merges the runs in
  place, as SymMerge of Kim and Kutzner does, down to two runs of fewer than 80 items
  together. To knit those, it borrows the right front while skipping left
  items that precede or tie it. Then it borrows the first remaining left item
  while scanning the right run for items strictly before it. Both loans end
  before the turn. Each scan takes up to two steps per call, testing the
  next item only when the first comparison says to continue. The
  [two scans](../../tests/stdlib/vecs/storage/scans.lyr) each fail on
  the second comparison with the same four boxes still waiting to turn.
  [Interrupted sorts](../../tests/stdlib/vecs/interrupted.lyr) show which boxes
  have moved when a comparison fails and how a second sort orders ties.
  [A run of ties](../../tests/stdlib/vecs/storage/ties.lyr) stops the
  left scan on the third tie. The last box stays at 63 after two turns and
  moves to 10 on retry, behind all ten earlier boxes of its key.
  Sorting in place moves items more often than merging into a second vec would.
  [Speed](core.md#speed) has the times of both.
  The [comparison counts](../../.x/bench/std/probes.md#check-the-work)
  separate insertion from merging for half a million records.
- A loop asks for the length once a round, since each index needs a guard. `search`
  halves its range twice in a round, and `retain` and `dedup` move no item before the
  first one that goes. `dedup` compares each new item with the last one kept.
  When a new run starts, the item goes just behind that one before the next
  comparison. An [interrupted comparison](../../tests/stdlib/vecs/interrupted.lyr)
  shows the swaps so far with all boxes still present. Only the final
  truncation drops the others. See the
  [measurements](../../.x/bench/containers.md#adjacent-runs).

The lines of twelve [walks](../../tests/stdlib/vecs/walks.lyr), each of forty changes,
come from Python's lists. [Orders](../../tests/stdlib/vecs/orders.lyr) runs both sorts
on each length from 0 to 60 and checks that `sort` keeps equal items in their order,
[laws](../../tests/stdlib/vecs/laws.lyr) and
[moves](../../tests/stdlib/vecs/moves.lyr) run what
[chapter 46](../.x/spec/46-library-laws.md#items-in-place) says about them,
[edges](../../tests/stdlib/vecs/edges.lyr) calls the functions on no item and on one,
[parts](../../tests/stdlib/vecs/parts.lyr) runs what it says about slices and `grow`,
[fill](../../tests/stdlib/vecs/fill.lyr) compares each clause of `fill` with `grow`,
[owned](../../tests/stdlib/vecs/owned.lyr) has items with a name and a box, and
[rows](../../tests/stdlib/vecs/rows.lyr) has vecs as items.
[Shapes](../../tests/stdlib/vecs/shapes.lyr) runs both sorts and a search on seven
orders of the items, as all alike or up and down, at 17 lengths up to 4,099, and
[heavy](../../tests/stdlib/vecs/heavy.lyr) on 700 items with a name and a box and on
600 vecs, which are long enough for `sort` to merge. The
[transcript](../../tests/stdlib/vecs/transcript.txt) runs them as native programs and
shows the error for an [order of another type](../../tests/stdlib/vecs/mixed.lyr).

## Finding the first equal item

The [Counting 2 solution](https://atcoder.jp/contests/ABC231/editorial/3085)
keeps the middle as a possible answer on equality. The
[Counting Haybales solution](https://usaco.org/current/data/sol_haybales_silver_dec16.html)
counts through the equal keys instead. That difference matters for duplicates.
The [search tests](../../tests/stdlib/vecs/search.lyr) count groups of three
directly at lengths just below, at and above powers of two through 1,024.

The order takes loans and can log or fail. The test shows which of the three
equal items it sees and where it stops on failure. The fixed steps of
[binary lifting](https://probablydance.com/2023/04/27/beautiful-branchless-binary-search/)
can change those calls. With eight items the first probe here is at index 4,
followed by 2 or 6. For any nonempty range of length `n`, the two possible
second probes are at offsets `n >> 2` from the start and `(n - 1) >> 2` from
just past the middle. Each needs an item in its half.

[Khuong and Morin, listing 2](https://arxiv.org/pdf/1509.05053) use a uniform
search for random queries on a sorted array. A variant that preserved our probes
used a mask to select the start and subtracted one before halving the length
only when going right. On an M2 Max at `54184becb` that took 230 ms instead
of 257 ms for [two million searches](../../.x/bench/std/search.lyr) but
186 ms instead of 58 ms with the query modulus reduced from 300,000 to 3.

For [#3829](https://github.com/lyren-lang/lyren/issues/3829) the library
keeps the branches and computes both offsets from the original length.
At `9c3098166` on the same Mac, this took 251 ms instead of 255 ms and 54 ms
instead of 57 ms respectively. Build each version from the root with
`"$(cat .work/boot-path)" build .x/bench/std/search.lyr --out .work/search_run`.
These are whole process medians on macOS 26.6.2, alternating the order after
one warmup pair, 15 pairs for the original input and five for the three keys.

The loop borrows a slice once and carries the start and count of the remaining
items. It still probes the upper midpoint and finally checks the candidate for
equality. For example, in the 17-item [test](../../tests/stdlib/vecs/search.lyr)
the gap query compares indices 8, 13, 11, 12 and 12. The last comparison is
observable. Another query fails on the third comparison, at index 6.

[Selecting the interval](../../.x/bench/std/probes.md#binary-search)
after a single probe preserved those calls. On an M2 Max it helped
random queries but made six more predictable workloads slower.

On an Apple M5 with macOS 26.6.2, the same build command above ran with
`fd22e759af` and with this change, both through Coda. The numbers are
whole-process medians and ranges in ms over 21 pairs with alternating
order after one warmup pair. The last column gives median instructions
in millions from nine separate pairs with `/usr/bin/time -l`. All runs
returned the same first line as the corresponding baseline.

| Query in the two million searches | Before | After | Instructions (M) |
| --- | ---: | ---: | ---: |
| Original | 145.25 (130.64–167.10) | 140.92 (126.46–177.08) | 488.9 → 439.8 |
| `rem (seed >> 8) 3` | 25.48 (22.45–52.64) | 20.82 (18.43–33.49) | 450.1 → 372.7 |
| `rem (seed >> 8) 3 + 150000` | 24.98 (22.46–48.59) | 21.98 (19.36–47.47) | 465.4 → 417.5 |
| `rem (seed >> 8) 3 + 299997` | 28.10 (24.25–62.89) | 23.13 (21.42–46.06) | 490.8 → 482.7 |
| `rem (seed >> 8) 3 + 100000` | 21.30 (18.58–40.36) | 19.33 (17.82–25.29) | 474.8 → 418.1 |
| `rem n 128 + 100000` | 20.15 (18.73–52.14) | 18.39 (16.92–54.16) | 465.1 → 410.8 |
| `rem n 300000` | 56.66 (53.59–168.55) | 49.68 (47.13–118.67) | 482.3 → 433.0 |

### Choosing a search for a pure order

Use `vec.search_pure order x xs` for unpredictable queries with a cheap, pure
order. Its order has type `ref a -> ref a -> ordering`. Both searches borrow
the key and vec, allocate nothing and return the first matching index or the
insertion place. Keep `search` for a few repeated keys or for comparisons that
[log](../../tests/stdlib/vecs/pure_effect.lyr) or fail. It accepts pure orders too.

For a width of `w > 0`, `search_pure` probes the lower middle at offset
`(w - 1) >> 1`. Only a smaller item moves the start past the probe. Either
way the next width is `w >> 1`. With an even width, keeping the start keeps
the probe in the range. Equality therefore never skips an earlier match.
The final check distinguishes a match from a gap, including a gap at the end.

To compare the two, build the original as above. Build this copy with the
same compiler and run the two executables in alternating order.

```bash
sed 's/vec\.search /vec.search_pure /' .x/bench/std/search.lyr > .work/search_pure.lyr
"$(cat .work/boot-path)" build .work/search_pure.lyr --out .work/pure_run
```

On the same M5, both builds used Coda and returned the same output for each
input. Each cell gives the median and range in ms for two million queries
over 100,000 items, from 21 pairs after one warmup pair. To vary the input,
replace the expression for `x` in both copies.

| Query | `search` | `search_pure` |
| --- | ---: | ---: |
| Original | 132.71 (126.21–147.94) | 59.21 (55.71–77.97) |
| `rem (seed >> 8) 1024 + 100000` | 66.61 (63.87–79.37) | 51.55 (50.02–61.07) |
| `rem (seed >> 8) 3` | 19.19 (17.95–21.80) | 53.22 (50.56–63.89) |
| `rem n 128 + 100000` | 17.79 (16.15–23.26) | 34.05 (31.00–50.77) |

## Copies of one item

`fill x n xs` leaves `xs` as `grow n (| _ -> x) xs` does, and where the provider refuses,
`xs` has what it had. An `n` that would pass the greatest length fails with `oom` as an
append does, and `fill x 0` asks for nothing. `resize x n xs` gives a vec the length `n`. It
drops the items behind the first `n`, or fills the vec up with copies of `x`.

Both are [overload sets](../.x/spec/04-typed-clauses.md#one-lexical-overload-set)
in [fill.lyr](vec/fill.lyr), with a clause for `u8`, `u16`, `u32`, `u64`, `i8`, `i16`,
`i32`, `i64`, `f64` and `bool`. The type of the item selects the clause, so the item
stands first. For any other item that copies, such as a tuple or a record of a program, call
`vec.repeat x n xs`, which does the work here and answers a result as `vec.append` does.

- A numeral does not say which number type it has, so `fill 0 n xs` is an error, as
  [numeral.lyr](../../tests/stdlib/vecs/numeral.lyr) shows. Write `fill (u8 0) n xs`.
  `true` and `false` need nothing. `vec.repeat 0 n xs` takes the type from the vec.
- Native code selects a clause where the item is a literal of one clause, a conversion as
  `u8 0`, a local or a field of a local product. Bind any other item with `let` first, or
  it stops at `unsupported input`, as for `fill xs[0] n ys`.
- `xs |> vec.fill x n` is not checked yet where `xs` and `n` are both locals. Write
  `vec.fill x n xs`.

A fill asks the provider once, before it adds an item. As an
[append](../generate/vecs.md) does, it asks for `max(m + n, 2c)` slots behind
`m` items, where `c` is the capacity, and for none if the vec has the room. So fills in a
loop still double the buffer, and a fill of an empty vec takes exactly `n` slots. `grow`
pushes and asks at each doubling. An arena of 200 slots grants `fill x 100` behind one
item and refuses `grow 100`, which asks for 2, 4, 8 and so on up to 128 slots.

### Tables full of zeros

To make a large table of zeros fill an empty vec with zeros. Native code through Coda writes
the first copy and then copies what is there, twice as much each time. If all bits of the
item are 0, it clears the bytes instead. From 128 KiB on in slots that the vec has just got,
and from 1 MiB on in others, the system gives [new pages](../coda/programs.md#large-blocks)
for them. So a page that the program never touches takes no memory. That holds for any item
without bits, as `0.0`, `false` or a record of zeros. A float `-0.0` has one.

A table of 8,000,000 `u64` of which a program uses 1,000 took 62.4 MiB at most before and
takes 17.2, which is a page of 16 KiB for each of them. Filling one vec of 8,192 zeros
200,000 times took 0.32 s and takes 0.19, and `std::vector` of Apple clang 21 at `-O3` takes 0.17.
These are user times on an M2 Max with macOS, for the program of
[#9933](https://github.com/lyren-lang/lyren/issues/9933).

## Runs of items

`vec.copy_within from to count xs` copies `count` items from the place `from` on over those
from `to` on. Both runs may share items, in either direction. If one of them is not there
nothing changes. `slice.copy from to` copies from one slice to another, as many items as
both have. Its second input is an exclusive loan, so the two never overlap. Both take
only items that copy and ask no provider.

```lyren
let env.core.(
  array.(slice, vec),
  effect.(state),
  mem.(mut),
  num.(u32, u8),
)

// Drop the first n bytes. The others move to the front.
let forget : u32 -> mut (vec u8) -> () / state :=
  | n xs when n ≤ vec.len xs -> (
    let rest := vec.len xs - n;
    vec.copy_within n 0 rest xs;
    vec.truncate rest xs
  )
  | _ _ -> ()

// Write some bytes over the first ones.
let patch : slice u8 -> mut (vec u8) -> () / state :=
  | new xs when slice.len new ≤ vec.len xs -> slice.copy new xs[0..slice.len new]
  | _ _ -> ()
```

Each is one copy of all bytes. The loop over blocks of 24 words of
[#9981](https://github.com/lyren-lang/lyren/issues/9981) took 0.37 s for 1,000,000 copies of
1,845 words, `vec.copy_within` takes 0.35 and `memcpy` 0.37, on the same Mac.
[runs.lyr](../../tests/stdlib/vecs/runs.lyr) has the cases, whose lines come from a model in
Python.
