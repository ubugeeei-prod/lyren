# Bytes as texts

[Standard library modules](modules.md)

These modules encode arbitrary bytes into text-safe formats and decode them back. For XML documents (literal text, quoted attribute values, and references), see [reading and writing XML](xml.md).

## UTF-8 packets and files

Use [`env.std.encoding.utf8`](encoding/utf8.lyr) at a byte boundary. For
counting or splitting an existing text, use [`text.utf8`](text.md#characters).

| Operation | Result |
| --- | --- |
| `decode data` | `ok` with a borrowed `str`, or `err` with the first bad byte offset |
| `decode_file data` | Same, dropping one optional leading `EF BB BF` |
| `decode_lossy data` | An owned `string` with one U+FFFD per malformed maximal subpart |
| `decode_file_lossy data` | Drops one optional signature before recovery |
| `read_lossy at data` | One scalar or damaged span starting at byte `at`, or `done` |
| `encode text` / `encode_file text` | A fresh `vec u8` without / with a prepended signature |

Strict decoding and `read_lossy` require no allocation. The remaining operations
can fail with `oom`. Use `str.bytes text` to borrow bytes without copying.
Packet operations keep an initial U+FEFF. File operations preserve a second
mark and count error offsets from the start of the original input. For example,
`decode_file` on `EF BB BF 41 FF` gives `err 4`.

For diagnostics, start at zero and advance to the exclusive byte end in
`scalar (code, end)` or `replaced end`. A literal U+FFFD gives `scalar`.
On `41 E2 82 42`, the steps are `scalar (65, 1)`, `replaced 3`,
`scalar (66, 4)` and `done`. This reads complete buffers. For a scalar split
between successive buffers, use [`text.stream`](text/stream.lyr).

The [tests](../../tests/stdlib/encoding/utf8/transcript.txt) check
[recovery and marks](../../tests/stdlib/encoding/utf8/bytes.lyr),
[all two-byte inputs](../../tests/stdlib/encoding/utf8/pairs.lyr) and
[the lifetime of a decoded view](../../tests/stdlib/encoding/utf8/expired.lyr).
The [Unicode rules](../.x/spec/49-unicode.md#decoding-and-recovery)
define how many bytes a replacement consumes.

## Numbers in bytes

`env.std.encoding.binary` reads and writes multi-byte integers with an explicit byte order (`big` or `little`).

```text
$ cat page.lyr
let env.std.encoding.binary

let main :=
  | () -> (
    let data := bytes "\x12\x34\x56\x78";
    log (shown (binary.u32_at binary.big    0 data));
    log (shown (binary.u32_at binary.little 0 data));
    log (shown (binary.u32_at binary.big    1 data))
  )

let shown : option u32 -> string :=
  | some n -> "${n}"
  | none   -> "the bytes end first"
$ lyr exec page.lyr
305419896
2018915346
the bytes end first
value ()
```

| Function | Behavior |
| --- | --- |
| `u16_at order at data`, `u32_at`, `u64_at` | Reads 2, 4, or 8 bytes from `at`, or `none` if too few bytes remain |
| `put_u16 order n xs`, `put_u32`, `put_u64` | Appends bytes of `n` to `vec` `xs`, or fails with `no_room` |

- `little` puts the least-significant byte first (x86-64, Arm64, WebAssembly); `big` puts the most-significant byte first (network byte order).
- Readers never read past the buffer and handle offsets near `u32::MAX` safely by subtracting width from length before comparing with `at`.
- Writers append one byte at a time; bytes written before `no_room` remain in `xs` (truncate `xs` to discard a partial write).

```text
u32_at order 0 (bytes written by put_u32 order n) = some n
u32_at big at data = u32_at little at (the same four bytes reversed)
```

[binary_laws.lyr](../../tests/stdlib/encoding/binary/binary_laws.lyr) checks four laws on 12 numbers in both orders (round trip, byte reversal between `big` and `little`, `little` low-byte-first, and `none` when truncated). [cases.lyr](../../tests/stdlib/encoding/binary/cases.lyr) and [edges.lyr](../../tests/stdlib/encoding/binary/edges.lyr) verify results against Python's `int.from_bytes`/`to_bytes`, boundary offsets, and per-byte writer failures; [transcript.txt](../../tests/stdlib/encoding/binary/transcript.txt) runs both in the evaluator and natively, ending with the type error for passing text instead of bytes. For whole [UTF-16 files and packets](utf16.md), the same byte orders apply to every code unit, including surrogate-pair halves.

## Hexadecimal digits

`env.std.encoding.hex` encodes each byte as two hex digits ([RFC 4648 section 8](https://www.rfc-editor.org/rfc/rfc4648#section-8), base16).

```text
$ cat read.lyr
let env.std.encoding.hex

let main :=
  | () -> (
    log (hex.encode hex.lower (str.bytes "Hé"));
    log (read "48C3a9");
    log (read "48c3a");
    log (read "48 c3 a9")
  )

let read : str -> string / alloc :=
  | digits ->
    let text := with attempt hex.problem
      hex.text digits
    match text with
      | ok found -> found
      | err why  -> "[${digits}] ${hex.message why}"
$ lyr exec read.lyr
48c3a9
Hé
[48c3a] ends within a byte at offset 5
[48 c3 a9] has no hexadecimal digit at offset 2
value ()
```

| Function | Behavior |
| --- | --- |
| `encode letters data` | Encodes bytes using `lower` or `upper` digits |
| `text source` | Decodes `source` into a UTF-8 `string` |
| `into xs source` | Appends decoded bytes to `vec` `xs` |
| `fold step made source` | Folds decoded bytes sequentially via `step` |
| `byte_at at source` | Decodes the two digits at byte offset `at` |
| `digit letters n` | Hex digit for the low 4 bits of `n` |
| `message` | Formats a `problem` as text |

All functions except `encode`, `digit`, and `message` fail with `problem` (`at` offset + `what` reason): `unfinished` (ends after the first digit of a byte), `stray` (non-hex character), `no_text` (`text` only: invalid UTF-8, `at` points to the first bad byte's digits), and `no_room` (`into` only: vec provider out of space).

- Decoding accepts either case; whitespace, line endings, `:`, and `0x` prefixes are not part of the format (strip them with `text.replace` or `text.drop_start "0x"`).
- Non-UTF-8 bytes decode into a caller-supplied `vec` (whose arena bounds untrusted input; `vec.view xs` lends `bytes` for `fs.write`). `bytes` is non-owning, so no function here returns new `bytes`.
- `fold` stops at the first problem (prior steps have run); `into` keeps bytes written before failure. `digit` and `byte_at` support embedded hex escapes like `%2F` or `\x2f`.

```text
fold step made (encode letters data) = step folded over bytes of data
text (encode letters (str.bytes t)) = t
encode lower data = ascii.lower (encode upper data)
```

[cases.lyr](../../tests/stdlib/encoding/hex/cases.lyr) covers RFC vectors and malformed inputs; [long.lyr](../../tests/stdlib/encoding/hex/long.lyr) round-trips 300,000 bytes natively. `encode` formats 128 input bytes (256 ASCII digits) per chunk to grow strings in place. [transcript.txt](../../tests/stdlib/encoding/hex/transcript.txt) ends with the type error for text instead of bytes.

## Quoted bytes

[`env.std.encoding.quote`](encoding/quote.lyr) formats arbitrary bytes as a single-line double-quoted ASCII literal (e.g., `97, 10, 0` -> `"a\n\x00"`). Tab, LF, CR, `"`, and `\` become `\t`, `\n`, `\r`, `\"`, and `\\`; other printable ASCII stays literal; all other bytes use `\x` + two lowercase hex digits.

| Call | Result |
| --- | --- |
| `quote.width data` | Encoded byte count including both quotes (`u64`) |
| `quote.encode data` | Encoded `string` of that length |
| `quote.into row at data` | `some stop` after writing to mutable slice `row` at `[at, stop)`, or `none` without writing if too short |
| `quote.decode data` | `ok` with a `vec` of decoded bytes, or `err at` at the first invalid byte |

Both inputs in [cases.lyr](../../tests/stdlib/encoding/quote/cases.lyr) are byte slices (`str.bytes (string.view text)` reads `encode`'s output). `decode` accepts either hex case, reports input length for a missing byte, and fails at the first byte after the closing quote. Only `encode` and `decode` allocate and can fail with `oom`. The [S0 suite](../bootstrap/codec/texts_spec.lyr) matches spellings, error offsets, and offset-1 writes, except its writer traps on a short destination.

## Base64

`env.std.encoding.base64` encodes 3 bytes as 4 characters ([RFC 4648 section 4](https://www.rfc-editor.org/rfc/rfc4648#section-4)), expanding size by one third.

```text
$ cat read.lyr
let env.std.encoding.base64

let main :=
  | () -> (
    log (base64.encode base64.standard (str.bytes "Hé?!~~"));
    log (base64.encode base64.url (str.bytes "Hé?!~~"));
    log (read "SMOpPyF+fg==");
    log (read "SMOpPyF+fg");
    log (read "SMOp PyF+fg==")
  )

let read : str -> string / alloc :=
  | signs ->
    let text := with attempt base64.problem
      base64.text base64.standard signs
    match text with
      | ok found -> found
      | err why  -> "[${signs}] ${base64.message why}"
$ lyr exec read.lyr
SMOpPyF+fg==
SMOpPyF-fg
Hé?!~~
[SMOpPyF+fg] ends too early at offset 10
[SMOp PyF+fg==] has no sign of its form at offset 4
value ()
```

| Form | Non-alphanumeric chars | Final group |
| --- | --- | --- |
| `standard` | `+`, `/` | Padded to 4 chars with `=` |
| `url` | `-`, `_` (URL/filename-safe) | Unpadded |

| Function | Behavior |
| --- | --- |
| `encode form data` / `add form data page` | Encodes bytes to a `string` or appends to a [builder](builder.md) |
| `text form source` / `into form xs source` | Decodes to UTF-8 `string` or appends bytes to `vec` `xs` |
| `message` | Formats a `problem` as text |

`text` and `into` fail with `problem` (`at` + `what`): `stray` (invalid char or trailing data after final group), `unfinished` (ends mid-group), `loose_bits` (nonzero unused bits in final char), `no_text` (`text` only: invalid UTF-8 starting at the sign at `at`), `no_room` (`into` only: vec out of space).

- Encoding is canonical per form (different valid texts mean different bytes), which is why `loose_bits` and missing padding fail. Line breaks are `stray` (join 76-char mail lines first).
- `into` appends up to 768 bytes per batch, retaining bytes decoded before an error. Laws: `into form xs (encode form data)` appends `data` to `xs`; `text form (encode form (str.bytes t)) = t`.

Each alphabet uses a constant 256-entry `u32` inverse table (`k` for value `k`, `0xffffffff` for all invalid bytes including non-ASCII), so packing four entries needs no subtraction. Emitted signs and `=` are pure ASCII, so the writer appends directly to the builder without UTF-8 re-validation. The reader decodes 4 groups into scratch space, appending only the prefix before the first bad/padded group using the same packed words (no re-decoding); reader/writer load/store 8 signs together to share native address checks, with a separate loop finishing up to 3 trailing triples into the same append (kept on final padded-group failure).

Tests: [cases.lyr](../../tests/stdlib/encoding/base64/cases.lyr) (RFC vectors, malformed inputs, full 0–63 alphabet decode, bad-sign prefix flush even when vec lacks room), [long.lyr](../../tests/stdlib/encoding/base64/long.lyr) (all prefixes of 45 bytes in both forms vs Python), [signs.lyr](../../tests/stdlib/encoding/base64/signs.lyr) (alphabet positions, loose bits, 768-byte boundaries, bad signs at all 16 positions with trailing input), run in [transcript.txt](../../tests/stdlib/encoding/base64/transcript.txt).

## Blocks with a label

`env.std.encoding.pem` implements RFC 7468 PEM blocks: `-----BEGIN <label>-----`, 64-char Base64 lines, and `-----END <label>-----`.

```text
$ cat page.lyr
let env.std.(encoding.base64, encoding.hex, encoding.pem)

let main :=
  | () -> (
    let made := pem.encode "GREETING" (str.bytes "hello, world");
    log made;
    let whole := "a note\n${made}the rest";
    match pem.find (string.view whole) with
      | some (label, body, rest) -> log "${label}: ${read body}, then ${rest}"
      | none -> log "no block"
  )

let read : str -> string / alloc :=
  | body ->
    let room := arena 64
    let xs : vec u8 := mut (vec.empty_in room ())
    let read := with attempt base64.problem
      pem.into xs body
    match read with
      | ok _  -> hex.encode hex.lower (vec.view xs)
      | err _ -> "no Base64"
$ lyr exec page.lyr
-----BEGIN GREETING-----\naGVsbG8sIHdvcmxk\n-----END GREETING-----\n
GREETING: 68656c6c6f2c20776f726c64, then the rest
value ()
```

| Function | Behavior |
| --- | --- |
| `encode label data` / `add label data page` | Formats one block as a `string` or appends to a builder |
| `find text` | `some (label, lines, rest)` for the first complete block, or `none` |
| `into xs lines` | Appends decoded bytes to `xs`, or fails with `base64.problem` |

- `find` skips surrounding notes, unmatched `BEGIN` lines, and non-full-line markers; nested `BEGIN` lines restart the search from the inner `BEGIN`. Call again on `rest` for subsequent blocks. Many unmatched starts cost quadratic time.
- `into` accepts LF or CRLF, trailing blanks per line, and full 4-char groups per line; after a padded line only blank lines are allowed. Error offsets count from the start of `lines`. RFC 1421 headers (e.g., `Proc-Type`) are not parsed (`into` rejects their first non-Base64 char). `encode` does not sanitize `label` (a label with LF or five hyphens alters `find`).

Law: `find (encode label data) = some (label, lines, "")` and `into` decodes `lines` to `data`. [pem_laws.lyr](../../tests/stdlib/encoding/pem/pem_laws.lyr) checks five laws on 8 blocks across 3 labels (including 64-char lines and consecutive blocks). [cases.lyr](../../tests/stdlib/encoding/pem/cases.lyr) compares against Python `base64`; [transcript.txt](../../tests/stdlib/encoding/pem/transcript.txt) runs in evaluator and natively, ending with the bytes-instead-of-text type error.

## Texts inside of HTML

`env.std.encoding.html` escapes text for HTML display without parsing entities.

```text
$ cat page.lyr
let env.std.encoding.html

let main :=
  | () -> (
    log (html.encode       "1 < 2 && \"x\" > y");
    log (html.encode_value "1 < 2 && \"x\" > y");
    log (html.entity       60);
    log (html.entity       39)
  )
$ lyr exec page.lyr
1 &lt; 2 &amp;&amp; \"x\" &gt; y
1 &lt; 2 &amp;&amp; &quot;x&quot; &gt; y
&lt;
&#39;
value ()
```

| Function | Behavior |
| --- | --- |
| `encode text` | Element content escaping: `&`, `<`, `>` -> named entities |
| `encode_value text` | Quoted/apostrophe attribute escaping: also `"` -> `&quot;` and `'` -> `&#39;` |
| `entity code` | Named entity for `&`, `<`, `>`, `"`; numeric `&#N;` otherwise |

- Attribute values must be quoted (unquoted blanks end them). Do not use `encode` inside `script` or `style` (browsers do not decode entities there).
- `entity` returns `&#65533;` (replacement character) for disallowed/remapped codes: controls other than tab/LF/FF/CR, `127..159`, UTF-16 surrogates, Unicode noncharacters, and values `> 1114111`. (The S0 library leaves `'` unescaped in attribute values and emits numeric entities for all codes.)
- `encode` is not idempotent (`&amp;` -> `&amp;amp;`); encode once. All escaped characters are 1-byte ASCII, preserving multibyte UTF-8 sequences. Entity decoding is omitted (requires the named-entity table).

Laws: `encode_value t = encode t` when `t` has no `"` or `'`; `encode t = t` when `t` has no `&`, `<`, `>`. [html_laws.lyr](../../tests/stdlib/encoding/html/html_laws.lyr) checks seven laws on 10 texts and 16 codes. [cases.lyr](../../tests/stdlib/encoding/html/cases.lyr) compares against Python's `xml.sax.saxutils.escape` and `html.unescape`; [transcript.txt](../../tests/stdlib/encoding/html/transcript.txt) runs in evaluator and natively, ending with the bytes-instead-of-text error.

## Texts inside of a URL

`env.std.encoding.percent` implements RFC 3986 section 2.1 percent-encoding: ASCII letters, digits, `-`, `.`, `_`, and `~` stay literal; all other bytes become `%` + two uppercase hex digits.

```text
$ cat page.lyr
// The program of the page: a name goes into a query, and two queries are read.
let env.std.(encoding.hex, encoding.percent)

let main :=
  | () -> (
    let name := percent.encode "caf\u{e9} & tea/2";
    log "https://example.org/search?q=${name}";
    log (read "caf%C3%A9%20%26%20tea%2f2");
    log (read "100%")
  )

let read : str -> string / alloc :=
  | source ->
    let text := with attempt hex.problem
      percent.text source
    match text with
      | ok found -> found
      | err why  -> "${source} ${hex.message why}"
$ lyr exec page.lyr
https://example.org/search?q=caf%C3%A9%20%26%20tea%2F2
café & tea/2
100% ends within a byte at offset 4
```

| Function | Type | Behavior |
| --- | --- | --- |
| `encode t` | `str -> string` | Percent-encodes `t` with uppercase hex digits |
| `into xs t` | `mut {r} (vec u8) -> str -> () / alloc, state r, fail hex.problem` | Appends decoded bytes of `t` to `xs` |
| `text t` | `str -> string / alloc, fail hex.problem` | Decodes `t` to UTF-8 `string` |

- Errors use `hex.problem` (`hex.message` formats them): `at` is the bad digit's text offset, or the byte offset for invalid UTF-8.
- Incomplete `%` escapes fail (unlike Python's `unquote`). `+` stays literal in both directions (HTML form encoding is separate). `encode` escapes reserved characters including `/` and `:`—encode URL components individually before joining. `encode` takes `str` only (no raw-byte encoder here).
- `encode` runs in linear time: [long.lyr](../../tests/stdlib/encoding/percent/long.lyr) round-trips 300,000 bytes natively (beyond the evaluator's text-byte limit).

Laws: `text (encode t) = t`; `encode (x + y) = encode x + encode y`. [percent_laws.lyr](../../tests/stdlib/encoding/percent/percent_laws.lyr) checks five laws on 10 texts; [cases.lyr](../../tests/stdlib/encoding/percent/cases.lyr) matches Python's `urllib.parse.quote` with `safe=""`; [transcript.txt](../../tests/stdlib/encoding/percent/transcript.txt) runs in evaluator and natively, ending with the bytes-instead-of-text error.
