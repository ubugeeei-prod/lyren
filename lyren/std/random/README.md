# Random numbers

Generators with a seed, and the protocol of secure entropy. This package is
`//std/random`. It has the libraries `random` and `entropy`. Run
`lyren test //std/random:spec` to check them.

## Secure entropy

[entropy.lyr](entropy.lyr) implements random.entropy of
[library profile 1](../../.x/spec/19-services.md#cryptographic-services) on
top of the exact transfers of [io](../io/README.md), so a target that finishes
a request names `//std/io` too. A target declares `live_entropy`, an OS,
hardware or platform service that the caller holds and reads, or `no_entropy`.
`entropy service region` is the read_exact transfer of the whole region that
the caller finishes with its service, or `entropy_unavailable` without a
service. A seeded generator, a clock or a constant cannot stand in: the states
and streams of random.lyr have other types, and C0 rejects
`entropy (source_of s) region` with E11. `entropy_bytes request region` then
hands out `secure_bytes region` only when every byte came from the service; a
short, failed or overreported read is `entropy_incomplete` with the transfer's
progress error and hands out no bytes, so nothing the service did not write is
used and nothing is padded. A request that is still pending counts as
incomplete too. S0 has no host entropy import, so the service in the
[entropy program](../../.x/tests/services/README.md) is scripted.

## Deterministic generators

[random.lyr](random.lyr) implements random.seed, random.step,
random.rng.fill_bytes and random.distribution.sample of
[library profile 1](../../.x/spec/19-services.md#required-operation-contracts)
for one pinned generator. There is no default algorithm, implicit seed, host
entropy or clock: a caller names the generator and gives every seed byte.

| Operation | Contract | Result |
| --- | --- | --- |
| `seed g material` | random.seed: exactly `seed_bytes g` bytes, least significant first | `seeded` with a `deterministic` state, or `seed_failed (seed_length (needed, given))` |
| `generator_step s` | random.step, pure | `stepped (word, successor)` |
| `source_of s` | a byte stream of s with nothing held back | `byte_source` |
| `fill_bytes region b` | random.rng.fill_bytes into the whole region | the successor `byte_source` |
| `sample d budget s` | random.distribution.sample of `uniform (low, high)` with at most `budget` draws | `sampled (item, successor)`, or `sample_failed` with `empty_range (low, high)` or `draws_exhausted` and the state after the draws |

The one generator, `counter32`, is the test-only fixture of the profile,
version 1: its four-byte little-endian seed is the first word, and each
step emits the word and adds one modulo 2^32. It is not a production
generator. A stream serializes words least significant byte first and
keeps the bytes of a word that a region had no room for, so reads of 3
and then 5 bytes from seed `ff ff ff ff` give `ff ff ff` and then
`ff 00 00 00 00`. An empty region steps nothing. States and streams are
values: reading one stream twice gives the same bytes. A deterministic
stream cannot fail, so fill_bytes returns its successor rather than a
result. `generator_step` is random.step under another name, because
traversal.lyr already declares `step`. The
[counter program](../../.x/tests/services/README.md) checks
services_counter.

`uniform (low, high)` gives every word of [low, high) the same
probability. Taking a word modulo the width would favor the 2^32 mod
width smallest remainders, so `sample` rejects that many of the smallest
words and draws again, and maps the rest by remainder. A rejected draw
still steps the state, and a failed sample returns the state after its
draws, so the next sample resumes there. Rejection is unbounded for a
source that keeps emitting small words: counter32 from 0 rejects
2147483647 words before the first item of a width of 2147483649. Each
call therefore takes a budget, and spending it fails as `draws_exhausted`
rather than returning a biased item. A width of 2^32 cannot be written
as a half-open range of words, and there is no other distribution yet.
The [sample program](../../.x/tests/services/README.md) checks the
rejection, the budgets and the edges of both.
