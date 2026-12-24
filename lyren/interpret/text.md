# Text

How the [reference evaluator](README.md) runs the literals of text.

A text literal runs to a value that keeps the literal and the value of
each of its holes. The holes run once each, left to right, as
[quotation and interpolation](../.x/spec/14-data.md#quotation-and-interpolation)
orders them, and read their places through shared loans, so a hole never
moves or drops what it names. The observer renders the text: it decodes
each fragment between the holes with the lexer's
[fragments.lyr](../syntax/fragments.lyr), as the checker reads the
literal, so escapes decode, a multiline literal loses its framing line
breaks and its closing indentation, and a raw literal keeps every byte.
A number renders in decimal and a text through its own literal and holes.

It prints a text value as a literal of its bytes spells it, in quotes. A
quote, a backslash and a `$` take a backslash, a line break, a return, a
tab and NUL take `\n`, `\r`, `\t` and `\0`, any other control takes
`\u{H}` in hex, and every other byte, UTF-8 beyond ASCII included,
stands for itself. So one line holds any text, and two texts print alike
only when their bytes do: `"a\nb"` prints as written, while `"a\\nb"`
and `raw "a\nb"` both print `"a\\nb"`. A log entry prints the same
spelling without quotes.

A `bytes` literal keeps its string the same way and prints as a literal with
the word: a printable ASCII octet stands for itself and any other, a quote, a
`$` and a backslash included, takes `\xHH`. So `bytes "a\u{e9}"` prints
`bytes "a\xc3\xa9"`.

```lyren
let title :=
  | (rule : str) (line : u32) -> """
    rule ${rule}
      at line ${line}
    """

let main :=
  | () -> title "width" 88
```

The run gives `value "rule width\n  at line 88"`: each content line lost
the four spaces of the closing line and kept the rest, so the second one
starts with two. This is RUN.UNIT.018 of the
[text cases](../.x/tests/evaluation/units/texts.lyr).

A text renders at most 65,536 bytes and holds texts in its holes at most
16 deep, so a run that nests a text in itself cannot make the observer
work without end. A text beyond either limit, a fragment that does not
decode or a hole of another value prints `other`, never part of a text,
since the observer renders each text once unseen before it prints it.
A hole may hold a text that a call made, so RUN.UNIT.024 nests 16 texts
and renders, and RUN.UNIT.025 nests 17 and prints `other`. The checker
accepts neither a content line short of the closing indentation nor a
truth value in a hole. The evaluator shares a text like a number, so the
new text that holes make takes no allocation and no drop that a run
reports.
