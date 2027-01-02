# Mail

[Library modules of the full dialect](modules.md)

## Header fields

[`env.std.encoding.mime.fields`](encoding/mime/fields.lyr) reads through
the first empty line. It accepts CR LF and LF. The
[letter example](examples/letter.lyr) uses the index behind that empty
line to keep the body, including any later empty lines.

- `parse joined text start` returns `ok (pairs, after)` or `err problem`.
  Both indices count bytes from the start of the original text. The names
  and values are owned strings in input order. A space or tab begins a
  continuation. It contributes one separating space between nonempty pieces.
  Use `refused` instead of `joined` for HTTP.
- `parse_bytes mode bytes start` collects the same names and values from
  a byte slice. It checks UTF-8 only in the header. An invalid value
  reports `bad_value` at the start of the ill-formed sequence. Use `fold`
  for headers that must keep arbitrary octets.
- `value_of key pairs` gives the first match, even an empty value.
  `values_of key pairs` gives all matches. ASCII case in names is immaterial.
- `fold mode step initial bytes start` works on arbitrary bytes. The step
  receives the accumulator and one physical line. Use `start..colon` for
  the name and `first..last` for the trimmed value. Both ranges exclude the
  end. An empty name range means continuation. The step can observe a valid
  prefix before a later error. Success gives the accumulator and body index.
- A problem has `at`, the first unexpected byte offset, and `flaw`.
  `no_end` means the input may be incomplete. Use `explain` for a message.
- `encode pairs` writes one CR LF per field and a final empty line. A bad
  token or a control character other than a tab in a value gives `err index`
  with the zero-based field number. The writer does no line wrapping.

The [field tests](../../tests/stdlib/encoding/mime/fields.lyr) include
non-UTF-8 input, duplicates, missing terminators and refused output.

## Media types

[`env.std.encoding.mime.media`](encoding/mime/media.lyr) reads a single
Content-Type or Content-Disposition value. `parse text` gives `ok it` with
`it.name` and `it.parameters`, or `err at` with the first wrong byte offset.
A malformed suffix rejects the entire field. Parameters keep their order.
Empty sections between semicolons are skipped.

`parameter key it` gives the first value with that name, ignoring ASCII
case. In `attachment; filename="a;b.csv"`, the semicolon is part of the
filename. A backslash inside quotes escapes the next character. Names are
lowercased, values keep their spelling and extended parameters such as
`filename*` stay separate.

`text_of it` quotes empty values and values outside the token alphabet.
Use `fields.encode` to check the complete line before writing it.
The [media tests](../../tests/stdlib/encoding/mime/media.lyr) include the
reference examples from the [S0 suite](../bootstrap/codec/mime/spec.lyr).

### Extended parameters

[`env.std.encoding.mime.extended`](encoding/mime/extended.lyr) handles one
starred value such as `filename*=UTF-8'ja'%E8%8C%B6.csv`. Use
`extended.parameter "filename" it` to get `ok (some "茶.csv")`. The first
starred value wins, including an empty value. Only when the starred name
is absent does the reader use the first ordinary value, unchanged. With
neither name the answer is `ok none`.

- `parse raw` reads the part after the equals sign. The result holds
  `language` and `content`. Only UTF-8 is supported. A plus stays a plus
  and each percent escape is decoded once. The language label can be
  empty or consist of alphanumeric pieces separated by hyphens.
- `encode language content` gives a token for use with a starred name.
  To send it, write the media value and then use `fields.encode`.
- A missing separator, unsupported charset, malformed label, forbidden
  raw byte or [percent decoding error](encoding/percent.lyr) gives `err`.
  A nested offset counts from the encoded payload for syntax errors
  and from the decoded bytes for invalid UTF-8.

[These operations](../../tests/stdlib/encoding/mime/extended.lyr) do
not assemble numbered continuations. Interpret the decoded text according
to its use. The letter example checks for ASCII controls before display.

## Quoted-printable

[`env.std.encoding.mime.quoted`](encoding/mime/quoted.lyr) reads and writes
quoted-printable as used in [the letter example](examples/letter.lyr).
Both sides of a transfer may contain bytes outside UTF-8.

