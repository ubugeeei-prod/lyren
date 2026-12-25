# The budget of embed

A large module gets a budget for [`embed`](README.md#passes-on-calls), so that the
passes behind it still fit. It is the most work that `ranges` takes, 72,000,000 / 58 =
1,241,379, since that is the dearest of them in the usual order. If the module would
have more work with all calls written out, only the lightest functions go: all up to the
greatest weight that fits together with the lighter ones. The calls of one weight go
together or not at all, so the order of the functions plays no part. The work of the
function itself counts as saved if no export and no tail call needs it. A module of up
to 709,359 can never go over the budget.

So a small change of a source can move a whole weight in or out. In `next_generate` of
cf368f4c0 the last weight is 14. With another one the program would have these bytes:

| Last weight | Bytes | More than the line above |
| --- | --- | --- |
| 12 | 1,208,571 | |
| 13 | 1,227,852 | 19,281 |
| 14 | 1,241,361 | 13,509 |
| 15 | 1,249,804 | 8,443 |
| 16 | 1,260,792 | 10,988 |
| 17 | 1,289,080 | 28,288 |
| 18 | 1,310,023 | 20,943 |

With 18 it has 1,237,227 units of work in front of `ranges`, 99.7 % of the budget, so
that is about the largest that the budget lets it become. A step is up to 28,288 bytes,
and all of these stay below the limit of 1,343,488 in
[tool_sizes.lyr](../../.x/tool_sizes.lyr).
