# Texts

How the [reference evaluator](README.md) runs a text literal and its
observer prints one.

A text literal runs to a value that keeps the literal and the value of
each of its holes. The holes run once each, left to right, as
[quotation and interpolation](../.x/spec/14-data.md#quotation-and-interpolation)
orders them, and read their places through shared loans, so a hole never
moves or drops what it names. The observer renders the text: it decodes
each fragment between the holes with the lexer's
[fragments.lyr](../syntax/fragments.lyr), as the checker reads the
literal, so escapes decode, a multiline literal loses its framing line
breaks and its closing indentation, and a raw literal keeps every byte.
A number renders in decimal, a truth value as `true` or `false`, and a text
through its own literal and holes.

## How a program reads a text

Most texts are only printed, so the run keeps a literal and its holes and decodes
nothing. `str.len`, `str.get` and `str.slice` need the bytes. The first of them on a
value decodes it with the same [fragments.lyr](../syntax/fragments.lyr) and keeps the
bytes at the end of the trace, and the value says from then on where they are.
`string.view` gives the value itself. `str.bytes` and `str.from_utf8` give a value over
the same bytes, and the second one reads each of them first, with the
[scanner](../generate/runtime_utf8.lyr) that native programs have. A part of a text is a value of its own over the
same bytes, so no read copies any. Bytes never change, so `string.copy` shares them too.
It runs its text and then requests one slot, as `box` does, also for an empty text, and a
full arena raises `oom`. A text that starts with a hole goes on behind
the text in that hole if nothing was written since:

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  num.(u32),
  text.(string),
)

let stars : u32 -> string -> string / alloc, fail oom :=
  | n made -> match n with
    | 0 -> made
    | _ -> stars (n - 1) "${made}*"
```

A loan can give a copy of the value that it lends, and what a copy learns the lent value
would not know. So a text is read before it is lent, and a loop that lends the same text
in each turn reads it once.

The operators on two texts read them the same way and compare bytes, up to the first
two that differ. The bytes stay until the run ends, and all of them together have 262,144 bytes of
room. A read that needs more ends the run with `limit 8`, as in
[text_room](../../tests/compiler/execution/cases/text_room.lyr). Sixteen bytes that
are written count as one step.

## How a text prints

The observer prints a text value as a literal of its bytes spells it, in
quotes. A quote, a backslash and a `$` take a backslash, a line break, a
return, a tab and NUL take `\n`, `\r`, `\t` and `\0`, any other control
takes `\u{H}` in hex, and every other byte, UTF-8 beyond ASCII included,
stands for itself. So one line holds any text, and two texts print alike
only when their bytes do: `"a\nb"` prints as written, while `"a\\nb"`
and `raw "a\nb"` both print `"a\\nb"`. A log entry prints the same
spelling without quotes.

A `bytes` literal keeps its string the same way and prints as a literal with
the word, and so does a part of one, over the same octets: a printable ASCII octet stands for itself and any other, a quote, a
`$` and a backslash included, takes `\xHH`. So `bytes "a\u{e9}"` prints
`bytes "a\xc3\xa9"`.

```lyren full
let env.core.(num.(u32), text.(str))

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

## Limits

A text renders at most 65,536 bytes and holds texts in its holes at most
16 deep, so a run that nests a text in itself cannot make the observer
work without end. A text beyond either limit, a fragment that does not
decode or a hole of another value prints `other`, never part of a text,
since the observer renders each text once unseen before it prints it.
A hole may hold a text that a call made, so RUN.UNIT.024 nests 16 texts. A text that
would nest deeper gets its bytes when it is made, as if the program had read it, so
RUN.UNIT.025 nests 17 and renders too. The checker accepts no content line
short of the closing indentation. The evaluator shares a text like a number, so
the new text that holes make takes no allocation and no drop that a run
reports.

The observer has the native fuel of one run for its line, so it counts
its work, in thousands of B0 instructions: 16 for each byte of a literal
and 24 in a multiline one, 78 for each part of a text, 50 for each value
and more for a long number. The first text or value that would pass
4,735,000 prints `other`, and so does each later one without room, so a
line that starts always ends. That is about 295,000 bytes of text or
60,000 small numbers in all logs, as
[text_budget](../../tests/compiler/execution/cases/text_budget.lyr)
shows. What `main` gives has 15,000 more, so a small value prints after
any logs.

The run of a program is complete all the same, so `other` alone would pass
for what it gave. `lyr run --interpret` therefore ends with 3 and shows N36 at
the literal of the first such text, or at `main` for another value. At
[build time](stages.md) that is the `fail`. A native program of
[lyr build](../build/commands.md#native-programs) prints texts of any
size that it has the memory for.
