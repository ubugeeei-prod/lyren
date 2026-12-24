# Native document replay

The Linux bootstrap job runs [runner.lyr](runner.lyr) with the staged workspace
tools. It reuses a single executable slot across seven programs. Each run
gets a fresh arena. The [library guide](../../../lyren/document/)
describes the snapshot API and Unicode limitations.

To reproduce on Apple silicon, use the [Darwin compiler and lowerer](../../../lyren/compiler/backends/native/darwin_arm64.md).
Concatenate the six library sources in the order given in the guide.
Append the inputs below, compile each unit and link a separate executable.
In this table, runtime means [test_runtime.lyr](../../../lyren/test/test_runtime.lyr)
and model means [model.lyr](../../../lyren/test/model.lyr).

| Program | Additional sources in order | Standard input |
| --- | --- | --- |
| Matrix | runtime, compare.lyr, matrix.lyr | Empty |
| Ranges | runtime, compare.lyr, ranges.lyr | One byte per run, `e` or `r` |
| Formatted ranges | runtime, compare.lyr, formats.lyr | Empty |
| Direct cases | runtime, checks.lyr, cases.lyr | Empty |
| Recorded lines | model, runtime, checks.lyr, lines.lyr | lines.jsonl |
| Limits | runtime, checks.lyr, compare.lyr, limits.lyr | One byte per run, `c`, `d`, `e`, `l`, `p` or `s` |
| Formatter | filter.lyr | UTF-8 document |

Each invocation must exit zero. A suite comparison failure prints a diagnostic
and traps. The runner then builds the [next-dialect syntax tests](../syntax/)
from the same slot. The matrix uses the five inputs and eight insertions in
[matrix.lyr](matrix.lyr). The counts are pinned per input.

| Fixture | UTF-16 units | Valid boundaries | Edits |
| --- | ---: | ---: | ---: |
| Arithmetic | 24 | 25 | 200 |
| Greek name, emoji and CRLF | 21 | 20 | 160 |
| Unterminated string | 27 | 28 | 224 |
| Comment and array | 24 | 25 | 200 |
| Decomposed accent | 18 | 19 | 152 |
| Total | 114 | 117 | 936 |

The second fixture rejects offsets 10 and 13. All 117 other boundaries
receive eight insertions each. The harness checks token reconstruction
against the original prefix, insertion and suffix using independently
calculated byte offsets. A fresh parse checks text, version, line spans,
tokens, bindings and ordered holes. Each result also gets a formatter
fixed-point check and an inverse edit. The formatter reads only what the
fresh-parse comparison covers, so a result it leaves unchanged is already
a fixed point. Only the 681 changed results are parsed and formatted again,
which keeps the matrix within the backend's fuel with some room to spare.

Line identities are checked by scanning every old line, not the hash table.
A line wholly before or after the change must keep the ID found at its old
offset. Any other line must have a fresh ID or one from an old line with the
same bytes. No two lines of the result may share an ID.

The ranges program also checks the adoption order with the same scans. A
line was replaced when it overlaps the change. Among replaced lines with
the same bytes, a later one may only adopt a later old line. Once one is
fresh, every later one is fresh, and a fresh one leaves no replaced old line
with its bytes unadopted. The last rule holds only within the library's
adoption limit, which no fixture here reaches.

* [cases.lyr](cases.lyr) has fourteen groups covering the prototype assertions,
  the [hover range](../lsp/facts.lyr), editor line addresses, stale and
  invalid edits, nine malformed UTF-8 inputs on open and edit, version
  overflow, duplicate lines, no-op edits, alias rejection, reloads, binding
  keys, recovery and conservative formatting. One group pairs failures so
  that each adjacent pair in the documented order is decided, then checks
  that the live revision kept its text, version and positions. Adoption order has its own
  group. Equal replaced lines must keep their IDs in order, including blank
  lines around a reloaded block and two kinds that share a hash bucket.
  Another group reloads texts that differ only in a CR or an LF of a line
  break, which no edit can address.
* [lines.lyr](lines.lyr) uses the existing model reader to check 16 explicit
  [records](lines.jsonl). Changing a token boundary, formatted byte, hole
  label or record count should fail.
