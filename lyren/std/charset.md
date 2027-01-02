# Character encodings

[Standard library modules](modules.md)

Use [`env.std.encoding.charset`](encoding/charset.lyr) to convert a complete
byte field to text or back. `lookup label` returns an optional `kind`,
ignoring ASCII case. `name kind` gives the canonical label. There is no
whitespace trimming, alias matching or byte order detection from content
outside the marked UTF-16 case.

| Label | Kind | Mapping |
| --- | --- | --- |
| US-ASCII | `us_ascii` | 0 through 127, including NUL |
| ISO-8859-1 | `latin1` | Each byte represents the scalar with that number |
| UTF-8 | `unicode8` | Strict UTF-8, preserving an initial U+FEFF |
| UTF-16 | `marked16` | Require and consume one mark on input, write big endian with a mark |
| UTF-16BE | `big16` | Big endian, preserving an initial mark |
| UTF-16LE | `little16` | Little endian, preserving an initial mark |

`decode kind data` gives a string. `encode kind text` gives a byte vector.
Both can fail for lack of memory or with a `problem`. Its `at` counts
bytes from zero in the **input**, including any mark. Its `what` identifies
the failure.

- `non_ascii` points to the first byte above 127.
- `bad_utf8` points to the start of the broken sequence.
- `bad_utf16 flaw` preserves the [UTF-16 reader](encoding/utf16.lyr)
  diagnosis and byte offset.
- `unrepresentable code` gives the first scalar that the output encoding
  cannot represent and points to its first UTF-8 byte. Writing `"éÿĀ"`
  as Latin-1 fails at 4 with code 256.

Latin-1 preserves bytes 128 through 159 as controls. The
[wire tests](../../tests/stdlib/encoding/charset/wire.lyr) exercise
all 256 byte values and the first unrepresentable scalars.

## Text in a MIME part

Call [`content.read fallback part`](encoding/mime/content.lyr) on a
[multipart](mime.md#multipart-mail) part that you want to interpret as
text. It returns `ok text` or `err problem`.
Select a fallback such as `charset.us_ascii` for a missing
Content-Type or missing charset parameter. The first Content-Type and
its first charset parameter count. An empty label is an unknown charset.

1. Parse the whole media value. `malformed_type at` points into this
   field value. `unknown_charset label` preserves the supplied spelling.
2. Decode the transfer. `bad_transfer why` keeps the transfer reader's
   distinction between an unknown method and damaged bytes.
3. Interpret the bytes. `bad_text why` counts from the start of the
   decoded body. In quoted-printable `=41=E9`, the second byte is outside
   ASCII at offset 1.

The [mail tests](../../tests/stdlib/encoding/charset/mail.lyr) start with
multipart messages. For binary attachments use `transfer.content` directly.
