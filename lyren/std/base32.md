# Base32 and Base32hex

[Standard library modules](modules.md) · [Implementation](encoding/base32.lyr)

`env.std.encoding.base32` writes five bytes as eight ASCII signs. Choose
an alphabet and a padding rule for the entire field.

| Argument | Meaning |
| --- | --- |
| `standard` | A through Z followed by 2 through 7 |
| `extended` | 0 through 9 followed by A through V |
| `padded` | Finish a short group with enough equals signs to reach eight |
| `compact` | Omit all fillers |

`encode standard padded (bytes "foo")` gives `"MZXW6==="`.
`encode extended compact (bytes "foo")` gives `"CPNMU"`. The
[report example](../../tests/stdlib/encoding/base32/exports.lyr)
uses the extended alphabet on big-endian numbers of equal width.
Sorting the filenames by byte sorts the reports by number.

- `encode alphabet padding data` gives a string or fails with `oom`.
- `decode alphabet padding source` gives an owned vector of bytes.
- `into alphabet padding out source` appends to a byte vector. On a
  problem it restores the original length and content. A provider may
  have spent storage before the refusal.
- `text alphabet padding source` checks the decoded bytes for UTF-8
  and returns a string.

## Refusals

Readers reject whitespace and lowercase letters. The last group before
padding can contain two, four, five or seven signs, or all eight.
Zero to four unused bits remain. They must all be zero, so two different
accepted spellings in the same form never represent the same bytes.

A reader fails with `problem`. Its `at` counts bytes from zero and its
`what` gives the reason.

| Reason | Position |
| --- | --- |
| `stray` | A byte outside the alphabet |
| `unfinished` | End of the signs after an impossible group length |
| `loose_bits` | Last sign with nonzero unused bits |
| `wrong_padding` | First extra, misplaced or missing filler |
| `no_room` | Sign that would complete the next output byte |
| `no_text` | First ill-formed sequence in the **decoded** bytes |

The [wire tests](../../tests/stdlib/encoding/base32/cases.lyr) check
each sign against the same 20 bytes, every final group length, binary
data, malformed spellings and the state of a destination after failure.