| Call | Result |
| --- | --- |
| `encode data input` | An ASCII string that decodes to the original bytes |
| `encode lines input` | The same with LF and CR LF written as CR LF |
| `fold step initial input` | The result of visiting the decoded octets in order |
| `size input` | The decoded length in bytes, without storing the result |
| `into out input` | Append the decoded bytes to a mutable byte vec |

The writer leaves printable ASCII except `=` alone. A tab or space can also
stand as it is unless it ends the input or precedes a hard break. Other bytes
take three columns, an equals sign and two uppercase hexadecimal digits.
The writer reserves column 76 for a soft break. It never splits an escape.

The reader accepts either case for a digit. It drops literal trailing tabs
and spaces but keeps encoded ones. It preserves hard line endings. An equals
sign followed by optional spaces and tabs and then LF or CR LF contributes
nothing. A space before such a sign stays. Thus `a=20` has two bytes and
`a ` has one.

The step takes its accumulator, the input byte offset and the decoded byte.
A raw byte above 127 passes through. A broken escape, bare CR or other
unexpected control fails with `malformed at`. A refused vec append fails
with `no_room at`. Both offsets point to the start of the spelling.
Earlier appends and effects of the callback stay in place. Only `into`
needs a provider for a growing vec.

The [cases](../../tests/stdlib/encoding/mime/quoted.lyr) use spellings from
the [S0 suite](../bootstrap/codec/mime/spec.lyr), check all 256 bytes in a round
trip and exercise both failures after a valid prefix.

## Multipart mail

[`env.std.encoding.mime.multipart`](encoding/mime/multipart.lyr) takes the
boundary parameter without the leading pair of hyphens. `parse boundary input`
gives a list of parts. Each part owns its `fields` and a `body` of type
`vec u8`. The body still has its transfer encoding.

A marker occupies a whole line. A pair of hyphens after the boundary
closes the message. Each kind of marker can end in spaces or tabs.
Both LF and CRLF end lines. Only the break immediately before a marker
belongs to that marker. The preamble and epilogue contribute no parts.
A closing marker on its own gives an empty list.

Use `fold boundary step initial input` to process one part at a time.
The step gets the accumulator and either `ok part` or `err problem` for
a part whose fields could not be read. The [mail report](examples/letter.lyr)
prints a damaged row for that part and keeps going. In contrast, `parse`
fails on the first such error. Both readers fail with `no_boundary` or
`no_close` if the required delimiter is missing. The `at` of a problem
is an absolute byte offset in the supplied input.

`encode boundary parts` borrows the parts and gives a byte vector with CRLF
delimiters. Use one to 70 ASCII bytes from the RFC 2046 boundary alphabet,
with no final space. The writer refuses an invalid boundary, a body line
starting with the marker, a header line identical to a delimiter, or a
header that `fields.encode` refuses. For example, a boundary of `a: tea`
clashes with a field named `--a` whose value is `tea`.
`clash index` names the part and `unfit (index, field)` also gives the field.
Both indices start at zero. Pick another boundary on a clash.

## Transfer encodings

[`env.std.encoding.mime.transfer`](encoding/mime/transfer.lyr) packs one part
and decodes its content. `pack kind fields bytes` uses one of three forms.

- `as_is` keeps the original headers and bytes.
- `as_printable` uses quoted-printable text with CRLF line endings.
- `as_base64` splits the standard alphabet into lines of up to 76 characters.

The last two forms prepend the corresponding transfer header. The first
`Content-Transfer-Encoding` field selects how `content part` reads the data.
An absent field, 7bit, 8bit or binary keeps the bytes. Base64 skips ASCII
layout and checks padding and unused bits. A malformed encoding fails with
`damaged`. An unrecognized header fails with `unknown name`. Running out of
storage gives `oom`. Use `size part` for the number of decoded bytes. Plain
and quoted-printable parts need no second body buffer for that count.

See the [framing cases](../../tests/stdlib/encoding/mime/multipart.lyr),
[nested message](../../tests/stdlib/encoding/mime/transfer.lyr) and
[2,000-part replay](../../tests/stdlib/encoding/mime/many.lyr).
