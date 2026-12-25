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
| `escape text` | The expression that matches this text alone |

A `hit` has the index where the match starts, the one behind it and the same for
each group. Nothing is copied before a program asks for the text.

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
`[[:^alpha:]]`, `[[:word:]]`, `(?U)` and `\Q` to `\E`, for which there is `escape`. The
`(?i)` of Go also knows the two cases of `é`, and this one does not.

## Time and room

The search goes over the text once with all ways through the expression
together, as Pike describes it. Its time for a character is the length of the
expression at most, so `(a*)*b` cannot stop a program. That is why there are no
references back to a group (`\1`) and no looks ahead (`(?=x)`): `parse` refuses
them.

An expression keeps the room for its searches. That is about a kilobyte for one of
twenty characters, and one that needs more than 160 KiB is `too_large`. So the
search in the next text allocates only its answer, and two threads need an
expression each. Repetitions are written out, so `(\w{100}){10}` is a long one.

| File | Holds |
| --- | --- |
| [tree.lyr](tree.lyr), [extents.lyr](extents.lyr) | An expression as a tree that knows how large its code gets |
| [syntax.lyr](syntax.lyr), [classes.lyr](classes.lyr) | From the text to the tree |
| [code.lyr](code.lyr) | From the tree to the code |
| [machine.lyr](machine.lyr) | The search |
| [alphabet.lyr](alphabet.lyr) | Classes of characters that an expression cannot tell apart |
| [terms.lyr](terms.lyr), [build.lyr](build.lyr) | What is left of an expression, as terms that exist once each |
| [walk.lyr](walk.lyr) | The step from these terms to those behind a character |
| [states.lyr](states.lyr) | A table with the steps that a search has made before |
| [letters.lyr](letters.lyr), [engine.lyr](engine.lyr), [search.lyr](search.lyr) | All of this in one region, and the search with it |

The last five rows are the engine that comes next. No search uses it yet, and
[drawn_spec.lyr](drawn_spec.lyr) compares it with the machine on expressions and texts
that [drawn.lyr](drawn.lyr) draws.
