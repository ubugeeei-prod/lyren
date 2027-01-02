# Packed scans in Full text operations

## NFC and NFD checks on Apple M2 Max

The [normalization checks](../../../lyren/std/text/normal.lyr)
can skip ASCII after accounting for the first letter. The
[UTF-8 scanner](../../../lyren/std/text/utf8.lyr) combines eight
64-bit words to test the high bits of 64 bytes at once. On a mixed
block it restarts at the same offset. The [edge tests](../../../tests/stdlib/text/normal/edges.lyr)
place a mark at the end of a block and just beyond it. In both cases
the preceding letter must still be available for composition.

Build each driver against `103b1a47da` and the change with the same
packed compiler and `lyr build --dialect full`. Read one UTF-8 source
and an expected Boolean from stdin separated by NUL. Check the result
of `text.is_nfc` or `text.is_nfd` on each iteration and print the count
of successes. The inputs in the table are already in both forms.
Run 4,096 iterations per process. Use two warmup pairs and 25 alternating
AB/BA pairs per input, checking every count. Include startup, take
process counters from `/usr/bin/time -l` and report median time in each
column and the median paired changes.

| File | Form | Before (ms) | After (ms) | Time | Cycles | Retired |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| lyren/std/text/normal/forms.lyr | NFC | 31.76 | 9.91 | −69.0% | −79.0% | −83.5% |
| lyren/std/README.md | NFC | 17.11 | 7.58 | −55.8% | −72.8% | −80.8% |
| lyren/syntax/lexer.lyr | NFC | 31.00 | 9.56 | −69.1% | −79.2% | −83.5% |
| lyren/std/text/normal/forms.lyr | NFD | 27.82 | 9.58 | −65.5% | −76.2% | −80.8% |
| lyren/std/README.md | NFD | 15.60 | 7.70 | −50.4% | −68.4% | −77.9% |
| lyren/syntax/lexer.lyr | NFD | 27.66 | 9.81 | −64.7% | −76.2% | −80.8% |

Median peak footprint fell 16 KiB for NFC and stayed flat for NFD.
At 500,000 iterations on `tag`, NFC took 0.6% longer and NFD took
0.2% less time. On `日本語のテスト` both changed by less than 0.2%.
A version with just the 64-byte check slowed short Wasm scans.
The smaller 16- and 8-byte steps keep a packed path for them.

## UTF-16 counts and positions on Apple M2 Max

The [UTF-16 operations](../../../lyren/std/text/utf16.lyr)
credit all units to a scalar's first UTF-8 byte. A continuation
contributes zero and a four-byte lead contributes two. The
[split test](../../../tests/stdlib/text/utf16/cases.lyr) places the
lead at byte 63. A request for the second half of its pair must
still return the byte where the scalar starts.

Build against `808c9c462d` and the change with the same packed
compiler and `lyr build --dialect full`. Use the warmups, 25 pairs,
process timing and paired changes above. Read the whole file as
UTF-8 and sum 1,536 calls to `utf16.units`, or make 2,048 calls to
`utf16.place_of` at the rounded-up half of the unit count. Sum
byte offsets, adding 100,000 for an interior position. Check the
sums against the length of the UTF-16LE encoding divided by two and
a separate scalar walk. The three inputs are `lyren/std/text.lyr`,
`lyren/syntax/lexer.lyr` and `lyren/std/README.md`.

| File | Operation | Before (ms) | After (ms) | Time | Cycles | Retired |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| text | units | 13.59 | 7.54 | −43.6% | −61.7% | −71.5% |
| lexer | units | 11.72 | 7.07 | −40.3% | −60.5% | −72.0% |
| guide | units | 8.53 | 6.33 | −25.9% | −46.3% | −64.3% |
| text | place_of | 11.76 | 7.03 | −41.0% | −59.3% | −71.1% |
| lexer | place_of | 10.49 | 6.72 | −36.3% | −57.7% | −71.4% |
| guide | place_of | 8.62 | 6.83 | −17.7% | −40.2% | −62.3% |

Median peak footprint stayed flat for counts and fell 16 KiB for
positions. For 7 to 63 ASCII bytes, counts ranged from 1.4% faster
to 2.2% slower. Positions took 4.1% to 12.3% longer in these short
processes, with retired instructions within 0.5%.

For a streaming control, repeat each file to just under 4,000,000
bytes, ending each copy with LF. Read with `scan.line` and check
line, byte and UTF-16 unit totals excluding LF. Paired time changed
by −2.9%, −1.7% and +12.2% respectively, cycles by −7.8%, −7.3%
and −12.1%. The whole-file results do not predict a consistent
elapsed-time gain on streams.

