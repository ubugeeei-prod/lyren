# Native trimmer checks

Use the [binder cases](../../../tests/compiler/binder/input.lyr) and
the checks below with the same native filter. Compare output bytes as well
as exit status. A failed read can leave output from earlier chunks.

## Chunk boundaries

To check the end of the stream, send 65,534 copies of `a` followed by
`/` to [trim](../trim/main.lyr). The slash ends the first chunk. At EOF the
[scanner](../trim/trim.lyr) must return it in the output span of the
empty final chunk. Expect all 65,535 bytes and exit zero. Repeat with a NUL
after the slash. Expect only the 65,534 copies of `a` and exit one.

A block with no output can still need more input. Send `//`, then 65,533
copies of `x`, followed by LF and `b`. Expect just LF and `b` and exit
zero. Change that LF to a NUL. Expect no output and exit one, even though
the first full block was a comment.

Check all four output remainders with `abcde`, `abcdef`, `abcdefg` and
`abcdefgh`. Append `//x` without LF to each input. Only the letters
before the slashes should appear, in order, with exit zero. Repeat with
65,528 copies of `a` before each input to put the tail near the chunk
boundary. A partial word must never include bytes of the comment.

For every tail length from zero through fifteen, repeat `abcdefghijklmnop`
zero times, once and 4,094 times, then append that many bytes from the
start of the alphabet. Append `//discard`. Expect only the letters and
exit zero. Replace the comment with byte 128. Expect no output and exit one.

To exercise a group ending at the last byte of the buffer, start with
65,534 copies of `a` and a slash. Follow with 4,095 copies of the same
sixteen letters and each tail above. Repeat with a space in place of the
slash. All bytes must survive. Append NUL and repeat. Expect exit one and
only the initial 65,534 letters, except with a fifteen-byte tail. In that
case the second chunk emitted all 65,536 bytes before the invalid chunk.

Check the two-byte path in the body of a line. After `ab`, try each
byte from 94 through 127 followed by LF. Expect the entire input.
Repeat with byte 128 instead. Expect exit one and no output. A closing
`]` still changes grouping. In `a :=\n  [abc]\nnext\n  name`, expect
`a:=\n  [abc]\nnext\nname` (replace each `\n` with LF).

For the four-byte path start with `zabcd` and replace each of the last
four bytes in turn with 93, 94, 127, 128 and zero. Bytes 93 through 127
must survive, including the closing bracket. Both invalid bytes reject
the whole chunk. Repeat with 65,532 copies of `z` in place of the first
one. A bad fourth byte now rejects the second chunk only.

Try `a abcd`, `0 abcd` and `] abcd`. The first two spaces separate words.
Only the last space disappears. Try the same lines with 65,533 copies of
`z` in front. The space now ends the first chunk and must still give the
same result.

An incomplete input word can end the stream or fill the chunk.
Send 65,533, 65,534, 65,535 and 65,536 copies of `a` to the trimmer.
Expect the original bytes each time. Append a byte of value 255 to
each input and repeat. All four must exit one. The first two write
nothing and the last two write exactly 65,535 copies of `a`.

Repeat the alphabet from `a` through `p` and cut it at every length
from eight bytes before to nine bytes after both the first and second
chunk boundaries. The answer must match exactly, including each partial
word. Append NUL, 128 or 255 and expect only the completed chunks with
exit one. Also try each byte from 128 through 255 and NUL at each of
the first eight offsets, both at EOF and followed by enough letters to
fill that word. No bytes of these short inputs may be emitted.

## Indentation across a chunk boundary

Start with 65,531 copies of `a`, then `:=`, LF, six spaces and `b`.
Append LF, `next`, LF, two spaces and `c`. The first space ends a chunk.
Expect all six spaces before `b` and neither space before `c`. Repeat
with one fewer `a` so the first two spaces fit together. Try a tab or
CR in place of the first space. Keep that byte in the answer as well.
Insert byte 128 after the six blanks. Only the first 65,535 bytes may
appear, with exit one.

For a large block, start with `a :=`, LF, two spaces, `(` and LF.
Append 94,000 lines of twenty spaces followed by `b` and LF, then
`)` and LF. Only the space before `:=` disappears. Expect all 2,068,010
bytes and exit zero. Reading the indentation one byte at a time exhausted
the filter after 1,638,374 bytes. With 70,000 lines both versions must
return 1,540,010 bytes. Move the opening parenthesis onto the first
line, as in `a := (`. The indented lines now start outside a block,
so all twenty spaces must disappear. With 94,000 lines expect 188,007
bytes and exit zero. The single-byte scan exhausted the filter after
172,777 bytes in this case.

## A large joined input

Join [generate.files](../../generate/generate.files) with the packed
workspace tools. From the repository root run
`bash .x/join.sh --tools "$tools" lyren/generate/generate.files`.
Repeat with [check.files](../../elaborate/check.files). Feed each entire
join to the native trimmer in one process. The filter used to exhaust its
fuel before the last chunk of both units. On `0fc38caac5` the generator
gave 1,375,609 of 1,449,491 expected bytes and the checker gave 1,372,168
of 1,440,076. Use the split references below when the sources change.

For a reference, divide the same join at the start of a top-level
`let` after its midpoint, outside any open group. Keep the preceding LF
in the first part. Trim each part separately and concatenate the replies
without inserting a separator. Repeat with a split after the first third.
Both references and the single run must agree byte for byte and exit zero.

Extend the generator join with LF and 144,000 bytes starting at the
`let` used for the midpoint split. Compare the extended join with two
split references as above. On `1a85695043`, writing one word per step
exhausted the filter after 1,531,147 bytes. Decoding four words together
returned all 1,566,730 bytes. A one- or two-word call to the full module
can exhaust the filter even sooner.

On `cb376dafd7`, repeat with 160,000 extra bytes. Retaining or dropping
pairs of leading blanks returns the full 1,585,519 bytes. The single-byte
indentation scan stopped at 1,531,114. Check both split references even
when the joined sources grow and the byte counts change.

On `ad96dff8a9`, use extensions of 192,000, 224,000 and 256,000 bytes.
Expect 1,610,379, 1,634,577 and 1,659,854 bytes. The pair reader passed
the first case but exhausted its fuel at 1,581,539 bytes on the last
two. The word reader must complete all three.

## Historical S0 adapter checks

Compare `trim_output` with the `trim_block` compatibility interface in
[the full module](../trim/trim.lyr). Use separate native callers with
the default S0 arena. Allocate one 65,536-byte buffer, fill offsets
1 through 65,535 with `a` and start at `initial ()`. Pass stop 65,536
and EOF false. Require a continuation and 65,535 output bytes. Reuse
the scanner and the same buffer without copying it. All bytes remain
`a`, including the last input byte.

After 0, 1, 8 and 22 calls, find the largest final `alloc` that succeeds
in a fresh run. Write its size modulo 256 and retry with one more byte.
The extra byte must fail. With the current native lowering, `trim_block`
leaves 24 fewer bytes per call for that allocation. The stream path
must leave the same space as at zero calls. Repeat with stop 2 and
24,000 calls to separate allocation growth from per-byte fuel use.
