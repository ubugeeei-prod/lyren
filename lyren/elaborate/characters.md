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
- A hole of a text shows a character as its UTF-8, so `"${'🍵'}"` has four bytes.

The settling filter writes the answer `char_form`, so the evaluator and the generator
keep a character in one word of 21 bits. [values.lyr](../interpret/values.lyr) and
[letters.lyr](../generate/letters.lyr) read it.
