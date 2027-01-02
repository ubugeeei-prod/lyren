# Order

Import [env.std.order.cmp](cmp.lyr) to compare two words or two byte slices.
For generic orders, use [env.std.cmp](../cmp.lyr).

Run `lyr test //std/order:spec` to check the [full-dialect suite](spec/spec.lyr).
It uses `bytes` so a zero byte or a byte above 127 is part of the comparison.

| Function | Answer |
| --- | --- |
| `words a b` | `less`, `equal` or `greater`, for how `a` stands to `b` |
| `texts a b` | The same for texts: the first byte that differs decides, then the length |
| `same a b` | Whether two texts have the same bytes. This is `=` for texts. |
| `same_run count a i b j` | Whether `count` bytes from index `i` of `a` on are the same as those from index `j` of `b` on. This is `memcmp` in the middle of two texts. |
| `common a b` | How many bytes the texts share before the first difference |
| `larger a b`, `smaller a b` | One of two words |
| `within low high word` | The word from `low` to `high` that is closest to `word` |
