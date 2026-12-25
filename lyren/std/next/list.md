# Lists

[Library modules of the next dialect](README.md)

`env.std.list` holds values in a row. A list is the sum `nil` or `cons (first, rest)`,
so a program builds one and takes it apart as any sum of its own. The functions are
for the loops that would be written again and again.

```text
$ cat voters.lyr
let env.std.cmp.(by, texts, then, words)
let env.std.list
let env.std.list.(cons, nil)

let person := (
  name : string,
  age  : u32,
)

let main :=
  | () -> (
    let mio := person (name := "Mio", age := 31);
    let ada := person (name := "Ada", age := 17);
    let leo := person (name := "Leo", age := 19);
    let eve := person (name := "Eve", age := 31);
    cons (mio, cons (ada, cons (leo, cons (eve, nil))))
      |> list.filter adult
      |> list.sort by_age
      |> list.map (| (p : person) -> p.name)
      |> list.fold (| (line : string) (name : string) -> "${line} ${name}") "voters:"
  )

let adult : ref person -> bool :=
  | p -> 17 < p.age

// The younger one first, and of two people of one age by their names.
let by_age :=
  words
    |> by (| (p : ref person) -> p.age)
    |> then (texts |> by (| (p : ref person) -> string.view p.name))
$ lyren exec --next lyren/std/next/cmp.lyr lyren/std/next/list.lyr voters.lyr
value "voters: Leo Eve Mio"
```

| Function | Answer |
| --- | --- |
| `build n f` | The items `f 0`, `f 1` and so on up to `f (n - 1)` |
| `fold step start xs` | `start` with each item taken in by `step`, the first item first |
| `look step start xs` | The same with a loan of each item, and the list stays |
| `each act xs` | Runs `act` on a loan of each item |
| `size xs` | The number of items |
| `any test xs`, `all test xs` | Whether some item passes, and whether none fails |
| `at n xs` | A loan of the item behind the first `n`, or `none` |
| `map f xs` | `f` of each item |
| `try_map f xs` | The values where `f` gives `ok` for each item, or the first cause |
| `filter test xs` | The items that pass |
| `find test xs` | The first item that passes, or `none` |
| `take n xs`, `drop n xs` | The first `n` items, and all but these |
| `xs \|> append ys` | The items of `xs` and then those of `ys` |
| `reverse xs` | The last item first |
| `flatten xs` | The items of each list in a list of lists |
| `xs \|> zip ys` | Each item of `xs` beside the one of `ys` at its place, as far as both go |
| `sort order xs` | The items from the first in the order to the last |

- `look`, `each`, `size`, `any`, `all` and `at` take a loan, so the list stays with its
  owner, and what `at` lends keeps the list in its place as long as it is used.
- Each other function uses its list up and gives a new one, so an item is in one list at
  a time and is never copied. What the result does not hold is dropped. A
  program that needs a list twice builds it twice.
- The callbacks run from the first item to the last, each once, and their effects are
  those of the call. `find` and `any` stop at the first item that passes, and `all`
  stops at the first that fails. `try_map` stops at the first `err` and drops what it
  has.
- `sort` takes an [order](README.md#orders) of loans and keeps the places of items that
  it finds equal, so sorting by name and then by age gives people of one age by name.
- Nothing stops the program. `take 9` of five items is all five, and `find` says
  `none`.

A new list takes one slot for each item, and `map`, `try_map`, `filter`, `take`,
`append`, `zip` and `build` build it twice, since the last item is found last. `fold`,
`find`, `drop` and the six that look take none. For `n` items `sort` makes at most `n`
comparisons for each digit that `n` has in base two, and two slots for each comparison.
Only `sort` calls itself before its last step, as often as `n` has digits.

These laws hold for all functions and lists:

```text
reverse (reverse xs) = xs
take n xs |> append (drop n xs) = xs
append ys xs |> reverse = append (reverse xs) (reverse ys)
map (compose f g) = compose (map f) (map g)
append ys xs |> filter p = append (filter p ys) (filter p xs)
append ys xs |> fold f z = ys |> fold f (xs |> fold f z)
sort o (sort o xs) = sort o xs
```

The [laws](../../../tests/next/list/laws.lyr) run on lists of every length from 0 to 6,
which finds a broken law and proves none. The lines of the
[rows](../../../tests/next/list/rows.lyr) and of ten [sorted
lists](../../../tests/next/list/sorted.lyr) come from Python's lists, and
[steps](../../../tests/next/list/steps.lyr) shows what `sort`, `map` and `find` look at,
[looks](../../../tests/next/list/looks.lyr) where `any` and `all` stop, and
[tried](../../../tests/next/list/tried.lyr) where `try_map` does.
The [transcript](../../../tests/next/list/transcript.txt) runs them as native programs.
Then it shows the errors for a list that is [used
twice](../../../tests/next/list/moved.lyr) and for an order of [another
type](../../../tests/next/list/mixed.lyr).

A native program has lists of `u32` alone so far, and calls every function but
`flatten`, `zip`, `try_map` and `at`. The reference evaluator runs them all, but `at`
only where the items own nothing. It stops at lists of more than some fifteen items,
the depth of its calls.
