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
unsupported. `=` binds loosest, so `n = 0 ∧ ready` equates `n` with
`0 ∧ ready`. [conditions.lyr](conditions.lyr) reads all of these.
The body does not see the path that its guard decided yet.
[PRF.REL](../.x/tests/evidence/relations/guards.lyr) shows each case.

## Numeral patterns

A numeral matches the one value it names of an integer type, also under
`some`. It must fit the type as a numeral checked against it does, so `256`
at `u8`, `(-1)` at `u32` and `1.5` are type errors at the pattern, and so is
any numeral where the subject is no number. The parser reads a negative one
only in parentheses. Values are compared, never spellings: `16`, `0x10` and
`1.6e1` are one pattern, and so are `0` and `(-0)`. Integers of at most 256
bits are compared exactly, and two wider ones of as many bits count as one.
A numeral that an earlier unguarded arm already matches, by its value or a
name, is unsupported: chapter 04 makes such a clause of a function an error,
but no chapter speaks of an arm. So is a numeral at a floating type, a
`fin`, a loan or a type still unknown. At an open numeral a pattern asks for
an integer type and has to fit the one that the numeral takes.
[TYP.MATCH](../.x/tests/types/matches/integers.lyr) and the
[judgment replay](../../tests/compiler/judgments/README.md#adjacent-cases)
show each case.

## Text patterns

```lyren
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

- An arm with a text covers nothing, so some arm has to take the rest.
- The subject is a `str` or a `string`. Any other type is a type error at the literal,
  and a loan of a `string` is unsupported as an operand of `=`. `string.view` gives its
  text.
- The texts of a pattern are compared from left to right and before its guard.
- An arm that repeats a text which an earlier arm takes without a guard is unsupported,
  as with a numeral, if both have the same spelling. Of two spellings of one text the
  second arm never runs.
- Unsupported are a literal with holes, one of `bytes` and more than 27 texts in one
  pattern.

[chosen.lyr](../../tests/next/text/chosen.lyr) shows them.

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
`(false, false)`. An arm on one that earlier arms already cover is
unsupported, since no chapter says whether it is an error. Numerals in a
payload split its integer by value, so `leaf 0` and `leaf 1` cover a `u1`
and leave most of a `u8`. Each distinct one takes a level of depth, so more
than 45 or so of them end with `limit depth`, and one past 256 bits is
unsupported. The fields of a record split in the same way, so
`(a := true, b := _)` and `(a := _, b := true)` leave `(a := false, b := false)`,
also under `some`. Each record that an arm looks into takes a level of depth too.
The check walks the payloads in a loop, one step a level, and scans the arms at
each level. An unguarded clause covers its whole input, which every input type of
this fragment inhabits, and a guarded clause covers nothing.

An arm that meets a case takes four steps, each part of its pattern three and
a new case eight, about what they cost in native fuel. Eight arms over a tree
of three levels
([arms_deep](../../tests/compiler/judgments/cases/arms_deep.lyr)) take about
330,000 of the 400,000 steps. Six arms over one of four levels meet a case
15,000 times and end with `limit steps`
([arms_budget](../../tests/compiler/judgments/cases/arms_budget.lyr)). With a
step for each, the settling filter ran out of fuel there without a verdict.

## Patterns through a loan

By [chapter 26](../.x/spec/26-destruction.md#patterns-through-a-loan) a match on a loan
looks at the value through it and moves nothing out.

```lyren
let append : mut list -> u32 -> () / state, alloc, fail oom, diverge :=
  | xs n -> match xs with
    | cons (_, (rest : mut list)) -> append rest n
    | nil                         -> (xs := cons (n, nil);)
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

```lyren
let first : option (box (box u32)) -> box u32 / alloc, fail oom :=
  | some (box b) -> b
  | none         -> box 9
```

- A match or a `let` that takes the box owns it. What `p` names moves out, the rest
  drops with the box, and the box is gone afterwards.
- Behind a loan the box stays whole. A name below it is a loan of its part, or the part
  itself where that copies, as [below any other pattern](#patterns-through-a-loan).
- A box has one shape, so `box x` takes every value and `box 7` leaves the others out.
- What it holds is smaller than the box for [recursion](recursion.md).
- The input of a clause wants parentheses, as in `| (box x) n -> e`. Only a function of
  one input may leave them out.

A value that is no box is a type error at the pattern. One whose type nothing tells yet
is unsupported.
[RUN.UNIT](../.x/tests/evaluation/units/boxes.lyr) shows these rules.