## Counting Unicode scalars in 64-byte blocks

The [counter](../../../lyren/std/text/utf8.lyr) now loads
eight words. If every byte is ASCII, there are no continuations.
Otherwise add the eight sets of marks for `10` prefixes by lane and
sum once. A continuation counts where it occurs, including when its
lead is in a previous block. The [points test](../../../tests/stdlib/text/utf8/points.lyr)
splits two four-byte characters at consecutive boundaries.

Use the same M2 Max procedure, three paths, 1,536 calls per buffer,
two warmup pairs and 25 alternating process pairs as for UTF-16 above.
Compare `7e7a0d2f6a` and the change. Sum `utf8.count` and check
against the length of the decoded text in Python.

| File | Before (ms) | After (ms) | Time | Cycles | Retired |
| --- | ---: | ---: | ---: | ---: | ---: |
| text | 9.58 | 6.59 | −31.0% | −48.8% | −54.5% |
| lexer | 8.77 | 6.46 | −25.9% | −47.8% | −54.1% |
| guide | 7.09 | 6.08 | −14.8% | −33.7% | −43.0% |

On 4,096 four-byte emoji, time fell 5.9%. For 7, 8, 16, 32 and
63 ASCII bytes the changes ranged from −1.4% to +1.1%. The
streaming control above changed by +0.5%, −0.1% and −0.9% on
the respective files. Median peak footprint fell 16 KiB on the
whole files and rose 16 KiB on the streams. The separate loop for
the remaining 16-byte blocks keeps the wider test out of that loop.

## Cutting at a character limit

The [feedback formatter](../../../tests/experiments/goals/feedback.lyr)
calls `utf8.cut 4000`. If fewer than 16 characters are requested the
scalar walk handles the cut. Otherwise, a request for at least as many
characters as remaining bytes can take the rest immediately. For longer
texts count continuation bytes in the largest multiple of four bytes
within the character budget. Subtract the number of leads in that prefix
and advance past any continuation bytes of its last character. Repeat
at the next boundary. The [points test](../../../tests/stdlib/text/utf8/points.lyr)
includes characters split at byte 16 and byte 64.

Compare `5f2e795b45` and the change with the same M2 Max procedure above.
Use the [recorded goal runs](../../../tests/experiments/goals/log.jsonl.xz)
as data. In file order take each entry in each log array, join the
1,926 values of one field with NUL, and pass that file on stdin. Run
`text.split_ascii 0` 16 times, cutting each field at 4,000 characters
and summing byte lengths on each side. Check both sums against independent
Unicode slices. Every `said` field fits in 1,801 bytes, so this case
measures the length shortcut. Of the `answer` fields, 930 exceed 4,000
characters. These times include splitting and exclude decompression.

For individual buffers, read one file and repeat the cut 8,192 times.
Sum three times the first byte length plus the second byte length.
Inspect the eight 64-bit loads, ORs and the multiply and shift by 56
for the mixed block. The implementation uses the portable counter.

| Input | Before ms | After ms | Time | Cycles |
| --- | ---: | ---: | ---: | ---: |
| Recorded feedback (`said`) | 12.66 | 6.71 | -47.0% | -66.0% |
| Recorded answers | 76.72 | 18.27 | -76.0% | -80.4% |
| Library guide | 26.39 | 6.43 | -75.8% | -87.9% |
| Lexer | 26.32 | 6.38 | -75.7% | -88.0% |
| Normalization forms | 26.47 | 6.35 | -75.9% | -88.1% |
| 4,096 four-byte emoji | 47.74 | 17.56 | -63.4% | -68.8% |

For two million cuts at one character, time changed by +0.6% for
both eight ASCII bytes and the guide, and -0.2% for mixed Japanese
text. All three executables stayed at 33,896 bytes. Median peak
footprint increased by 16 KiB on the individual long-cut driver and
fell by 16 KiB on the other two.

## Line and column lookup on Apple M2 Max

For [place.at](../../../lyren/std/text/place.lyr), build a minimal
Full package with `lyr build --release` on both sides of the change
at `d730ea0d9e`, using the same packed tools including #9344. Read the
file once with `gather_input` and decode it as UTF-8. For i from 2,048
down to 1, look up byte offset `(length * (i & 255)) >> 8`. Sum the
lines and columns separately. Independently decode each byte prefix
without the incomplete last character. Expect one plus the number of
line feeds and one plus the character count after the last line feed.

