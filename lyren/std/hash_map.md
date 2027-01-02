# Maps and sets that change in place

[Standard library modules](modules.md)

`env.std.hash_map` keeps values under keys and `env.std.hash_set` keeps items that are there
once. Both find a key by its hash and change in place, so a look at a key takes about as
long in a large map as in a small one. The [map](map.md) and the set beside them are trees:
they keep their keys in an order, and an insert gives a new map. A
[`sorted_map`](sorted_map.md) has an order and changes in place.

```text
$ cat words.lyr
let env.std.(hash, hash_map, hash_map.(hash_map))

let r := arena 100000

let main :=
  | () -> (
    let counts : hash_map string u32 := mut (hash_map.empty_in r);
    log "${count "tea" counts} ${count "milk" counts} ${count "tea" counts}";
    match hash_map.get hash_of same "tea" counts with
      | some n -> log "tea ${n}"
      | none   -> log "no tea";
    log (hash_map.look told "all:" counts)
  )

let count :
  string -> mut (hash_map string u32) -> u32 / alloc, fail oom, state, diverge :=
  | word counts -> (
    hash_map.update hash_of same one_more 0 word counts;
    hash_map.size counts
  )

let one_more : mut u32 -> () / state :=
  | n -> (
    n := n + 1;
  )

let told : string -> ref string -> ref u32 -> string :=
  | line word n -> "${line} ${word} ${n}"

let hash_of : ref string -> u64 :=
  | word -> hash.text (string.view word) hash.start

let same : ref string -> ref string -> bool :=
  | x y -> decide_bool (string.view x = string.view y)
$ lyr exec words.lyr
1 2 2
tea 2
all: tea 2 milk 1
value ()
```

A map does not know its policy. Each function that looks for a key takes the hash of a key
first and then the test for equal keys, and one map has one of each. Keys that are equal
need the same hash. The other way round a clash costs time and nothing else. `hash`, `same`,
`m` and `s` are these inputs, the map and the set.

| Function | Answer |
| --- | --- |
| `size m` | How many keys the map has |
| `get hash same key m` | A loan of the value under the key, or `none` |
| `contains hash same key m` | Whether the map has the key |
| `look step start m` | `start` with each key and its value taken in by `step` |

| Function | Change |
| --- | --- |
| `empty_in r` | A new map, whose storage comes from the provider `r` |
| `insert hash same key value m` | The value stands under the key. Gives the one that stood there, or `none` |
| `update hash same act start key m` | `act` changes the value under the key where it lies. A new key gets `start` first |
| `push hash same p key item m` | The item goes behind the others in the vec under the key. A new key gets a vec from the provider `p` with this item in it |
| `change act m` | `act` changes each value where it lies and has a loan of its key |
| `remove hash same key m` | Gives the `entry` with the key and the value, or `none` |
| `retain test m` | The entries stay whose key and value pass |
| `clear m` | No entry stays, and the storage does |
| `reserve n m` | The next `n` new keys move no slot |

`push` puts what belongs together under one key, and it looks for the key once:

```text
let move :
  string -> string -> mut (hash_map string (vec string)) ->
    () / alloc, fail oom, state, diverge :=
  | name town towns -> hash_map.push hash_of same r town name towns
```

`hash_map.change turned towns` then does the same with each group, such as putting it in
order. [Groups](../../tests/stdlib/hash_maps/groups.lyr) has the whole program.

A set has `empty_in`, `size`, `contains`, `look`, `insert`, `remove`, `retain`, `clear` and
`reserve` with the item in place of the key. Its `insert` tells whether the item is new, and
its `remove` gives the item back.

- **Order.** `look` and `retain` take the keys in the order in which they came, and no hash
  decides it. `remove` puts the last entry in the place of the one that goes, as
  [`swap_remove`](vec.md) does. So the same steps give the same order on every machine
  and in every run.
- **Hashes.** The low bits of a hash need not be good: the map mixes all of them. A number
  may be its own hash, and [`hash.text`](hash.md) is one for texts. Anyone who knows the
  function can choose keys that clash, and then each step takes as long as the map is
  large. Where keys come from strangers, a start of `hash.text` that only the program knows
  makes that harder, but FNV-1a keeps no secret.
- **Equal keys.** `insert` and `update` keep the key that is there and drop the new one.
- **Loans.** What `get` gives is a loan of the map and not of the key, so the key may be
  a [new text](../../tests/stdlib/hash_maps/literal.lyr). The map cannot change
  [while it is in use](../../tests/stdlib/hash_maps/kept.lyr), and a map behind a `ref`
  [cannot change at all](../../tests/stdlib/hash_maps/shared.lyr).
- **Storage.** The entries stand one behind the other in a vec, with 32 bits of the hash
  beside each. A second vec has the slots, 8 bytes for each, a power of two of them, of
  which a quarter or more stays free. Both grow to twice their size. Nothing gives storage
  back before the map ends.
- **Refused storage.** `insert`, `update`, `push` and `reserve` fail with `oom` where the provider
  refuses. The [map has what it had](../../tests/stdlib/hash_maps/refused.lyr), and the new
  key and value are gone. A key that the map has needs no storage, so its value changes
  in a full map. A key gets a group only together with
  [its first item](../../tests/stdlib/hash_maps/groups_refused.lyr).
- **What a value may be.** Anything that a [vec](../elaborate/vecs.md) takes from a
  generic function: numbers, texts, boxes, records, vecs and
  [other maps](../../tests/stdlib/hash_maps/nested.lyr). The storage of a value has to
  last as long as the map, so `push` takes no provider of an arena that
  [ends before it](../../tests/stdlib/hash_maps/groups_short.lyr).

[table.lyr](table.lyr) has what both share. A search goes from slot to slot and looks at an
item only where all 32 bits of the mark agree. `remove` moves the slots behind the free one
back, so nothing marks where an item was and no map gets slow from many changes.

The lines of twelve [walks](../../tests/stdlib/hash_maps/walks.lyr), each of sixty changes
to a map and to a set, come from a model in Python. In four of them all keys have eight
hashes, and in four more only one. [Laws](../../tests/stdlib/hash_maps/laws.lyr) runs what
[chapter 46](../.x/spec/46-library-laws.md#maps-in-place) says, and
[owned](../../tests/stdlib/hash_maps/owned.lyr) has texts and boxes in both.
[Group laws](../../tests/stdlib/hash_maps/group_laws.lyr) does the same for `push` and
`change`. The
[transcript](../../tests/stdlib/hash_maps/transcript.txt) runs them as native programs.
[Speed](core.md#speed) has the times beside three other languages.
