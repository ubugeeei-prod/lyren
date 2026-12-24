# Helpers that the tools repeat

A tool is built from a few joined sources, so each one carries its own copy
of the same small helpers. About 980 functions of this repository do what
one of the modules below will do once. This page says which module takes
over which helper. A row leaves the page when its last copy is gone.

| What the helper does | Copies | Files | Usual names | Module |
| --- | --- | --- | --- | --- |
| Find the end of a word, a line or a run of bytes | 176 | 92 | `word_end`, `line_end`, `name_stop`, `skip` | `text.find` |
| Load or store a word as bytes | 123 | 78 | `word`, `half`, `load`, `store`, `save` | `encoding.little`, `encoding.big` |
| Copy a text or a part of it, join two texts | 118 | 89 | `copy`, `copy_into`, `copy_text`, `copy_name` | `text.copy` |
| Write a text or a part of it to the output | 98 | 90 | `emit`, `send`, `write_bytes`, `emit_text` | `io.print` |
| Compare two texts, or a text with the start of another | 95 | 79 | `same`, `starts`, `same_bytes`, `matches_at` | `cmp`, `text.find` |
| Read a decimal number | 73 | 70 | `number`, `digits`, `decimal_at` | `num.digits` |
| Read the input into a region | 58 | 56 | `ingest`, `read_input`, `collect` | `io.input` |
| Fill a region with one byte | 56 | 53 | `fill`, `spaces`, `clear_range` | `text.copy` |
| Tell letters, digits and names apart | 56 | 44 | `name_byte`, `letter`, `lowercase` | `text.ascii` |
| Write a decimal number to the output | 56 | 54 | `decimal`, `emit_decimal`, `print_num` | `io.print` |
| Spell a decimal number in a region | 22 | 22 | `decimal`, `put_decimal`, `digits` | `num.digits` |
| Spell or read a hexadecimal digit | 21 | 21 | `hex_digit`, `hex`, `print_hex` | `num.digits` |
| Take the larger or the smaller of two words | 17 | 14 | `larger`, `smaller`, `min` | `cmp` |
| Double a word, or halve it, some number of times | 13 | 11 | `two_to`, `bit_at`, `bits_of` | `num.bits` |

The modules exist. The copies go once `lyren build` closes a source as a module,
the ones with the most copies first.

A few helpers have one definition that many programs join, and become
modules without a second copy to remove: `append_bytes` and `equal_prefix`
of `lyren/build/native/host.lyr`, and `under`, `append`, `cat` and `slice` of
`.x/native_host.lyr`, which work on text records of the build driver.

## How this was counted

On 2026-12-24 at `dd272b09`, over every tracked source except fixtures,
example programs and the pinned archives. A script sorted the functions of
at most 170 tokens by the shape of their body, such as a loop that puts what
it gets. So the numbers are close, not exact: of 40 functions picked at
random and read, 5 did something else or more than their row says. The 176
scans leave out 103 further loops over bytes that return a sum, a hash or an
answer instead of an index.
