# Native line documents

The editor fragment recognizes one `let name = value` declaration per line.
See the [native runs](../../../tests/compiler/document/README.md) for the Mac
build, input fixtures and Linux binding order. The library needs no host calls.
Concatenate these files in order, followed by one consumer with `main`.

1. [lyren/std/utf8.lr](../../std/utf8.lr)
2. [snapshot.lr](snapshot.lr)
3. [tokens.lr](tokens.lr)
4. [recovery.lr](recovery.lr)
5. [document.lr](document.lr)
6. [format.lr](format.lr)

## Ownership and edits

Keep one slot for each revision that readers can still observe. Use a distinct
scratch slot for the next revision. This example keeps the broken text in
`old` and publishes a repaired revision only after a successful edit.

```lr
// lint: width=88
let main :=
  | (_ : u32) -> (
    let old := new_snapshot (128, 8);
    let next := new_snapshot (128, 8);
    let opened := document (old, "let x=(1+\r\nlet y=2", 0);
    match opened with
      | 0 -> match edit (old, next, 0, 9, 9, "2)") with
        | 0 -> write (48 + (version next))
        | _ -> write 256
      | _ -> write 256
  )
```

The example writes `1`. The following calls return `accepted` (zero) on success.
Use the status names in [snapshot.lr](snapshot.lr) to distinguish failures.

* `document (dst, text, number)` validates and copies UTF-8 into a fresh
  lineage. Pass zero for the default version.
* `reload (old, dst, text, number)` does the same with the previous line
  index as a reuse source. The caller chooses the version, as for the
  prototype's optional previous document. The bytes between the longest
  shared prefix and suffix count as the replaced range.
* `edit (old, dst, number, start, end, replacement)` checks the base version
  and both absolute UTF-16 offsets. It replaces the half-open range and
  increments the version once, including on a no-op. A stale version, reversed
  range, invalid endpoint, malformed replacement, capacity failure, aliased
  slot or counter overflow leaves the live revision intact. Discard the
  scratch result on failure. It may contain a partial index.
  A replacement can pair a CR with an adjacent LF. Its inverse range would
  then split that CRLF and is rejected, so undo by keeping the old slot.

Use only slots created by `new_snapshot (byte_capacity, line_capacity)`.
Treat their buffers as read-only while published. Never pass a destination
buffer as input. Keep counters and coordinates in the u32 domain. Check
negative, fractional and out-of-domain protocol numbers before conversion.

## Reading a revision

* `position (doc, offset)` returns `(status, line, character, byte)`.
  Use the last three fields only on success. All coordinates are zero-based.
  A binary search finds the line and a scalar scan maps its UTF-16 column
  to a UTF-8 byte offset. Surrogate interiors and the gap inside CRLF are
  invalid. A trailing newline puts EOF at column zero on the next editor line.
* `offset_at (doc, line, character)` returns `(status, offset)`, the absolute
  UTF-16 offset that `edit` takes for an editor line and character. A line's
  content excludes its terminator. The character may reach the end of that
  content but not pass it, so the CRLF gap has no address. Past the content
  or the last line the status is `outside_text`, and inside a surrogate pair
  it is `split_scalar`. Use the offset only on success.
* `byte_count doc`, `unit_count doc` and `line_count doc` describe the
  occupied prefix. `text_copy doc` returns that exact prefix. The raw
  `source doc` buffer also contains unused capacity.
* Visit lines from zero up to, excluding, `line_count doc`. Each raw span
  runs from `byte_start (doc, line)` to `byte_start (doc, line + 1)` and
  includes its original terminator. The final offset pair denotes EOF.
  There is no empty node after a final LF, CR or CRLF.
* Starting at the first byte of a line, walk `token_end (doc, at, end)`
  until the line ends. At each start, `get (marks doc, at)` gives the token
  kind. Interior bytes have a zero mark. Trivia and unknown scalars survive.
* `facts (doc, line)` returns `(at, name_length, hole_count)`. Read that
  many bytes starting at `at` in `bindings doc` and `holes doc` respectively.
  Skip empty names. Each hole occupies one byte of metadata, zero bytes of
  source. `hole_label` maps it to the expected text. Preserve the line
  number and sequence order when collecting holes. Read `version doc` once
  for the complete result.
* `format doc` returns fresh UTF-8. Only plain ASCII assignments with no
  holes can change. Triple quotes and block comment openers protect the
  entire document. The separate [S0 layout pass](../layout.lr) handles
  typed clauses and sums.

## Cost and limits

A slot reserves `15 + 4 * byte_capacity + 16 * line_capacity` arena bytes.
Choose capacities at most 65,535 that fit together in the seed's 983,040-byte
allocation area. For example, two 65,535-byte, 4,096-line slots use 655,382
bytes. Opening, reloading and editing reuse this space. Allow additional
arena space for inputs, string literals, copies and formatted output.
The seed never frees allocations. Formatting measures before allocating
its exact result, which can exceed the input limit.

Each edit copies text, clears the destination buckets and rescans line
boundaries. A line wholly before or after the replaced range keeps its bytes
and terminator, so it reuses the old line in the same place without a
comparison and keeps its `line_id`. That holds for duplicates too, and for
a no-op edit every ID survives. Each other line may adopt an equal old line
from the replaced range, which is how a reload keeps a moved line's ID.
A hash narrows that search, then a full byte comparison protects against
collisions. The last equal line is adopted first and each old ID at most
once, so no two lines of a revision share an ID. Only lines without a match
are tokenized and parsed. A reuse copies marks, binding bytes and ordered
holes. IDs are local to a linear revision history. Many equal or colliding
lines inside one replaced range can make lookup quadratic.

Replacing one character in the middle of a 4,096-line, 40,960-byte document
took about 88 ms per edit on Apple silicon, against 118 to 128 ms before
lines outside the edit skipped the comparison. Opening it took about 240 ms.

UTF-8 validation and position conversion work across the scalar range.
Identifier recognition covers ASCII and selected Latin, Greek, Cyrillic,
Japanese, Han, Hangul and Deseret ranges plus combining marks. Lookup keys
compose common Latin-1 accents. Full Unicode ID_Start, ID_Continue and NFC
tables remain missing. A declaration outside these ranges can produce
different tokens or facts from the prototype. Multiline recovery, typed
syntax and protocol integration are outside this line fragment.
