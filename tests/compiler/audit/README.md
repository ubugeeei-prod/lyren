# Two replays of a proof

`lyr check` takes a proof of [Tono](../../../tono/README.md) only if a
[second replay](../../../lyren/audit/README.md) confirms it. Suite 73 checks that these
two guard each other. It makes one mistake at a time in the source of one of them,
builds [the pair](../../../lyren/audit/tests/pair.lyr) again and asks it about each
[session](sessions.lyr).

- No mistake may bring both replays to take a wrong proof. The suite calls that a `HOLE`.
- Somebody has to notice each mistake, or its line starts with `UNNOTICED`.

```
a product overwrites the factor of the sum around it: Tono takes 3 alone, ...
```

| Mistakes in | Number | Who notices |
| --- | --- | --- |
| What the search of Tono and the first replay share | 14 | The second replay refuses a proof that Tono takes. |
| The first replay alone | 11 | The same |
| The search alone | 3 | The search replays what it finds, so a proof is lost and nothing wrong is taken. |
| The second replay | 15 | Tono refuses a proof that the second replay takes. |

[faults.lyr](faults.lyr) lists them. The first one is the mistake of 25 December 2026.

At last the suite builds the [settling filter](../../../lyren/elaborate/README.md) of
`lyr check` as it is and once more with a Tono that reads `<` as `<=`. A program whose
guard allows one element too many has to be rejected by the one and has to get
`internal proof` from the other one. A program with a right guard is accepted by both.

Then [kernel.lyr](kernel.lyr) runs the settling filter with request `P` on ten
next-dialect programs covering unsigned-word indexing, multiplicative grid bounds,
division, shifts, narrowing conversions, signed-as-natural differences, disjunction
case splits, erased proof claims, refinements and 64-bit loops. Every Tono replay frame
that the prover confirms is replayed through the dependent kernel adapter (`adapter`
from [suite 33](../solver/README.md)), which must accept every frame (`K`). A tampered
copy of a captured prover frame that tightens its goal constant without changing the
certificate must be rejected by the kernel.

## Add a mistake

Write a row with a name, the file, a text that stands there exactly once and what
replaces it. If a source changes, the suite says which text is gone. If the line of a
new mistake says `UNNOTICED`, the table has no session that shows it. Add one: its words
are those of a [frame](../../../tono/README.md#session-wire-format), with a search or a
replay at its end. A session that a false goal or a wrong certificate ends must not have
the answer `00`.