Alternate process order for 25 pairs after two warm-up pairs. Times
are median milliseconds including startup. Changes are medians of the
paired percentages. Read counters from `/usr/bin/time -l`.

| Input | Before | After | Time | Cycles | Instructions |
| --- | ---: | ---: | ---: | ---: | ---: |
| lyren/syntax/lexer.lyr | 13.14 | 9.43 | -28.8% | -41.1% | +14.5% |
| lyren/std/text.lyr | 14.39 | 10.01 | -30.9% | -41.9% | +16.9% |
| lyren/std/README.md | 7.92 | 7.20 | -9.5% | -18.0% | +17.3% |
| lyren/std/text/normal/forms.lyr | 7.65 | 7.38 | -2.8% | -6.4% | +3.5% |

All 25 pairs improved for the first three rows and 19 for the last.
Counting line feeds in eight words adds instructions but avoids a
loop restart at each match. A block without a match resumes the NEON
search. On 24,000 copies of x, time rose 0.7%, or 3.3% with two line
feeds prepended. The executable remained 33,896 bytes. Median peak
footprint fell by 16 KiB. The small standalone Wasm test exporting
line and column packed into a word grew from 1,354 to 1,998 bytes.

## Hexadecimal output on Apple M2 Max

The [hex encoder](../../../lyren/std/encoding/hex.lyr) reads
eight bytes and writes sixteen ASCII digits per step inside the same
128-byte chunks. For each group of four bytes the AArch64 release
build uses one 32-bit load and one 64-bit store. Up to seven final
bytes use the same digit table as before.

With the packed tools including #9344, build a Full minimal package
with `lyr build --release` at `26679c9b0b` and with this change. Read
the input followed by its lowercase spelling from Python's
`bytes.hex()`. Split at one third of the buffer length. Compare every
`hex.encode hex.lower` result to that spelling and check the hit count.
Use the 21,377 bytes of `lyren/syntax/lexer.lyr`, the same file after
Python's `zlib.compress(source, 6)`, four copies of `bytes(range(256))`
and short prefixes of the lexer. Alternate 25 process pairs after two
warm-up pairs. Times include startup and input. Report medians in ms,
median paired percentage changes and `/usr/bin/time -l` counters.

| Input | Calls | Before | After | Time | Cycles | Instructions |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Compressed lexer, 5,867 bytes | 384 | 11.79 | 10.30 | -12.6% | -18.4% | -32.1% |
| Lexer | 384 | 58.33 | 52.45 | -9.8% | -11.0% | -25.8% |
| All bytes, 1 KiB | 12,000 | 25.19 | 17.29 | -32.2% | -37.4% | -42.6% |
| 64 bytes | 120,000 | 16.88 | 12.85 | -24.9% | -31.7% | -38.6% |

The four rows won 25, 23, 25 and 24 pairs. Four bytes took 0.2%
more time and one byte took 1.4% more. Both native executables were
33,896 bytes with unchanged median peak footprint. A Wasm comparison
export taking the case, input and expected string grew from 1,490
to 1,826 bytes with the explicit oom handler at `7cda914c0d`.

## Hexadecimal input on Apple M2 Max

Use the output experiment above at `a3b355aff6` with and without
the packed decoder. Pass the spelling to `hex.into`. Truncate the
same vector to zero before each call, require success and the correct
length each time, then compare the final bytes with the input. Include
the 33-byte gzip member named `rose` in `tests/stdlib/compress/members.lyr`.
Use the same timing procedure and counters.

| Input | Calls | Before | After | Time | Cycles | Instructions |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Compressed lexer | 384 | 7.39 | 6.96 | -5.4% | -11.1% | -34.0% |
| Lexer | 384 | 12.50 | 10.94 | -12.1% | -16.8% | -41.0% |
| All bytes, 1 KiB | 12,000 | 16.26 | 13.98 | -14.4% | -17.9% | -42.0% |
| 64 bytes | 120,000 | 13.09 | 11.70 | -10.2% | -13.5% | -37.2% |
| Gzip member | 120,000 | 9.86 | 9.12 | -7.7% | -12.8% | -29.6% |

The first four rows won all 25 pairs and the last won 24. A four-byte
prefix used the scalar tail and won 14 pairs (-0.6% time, +0.2% cycles).
The AArch64 loop reads two 64-bit words and writes two 32-bit words
only if all digits pass. Native sizes were both 33,896 bytes and median
peak footprint was unchanged. The Wasm export checking decoded bytes
and reported errors grew from 2,711 to 2,879 bytes.

