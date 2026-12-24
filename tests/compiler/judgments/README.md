# Judgment scenario replay

Suite 45 checks the [judgment scenarios](../../../lyren/.x/tests/judgments.jsonl)
of [formal judgments and evidence](../../../lyren/.x/spec/41-semantics.md)
as a user would, with the [next-dialect checker](../../../lyren/elaborate/)
and the [reference evaluator](../../../lyren/interpret/).
[replay.lr](replay.lr) builds the parse filter, the checker's two filters, the
evaluator's filter and a comparator made of the parser, the shared row
reading of [rows.lr](../guards/rows.lr) and [check.lr](check.lr). Each
unit goes through `bind_input.lr`, which drops indentation and
whole-line comments.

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

| Case | Next to | Shows |
| --- | --- | --- |
| [zero](cases/zero.lr) | judgments_max | The smallest octet checks and runs. |
| [word](cases/word.lr) | judgments_max | 4294967295 checks as a `u32` and runs. |
| [grouped](cases/grouped.lr) | judgments_max | `(255)` checks as an octet and runs: parentheses leave the numeral as it is. |
| [untyped_word](cases/untyped_word.lr) | judgments_max | Without an expected type 4294967295 is still a `u32` and runs. |
| [returned](cases/returned.lr) | judgments_max | `\| () : u8 -> 255` checks its body as an octet, since the result annotation types the body first, and runs to 255. |
| [long_word](cases/long_word.lr) | judgments_max | 18446744073709551615, the largest `u64`, checks and runs whole. |
| [hex](cases/hex.lr) | judgments_max | `0xfF` checks as an octet and runs to 255. |
| [hex_long](cases/hex_long.lr) | judgments_max | `0xffffffffffffffff` is the largest `u64` and runs whole. |
| [hex_untyped](cases/hex_untyped.lr) | judgments_max | Without an expected type `0x100` is a `u32` and runs to 256. |
| [hex_exponent](cases/hex_exponent.lr) | judgments_max | `0x1.8p+1` is 3, so an octet holds it. The run is unsupported, since the evaluator reads no point or exponent. |
| [hex_power](cases/hex_power.lr) | judgments_max | `0x1p7` is 128. The run is unsupported and never reads the `p` as a digit. |
| [longer_word](cases/longer_word.lr) | judgments_max | A `u128` holds 18446744073709551616, but the evaluator keeps 64 bits: the run is unsupported, never truncated to 0. |
| [signed_argument](cases/signed_argument.lr) | judgments_max | An `i8` input takes `(-128)`, and the run returns -128, the least `i8`, with its sign. |
| [argument](cases/argument.lr) | judgments_range | An octet input rejects the argument 256 at the numeral. |
| [beyond](cases/beyond.lr) | judgments_range | No `u32` holds 4294967296: rejected, never truncated. |
| [grouped_range](cases/grouped_range.lr) | judgments_range | No octet holds `(256)` either. |
| [grouped_choice](cases/grouped_choice.lr) | judgments_range | `(256)` is still a numeral, so it selects neither the `u8` nor the `u32` candidate: ambiguous. |
| [half](cases/half.lr) | judgments_range | No integer type holds 1.5, and nothing rounds it. |
| [returned_range](cases/returned_range.lr) | judgments_range | No octet holds 256 as the body of `\| () : u8 -> 256`: rejected at the numeral. |
| [hex_range](cases/hex_range.lr) | judgments_range | No octet holds `0x100`, 256. |
| [hex_fraction](cases/hex_fraction.lr) | judgments_range | No integer type holds `0x1.8`, one and a half. |
| [decimal_point](cases/decimal_point.lr) | judgments_max | `2.0` is 2, so an octet holds it. The run is unsupported, since the evaluator reads no decimal point. |
| [decimal_exponent](cases/decimal_exponent.lr) | judgments_max | `1e2` is 100, so an octet holds it. The run is unsupported, since the evaluator reads no decimal exponent. |
| [decimal_exponent_fraction](cases/decimal_exponent_fraction.lr) | judgments_max | `1.5e1` is 15, so an octet holds it. The run is unsupported, since the evaluator reads no decimal point or exponent. |
| [decimal_exponent_range](cases/decimal_exponent_range.lr) | judgments_range | `3e2` is 300, which no octet holds. |
| [decimal_exponent_small](cases/decimal_exponent_small.lr) | judgments_range | `1e-1` is one tenth, which no integer type holds. |
| [decimal_negative](cases/decimal_negative.lr) | judgments_max | `-128.0` is the least `i8`. The run is unsupported, since the evaluator reads no decimal point. |
| [decimal_negative_unsigned](cases/decimal_negative_unsigned.lr) | judgments_range | `-1.0` is negative, which no octet holds. |
| [decimal_zero_exponent](cases/decimal_zero_exponent.lr) | judgments_max | Zero stays zero under a huge exponent. The run is unsupported, since the evaluator reads no decimal exponent. |
| [decimal_exponent_huge](cases/decimal_exponent_huge.lr) | judgments_range | A nonzero value with a huge exponent is out of range. |
| [negative](cases/negative.lr) | judgments_range | No octet holds `-1`: a type error, never wrapped to 255. |
| [signed_range](cases/signed_range.lr) | judgments_range | No `i8` holds 128, although it holds -128. |
| [negative_untyped](cases/negative_untyped.lr) | judgments_range | Without an expected type `-1` is unsupported, where full Lyren keeps the exact integer. |
| [minus_apart](cases/minus_apart.lr) | judgments_range | In `- 128` the minus stands a space apart, so it is an operator: unsupported, where `-128` is an `i8`. |
| [negated](cases/negated.lr) | judgments_range | `-one` negates a value, which is an operation and no numeral: unsupported. |
| [untyped_beyond](cases/untyped_beyond.lr) | judgments_range | Without an expected type 4294967296 is unsupported, where full Lyren keeps the exact integer: the run never starts, so nothing truncates it. |
| [untyped_half](cases/untyped_half.lr) | judgments_range | Without an expected type 1.5 is unsupported, where full Lyren keeps the exact fraction: nothing rounds it. |
| [plus](cases/plus.lr) | judgments_bad_add | `u8 1 + u8 2` checks as an octet, and the run gives 3. |
| [plus_truth](cases/plus_truth.lr) | judgments_bad_add | `u8 1 + true` is a type error at `true`: a truth value cannot be added on either side. |
| [plus_widths](cases/plus_widths.lr) | judgments_bad_add | `u8 1 + u32 2` is a type error at `u32`: both operands have one type. |
| [plus_numerals](cases/plus_numerals.lr) | judgments_bad_add | `4294967295 + 1` is unsupported: full Lyren keeps the exact sum, so it never wraps as a `u32` here. |
| [plus_numeral_first](cases/plus_numeral_first.lr) | judgments_bad_add | In `1 + u8 255` the numeral takes the type of the right operand, and the octet sum wraps to 0. |
| [difference](cases/difference.lr) | judgments_bad_add | `u8 2 - u8 1` runs to 1. |
| [holed](cases/holed.lr) | judgments_bad_add | The expression in a hole of a string is checked like any other: `"sum=${true + 2}"` is a type error at `true`. |
| [plus_effects](cases/plus_effects.lr) | judgments_bad_add | The effects of an operand join the addition: a top-level `u8` that adds a logging call is an effect error at the call. |
| [plus_numeral](cases/plus_numeral.lr) | judgments_wrap | `let wrapped : u8 := u8 255 + 1` checks, the numeral as an octet, and the run wraps to 0. |
| [plus_range](cases/plus_range.lr) | judgments_wrap | `u8 255 + 256` is a type error at the numeral: no octet holds 256. |
| [plus_word](cases/plus_word.lr) | judgments_wrap | A `u32` input adds a numeral as a `u32`: the run of 4294967295 + 1 wraps to 0. |
| [less](cases/less.lr) | judgments_bad_add | `u8 2 < u8 1` is a truth value and runs to `false`. |
| [less_truth](cases/less_truth.lr) | less | An octet is not compared with a truth value: a type error at `true`. |
| [less_equal](cases/less_equal.lr) | less | `==` belongs to the first dialect, so `u8 2 == u8 2` is an operator error at it. |
| [minus_truth](cases/minus_truth.lr) | judgments_bad_add | No arithmetic takes a truth value: a type error at `true`. |
| [minus_truth_right](cases/minus_truth_right.lr) | minus_truth | So on the right of a numeral. |
| [both](cases/both.lr) | judgments_select | `false && (log "right"; true)` gives `false` and logs nothing. |
| [both_number](cases/both_number.lr) | both | After a truth value the right operand of `&&` must be one too. |
| [not_number](cases/not_number.lr) | both | `!` takes no octet. |
| [minus_numerals](cases/minus_numerals.lr) | plus_numerals | `1 - 2` is unsupported like `4294967295 + 1`: the exact difference is no `u32`. |
| [divided](cases/divided.lr) | difference | Division is unsupported. |
| [less_chain](cases/less_chain.lr) | less | A comparison chain is unsupported, never read as `(1 < 2) < 3`. |
| [unequal](cases/unequal.lr) | less_equal | `!=` is an operator error like `==`. |
| [less_truths](cases/less_truths.lr) | less | No chapter orders truth values, so `false < true` is unsupported. |
| [both_unknown](cases/both_unknown.lr) | both | `fail "stop"` on the left leaves the reading of `&&` open: unsupported. |
| [shift_dynamic](cases/shift_dynamic.lr) | difference | A count that is no numeral needs the check of [chapter 30](../../../lyren/.x/spec/30-execution.md#operation-preconditions), whose failure this fragment cannot name. |
| [shift_signed](cases/shift_signed.lr) | difference | No chapter says whether `>>` copies the sign bit of a signed number. |
| [shift_signed_width](cases/shift_signed_width.lr) | shift_signed | A count of the whole width is a type error on a signed number too. |
| [shift_fraction](cases/shift_fraction.lr) | shift_signed_width | No integer count is 1.5. |
| [shift_numerals](cases/shift_numerals.lr) | minus_numerals | The type of `1` comes from what surrounds the shift, which this fragment does not solve. |
| [bits_numerals](cases/bits_numerals.lr) | minus_numerals | Two numerals, as for a difference. |
| [bits_truth](cases/bits_truth.lr) | less_truths | No chapter gives a strict operator on truth values. |
| [flip_truth](cases/flip_truth.lr) | bits_truth | Nor does one give `~`: `!true` is the other truth value. |
| [bits_sum](cases/bits_sum.lr) | bits_truth | A bar after a name that nothing binds may join constructors, which [chapter 05](../../../lyren/.x/spec/05-bars.md) gives the tree of an or, so the name is not out of scope. |
| [truth](cases/truth.lr) | judgments_guard | A truth value chooses between two octets. |
| [chosen](cases/chosen.lr) | judgments_guard | Under `: u8` both branches check as octets, so bare `1` and `2` choose as `u8 1` and `u8 2` do: the run returns 1. |
| [chosen_value](cases/chosen_value.lr) | judgments_guard | The written type of `let chosen : u8 := match ...` reaches both branches the same way. |
| [chosen_argument](cases/chosen_argument.lr) | judgments_guard | So does the octet input of `keep (match false with ...)`: the run returns 2. |
| [chosen_range](cases/chosen_range.lr) | judgments_range | Under `: u8` a branch of 256 is rejected at the numeral, not at the match. |
| [chosen_payload](cases/chosen_payload.lr) | judgments_guard | Under `: u8` the arm that binds an option's payload returns it, and the arm of `none` checks 0 as an octet: the run returns 7. |
| [chosen_payload_word](cases/chosen_payload_word.lr) | judgments_sort | A `u32` payload under `: u8` is a type error at the arm that returns it. |
| [later_octet](cases/later_octet.lr) | judgments_sort | After a branch of `u8 1` the numeral 2 checks as an octet, so the branches share their sort and the run returns 2. |
| [later_range](cases/later_range.lr) | judgments_sort | After a branch of `u8 1`, 256 fits no branch: rejected at the numeral. |
| [later_effects](cases/later_effects.lr) | judgments_sort | A first branch of a pure function fixes that sort, so a branch that logs is a type error. Accepting it would let `main` log under a pure type. |
| [later_joined](cases/later_joined.lr) | judgments_sort | A first branch that logs fixes a function that may log, and a pure one fits there: the run logs `noisy` once and returns 3. |
| [pattern_first](cases/pattern_first.lr) | judgments_guard | `0` matches the arm of 0 and the run returns 7, as the generated code does. |
| [pattern_rest](cases/pattern_rest.lr) | judgments_guard | 5 matches no numeral, so the final `_` runs: 9. |
| [pattern_hex](cases/pattern_hex.lr) | judgments_guard | `0xff` names 255, however the subject spells it: 1. |
| [pattern_signed](cases/pattern_signed.lr) | judgments_guard | The minus belongs to the numeral, so `5` and `(-5)` are two patterns: 2. |
| [pattern_wide](cases/pattern_wide.lr) | judgments_guard | 4294967296 and 0 agree in their low 32 bits and still differ at `u64`: 2. |
| [pattern_payload](cases/pattern_payload.lr) | judgments_guard | A numeral under `some` matches the payload: 2. |
| [pattern_guard](cases/pattern_guard.lr) | judgments_guard | The guard of the first `0` fails, so the second `0` runs: 2. |
| [pattern_all](cases/pattern_all.lr) | judgments_guard | 0 and 1 are every value of a `u1`, so the match is exhaustive without a name: 3. |
| [pattern_i128](cases/pattern_i128.lr) | judgments_guard | -1 and 18446744073709551615 share their low 64 bits, all that the evaluator keeps, and still differ: 2. |
| [pattern_exponent](cases/pattern_exponent.lr) | judgments_guard | `1e2` is 100, a pattern of a `u8`. The run is unsupported, since the evaluator reads no exponent, and never skips the arm. |
| [pattern_range](cases/pattern_range.lr) | judgments_guard | No octet is 256: a type error at the pattern, never truncated to 0. |
| [pattern_negative](cases/pattern_negative.lr) | judgments_guard | No `u32` is `-1`: a type error at the pattern. |
| [pattern_truth](cases/pattern_truth.lr) | judgments_guard | A truth value is no number: a type error at `0`. |
| [pattern_uncovered](cases/pattern_uncovered.lr) | judgments_guard | 0 and 1 leave out every other `u32`: a coverage error at the match. |
| [pattern_guarded](cases/pattern_guarded.lr) | judgments_guard | A guarded `some 0` covers nothing, so `some 1` and `none` leave 0 out. |
| [pattern_payload_rest](cases/pattern_payload_rest.lr) | judgments_guard | `some 3` leaves out every other payload. |
| [pattern_repeated](cases/pattern_repeated.lr) | judgments_guard | 16 and `1.6e1` are one value, so the second arm never runs. No chapter says whether that is an error. |
| [pattern_after](cases/pattern_after.lr) | judgments_guard | The name takes every value, so the arm of 0 after it never runs: open in the same way. |
| [pattern_loan](cases/pattern_loan.lr) | judgments_guard | No chapter says how a numeral matches through a `ref` loan. |
| [pattern_floating](cases/pattern_floating.lr) | judgments_guard | No chapter says what a numeral matches at a floating type, to which it rounds. |
| [pattern_fin](cases/pattern_fin.lr) | judgments_guard | No chapter speaks of patterns of a `fin`. |
| [left](cases/left.lr) | judgments_select | On `true` the run logs only `left`, so the selection follows the flag. |
| [untaken](cases/untaken.lr) | judgments_select | On `false` a left branch that would raise a failure never runs: the run returns 2. |
| [taken](cases/taken.lr) | judgments_select | On `true` the same branch runs and the run ends with `failed "left"` at `fail`. |
| [sum_unreached](cases/sum_unreached.lr) | judgments_sort | An arm on a sum that earlier arms cover is unsupported: no chapter says whether it is an error. |
| [sum_loan](cases/sum_loan.lr) | judgments_sort | A constructor pattern against a loan of a sum is unsupported, as for an option. |
| [sum_pair_name](cases/sum_pair_name.lr) | judgments_sort | One name for a whole pair payload is unsupported, since a pair is no type here. |
| [sum_name_twice](cases/sum_name_twice.lr) | judgments_sort | One name bound twice in a pattern is unsupported. |
| [sum_copy](cases/sum_copy.lr) | judgments_sort | A second use of a sum that owns nothing is unsupported: whether it copies is open. |
| [sum_failed](cases/sum_failed.lr) | judgments_select | The second part of a pair fails, so the run drops the first and ends with the failure. |
| [sum_numeral_twice](cases/sum_numeral_twice.lr) | judgments_sort | `leaf 0x10` after `leaf 16` names the same value, so no value reaches it: unsupported. |

## Numeral matrix

Before the rows, the suite checks 37 spellings of numerals at `u8`, at
`u32` and without a written type, each in four forms: a value, as in
`let n : u8 := 0255`, the value in parentheses, the body of a clause
whose result annotation gives the type, as in `let n := | () : u8 ->
0255`, and the right operand of an addition whose left operand gives
it, as in `let n := u8 0 + 0255`. These are 444 programs. A model in
[numerals.lr](numerals.lr), written from the literal rules of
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
errors. The numerals are powers of two written out in numerals.lr, so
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
a loan past a local, mut and an untyped numeral are unsupported
a ring of bindings ends at the limit of bindings
```

In case local_text, `let line := "hello ${name}";` and
`let count : u8 := 3;` are in scope in the holes of the last element,
which the checker once reported as an unsupported expression at the
first `let`. In case local_wide `256` is no octet, a type error at the
numeral, byte 157, and in case local_itself the `x` of `let x := x;` is
an unknown name at byte 130. In case local_loan, `same k` would return
a loan of `k`, which is dropped at the end of the sequence, in case
local_mut `let z := mut 4;` asks for a mutable place, and in case
local_numeral `let n := 3;` leaves the numeral's type to the octet that
the clause returns, which full Lyren solves and this fragment would fix
as a `u32`: all three are unsupported. Linking the elements of
local_text into a ring binds the same two locals again on each turn, so
the check ends at the limit of 512 bindings.

Before the walks of a call's arguments, a sequence's elements and a
string's holes ended at the first verdict, the checker kept walking each
ring after its first verdict until the native fuel ran out, and the
suite stopped with `judgments-check exit 1`. A ring of elements that make no types,
as `(1; 2)`, still runs out of fuel before the step limit, since each
step of that walk costs about 3 µs on darwin-01 and 400,000 steps take
longer than the fuel lasts.

The scopes of temporary arenas follow, whose accepted and rejected forms
are MEM.ALLOC.025 to MEM.ALLOC.033 of the
[conformance suite](../../../lyren/.x/tests/ownership/allocation/storage.lr):

```text
a value of unknown region out of an arena's scope is unsupported
```

In case region_call the scope gives the box that `make` returns, in case
region_inner a box of the scope around it, in case region_text a text, and
in case region_provider the provider itself comes from a call. No type
says which region holds the storage. In case region_discard the box is
dropped where its arena ends, and no chapter orders the two. All five are
unsupported, never a rejection.

## Controls

Each of these changes made the comparator fail.

- An evaluator that reads hex digits in base ten: `hex replay FAIL run:
  did not complete`. One that takes any letter for a digit: `hex_power
  replay FAIL run: differs from the case`.
- Letting the evaluator's two words drop what passes them: `longer_word
  replay FAIL run: differs from the case`.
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

## Run on Apple silicon

Build each unit like any C0 unit after trimming it, then run the filters
on one program.

```text
cat lyren/syntax/{arena,tokens,lexer,expressions,groups,clauses}.lr > parser.lr
cat lyren/syntax/arena.lr lyren/elaborate/{tree,words,print}.lr > loader.lr
cat parser.lr lyren/syntax/integers.lr lyren/elaborate/parse.lr | trim > parse.lr
cat loader.lr lyren/elaborate/{arena,types,literals,scope,ownership,effects}.lr \
  lyren/elaborate/{expressions,guards,forms,declarations,report,records,sums,variants,main}.lr \
  | trim > checker.lr
cat loader.lr lyren/interpret/{arena,values,evaluate,guards,numerals,records}.lr \
  lyren/interpret/{handlers,operators,overflow,bits,locals,sums,run,main}.lr | trim > evaluator.lr
cat loader.lr lyren/interpret/arena.lr lyren/syntax/{text,fragments}.lr \
  lyren/interpret/{observe,report}.lr | trim > observer.lr
# c0, lower and ld each unit, then:
printf I | cat - lyren/.x/tests/judgments/judgments_select.lr | ./parse > image
printf C | cat - image | ./checker
printf L | cat - image | ./evaluator | ./observer
```

On darwin-01 a replica of the suite's harness, whose `build` links
Mach-O objects with the system linker, ran the whole suite in about
15 s of wall time and 4.6 s of user time, including four compilations,
46 fixtures, the 432 programs of the numeral matrix, the five cyclic
images, the three text cases, the two field and two sequence cases and
the three payload cases.
