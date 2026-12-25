# Helpers that the tools repeat

Until a tool could import a module, each one carried its own copy of the same
small helpers. About 900 functions of this repository still do what one of the
modules below does once. This page says which module takes over which helper
and [how to move a tool](#move-a-tool-to-the-modules). A row leaves the page
when its last copy is gone.

| What the helper does | Copies | Files | Usual names | Module |
| --- | --- | --- | --- | --- |
| Find the end of a word, a line or a run of bytes | 155 | 89 | `word_end`, `line_end`, `name_stop`, `skip` | `text.scan` |
| Load or store a word as bytes | 112 | 72 | `word`, `half`, `load`, `store`, `save` | `encoding.little`, `encoding.big` |
| Copy a text or a part of it, join two texts | 115 | 86 | `copy`, `copy_into`, `copy_text`, `copy_name` | `text.copy` |
| Write a text or a part of it to the output | 92 | 84 | `emit`, `send`, `write_bytes`, `emit_text` | `io.print` |
| Compare two texts, or a text with the start of another | 86 | 72 | `same`, `starts`, `same_bytes`, `matches_at` | `cmp`, `text.find` |
| Read a decimal number | 70 | 67 | `number`, `digits`, `decimal_at` | `num.digits` |
| Read the input into a region | 54 | 53 | `ingest`, `read_input`, `collect` | `io.input` |
| Fill a region with one byte | 52 | 49 | `fill`, `spaces`, `clear_range` | `text.copy` |
| Tell letters, digits and names apart | 48 | 38 | `name_byte`, `letter`, `lowercase` | `text.ascii` |
| Write a decimal number to the output | 52 | 50 | `decimal`, `emit_decimal`, `print_num` | `io.print` |
| Spell a decimal number in a region | 22 | 22 | `decimal`, `put_decimal`, `digits` | `num.digits` |
| Spell or read a hexadecimal digit | 20 | 20 | `hex_digit`, `hex`, `print_hex` | `num.digits` |
| Find the line and the column of an index, or where a line starts | 13 | 13 | `coordinate`, `position`, `line_start`, `advance` | `text.lines` |
| Take the larger or the smaller of two words | 12 | 11 | `larger`, `smaller`, `min` | `cmp` |
| Double a word, or halve it, some number of times | 12 | 10 | `two_to`, `editor_bit`, `bits_of` | `num.bits` |

Thirteen test programs also look for the values in a line of JSON with
functions of their own, such as `string_field`, `text_field` and `quote_end`.
[`encoding.json`](encoding/README.md#json) reads the lines of such a file, and
a line that is no JSON is an error there instead of a wrong answer.

The [formatter](../fmt/), the [linter](../lint/), the
[documentation tool](../docs/), the [suite expander](../test/suite.lyr), the
[line documents](../document/), the router of the
[language server](../lsp/README.md#bootstrap-interface), the
[locator of the playground](../playground/locate.lyr), the
[solver](../../tono/) and the [reference models](../../tests/README.md#coverage)
use the modules, and about 100 of their helpers are gone. Those that stay do more
than the library function, or stop a scan at a place that only the tool knows.

A few helpers have one definition that many programs join, and become
modules without a second copy to remove: `append_bytes` and `equal_prefix`
of `lyren/build/native/host.lyr`, and `under`, `append`, `cat` and `slice` of
`.x/native_host.lyr`, which work on text records of the build driver.

## Move a tool to the modules

1. Import by name at the top of each file, as `let env.std.text.scan`. In
   the `.config.lyr` of the tool, name each module with `external` and list it
   in the `deps` of the target, in the order of the imports. Both `lyren build`
   and [join.sh](../../.x/join.sh) then join the unit in the same order, and a
   [replay](../.x/tests/build/README.md#observations) checks that their images
   are equal. A script that runs with `lyren exec` and the rule of a lint task
   need no target, since lyren [follows their
   imports](../build/packages.md#one-file).
2. A suite that compiles the tool by its path needs the modules too. Use
   `compile_program` of the
   [native harness](../../tests/compiler/native/bootstrap.lyr) for a tool of
   one file, and `join_unit` for a list of files.
3. Do not compare with a literal in a loop over the input. A literal takes
   space in the arena each time it is evaluated, so
   `find.is_at "with" text at` for each byte of a large input uses the arena
   up. Compare the byte, or four bytes with `little.load`.
4. Run the old and the new tool on every source of the tree and on random
   text, and compare what they print. The library checks the end of a text
   and most copies did not. That costs about 5% more bytes in the image of a
   small tool.

## How this was counted

On 2026-12-24 at `dd272b09`, over every tracked source except fixtures,
example programs and the pinned archives. The table is that count without the
copies that have gone since. A script sorted the functions of
at most 170 tokens by the shape of their body, such as a loop that puts what
it gets. So the numbers are close, not exact: of 40 functions picked at
random and read, 5 did something else or more than their row says. The 176
scans leave out 103 further loops over bytes that return a sum, a hash or an
answer instead of an index.