## Source line display on Apple M2 Max

For `place.line` at `4827b428cd`, keep the NEON search for the next LF.
On the way back, check the preceding byte first, then test the next
eight bytes together. In the release build a single 64-bit load reads
those bytes. Three shifted ORs spread the last match down through
the lower lanes. Sum the resulting marks to find the line start.

Build the same Full release package as for line and column lookup.
Read each file from stdin, validate UTF-8 and sum the byte lengths of
262,144 lines at offsets `(size * (n & 255)) >> 8` with n counting
down to one. Check the sum and number of calls against Python's
`bytes.rfind` and `bytes.find` on LF, dropping one final CR per line.
Use 25 alternating process pairs after two warm-ups, including startup
and input. Times are medians in ms and changes are paired medians.

| File | Before | After | Time | Cycles | Instructions |
| --- | ---: | ---: | ---: | ---: | ---: |
| lyren/syntax/lexer.lyr | 15.46 | 9.08 | -41.1% | -54.1% | -40.8% |
| lyren/std/text.lyr | 15.91 | 9.22 | -42.1% | -55.0% | -41.5% |
| lyren/std/README.md | 22.21 | 10.64 | -51.9% | -62.4% | -48.1% |

All three won every pair. On 4,096 consecutive LFs time changed
by -2.1% (16 wins). Seven ASCII bytes without LF changed by -0.7%
(13 wins, +1.2% cycles and +4.0% instructions). Native size stayed
at 33,896 bytes and median peak footprint fell by 16 KiB. A Wasm
export returning the line slice grew from 503 to 632 bytes.

## URL component decoding on Apple M2 Max

Compare `percent.into` at `cfa66eb21e` with the four-byte scan using
the packed tools including #9344 and the same Full release setup as
for hex input. The initial NEON scan still ends at the provider span.
Inside a chunk, plain bytes go to private scratch. A packed XOR,
subtraction and high-bit test locate the first percent sign. AArch64
uses byte loads and shifted ORs to form the word. Only the bytes
before that sign count toward the output.

Read a little-endian 16-bit decoded length, the expected bytes and
the URL spelling. Use Python's `urllib.parse.unquote_to_bytes` for
the answers. Start each call with the same vector truncated to zero,
check success and length, then compare the final contents. Join the
166 names from `git ls-files 'lyren/std/*.lyr'` with `%0A`.
For the second run also replace each slash with `%2F`. Use Python's
`quote_from_bytes` on the lexer with its default safe characters.
Use the mixed and long queries in [the HTTP measurements](http.md)
and repeat `%c3%A9%2F` 100 times for the dense case.

After two warm-up pairs, alternate 25 process pairs per input. Include
startup and input in median times in ms. Changes are paired medians.

| Input | Calls | Before | After | Time | Cycles | Instructions |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Paths | 1,024 | 13.35 | 8.73 | -34.5% | -46.5% | -32.5% |
| Escaped paths | 1,024 | 15.74 | 9.99 | -36.3% | -46.8% | -23.0% |
| Lexer source | 1,024 | 84.22 | 34.56 | -59.0% | -61.6% | -14.3% |
| Mixed query | 120,000 | 14.42 | 11.25 | -22.2% | -28.5% | -19.2% |
| Dense | 16,000 | 15.55 | 13.97 | -9.9% | -12.9% | -14.7% |
| Long query | 16,000 | 6.67 | 6.68 | +0.2% | +0.1% | 0.0% |

The first four inputs won every pair and the dense case won 24.
The long query with no escapes won 10. The short `foo=100%25`
control took 0.1% more time. Both native programs were 33,896 bytes
and median peak footprint fell by 16 KiB. The Wasm export checking
decoded bytes and error offsets grew from 3,910 to 4,194 bytes.

## Diagnostic marks on Apple M2 Max

Compare `place.mark` at `3898661b7b` with an eight-byte reverse
scan using the Full release setup above. On AArch64 each complete
group takes one 64-bit load. A mask tests for bytes 8 through 11,
including tab and LF. If none match, reduce the UTF-8 continuation
bits and add the number of leading bytes to the width of the mark.
Leave the first possible hit and the short tail to the byte loop.

Use the line display inputs and offset formula above with 131,072
calls. Sum the lengths of the returned marks and check the sum and
call count. In Python take the bytes between the previous LF and
the offset, decode UTF-8 dropping an incomplete final character,
and count one byte per character plus one for the caret. Include
startup and input. Use two warm-up pairs then 25 alternating pairs.
Times are medians in ms and changes are paired medians.

