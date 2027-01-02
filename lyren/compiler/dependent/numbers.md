# Numbers in the kernel

`2 * (m + n)` and `n + m + (m + n)` are one number, whatever m and n are. The kernel
sees that without a proof, by the [rules of chapter 12](../../.x/spec/12-kernel.md#numbers).
[arithmetic.lyr](arithmetic.lyr) gives each number one normal form and has
the rules for orders and induction. [kernel.lyr](kernel.lyr) checks the parts
of sums and products. Both are in the [trusted base](trusted.md).
[numbers.lyr](numbers.lyr) reads and types the same terms for the checker.

## Normal form

A number is a sum of products. Each product counts as often as a numeral says, and a
last numeral counts the empty product.

| Tag | Record | Meaning |
| --- | --- | --- |
| 2 | A numeral and its type | A number that is known |
| 68 | A product, a numeral and the rest of the sum | The product as often as the numeral says, and the rest |
| 69 | A factor and the rest of the product | Both multiplied |
| other | Any other term of type nat | A factor that is not known |

More records are about numbers. Those of proofs have tags of their own, so that no
damaged record reads a number as a proof:

| Tag | Record | Meaning |
| --- | --- | --- |
| 70 | Two numbers | The type `x ≤ y` |
| 71 | A motive, a link to two methods and a number | `elim p z s n` that does not compute |
| 72 | An order, and a proof of another one or zero | A proof that follows by counting, or `refl` |
| 73 | Two proofs | `h + k` |
| 74 | Two proofs, or a proof and a number | `h * k` or `n * h` |
| 75 | A motive and a proof | `elim p h` for an order that no number satisfies |

The checker puts each proof into a record 72 that states its order. Conversion compares
two of these by their orders alone. It also takes a proof and the record around it for
one, as in `f = (| h -> f h)`. If a substitution makes an order out of the type of an
input, the input gets its record there. So `| h k -> refl` proves `is_prop (m ≤ n)` for
`is_prop a = ∀ (x y : a) -> x = y`.

For `f : nat -> a`, the calls in `f 0 = f 1` have no order to record until
the carrier `a` becomes `m ≤ n`. At that point [path substitution](kernel_paths.lyr)
records both ends as proofs, keeping the calls for the kernel to check.
The same rule applies to projections. It does not identify the ends of
a path at `nat` or at another path type. See
[PRF.NUMBER.084–085 and 110–111](../../.x/tests/evidence/numbers/orders.lyr)
and the [damaged proofs](../../../tests/compiler/evidence/mutations.md).

- A sum lists each product once. So `x + 2 * x` has one product that counts three times.
- Products and factors have no order. Two sums are one number if each product of the
  one has a place of its own in the other, and factors are compared by conversion.
- A product that counts once and has nothing after it stands alone. So `x + 0` and
  `1 * x` are the record of x itself.

For sums of distinct fresh variables in increasing record order,
[arithmetic](arithmetic.lyr) visits each pair of terms once. When the
two lists have unit coefficients, no constant and disjoint ranges, it
starts with the same list whichever sum comes first.

Otherwise a linear walk links each term to its match in the other sum.
For distinct variables v and w in both sums, the coefficient of `v*w` is
`x[v]*y[w] + x[w]*y[v]`. A square or a pair without a match needs just
one multiplication. The constant counts the empty product, last in
either sum. Walking the links backwards while prepending terms preserves
the order of first occurrence in the displayed type. This takes `m*n`
pair visits and at most `m+n` links for sums of m and n terms. The
[arithmetic tests](tests/arithmetic.lyr) check both orders, a weighted
expansion with constants and the multiplicities in a 36-variable square.

### Products over disjoint variables

For two other sums of products of fresh variables, check whether the
sets of variables are disjoint. If they are, the factors in either set
recover that side of a pair from its product. The empty product recovers
the constant. Each pair therefore gives a distinct product. The same
expansion visits all pairs with no matches between the two lists.
The two reversed lists preserve term order and keep the constant last.

[monomials.lyr](monomials.lyr) borrows the unused end of the arena for
one byte per variable record, wrapping the index if needed. Clear the
positions used on the right, mark the positions used on the left and
check the right again. A shared variable always finds its mark. A
collision can only send disjoint inputs to the general search. These
walks take time proportional to the factors in the two sums. Clearing
every slot instead exhausted the native step budget in the
[repeated product probe](tests/product_bench.lyr).

### Grouping term pairs

When the sets overlap, different pairs can have the same product.
For each product r, its coefficient is the sum of `a[p]*b[q]` over
all pairs with `p*q = r`. For example, in `(N*a*a + 2*a*b + b*b)^2`
the three contributions to `a*a*b*b` are N, 4 and N.

For a square, take just the pairs `i <= j`. Count each pair on the
diagonal once and double every other contribution, including those
in a group with more than two pairs. In row order `(i,j)` precedes
`(j,i)` for `i < j`, so the first occurrence of a product stays put.
Use the same list for both factors only if the terms, coefficients and
order of factors agree, including the constant. Then equal term pointers
identify the diagonal even if two terms happen to have equal values.

By default, index pairs by the symmetric hash of their factors. Check
each candidate by [matching factors](#indexing-products), just as for
individual products. Read the lists of factors
separately so that no product is allocated while the table is live.

For m and n nonconstant terms, allow one extra term per side for the
constant. The bound P on pairs is `(m+1)*(n+1)`, or `(m+1)*(m+2)/2` for
a square. Before multiplying, check by division that the available
words in whole records cover at least `2*P+1` words. This bounds the
number of visits and leaves room for a table of P+1 slots and at
least P words for groups.

Evaluate each sum at all ones, including its constant. The product of
the totals is the sum of all the contributions. They are nonnegative,
so this bounds every intermediate coefficient, even after doubling.
Stop adding before a total reaches the limb base B = 10^9. For positive totals
u and v below B, test `v <= (B-1) / u` by integer division.

If the bound fits in one limb, [products.lyr](products.lyr) accumulates
each coefficient directly. Normally it hashes the left factors once per
row. Multiplication of the factor keys commutes modulo 2^32, so starting
each right product with the left hash gives the same slot as starting
each left product with the right hash.
In a square the first column visited is the diagonal. Use the left
coefficient there and twice that coefficient for the rest of the row.

Grow one triple per distinct product downwards from the high end of
the free space. Each triple holds the running coefficient and the first
pair's two factor lists. Prefer a table of 2P+1 slots at the cursor.
Shrink it as far as P+1 to leave 3P words for triples. With fewer
than 4P+1 words, keep P+1 slots and rely on repeated products needing
no new triple. Linear probing always finds a free slot or a matching
product. A hash match still requires checking all factor counts.
If a new triple would overlap the table, stop and use insertion.
The cursor has not moved and no partial list escapes.

For a pair bound of at least 128, try caching the factor counts as
one word per term if the full table and all triples fit. Let d and e
be the largest degrees on the left and right, each at least one.
Assign each fresh variable a digit
in base r = d+e+1 by record identity, using the same assignment on
both sides. In a pair each exponent is at most d+e, so adding the
two codes cannot carry between digits. The constant has code zero.
Add one to the combined code so zero can select ordinary factor
comparison. Only a full code match joins two groups, even when
different codes hash to the same slot.

For k digits the code including the offset is at most r^k. Divide
4294967295 repeatedly by r to count how many digits fit without
overflow. For a square, degree two allows 13 variables, degree four
allows ten, and degree 15 still allows six.

Use a parallel word per slot for these codes. After that array, keep
one identity per digit and three words per term for the original
product, coefficient and digit vector. For a square, cache the terms
once and start each row at its diagonal. Otherwise append the right
terms after the left terms and start every row at the first right term.
The two ranges are disjoint, so no pair doubles its contribution.
Check every write against the reserved triples. No slot is filled until
the whole input fits. If space, degree or variable count rules out
packing, use the original lists. Both paths keep the first pair's
factor order for display.

After the table's last use, read the triples upwards in reverse order
of first occurrence. Read all three words before allocating the group.
For left degree d, merging copies at most d factors. The sum cell, its
numeral and type need at most three records. Allow two more for a
trailing zero. If these d+5 records could reach the next unread triple,
rewind to the original cursor and use ordinary multiplication. All
inputs predate the table and the sharing cache checks live records.
The last group has no unread neighbor. Normal allocation checks the
arena limit throughout.

If the coefficient bound exceeds one limb, make a contiguous list
of private links in row order, one per pair, pointing to the two
source terms. Index those links.
Each slot keeps the first pair of its group. The third fields of these
pairs link the groups in reverse order of first occurrence. Within a
group, the position word of its first pair points to the last duplicate.
The third field of each duplicate points to the preceding duplicate.
After probing, walk the groups, clear the temporary position words
and add the contributions with the ordinary multiple-limb operations.

Both paths construct each product just once, in the factor order of
the first pair. The constant pair comes last in row order, so the
reversed walk starts with it when present.

Distinct products can share a tail, for example `a*b*c` and `d*b*c`.
The wide [arena](arena.lyr) keeps a separate table of 8,192 slots for
sharing records. For a product the two addresses are multiples of four
and the last field is zero. Taking the low 13 bits of the mixed word
would use only 2,048 slots for all products. Use the high 13 bits
instead. A hit still requires a live record with matching fields.

For a numeral limb pointing to another limb, take bits 2 through 14 of
the mixed word, counting from zero. With a fixed low digit the bottom two
bits cannot distinguish links to aligned records. The last limb record
holds the most significant digit directly. Losing it can force the checker
to rebuild every limb below it, so try the high 13 bits first there and
use bits 2 through 14 as a second choice. Both probes check the live range
and fields. Intermediate links need only one probe.

For numerals of the same type that fit in one limb, adding 8,192
leaves the low 13 bits of the mixed word unchanged. Add the next
13 bits of the value before choosing a slot. Values below 8,192
keep their slots. Repeated additions of 8,192 visit consecutive
slots while the sums still fit in one limb.

If a live record already occupies that slot and differs from the
numeral, try the high 13 bits of the mixed word once. Both probes
check the same live range and fields. A second collision replaces
the record address in the second slot. The table stays the same size.
Steps of 4,281 concentrate sums in the first choice of slots and
steps of 5,599 in the second. The
[audit test](../../../tests/compiler/evidence/editor.lyr) checks the exact
result and a claim one higher for both steps and for 8,192.

A checked numeral often occupies two consecutive records, the value
and its entry. In a wide arena, keep the entry out of the table when
it immediately follows the value. On reuse, check the entire next
record is live and matches the entry tag, marks, position, value,
type and final word. Fall back to the table if a different record
intervenes. This keeps repeated partial sums from evicting their own
values without reserving extra space.

Budget six records per pair link, including two copied factors, the sum
cell, its numeral and the numeral's type. Five suffice for an ordered
linear left sum in a rectangle. Higher degrees and extra limbs use the
usual arena checks. The table borrows space for the result.

For calls and projections, assign digits by conversion. If they do not fit,
[name each factor](factor_keys.lyr) and compare exponents on every hash match.
Restore the first pair's source factors in each triple before freeing the keys.
Conversion can allocate, so finish naming both sides before borrowing the table.
Use insertion below 16 potential pairs, for a coefficient bound of at least B,
or if space runs out. Insertion and long probe chains can take quadratic time.

### Long chains of additions and multiplications

The parser extends a sum or product on the left. Near the stack limit
[groups.lyr](groups.lyr) collects the operands on the right, then visits
them in source order. This keeps the same order of dependencies. Shallow
branches of a balanced tree use the stack to save space in the small arena.

[Operand checking](numbers.lyr) keeps the pending operations while it
visits the first operand. Each step still checks its children in source
order, including their uses and the position of each probe.

For a chain of eight factors or more, the first operand may be a sum.
Once both operands are natural numbers, collect each following nonzero
monomial in reverse order. A call, a projection and a product with a
positive coefficient can each be one monomial. Multiply back from the
last one. Each factor appears on the left just once. Appending the same
factors to every term of the first operand preserves the order of the
terms and the type of the first entry.

Finish the pending product before a zero, another sum, an addition or a
proof. A leading zero stays zero without constructing a long product to
discard. Short products keep their direct evaluation and record sharing.
A proof states its own intermediate order before the next operation.

When [joining two products](products.lyr), save the factors of the left
product up to its last factor. Attach that factor directly to the right
product, then prepend the saved factors in reverse order. In particular,
a single factor needs no list cell. The [product probe](tests/product_bench.lyr)
repeats a four-term expansion 5,000 times in 4 MiB. It rewinds the record
cursor after each expansion, but list cells live outside the record arena.

[Kernel replay](arithmetic.lyr) descends only through a sum or product of
proofs at a smaller offset and a left bound at a smaller offset again.
All other links keep the usual depth check. Check the stated orders on
descent. On return, derive the right operand, reconstruct the operation
and check that the next order follows. The [order mutations](../../../tests/compiler/evidence/mutations.md)
exercise both a missing inner proof and a link back to the outer bound.

### Single multipliers and addition

For two numerals, use the result of `times_nat` directly. The general
product walk starts with zero and adds the product to it. That addition
copies a record for every limb below the most significant one. The
direct path also keeps the original limbs when one factor is one.

In [multi-row multiplication](arithmetic.lyr), the running sum starts at
zero. Each row sets aside one low digit. The high part belongs only to
the next row. A nonzero multiplier adds to those private cells from the
low end, leaving their links in order. Adding a nonnegative product cannot
shorten the sum. Only the last link needs replacing when the row reaches
the immediate high digit. Build any extension there on a fresh list.
A zero row only shifts the sum. Neither factor enters the private list,
even when they share limbs. The separate `multiply_add` entry takes a
positive digit and a borrowed addend, so it always builds fresh cells.
The [editor regression](../../../tests/compiler/evidence/corpus.lyr)
checks the square of 10¹³⁵⁰⁰ − 1 and an answer one larger.

For a product of two numerals greater than one with a numeral addend,
take either single-limb factor as the multiplier and start the one
row with the addend. This avoids retaining a separate product and its
limbs. When both factors need several limbs, multiply first. Otherwise
each row could copy most of a long addend.

The checker builds a single row from the high end on return from each
column. Repeated products can share an immutable suffix by its low digit
and remaining limbs. Keep the outer limb fresh so equal results still
export separate numeral records. When stack space runs low, pass the
carry to the ordinary row walk. It reverses only its own private list.

When the factor runs out and the carry is zero, the unconsumed addend
is already the rest of the result. Link it directly. With multiplier one,
the same holds for the remaining factor when the addend and carry run
out. A larger multiplier still has to scale that factor. This keeps
[short additions to long indices](../../../tests/compiler/evidence/indices.lyr)
from allocating a copy of the unchanged high part on each step.

Two positive checked numerals use a row with multiplier one, even when
one fits in a single limb. With a short addend and no carry the row
stops after the low limb. A zero addend keeps the original sharing rule.
An ordinary column is at most 2B − 1 for B = 10^9.
In `(x + name) + digit`, a positive literal below B can start the low
column as its carry. The column is at most 3B − 3 and the next at most
2B, so a word still holds each sum. This saves the intermediate numeral
and its entry. Check both operands first and still visit the literal at
its written position. A product in place of the name keeps its own
multiply-add path. These shortcuts are local to checking source terms.
Kernel arithmetic is unchanged.

Multiplying a sum by zero returns zero and multiplying by one reuses
the sum. For a larger numeral, link the terms in reverse order and
scale only their coefficients. Start with the constant, if present.
Prepending each product restores the original order.

In a power of a sum, many products have the same coefficient. Keep
the last two coefficients and their scaled values during this walk.
This catches both runs and alternating counts without allocating a
table or repeating the limb multiplication. Equal words denote the
same small number or the same immutable list of limbs. Two different
lists for the same number cost one more multiplication on a miss.

Multiplying a sum by a single product adds the same multiset of
factors to each term. Distinct products stay distinct, so no search
for like terms is needed. The constant contributes that product with
the constant as its coefficient. Walk the reversed links once. For a
left multiplier, take one row of the expansion. For a right multiplier,
`append_product` keeps the existing factors first. Both paths copy the
left factors of each multiplication and share its right operand.

Adding a normalized sum to itself takes the same linear coefficient-scaling
path as multiplication by two. Adding zero on either side reuses the sum.
For a positive numeral on either side, add it to the tail first, so
even a carry into a new limb finishes before taking scratch space.
Stack the addresses of the sum cells from the free end downwards.
Budget one output record per address. Pop the cells to rebuild the
sum with each original product and coefficient, allocating at most
one record per step. A popped address is dead before allocation.
Induction and [implicit inputs](implicits.md) use the same walk to
remove or reduce the constant. If the last product has coefficient
one and the new constant is zero, the product itself ends the sum.
Comparing one shared normal-form record with itself needs no term walk.

When a running sum checks to a numeral and the next addend is a
product, check both factors and add their product directly to the
running sum. Keep the left value and type in their original order
so a zero product preserves the same shared value in an export.
A symbolic left addend or an order proof uses ordinary addition.

When a literal is added on either side of a product of two sums,
[check the factors and the literal](numbers.lyr) in source order.
If either sum has zero constant, no pair contributes a constant.
Build the result on the literal instead of copying the list to add
it later. If both constants are positive, first multiply as usual
so the final addition includes their product. Multiplying an order
proof still yields a proof, so adding a numeral to it is a mismatch.

For one product x on the left of a sum, [add_first](products.lyr) counts
the cells before the first match by conversion, without saving links.
If absent, put x in front of the original sum. Otherwise copy that prefix
onto the suffix after the match and put x first with the increased count.
This keeps the order of first occurrence, including the factors of x.

Adding a term on the right keeps a matching product in place. Count the
preceding sum cells and build the new tail before stacking any addresses.
If the search ends at a bare product, that product has no sum cell to
copy. Increase its count on a match or put it before the new term.
Copy the prefix onto this tail with the same space check as for a numeral.

The kernel checks every product and coefficient of a sum. It can check
the next sum in a tail call when the link goes to an older record. The
offset then strictly decreases. Other links keep the usual depth check.

### Indexing products

[monomials.lyr](monomials.lyr) checks for products of fresh variables
and follows strictly older links. For n right terms, borrow up to
`2*n+1` words beyond the [arena](arena.lyr) cursor. Even `n+1` suffice
for comparison. One empty slot ends a failed search. Mark consumed
slots so a probe can still reach another term with the same symmetric
hash. No record can be allocated during this walk.

Each match checks the factors by record identity. For individual
products, cancel a common prefix and compare a remaining pair in
reverse order. The general comparison also handles a pair of lists
on each side, as in a [square of a sum](#grouping-term-pairs).

Up to degree four on the left, keep its factors in four arguments
with unused places at the end. Each right factor must remove one
matching copy. Close the gap after each removal. When the right runs
out, the first place is empty exactly when every copy was used.
This covers products of two quadratics without counting each
variable separately. The [order tests](../../../tests/compiler/evidence/shared.lyr)
check a surplus factor on either side.

Above degree four, first require equal degrees. For `p*q = x*y`,
drop a common prefix of p and x and one of q and y. Each step removes
one copy of the same variable on each side. Identical tails can go
at once. The same walk recognizes identical factor order when deciding
whether two sums can use the square expansion.

Walk each remaining left list in turn as p, with the other as q.
For a variable v at the head of a suffix, skip an adjacent repeat.
Otherwise search p up to that suffix. If v occurs earlier, its first
visit already checked the total. If the search reaches the suffix,
the skipped prefix contributes zero copies of v. Count from the
suffix and all of q, and compare with the count across x and y.
Equal counts exhaust the right since the degrees are still equal.

For degree d and r runs left after cancellation, a probe still takes
at most O(d + r*d) work. Each variable needs at most one full count
per left list. For `z*w*z*w*...` the later searches stop within two
factors, so the work is linear. All distinct variables or repeated
searches through a long prefix can still take quadratic work. Neither
comparison allocates a shorter product, which could overwrite the
live table.

[Direct product comparisons](arithmetic.lyr) cancel identical leading
factors first. Fresh variables convert only to themselves. For at least
32 remaining factors on the left, check both degrees and, if equal,
[count variables](factor_keys.lyr) in 192 bytes beyond the arena cursor.
Each of 16 slots holds a record identity and its left and right counts.
The lists descend through older records, so neither count can overflow.
Check all occupied slots for equal counts. With equal degrees, this leaves
the same number of other factors on both sides. Finish every table read
before conversion can allocate over the table. Equal products of variables
need no further storage.

For k other factors on each side, link the right ones in source order.
A private buffer holds one head word and two words per factor, the next
offset and the original term. The degree check bounds k by the number of
live arena records. Walk the left list, skipping variables. For each other
factor, unlink the first convertible right copy by updating the link that
points to it. Require the right chain to be empty at the end. These tail
calls make at most k × (k + 1) / 2 conversion attempts and never copy a
skipped prefix. Variable work stays linear even with many calls after
`(x*y)^n*(a*b)^n` on the left and `(a*b)^n*(x*y)^n` on the right.

For short lists, insufficient scratch space or a seventeenth distinct
variable, compare the original lists. If both
contain only fresh variables, use the same counts as an index probe.
Comparing `x^n*y^n` with `y^n*x^n` still takes linear work and no new
arena records. Otherwise [remove the first
convertible copy](products.lyr) of the leading factor from the other side.
Every skipped factor has already failed conversion to that factor.
While the left repeats the same record, resume the search just after
the match. Rebuild the skipped prefix when the run ends. For example,
the n copies of x in `x^n*y^n*f (x+y)` can all pass the same n copies
of y in `y^n*x^n*f (y+x)` in one scan. Each match still consumes one
copy, and the two calls must convert.

Prefer the left run. When the left starts with a single copy and the
right with a repeated variable, take that variable from the left instead.
It converts only to itself. In `(x*y)^n*f (x+y) = y^n*x^n*f (y+x)`, one
scan can then find all n copies of y among the alternating factors.
Resume with the remainders in their original order.

For an order with just a bare product or one scaled factor and a
constant on the left, [scan the right sum](products.lyr) in tail calls.
Find a sufficient coefficient, then check any positive constant. No
later product needs the other slots, so the prefix need not be rebuilt.

At a mismatch, count the remaining nonconstant terms. Too few right slots
rule out both tests. Extra slots rule out equality. Once both lists have
been checked, compare their constants before matching any products. For
example, `2*f(x) + z + 48 ≤ z + 2*f(x) + 47` fails on `48 ≤ 47` without
rebuilding the prefix `z`.

From twelve terms in total, an order with calls or projections and two
single-factor terms on the left can search the right sum twice. Skip the slot used
by the first match. A repeated product may match another slot but cannot
reuse the first one. This gives the same result as removing the first
match without copying the prefix. With several factors in a term,
removing an inner factor could repeatedly rebuild a prefix. Keep the
index for these products so that the scratch records are released.

For other comparisons at or above the same threshold,
[name convertible factors](factor_keys.lyr) for calls and projections.
Cache `f (a+b)` and `f (b+a)` under one fresh variable. Check room per product
and keep coefficients in order. Only the verdict survives.

The fallback [search](arithmetic.lyr) removes the first suitable right
term for each left product. Each match consumes a distinct slot.
`same_number` requires exact counts and only the same constant left over.
`at_most` accepts larger counts and spare slots. Testing two orders for
equality can pair the first `x` with `2*x` in the [damaged sums](tests/arithmetic.lyr)
`y + 2*x + x` and `x + 2*x + y`, leaving too few copies for the next term.

To derive `x ≤ y` from `p ≤ q`, compare `x+q` with `y+p`. Cancel a
shared record first when `p = q`, `x = p` or `y = q`.

For addition with at least four terms on the right, first make one
private link per nonconstant term in both sums. Index the right links,
then pair each left link with at most one right link. Move the right
term to the second field of its match and clear its own link. The
original sums stay intact. Once the table is no longer needed, add
the constants and prepend the terms from the reversed links, adding
paired coefficients exactly once. This preserves the first occurrence
of each product. For m and n terms the work takes m+n table operations
plus the probes for collisions and the arithmetic on coefficients.

Before allocating links, budget four records per term and four for
the constant. A link, a sum cell, its numeral and the type of the
numeral fit even without sharing. The table borrows the output space.
Extra limbs of large coefficients still count against the arena limit.

For calls and projections use the same twelve-term threshold. Clear the key in
each link's position word after pairing, before rewinding. Small or damaged
sums and tight arenas use the original search, which can take quadratic time.

### Numerals

A numeral uses base B = 10^9. To multiply by a numeral, take its limbs
from the low end. Each row adds the other number times one limb to what
remains of the preceding row. Keep the low limb of the result and pass
the rest to the next row. The product of two limbs plus a carry and an
addend is at most B² − 1. Only private lists of limbs may be reversed.

[Arithmetic](arithmetic.lyr) computes four partial products per column.
Write `x = x0 + 25000*x1` and `y = y0 + 40000*y1`. Since 25000 times
40000 is B, the product of the high parts contributes `x1*y1` to the
carry. Split `side = x1*y0` at 40000. Its quotient also goes to the
carry. The remainder times 25000 joins `x0*y0` and the extra addend
and carry in `units`. Divide these units by 40000 and add the quotient
to `x0*y1`. Split that sum at 25000 to finish the low limb and carry.

All intermediates fit in 32 bits. The side product is below 40000²,
the units below 4B and the second cross product plus its incoming
carry below 25000² + 100000. For a multiplier of one, adding the
three limbs directly gives at most 3B − 3.

[Inference](solutions.lyr) divides coefficients by a positive numeral d.
Read the dividend from its high end. With remainder r below d and next
limb a, the quotient digit of `r*B + a` is below B. Compare trial multiples
of d one column at a time and subtract only the chosen one. An exact
one-limb quotient needs no temporary limbs, even for a large divisor.

[Trial digits](trial_digits.lyr) for long divisors use a binary search on
leading limbs and at most one full comparison. For a dividend x, drop k low
limbs from both x and d so that D = floor(d/B^k) has two limbs. Take
k = 0 for shorter divisors. Set X = floor(x/B^k). Find the largest
digit m below B with `m*D <= X`. Every digit that fits the original
division fits this test. If k = 0 the estimate already gives the quotient.

When k > 0, D is at least B. For m > 0 the preceding digit always fits,
since `(m-1)*(D+1) < m*D` and `d < (D+1)*B^k`. Thus the full comparison
either confirms m or lowers it by one. For example, with d = B²+1 and
x = 2B², the estimate is 2 and the quotient is 1.

A trial need not compare all of x and d before estimating the digit.
If the shortened dividend is below D, then m is zero and x < d.
For m = 1 the full comparison of d and x decides between zero and
one, including exact equality. For example, the leading two limbs
of B⁴ and B⁴ + 1 agree, but the digit for B⁴ is zero. For m > 1
the digit is at least one and the comparison with m*d suffices.

For a root prefix r the next digit q must satisfy
`q*(2*r + q/B) <= high + low/B`. Use the same estimate on high and
2*r when 2*r has at least two limbs. Adding q/B to the divisor cannot
reach the next integer, so the same bounds hold even when k = 0.
Check the candidate with the full square term. For a shorter 2*r,
search the digit range using the full comparison. Both paths still
check the completed root by multiplication in [trial_digits.lyr](trial_digits.lyr).
The [editor regression](../../../tests/compiler/evidence/corpus.lyr)
uses a 756-limb divisor and compares an exact case with its predecessor.

For longer quotients, `high_first` makes a private copy of the dividend.
A positive divisor with k+1 limbs is at least B^k. The first k high
digits of the dividend together are smaller than B^k. Use them as
the initial remainder without comparing each prefix with the divisor.
The next digit can already give an exact match. For a one-limb divisor
start with zero as usual.

Replace each remaining digit with its quotient digit. The links stay in
order until `trimmed` drops any leading zero and reverses the remaining
digits. The input and any shared suffixes stay intact. The editor test
divides `(10^27000 + 1)*(10^9 + 1)` by `10^27000 + 1` and rejects the
same dividend plus one.

Mark the arena after making the copy. An exact division can release
all later records through `release_scratch` before constructing the
result. A nonzero remainder may still point into those records.
The [long quotient check](../../../tests/compiler/evidence/indices.lyr)
uses 256 limbs and needs both the input and the quotient during replay.

Division and square root both need a remainder of the form `x - y*m`
for a chosen digit m below B. Subtract each column as it is computed.
A zero digit leaves x unchanged. For m = 1 the same walk subtracts
ordinary index offsets.

Long division and square root start with remainder zero and append
fresh limbs to it. Each trial consumes this private value. Subtract
from the low end in place, keeping the digits in order. Remember the
last nonzero digit and the link to it. If all higher digits cancel,
replace that link with the digit itself. For example, subtracting
`B^4 + 1` from `B^4 + B^2 + 1` leaves two low zeros and an immediate
one. With no link, the whole result fits in one limb, including zero.

An untouched high suffix still belongs to the same private remainder.
The single-digit division shortcut can receive the original dividend,
so it builds fresh cells, as do index and level subtraction.

At each step `x >= y*m + borrow`. For low limbs a and c of x and y,
write `c*m + borrow = carry*B + unit`. Subtract unit from a, borrowing
one base if needed. The next borrow is the carry plus that one bit.
It stays below B because `(B-1)^2 + (B-1) = (B-1)*B`, so a carry of
B-1 requires a zero unit. With m = 1, a sum of B gives a zero unit
and a carry of one. Once x fits in a limb,
the remaining product and borrow fit too. The
[inference cases](../../../tests/compiler/evidence/indices.lyr) use
the decimal digits of `(10^k - 1)^2` to check both operations.

| Function | Result |
| --- | --- |
| `numeral b n` | The numeral n |
| `plus b x y` | The normal form of `x + y` |
| `times b x y` | The normal form of `x * y` |
| `same_product b x y` | Whether two products have the same factors |
| `same_number b x y` | Whether two numbers are one |
| `at_most b x y` | Whether y has every product of x at least as often, so that `x ≤ y` holds for all values of the factors |
| `follows b given order` | Whether the second order follows from the first one by counting |
| `refuted b order` | Whether no number satisfies it, by counting |
| `joint b left right`, `area b left right` | The order that the sum or the product of two proofs has |
| `recur b p methods n` | `elim p z s n`, computed as far as the trailing numeral allows |

If a method ignores its earlier result, as in `| y b -> f y`, [drops.lyr](drops.lyr)
keeps only the last step. For `m + count` with count above one, copy the sum once
with tail `count - 1`, skipping induction at m. The checker also skips unused
results at the components of a declared sum.
In [sets.lyr](../../../tests/dependent/theorems/sets.lyr), two nested inductions
for `equal n n` take about n steps, down from 1.8 to the power of n. Written
arguments are still checked even when dropped. The n nested steps reach
the depth limit (E39) somewhat above `equal 80 80`.

For `m + t` with numeral t, [repeated_step](drops.lyr) starts at `elim p z s m`.
Only a zero m gives z. A step `| n a -> a + c*n + k` adds, over t steps,
`c * (m*t + t*(t-1)/2) + k*t`, since the indices run from m through m+t−1.
The normal form must contain the exact key of a once. Only the index key
with numeral coefficient c and a numeral k may accompany it. Either can be absent.

When checking an order fails, the renderer compares the saved left
endpoints of the expected and supplied orders, then the right endpoints.
For numerals that differ only in [hidden digits](paths.md#reading-a-long-equality-error),
it reports the first such digit from the right. For example, let x and y
be 1 and 2 followed by 144 zeros. Trying `refl` at `y <= x` gives
`y <= y`, so the right endpoints differ at digit 145. The renderer
only runs after rejection. A proof of `x <= x` still proves `y <= y`.

## What it does not do

- **Order.** `at_most` compares counts alone. It does not find `n ≤ n * n`, which holds
  for every natural number too. That needs a proof. The kernel looks for none: a program
  states which sums and products to take, or [`omega`](search.md#numbers) writes a sum.
- **Integers.** There is no subtraction, and a proof has no negative factor.
- **Facts.** A proof of `m = n` among the inputs does not make m and n one number. Use it
  with `elim`, with a law such as `cong` or with [`simp`](search.md#rewriting) or
  [`grind`](search.md#classes-lemmas-and-cases).
- **Inference.** [Implicit inputs](implicits.md) admit a positive numeral
  multiplier and a known offset on `n` or `n * n`. A short offset uses
  product comparison. A longer one can reuse the [addition
  index](monomials.lyr). Each product occurs once in a normalized sum,
  so count the matches as the actual coefficients are reduced. Every
  product of the offset must have a match. A zero coefficient disappears.
  The kernel still checks the application with the proposed input.

  For a closed square
  [trial_digits.lyr](trial_digits.lyr) takes two limbs at a time, most significant
  first. Each pair contributes one base-`10^9` digit to the candidate root
  `r`. Keep the leading digit directly. Each later digit replaces the high
  limb of its consumed pair in the private copy. Its link points to the
  preceding root prefix. Carry `2*r` along for the next trial. After
  appending digit `d` in base `B = 10^9`, the doubled prefix becomes
  `(2*r + floor(2*d/B))*B + (2*d mod B)`.
  The low limb of `2*r` is even and at most `B-2`. Adding the carry of
  at most one leaves its entire upper suffix unchanged. Those links
  stay private to extraction. The checker can release the doubles and
  remainders before multiplying to check `r*r = q`, including zero.
  If the square differs, the candidate and product can be released before the
  independent check for an impossible index. Only `r*r < q < (r+1)*(r+1)`
  rules out a natural root of the quotient `q` (E37). Keep the lower square
  until both comparisons finish. [trial_digits.lyr](trial_digits.lyr)
  compares `r*r + 2*r + 1` with `q` one digit at a time, starting with
  carry one. Three digits and a carry of at most two sum to at most
  `3*B-1`, so the next carry is at most two. No second product is needed.
  Pair convertible factors in any order. Thus `4*a*b*b*a`
  gives `2*a*b`. At all ones the sum must still be a square. Skip this
  early test if the total needs several limbs. Try the roots of all square terms.
  If cross terms overlap, [give convertible factors](factor_keys.lyr) such as
  `f (a+b)` and `f (b+a)` one fresh key. Try all paired products in
  [descending lexicographic order of exponents](monomials.lyr). For leading
  term `m*u`, subtract earlier pairs at `u*v` and divide by `2*m` to get
  the coefficient of `v`. Distinct powers stay distinct when the keys
  regain their factors. Restore each product once and check that the
  candidate squared gives the original sum. On failure, release the
  trial records and leave the input open (E36).
- **Limits.** A numeral is a list of limbs below 10^9 and has no largest value. If the
  arena has no room for one, that is the error E39 and never a smaller number. A
  comparison that needs more room than there is has no answer either.
- **Damaged records.** Each function is true of the numbers that its records stand for,
  also if a sum lists a product twice. It may miss that two of them are one number, but
  it does not say so of different ones.

[A test](../../../tests/compiler/evidence/README.md#numbers-of-the-kernel) compares normal forms with
arithmetic on drawn terms.
