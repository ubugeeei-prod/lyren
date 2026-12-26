# Regular expressions

[regex.lyr](regex.lyr) is the module `env.std.regex`. A program reads an
expression once and searches texts with it. This one takes the days out of a log
and writes its dates in another order:

```lyren
let env.std.io.print

let env.std.regex

let env.std.text.maybe

let log := "2026-12-24 start\n2026-12-25 late: 7 tests\n"

let print_days :=
  | (date : regex.regex) (hits : [regex.hit]) : u32 -> match hits with
    | [] -> 0
    | [hit, ..rest] ->
      let _ := regex.named "day" date hit log |> maybe.or_value "?" |> print.line
      print_days date rest

let show :=
  | (words : bytes) : u32 -> match regex.parse words with
    | regex.wrong (at := at, flaw := what) ->
      let _ := print.text    words
      let _ := print.text    " is wrong at "
      let _ := print.decimal at
      let _ := print.text    ": "
      regex.explain what |> print.line
    | regex.parsed date ->
      let dot       := regex.plain "."
      let day_first := [regex.copied 3, dot, regex.copied 2, dot]
      let _         := regex.all date log |> print_days date
      regex.replace date day_first log |> print.text

let main :=
  | (_ : u32) ->
    let _ := show "(\\d{4})-(\\d\\d)-(?<day>\\d\\d)"
    show "(\\d{4}"
```

```text
24
25
24.12. start
25.12. late: 7 tests
(\d{4} is wrong at 0: ( has no )
```

