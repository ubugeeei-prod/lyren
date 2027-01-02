# Shorter tests and sums

[Passes](README.md#optimize-a-module) · [Proofs](../rules/README.md#proved)

[shorter.lyr](shorter.lyr) knows tests and sums that need fewer instructions than the code
has for them. They change whenever a pass writes a function again, and `fold` writes
one also if it finds nothing else in it.

| Test | Becomes |
| --- | --- |
| A switch on `x = 0` or `x <> 0`, a word, with the one case 0 or 1 | A switch on x with the one case 0. The edges change sides where the comparison and the case say the opposite |
| A switch on `t = 1`, `t <> 1` or `t xor 1`, where t is itself a comparison of words or floats, with the one case 0 or 1 | A switch on t with the one case 0, with the edges on the sides that they need |
| `0 < x` or `x < 1` without a sign, for the one case 0 or 1 of a switch | A switch on x. `0 < x` for any other reader, in both widths, becomes `x <> 0` |
| `x + n < k` in 64 bits, for a word x and literals n and k that a word can hold, where n is at most k | `x < k - n` in 32 bits |
| `x / n < k` for words without a sign and literals n and k whose product is a word | `x < k * n` |

| Sum | Becomes |
| --- | --- |
| `x + y - (x and y)`, for words of either type | `x or y` |
| `x + y - (x and y) * 2` | `x xor y` |
| `x * (1 shl n)` for words of 32 bits | `x shl n` |
| `x / (1 shl n)` without a sign | `x shr_u n` |
| `(x * n) * k`, `(x & n) & k`, `(x \| n) \| k`, `(x ^ n) ^ k` with literals n and k, for words of either type in any operand order | `x * (n * k)`, `x & (n & k)`, `x \| (n \| k)`, `x ^ (n ^ k)` (and `fold` directly collapses zero, all-ones, identity or redundant-mask results, plus `(a ^ b) ^ b`, `(a & b) & b`, `(a \| b) \| b`, `a - (a - b)`) |
| `(c1 - x) + c2`, `(c1 - x) - c2`, `c2 - (x + c1)`, `c2 - (x - c1)`, `c2 - (c1 - x)` with literals, for words of either type | `(c1 + c2) - x`, `(c1 - c2) - x`, `(c2 - c1) - x`, `(c2 + c1) - x`, `x + (c2 - c1)` |
| `(x + c) * k + d` with literals c, k and d | `x * k + (c * k + d)` |
| A shift by `n & m`, where m keeps all bits of a count: the low 5 for a word of 32 bits, the low 6 for one of 64 | The shift by `n`. If `extend_u` or `wrap` stands in between, it reads `n` |

C0 writes the first for a `match` on a `bool`, and the [lifter](../lift/README.md) the
second for the last byte of a word. The third asks whether so many frames still have
room. A comparison in front of a switch needs no
register then, and `ranges` learns something about x.
[next_coda](../../lyren/coda/README.md) writes `x ≤ y` as `(y < x) xor 1`.

S0 has no operator on bits. Its programs write the [first four](../../lyren/generate/bits.lyr)
as sums and products, and the [lifter](../lift/README.md) knows the `and` and the
`1 shl n` in them. The last row is the place of an element in a table: with one number
behind the product, a load can [add it by itself](../arch/x64/README.md#distances). The
row above it is the place of a field of such an element, whose number counts elements of
several words.

A shift counts modulo its width, and a program that says so itself needs no `and` for it.
Others that read the masked number keep it. A processor has an answer about 0 from the
instruction that made x, but seldom one about an order. The
[counts](../../tests/compiler/coda/graph/modules/count_masks.coda) have both rules and the
cases next to them that stay.

`dead` keeps only what the shorter form reads. So [plain.lyr](plain.lyr) has to write that
form wherever `order_of` finds one. Its shortcut `is_final` has a line for each row.

## Sums of an inner sum

A program that reads bytes side by side computes `start + (at + 1)`, `start + (at + 2)`
and so on. `share` makes this `(start + at) + 1` and `(start + at) + 2`, so that the root
`start + at` is computed once. [`checks`](checks.md#one-check-for-two) then joins the checks
of these addresses, and a lowerer finds them at one base. [regroup.lyr](regroup.lyr) says
what moves:

| Sum | Becomes |
| --- | --- |
| `x + (y + c)`, `(y + c) + d`, `(y - c) + d` | `(x + y) + c`, `y + (c + d)` (or `y` when offsets cancel) |
| `x + (y - c)`, `(y + c) - d` | `(x + y) + (-c)`, `y + (c - d)` (or `x + y` / `y` when offsets cancel) |
| `(x & c1) & (y & c2)`, `(x \| c1) \| (y \| c2)`, `(x ^ c1) ^ (y ^ c2)` | `(x & y) & (c1 & c2)`, `(x \| y) \| (c1 \| c2)`, `(x ^ y) ^ (c1 ^ c2)` (or `x ^ y` when `c1 = c2`) |
| `(y + c) * k`, `(y + c) shl k` | `y * k + c * k`, `(y shl k) + (c shl k)` |

Words of 32 and 64 bits wrap, so each of these gives the same word. It must not cost
anything: the new root is in a block that dominates this one already, or each inner sum has
no other reader and stands in the same block, so that it goes. A product only moves if
`c * k` is small, which is below 4096 to either side. Two numbers become one if their sum
is small, or if both are large and the inner sum has no other reader. Else only a large one,
such as the place of a memory, joins the root, and a small one stays outside. So a number only ever moves out, and a second `share` finds nothing to
turn back.

Both `share` and [checks](checks.lyr) use [one walk](use_counts.lyr) to count
readers. It follows replacements, visits the callee of an indirect call and counts
the arguments of each edge, even on two edges to the same block. The counts stop
at four. A [loop counter](remaining.lyr) requires exactly two reads and a
[strided store](distances.lyr) requires exactly three reads of its index.
Each pass clears its own table. A sum first asks for counts when it might
move, while `checks` skips the operands of checks it has already removed.

One case does cost. The readers are counted once, before `share` has made all equal values
one. So where a program writes the same inner sum twice, each of the two outer sums can make
a root of its own, at one addition more.

## Common factors in sums

For wrapping i32 and i64 arithmetic, a row of products can share a
multiplication. For example, `s + x*y - u*v - x*z` becomes
`s - u*v - x*(z-y)`. The sign of the last term stays. Equal signs use
`z+y` in its place. Distributivity holds modulo the word size even if a
product, a partial sum or the new coefficient wraps. [The four proofs](../rules/shorter.lyr)
check the arithmetic for the two terms at every width. The pass also
checks that the intervening terms do not depend on a changed partial sum.

[share](share.lyr) looks only when no replacements are waiting and the
function fits the [register pressure bound](pressure.lyr) even with all
values live. [factors](factors.lyr) follows at most eight more
multiply-and-add or multiply-and-subtract pairs in this block. It checks
each link and prefers the farthest match. This leaves independent sums
before the remaining products, which a later pass can collect again.

Both products and every partial sum between them must have one reader.
That includes reads at a return and on each outgoing edge. The last
coefficient must be available at the first multiplication. The writer
can then use that slot for the coefficient sum or difference, bypass its
addition to the seed and replace the later multiplication. No new value
is needed. The two products cannot participate again in the same pass.
Literal factors keep their existing rules.

A row can also start with two products, as `x*a + b*a - a*z`. No seed is in front of the
first one, so the row above begins with the second, and `x*a - a*(z-b)` is left. A sum or a
difference of two products with a shared factor then becomes one product, `(x-(z-b))*a`.
Nobody else may read the two products. The later one computes the sum of the factors, and
the sum becomes the product. So a loop whose next turn depends on `a` waits for one
multiplication, not for a second one and a subtraction behind it.
[leading_products.coda](../../tests/compiler/coda/graph/modules/leading_products.coda) has
both forms, a square, and the three that must stay.

See [collected.coda](../../tests/compiler/coda/graph/modules/collected.coda)
and [the exact result](../../tests/compiler/coda/graph/modules/collected_less.coda).

## Offsets on opposite sides of a difference

For a wrapping word, `((x + i) - (y + j)) + k` equals
`(x - y) + (k + (i - j))`. Either inner offset can be zero.
[The proof](../rules/shorter.lyr) covers every width. Compute the
constant with the original word operations, including the high half
of an i64 and any carry or borrow.

Start at the outer addition. In the [diagonal index](../../tests/compiler/coda/graph/modules/displaced.coda)
this turns `5984 + ((x + 7) - y)` into `(x - y) + 5991`. An earlier
check of `(x + 7) - y` can use the range of `x + 7`. Moving the seven
before that check is gone would obscure the lower bound.

[Share](share.lyr) requires the difference and each term it takes
apart to have just one reader in the same block. It checks register
pressure for both new operands, and leaves an inexpensive immediate
alone if the result would need a larger one. When the outer constant
is already large, allow a result through 65535 as well. Keep the
subtraction in source order, even when the outer literal comes first.
The writer records the new root outside the table of sums. A later
`dead` pass can discard the old intermediate computations.

## Recovering a base

For a difference of two i32 values, [regroup](regroup.lyr) also asks
for the [affine forms](bounds.md#scalar-evolution) of both operands.
If they have the same base `v` and their scales differ by one in that
order, `(m*v + p) - (k*v + q)` gives `v + (p - q)` modulo 2^32. This
also works for scales 0x80000000 and 0x7fffffff, even when the products
wrap. [The proof](../rules/shorter.lyr) uses the entire width. A
difference of one in the low words alone would fail for i64.

For equal offsets [share](share.lyr) can replace every use by `v`.
Check [pressure](pressure.lyr) for that whole lifetime and unlink the
difference from the list of available instructions. For a nonzero offset
require a small immediate and an inner operation in this block with just
one reader. Count the base as an operand at the subtraction. A later
`dead` can remove the unused arithmetic. The base and any trap it might
cause remain. See the [examples](../../tests/compiler/coda/graph/loops.md#recovered-bases).

### Tagged bases

In [these differences](../../tests/compiler/coda/graph/modules/tagged_bases.coda),
`5*x - 4*(x & 0x3fffffff)` gives `x`. The mask changes only multiples
of 2^30, which disappear at scale four. A mask that also clears bit 29
can change the answer. For XOR, toggling that bit adds or subtracts
2^31 after scaling. Both changes give the same word.

[Subtract](affine.lyr) the original forms first. If two terms remain,
try projecting one tag at its own scale and compare with the other
original base before projecting both. In `same` the left base is itself
masked. Removing both tags would lose the match. Reuse a value only
when its coefficient is one and no other variable remains. Keep the
same pressure and reader checks for a nonzero offset.

In [the result](../../tests/compiler/coda/graph/modules/tagged_bases_less.coda)
`vanish` still divides even though its quotient has coefficient zero.
The division can trap. Check the [edits](../../tests/compiler/coda/graph/remaining.txt),
[calls](../../tests/compiler/coda/graph/arithmetic.txt) and
[instruction counts](../../tests/compiler/coda/graph/steps.txt).

## Counts of 64-bit shifts

A [scalar shift](../.x/spec/instructions.md) reads its count modulo the word
width. For an i64 shift, the low six bits of `n & 63` or `63 & n` are those
of `n`. [The rewriter](shorter.lyr) uses `n` for that operand alone. Other
readers still see the masked value. For example,
[wide_counts](../../tests/compiler/coda/graph/modules/wide_counts.coda)
returns the mask as well as three shifts. Its last shift still needs
`n & 62`, which clears a bit that the shift reads.

## Adjacent lanes

Two adjacent 32-bit lanes of the same vector make one 64-bit lane when
the first index is even. For `k` equal to 0 or 1, zero-extending lane
`2*k` puts its bits at positions 0 through 31. Shifting the zero-extended
lane `2*k + 1` left by 32 puts its bits at positions 32 through 63.
The bitwise or in either order is exactly `lane.i64 v[k]`. This follows
from [lane numbering](vectors.md) and requires no new load or alignment.

[The example](../../tests/compiler/coda/graph/modules/joined_lanes.coda)
takes both halves in opposite operand orders. [After folding and removing
dead code](../../tests/compiler/coda/graph/modules/joined_lanes_less.coda),
the vector remains live. Other uses of either narrow lane still need it.
[Suite 52](../../tests/compiler/coda/graph/passes.txt) changes the shift,
extension, lane width, source vector and starting index independently.

## Halves of a word

A program of S0 has a word of 64 bits as two of 32, and the lifter
[makes one instruction](../lift/README.md#words-of-64-bits) of a function that computes
with such words. Around it stand the instructions that put the inputs together and take
the result apart. `low` and `high` are the halves of v, so `wrap v` and
`wrap (v shr_u 32)`, and [packed.lyr](packed.lyr) finds:

| Word or half | Becomes |
| --- | --- |
| `extend_u low or (extend_u high shl 32)`, in either order | v |
| `wrap (extend_u x or (y shl 32))` | x |
| `(extend_u x or (y shl 32)) shr_u 32`, where the upper half of y is 0 | y |
| `extend_u (wrap y)`, where the upper half of y is 0 | y |
| `extend_u (wrap v) shl 32` | `v shl 32` |
| `low / 2^k + high * 2^(32 - k)` below `high / 2^k`, as the generator writes `v >> k` | `v shr_u k` |
| `low * 2^k` below `high * 2^k + low / 2^(32 - k)` | `v shl k` |

The upper half is 0 for sure behind an `extend_u`, a mask below 2^32 and a `shr_u` by 32
or more. The last two rows may have shifts by k or products and quotients, and the sum
in either order. The code has to say k: a count that only the run knows leaves both
halves as they are. Every condition has a
[module](../../tests/compiler/coda/graph/modules/packed.coda) that breaks it alone, and
that stays as it is.

## A word cut in two

A conversion between `i64` and `u64` has to show that its number fits, so the
[library](../../lyren/std/num/i64.lyr) writes `i64.bits` and `i64.of_bits` as the lower
63 bits and the sign, moved to its place. [spliced.lyr](spliced.lyr) gives v for such a sum,
so both take no instruction:

| Lower part | Upper part |
| --- | --- |
| `v and (2^k - 1)` | `(v shr k) shl k`, with either shift to the right |
| | `((v shr k) and m) shl k`, where m has all bits that the `shl` keeps |
| | `v and -(2^k)` |

The two parts can stand in either order under `add`, `or` or `xor`. Both must have the same
v and the same k. [The module](../../tests/compiler/coda/graph/modules/spliced.coda) has a
function for each condition that breaks it alone.

## Halves that a block gets

A loop of S0 that carries a word of 64 bits has two inputs for it. Every turn would put
them together in front of the one instruction that does the work, and take the result
apart behind it. So `inputs` looks for an `or` of the first row above whose `low` and
`high` are inputs of one block. If some edge gives both halves of one word for them,
[paired.lyr](paired.lyr) makes them one input:

```text
block 1 (n low high)                  block 1 (n v)
  w = extend_u low or                   low  = wrap v
      (extend_u high shl 32)            high = wrap (v shr_u 32)
  ...                                   w    = ... as before
  jump 1 (n - 1, wrap s,                ...
          wrap (s shr_u 32))            jump 1 (n - 1, extend_u (wrap s) or ...)
```

That is more code than before. `fold` then finds that every word on the right meets
itself again, and `dead` takes what is left over, so the loop carries v and nothing
else. The function `carried` of the suite has 19 instructions before the three passes
and 6 after.

An edge that has the halves from elsewhere puts them together itself, as a rule on the
way into the loop. Without any edge that has the whole word nothing changes, since that
would only move work. An input that failed once as a lower half is not tried with
another upper half, so the search takes no longer than the edges and the instructions
are many. The [functions](../../tests/compiler/coda/graph/modules/paired.coda) of the
suite show both orders, two words that change places, a switch with two edges to one
block, and what stays as it is: crossed halves, halves of two words, one input for both,
inputs of two blocks and those of the function itself.

Two edges can give the same lower half but different upper halves.
[The middle case](../../tests/compiler/coda/graph/modules/paired_prefix.coda)
is the only edge that gives both halves of one word. The default gives
the same lower half. To keep both edges for this search, [inputs](inputs.lyr)
records its shortcut separately. The shortcut table is free for the mates
as soon as the search for replacements ends.

## Floats that a block gets

`bits` and `from_bits` keep every bit, also those of a NaN. So `fold` takes away one behind
the other, and a literal behind one of them is a literal of the other type.

A program that keeps a float as a word makes a float of it in every turn of a loop, and bits
of the result. Once `inputs` has joined the halves and `fold` and `dead` have cleaned up, the
last `inputs` of `all` looks for an input that a `from_bits` reads. If some edge gives it
from `bits`, [paired.lyr](paired.lyr) makes it a float:

```text
block 1 (n v)                         block 1 (n f)
  x = from_bits v                       v = bits f
  ...                                   x = from_bits v
  jump 1 (n - 1, bits y)                ...
                                        jump 1 (n - 1, from_bits (bits y))
```

Two operations go for each turn, and one `bits` stays if something still reads the word. An
input that no edge gives from `bits` stays a word, since that would only move the work. The
[functions](../../tests/compiler/coda/graph/modules/viewed.coda) of the suite show both
widths, two floats that change places, a NaN with other bits and what stays as it is.

## Literals

A literal right behind a comparison changes places with it. Else the zero of the first
row would stay between the comparison and the switch wherever a later block uses it,
and no processor could use the flags of the comparison.