* [limits.lyr](limits.lyr) uses separate processes to stay within the Mac
  backend's instruction budget. Mode `d` exercises 65,535 pending closers,
  `l` exercises 4,096 lines and overflow recovery, and `s` alternates
  4,096 edits between two small slots and checks collisions and ID overflow.
  After the line and ID overflows, the destination must read as an empty
  revision at version 4294967295 that no edit can start from.
  Mode `e` replaces 512, 1,024, 2,048 and 4,096 empty lines with the same
  text. Every ID must stay on its line, and `adoption_cost` must equal the
  hand-derived `5 * m - 2`. Before ordered adoption, 256 lines exhausted the
  backend's fuel.
  Mode `c` derives 2,000 distinct lines `abcd` that share one bucket from
  the line hash, then reloads them with a new first and last byte. The cost
  must pass the documented limit, four units per byte of both texts, by at
  most one visit and one 5-byte comparison. The result must equal a fresh
  parse. Early lines keep their IDs, later ones get fresh ascending IDs.
  Without the limit, this run exhausted the backend's fuel.
  Mode `p` pastes 500,000 valid bytes into a 16-byte slot 64 times. Each
  edit must fail as `full_snapshot` and leave the text alone. When edit
  validated the UTF-8 first, each rejection read all 500,000 bytes, and the
  run exhausted the fuel.

## Range replacements

In mode `e`, [ranges.lyr](ranges.lyr) tries every start and end offset from
zero through one past EOF with six replacements. A slot has one hash bucket
per line of capacity. The edited or reloaded slot holds 13 lines and the
others 8, so lookups always cross bucket tables of different sizes. A
lookup that used the wrong slot's bucket count passed when all slots had 8. Reversed ranges, split
scalars, split CRLF pairs and offsets outside the text are attempted as
well. An oracle walks each text from its first byte, without the line index,
to predict the edit status and every line, character and byte offset. Each
accepted edit must match those positions, the spliced bytes, a fresh parse
and the line identity and order rules above.

A second walk maps every editor line and character back with `offset_at`.
One character past each line's content, the line after the last and the
middle of each surrogate pair must be rejected. Every fixture checks this
before editing. The first three also check each accepted edit. The ASCII
bindings fixture skips that step to stay within the instruction budget.

| Fixture | UTF-16 units | Valid offsets | Accepted edits |
| --- | ---: | ---: | ---: |
| LF, CRLF and a lone CR | 7 | 7 | 168 |
| Emoji, CRLF and Han | 5 | 4 | 60 |
| CR before CRLF and LF | 4 | 4 | 60 |
| Two broken bindings | 16 | 16 | 816 |
| Total | 32 | 31 | 1,104 |

Every accepted edit is then reversed. A replacement can pair a CR with an
LF on either side, as when `\r` replaces `a\r\nb\rc` in the first fixture
and leaves `\r\n`. The inverse would need an offset inside that new CRLF,
so the harness expects `split_crlf` there instead. Each of these 17
rejections must leave the edited revision at version 1 and the scratch
slot holding the fresh parse it had, with the same tree.

Mode `r` reloads instead. It replaces every byte range between two scalar
boundaries with the same six texts. The boundaries include the gap inside
each CRLF, so a reload can split a line break that no edit can reach.
A fifth text, `x\r\nx\nx\r\nx\n\n`, repeats lines with both breaks. Each
fixture also reloads with a new first and last byte, which replaces every
line. The oracle derives the replaced range from the two texts as the bytes
between their longest shared prefix and the longest shared suffix that
leaves the prefix alone. Each reload must give the spliced text, the new
version, the same tree as a fresh parse and the identity and order rules
above for that range. Before ordered adoption, the framed reload of the
fifth text failed the order rule.

| Fixture | Boundaries | Reloads |
| --- | ---: | ---: |
| LF, CRLF and a lone CR | 8 | 216 |
| Emoji, CRLF and Han | 5 | 90 |
| CR before CRLF and LF | 5 | 90 |
| Two broken bindings | 17 | 918 |
| Equal lines with both breaks | 12 | 468 |
| Total | 47 | 1,782 |

## Formatter replay

The [formatter probe](filter.lyr) accepts up to 65,535 bytes and 24,576
lines. Invalid UTF-8 and capacity overflow must fail with empty stdout.
The runner checks all five existing [layout outputs](../tooling/layout/)
byte for byte and formats two assignments around a broken line.
The separate S0 layout tests still check the original input/output pairs.

[formats.lyr](formats.lyr) formats the result of every accepted range edit
in three more fixtures. Six replacements can complete or break a binding,
and add a block comment opener or triple quote. A text with either
protector must come back unchanged. Each output must have as many lines,
and must format to itself again. Every changed line must be a hole-free
`let` line. Between the bytes it shares with its input at both ends, both
versions may hold only spaces, tabs and the same number of `=`. Comments,
strings, values and broken lines therefore survive byte for byte.

| Fixture | Accepted edits | Formatted |
| --- | ---: | ---: |
| `let a=1//x` with CRLF | 468 | 56 |
| `let b =(`, a lone CR and `c` | 396 | 3 |
| A quoted `=` and a comment `//d=1` | 816 | 9 |
