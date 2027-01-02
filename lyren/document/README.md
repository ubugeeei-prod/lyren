# Native line documents

Keep this small grammar as a **test fixture for incremental edits**.
A line holds one `let name = value` declaration. This lets a test change
one line and check precisely which identities, offsets and bindings the
next revision reuses. The [suite](spec.lyr) also checks that the old
revision stays readable after a repair. The [replay driver](../../.x/replay.lyr)
uses the [matrix](tests/matrix.lyr) to compare runs of the native tools.

For a Lyren source file, use the [syntax trees](../syntax/README.md) and
the [language server](../lsp/README.md). The line grammar cannot decide
whether a program is valid. Keep new language syntax and editor diagnostics
in those tools so that the test fixture stays small and independent.

See the [native runs](tests/README.md) for the Mac build, input fixtures and
Linux binding order. The library needs no host calls.

Each file is a module that imports what it takes from the others and from the
[standard library](../std/README.md). They stand here in the order of their
imports.

1. [scan/scan.lyr](scan/scan.lyr) reads validated UTF-8, counts UTF-16 units
   and identifies tokens in a borrowed slice.
2. [snapshot.lyr](snapshot.lyr)
3. [tokens.lyr](tokens.lyr)
4. [recovery.lyr](recovery.lyr)
5. [document.lyr](document.lyr)
6. [format.lyr](format.lyr)

A program that imports them needs no list: `bash .x/join.sh` with the path of the
program prints the whole unit.

## Package

[.config.lyr](.config.lyr) declares a typed package with one library for each
of these files. A build joins every library after its dependencies.

| Library | Depends on | Public functions |
| --- | --- | --- |
| `scalar` | | Package-private scanner |
| `snapshot` | scalar | `slot` and the 15 readers below |
| `tokens` | scalar, snapshot | `token_end` |
| `recovery` | scalar, snapshot | `hole_label` |
| `document` | scalar, snapshot, tokens, recovery | `open`, `reload`, `edit` |
| `format` | scalar, snapshot, recovery | `format` |

