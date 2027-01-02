# Native checks for inline cache reads

[inline.lyr](inline.lyr) runs the [native replay](cache_batch.md#compare-native-reads-with-the-proof)
in the Linux and Darwin workflows. The packaged driver runs three cold
workers. A private build of the helper replaces only the path to curl.
The test compares one ordered request against three single-target directory
writers and every installed B0 against the corresponding clean compilation.
It exercises the binary parser, host hash provider, parent and worker pipes
and installation. The optional loopback run uses the original helper too.

[inline_reads.lyr](inline_reads.lyr) [traces](read_trace.lyr) each cursor,
slice, range, buffer size and digit load in a separate helper. The
[read proof](../../../tests/dependent/cache_reads.lyr) relates the eight
field ranges and observed bytes to the original record.

[inline_origins.lyr](inline_origins.lyr) [traces](origin_trace.lyr) slot loads
and `checked_part`. The [origin proof](../../../tests/dependent/cache_origins.lyr)
checks every frame and omission against the widths, payload, claims and
independent hashes. A failed last provider result must suppress the reply.

[inline_provider.lyr](inline_provider.lyr) [traces](provider_trace.lyr)
the four-hit packet. It matches labels to arguments, stored digests to
input lines and independent hashes, and output to the origin run. The
[provider proof](../../../tests/dependent/cache_provider.lyr) checks slot
offsets, decimal names and the final cursor. Swapping lines for identical
bodies must suppress the reply. With variable-width names `part_keys`
rejects all short prefixes and single NUL substitutions.

## Inline file staging

[inline_staging.lyr](inline_staging.lyr) builds another copy of the
origin helper with [probes](staging_trace.lyr). Run the
[inline replay](cache_batch.md#compare-native-reads-with-the-proof)
to produce `stage-0.bin` through `stage-6.bin` and `staging.lyr`.
The first five runs reject a zero first width, three truncated payloads
and one trailing byte. They stage zero through four files respectively.
No hash command may run. The next run removes the last LF from the real
provider result. Only the final run may return the index and frames.
Its stdout must match `origin-2.bin`. Its staging log must be identical
to the preceding run, including the releases after provider rejection.

The helper writes the borrowed destination to fd 3, then seven u32s per
row giving the source address, width, new file number, cursor, both
`dup2` operands and the argument to `hash_arg`. At provider entry the
probe checks each slot's cursor before seeking and records the descriptor,
length and exact file bytes. It restores the cursor before the command.
After each successful close the probe requires EBADF on seek and records
the closed number. The fixture checks that the borrowed destination still
supports seeking and closes it separately.

The [proof](../../../tests/dependent/cache_staging.lyr) uses the opened
numbers with independently specified input bytes. It checks the calls,
distinctness, file views and reverse close order. Removing one release
or changing the final byte of a file view must give E37.

## Hash inputs after exec

[inline_exec.lyr](inline_exec.lyr) starts the [child probe](descriptor_trace.lyr)
through `start_capture`. Before opening files it seeks on descriptors 3
through 31. Zero means EBADF, one means position zero and two means any
other result. The fixture checks only the four inputs and five private
descriptors and rejects any of those outside this range.

Each `exec0.bin` through `exec3.bin` holds this 32-byte table and the
four file views in argument order. Compare with the parent before
hashing. The child restores all four cursors. The first run then execs
the real provider. The others replay its accepted stdout with exit 7,
one byte on stderr or both. Each `capture-*.bin` inserts the record
and capture descriptors, raw status, length-prefixed stdout and stderr
and a word on entry to the parser before the four close events.
Only the first run may enter the parser or return an index.

The parent checks for ECHILD on a second wait and EBADF on both
capture descriptors after `finish_capture`. In `exec.lyr` the
[proof](../../../tests/dependent/cache_exec.lyr) checks the inherited
views and all four parser decisions. Giving the diagnostic channel
the second input's actual descriptor, changing a body byte or reversing
any one of the four decisions must give E37.

Two more runs combine the child, parser and output probes. The
[pipeline proof](../../../tests/dependent/cache_pipeline.lyr) checks
`whole.lyr` (four frames) and `mixed.lyr` (two omissions) against
[three independent observations](../../../tests/dependent/cache_sample.lyr).

## Inline packet checks

Before the builds the test calls operation 60 directly. For 46 small
packets it compares the entire output with an independently assembled
index and checked frames. The [framing proof](../../../tests/dependent/cache_frames.lyr)
checks a partition or rules out every partition. [inline_words.lyr](inline_words.lyr)
reads each width as four bytes and again with the native word load.
The proof must account for both readings. Another 51 packets exercise
the size guard, including every short inline header and the 8 MiB limit.

[inline_index.lyr](inline_index.lyr) tries every key list length from
0 through 320 bytes. Only 128, 192 and 256 may reach the transport,
and only with valid fields. It then exercises ordinary replies, the boundaries
of each index field, the four tag positions and all 256 byte values in
action fields. The native reply selects which claim the checker must
verify against the [index model](../../../tests/dependent/cache_index.lyr).
The helper checks syntax here. The driver checks which action a row names.

For each well-framed build the test projects claims from the fixture and reads
the actual outcome from the driver's ordered JSON records and files. The
checker must accept three equalities and reject a changed hit with E38.
[shared.lyr](shared.lyr) requires E37 when a hit demands a conflicting row.

[inline_selection.lyr](inline_selection.lyr) repeats each well-framed build with
probes in a private [helper](transfer_trace.lyr) and [driver](delivery_trace.lyr).
It compares the three [inherited files](descriptor_trace.lyr) with the staged
bytes and checks the [handoff](../../../tests/dependent/cache_handoff.lyr) twice.
The [transfer proof](../../../tests/dependent/cache_transfer.lyr) uses that same
run for the [selection proof](../../../tests/dependent/cache_selection.lyr),
both messages, status and file. The reports and all three B0 files must match
the control. A changed digest or fallback image must fail with E37 even on a miss.
The [comparison proof](../../../tests/dependent/cache_comparison.lyr) covers
the word arithmetic. The replay changes each of the 64 action bytes and each
of the 64 digest bytes separately and checks that the next exact match wins.

[inline_windows.lyr](inline_windows.lyr) builds a separate copy of the
[record store](../native/records.lyr) with [probes](window_trace.lyr)
on the window and word calls. It checks the exact load sequence for a
match and every first differing byte on all four combinations of resident
and file records. The [window proof](../../../tests/dependent/cache_windows.lyr)
checks the returned bases and every word in the full comparisons. Neither
the packaged driver nor the HTTP helpers contain the probes.

The 61 packets cover six row orders and eight sets of damaged bodies,
four duplicate cases, one unrelated key and eight more cases in which
two actions share a digest. Six malformed packets separately require
local builds without retries. The replay checks the mapping of bytes to
labels on these fixtures. The probes, native loads, digest provider,
compiler, checker and host operations remain outside the proof.

## Reuse after an unused body edit

After an S0 library edit the [driver](../body_keys.lyr) can skip the
shared index if it still holds an intact product for this generation.
The [comparison](../cache_selection.lyr) requires two nonempty tables
with the same number of complete 12-byte rows. Each row gives a start,
exclusive end and result tag. Each span must start at or after the previous
end, contain at least one byte and fit its source. Compare each preceding
gap and the final suffix byte for byte. Tags must match and lie in 0–5.
The two bodies at a given position can have different lengths.

For short gaps, the [comparison](../cache_selection.lyr) keeps one 16 KiB
window per source in the driver's existing scratch space. Each cursor can
cross a window boundary independently. A longer gap uses both windows
and leaves both cursors past their old contents. The [replay](inline_relocation.lyr)
changes 512 unused bodies, checks the clean B0 bytes and rejects a retained
byte change on either side of the boundary in either source.

The [body filter](../../compiler/body_key.lyr) uses C0's worklist to propose
unused bodies. An empty table costs no second scan. Before publishing any
row, the [independent scan](../../compiler/suite_closure.lyr) checks that
`main` is marked and each marked function ends at a Return. Calls and
branches leaving a marked body must reach a marked entry or the trusted
runtime. This check reads the original instructions and does not rely on
the worklist's recognition of tail calls. A failed check drops every row.

In the [consumer proof](../../../tests/dependent/cache_consumers.lyr)
each text identifier denotes exact bytes and length. On a hit,
`compare_units` supplies equality of the retained gaps, tags and suffix.
For each checked source, `removable` requires that erasing one body after
the preceding erasures preserves the clean outcome. With fixed tools and
other inputs, `erase_sound` composes those steps and `consumer_equal`
relates the two clean outcomes through the same erased unit.
`consumer_delta` proves the contact and result together. A hit skips the
index. A miss asks for the full current key. Both preserve the generation
and clean outcome for every history of checked replies.

The [reachability proof](../../../tests/dependent/cache_reachability.lyr)
uses [`covers_calls`](../../../tests/dependent/cache_results.lyr) to show
that every finite path from the root ends at a marked entry, even with
cycles. In `compile_live` each read of a function requires such a path.
`isolated` assigns each removal an unmarked entry and requires that it
leave all other entries unchanged after earlier removals. `marks_sound`
derives `removable` for any writer restricted to those reads. Given the
same logical call relation and fixed inputs, `marked_edits` supplies the
`obligations` of `consumer_delta` with separate mark sets for the two units.

After `./x boot`, check the common lookup proof and consumer in one unit.
The lane proofs use a separate checker arena.

```bash
unit=$(mktemp -d "$PWD/.work/consumer.XXXXXXXX")/consumer.lyr
sed '/^\/\/ End of the common prefix/,$d' tests/dependent/shared_cache.lyr > "$unit"
cat tests/dependent/cache_consumers.lyr >> "$unit"
sed -n '/^let route : type 0/,/^\/\/ End of call coverage/p' \
  tests/dependent/cache_results.lyr >> "$unit"
cat tests/dependent/cache_reachability.lyr >> "$unit"
"$(cat .work/boot-path)" check --dependent "$unit"
```

[inline_results.lyr](inline_results.lyr) changes the proof inputs one at
a time. In a private copy of the filter it disables the worklist edge for
tail calls. For `main` calling `middle` and `middle` jumping to `leaf`, the
packaged filter must return exactly one unrelated body. The altered filter
must return nothing. The [shared directory test](shared.lyr)
changes two bodies in opposite length directions, corrupts the local
image and then changes an inferred result type. It expects local reuse,
restoration and a fresh build in that order.

The proof starts with decoded segments and logical function identities.
It assumes that the native scan represents the relevant edges, that each
source span belongs to the stated entry and that erasure preserves other
entries. The next proof covers the relocation step of C0 emission.

## Relocation after an unused edit

In the [relocation proof](../../../tests/dependent/cache_relocation.lyr),
`placed` shows that the destination computed by
[`shake_index`](../../bootstrap/c0/core/emit.lyr) is the sum of the retained
widths and never exceeds the original position. Twice the raw instruction
count must fit in a u32 so the intermediate addition fits too. Both
[C0](../../bootstrap/c0/core/layout.lyr) and
[wide C0](../../bootstrap/c0/core/layout.wide.lyr) have lower limits.

Given room for the raw image, `write_exact` derives the destination byte
offset from the u32 expressions in `move_code`. The `unread` proof bounds
the five-byte write between the start of the instruction array and the
next unread row. Even when a row stays in place, `move_code` reads both
the opcode and the word before storing either.

The model follows the unsigned tests in `move_code`. A fixed operand or a
runtime address stays unchanged. A local branch keeps its offset within
the moved function. A branch to another function uses that entry's saved
destination, even when subtracting the caller's start wraps around.
`rebuilt` shows that two copies give identical bytes under a common header
and encoder if the surviving opcodes and logical operands agree in order.
`two_layouts` proves this agreement for a conditional, a forward jump and a
backward call with arbitrary amounts of dead code before and between the
two functions, subject to the size bound.

After `./x boot`, check the proof alone.

```bash
unit=$(mktemp -d "$PWD/.work/relocation.XXXXXXXX")/relocation.lyr
cat lyren/std/proof/{numbers,words}.lyr \
  tests/dependent/{cache_streams,cache_relocation}.lyr > "$unit"
"$(cat .work/boot-path)" check --dependent "$unit"
```

The [native replay](cache_batch.md#compare-native-reads-with-the-proof)
includes a [test](inline_relocation.lyr) that grows one unused body and
shrinks another in [one program](relocation_input.lyr). The body filter
must allow reuse and both clean `c0_wide` outputs must match. Editing a
live literal must prevent reuse and change the output.

In the trial directory, `old.bin` and `now.bin` come from a private
[probe](relocation_trace.lyr). Each file contains the following records.
All words are little-endian u32s.

1. Runtime length, raw count and retained count in instructions, then
   the byte offset of the instruction array in the arena.
2. One word per raw instruction giving the destination at marked entries
   and zero elsewhere.
3. The raw B0 image including its four-byte header.
4. Four arena offsets per retained instruction, in execution order. The
   opcode and operand loads precede the opcode and operand stores.
5. The final B0 image including its header.

The replay reconstructs function boundaries from Returns, checks every
retained instruction and all four offsets, and compares the final image
with unmodified C0. A wrong stride or an extra byte in the write bound
must fail the proof.
Run `lyr check --dependent` on each of `old.lyr` and `now.lyr` to recheck
the [placements and five branches](../../../tests/dependent/cache_relocation_trace.lyr).

The general proof still assumes well-formed blocks and correct table reads.
It does not show that earlier C0 steps such as inlining and linking preserve
the symbolic stream, or that native memory operations implement the model.
Connecting source byte offsets to segments and a saved image to its build
remains open.

## Test reports

The same replay runs [inline_results.lyr](inline_results.lyr) against a
shared directory. It checks the [proof and native guards](../shared_results.md#what-the-proof-covers)
for cached test reports, including missing results and incorrect lane receipts.
These cases use the packaged driver and need no HTTP server.
