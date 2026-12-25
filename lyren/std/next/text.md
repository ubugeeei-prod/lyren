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
| `find x`, `find_last x` | The first or the last offset of `x`, or `none` |
| `cut x`, `cut_last x` | What stands before and after the first or the last `x`, or `none` |
| `drop_start x`, `drop_end x` | The text without the `x` at that end, or `none` if it has none there |
| `trim`, `trim_start`, `trim_end` | The text without the blanks at both ends or at one |
| `split x step made` | What `step` makes of the parts between the `x`, one after another |
| `lines step made` | The same for the lines, without their ends |
| `repeat n` | The text `n` times |
| `replace x y` | The text with `y` in the place of each `x` |

- All but the last two copy nothing. What they give is a part of the text that they
  read, so it may not outlive that text. A function that makes a text and gives
  `text.trim` of it is an ownership error.
- `drop_end ".lyr"` gives `none` for a name without that ending, so a program cannot
  take the wrong bytes off. `text.trim` always has an answer.
- The empty text stands at every offset. So `find ""` gives 0 and `cut ""` gives the
  empty text and the whole one. As a gap it would never end, so `split ""` gives the
  whole text as one part, and `replace ""` changes nothing.
- A blank is a space or one of the ASCII bytes 9 to 13. Other blanks of Unicode, such
  as U+2003, stay.
- There is no list of parts yet, so `split` and `lines` are folds. `step` takes what
  the parts before made, and then a part.

The [programs](../../../tests/next/text/) try chosen texts and the laws. Python's
bytes give the lines of their [transcript](../../../tests/next/text/transcript.txt).

## Signatures and laws

These are the operations of env.std.text. x and t are any texts, "" is the empty one
and + puts one text behind another. An offset counts bytes. A blank is the byte 32 or
one from 9 to 13.

| Path | Inputs | Result |
| --- | --- | --- |
| text.starts, ends, has | str, str | bool |
| text.find, find_last | str, str | option u32 |
| text.cut, cut_last | str, str | option (str, str) |
| text.drop_start, drop_end | str, str | option str |
| text.trim, trim_start, trim_end | str | str |
| text.split | str, b -> str -> b / e, b, str | b / e |
| text.lines | b -> str -> b / e, b, str | b / e |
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
