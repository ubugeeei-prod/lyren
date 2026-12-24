# Collections

Vectors, slices, deques, maps and sets of words. This package is
`//std/collections`.

| Library | Holds |
| --- | --- |
| `storage` | Vectors of fixed capacity and slices |
| `deque` | A ring that grows and shrinks at both ends |
| `ordered` | Maps and sets in key order |
| `hashed` | A map with an explicit hash, which returns the results of `ordered` |
| `words` | [Words in order](#words-in-order), the module `env.std.collections.words` |

Name each library whose functions or results a target uses, as in
`external (package := "std/collections", name := "deque")`. Run
`lyren test //std/collections:spec` to check the first four. The suite of
`words` is `//std/collections:words_spec`.

## Fixed storage

[storage.lyr](storage.lyr) implements the vector and slice operations of
[43-operations.md](../../.x/spec/43-operations.md#storage-text-and-services)
for words in a caller's region. Nothing in it allocates, and no vector
grows.

| Operation | Contract | Result |
| --- | --- | --- |
| `vector_in region` | an empty vector: the length word, then size / 4 - 1 item slots | `vector_ready`, `region_too_small` below four bytes |
| `try_push x v` | vector.try_push with fixed capacity | `pushed`, or `vector_full x` with the region unchanged |
| `pop v` | vector.pop | `popped x`, `vector_empty` |
| `slice_of region`, `vector_items v` | every whole word of a region, the items of a vector | `word_slice` |
| `slice_get i s` | slice.get | `found_item x`, `index_outside` |
| `split_at i s` | slice.split_at: the first i items and the rest, sharing the region | `split_into (prefix, suffix)`, `split_refused` past the end |

A vector is its region: pushing and popping write the length word, so
every copy of the vector sees the change, as a `mut vector` would. A
slice is a start and a count over a region and copies nothing. S0
cannot enforce exclusive access, so the disjointness of a split's prefix
and suffix is a property of their ranges only. The
[operations programs](../../.x/tests/operations/README.md) check
operations_push and operations_split.

[deque.lyr](deque.lyr) keeps a double-ended queue of words in a caller's
region the same way: the index of the front item, the count, then a ring
of size / 4 - 2 slots. `deque_in region` returns `deque_ready`, or
`deque_too_small` below eight bytes. `push_back x d` and `push_front x d`
return `deque_pushed`, or `deque_full x` with the region unchanged.
`pop_front d`, deque.pop_front, and `pop_back d` return `deque_item x` or
`deque_empty`. Every operation does a constant amount of work, and a
deque of capacity zero is always full and empty, without dividing by its
capacity. The [deque program](../../.x/tests/operations/README.md) checks
the order of both ends across the end of the ring.

## Ordered maps and sets

[ordered.lyr](ordered.lyr) implements map.get, map.insert and
set.contains of
[43-operations.md](../../.x/spec/43-operations.md#storage-text-and-services)
for word keys in a caller's region.
Keys compare with word equality and unsigned order, a lawful total
order, so there is no hash, key policy or entropy. The region holds the
count, then the entries in increasing key order: a key and a value for
an `ordered_map`, a key for an `ordered_set`.

| Operation | Contract | Result |
| --- | --- | --- |
| `map_in region`, `set_in region` | an empty container with (size / 4 - 1) / 2 entries, or size / 4 - 1 keys | `map_ready`, `set_ready`, or `map_too_small`, `set_too_small` below four bytes |
| `map_get k m` | map.get | `map_found v`, `map_missing` |
| `map_insert k v m` | map.insert | `map_inserted`, `map_replaced previous`, or `map_full (k, v)` with the region unchanged |
| `set_contains k s` | set.contains | bool |
| `set_insert k s` | add a key | `set_added`, `set_present`, or `set_full k` |

A lookup is a binary search over the sorted entries. An insert of a new
key shifts the later entries up by one, so it moves at most the whole
container. Replacing the value of a resident key keeps that key, returns
the previous value and needs no room, so it succeeds in a full map. A
new key that finds no room comes back with its value, and nothing is
written. Words have no identity beyond their bits, so keeping the
resident key and releasing the input key are not observable here. The
[map program](../../.x/tests/operations/README.md) checks both containers
and compares a 60-entry map with a table indexed by key.

[hashed.lyr](hashed.lyr) keeps a `hashed_map` of word keys with an
explicit hash and returns the `map_lookup` and `map_insertion` of
ordered.lyr. `hashed_in hash region` takes a `word_hash`: `multiplicative
m` sends a key to (key × m, wrapping) mod the slot count. Equal keys
always hash alike, word equality is lawful, and nothing comes from
entropy, so the hashed-collection requirements of 43-operations.md hold
by construction. The region holds the count and (size / 4 - 1) / 3 slots
of a used flag, a key and a value; it needs 16 bytes for one slot.
`hashed_get` and `hashed_insert` probe linearly from the home slot and
visit each slot at most once, so a full map refuses a new key with both
inputs after one pass, while a resident key's value is still replaced.
Nothing is removed, so a probe stops at the first unused slot. A
multiplier of 0 puts every key in slot 0; lookups stay correct and cost
up to one probe per entry.

## Words in order

[words.lyr](words.lyr) is the module `env.std.collections.words`. A region
holds words side by side, an index counts words, and a range goes from
`start` up to `stop`.

| Function | Answer |
| --- | --- |
| `load region index`, `store region word index` | The word, or the index after it |
| `swap region a b` | Changes the places of two words |
| `sort region start stop` | The region with the range in order, the smallest word first |
| `bound region start stop word` | The first index whose word is not below a word, or `stop` |
| `search region start stop word` | `found index` for the first equal word, or `missing index` with the place where it can go in |

`sort` is heapsort. It needs no second region and takes about the same time
for every order. Equal words cannot be told apart, so it is no loss that
heapsort can change their order. `bound` and `search` need a range in order.
