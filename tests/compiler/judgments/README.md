# Judgment scenario replay

Suite 45 checks the [judgment scenarios](../../../lyren/.x/tests/judgments.jsonl)
of [formal judgments and evidence](../../../lyren/.x/spec/41-semantics.md)
as a user would, with the [next-dialect checker](../../../lyren/elaborate/)
and the [reference evaluator](../../../lyren/interpret/).
[replay.lyr](replay.lyr) builds the parse filter, the checker's two filters, the
evaluator's two filters and a comparator made of the parser, the shared row
reading of [rows.lyr](../guards/rows.lyr) and [check.lyr](check.lyr). Each
unit goes through `bind_input.lyr`, which drops comments and
needless blanks.

For every [scenario program](../../../lyren/.x/tests/judgments/) and
[adjacent program](cases/), the suite writes its tree image with request
`I` of the parse filter and checks it with request `C`. The evaluator
runs every program that the checker accepts with request `L`, which also
lists the log entries in the order they ran:

```text
judgments_select accepted entries 0 body - drops - logs right value 2
```

The comparator's output must match [rows.txt](rows.txt). It never
chooses a program or an answer by id. It names the source at a
rejection's offset, as in `rejected type at true`, so rows.txt pins where
each judgment failed, and it keeps each run whole.

## Readings

A scenario row states its expectation in words, such as `none` or
`select right without stepping left`, and the comparator never parses
them. [readings.jsonl](readings.jsonl) states the verdict those words
call for in the checker's fragment. Each reading cites the row's
`scenario` and `expect` word for word under `scenario` and `says`, and
the replay fails when a row changes under its reading. A row without a
reading is listed as pending, and a program without a reading fails.

| Row | Program | Reading |
| --- | --- | --- |
| judgments_max | `let largest : u8 := 255`, returned by `main` | Accepted, and the run returns 255: the numeral checks as an octet. |
| judgments_range | `let beyond : u8 := 256` | A type error: no octet holds 256. |
| judgments_bad_add | `let sum := true + 2` | A type error at `true`: addition takes two octets, and a truth value is none. |
| judgments_guard | A match on a `u8` input with `true` and `false` arms | A type error at `true`: Lyren chooses with a match on a truth value, and an octet is none. |
| judgments_sort | A match on `true` with a `u8` arm and a `bool` arm | A type error at the second arm, whose sort differs. |
| judgments_wrap | `u8 255 + u8 1`, returned by `main` | Accepted, and the run returns 0: an octet addition wraps modulo 256. |
| judgments_select | A match on `false` whose arms log `left` and `right` | Accepted, and the run logs only `right`: the left branch never runs. |

A rejection must name the `type` rule. A recovered tree, a missing
feature and an exhausted limit never pass as a rejection.

The value of a run is pinned by rows.txt, so `judgments_wrap` fails if
the evaluator ever returns 256. Rows `judgments_path`,
`judgments_cycle`, `judgments_ledger` and `judgments_dependency` concern
conversion and the [kernel ledger](../../../lyren/.x/spec/12-kernel.md),
which this checker does not keep.

An accepted program must run to completion, unless its case expects
`"run": "unsupported"`. Then the evaluator must report the run
unsupported, and a run that completes fails as well, so the case
changes once the evaluator can run it.

## Adjacent cases

[adjacent.md](adjacent.md) lists the programs beside the scenarios and what each one shows.

## Types of `target`

[spelled.lyr](spelled.lyr) checks 61 units with request `T` of the settling
filter, which spells the type of the declaration `target` after `accepted`.
The conformance runner compares that text with the `inferred` type of a
case. Of these units 37 give the whole type, as in
`accepted : (u8 -> bool) -> u8 -> bool`. Another 19 are accepted and show no
type: two effects or `alloc`, an effect parameter, a region, a type
parameter, an unknown type, an overload set, a layout, the length of a slice, a
floating format, a type as a value, a prelude word that the unit declares itself, or
no `target`. The last five are refused and give the line of request `C`.

## Marks

[marked.lyr](marked.lyr) reads what request `M` of the checker adds to its
image, see [marks.lyr](../../../lyren/elaborate/marks.lyr).
[names.txt](marks/names.txt) lists each name of
[names.lyr](marks/names.lyr) that denotes something, with its binder or
declaration and its type. The settling filter has to read that image too, and
a unit with a verdict has no marks.

## Numeral matrix