| File | Before | After | Time | Cycles | Instructions |
| --- | ---: | ---: | ---: | ---: | ---: |
| lyren/syntax/lexer.lyr | 15.93 | 10.61 | -34.1% | -45.6% | -31.4% |
| lyren/std/text.lyr | 16.10 | 10.29 | -36.9% | -47.5% | -32.4% |
| lyren/std/README.md | 21.36 | 11.41 | -46.6% | -56.1% | -42.5% |

All three won every pair. Repeating `日本語の文、élève 👩‍💻.\n` 350
times took 26.6% less time. Repeating `\tlet v := a + b\t\t// note\n`
350 times took 2.1% less time. Eight ASCII letters took 2.2% more
time and 4,096 line feeds took 2.7% more. Both native executables
were 33,896 bytes. Median peak footprint fell by 16 KiB. A Wasm
export comparing the mark with expected text grew from 1,490 to
1,628 bytes.

## Latin-1 encoding on Apple M2 Max

Compare `charset.encode charset.latin1` at `2cf858d289` with the
run scan using the same packed Full release setup. Read a little-endian
two-byte length, that many expected Latin-1 bytes and their UTF-8 text.
Prepare the text with Python's Latin-1 decoder. Validate the UTF-8
once, then check the returned length and every byte of every call.
After two warm-up pairs, alternate 25 process pairs. Include startup
and input. Times are medians in ms and changes are paired medians.

The first three inputs are ASCII source files in `lyren/std/text`.
For mail, use `From: René <rene@example.org>\r\nSubject: café au lait\r\n\r\nÀ bientôt.\r\n`.
Repeat the bytes 0 through 255 eight times for the whole table and
128 through 255 sixteen times for the upper half.

| Input | Calls | Before | After | Time | Cycles | Instructions |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| normal/forms.lyr | 128 | 13.47 | 8.50 | -37.6% | -55.2% | -70.4% |
| case/tables.lyr | 128 | 9.56 | 6.94 | -27.9% | -46.6% | -64.9% |
| unicode/kinds.lyr | 128 | 9.05 | 6.67 | -26.2% | -45.1% | -63.6% |
| Mail | 20,000 | 10.50 | 9.73 | -7.0% | -11.8% | -24.2% |
| Whole table | 2,048 | 20.01 | 13.42 | -32.9% | -40.3% | -42.9% |
| Upper half | 2,048 | 21.73 | 16.93 | -22.1% | -26.8% | -22.7% |

The source files won 74 of 75 pairs. The scan uses `ldr q` and
`cmhi.16b` after one known ASCII byte. Short fields stay on the
byte path. At 20,000 calls the paired time changes on 16, 17 and
32 ASCII bytes were -3.4%, +1.8% and -4.3%. Both executables
were 33,896 bytes with unchanged median peak footprint. A Wasm
export checking both charsets, capacity and errors grew from
1,329 to 2,266 bytes.

## Latin-1 decoding on Apple M2 Max

Compare `charset.decode charset.latin1` at `6bf9fd6dfb` with the
run scan. Use the encoding setup above in reverse. Read each file
as UTF-8, encode it as Latin-1 in Python and keep the original text
for the expected string. Read the little-endian two-byte Latin-1
length, Latin-1 bytes and UTF-8 text from stdin. Check the string
view against that text every time. Run 128 calls per process and
alternate 25 process pairs after two warm-ups. Times are medians
in ms including startup and input. Changes are paired medians.

| File | Before | After | Time | Cycles | Instructions |
| --- | ---: | ---: | ---: | ---: | ---: |
| lyren/bootstrap/traversal/README.md | 11.01 | 6.47 | -40.9% | -60.9% | -77.1% |
| lyren/generate/program.md | 9.64 | 6.34 | -34.7% | -55.3% | -74.0% |
| lyren/.x/tests/operations/adapters.md | 10.71 | 6.58 | -38.2% | -58.6% | -76.4% |
| lyren/lsp/clauses.lyr | 7.79 | 5.89 | -24.5% | -45.9% | -67.0% |
| lyren/std/text/normal/forms.lyr | 9.87 | 6.19 | -36.6% | -57.9% | -74.9% |

The first four files include non-ASCII characters. All five won all
25 pairs. On the mail and upper-half inputs above with the original
call counts the time changes were +0.3% and -0.4%. For 2,048 calls
on 127, 128 and 129 ASCII bytes, changes were +1.3%, -2.4% and -2.8%.
The scan uses a guarded `ldr q` and `cmhi.16b`. Native size stayed at
33,896 bytes and median peak footprint stayed fixed. A Wasm export
checking decoded text grew from 1,687 to 2,736 bytes.

