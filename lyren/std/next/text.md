# Texts

`env.std.text` finds, cuts and changes a text. The text comes last, so a pipeline
reads in order. The [laws](#signatures-and-laws) say what each function gives.

```text
$ cat settings.lyr
let env.std.text

let source := """
  # The window
  width = 88

  title = 1 + 1 = 2
  """

let main :=
  | () -> text.lines setting "" (string.view source)

let setting : string -> str -> string :=
  | shown line -> match text.cut "=" line with
    | none               -> shown
    | some (name, value) -> "${shown}[${text.trim name}: ${text.trim value}]"
$ lyren exec --next lyren/std/next/text.lyr settings.lyr
value "[width: 88][title: 1 + 1 = 2]"
```

| Function | Answer |
| --- | --- |
| `starts x`, `ends x`, `has x` | Whether `x` stands at the start, at the end or anywhere |
| `matches pattern` | Whether all of the text follows a pattern such as `*.lyr` |
| `find x`, `find_last x` | The first or the last offset of `x`, or `none` |
| `cut x`, `cut_last x` | What stands before and after the first or the last `x`, or `none` |
| `drop_start x`, `drop_end x` | The text without the `x` at that end, or `none` if it has none there |
| `trim`, `trim_start`, `trim_end` | The text without the blanks at both ends or at one |
| `split x step made` | What `step` makes of the parts between the `x`, one after another |
| `lines step made` | The same for the lines, without their ends |
| `words step made` | The same for the words, which are the runs without a blank |
| `repeat n` | The text `n` times |
| `replace x y` | The text with `y` in the place of each `x` |

- All but the last two copy nothing. What they give is a part of the text that they
  read, so it may not outlive that text. A function that makes a text and gives
  `text.trim` of it is an ownership error.
- `*` is the only sign of a pattern. It stands for any text, also for an empty one and
  for a `/`. Every other character stands for itself, so no pattern is wrong, and there
  is none for a real `*`.
- `drop_end ".lyr"` gives `none` for a name without that ending, so a program cannot
  take the wrong bytes off. `text.trim` always has an answer.
- The empty text stands at every offset. So `find ""` gives 0 and `cut ""` gives the
  empty text and the whole one. As a gap it would never end, so `split ""` gives the
  whole text as one part, and `replace ""` changes nothing.
- A blank is a space or one of the ASCII bytes 9 to 13. Other blanks of Unicode, such
  as U+2003, stay.
- A native program has [room](../../generate/runtime.md) for 262,144 texts in one run and
  stops with `fault: text space full` beyond them. Each part, line or word that a fold
  gives takes one, `repeat` one for each time and `replace` two for each gap. A search
  takes none.
- There is no list of parts yet, so `split`, `lines` and `words` are folds. `step` takes
  what the parts before made, and then a part.

The [programs](../../../tests/next/text/) try chosen texts and the laws. Python's
bytes give the lines of their [transcript](../../../tests/next/text/transcript.txt).

## Signatures and laws

These are the operations of env.std.text. x and t are any texts, "" is the empty one
and + puts one text behind another. An offset counts bytes. A blank is the byte 32 or
one from 9 to 13.

| Path | Inputs | Result |
| --- | --- | --- |
| text.starts, ends, has, matches | str, str | bool |
| text.find, find_last | str, str | option u32 |
| text.cut, cut_last | str, str | option (str, str) |
| text.drop_start, drop_end | str, str | option str |
| text.trim, trim_start, trim_end | str | str |
| text.split | str, b -> str -> b / e, b, str | b / e |
| text.lines, words | b -> str -> b / e, b, str | b / e |
| text.repeat | u32, str | string |
| text.replace | str, str, str | string |

A str in a result is a part of the last input. Find gives the least offset at which
its first input stands in the last one, and find_last the greatest. Trim_start leaves
out the longest prefix of blanks and trim_end the longest suffix. Split calls its step
once for each part, from left to right, and lines once for each line, which ends at a
line feed and leaves out one carriage return before it.

```text
starts x t if and only if find x t = some 0
ends x (t + x) and starts x (x + t)
matches p t if and only if p = t, if p has no *
matches (p + "*" + q) t if and only if t = a + b, matches p a and ends q b,
  if q has no *
cut x t = some (a, b) where t = a + x + b and a is the shortest such part
cut_last x t = some (a, b) where t = a + x + b and b is the shortest such part
drop_start x (x + t) = some t
drop_end x (t + x) = some t
trim t = trim_start (trim_end t)

split "" step made t = step made t
split x step made t = step made t, if x is not in t
split x step made (a + x + t) = split x step (step made a) t, if cut x gives a
replace "" y t = t
replace x x t = t
repeat 0 t = ""
repeat (n + 1) t = t + repeat n t
```

A [program](../../../tests/next/text/text_laws.lyr) tries the laws on nine gaps and
fourteen texts.

## ASCII

`env.std.text.ascii` tells the bytes of a text apart by their class, and works on
texts whose case does not matter, such as the names in a header or in a host.

```text
$ cat header.lyr
let env.std.text
let env.std.text.ascii

let main :=
  | () -> match text.cut ":" "Content-Type: text/html; charset=utf-8" with
    | none -> "no header"
    | some (name, value) -> match ascii.same name "content-type" with
      | true  -> kind (text.trim value)
      | false -> "another header, ${ascii.lower name}"

let kind : str -> string :=
  | value -> match ascii.span in_kind value with
    | (family, _) -> "a file of ${ascii.upper family}"

let in_kind : ascii.class -> bool :=
  | ascii.lower_letter -> true
  | ascii.upper_letter -> true
  | _                  -> false
$ lyren exec --next lyren/std/next/text.lyr lyren/std/next/text/ascii.lyr header.lyr
value "a file of TEXT"
```

| Function | Answer |
| --- | --- |
| `class_of byte` | `control`, `blank`, `digit`, `upper_letter`, `lower_letter`, `mark` or `beyond` |
| `span keep` | The longest start whose bytes have a class that `keep` admits, and the rest |
| `same a b` | Whether two texts are equal without regard to case |
| `lower`, `upper` | The text with each of the 26 letters small, or as a capital |

- The seven classes hold each of the 256 bytes once. `beyond` is a byte from 128 on,
  which is a piece of a longer character. A `keep` that names all classes but one is
  refused until it says what that one does.
- `lower` and `upper` leave every other letter as it is, so é stays é. For ASCII
  names that is what the formats ask for, and it does not depend on a language.
- The two parts of a `span` make the text again, so a reader goes on with the rest.
- `same` builds nothing. `lower` and `upper` build one text.

```text
class_of c for c in 0 to 127 is what Python's string module says:
  blank = whitespace, digit = digits, mark = punctuation
span keep t = (a, b) where t = a + b, and no byte of a has another class
same x y if and only if lower x = lower y
lower (upper t) = lower t
lower (lower t) = lower t and upper (upper t) = upper t
```

The [programs](../../../tests/next/text/ascii/) print the class of each byte of ASCII
and try these laws on sixteen texts. Python gives the lines of their
[transcript](../../../tests/next/text/ascii/transcript.txt).

## Characters

`env.std.text.utf8` reads a text by its characters, where the other modules count
bytes. A character is one scalar value of Unicode, given as its number.

```text
$ cat column.lyr
let env.std.text
let env.std.text.utf8

let main :=
  | () -> mark "naïve" "ein naïve Idee, très naïve"

let mark : str -> str -> () / log :=
  | word line -> match text.cut_last word line with
    | none -> log "no ${word}"
    | some (front, _) -> (
      log "${line}";
      log "${text.repeat (utf8.count front) " "}${text.repeat (utf8.count word) "^"}"
    )
$ lyren exec --next lyren/std/next/text.lyr lyren/std/next/text/utf8.lyr column.lyr
ein naïve Idee, très naïve
                     ^^^^^
value ()
```

| Function | Answer |
| --- | --- |
| `count` | How many characters the text has |
| `next` | The number of the first character and the text behind it, or `none` |
| `fold step made` | What `step` makes of the numbers, one after another |
| `cut n` | The first `n` characters, and the rest |
| `within n` | The longest start of whole characters in at most `n` bytes, and the rest |

- A `str` is always valid UTF-8, so no answer is an error. The bytes of a file may be no
  text, and a `bytes` is refused where a text is asked for.
- `cut` and `within` never take more than there is: `cut 9 "abc"` is `("abc", "")`. Their
  two parts make the text again.
- `within` is for a field with a limit in bytes. It leaves room rather than half a
  character.
- What a reader sees as one letter can be several characters. An e and the accent U+0301
  count as two, and é as one.
- `cut`, `next` and `within` copy nothing. A `fold` reads each character once.
- The language has no operation that makes a text of a number yet, so neither has this
  module.

```text
count (x + y) = count x + count y
cut n t = (a, b) where t = a + b, and a has n characters or b is empty
within n t = (a, b) where t = a + b, a has at most n bytes, and
  b is empty or its first character does not fit any more
next t = none if t is empty, else some (c, b) where cut 1 t = (a, b) and a is c
```

The [programs](../../../tests/next/text/utf8/) read both ends of each length in UTF-8 and
try the laws on twelve texts and all pairs of them. Python's `ord` and `encode` give the
lines of their [transcript](../../../tests/next/text/utf8/transcript.txt).

## Places

`env.std.text.place` turns an offset into what a reader looks for: a line, a column and
a mark below the line. The offset comes from `text.find` or from the problem `stray` of
[env.std.parse](parse.md).

```text
$ cat todo.lyr
let env.std.text
let env.std.text.place

let source := """
  Read the names.
  Sort them by é, TODO: ask how
  """

let main :=
  | () -> match text.find "TODO" (string.view source) with
    | none -> log "nothing left"
    | some offset -> (
      let spot := place.at offset (string.view source);
      log "notes.txt:${spot.line}:${spot.column}";
      log "${place.line offset (string.view source)}";
      log (place.mark offset (string.view source))
    )
$ lyren exec --next lyren/std/next/text.lyr lyren/std/next/text/utf8.lyr \
    lyren/std/next/text/place.lyr todo.lyr
notes.txt:2:17
Sort them by é, TODO: ask how
                ^
value ()
```

| Function | Answer |
| --- | --- |
| `at offset` | The `line` and the `column` of an offset, both counted from 1 |
| `line offset` | The line around it, without its end |
| `mark offset` | Blanks and a `^` that stand below the offset |

- A column counts characters, so the é above counts once. A letter that a terminal draws
  two columns wide counts once too, and the mark is then too far left.
- `mark` keeps the tabs before the offset, so it is right at every width of a tab.
- Each number is an offset. One inside of a character stands for its start, and one
  behind the end for the end. The place of a line feed is the end of its line.
- Each call reads the text from its start. A program that asks for many places of a long
  text is better off with a table of its lines, which is not here.

The [programs](../../../tests/next/text/place/) ask for each offset of five texts.
Python's `count` and `rfind` give the lines of their
[transcript](../../../tests/next/text/place/transcript.txt).
