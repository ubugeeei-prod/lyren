# Rules for guards and patterns

## Guards

Every guard is checked in every arm and clause, whatever the subject. It
starts with no effects and must end with none. Each place bound before the
guard is external to it: the candidate payload, the clause inputs and every
other capture. The guard may lend an external place shared or copy it.
Moving it or lending it exclusively is rejected. Locals made inside the
guard follow the ordinary rules. The condition is a truth value or a
proposition with a decision procedure, by
[chapter 10](../.x/spec/10-elaboration.md#decidable-guards-and-relation-laws).
This fragment has a procedure for `x = y` where both are integers of one
type or both truth values. Its operands follow the rule of `+`, so in
`n = 0` the numeral takes the type of `n`. Nothing decides an equality of
two functions or of two values of a type parameter, a decision error at the
equality. One of any other type is unsupported. `∧`, `∨` and `¬` join
propositions with propositions and truth values with truth values, as
[chapter 12](../.x/spec/12-kernel.md#logical-elaboration) reads them:
`(n = 0) ∧ ready` is a type error at `ready`, which `ready = true` would
state. An order of two integers such as `n < 3` is a truth value and also a
decidable bound, which chapter 10 lets a guard state. So `(n = 9) ∨ (n < 3)`
and `ready ∧ (n < 3)` are both fine. No chapter calls an
order of texts or of floating numbers a proposition. Beside an equality it is
unsupported. `n = 0 ∧ ready` joins a proposition with a Boolean and fails.
Use `n = 0 ∧ ready = true` for two propositions. [conditions.lyr](conditions.lyr) reads all of these.
The body does not see the path that its guard decided yet.
[PRF.REL](../.x/tests/evidence/relations/guards.lyr) shows each case.

## Names that a constructor has

A bare name in a pattern or a clause input binds, unless it names a constructor in scope.
[Chapter 6](../.x/spec/06-guards.md#choosing-the-function) rejects one that only a
constructor of the subject's sum has, which the module forgot to import:

```lyren
let env.core.bool.(bool, true)
let env.std.cmp.(ordering)

let is_less : ordering -> bool :=
  | less -> true
```

`less` would take every `ordering` there. A name with a written type, as in
`(less : ordering)`, and one that the module also declares both bind.
[Two rejected modules](../../tests/cli/inputs/unimported_input.lyr) and
[the names that bind](../../tests/cli/inputs/unimported_binds.lyr) show the rule.
A subject whose type is still unknown at the name is not asked.

## Numeral patterns

A numeral matches the one value it names of an integer type, also under
`some`. It must fit the type as a numeral checked against it does, so `256`
at `u8`, `(-1)` at `u32` and `1.5` are type errors at the pattern, and so is
any numeral where the subject is no number. The parser reads a negative one
only in parentheses. Values are compared, never spellings: `16`, `0x10` and
`1.6e1` are one pattern, and so are `0` and `(-0)`. Integers of at most 256
bits are compared exactly. A possible equality of wider numerals of the
same size is unsupported. Reject an arm repeating a covered numeral at
the bar, also when a binder took it. A numeral can inspect a loan of an
integer. At `fin n` the same bound check applies as for a value.
At a floating type the [floating rule](../.x/spec/53-coverage.md#floating-numerals)
holds. [float_patterns.lyr](float_patterns.lyr) rounds the numeral once and leaves the
result as a key, by which [coverage](#coverage) finds an arm that another one hides.
A `float 128` numeral below the normal numbers and a type still unknown remain
unsupported.
At an open numeral a pattern asks for an integer type and has to fit the
one that the numeral takes.
[TYP.MATCH](../.x/tests/types/matches/integers.lyr) and the
[judgment replay](../../tests/compiler/judgments/README.md#adjacent-cases)
show each case.

## Text patterns

```lyren full
let env.core.(num.(u32), text.(str))

let price : (str, u32) -> u32 :=
  | ("tea", n) when n < 3 -> n * 4
  | ("tea", n)            -> n * 3
  | _                     -> 0
```

A text literal in a pattern matches a text with the same bytes, by [chapter
14](../.x/spec/14-data.md#text-representations). No reader of the tree has a rule for
it: the parse filter puts a name in its place and asks for the text in the guard, so the
first arm is `(t, n) when (t = "tea") ∧ (n < 3)`, see [text_arms.lyr](text_arms.lyr).
What follows from that:

- No list of literals exhausts the text domain. Supply a fallback.
- The subject is a `str` or a `string`. Any other type is a type error at the literal,
  and a loan of a `string` is unsupported as an operand of `=`. `string.view` gives its
  text.
- The texts of a pattern are compared from left to right and before its guard.
- For whole literal patterns the parse filter indexes the decoded bytes
  of unguarded arms within the match. Verify equality byte for byte after
  a lookup. An earlier equal literal marks the later test with the guard
  detail `guard_repeats_text`. The settling filter rejects it at its bar.
- For nested literals the same index assigns a key to every occurrence
  of a repeated byte sequence. A unique text stays a fallible test. It
  cannot hide a later literal or exhaust the remaining text domain.
  A generated binder keeps this key in the bits reserved
  for NFC name numbers. The key never participates in name resolution.
  The checker splits on it at the binder's position, preserving the other
  fields and the constructor. Only a guard made entirely of these tests
  has detail `guard_nested_text`. A source guard can still fail.

[chosen.lyr](../../tests/stdlib/text/chosen.lyr) shows plain literals.

### Text captures

In a [text pattern](../.x/spec/14-data.md#text-patterns), `"/notes/${id}"`
binds the whole tail, including any slash. Use
[`segment`](../std/http.md#requests) for one nonempty path component.
At this stage a capture is a `str` borrowing the subject. The
[ownership pair](../../tests/soundness/ownership/pattern_capture.lyr) checks
that the view cannot outlive a local owner.

The [parse filter](extractors.lyr) opens a text pattern in an extractor
position, including the single payload of a constructor. It asks a private
operation for two views separated by a fixed piece. Reserve the prefix and
suffix without overlap, then split at the first occurrence of each interior
piece. The [shared search](../generate/runtime_utf8.lyr) takes linear time
and constant scratch space per piece. Only after all pieces match can
extractors in the holes run. A failed extractor or guard takes the next
arm without trying another split.

Write a fresh name, `_` or an option-returning extractor with a single
binder in each hole. Separate holes with nonempty text. Any other hole is
an error at the hole, also in a text beside other patterns. Include a fallback,
even for `"${x}"`. The stage still needs one tested column for an extractor.
The [examples](../../tests/stdlib/text/captures/transcript.txt) check both
execution paths.

## Extractors

```lyren full
let env.core.(
  arith.(div, mod),
  num.(u32),
  option.(none, option, some),
)

let half : u32 -> option u32 :=
  | n -> match mod n 2 with
    | 0 -> some (div n 2)
    | _ -> none

let halves : u32 -> u32 :=
  | 0 -> 0
  | x -> match x with
    | half n -> n
    | n      -> n + 100
```

A function of the unit to an `option` can stand at the head of the pattern of a `match`.
It reads the subject. The arm takes what `some` holds, and `none` goes on with the next
arm, by [chapter 2](../.x/spec/02-language.md#grouping-and-evaluation). The parse filter
writes the `match` out, so no later stage has a rule for it, see
[extractors.lyr](extractors.lyr):

```lyren full
let env.core.(num.(u32), option.(some))

let halves : u32 -> u32 :=
  | 0 -> 0
  | x -> match half x with
    | some n -> n
    | _ -> match x with
      | n -> n + 100
```

What follows from that:

- An imported extractor keeps its written function type in the
  [module interface](../coda/split/README.md). The parse filter reads
  its `option` result even when a stub stands in for its clauses.

- The subject runs once, and the extractor once for each arm that asks it. An arm before
  it that takes the subject keeps it from running.
- The input of the pattern is a pattern again, so `half 4` and `half n when n < 10` leave
  the other halves to the arms behind them. Several inputs, as in `parts r g b`, take the
  parts of a product.
- An arm with an extractor covers nothing, so some arm has to take the rest. In the last
  arm it is an error, since its miss has no arm.
- What `some` holds ends before the next arm starts if the guard fails. So an owner is
  dropped there, see [refused_owners.lyr](refused_owners.lyr).
- A plain arm in front takes what it matches. If the extractor only borrows the subject,
  the filter names what is left for the arms behind that one, as in `x -> match x with`.
  So `(get "/")` can stand in front of `(get "/notes/${id}")`.
- An arm behind or with an extractor is useless if one arm in front without a guard takes
  all that it could, as `some _` does for `some "a${x}"`. The filter marks it before it
  writes the matches out, see [shadowed.lyr](shadowed.lyr), since the coverage check reads
  each of them alone. Several arms may also take it together, as `some true` and
  `some false` do for `some (even n)`. [joint_arms.lyr](joint_arms.lyr) follows one value
  through the arms and splits it at each constructor that they test, by
  [chapter 53](../.x/spec/53-coverage.md#two-questions-about-each-arm). A literal takes
  only the same literal ([TYP.MATCH.531–535](../.x/tests/types/matches/joint_arms.lyr)).
- The arms in front of it count for the cover of the match as those behind it do, so
  `none` can come first. The filter marks the match that it makes of the arms behind it,
  and [rest_arms.lyr](rest_arms.lyr) puts the arms in front before them while it checks
  the cover ([TYP.MATCH.540, 541, 546 and 547](../.x/tests/types/matches/rest_arms.lyr)).
- The arms behind it still read the subject. An extractor that takes a subject without
  copies by value moves it away, which is an ownership error. Let it take a `ref`.
- The source has to show the `option`, in the type of the function or where a clause ends
  with `some` or `none`, or with a call of another function that shows it. So the name of a type, as `pair` in `pair (left := m, right := _)`,
  still says which record the pattern reads.
- A constructor or a word of the prelude with the same name goes first.

A declared constructor with one payload, or `some`, can carry an extractor.
In `get (half n) when n < 10`, only a `get` calls `half`. The call reads
the payload. If it gives `none` or the guard fails, the next arm reads the
original request. The filter writes the equivalent of
`match request with | get x -> half x | _ -> none` and tests the result as
above. When the first input of `half` is written as a `ref`, the inner
match reads `ref request` so the fallback can still take the original
payload. Taking a noncopyable payload by value remains an ownership error.
A text with holes always reads the payload this way, so `some "x${a}"` works for an
`option string` and an `option str`
([MEM.TEXT.092](../.x/tests/ownership/text/read_copies.lyr)).
See [payload_extractor.lyr](../../tests/elaboration/rules/evaluation/payload_extractor.lyr)
and the [ownership cases](../.x/tests/types/matches/extractors.lyr).

Extractors can stand anywhere else below constructors and products, also several and one
below another. [nested_extractors.lyr](nested_extractors.lyr) puts a hole in the place of
each and asks them from the left, so a miss skips the patterns behind it. It reads the
subject through a loan, so the other names of such an arm are copies or loans. The whole
becomes an extractor to the names that the arm binds
([TYP.MATCH.550–554](../.x/tests/types/matches/nested_extractors.lyr)).

A [function with a signature](declarations.md) can use a grouped extractor
as its one tested input. In `| extra (half n) when n < 10 -> n + extra`,
the other clauses also name `extra` in the first column. The parser makes a
match on the second input, then opens the extractor as above. If the guard
fails, the next clause gets the original input. The
[example](../../tests/elaboration/rules/evaluation/clause_extractors.lyr) logs each
call. The [negative case](../../tests/elaboration/rules/evaluation/extracted_name.lyr)
checks that the next clause cannot see `n`.

[number_or.lyr](../../tests/elaboration/rules/evaluation/number_or.lyr) and
[taken_apart.lyr](../../tests/elaboration/rules/evaluation/taken_apart.lyr) show them.

## Coverage

An unguarded arm covers its pattern and a guarded arm covers nothing. Every
value of the subject's type must match some unguarded arm: a name covers
everything, a Boolean needs `true` and `false`, an option `none` and, under
`some`, patterns that cover the payload in turn, an integer type a numeral
for each of its values, as `0` and `1` for a `u1`, and any other type a
name. So `some (some n)`, `some none` and `none` cover `option (option u8)`,
while `some none` and `none` alone leave `some (some _)` uncovered, a
coverage error at the match, as
[TYP.MATCH](../.x/tests/types/matches/options.lyr) shows. `none` under
`some` is the constructor, never a binder, and while a local has the name
`none` or `some`, a pattern that spells it is unsupported. On a sum, a
product or an option of one, the check splits the subject by constructor
wherever an arm looks at it, so `node (leaf, _)` and `node (_, leaf)` leave
`node (node _, node _)` uncovered, and `(true, _)` and `(_, true)` leave
`(false, false)`. Numerals in a
payload split its integer by value, so `leaf 0` and `leaf 1` cover a `u1`
and leave most of a `u8`. Each distinct one takes a level of depth, so more
than 45 or so of them end with `limit depth`, and one past 256 bits is
unsupported. The fields of a record split in the same way, so
`(a := true, b := _)` and `(a := _, b := true)` leave `(a := false, b := false)`,
also under `some`. Each record that an arm looks into takes a level of depth too.

[Chapter 53](../.x/spec/53-coverage.md) rejects an arm hidden by the union
of earlier arms. This changes some accepted matches and some formerly
unsupported patterns. See the [paired controls](../.x/tests/types/matches/usefulness.lyr).
For simple option chains, [coverage.lyr](coverage.lyr) numbers the `none`
at each depth, followed by the two Boolean values or a single remaining
payload. Binders take a suffix. Each point leaves the suffix boundary at
most once. An integer payload closes when all its values have been taken.
At `fin n` this takes `n` distinct values. Only the numerals mentioned
need storage. An [empty payload](../.x/tests/types/matches/literals.lyr)
such as `fin 0` contributes no case.

For a structural split, record a byte per row showing whether it can
match a remaining shape. Retry only unseen source rows individually
against the original domain. This distinguishes a [genuinely empty
payload](results.md) from a row whose inputs all went to earlier arms.
An inserted cleanup failure branch may be unnecessary after checking.

An arm that meets a case takes four steps, each part of its pattern three and
a new case eight, about what they cost in native fuel. Eight arms over a tree
of three levels
([arms_deep](../../tests/compiler/judgments/cases/arms_deep.lyr)) take about
330,000 of the 600,000 steps. Seven arms over one of four levels need more
and end with `limit steps`
([arms_budget](../../tests/compiler/judgments/cases/arms_budget.lyr)). With a
step for each, the settling filter ran out of fuel there without a verdict.

## Patterns through a loan

By [chapter 26](../.x/spec/26-destruction.md#patterns-through-a-loan) a match on a loan
looks at the value through it and moves nothing out.

```lyren full
let env.core.(
  effect.(diverge, fail, state),
  failure.(oom),
  mem.(alloc, mut),
  num.(u32),
)

let append : mut list -> u32 -> () / state, alloc, fail oom, diverge :=
  | xs n -> match xs with
    | cons (_, (rest : mut list)) -> append rest n
    | nil -> (
      xs := cons (n, nil);
    )
```

- A name binds a part that copies by value and any other as a `ref`. Behind a `mut` the
  type `mut t` after the name asks for an exclusive loan of the part, as `rest` is here.
- If every pattern of a match looks through the `mut` loan `xs`, the match lends `xs` on,
  as a `mut` input does. While a loan of a part lives, any use of `xs` ends it. So `xs`
  may be written in an arm and after the match, once these names are done. A pattern that
  names the whole takes the loan, which is gone afterwards as after any move.
- The names of one pattern are different places, so both of `(x := (a : mut u32),
  y := (b : mut u32))` may be written.
- Nothing behind a shared loan is lent exclusively, also where a `mut` leads to that loan.
  What a [refinement](refinements.md) holds is only read, since a write might break it.
- What a `ref` shows does not change while it lives, so a part below it is smaller for
  [recursion](recursion.md). A part named with `mut t` is not: `rest := cons (1, nil);`
  would keep `append` running, so it has to write `diverge`.
- A `mut` part that itself holds a loan is unsupported `pattern` with a type `mut t`.

[MEM.BORROW](../.x/tests/ownership/borrows/changed.lyr) shows these rules for `mut` and
[another file](../.x/tests/ownership/borrows/shown.lyr) for `ref`.

## The pattern of a box

`box p` opens a box and matches what it holds against `p`. Without a pattern after it
`box` is a name, and a local or a declaration named `box` hides the word.

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, box),
  num.(u32),
  option.(none, option, some),
)

let first : option (box (box u32)) -> box u32 / alloc, fail oom :=
  | some (box b) -> b
  | none         -> box 9
```

- A match or a `let` that takes the box owns it. What `p` names moves out, the rest
  drops with the box, and the box is gone afterwards.
- Behind a loan the box stays whole. A name below it is a loan of its part, or the part
  itself where that copies, as [below any other pattern](#patterns-through-a-loan).
- To write what a box behind a `mut` loan holds, name it with its loan, as in
  `| box (n : mut u32) -> (n := n + 1;)`. A box in a field that a loan reaches is matched
  through a loan of the field, as in `match ref o.a with`, if a name stands for a part
  that does not copy. Without the `ref` the match reads the field in place, and such a
  name is an unsupported pattern.
- A box has one shape, so `box x` takes every value and `box 7` leaves the others out.
- What it holds is smaller than the box for [recursion](recursion.md).
- The input of a clause wants parentheses, as in `| (box x) n -> e`. Only a function of
  one input may leave them out.

A value that is no box is a type error at the pattern. One whose type nothing tells yet
is unsupported.
[RUN.UNIT](../.x/tests/evaluation/units/boxes.lyr) shows these rules.
