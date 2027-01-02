# Characters

A literal between single quotes has the type `char`, one
[Unicode scalar](../.x/spec/14-data.md#text-representations). R194 and R201 say so:
`'😀'` is one although UTF-8 spends four bytes on it, and `'ab'` is none.

```lyren
let vowel : char -> bool :=
  | 'a' -> true
  | 'é' -> true
  | _   -> false

let code : char -> u32 := | c -> u32 c - u32 'a'

let main := | () -> (vowel 'é', code 'c', 'a' < 'b', '\u{1f600}')
```

This run gives `(true, 2, true, '\u{1f600}')`. A report writes printable ASCII as itself
and any other scalar as its escape.

- [leaves.lyr](leaves.lyr) turns the [node of a character](../syntax/literals.md#characters)
  into that of a numeral, so one rule serves both where they agree. Its size is 21 bits, or a mark for a literal
  that is no scalar. [char_types.lyr](char_types.lyr) gives it the type.
- `''`, `'ab'` and `'e\u{301}'` hold no scalar or several, and the message names the text
  between double quotes that they could be. `'\u{d800}'` and `'\q'` are no escapes of a
  text.
- `=`, `<`, `<=` and the rest compare two characters by their scalars. A character is no
  number, so `'a' + 1` and `let c : char := 97` are type errors, and `'a' = 97` is
  unsupported as `true = 97` is.
- `u32 'a'` converts to an integer type that holds every scalar: `nat`, `int` and each
  width from 21 bits, or from 22 with a sign. `u8 'a'` is unsupported, as is `char 97`,
  since not every number is a scalar.
- A pattern matches one character, and a match needs an arm for the rest.
- A hole of a text shows a character by itself, as `"か${'\u{3099}'}"`, and makes no
  normal form of what stands around it.

The settling filter writes the answer `char_form`, so the evaluator and the generator
keep a character in one word of 21 bits. [values.lyr](../interpret/values.lyr) and
[letters.lyr](../generate/letters.lyr) read it.

## What a hole shows

[literals.lyr](literals.lyr) decides by the type of the value which
[holes](../.x/spec/14-data.md#rendering-a-value) have a text:

| Value | Result |
| --- | --- |
| An integer, a `rational`, a float, `bool`, `char`, `str`, `string` or a loan of one of the last four | accepted |
| `()`, `bytes`, a record, a sum, a tuple, an option, a result, a function, an array or a `vec` | type error at the hole, since no such type names its text |
| `fixed k` of a numeral, as `${1.5 \|> fixed 2}` | accepted if `k` is at most 38 and the numeral has at most `k` digits behind the point |
| Any other type, or a `fixed` that has to round | unsupported |

[scales.lyr](scales.lyr) reads `fixed`. It takes a decimal numeral alone, as the
specification does not say yet how `fixed` rounds. A `fixed` that the program declares
wins, and outside a hole the name is unknown.
