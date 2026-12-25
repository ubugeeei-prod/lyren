# Limits and cost of the checker

What stops the [checker](README.md) with a limit, and what a check costs.

| Limit | Bound |
| --- | --- |
| `declarations` | 1,024 in 1,024 name buckets |
| `bindings` | 512 in scope, and 512 distinct numerals in a match |
| `types` | 16,384 records of 16 bytes. A use of a function copies the parts of its type that name a type parameter or an effect variable |
| `steps` | 400,000 in each filter. A step through a [layout](layouts.md#layout-queries) takes eight of them |
| `depth` | room for 24 more calls in a filter, and 48 levels of a type or a parameter summary |
| `snapshots` | 4,096 bytes of moved states for match arms |
| `nesting` | 8 declarations checked within one another |
| `solutions` | 128 rows in the calls being checked: what was found for an effect variable, or what an argument allows it |
| `resolutions` | 256 `default` calls in a unit |
| `references` | 8,192 references between declarations, in the group filter |
| `calls` | 512 size-change graphs and 65,536 steps of their closure per group, in the group filter |
| `candidates` | 32 clauses of a function, an overload set or a nominal type's constructors |
| `checks` | 16,384 checks left to the settling filter, which only a crafted image exceeds |
| `loans` | 1,024 loans held at once by the values and names in use |

A clause compares its input's head with every earlier candidate, and
each selection scans the candidates, uncounted by `steps`. Without this
bound, 920 overload clauses or 1,000 constructor clauses ran out of
native fuel without a verdict. With 32, the densest unit the parser
admits, 5,120 applications that each scan 32 candidates, took 0.36 s of
user time to read and check on darwin-01, against 0.20 s when one clause
takes them all.

A declaration is checked on its first use, so a use of a later
declaration nests its check inside the user's. Each level nests 11 calls beside those of the
expression around the use, and a long chain of such uses trapped before the
`nesting` limit existed. So every walk asks
[`slack ()`](../.x/spec/s0/nested-calls.md#what-slack-answers) how many more calls can
nest before it takes a level, and ends with `limit depth` below 24.
Between two such questions the checker nests at most 23 calls, the group filter
21 and the settling filter 13. The filters used to count the frames of each
form by hand instead. Of 3,360 chains of up to eight functions that nest one of
27 forms up to 15 times around the next call, 142 then took more frames than
they counted and trapped without a verdict. Now none does.

A call walks its arguments in a tail call and ends their loans after the last
one, so an argument takes no frame of its own. Before that, eight nested
checks of calls of 21 arguments each trapped without a verdict, and so did one
call of 236 arguments
([wide_readers](../../tests/compiler/destruction/cases/wide_readers.lyr)).
Binding a clause's inputs still takes a frame for each input: a clause
of 212 inputs is accepted at the top level, and one of 220 ends with
`limit depth`.

A tree image is input like any other, and its links are not checked
when it loads. A match checked against a type takes a level of depth
without passing through synthesis, so an image whose first arm links
back to its own match ends with `limit depth`. When every match was
synthesized, each level took more native frames, and the same image
trapped before the limit. Each hole of a string must end past the text
and holes before it, so holes linked into a ring end as `unsupported
tree` where the walk meets one again. A ring of holes that all checked
used to run out of native fuel. So did a ring of a match's arms, which
reach no verdict of their own either: each arm must start past the one
before it, so the ring ends as `unsupported tree` at the first arm met
again. A parenthesized expression whose child
links back to it is unwrapped without a budget and still runs out of
native fuel.

The size that an image gives a number is not checked when it loads
either. Reading the value of a numeral pattern takes a product for each
power that its exponent adds, so `1e1000000000` with a size of one bit ran
out of native fuel. A numeral pattern of at most 256 bits must lie in the
source, add fewer than 256 powers and keep a digit after a negative
exponent, and one that does not ends as `unsupported tree`. Many numerals
may claim one long span, so one of 64 bytes or more also takes a `steps`
step for each byte before it is read.

The checker reads each guard once and keeps up to 64 comparisons with a
numeral as evidence for the [conversions](rules.md) and the indices in its
body. It leaves out any later one, so what needs it is `unsupported
expression`. When each conversion read the guards around it again, 752
conversions under four guards of 36 comparisons ran out of native fuel.

A divisor that is the name of a constant is followed to its numeral through
at most eight constants, and one further away is `unsupported expression`. A
walk through 118 of them trapped without a verdict, and since each step
searches a name, many divisions by a long chain ran out of native fuel.

The arena takes 432,512 bytes beside the syntax arena, and that of the
settling filter 682,380. On Apple silicon a 54,776-byte unit of 400
functions, each matching an option with a guarded arm, took 0.48 s of user
time to read, parse and check in one process. Parsing alone took 0.30 s.
Before declaration names were hashed, the same unit ran out of native fuel
after 1.2 s.

The names of locals are hashed into 256 chains, the newest first. In a
function of 300 locals that each read its input, the walk through all of
them for each name took 558 million B0 instructions of the checker and
2,899 million of the group filter. The chains take 77 and 126 million.