## Terminal columns on Apple M2 Max

Use the files at `834d518f79` as stdin for a Full release program.
Read the input once with `gather_input`, check it with `str.from_utf8`
and sum `grapheme.columns` on that view in a tail loop. Divide 3,000,000
by the byte length, rounding down, for the iteration count. Print the
sum once and check the exit code and exact output against the previous
build. For ASCII also count the bytes in 32..126 independently.

Use two warmup pairs and 25 measured pairs with alternating order.
These are process medians in ms and median changes within pairs,
including startup and I/O. Count instructions with `/usr/bin/time -l`.

| Input | Before | After | Time | Retired |
| --- | ---: | ---: | ---: | ---: |
| lyren/std/text/normal/forms.lyr | 10.91 | 6.63 | -39.7% | -66.5% |
| lyren/syntax/lexer.lyr | 10.92 | 6.15 | -43.2% | -66.6% |
| lyren/std/text.lyr | 11.23 | 6.51 | -41.7% | -64.0% |
| lyren/std/README.md | 11.04 | 6.32 | -42.3% | -66.5% |
| lyren/cli/separate.lyr | 11.08 | 6.11 | -44.2% | -66.6% |
| tests/stdlib/text/normal/edges.lyr | 11.71 | 7.07 | -39.3% | -56.6% |

All six files improved in every pair. Time fell 0.8% on 31 copies of
`x`, 32.5% on 32 copies, 33.0% on 2,048 CRLF pairs and 41.9% on eight
repetitions of bytes 0..127. On 350 repetitions of
`日本語の文、élève 👩‍💻.` plus LF, time was within noise (-0.3%, 14 of
25 faster) and retired instructions rose 0.5%.

AArch64 uses `ldr q` and `cmhi.16b` to find the ASCII prefix. Two
eight-byte words count printable bytes per turn. The last ASCII
byte remains available to join a mark or keycap. The native program
stayed at 50,408 bytes. Median peak footprint rose 16 KiB and the
Wasm export of `columns` grew from 9,769 to 10,195 bytes.

## Pulling grapheme clusters on Apple M2 Max

Use the same six files at `51660a5fae` and the same release setup as
for terminal columns. On each iteration start at the whole string
and call `grapheme.next` on each remainder until it returns `none`.
Sum the cluster counts and check the exact output and exit status.
For ASCII the answer per iteration is the length minus the number
of CRLF pairs. Use 400,000 divided by byte length for the iterations.

| Input | Before ms | After ms | Paired time | Retired |
| --- | ---: | ---: | ---: | ---: |
| normal/forms.lyr | 11.92 | 6.88 | -42.3% | -59.8% |
| syntax/lexer.lyr | 11.48 | 7.06 | -39.1% | -59.5% |
| next/text.lyr | 11.39 | 6.82 | -40.3% | -59.1% |
| std/README.md | 11.37 | 6.76 | -41.1% | -59.8% |
| cli/separate.lyr | 11.24 | 6.81 | -39.2% | -59.3% |
| normal/edges.lyr | 11.56 | 6.86 | -41.1% | -58.2% |

All 25 pairs improved on each file. The Japanese text above took
6.9% less time and 2,048 CRLF pairs took 26.4% less. A guarded
`ldrh` reads two bytes before comparing with `0x0a0d` and checking
the high bits. The program stayed at 50,408 bytes and median peak
footprint fell by one 16 KiB page. A Wasm export checking the first
cluster length and sum of both view lengths grew by 104 bytes.

## Unicode identifier prefixes on Apple M2 Max

At `99e1b6133e`, read the same six files as for terminal columns.
Walk the input with `unicode.identifier`. Sum the byte lengths of
the returned names and continue on each borrowed remainder. If no
identifier starts there, skip one scalar with `utf8.next`. Repeat
300,000 divided by the file length in bytes, rounding down, and
check the total and exit status on every run. On ASCII input also
check the sum of non-overlapping `[A-Za-z][A-Za-z0-9_]*` lengths.
This measures the library operation. The compiler lexer uses its
own identifier rules.

Use the same release setup, two warmup pairs and 25 alternating
pairs as above. Times are process medians and changes are medians
of paired ratios.

