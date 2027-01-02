# XML character validation

[Library benchmarks](README.md)

Compare b995b5f7dc with the [shared scan](../../../lyren/std/encoding/xml/syntax.lyr).
The two internal callers pass a `str`. UTF-8 has already excluded
surrogates and numbers above U+10FFFF. Only ASCII controls, U+FFFE
and U+FFFF need checking. On Apple M2 Max the native search uses
`cmeq.16b` against EF and `cmhi.16b` with 32 on the left, then combines
the masks with `orr.16b`. A run of layout characters stays in the
outer loop. The checks in [read.lyr](../../../tests/stdlib/encoding/xml/read.lyr)
cover the original byte positions, including after the byte order mark.

## Reproduce

Use the same packed compiler and `lyr build --dialect full` for each
pair of drivers. Read the UTF-8 input and expected output once from
stdin separated by NUL. Compare every result and print the number
of successes. Count process startup in the elapsed time.

- The parser driver went through the generator. Pass each SVG unchanged
  to `xml.parse` and compare `xml.text_of` with the concatenation of
  `xml.etree.ElementTree.fromstring(source).itertext()` in Python.
  For other inputs wrap `xml.sax.saxutils.escape(source)` in `<a>…</a>`.
- The encoder driver went through Coda. Pass the input itself as
  `xml.data` to `xml.encode`, including the SVG markup. Compare with
  `xml.sax.saxutils.escape(source)` with CR replaced by `&#13;`.

Repeat 512 times above 8,000 input bytes, 1,500 above 300 and 50,000
otherwise. After two warmup pairs alternate order for 25 pairs.
These are medians of paired changes. Cycles are from `/usr/bin/time -l`.

| Input | Parse time | Parse cycles | Encode time | Encode cycles |
| --- | ---: | ---: | ---: | ---: |
| site/vectors.svg | −9.2% | −9.7% | −18.9% | −21.0% |
| site/public/assets/mark.svg | −6.2% | −8.6% | −5.9% | −12.8% |
| lyren/std/README.md | −26.1% | −32.4% | −25.2% | −31.3% |
| lyren/syntax/lexer.lyr | −27.4% | −30.2% | −22.4% | −24.1% |
| One `x` | −0.7% | −0.9% | −2.7% | −2.3% |
| 16,384 copies of `x` | −40.9% | −51.2% | −38.2% | −47.4% |
| 512 copies of `日本語の文書 🐈` | −57.0% | −64.2% | −46.8% | −53.2% |
| 3,072 copies of U+FF21 | −29.5% | −34.5% | −36.9% | −43.6% |
| 8,192 line feeds | −56.9% | −64.9% | −44.2% | −48.5% |

The parser executable stayed at 83,432 bytes and the encoder at
50,408. Median peak footprint was unchanged for parsing and fell
by 16 KiB for encoding.

## Finding the next character to escape

Repeat the encoder measurement on 71cf98ce00 and with the new
[escape loops](../../../lyren/std/encoding/xml.lyr). Both versions
already include the shared character check. Keep the text driver and
also put the input into the sole attribute `x` of an empty element `a`.
For the latter also replace double quotes with `&quot;`, tabs with `&#9;`
and line feeds with `&#10;`. Check the whole result including the element.

The first byte goes through scalar checks so that consecutive entities
need no vector setup. The remaining text uses four `cmeq.16b` tests.
For attributes four equality tests cover quotes, ampersands and angle
brackets, while `cmhi.16b` detects bytes below 32. Only tab, LF and CR
can reach that comparison after character validation. The eight-byte
tail uses `dup.2d` on a bounded word.

| Input | Text time | Text cycles | Attribute time | Attribute cycles |
| --- | ---: | ---: | ---: | ---: |
| site/vectors.svg | −37.2% | −43.4% | −22.1% | −24.9% |
| site/public/assets/mark.svg | −13.6% | −30.0% | −9.2% | −16.9% |
| lyren/std/README.md | −46.5% | −61.1% | −45.2% | −57.1% |
| lyren/syntax/lexer.lyr | −58.3% | −65.1% | −51.8% | −56.6% |
| One `x` | +2.4% | +6.9% | +2.3% | +2.3% |
| 8,192 line feeds | −45.8% | −55.2% | −8.7% | −9.8% |
| 8,193 ampersands | −12.4% | −13.8% | −19.1% | −20.7% |
| 8,193 double quotes | −59.3% | −75.6% | 0.0% | 0.0% |

Both Coda executables stayed at 50,408 bytes. Median peak footprint
was unchanged for text and fell by 16 KiB for attributes.

## Reading literal content

Compare `ffb08a9355` with the shared plain and buffered content scan
using the same packed compiler, parser driver, inputs and 25 pairs
above. The four comparisons cover CR, ampersand, less-than and right
bracket. If a bracket or CR comes first, keep scanning to the actual
markup boundary. The close check still precedes line normalization.
See the [tests](../../../tests/stdlib/encoding/xml/read.lyr) for byte
offsets after CRLF, an earlier bracket and a reference.

On M2 Max the generator emitted `ldr q`, four `cmeq.16b` tests and
three `orr.16b` combinations. The eight-byte tail uses `dup.2d`.

| Input | Before (ms) | After (ms) | Time | Cycles | Retired |
| --- | ---: | ---: | ---: | ---: | ---: |
| site/vectors.svg | 69.60 | 65.99 | −5.3% | −5.2% | −3.6% |
| site/public/assets/mark.svg | 10.36 | 10.27 | −0.4% | −1.4% | −0.3% |
| lyren/std/README.md | 15.06 | 14.92 | −0.6% | −0.8% | −1.1% |
| lyren/syntax/lexer.lyr | 33.85 | 28.85 | −15.2% | −16.8% | −23.2% |
| One x | 22.49 | 22.49 | +0.3% | +0.4% | +0.4% |
| 16,384 copies of x | 11.34 | 10.43 | −9.3% | −14.1% | −19.9% |

For 4,096 copies of `x]y`, time fell 0.3%. With a single right
bracket before 16,384 copies of x, it fell 0.1%. Both programs
occupied 83,432 bytes. Median peak footprint fell 16 KiB.
