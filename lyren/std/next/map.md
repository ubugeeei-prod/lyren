# Maps and sets

[Library modules of the next dialect](README.md)

`env.std.map` holds values under keys, and `env.std.set` holds items that are there
once. Both keep the order that the program gives, so each run looks at them in the same
order. Both are [trees](tree.md): `insert`, `remove`, `get` and `contains` look at a few
entries alone, at most nine of 100 on one way down. An `insert` into a map goes down
twice.

```text
$ cat phones.lyr
// A phone book: insert tells what stood there before, and look goes in order.
let env.std.cmp.(ordering, texts)
let env.std.map
let env.std.map.(map, added, replaced)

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

let asked : string -> ref (map string string) -> () / log :=
  | name book -> match map.get by_name name book with
    | some phone -> log "${name} has ${string.view phone}"
    | none       -> log "${name} has none"

let listed : () -> ref string -> ref string -> () / log :=
  | _ name phone -> log "${string.view name}: ${string.view phone}"
$ lyren exec --next --native lyren/std/next/cmp.lyr lyren/std/next/list.lyr \
    lyren/std/next/tree.lyr lyren/std/next/map.lyr phones.lyr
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
  stays, as [chapter 43](../../.x/spec/43-operations.md#storage-text-and-services) asks,
  and only its value changes. `remove` gives that key back.
- One map has one order. A map does not know which function that is, so a program that
  uses two orders gets a map that finds some of its entries and not others.
- `insert` and `remove` use the map up and give the next one, and nothing is copied. A
  program that asks the [old map](../../../tests/next/map/moved.lyr) is rejected.
- `size` counts the entries, so it takes longer for a larger map.

[Walks](../../../tests/next/map/walks.lyr) of 600 calls on 32 keys agree with
dictionaries in Python: what each call answered, and the entries in order at the end.
The [transcript](../../../tests/next/map/transcript.txt) runs them and the others beside
them.

## Open

Chapter 43 gives these operations for a map in place, and three points differ here:

- `insert` and `remove` take the map by value where the chapter has `mut map K V`.
- The order is an input of each function. The [plan](../surface.md#open-questions) asks
  whether `map` is hashed or sorted, and assumes one map with an explicit policy.
- A map without memory fails with `oom`. The chapter gives the key and the value back
  with a `capacity_error`, a type that no chapter describes.

The reference evaluator stops at maps of more than a few entries, the depth of its
calls. Native programs run them.
