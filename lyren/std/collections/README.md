# Collections

The S0 package `//std/collections` has one library left, `words`, the
module `env.std.collections.words`. Its suite is
`lyr test //std/collections:words_spec`.

Programs of the full dialect take
[env.std.vec, slice, deque, hash_map, sorted_map and sorted_set](../modules.md)
instead. The libraries `storage`, `deque`, `ordered` and `hashed` of this
package went in [#4409](https://github.com/lyren-lang/lyren/issues/4409),
after the tests of those modules took the cases of their suite. The CLI suite
keeps the fixed storage of `storage` for two programs, as
[fixed_storage.lyr](../../.x/tests/operations/fixed_storage.lyr).

`words` stays until the tools that import it move to the full dialect:
[evict.lyr](../../build/evict.lyr) of `lyren/build` and
[build_model.lyr](../../../tests/build_model.lyr), which are tools in S0, the
S0 modules [env.std.thread](../thread/README.md) and
[regex](../regex/README.md), and the
[programs of the workers](../../../tests/compiler/workers/README.md).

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
