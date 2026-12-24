# Encodings

How words and bytes are written into other bytes. Each source is a module,
as `env.std.encoding.base64`.

## Words

[little.lyr](little.lyr) keeps the lowest byte first, as x86-64, Arm64 and
WebAssembly do. [big.lyr](big.lyr) keeps the highest byte first, as network
protocols do. Both have the same functions.

| Function | Answer |
| --- | --- |
| `load region at` | The word in the four bytes from an index on |
| `load_half region at` | The number in two bytes |
| `store region word at`, `store_half region half at` | The index after the bytes that were put |

[leb128.lyr](leb128.lyr) has the numbers of WebAssembly and DWARF, which take
one to five bytes.

| Function | Answer |
| --- | --- |
| `width word` | How many bytes the word takes |
| `store region word at`, `store_signed region word at` | The index after the number. A signed word is in two's complement. |
| `load region at`, `load_signed region at` | `number (word := ..., stop := ...)`, `cut` if the region ends first, or `too_large` if no word holds it |

## Texts

[base64.lyr](base64.lyr) is RFC 4648. The `standard` form has `+`, `/` and the
filler `=`. The `url` form has `-` and `_` and no filler, so it can stand in
a link. [hex.lyr](hex.lyr) spells each byte as two hexadecimal digits.

| Function | Answer |
| --- | --- |
| `base64.encode form data`, `hex.encode data` | The text |
| `base64.decode form text`, `hex.decode text` | `means data`, or `wrong at` with the index of the first character that does not fit |
| `base64.symbol form number`, `base64.value form code` | One character of six bits, for a program that does not hold its data in one region |
| `hex.put_byte region byte at` | The index after the two digits of the byte, which it writes into a region of the caller |
| `hex.byte_at text at` | `stands byte` for the two digits at an index, or `fails at` with the index of the first character that is no digit |

`base64.decode` accepts one text for each region. It refuses a missing or
extra filler, a line break, and bits that the last character has too many.

## Texts inside of other texts

A text that a program puts into a source file, a page or a link needs another
form there. [quote.lyr](quote.lyr) has the quotes and escapes of Lyren sources,
[html.lyr](html.lyr) the entities of HTML and [percent.lyr](percent.lyr) the
`%20` of RFC 3986.

| Function | Answer |
| --- | --- |
| `quote.encode text` | The text in quotes, on one line of ASCII |
| `quote.into region text at`, `quote.width text` | The same into a region of the caller, and how many bytes that takes |
| `percent.encode text` | The text with all but letters, digits, `-`, `.`, `_` and `~` as `%` and two digits |
| `quote.decode text`, `percent.decode text` | `means data`, or `wrong at` with the index of the first byte that has no meaning there |
| `html.encode text`, `html.encode_value text` | The text for the content of an element, or for an attribute in double quotes |
| `html.entity code` | What stands for one character, such as `&lt;` |