| Function | Answer |
| --- | --- |
| `parse text` | `parsed regex`, or `wrong (at := ..., flaw := ...)` with the index of what is wrong. `explain flaw` says it in a few words. |
| `first regex text`, `next regex text at` | `found hit` for the first match, or for the first one from an index on, or `missing` |
| `whole regex text` | The same for a match that is the whole text |
| `all regex text` | A list of all matches that do not overlap |
| `occurs regex text` | Whether there is a match |
| `group number hit text`, `named name regex hit text` | `maybe.found text` for what a group has found, or `maybe.missing` if it took no part. Group 0 is the match. [text.maybe](../text/README.md#texts-that-can-be-missing) has both. |
| `replace regex pieces text` | The text with some pieces in place of each match: `plain text` or `copied number` for a group |
| `split regex text` | The parts of the text between the matches |
| `put_in pieces hits text`, `between hits text` | What `replace` and `split` do, for matches that a program has already |
| `escape text` | The expression that matches this text alone |
| `both regex regex`, `other_than regex` | An expression for the texts that two others both match, or for those that another one does not match, as `parse` answers it |

A `hit` has the index where the match starts, the one behind it and the same for
each group. Nothing is copied before a program asks for the text.

`both` and `other_than` make expressions that no text can say. `both` of `\w+` and
`.*[0-9].*` finds the words with a digit, and `both` of `\w+` and `other_than` of
`the|a` finds the words that are neither. That means the text of a match: in `the` the
second one finds `th`, which is another word than `the`. Put `\b` around the first
expression if it has to be a whole one. What they make has no groups, and of the matches
that start first the longest one wins. All functions here take it, in the same time as
any other expression. They go through all states that the two can be in together, and
answer `too_large` if these are more than 1,000 or have more than 65,536 cells. An
expression such as `(a|b)*a(a|b){12}` has too many.

## What an expression can say

| Form | Matches |
| --- | --- |
| `abc`, `.` | These characters, any character but a line feed |
| `[a-z_]`, `[^a-z]`, `[[:alpha:]]` | A character of a class, or any other one |
| `\d`, `\w`, `\s`, `\D`, `\W`, `\S` | A digit, a letter or digit or `_`, a space, and any other one. All below 128. |
| `x*`, `x+`, `x?`, `x{2}`, `x{2,}`, `x{2,5}` | `x` as often as it can come. A `?` behind it prefers to take less. A count goes up to 1000. |
| `xy`, `x\|y` | `x` and then `y`, `x` or else `y` |
| `(x)`, `(?<name>x)`, `(?:x)` | A group with a number, one with a name too, one without both |
| `^`, `$`, `\A`, `\z` | The start and the end of the text |
| `\b`, `\B` | The edge of a word, any other place |
| `(?i)`, `(?m)`, `(?s)` | From here on letters below 128 match in both cases, `^` and `$` match at each line, `.` matches a line feed. `(?-i)` ends it, and `(?i:x)` holds for the group. |
| `\n`, `\t`, `\x41`, `\x{1f600}`, `\.` | One character |

These are forms of the package `regexp` of Go, and the answers are the same too, also
for the groups. A character is a Unicode scalar, and so is a byte that is no UTF-8. Go
reads some more, which `parse` refuses here: numbers of base 8, `\p{Greek}`,
`[[:^alpha:]]`, `[[:word:]]`, `[a[:]` with no name behind the `[:`, `(?U)` and `\Q` to
`\E`, for which there is `escape`. The `(?i)` of Go also knows the two cases of `é`, and
this one does not.

## Looks and references

[backtrack.lyr](backtrack.lyr) is the module `env.std.regex.backtrack`. It has another
engine, which tries one way after the other and goes back where a way ends. It takes all
the forms above and these:

| Form | Matches |
| --- | --- |
| `(?=x)`, `(?!x)` | The place in front of an `x`, any other place |
| `(?<=x)`, `(?<!x)` | The place behind an `x`, any other place. `x` can have any length. |
| `\1`, `\k<name>` | What this group has found, once more. The group has to end in front of it. If the group took no part, nothing matches. |

The time for a text has no bound here that a program could rely on: `(a|a)*b` takes
twice the time for each `a` more. So a program says how many steps a search can have,
and one that has none left answers so. That is never the answer that there is no match.
No function of `env.std.regex` goes over to this engine by itself: who wants it writes
its name.

```lyren
let env.std.io.print

let env.std.regex

let env.std.regex.backtrack

let text := "it was the the best of of times"

let show :=
  | (words : bytes) : u32 -> match backtrack.parse words with
    | backtrack.wrong (at := at, flaw := what) ->
      let _ := print.decimal at
      let _ := print.text    ": "
      regex.explain what |> print.line
    | backtrack.parsed twice -> match backtrack.all 100000 twice text with
      | backtrack.too_few_steps -> print.line "this takes too long"
      | backtrack.hits found    ->
        regex.put_in [regex.copied 1] found text |> print.line

let main :=
  | (_ : u32) ->
    let _ := show "\\b(\\w+) \\1\\b"
    show "\\b(\\w+) \\2\\b"
```

```text
it was the best of times
8: no group that ends before this has this number or name
```

| Function | Answer |
| --- | --- |
| `parse text` | `parsed expression`, or `wrong (at := ..., flaw := ...)` |
| `first steps expression text`, `next steps expression text at`, `whole steps expression text` | `found hit`, `missing` or `no_steps_left` |
| `all steps expression text` | `hits [hit]`, or `too_few_steps` if the steps do not do for all of them |
| `named name expression hit text` | What the group with this name has found |

A `hit` is the one of `env.std.regex`, so `group`, `put_in` and `between` take it. On
the forms that both engines take they find the same matches and groups.
[back_spec.lyr](back_spec.lyr) compares them on drawn expressions.

A step is one instruction of the expression, or one byte that a reference compares. A
search keeps what it has to come back to, which is at most sixteen bytes for a step and
stays far below that as a rule. Four rules say what else could differ from one library
to the next:

- A look finds its body once. The search does not come back into it for another match.
- The groups in `(?=x)` and `(?<=x)` keep what they have found. Those in `(?!x)` and
  `(?<!x)` never take part.
- `(?<=x)` tries the nearest start first. That decides what its groups find, and Perl
  and Node can find something else there.
- A way that comes to the same instruction again without a character ends. That is how
  `(a*)*` stops.

## Time and room

The search asks what is left of the expression behind each character. This is its
derivative, here in the form of Antimirov: a list of terms in the order in which a
search from left to right would try them. Such a list is a state, and a table keeps the
steps between states. So a character costs a look into the table where the step is
known, and one walk over the terms where it is not. If an expression leads to ever new
states, the table is given up and each character costs a walk. The time for a character
is the length of the expression at most, so `(a*)*b` cannot stop a program. No such
search is known for references back to a group (`\1`), and this one has no looks ahead
(`(?=x)`). `parse` refuses both and names [the module that takes
them](#looks-and-references).

The first pass goes forward and finds the end of the match, and the second one goes
back to its start. The groups come from a third pass over the match alone. If the
expression starts with a plain word, the search goes from one place of that word to the
next.

`all`, `replace` and `split` search again behind each match. A search can read far
behind the end of its match: `.*a|b` looks for an `a` behind each `b`. If the searches
have read four times the text in vain, one pass finds all matches that are left. It
reads the text as one match of `(?:E|any)*`, where `E` is the expression, and each way
carries where its match has started. So the time for all matches is that of a few
searches through the text. The pass needs eight bytes for each character that is left.

An expression keeps the room for its searches. That is two kilobytes for `[a-z]+`, six
for `(\d{4})-(\d\d)-(\d\d)` and seven for `(cat|dog|bird)s`. The table in it has 64 KiB
at most. Repetitions are written out, so `(\w{100}){10}` is a long expression of 160
KiB. An expression is `too_large` if it needs more than 12,288 terms, 40 KB for a list
of ways with their groups, or 256 KiB for its sets. So the search in the next text
allocates only its answer, and two threads need an expression each.

## What derivatives are bad at

Derivatives of expressions are short to write down, and a first engine made of them is
slow in many ways. This is what this engine does about each of them, and the test
or the measurement that shows it. The tests are in [drawn_spec.lyr](drawn_spec.lyr) and
[sweep_spec.lyr](sweep_spec.lyr).

| Disadvantage | Remedy | Test or measurement |
| --- | --- | --- |
| The terms grow with each character. | Each term exists once and has a normal form, so equal terms are the same number. `(a?){30}a{30}` has 218 of them after 40 characters and after 400. | "makes no new terms for a longer text", "makes one term of equal expressions" |
| `(a\|b)*a(a\|b){20}` has a million states. | States are made when a text leads to them, in a table of 64 KiB at most. A full table is emptied. If it was filled for fewer than four characters for each state, the search goes on with a walk over the terms for each character. | "empties a table that is full and goes on with it", "gives a table up that is always full" |
| There are 1,114,112 characters. | Characters that the expression cannot tell apart are one letter. `[a-z]+=[0-9]` has four of them. A byte that is no UTF-8 is a character of its own. | "tells only the characters apart that an expression tells apart" |
| A derivative for each character is slow. | A step that a search has made before is one look into the table. | "keeps the states of an ordinary expression", and the times below |
| A derivative says whether a text matches, not where. | The terms of a state keep the order in which a search from left to right tries them. What stands behind a match in this order is dropped. One pass forward finds the end and one back finds the start. | "finds with the terms of an expression what trying all ways finds" |
| It says nothing about groups either. | A third pass over the match alone carries the places of the groups with each term, and only if the program asks for them. | The same test compares all groups. |
| Loops whose body can be empty lose the order. | A fork of such a loop knows the loop that it belongs to. | "keeps the order of the ways in loops that can be empty" |
| All matches of a text can take the square of its length: `.*a\|b` in a text of many `b`. | If the searches have read four times the text in vain, one pass finds the rest. | "finds all matches in the time of a few searches", "finds in one pass what one search after the other finds" |
| `x{1000}` is a thousand times `x`. | Nothing better than copies: they are made in place, and only as many as the expression says. The limits above end this. | "has room for the terms of repetitions that come twice" |
| `^`, `$` and `\b` depend on what stands beside a place. | A state knows the kind of its last character: none, a line feed, a letter of a word or another one. Only an expression with such an edge tells them apart. | The drawn expressions have all of them. |
| Reading each character is slower than looking for a word. | If all matches start with a plain word, [text.find](../text/find.lyr) finds the next place of it. | "goes from one place of a plain word to the next" |

These are times for texts of about 1 MB on an Apple computer, in seconds without the
start of the program. The engine before this one went through the text with all ways at
once, as the package of Go does without its table. "No end" is a program that ran out of
its time, which is about .6 seconds.

| Expression | Text | Before | Now |
| --- | --- | --- | --- |
| `zebra` | words, no match | .019 | .005 |
| `[0-9]+-[0-9]+` | words, no match | .473 | .013 |
| `\bq\w*e\b` | words, no match | .421 | .005 |
| `[ぁ-ん]+漢` | Japanese, no match | .200 | .036 |
| `(a*)*b$` | only `a` | no end | .010 |
| `[a-z]+@x` | only letters | no end | .010 |
| `(?:a\|b)*a(?:a\|b){4}c` | 300 KB of `a` and `b` | no end | .002 |
| `(?:a\|b)*a(?:a\|b){6}c` | the same | no end | .360 |
| `(?:a\|b)*a(?:a\|b){12}c` | the same | no end | .525 |
| `(?:a\|b)*a(?:a\|b){16}c` | the same | no end | no end |
| all of `[a-z]+` | 200 KB of words | .178 | .031 |
| all of `(\w+) (\w+)` | the same | .348 | .121 |
| all of `.*a\|b` | 1,000 times `b` | .433 | .002 |
| all of `.*a\|b` | 100,000 times `b` | no end | .131 |

The table has room for eight states and three for each term that waits for a character,
as far as 64 KiB go. The rows from `{6}` on have more states than that, so each
character costs a walk over the terms, a microsecond or more. That is linear, but slow.
The other price is what `parse` has to prepare: `parse` and one short search take 10
microseconds for `abc` and 43 for `(cat|dog|bird)s`, where the engine before took 6 and
28. A program that searches many texts should read its expression once.

The ideas come from these:

- Janusz Brzozowski, Derivatives of Regular Expressions, 1964.
- Valentin Antimirov, Partial Derivatives of Regular Expressions and Finite Automaton
  Constructions, 1996.
- Alain Frisch and Luca Cardelli, Greedy Regular Expression Matching, 2004.
- Scott Owens, John Reppy and Aaron Turon, Regular-expression Derivatives Re-examined,
  2009.
- Niels Grathwohl, Fritz Henglein and Ulrik Rasmussen, Optimally Streaming Greedy
  Regular Expression Parsing, 2014.
- Dan Moseley and others, Derivative Based Nonbacktracking Real-World Regex Matching
  with Backtracking Semantics, 2023.
- Ian Erik Varatalu, Margus Veanes and Juhan-Peep Ernits,
  [RE#](https://arxiv.org/abs/2407.20479), 2025.
- [Let's start functional](https://github.com/ubugeeei-prod/lets-start-functional), a
  book that builds an engine out of derivatives, one test after the other.

## What is left

- Nothing here is proved. That the derivative of an expression is right, and that one
  matches the empty text when the engine says so, is only tested. A proof needs the
  relation between an expression and the texts that it matches, first for a plain tree
  and then for these terms.
- The engine takes characters of UTF-8 only. A module for the next dialect that takes
  any class of characters does not exist yet.
- An expression whose states do not fit into its table is slow.
  `(?:a|b)*a(?:a|b){6}c` needs 1.2 microseconds for a character and
  `(?:a|b)*a(?:a|b){12}c` needs 1.8, where `[a-z]+@x` needs .01. The table could grow
  when it is full for the first time.
- `\w{1000}` has 160 KB, as each of its copies has terms of its own.
- An expression that is known when the program is built is still read when it starts.

## Files

| File | Holds |
| --- | --- |
| [tree.lyr](tree.lyr), [extents.lyr](extents.lyr) | An expression as a tree that knows how many terms it needs |
| [syntax.lyr](syntax.lyr), [classes.lyr](classes.lyr) | From the text to the tree |
| [alphabet.lyr](alphabet.lyr) | Classes of characters that an expression cannot tell apart |
| [terms.lyr](terms.lyr), [build.lyr](build.lyr) | What is left of an expression, as terms that exist once each |
| [walk.lyr](walk.lyr) | The step from these terms to those behind a character |
| [states.lyr](states.lyr) | A table with the steps that a search has made before |
| [letters.lyr](letters.lyr), [engine.lyr](engine.lyr) | All of this in one region |
| [opening.lyr](opening.lyr) | The plain word that every match starts with |
| [search.lyr](search.lyr) | The end, the start and the groups of a match |
| [sweep.lyr](sweep.lyr) | All matches that are left in one pass |
| [together.lyr](together.lyr), [automaton.lyr](automaton.lyr) | The states of two expressions together, and an engine from them |
| [backtrack.lyr](backtrack.lyr), [tries.lyr](tries.lyr), [code.lyr](code.lyr) | The engine for looks and references, and the instructions that it runs |
| [drawn.lyr](drawn.lyr) | Expressions and texts for the tests. The two engines judge each other on them. |
