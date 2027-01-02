# Maps and sets

[Standard library modules](modules.md)

`env.std.map` holds values under keys, and `env.std.set` holds items that are there
once. Both keep the order that the program gives, so each run looks at them in the same
order. Both are [trees](tree.md): `insert`, `remove`, `get` and `contains` look at a few
entries alone, at most nine of 100 on one way down. `map.insert`, `map.put` and
`map.update` each go down once. A key already there keeps its place. Only a new
key can make a side higher.

```text
$ cat phones.lyr
// A phone book: insert tells what stood there before, and look goes in order.
let env.core.effect.(fail, log)
let env.core.failure.(oom)
let env.core.mem.(alloc, ref)
let env.core.option.(none, some)
let env.core.text.(string)
let env.std.(cmp.(ordering, texts), map, map.(map, added, replaced))

let main :=
  | () -> (
    let book :=
      map.empty ()
        |> entered "Mio" "555 0101"
        |> entered "Ada" "555 0102"
        |> entered "Leo" "555 0103"
        |> entered "Ada" "555 0199";
    asked "Leo" book;
    asked "Bo" book;
    map.look listed () book
  )

let by_name : ref string -> ref string -> ordering :=
  | a b -> texts (string.view a) (string.view b)

let entered :
  string -> string -> map string string -> map string string / alloc, fail oom, log :=
  | name phone book -> match map.insert by_name name phone book with
    | added next              -> next
    | replaced (before, next) -> (
      log "instead of ${before}";
      next
    )

let asked : string -> ref (map string string) -> () / log, alloc, fail oom :=
  | name book -> match map.get by_name name book with
    | some phone -> log "${name} has ${string.view phone}"
    | none       -> log "${name} has none"

let listed : () -> ref string -> ref string -> () / log, alloc, fail oom :=
  | _ name phone -> log "${string.view name}: ${string.view phone}"
$ lyr run phones.lyr
instead of 555 0102
Leo has 555 0103
Bo has none
Ada: 555 0199
Leo: 555 0103
Mio: 555 0101
value ()
```

| Function of `map` | Answer |
| --- | --- |
| `empty ()` | A map without entries |
| `insert order key value m` | `added m`, or `replaced (before, m)` with the value that stood under the key |
| `put order key value m` | The map with the value under the key, whatever stood there |
| `update order act start key m` | The map with `act` of the value under the key. A new key gets `act start` |
| `remove order key m` | `removed (under (key, value), m)`, or `missing m` with the map as it was |
| `get order key m` | A loan of the value under the key, or `none` |
| `contains order key m` | Whether the key is there |
| `size m` | The number of entries |
| `look step start m` | `start` with each key and its value taken in by `step`, in order |

| Function of `set` | Answer |
| --- | --- |
| `empty ()` | A set without items |
| `insert order x s` | `s` with `x`. An equal item that is there stays |
| `remove order x s` | `s` without the item that equals `x`, or `s` as it is |
| `contains order x s` | Whether an equal item is there |
| `size s` | The number of items |
| `look step start s` | `start` with a loan of each item taken in by `step`, in order |

- An order that finds two keys equal makes one key of them. The key that the map has
  stays, as [chapter 43](../.x/spec/43-operations.md#storage-text-and-services) asks,
  and only its value changes. `remove` gives that key back.
- One map has one [order](cmp.lyr). A map does not know which function that is,
  so a program that uses two orders gets a map that finds some of its entries and
  not others. Which comparisons run depends on the shape of the tree.
- `update` calls `act` once after the search. A
  [trace](../../tests/stdlib/map/single_pass.lyr) shows the comparisons, the
  value that reaches `act` and where a failure stops the operation.
- `insert`, `put`, `update` and `remove` use the map up and give the next one, and nothing
  is copied. A
  program that asks the [old map](../../tests/stdlib/map/moved.lyr) is rejected.
- `size` counts the entries, so it takes longer for a larger map.

[Walks](../../tests/stdlib/map/walks.lyr) of 600 calls on 32 keys agree with
dictionaries in Python: what each call answered, and the entries in order at the end.
The [transcript](../../tests/stdlib/map/transcript.txt) runs them and the others beside
them.

## Answers that stay

`env.std.memo` keeps the answers of a function in a map, so that equal keys run it once.
No other function of the library does that by itself.

```text
$ cat squares.lyr
// square writes a line for each time that it runs.
let env.core.effect.(attempt, fail, log)
let env.core.failure.(oom)
let env.core.mem.(alloc, mut, ref)
let env.core.num.(u32)
let env.std.(cmp, memo, memo.(memo))

let square : ref u32 -> u32 / log, alloc, fail oom :=
  | n -> (
    log "square ${n}";
    u32 n * u32 n
  )

let order : ref u32 -> ref u32 -> cmp.ordering :=
  | x y -> cmp.words (u32 x) (u32 y)

let same : ref u32 -> u32 :=
  | x -> u32 x

let main :=
  | () -> with attempt
    let answers : memo u32 u32 := mut (memo.empty ())
    let first  := memo.recall order square same 3 answers
    let second := memo.recall order square same 3 answers
    (first, second, memo.size answers)
$ lyr run squares.lyr
square 3
value ok (9, 9, 1)
```

| Function | Answer |
| --- | --- |
| `empty ()` | A memo without answers |
| `recall order f use key m` | `use` of the answer of `f` for `key`, which `m` has afterwards |
| `size m` | The number of answers |

- `use` reads the answer where it lies, so an answer may own a text or a list.
- One memo has one order and one function, and it does not know which ones.
- `f` gets no way to the memo, so a function that calls itself does not find its own
  answers there.
- If the answer finds no room, `recall` fails with `oom` and the memo is empty.

## Open

Chapter 43 gives these operations for a map in place, and three points differ here:

- `insert` and `remove` take the map by value where the chapter has `mut map K V`.
- The order is an input of each function. The [plan](surface.md#open-questions) asks
  whether `map` is hashed or sorted, and assumes one map with an explicit policy.
- A map without memory fails with `oom`. The chapter gives the key and the value back
  with a `capacity_error`, a type that no chapter describes.

The reference evaluator runs maps of 31 entries, and larger ones until its limits on
depth and on steps. Native programs run them.
