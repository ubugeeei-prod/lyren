# Limits and cost of the checker

What stops the [checker](README.md) with a limit, and what a check costs.

| Limit | Bound |
| --- | --- |
| `declarations` | 4,096 per unit in 1,024 name buckets |
| `bindings` | 512 in scope, and 512 distinct numerals in a match |
| `types` | 32,768 records of 16 bytes. A use of a function copies the parts of its type that name a type parameter or an effect variable. A use of a record or a sum with parameters makes the types inside it for its arguments and shares equal ones, see [shared_types.lyr](shared_types.lyr): [walks.lyr](../../tests/stdlib/sorted_maps/walks.lyr) comes to 8,566 with the B-tree it imports, and to more than the limit without sharing. [`next_coda`](../coda/README.md) adds the types that substitution makes for each instance of a generic function, and shares them [the same way](../coda/shared_types.lyr) |
| `steps` | 600,000 in each filter. The joined unit of [std/smt](../std/smt/README.md) takes 400,000 of them in the checker. A step through a [layout](layouts.md#layout-queries) takes eight of them |
| `depth` | room for 24 more calls in a filter, and 48 levels of a type or a parameter summary |
| `snapshots` | 4,096 bytes for branches and [loops](updates.md#loop-headers). A loop adds 28 bytes and two rows of one byte per name to the two rows of a match. Each saved state has a two-byte field mask in a parallel table. Loop arm binding-type deferral keeps 32 active bind rows and 64 deferred exit rows, pinning live writes into the header if either fills. |
| `nesting` | 16 declarations checked within one another, also in a [second](#a-second-reading) and a [third reading](#a-third-reading) |
| `solutions` | 128 rows in the calls being checked: what was found for an effect variable, or what an argument allows it |
| `resolutions` | 1,024 default calls, dictionaries, lifetime ends and field captures in total |
| `references` | 65,520 slots in the [group filter](recursion.md), one per possible tree node |
| `calls` | 512 size-change graphs of the [first eight inputs](recursion.md) and 65,536 steps of their closure per group, in the group filter, where a member asks to be total. Any other group keeps `diverge` |
| `candidates` | 32 clauses of a function, an overload set or a nominal type's constructors |
| `checks` | 32,768 checks left to the settling filter, which only a crafted image exceeds |
| `loans` | 1,024 loans held at once by the values and names in use |
| `questions` | 1,024 open in a declaration, with those of the declarations checked within it. Each call of a generic function that may give a task what a type parameter or an effect letter stands for asks the end of the declaration whether that may cross, see [crossing.lyr](crossing.lyr) |
| `proofs` | The [limits of the prover](../prove/README.md#limits) on the steps of a declaration and of all searches of a unit. A place left open by them where no check at run time can stand in for the proof, see [asking.lyr](asking.lyr) |
| `tasks` | 65,533 tasks at a time in a scope, where request `L` gives a limit no lower than the count, see [A limit of the tasks in a scope](recursion.md#a-limit-of-the-tasks-in-a-scope) |

The prover also leaves questions open when the reader cannot describe a
declaration. A [write to part of a pair](../../tests/soundness/numbers/refined_pair_part.lyr)
can change a value the reader took to be steady. An
[equation of function types](../../tests/soundness/types/equation_as_a_contradiction.lyr)
can say that two types are one where conversion tells them apart. In either
case the reader withholds that declaration from search. A missing proof
there says nothing about the budget left for the next declaration.

The entry file and the [modules it imports](../build/commands.md#modules-and-files)
share these limits. Each constructor counts as a declaration alongside its
sum. For example, a record, a sum with three constructors and two functions
use seven slots. With `main`, 585 such groups fit and 586 exceed the bound,
whether the groups are in one file or split across modules.

A clause compares its input's head with every earlier candidate, and
each selection scans the candidates, uncounted by `steps`. Without this
bound, 920 overload clauses or 1,000 constructor clauses ran out of
native fuel without a verdict. With 32, a unit of
5,120 applications that each scan 32 candidates took 0.36 s of user
time to read and check on darwin-01, against 0.20 s when one clause
takes them all. For a [later split](declarations.md#data-types-records-and-overloads),
finding the distinguishing position also spends one step for each equal
input head passed on the way. The candidate bound still limits the scan
at that position.

A declaration is checked on its first use, so a use of a later
declaration nests its check inside the user's. A module that puts each function below the
one that calls it has such a chain as deep as its calls, and the reader of
[JSON](../std/encoding/json.lyr) has ten. Each level nests 11 calls beside those of the
expression around the use, and a long chain of such uses trapped before the
`nesting` limit existed. So every walk asks
[`slack ()`](../.x/spec/s0/nested-calls.md#what-slack-answers) how many more calls can
nest before it takes a level, and ends with `limit depth` below 24.
Between two such questions the checker nests at most 23 calls, the group filter
21 and the settling filter 13. The filters used to count the frames of each
form by hand instead. Of 3,360 chains of up to eight functions that nest one of
27 forms up to 15 times around the next call, 142 then took more frames than
they counted and trapped without a verdict. Now none does.

## A second reading

A unit that ends with `limit nesting` or `limit depth` is read again. So is one that
ends with `limit bindings` while a caller holds rows below the scope floor of a
declaration it uses. The caller leaves those rows free in the order chosen by
[callees.lyr](callees.lyr). This time a declaration is checked after those that it
names, so no check nests another one, and a chain of 1,000 functions below their callers is
accepted. A [recursive row](recursion.md#without-a-signature) that changes
also requires a new reading. The checker reserves 4,096 words for changed rows,
including a mask and an end word per row. Running out gives `limit types`.
After 16 further readings a row that still changes gives `limit steps`.
A provisional error type in an attempt requires a final reading without that
assumption. A change of order starts row inference again.

A [field captured by a future or a closure](owned_paths.md#fields-in-futures-and-closures) takes a
resolution and a new reading. Each adds six nodes and reserves four levels
against the original tree height. The checker leaves the projection
unsupported if either tree bound would be exceeded or if it has used the
16 slots for these readings.

S0 keeps allocations until the filter exits. The 9 MiB include 65,536 bytes
for frames, 3,367,244 for the tree and spellings, 1,889,180 for the checker
and at most 335,836 for the callee walk. Each pass clears the walk's header
and declaration rows. Stack entries and hidden names are written before use.

All readings in both orders share one 409,600-byte allowance for multi-word
sum payloads, dictionary marks and repeated byte literals. Running out gives
`limit types`. This leaves 3,369,788 bytes for the image tags and spare room.
Charge new allocations to `reserve_reading` before constructing them. A sum
payload of two or more words takes four bytes per word. A selector step
reserves 80 bytes for its own temporaries. Combining two periodic operands
can convert both to scalar series and make both a series and a masked word
(20 + 20 + 20 + 16 bytes). Child steps reserve their own space.

The order comes from the names in the signature and the value of each declaration. A local
hides the declaration of its name from where the checker binds it to the end of its scope,
so [ring_local](../../tests/compiler/guards/cases/ring_local.lyr) is no ring. Its type and
its value may still use the declaration, as in
[nesting_hidden](../../tests/compiler/guards/cases/nesting_hidden.lyr). The label of a
field is no use either. What stands for a declaration without its name, as an operation of
a type that `default ()` runs, is checked at its use as before.

Everything that the first reading noted is forgotten but one thing. A proof that a call
gives, as `{h := k}`, was taken out of the tree, so the call keeps its mark, which leads to
the proof, see [proof_read_twice](../../tests/soundness/numbers/proof_read_twice.lyr).

Declarations that lead to one another form a group, and none of them can come before all
others. So the first one that is reached is checked first and nests the checks of the
others. A ring of 14 small functions ends with `limit depth` in this reading too, and one
of 17 with `limit nesting`.

## A third reading

If the second reading reaches one of the same limits under the same conditions,
the checker reads the unit a third time, in the same order. This time the members of a group wait
([#7636](https://github.com/lyren-lang/lyren/issues/7636)): a use of a member whose
check has not started takes its signature and leaves the body for later, and
[callees.lyr](callees.lyr) starts the check of each member outside of all others. So a
group nests nothing, whatever its size, and [ring](../../tests/compiler/guards/cases/ring.lyr)
is accepted. The other two readings are as before, so a unit that either of them
accepts gets the same answer as it did.

Such a use is what a recursive use in the body of the function itself is, which also sees
the signature alone. The member is one that its group has used, with all that this asks
of it: a signature that gives a new arena is unsupported `region` there, and one that
gives a function to run a limited number of times unsupported `recursion`.

A group waits if each member is a function of the unit with a signature. A group with
any other member, as a function whose clause writes its types, a value or a type, is
checked as in the second reading, since such a member needs its uses inside the check of
the first one. Not yet: a member whose signature binds a name, a type parameter as in
`{a : type} -> a -> a` or a region as in `ref {s} t`, does not wait. Its body needs that
name in scope, so its check reads the signature again and would give the function
another type than its uses took. It is checked at its first use, inside its user, so
[a ring of 17 of them](../../tests/compiler/guards/cases/ring_bound.lyr) still ends with
`limit nesting`.

## Other walks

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

The arena takes 948,948 bytes beside the syntax arena and the 790,348 bytes of
the [spellings](#local-names) behind that. The arena of the settling filter
takes 1,887,012. On Apple silicon a 54,776-byte unit of 400
functions, each matching an option with a guarded arm, took 0.48 s of user
time to read, parse and check in one process. Parsing alone took 0.30 s.
Before declaration names were hashed, the same unit ran out of native fuel
after 1.2 s.

## Local names

A check looks most names up several times. [spellings.lyr](spellings.lyr) gives each
spelling a row of eight bytes and each node a word for the row of its name, so only the
first lookup of a node reads its text. The rows whose source sums agree in their low ten
bits are in one of 1,024 buckets. A first lookup walks through its bucket, and each row
that it leaves behind takes a step. The tables stand behind the syntax arena.

The row has the number of the newest binding with this spelling, and a
[lookup](scope.lyr) sees it only if it lies within the current scope. It also has what
the last search among the declarations found and for which module. That stays true, since
no name is looked up before all declarations are there.

Each push saves the row and the binding that it hides in four bytes of its own. A pop
restores the row in constant time.

Three designs came before. A walk through every binding was the first, and 256 chains of
bindings the second. For 300 locals each reading the input they cut the checker from 558
to 77 million B0 instructions and the group filter from 2,899 to 126 million. But when
all the names landed in one chain, each read could still pass every shadowed binding.
Four functions with alternating names in [suite 43](../../tests/compiler/recursion/)
exhausted the group filter's native fuel on Apple silicon. The third held the newest
binding of each spelling in 1,024 slots and found it by double hashing, but every lookup
added up the text of the name again.

## Cost of a check

Four changes in December 2026 made a check shorter. They change no answer, except that a
unit which just ended with `limit steps` can fit now.

- The rows of the spellings above.
- The question whether the type of a function [names a vec](vecs.lyr) walked into
  the same types at each use. A walk that finds none, no unknown and no sum that is still
  being read now marks what it met, and no later walk looks into it.
- The [end of a declaration](numerals.lyr) takes up to eight types in one step to find
  those of numerals and of texts.
- [holds_part](types.lyr), which every walk over types asks, and
  [free_within](loan_types.lyr) compare a kind with fewer numbers.

| Unit | Instructions before | after | Time before | after |
| --- | ---: | ---: | ---: | ---: |
| A map with 2,000 keys | 45.7 million | 36.6 million | 5.74 ms | 4.98 ms |
| `split` of a text | 7.2 million | 6.8 million | 1.38 ms | 1.34 ms |
| 40 of the slowest units here | 1,942 million | 1,752 million | 276 ms | 252 ms |

The times are the shortest of 150 runs, for the 40 units together of 30 each, on a cloud
machine with an Intel Xeon of 2.1 GHz. When this was repeated, the map gained between 9
and 16 % and the 40 units 7 to 9 %. What `split` gains is less than the runs differ.

`lyr build` for a program asked the checker twice, once for its image and once for the
image with the marks. It now [asks for the marks alone](../cli/next.lyr), which stand
behind the same image. With all of this a build of the map takes 61.5 ms of processor
time in place of 70.2. The two runs were side by side before, so on the clock it only
went from 56.0 to 54.6 ms, which is about what two runs of the same tools differ by.

## Building the checker

The [checker list](check.files) uses `--used` so the wide compiler does not
count shared helpers that the checker never calls. To check the directive,
compare the `c0_wide` images with and without that line. They should match.
[Suite 45](../../tests/compiler/judgments/numbered.lyr) also joins this
list with its own entry point. Check both images for that entry as well.

A refusal while building `lsp_check` can precede any check of a source.
The [lifter](../../coda/lift/README.md#wire-v2) gives functions and imports
8,192 names together. The entry and allocator take two. C0 emits a function
even for an offset computed at the top level. Keep the equations for literal
offsets in the [layout test](../../tests/compiler/judgments/README.md#walks)
so a change to a capacity still has to agree with every following table.

To isolate the plain module of [the filter test](../build/tests/coda_tools.lyr),
use the packed tools for `t` and the directory of the
[Coda tools](../../.x/coda_tools.lyr) built from the revision under test for
`filters`. An older installed lift can have a different table limit.

```bash
set -eo pipefail
work=$(mktemp -d .work/checker.XXXXXX)
bash .x/join.sh --tools "$t" lyren/elaborate/check.files |
  "$t/c0_wide" | "$filters/lift" > "$work/check.plain"
wc -c "$work/check.plain"
```

If lift succeeded, give the plain bytes to `riscv64_linux` and
`ppc64le_linux` separately. When the answer starts with `[`, append that
answer to the original module for the [next run](../../coda/machine/README.md#several-runs).
Even after the last function, choosing the stack can take another run.
Check for an ELF from each target. The optimized module or a wide turn can
succeed while the usual turns on the plain module run out of work.

The last run is the tightest one. It reads the whole module again, takes all
of its code and [chooses the stack](../../coda/system/stack.lyr), and the
first and the last of these pay for each block by the prices of
[prices.lyr](../../coda/machine/prices.lyr). On 30 December 2026 this run for
`s390x_linux` had 643 of its 72,000,000 units left, so any new arm ended with
`unsupported size`. An arm that repeats the body of another one takes about
2,000 units. Let such arms share one test, as a range of kinds or a function
like `lends_anything`. Four functions that did not left about 37,000 units
once they did.