Before the rows, the suite checks 37 spellings of numerals at `u8`, at
`u32` and without a written type, each in four forms: a value, as in
`let n : u8 := 0255`, the value in parentheses, the body of a clause
whose result annotation gives the type, as in `let n := | () : u8 ->
0255`, and the right operand of an addition whose left operand gives
it, as in `let n := u8 0 + 0255`. These are 444 programs. A model in
[numerals.lyr](numerals.lyr), written from the literal rules of
[chapter 14](../../../lyren/.x/spec/14-data.md) and not from the
checker, compares digit strings and never computes a value. An integer
fits when its digits without leading zeros are fewer than those of the
type's largest value, or as many and not greater at the first
difference. A numeral with a point is an integer when every digit after
the point is zero. Without a written type the largest value is the `u32`
one, and a numeral beyond it is unsupported, since full Lyren keeps its
exact value. Without a written type the addition is `let n := 0 + 0255`,
whose left operand is a numeral too, so it is unsupported at that `0`
whatever the spelling. The checker must print `accepted`,
`rejected type@6` at the colon of a value's type, `rejected type` at the
numeral in a clause's body or an addition, or `unsupported expression`
at the numeral's first digit. Counting by hand, the model accepts 14
spellings at `u8` and 28 at `u32` and without a type, in every form but
the untyped addition, so 252 of the 444 programs:

```text
444 numerals, 252 of them accepted, agree with the model
```

Then each of the ten integer types, `u8` to `u128` and `i8` to `i128`,
checks four numerals, each as a value and as a clause's body: its
largest value, one more, its least value, `-0` for an unsigned type, and
one less. The first and the third are accepted and the others are type
errors. The numerals are powers of two written out in numerals.lyr, so
they repeat no comparison of the checker's. The same edges follow in hex,
as `0xff`, `0x100`, `-0x0` and `-0x1` at `u8`. Then 22 hex forms at `u8`
alternate between a value that it holds and one that it does not, with
leading zeros, digits of either case, points and exponents, up to one
that no word holds:

```text
160 programs at the integer types' edges, 44 in hex forms, agree
```

Each program runs in a child of the suite, as in the
[destruction replay](../destruction/README.md). Each of these mutations
of the checker made the matrix stop the suite on its own:

- Comparing the value after multiplying it, `bound < ((value * 10) +
  digit)`, as an earlier checker that computed values could, which wraps:
  `let n : u32 := 4294967296` was accepted.
- Taking a numeral with more digits than the limit in `within_limit`, or
  letting a later digit decide after the first that differs.
- Giving a negative numeral the limit of a positive one, so `-128` is no
  `i8`, or letting an unsigned type hold one: the edges stop the suite.
- In `hex_fits`, dropping the test for a one bit below the point, letting
  an exponent wrap, letting any value of full width be a signed type's
  least one, or counting leading zeros as bits: the edges or the hex forms
  stop the suite.
- In `numeral_size`, taking a fraction for an integer or ignoring the
  sign of an exponent: the matrix or the decimal cases stop the suite.
- Typing every numeral without an expected type as `u32`:
  `let n := 4294967296` was accepted.
- Testing only a bare numeral in `check_value`: `let n : u8 := (0)` was
  rejected.
- Unifying a clause's result annotation after its body, as the checker
  did before: `| () : u8 -> 0` was rejected.
- Synthesizing the right operand of an addition and unifying its type
  with the left one's instead of checking it against that type:
  `let n := u8 0 + 0` was rejected.

## Cyclic tree images

After the rows, the suite writes the image of a case, links one node of
it back into itself and checks it. A tree image is input like any other,
so the checker must end each with a verdict instead of trapping. In case
chosen the first arm links back to the match, so that the arm's body is
the match itself, which ends at the depth limit. In a second image of
chosen the last arm links back to the first, and arms reach no verdict
of their own, so each arm must start past the one before it and the
ring ends as an unsupported tree at the first arm met again. Before,
that ring ran out of native fuel without a verdict. In case left the
argument of the first call, `"left"` of `log "left"`, becomes its own
next argument, which ends at the type error of the first argument too
many, and the elements of the first sequence form a ring, which ends at
a limit, here `limit types` once each `log` has made its type. In case
holed the one hole of the string becomes its own next hole, which ends
at the type error at `true` in it. In case rendered the last of three
holes that all render links back to the first, which reaches no verdict
of its own: each hole must end past the parts before it, so the walk
ends as an unsupported tree when it meets the first hole again.

```text
an arm linked back to its match ends with limit depth
a ring of a match's arms ends as an unsupported tree
a ring of a call's arguments ends with a type error
a ring of a sequence's elements ends with a limit
a ring of a string's holes ends with a type error
a ring of rendered holes ends as an unsupported tree
```

