# Bounds

[Tono](README.md) · [Goals of a program](goals.md) · [Tono and the Lyren kernel](kernel.md)

The bound `i * w + j < h * w` of an index into a grid follows from `i < h` and
`j < w`, but no sum of these two facts shows it. [Rule 11](#rule-11) of a certificate
states such a step. It adds, divides and multiplies comparisons. From signature
version 9 on a [search](#search) finds its nodes.

## Naturals and integers

A comparison takes two naturals, sort 1, or two exact integers, sort 7. The integers
need version 9:

- The word of an integer constant is its two's complement. So the constants go from
  -2,147,483,648 to 2,147,483,647. A larger number is a product or a sum of them.
- There is no subtraction. Send `x - y` as `x + -1 * y`.
- A node never mixes the two sorts. A natural `n` in a goal about integers is an
  integer variable with the fact `0 <= n`.

Nothing wraps in either sort. [Goals of a program](goals.md) shows how to ask whether
a result fits its word.

## Rule 11

Rule 11 concludes one comparison from others. A comparison is a row E that is not
negative: `x <= y` is the row y - x and `x < y` is y - x - 1. Each term of the
parameters has a weight, the low word first, and two factors:

| Factor | Row |
| --- | --- |
| 0 | the constant 1 |
| 1 to 16 | the natural in slot 0 to 15, which has to exist |
| 17 | -E - 1, the negation of the conclusion |
| 18 + i | premise i |

Assume that the premises hold and the conclusion fails. Then no factor is
negative, and neither is the sum of the terms, which are products of a weight and
two factors. Replay multiplies them out and subtracts the sum from -1. If the result
is never negative, the sum is at most -1, so the conclusion holds. Replay sees this
from the entries of the result, one for each variable and each product:

- No entry is negative.
- For integers a variable has no entry, and neither has a product of two different
  ones, because their values can be negative. A square has no such value, so it may
  have an entry.

An integer variable is no factor for the same reason. One rule serves these cases:

| Case | Example | Terms |
| --- | --- | --- |
| Sum of bounds | `lo + i < n` from `lo + d <= n` and `i < d` | The negation and both premises |
| Division | `i < n` from `4 * i < 4 * n` | Four times the negation and the premise |
| Contradictory facts | anything from `i < n` and `n <= i` | Both premises, without the negation |
| Product | `i * w + j < h * w` from `i < h` and `j < w` | The negation, w times the first premise and the second one |
| Product of integers | The same goal, also from `0 <= w` | The negation, the third premise times the first and the second one |

No entry has more than two variables. A product of three is refused, even if it
would cancel later or its term has the weight 0. A row has room for 32 entries:
the constant, the variables and their products. A certificate beyond a limit
fails with verdict 5.

## Rule 13

From signature version 9 on rule 13 concludes that one of two comparisons holds, such
as `i < n or n <= i`. It takes no premise and no parameter. Let E and F be the rows of
the two comparisons. Replay accepts the node if E + F + 1 is never negative, which it
sees from the entries as [above](#rule-11). If both comparisons failed, each row would
be at most -1, and so would be this sum.

A proof by [cases](README.md#certificates) can start from such a node. No sum of
bounds proves `a <= a * a`, because it does not hold for 1/2. These six nodes prove it
for naturals and for integers:

| Node | Rule | Premises | Conclusion |
| --- | --- | --- | --- |
| 0 | 13 | | `a <= 0 or 1 <= a` |
| 1 | 9 | | `a <= 0` |
| 2 | 11 | 1 | `a <= a * a`, by the negation and premise 1 |
| 3 | 9 | | `1 <= a` |
| 4 | 11 | 3 | `a <= a * a`, by the negation, premise 3 and premise 3 times itself |
| 5 | 12 | 0, 2, 4 | `a <= a * a` |

Search does not write such a node yet.

## Numbers

An entry is an integer with a sign and a magnitude below 2^240. A result that
needs more fails the rule with verdict 5 and is never cut off. The proof that a
product of two words of 64 bits has at most 128 bits fits in. Rule 2 computes with
the same rows in every version, so its weights and sums do not end at 2^28 and its
forms may multiply two variables.

## Search

Under version 9 [simplex.lyr](search/simplex.lyr) looks for one node of rule 11. It gets
every goal about integers, and a goal about naturals that neither the
[candidates](README.md#search) nor the [chains](README.md#differences) prove. The goal
and the facts can have any shape and any constant.

1. The negated goal and each fact that is a comparison become a row, an
   expression that is not negative.
2. Products join them. A product is a row times a natural that occurs in a
   product, or two rows. Neither row has a product itself. The first round takes
   only products whose monomials all occur in earlier rows. The second one also
   takes each product that shares a product of two variables with an earlier row,
   and repeats this until it finds no more.
3. The [pivots](search/pivots.lyr) of the simplex method look for values that satisfy
   every row. If there are none, one row shows it, and its numbers are the weights
   of the proof. No number is ever rounded.
4. The values that satisfy every row can be fractions. Search tries them rounded
   down and then rounded up. If they refute the goal and keep every fact, they are
   the countermodel. If not, the second round follows, and after it the
   [assignments](README.md#assignments).

A natural is never negative, so its value is one more bound for the pivots. An
integer has no such bound. The pivots solve a row for it first, and that row says
only what its value is.

A round costs one step and one more for each fact. Each product costs one, taken
or not. So does each pivot and each row that a pivot changes. A row costs another
step for each 16 limbs of 16 bits that its products have beyond two for each number.
Every choice takes the least label, so the pivots end and the answer never varies.

Not every proof has room, and search goes on without the part that has none:

- A row whose numbers reach 2^240 states nothing from then on.
- The weights of a proof lose their common divisor. One beyond two words becomes
  several terms with the same factors. If the proof then has more than 96 terms, its
  row states nothing either, and the pivots look for another proof. If there is
  none, the answer is reason 4.

The pivots prove what follows for fractions. Rule 11 then rounds the goal, but
nothing in between. [Some goals](goals.md#what-stays-open) need more.
