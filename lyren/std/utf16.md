# UTF-16 files and packets

[Bytes as texts](encoding.md) · [Source](encoding/utf16.lyr) ·
[Units and positions](text.md#units-of-utf-16)

Use `env.std.encoding.utf16` for bytes on disk or on a wire. Its byte
order is the one from [binary](encoding.md#numbers-in-bytes).
Use `env.std.text.utf16` for positions in text or individual code units.

## A file with a byte order mark

The [spreadsheet example](../../tests/stdlib/encoding/utf16/sheet.lyr)
reads a tab-separated file, swaps its columns and writes it back. It uses
`csv.tab` so that the tab inside the quoted name stays part of the name.
The original order travels with the decoded text.

```lyren part
let (order, text) := utf16.decode_file input;
let table   := csv.rows csv.tab (string.view text);
let swapped := list.map swap table;
let output  := csv.encode csv.tab swapped;
let file    := utf16.encode_file order (string.view output);
```

`decode_file` reads `ff fe` as little endian and `fe ff` as big endian.
It removes exactly that pair of bytes. A second U+FEFF is part of the
text. A file containing only the mark gives an empty string.
`encode_file` writes one mark followed by the text, even when the first
character of the text is U+FEFF.

## A packet with a known order

| Operation | Result |
| --- | --- |
| `decode order data` | The text of the entire slice, including any initial U+FEFF |
| `read order at data` | One scalar and the next byte offset, two or four bytes later |
| `encode order text` | A fresh byte vec with no extra mark |
| `write order text out` | Appends the same bytes to a vec |

For example, `utf16.read binary.big 1` on `11 83 36 3c d8 75 df`
reads 茶 and returns `(33590, 3)`. At offset 3 the order changes.
`utf16.read binary.little 3` gives `(127861, 7)` for 🍵.

## Recovering text

`decode_lossy order data` and `decode_file_lossy data` return the same
results as the strict decoders on well-formed input. Each unmatched
surrogate becomes one U+FFFD. A high surrogate followed by another high
and a low gives one replacement and a valid pair. The second high still
starts its own character.

Both decoders require whole units. An odd trailing byte gives `short_unit`.
The file decoder still requires a mark and returns the detected order
alongside the text. See [recovery cases](../../tests/stdlib/encoding/utf16/lossy.lyr)
and [the framing rule](../.x/spec/49-unicode.md#decoding-and-recovery).

## Streaming UTF-16

[`env.std.encoding.utf16.stream`](encoding/utf16/stream.lyr) accepts
short-lived byte slices. Use `stream.start stream.strict binary.little`
for a packet with a known order or `stream.file stream.lossy` for a file
with a required mark. Both constructors support both modes. The decoder
retains at most one byte and a high surrogate, so the mark, either
unit of a pair or an individual unit can span chunks.

Call `stream.pull state chunk` until it needs input or the caller stops.

| Result | Action |
| --- | --- |
| `more next` | The entire chunk was accepted. Supply the next chunk with state `next` |
| `scalar (code, used, next)` | Emit the scalar, including a literal U+FFFD |
| `replaced (used, next)` | Emit U+FFFD for one unmatched surrogate |

After either output, resume with `next` and the suffix starting at byte
`used` of this chunk. For example, a lossy big-endian decoder given
`d8 00 00` then `41` returns `more`, then `replaced` with zero bytes used.
The high surrogate has been resolved and the first byte of the next
unit is still buffered. Reusing `41` with the new state yields U+0041.
`stream.position` gives the first undecided byte, 0, 2 and 4 in this
example. All offsets count from the start of the stream, including a mark.

At EOF call `stream.close` once. It gives `none` or, for a pending high
surrogate in lossy mode, `some 65533`. An empty chunk does not end the
stream. Catch `stream.problem` from either operation. `bad (offset, flaw)`
identifies the first error and `too_long` prevents the byte count from
wrapping past the `u64` limit. The decoder allocates nothing.
See the [split and retry examples](../../tests/stdlib/encoding/utf16/stream.lyr).

## Failures

Catch `utf16.problem` for invalid input. Its `at` counts bytes from zero
in the original slice, including the file mark. Use `utf16.explain` on
`what` for the reason.

| Reason | Where |
| --- | --- |
| `no_mark` | Byte zero of a file without a complete mark |
| `short_unit` | The first byte of an incomplete unit, or the requested offset for a read past the end |
| `high_alone` | A high surrogate without a complete low surrogate after it |
| `low_alone` | A low surrogate without a preceding high surrogate |

Whole-input decoders and writers can also fail with `oom`. The single
scalar operation `read` needs no storage. After a failed `write` the vec
retains its original length and contents, even when the last unit
would only partly fit.

The [replay](../../tests/stdlib/encoding/utf16/transcript.txt) includes
a [check of all 1,112,064 scalars](../../tests/stdlib/encoding/utf16/every.lyr).
It builds big-endian pages from the surrogate formula, checks the scalar
sequence and verifies every byte in both orders. On a mismatch it returns
the start of the first failing page plus one instead of the count.

## Converting ASCII runs

[Both directions](encoding/utf16.lyr) cap each batch at the next growth
boundary of the destination or 256 bytes of scratch space, whichever
comes first. [The encoder](encoding/utf16/ascii.lyr) interleaves 16 bytes
with zeros. A lane mask gives the first non-ASCII byte. Only the prefix
before it is appended. After a multibyte character the next ASCII run
can use the same loop.

The decoder checks two vectors for any bit outside the seven ASCII bits
of each unit. A shuffle extracts the 16 even or odd bytes according to
the order. A mixed block or short tail falls back to groups of four,
then individual scalars, preserving error offsets. See the
[lane checks](../../tests/stdlib/encoding/utf16/blocks.lyr) and
[paired measurements](../../.x/bench/utf-transcode.md).

### Earlier four-unit decoder

To measure, read a UTF-16 version of a file once without a mark,
call `decode` with the given byte order repeatedly, then write the
last result as UTF-8 and compare it with the original bytes. On an
M2 Max, release builds based on `f1b6a59584` gave these median paired
changes to elapsed time over 31 alternating pairs after two warm-up
pairs, including startup and I/O.

| Source | Decodes per process | Little endian | Big endian |
| --- | ---: | ---: | ---: |
| lyren/syntax/lexer.lyr | 74 | −8.0% | −7.3% |
| lyren/std/text.lyr | 58 | −7.2% | −7.0% |
| lyren/std/num/f64_bytes.lyr | 50 | −6.9% | −7.4% |
| lyren/std/README.md | 128 | −7.7% | −5.0% |

Retired instructions fell 28–33% on these files. The Japanese and
emoji control took 0.7–1.7% longer. Median peak footprint stayed the
same. These are repeated conversions on this machine.