The table shows dependencies within this package. The scanner uses
[Lyren](scan/.config.lyr) and returns a mark and the next byte offset.
Recovery owns the writes to the mark buffer. This keeps the source loan
and the mutable destination separate at the
[module boundary](../modules/README.md#the-border).

The readers of `snapshot` are `position`, `offset_at`, `byte_count`,
`unit_count`, `line_count`, `text_copy`, `source`, `byte_start`, `marks`,
`facts`, `bindings`, `holes`, `version`, `line_id` and `adoption_cost`.
The type `revision` and the names of the statuses are public too. Every other
name stays in this package, and naming one of them from another package fails
with E26. `document` passes on the public names of snapshot, tokens and
recovery, so a consumer opens, edits and reads documents through
`//document:document` alone and adds `//document:format` to format them.

The [suite](spec.lyr) checks the contracts below through these functions.
Run it with `lyr test //document:spec`.

## Ownership and edits

Keep one slot for each revision that readers can still observe. Use a distinct
scratch slot for the next revision. This example keeps the broken text in
`old` and publishes a repaired revision only after a successful edit.

```lyren
let env.core.num.(u32)
let env.deps.document
let env.deps.document.(accepted)
let env.s0.io.(write)

let main : u32 -> u32 :=
  | _ -> (
    let old    := document.slot 128 8;
    let next   := document.slot 128 8;
    let opened := document.open (old, "let x=(1+\r\nlet y=2", 0);
    let status := match opened with
      | _ when opened = accepted -> document.edit old next 0 9 9 "2)"
      | _                        -> opened;
    match status with
      | _ when status = accepted -> write (48 + (document.version next))
      | _                        -> write 256
  )
```

The example writes `1`. The following calls return `accepted` (zero) on success.
Use the status names in [snapshot.lyr](snapshot.lyr) to distinguish failures.

* `open (dst, text, number)` validates and copies UTF-8 into a fresh
  lineage. Pass zero for the default version.
* `reload old dst text number` does the same with the previous line
  index as a reuse source. The caller chooses the version, as for the
  prototype's optional previous document. The bytes between the longest
  shared prefix and suffix count as the replaced range. That range can
  split a CRLF, as when `a\r\n` becomes `a\n`, which no edit can address.
  The line whose break changed gets a fresh ID.
* `edit old dst number start end replacement` checks the base version
  and both absolute UTF-16 offsets. It replaces the half-open range and
  increments the version once, including on a no-op. A stale version, reversed
  range, invalid endpoint, malformed replacement, capacity failure, aliased
  slot or counter overflow leaves the live revision intact. Never use the
  scratch slot after a failure. The next item says what it holds.
  A replacement can pair a CR with an adjacent LF. Its inverse range would
  then split that CRLF and is rejected, so undo by keeping the old slot.
* When several checks fail, `edit` reports the first in this order. The
  version can be stale or exhausted, the range reversed or the slot
  aliased. Then come the start offset, the end offset, the byte capacity
  and finally the replacement's UTF-8. `reload` and `open` check the
  slot, then the byte capacity, then UTF-8. Each entry therefore rejects
  oversized input before it reads the new bytes. Until these checks pass,
  the destination keeps its contents. The line capacity and the ID space are
  checked while the index is built. From the start of the build until it
  succeeds, the destination reads as an empty revision at version
  4294967295 with no adoption cost, from which every edit fails. A build
  that stops on either limit leaves it so, never as new rows under an old
  line count.

Use only slots created by `slot byte_capacity line_capacity`.
Treat their buffers as read-only while published. Never pass a destination
buffer as input. Keep counters and coordinates in the u32 domain. Check
negative, fractional and out-of-domain protocol numbers before conversion.

## Reading a revision

* `position (doc, offset)` returns `(status, line, character, byte)`.
  Use the last three fields only on success. All coordinates are zero-based.
  A binary search finds the line and a scalar scan maps its UTF-16 column
  to a UTF-8 byte offset. Surrogate interiors and the gap inside CRLF are
  invalid. A trailing newline puts EOF at column zero on the next editor line.
* `offset_at doc line character` returns `(status, offset)`, the absolute
  UTF-16 offset that `edit` takes for an editor line and character. A line's
  content excludes its terminator. The character may reach the end of that
  content but not pass it, so the CRLF gap has no address. Past the content
  or the last line the status is `outside_text`, and inside a surrogate pair
  it is `split_scalar`. Use the offset only on success.
* `byte_count doc`, `unit_count doc` and `line_count doc` describe the
  occupied prefix. `text_copy doc` returns that exact prefix. The raw
  `source doc` buffer also contains unused capacity.
* Visit lines from zero up to, excluding, `line_count doc`. Each raw span
  runs from `byte_start doc line` to `byte_start doc (line + 1)` and
  includes its original terminator. The final offset pair denotes EOF.
  There is no empty node after a final LF, CR or CRLF.
* Starting at the first byte of a line, walk `token_end doc at end`
  until the line ends. At each start, `get (marks doc, at)` gives the token
  kind. Interior bytes have a zero mark. Trivia and unknown scalars survive.
* `facts doc line` returns `(at, name_length, hole_count)`. Read that
  many bytes starting at `at` in `bindings doc` and `holes doc` respectively.
  Skip empty names. Each hole occupies one byte of metadata, zero bytes of
  source. `hole_label` maps it to the expected text. Preserve the line
  number and sequence order when collecting holes. Read `version doc` once
  for the complete result.
* `format doc` returns fresh UTF-8. Only plain ASCII assignments with no
  holes can change. Triple quotes and block comment openers protect the
  entire document. The separate [S0 layout pass](../fmt/fmt.lyr) handles
  typed clauses and sums.

## Cost and limits

A slot reserves `19 + 4 * byte_capacity + 20 * line_capacity` arena bytes.
The [index layout](snapshot.lyr) accounts for the 15-byte header, 4-byte
EOF record and, per line, an 18-byte row and a 2-byte bucket head.
The other four buffers hold text, token marks, holes and binding bytes.

Choose capacities at most 65,535 that fit together in the seed's 983,040-byte
allocation area. For example, two 65,535-byte, 4,096-line slots use 688,158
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
collisions. The k-th replaced line with some bytes adopts the k-th replaced
old line with the same bytes. Equal lines therefore keep their order, and no
two lines of a revision share an ID. A reload that changes only the first
and last of the lines `a`, blank, `b`, blank and `c` keeps both blank lines'
IDs in place. Only lines without a match are tokenized and parsed. A reuse
copies marks, binding bytes and ordered holes. IDs are local to a linear
revision history.

Each bucket links its lines in both directions, and each row records the
old line it reuses. The first replaced line of its kind walks down its old
bucket, past any lines after the replaced range, to the earliest replaced
line, then up to the first equal one. Each later equal line continues after
the old line that its predecessor adopted, so m equal replaced lines cost
O(m) visits in total. `adoption_cost doc` reports the units that the
build of a revision spent, one per visited line and one per compared byte.
[Mode e of the limits test](tests/limits.lyr) checks
that replacing m empty lines with themselves costs exactly `5 * m - 2` units
for m from 512 to 4,096.

A line of another kind in the same bucket costs one visit for each search
that passes it, so many distinct lines that share a bucket would make
lookup quadratic. Such lines are easy to construct, because the hash is
public. A build therefore spends at most four units per byte of the old
and the new text on adoption. Once a walk finds the cost past that limit,
it gives up, and every later replaced line is tokenized and parsed afresh.
The result still equals a fresh parse, and its IDs stay unique, but fewer
lines keep theirs. The last step can pass the limit by one visit and one
line's bytes. Replacing m blank lines, where each unit covers the least
text, costs `5 * m - 2` of the `8 * m` allowed. Mode c reloads 2,000
distinct lines that share one bucket.

On Apple silicon with the native C0 build and the seed lowerer, opening
4,096 distinct 10-byte lines `let aaa=0` through `let gbn=0` took about
0.18 s, including process start. Replacing the value on line 2,048 took
about 70 ms per edit, alternating between two 40,960-byte slots. Of that,
copying the text takes about 10 ms and finding line boundaries about 13 ms.
The rest is spent per line. Passing a revision to a function copies all
six of its buffers. The per-line steps therefore unpack it once in their
pattern, and the tokenizer, recovery and formatter checks take only the
buffers they use. That brought the edit down from 86 ms and the open from
0.28 s. Formatting that document takes about 94 ms, down from 128 ms. Replacing all 4,095 lines of a
document of empty lines with the same text took 0.16 s for the whole
process. The previous adoption rule exhausted the backend's fuel at 256
such lines. Without the limit, reloading 500 distinct colliding 5-byte
lines exhausted it too. With the limit, that took 0.06 s, and 3,000 such
lines took 0.39 s.

UTF-8 validation and position conversion work across the scalar range.
Identifier recognition covers ASCII and selected Latin, Greek, Cyrillic,
Japanese, Han, Hangul and Deseret ranges plus combining marks. Lookup keys
compose common Latin-1 accents. Full Unicode ID_Start, ID_Continue and NFC
tables remain missing. A declaration outside these ranges can produce
different tokens or facts from the prototype. Multiline recovery, typed
syntax and protocol integration are outside this line fragment.
