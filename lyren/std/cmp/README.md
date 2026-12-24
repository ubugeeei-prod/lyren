# Order

[cmp.lyr](cmp.lyr) is the module `env.std.cmp`. It compares two words or two
texts, as `memcmp`, `strcmp` and Go's `cmp` do.

| Function | Answer |
| --- | --- |
| `words a b` | `less`, `equal` or `greater`, for how `a` stands to `b` |
| `texts a b` | The same for texts: the first byte that differs decides, then the length |
| `same a b` | Whether two texts have the same bytes. This is `=` for texts. |
| `common a b` | How many bytes the texts share before the first difference |
| `larger a b`, `smaller a b` | One of two words |
| `within low high word` | The word from `low` to `high` that is closest to `word` |