| Input | Before ms | After ms | Paired time | Retired |
| --- | ---: | ---: | ---: | ---: |
| normal/forms.lyr | 21.99 | 7.16 | -67.7% | -89.0% |
| syntax/lexer.lyr | 19.94 | 7.12 | -64.4% | -87.8% |
| next/text.lyr | 18.91 | 7.03 | -63.1% | -87.5% |
| std/README.md | 19.51 | 6.79 | -65.1% | -88.5% |
| cli/separate.lyr | 19.54 | 6.95 | -64.5% | -87.9% |
| normal/edges.lyr | 19.59 | 6.58 | -66.5% | -87.8% |

The ASCII test folds bit 5 with `orr`, then subtracts 97 and
compares unsigned against 26. A trial with eight-byte masks also
helped long runs but retired more instructions on the lexer and
text module than the single-character test. Keep the latter and
avoid making a remainder view on a failed start.

On 240 copies of `本数２=3、café=1; λ変数=π` with LF, time fell 35.6%.
On ten copies of `利用者の氏名と住所を確認する`, time was within noise
(-0.9%, 16 of 25 faster) and retired instructions rose 0.5%.
The native program stayed at 50,408 bytes with unchanged median peak
footprint. A Wasm export checking the prefix and XID flags grew 59 bytes.

## Validate mixed UTF-8 in generated Full programs

At 4d1b1303c1 concatenate regular `.lyr` files recursively in sorted path
order without separators for each tree below. Read once into a byte vector,
call `str.from_utf8` on that slice floor(18,000,000 / byte length) times,
and sum the lengths or first error offsets. Check the total and exit status
against strict UTF-8 decoding on every run. Use two warmup pairs and 25
alternating release pairs on the M2 Max including startup and input. Times
are process medians. Changes are medians of paired ratios.

| Input | Before ms | After ms | Paired time | Retired |
| --- | ---: | ---: | ---: | ---: |
| lyren/std/text | 6.685 | 6.460 | -3.8% | -4.5% |
| tests/stdlib/text | 7.006 | 6.699 | -4.6% | -8.2% |
| tests/stdlib/text/normal/edges.lyr alone | 7.483 | 6.844 | -8.7% | -18.2% |
| lyren/examples/editor | 6.506 | 6.406 | -0.7% | -3.8% |
| lyren/syntax | 6.176 | 6.195 | -0.6% | 0.0% |

The first two trees improved in 20 and 23 pairs. The last two improved in
15 and 14 pairs, too close to call. The paired 64-bit loads, OR and high
bit mask still skip 16 clean bytes. A nonzero mask now guarantees a high
byte within the pair, so a byte scan can reach it without repeatedly
loading overlapping pairs. Resume paired loads at a second ASCII byte
when there are at least 16 bytes left there.

Repeating `日本語の文、élève 👩‍💻.` with LF 350 times took 8.3% less time.
Repeating `let foo := abc 1234567890 abcdefghijklmnopqrstuvwxyz // π.`
with LF 64 times took 25.2% less. Dense Japanese and an ASCII lexer file
changed less than 0.5%. With 300 copies of N ASCII a's followed by é,
N = 1, 2, 7 and 15 saved 14–52%, but 17 and 33 took 3.7% and 1.9% longer.
An invalid FF byte followed by 48 a's cost 2.5% more at the start and
38.9% less after 15 a's. Native size stayed at 33,896 bytes, peak
footprint rose one 16 KiB page and the Wasm probe stayed byte-identical
at 571 bytes. Applying the same walk to Wasm cost 107 bytes, exceeding
the command bounds for pi and ends. Keep the compact path for Wasm.

## Classify Unicode scalars in Full

At dc326fbe56 read each file once as UTF-8. Apply `utf8.fold` with an
integer score. Add 1 for `unicode.letter`, otherwise 2 for `unicode.digit`,
otherwise 4 for `unicode.punctuation`, otherwise 0. Repeat the fold
floor(250,000 / byte length) times. Check the total against an independent
count of Unicode categories L, Nd and P and check the exit status each time.
This measures standard library classification on source text, including
process startup and input. The compiler has separate classification rules.

On the M2 Max use two warmup pairs and 25 alternating release pairs. Times
are process medians. Changes are medians of paired ratios.

| Input | Before ms | After ms | Paired time | Retired |
| --- | ---: | ---: | ---: | ---: |
| lyren/syntax/lexer.lyr | 21.483 | 6.454 | -69.9% | -91.7% |
| lyren/std/text.lyr | 21.027 | 6.122 | -70.8% | -91.4% |
| lyren/cli/separate.lyr | 20.874 | 6.276 | -69.8% | -91.6% |
| lyren/std/README.md | 18.831 | 6.055 | -68.0% | -90.6% |
| tests/stdlib/text/normal/edges.lyr | 21.600 | 5.890 | -73.2% | -91.8% |
| lyren/std/text/normal/forms.lyr | 24.097 | 6.554 | -72.8% | -92.6% |