Before the order check, the checker walked every hole of a literal before
it gave its verdict, so this ring ran until `limit types@0`, and a ring
of the one hole of `"count=${count ()}"` ran out of native fuel with no
verdict at all.

## Numeral images

An image also gives each number the size of its value, which a load does
not check. The suite gives the numeral pattern of two images a size of one
bit. In case pattern_image it is `1e1000000000`, whose value took as many
products to read, and in case pattern_image_small `1e-1000000000`, which
led to a digit far before the first. Both trapped without a verdict and now
end as an unsupported tree, as every pattern whose spelling cannot have the
size it claims by its exponent does. In a third image 40 numerals each claim
the same 50,000 bytes. A numeral of 64 bytes or more takes a step for each,
so the match ends with `limit steps` instead of running out of native fuel.

```text
a numeral with a false size ends as an unsupported tree
numerals that share one long span end with limit steps
```

## Dense units

A guard is evidence for every conversion in its body. The suite writes a
unit with two matches inside each other, whose guards compare `n` with 32
numerals each. Only the last comparison proves that a `u8` holds `n`, and the
body under both converts `n` 3,000 times. When each conversion read the
guards around it again, 3,000 conversions under one guard of 40 comparisons
ran out of native fuel without a verdict. The checker keeps 64 comparisons.
With one more before the last it leaves each conversion to the
[prover](../../../lyren/prove/README.md#limits), which answers a question that comes
again once. 1,200 different conversions there take more steps than a unit has, so the
last ones stay open.

```text
3000 conversions under 64 comparisons are accepted, and under 65
1200 different proofs end with a verdict
```

Numerals of one literal share an open type until a use fixes it. When each
numeral led to the next one, a literal of 900 ran out of native fuel without
a verdict. Now all of them lead to the first, and the suite writes one of
2,001.

```text
a literal of 2001 open numerals is accepted
```

A call may give a value that holds a loan, so the checker looks for one in the
payloads of a declared sum. When each call walked nested sums again, fewer
than 40 calls that give a sum five deep and six wide took all native fuel. Now
the answer for a sum is kept, and the suite writes 400 such calls.

```text
400 calls that give a sum of nested sums are accepted
```

The answer for a record is kept too. One call that gives a record six deep and
eight wide took all native fuel before.

```text
a call that gives a record of nested records is accepted
```

A constant that names another one, as `let other := three`, is the same
number as a divisor. The checker follows at most eight of them, since each
takes a search. The suite writes chains of 8 and of 119 constants. The first
is accepted. The second one is unsupported, where the walk once ran out of
native frames without a verdict.

```text
a divisor eight constants from its numeral is accepted
a divisor 119 constants from its numeral is unsupported
```

## Text verdicts

Then the suite checks three cases next to
[quotation and interpolation](../../../lyren/.x/spec/14-data.md#quotation-and-interpolation)
without linking anything:

```text
a truth value in a hole is unsupported
a str with holes is unsupported
an escape after a hole is a literal error
```

In case flag_hole, `"ready=${true}"` checks its hole, but how a truth
value renders is not specified for this fragment. In case borrowed_hole
the literal's one hole renders, yet a `str` borrows text that exists,
and holes make new text each time the literal runs. In case late_escape
`\q` follows a hole that renders, and the checker still rejects it at
its backslash, where it once stopped at the first hole.

Two more cases read record fields in holes:

```text
a hole reads the fields of a record in place
a handle field in a hole has no rendering
```

In case field_hole, `"${r.id}: ${r.limit} columns"` reads a `string`
and a `u8` through a `ref` loan of the record. A hole reads its places
through shared loans, fields included, so the record stays where it is.
In case owner_hole the field is a handle, which the hole reads in place
too, and a handle has no rendering in this fragment.

The last two cases end a clause body under `: u8 / log` with a sequence:

```text
a sequence ends in the type expected of it
a numeral beyond that type is a type error there
```

In case sequence_end the last element, `255`, checks against the
clause's result after `log "noted"`, so it is an octet. The checker once
synthesized the last element as a `u32` and rejected the clause for
`type` at its body. In case sequence_wide `256` is no octet, a type
error at the numeral itself, byte 130.

Two more check a call's result against the type expected of it:

```text
a call meets the type expected of it before its arguments
a payload beyond that type is a type error there
```

In case payload_end, `some 88` is the field `limit : option u8` of a
record built in a clause body. The result `option a` of `some` meets
`option u8` before 88 is checked, so 88 is an octet, where the checker
once typed it `u32` and rejected the construction. In case payload_wide
`some 256` under `: option u8` is a type error at the numeral, byte 112.
In case typed_values the written types of top-level values reach the
end of `(1; 255)` and the argument of `some 3` the same way, which the
checker once synthesized first and rejected.

The last cases bind locals in a sequence:

```text
a local is in scope from the element after its binding
a typed local checks its value first
an initializer does not see its own local
the uses of a local type its numeral
a loan past its local is rejected, and mut is unsupported
a ring of bindings ends at the limit of bindings
```

In case local_text, `let line := "hello ${name}";` and `let count : u8 := 3;`
are in scope in the holes of the last element, which the checker once reported
as an unsupported expression at the first `let`. In case local_wide `256` is no
octet, a type error at the numeral, byte 157, and in case local_itself the `x`
of `let x := x;` is an unknown name at byte 130. In case local_numeral
`let n := 3;` leaves the numeral's type to the octet that the clause returns. In
case local_loan, `same k` would return a loan of `k`, which is dropped at the
end of the sequence, an ownership error at byte 280. In case local_mut
`let z := mut 4;` asks for a mutable place, which is unsupported. Linking the
elements of local_text into a ring binds the same two locals again on each turn,
so the check ends at the limit of 512 bindings.

Before the walks of a call's arguments, a sequence's elements and a string's
holes ended at the first verdict, the checker kept walking each ring after its
first verdict until the native fuel ran out, and the suite stopped with
`judgments-check exit 1`. A ring of elements that make no types, as `(1; 2)`,
still runs out of fuel before the step limit, since each step of that walk costs
about 3 µs on darwin-01 and 400,000 steps take longer than the fuel lasts.

Last come the boxes that may outlive their arena, whose cases have a
[page of their own](regions.md).

```text
a value of unknown region out of an arena's scope is unsupported
```

## Controls

Each of these changes made the comparator fail.

- An evaluator that reads hex digits in base ten: `hex replay FAIL run:
  did not complete`. One that takes any letter for a digit: `hex_power
  replay FAIL run: differs from the case`.
- Letting the evaluator drop what passes two words: rows.txt differs at
  `longer_word`.
- Reading `judgments_range` as accepted: `verdict: differs from the
  status`.
- Citing `some truth` for `judgments_max`: `reading: cites another row`.
- Dropping the reading of `judgments_select`, whose program stays:
  `fixture: has no reading`.
- Synthesizing a match in checking position, as the checker did before,
  so its arms start from a fresh unknown: `chosen replay FAIL verdict:
  differs from the status`.
- Leaving a top-level value's match out of the forms its written type
  checks: `chosen_value replay FAIL verdict: differs from the status`.
- Letting a truth value be added, so `true + 2` falls to an unsupported
  operand: `judgments_bad_add replay FAIL verdict: differs from the
  status`.
- Not checking the right operand against the left one's type:
  `plus_truth replay FAIL verdict: differs from the status`.
- Typing a numeral on the left as a `u32`, as a lone numeral is:
  `plus_numerals replay FAIL verdict: differs from the status`.
- An evaluator that does not reduce an octet sum modulo 256: rows.txt
  differs at `judgments_wrap accepted entries 0 body - drops - value 256`.
- Adding `"run": "unsupported"` to case zero, whose run completes: `zero
  replay FAIL run: differs from the case`. Before the evaluator added,
  case plus, then expecting an unsupported run, read
  `plus replay FAIL run: did not complete` without it.

Checking such a match without taking a level of depth stops the suite
after the rows at the first cyclic image: the checker traps,
`judgments-check exit 1`, as it did when every match was synthesized.

## Run one program

Run the [packed filters](../../../lyren/elaborate/README.md#run-the-filters-by-hand)
on one program.

```bash
t=$(dirname "$(cat .work/boot-path)")/workspace-tools
printf I | cat - lyren/.x/tests/judgments/judgments_select.lyr | "$t/lsp_parse" > image
printf C | cat - image | "$t/lsp_check" > checked
printf C | cat - checked image | "$t/lsp_settle"
printf E | cat - checked image | "$t/lsp_settle" > solved
printf L | cat - image solved | "$t/next_run" | "$t/next_observe"
```

On darwin-01 a replica of the suite's harness, whose `build` links
Mach-O objects with the system linker, ran the whole suite in about
15 s of wall time and 4.6 s of user time, including four compilations,
46 fixtures, the 432 programs of the numeral matrix, the five cyclic
images, the three text cases, the two field and two sequence cases and
the three payload cases.
