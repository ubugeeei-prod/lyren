# Limits and cost of the generator

[Next-dialect code generation](README.md)

| Limit | Bound |
| --- | --- |
| 1 | 256 declarations that `main` names, itself or through others, constructors and the instances of sums with theirs included, in 256 name buckets |
| 2 | 512 locals in scope |
| 3 | 512 unwind entries |
| 4 | 800,000 steps |
| 5 | depth 64: nested expressions, scopes and parts, also of functions typed within one another |
| 6 | 57 words of names per generated function, its inputs and wildcards included, so what lives at one time has to fit one |
| 7 | 43 levels per generated function: its bindings and open groups, with the places that a decision tests |
| 8 | 262,144 bytes of output |
| 9 | 15 providers |
| 10 | 24 functions typed within one another, which only a cycle, what stands above it and a chain of generic functions need |
| 11 | 16 local providers per function |
| 12 | 2,048 decoded text literals with 32,768 bytes of text |
| 13 | 256 arms of a match on a bool, an option, a result or a sum, whose patterns look at 128 places |
| 14 | 192 instances of functions and sums and calls choosing one, with 8 type parameters and functions each, 512 kinds of function values, 512 functions in places and 2,048 words for the types of tuples and records |
| 15 | 96 types of options, results, [arrays and `fin`s](arrays.md#limits) that a `none` and literals are checked against |

A level of depth nests at most six calls and a nested typing about eight, so the depth
and nesting limits keep the generator clear of a silent native trap, see [nested
calls](../.x/spec/s0/nested-calls.md). C0 gives the names of a function 62 words, of
which the machine takes two, and reads expressions up to a depth of 48. In S0 a `let`
stands inside the one before it, so each binding takes a level as each open group does,
however many words it binds. Limits 6 and 7 keep a generated function within both. A
long sequence goes on in [another one](parts.md).
A tail call in a generated program takes no frame, but every other call takes
one. The program of a user [asks for their room](program.md), and that of a test
does not: `down (n - 1) + 1` from `2301` down to `0` under `main` returned,
and one level more trapped silently with exit status 1.
A scope holds its handler, the previous provider and a live entry that
restores it, and thirteen nested scopes around a leaf fit one function
before limit 7 ends a fourteenth. A local provider takes two words and two
levels, its binding and the wildcard of its close, so all sixteen of limit
11 fit. The arms of a match share their words and levels, since only one of
them runs, so its widest arm counts. A step that can fail takes two words
and two levels, its binding and the group behind its failure arm. A call that
[cannot fail](lowering.md) takes two words and one level. So a sum of 14 calls that can
fail fits, and one of 19 that cannot.
A value takes the names of its words once, also where they lie apart. A record of 30
words that is made and boxed fits one function, but two of them that calls gave do not
live in one at a time.
A comparison or `!` takes one variable and `&&` or `||` two and a group,
so a function that only joins names with `&&` fits twenty of them, or
thirteen comparisons. The [guards](guards.md) of a match share their words, so any
number of them fits.
A shift by a numeral, `~` and a low mask take two B0 instructions beside
the read of their operand. A call of `word_and` takes 1,605 from the budget of the
program, where an addition takes 34, because
C0 reads a word from memory in some 30 and each digit reads both. A
loop over the 32 bits takes more than ten times as many. Bits of a `u128` call it
four times. So a format that packs disjoint fields leaves more of the budget with `+`
than with `|`. On Linux x86-64 the time is another one: the lowerer puts one
instruction in the place of the call. 2,000,000 rounds with one `^` took 10.0 ms, and
8.5 ms without it. The records themselves, which run on macOS, took 78 ms on the same
machine. `word_and` takes 1 KB of the generated text and 360 B0 instructions.
Each value of a `u128` takes four words of its function, so one of three such
inputs has room for eleven results.
Fifteen declared providers fit, and a sixteenth reaches limit 9 at its
capacity. A function is typed on its first call, within its caller, unless a
chain of calls is longer than four. Then the functions are typed from the last
callee up. Only a cycle has no last one, so its fifth function reaches limit
10 at its name. The collect filter leaves out what `main` does not name, itself or
through others, unless the unit has no `main`, see [reach.lyr](reach.lyr). So a module
costs a program what it uses of it. The filter counts every literal of the rest that
decodes, run or not, before any program is written, so limit 12 is its verdict: 2,048
texts of 16 bytes fit, and a 2,049th text or a 32,769th byte reaches it at that literal.
A text of 16 bytes takes some 250 bytes of the executable, since S0 has no data beside
its instructions.

A decision takes a level of depth for each place that it tests one inside
another, and one variable however deep it is. Limit 7 counts those places
and the depth of the next one with the open groups, since C0 reads them on
the same stack: a pattern of seven list cells with their numerals fits the
body of a function, and an eighth cell reaches the limit.

Work without output takes steps too. Each walk from an arm down to a place
that a decision asks about counts as four steps for every pattern on the way,
so fourteen arms that each test other places of three levels reach limit 4. Each
numeral arm of a match is compared with every earlier one, which counts as
eight steps. A match of 256 arms, the most that limit 13 allows, takes a third
of the steps.

What the tree tells about one declaration costs a walk over the nodes of that one, not
of the unit: `nodes_at` finds the declaration around an offset and `node_before` goes on
from it, see [places.lyr](places.lyr). A read of a word takes some 30 instructions of the
budget below, so one look at each of 12,000 nodes takes about nine million. A
question that each call or each input asks must not walk that far.
[A program](../../tests/compiler/program/searches.lyr) of 70 functions that did takes 6
instead of 25 billion. `writes_input` still goes round again as long as a round finds
another declaration.

[memory.lyr](memory.lyr) asks for 4 MiB, which bring 20 billion instructions. The
generator keeps the program and copies each text that goes into it, so one as large as
limit 8 allows takes at most 512 KiB of them. A unit of 240 small functions gives 98 KB.
The arena takes 150 KiB beside the syntax arena in the collect filter and 162 in the
generator, where the program follows it. The generator's joined unit has about 56 % of
the 1,310,719 input bytes and 46 % of the 327,678 tokens that the [wide
compiler](../bootstrap/c0/core/README.md#units-with-more-tokens) reads, and the collect
filter's 13 % and 11 %, with the text and fragment decoders. In one unit, before the
collect filter took the declarations, generation had 81,152 bytes and 21,964 tokens, so
the next feature had no room. The parser's node builders, which took 1,626 bytes and 525
tokens of each, stay out of the syntax arena that both join, and so do the registers and
the token table of a parse in progress, 1,917 bytes and 565 tokens, which live in
lyren/syntax/tokens.lyr. The second filter reads the image again: on darwin-01 a unit of
240 functions, a 77,824-byte image, took 0.07 s to collect and 0.15 s to generate, as
long as one filter took for both. The runtime of a test holds 4,096 slots, 256 literal
texts, 256 built ones and 64 KiB of arrays in 183,488 bytes and walks trees recursively
for drops and the final check.