All six improved in every pair. On 24 passes through U+0000 to U+00FF
as one input the saving was 67.4%. On ten copies of
`利用者の氏名と住所を確認する` the saving was 10.6%. A pilot with only
the direct tag index cost 6.5% more on that Japanese input. Packing
the four digits of each search key into one word brought the time down.
The seven-byte stride exercises unaligned loads. On AArch64 the key
starts with one guarded `ldr w`, a subtraction and masks. The native
program stayed at 50,408 bytes with unchanged median peak footprint.
A Wasm probe of categories and eight predicates grew 193 bytes.

## Map whole strings with Unicode case rules

At d84948d394 read each UTF-8 file and its expected output once, separated
by NUL. Apply one operation floor(150,000 / input byte length) times and
compare the full result on every pass. Use Python's Unicode lower, upper
and casefold for these inputs. For title, leave the prefix before the
first cased character alone, title that character, then lowercase the
suffix with a cased left neighbor. Check the count and exit status.

Use two warmup pairs and 25 alternating release pairs per operation on
the M2 Max. The table gives median paired changes in process time,
including startup, input and comparison. Every measured pair improved.

| File | Lower | Upper | Fold | Title |
| --- | ---: | ---: | ---: | ---: |
| lyren/syntax/lexer.lyr | -51.6% | -53.8% | -62.8% | -54.3% |
| lyren/std/text.lyr | -50.9% | -52.4% | -62.0% | -53.0% |
| tests/stdlib/text/normal/edges.lyr | -52.3% | -54.7% | -62.1% | -54.6% |

For the lexer the lower median fell from 11.337 to 5.488 ms, with
86.3% fewer retired instructions. A scalar ASCII shortcut alone saved
42.7% in a pilot. The eight-byte path combines two word loads, tests
the high bits and reuses the letter mask from `text.ascii`. An ignorable
eighth byte needs a shorter step to retain the context of a later sigma.

For 350 copies of `日本語の文、ÉLÈVE 👩‍💻.` with LF the savings ranged from
7.7 to 12.9%. For 155 copies of `利用者の氏名と住所を確認する` the time
changed by at most 1.1% and retired instructions rose by 0.4–1.9%.
Each single-operation executable stayed at 50,408 bytes with unchanged
or one page lower median peak footprint. A separate test of all four
operations grew from 50,408 to 66,920 native bytes and from 15,183 to
16,030 Wasm bytes.

## Reduce UTF-16 adjustments in mixed blocks

Use the [UTF-16 counts and positions](#utf-16-counts-and-positions-on-apple-m2-max)
workloads above with `lyr build --release`, 1,536 counts or 2,048
midpoint lookups. At 220f410ab4 concatenate the regular `.lyr` files
recursively in sorted path order without separators in each tree. Check
the UTF-16LE lengths, byte positions and exit status on each run. On
the M2 Max use two warmup pairs and 25 alternating pairs. Times include
startup and input. Each cell shows the two process medians in ms and
the median paired change. Every tree improved in all 25 pairs.

| Input | Count | Midpoint |
| --- | ---: | ---: |
| lyren/std/text | 21.585 → 18.806 (−13.2%) | 18.142 → 15.373 (−15.2%) |
| tests/stdlib/text | 23.882 → 20.226 (−15.7%) | 20.382 → 16.639 (−17.8%) |
| lyren/examples/editor | 9.642 → 8.940 (−7.9%) | 8.914 → 8.109 (−9.0%) |
| lyren/syntax | 30.421 → 27.094 (−11.1%) | 26.998 → 23.289 (−14.0%) |

Retired instructions fell 12.2–18.3%. The eight 64-bit loads remain.
A mixed block skips adjustments for each clean pair of words. Add the
base count once before reducing. An overlapping final word uses a
variable right shift to exclude already counted bytes. A pilot using
NEON to seek the first high byte took 12–17% longer on the lexer.

Streaming complete lines in about 4 MB of repeated text, lexer, guide,
patch or editor test source changed by −0.3 to −2.1% with 13–20 wins.
Counts and positions on 63–65 ASCII bytes changed by at most 1.4%.
The three native programs stayed at 33,896 bytes. Median peak footprint
was unchanged for counts, down one 16 KiB page for positions and up
one for lines. The Wasm count and position probe grew 106 bytes.
