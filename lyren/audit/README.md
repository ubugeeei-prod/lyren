# The second replay

[Tono](../../tono/README.md) proves goals about numbers and writes a certificate for
each. Its search and its replay share the code that turns a term into a row of numbers.
On 25 December 2026 that code had a mistake: a product inside a sum overwrote the factor
of the sum. Both of them then called `2 < 2 * (x * (x + 3) + 1)` proved, which is false
for `x = 0`.

This library replays a certificate a second time. It was written from the
[format](../../tono/README.md#certificates) and the rules alone, and it shares no
function with Tono: no numbers, no reader and no table. The [prover](../prove/README.md)
takes a proof only if both replays accept it.

## What it answers

`replay.judged` reads a session, a goal and a certificate and gives one of these:

| Answer | Meaning |
| --- | --- |
| `confirmed` | The certificate proves the goal from the facts of the session. |
| `refused` | It does not. |
| `unknown` | A sort, a command or a rule stands there that this replay does not have, or something is too large for it. |

Only `confirmed` counts. The prover asks after Tono has found a proof, so every other
answer means that one of the two is wrong, and nobody knows which. The unit then ends
with `internal proof` and the place of its first check. It is never accepted, also not
if another search finds a proof. [Report such a program](../../.github/SECURITY.md).
No setting turns this off.

## How it differs from the first one

| | First replay | This one |
| --- | --- | --- |
| Numbers | A sign and digits to the base 65,536 in cells that change | Naturals to the base 10,000 that never change. An integer is a pair of what counts for it and against it, so nothing subtracts. |
| Terms | Words that it compares one by one | One row for all equal terms, so equal rows mean equal terms |
| Products | Multiplies polynomials out, one column for each product of two variables | Writes no polynomial. It computes values at points where at most two variables are not zero, and they tell each coefficient. |
| Order | From the first node to the last one | From the last node up to what it rests on, with the hypotheses that are open there |

| File | What it holds |
| --- | --- |
| [numbers.lyr](numbers.lyr) | Naturals and integers |
| [terms.lyr](terms.lyr) | The commands of a session, and terms as rows of a table |
| [nodes.lyr](nodes.lyr) | The nodes of a certificate |
| [points.lyr](points.lyr) | Values at points, and whether a polynomial is never negative |
| [replay.lyr](replay.lyr) | The rules 1, 2, 9, 11, 12 and 13 |

It knows naturals, integers, comparisons and `∨`, which is all that the prover sends.
The certificate and session must agree on version 9 or 10. For the optional
weight q of [rule 13](../../tono/bounds.md#rule-13) in version 10, replay
evaluates F + q(E + 1) at each point using the two natural comparisons E and F.

## What it costs

The programs that it checks run as before, since a proof leaves nothing behind. For the
614 programs of [tests/soundness](../../tests/soundness/README.md) `lyr check` takes
0.5 % longer, and for 300 drawn programs full of proofs 1.9 %. That is at most 0.7 ms for
one program.

Keep the frames of its functions small. [slack](../.x/spec/s0/nested-calls.md#what-slack-answers)
divides the room for calls by the largest frame of the whole filter, and the prover asks
it before each search. A first version passed three tables around instead of one region.
Its largest frame had 256 bytes and not 208, and the prover gave up 73 of 1,010 proofs.

## What it cannot see

- A rule of the format that is wrong itself. Both replays follow the same text.
- A session that does not say what the program says. The
  [prover](../prove/README.md#machine-numbers-and-exact-ones) writes it, and both replays
  read the same words.
- A mistake of the compiler that builds both.
- The same mistake in both replays.

The [dependent checker](../compiler/dependent/trusted.md) needs no second replay. It
takes no verdict of Tono: its adapter rebuilds a certificate as a term, and the
[kernel](../../tono/kernel.md) checks that.

## Tests

[Suite 73](../../tests/compiler/audit/README.md) makes 45 mistakes on purpose, in the
search and in both replays, and shows who notices each. [tests/pair.lyr](tests/pair.lyr)
is its program. It reads sessions as Tono does and prints what each replay says.
