# Maps and sets in order that change in place

[Standard library modules](modules.md)

`env.std.sorted_map` keeps values under keys in the order of the keys, and
`env.std.sorted_set` keeps items in their order. Both change in place. They answer what a
[hash map](hash_map.md) cannot: which key comes next, which one is the least, and what lies
between two keys. A look for one key takes longer there than in a hash map. The
[map](map.md) and the set beside them have an order too, but each insert gives a new one.

```text
$ cat words.lyr
let env.std.(cmp.(ordering, texts), sorted_map, sorted_map.(sorted_map))

let r := arena 100000

let main :=
  | () -> (
    let stops : sorted_map string u32 := mut (sorted_map.empty_in r);
    sorted_map.insert by_name "Nara" 42 stops;
    sorted_map.insert by_name "Kobe" 31 stops;
    sorted_map.insert by_name "Uji"  15 stops;
    sorted_map.insert by_name "Otsu" 10 stops;
    log (sorted_map.look told "all:" stops);
    match sorted_map.first_after by_name "Mie" stops with
      | some x -> log "behind Mie comes ${x.key}"
      | none   -> log "nothing comes behind Mie";
    log (sorted_map.look_between by_name "L" "P" told "from L to P:" stops)
  )

let told : string -> ref string -> ref u32 -> string :=
  | line stop minutes -> "${line} ${stop} ${minutes}"

let by_name : ref string -> ref string -> ordering :=
  | x y -> texts (string.view x) (string.view y)
$ lyr exec words.lyr
all: Kobe 31 Nara 42 Otsu 10 Uji 15
behind Mie comes Nara
from L to P: Nara 42 Otsu 10
value ()
```

A map does not know its order. Each function that looks for a key takes the order first, as
[`sort`](vec.md) does, and one map has one of them. Keys that come `equal` are the same
key. `order`, `m` and `s` are the order, the map and the set.

| Function | Answer |
| --- | --- |
| `size m` | How many keys the map has |
| `get order key m` | A loan of the value under the key, or `none` |
| `contains order key m` | Whether the map has the key |
| `first m`, `last m` | A loan of the entry with the least or the greatest key, or `none` |
| `first_from order key m` | The first entry whose key is this one or comes after it |
| `first_after order key m` | The first entry whose key comes after this one |
| `last_before order key m` | The last entry whose key comes before this one |
| `last_up_to order key m` | The last entry whose key is this one or comes before it |
| `look step start m` | `start` with each key and its value taken in by `step`, the least key first |
| `look_between order low high step start m` | The same for the keys from `low` on that come before `high` |

| Function | Change |
| --- | --- |
| `empty_in r` | A new map, whose storage comes from the provider `r` |
| `insert order key value m` | The value stands under the key. Gives the one that stood there, or `none` |
| `update order act start key m` | `act` changes the value under the key where it lies. A new key gets `start` first |
| `push order p key item m` | The item goes behind the others in the vec under the key. A new key gets a vec from the provider `p` with this item in it |
| `change act m` | `act` changes each value where it lies and has a loan of its key, the least key first |
| `remove order key m` | Gives the `entry` with the key and the value, or `none` |
| `pop_first m`, `pop_last m` | Takes the entry with the least or the greatest key out and gives it, or `none` |
| `retain test m` | The entries stay whose key and value pass |
| `clear m` | No entry stays, and the storage does |

An `entry` has the fields `key` and `value`. A set has `empty_in`, `size`, `contains`,
`first`, `last`, `first_from`, `first_after`, `last_before`, `last_up_to`, `look`,
`look_between`, `insert`, `remove`, `pop_first`, `pop_last`, `retain` and `clear` with the
item in place of the entry. Its `insert` tells whether the item is new.

- **From one key to the next.** `first_after order key m` finds the key anew each time, so a
  walk with it may stop, change the map and go on, even where `key` itself is gone. `look`
  and `look_between` go from entry to entry and take less for each.
- **Between two keys.** `look_between` takes `low` and leaves `high`, as `xs[a..b]` does. If
  `low` does not come before `high` there is nothing between them.
- **Equal keys.** `insert` and `update` keep the key that is there and drop the new one.
- **An order that contradicts itself.** A key may then stand in the map twice or not be
  found again. Each call still ends, and `look` visits each entry once.
- **Loans.** What `get` and its neighbors give is a loan of the map and not of the key. The
  map cannot change [while it is in use](../../tests/stdlib/sorted_maps/kept.lyr), and
  one behind a `ref` [cannot change at all](../../tests/stdlib/sorted_maps/shared.lyr).
- **A test that fails.** `retain` asks all entries before it drops one, so if the test fails
  [the map has what it had](../../tests/stdlib/sorted_maps/failure.lyr). So does one whose
  order fails. A `change` that fails keeps what it did before, and an `update` whose `act`
  fails has put a new key in with `start`.
- **Refused storage.** `insert`, `update` and `push` fail with `oom` where the provider
  refuses. The [map has what it had](../../tests/stdlib/sorted_maps/refused.lyr), and the
  new key and value are gone. A key that the map has needs no storage, so its value
  changes in a full map.
- **What a key and a value may be.** Anything that a [vec](../elaborate/vecs.md)
  takes from a generic function, such as
  [texts and boxes](../../tests/stdlib/sorted_maps/owned.lyr) or
  [vecs](../../tests/stdlib/sorted_maps/groups.lyr).

## Storage

[btree.lyr](btree.lyr) and [btree_edit.lyr](btree_edit.lyr) have what both share, a
B-tree. Seven to fifteen entries lie one behind the other in a node, and only the root
has fewer. A search looks into one node on each level. It tests the eighth slot first
and then scans in front of that or behind it (so the order of comparisons can differ
and the eighth slot may be compared twice). A million keys have at most seven levels,
where the [tree](tree.md) of one entry a node has twenty and more.

A node is no value of its own. Its number leads to sixteen slots of one vec and to as
many places for its children in a second one. A split takes a node from the end of both or
one that went out of use, and nothing gives storage back before the map ends. An insert that
needs new nodes has all of them before it moves the first entry.

The tree returns an `option u32` for the slot found by `first`, `last`, `bound` or
`last_in`. [Slot zero](../../tests/stdlib/sorted_maps/positions.lyr) can hold an item.
A [missing slot](../../tests/stdlib/sorted_maps/missing.lyr) is `none`. A walk with no
start visits nothing. A walk with a start and no stop visits through the last item.

A search for an insertion point in a fresh tree gives `gap 0`. The first item
will occupy that slot. A leaf has no child and the root has no parent, so
`child_at`, `above` and `up_of` can return `none`. Positions describe the tree
at the time of the search. Search again after an edit. Taking an item from
a vacant slot returns `none` and leaves its neighbours in place.

Use `root_of` and `first_spare` for the root and the first unused node. Both return `none`
on a fresh tree. The [packed links](btree.lyr) stay private. This lets the
[editor](btree_edit.lyr) append a row of child positions in one step without
exposing a number for a missing node.

The lines of twelve [walks](../../tests/stdlib/sorted_maps/walks.lyr), each of a thousand
changes to a map and to a set, come from a model in Python. After each change the program
checks the rules of the tree. [Laws](../../tests/stdlib/sorted_maps/laws.lyr) runs what
[chapter 46](../.x/spec/46-library-laws.md#maps-in-order-in-place) says. The
[transcript](../../tests/stdlib/sorted_maps/transcript.txt) runs them as native programs.
[Speed](core.md#speed) has the times beside two other languages.
