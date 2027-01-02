# Collections

The S0 package `//std/collections` has one library left, `words`, the
module `env.std.collections.words`. Its suite is
`lyr test //std/collections:words_spec`.

For a Lyren program, choose a [collection](../modules.md) such as `env.std.vec`,
`slice`, `deque`, `hash_map`, `sorted_map` or `sorted_set`.
The libraries `storage`, `deque`, `ordered` and `hashed` of this
package went in [#4409](https://github.com/lyren-lang/lyren/issues/4409),
after the tests of those modules took the cases of their suite. The CLI suite
keeps the fixed storage of `storage` for two programs, as
[fixed_storage.lyr](../../.x/tests/operations/fixed_storage.lyr).

The S0 callers that still import `collections.words` include
[the build model](../../../tests/build_model.lyr),
[the thread module](../thread/thread.lyr) and
[the worker teams](../../../tests/compiler/workers/teams.lyr).
The [eviction tool](../../build/evict.lyr) reads numbers with
[`env.std.num.words`](../num/words/words.lyr), a separate module.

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
