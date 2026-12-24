# Standard library

This package exercises the same package module and test runner as
application packages. Its [.config.lr](.config.lr) lists the five
libraries of the table below and the suite, and each function in the
table is a `{public}` binding of its library. Run `lr test //std:spec` at
the workspace root or in a member. The suite links those libraries
before evaluating its named cases. It is also a dependency of the
workspace check task.

The [plan of the standard library](surface.md) lists every module that the
library will provide, what exists today and the order of work. The
libraries on this page are the S0 stage of some of them. The
[functional library](functional.md) is the design of its algebra, folds,
optics, parsers and property tests.

| Function | Contract |
| --- | --- |
| utf8_valid_prefix | Returns the byte length of the longest well-formed UTF-8 prefix. Compare with the input length to check a whole buffer. |
| checked_add, checked_sub, checked_mul | Return exact n on success or overflow when the unsigned 32-bit result is out of range. |
| checked_shl, checked_shr | Return shifted n for a count below 32 or invalid_shift for any other count. Bits moved past either end are discarded. |
| check_divisor | Returns nonzero d, the evidence for a nonzero divisor word, or zero_divisor. |
| div, mod, quot, rem | Divide a word of an `int w` or `uint w` format by checked evidence with floor or truncation. Never fail. See [integer division](#integer-division). |
| read_container, admit, fault_name | Locate the checked interface of a Container 1.0 artifact for a target, or report a miss or the named framing fault. Admit it only with a matching digest. See [development containers](#development-containers). |
| target_descriptor | Spell the canonical target descriptor whose digest is a container's target identity, or none for noncanonical fields. |
| from_utf8, text_slice | Borrow a whole region as UTF-8 text or report the first invalid sequence. Slice text by a half-open byte range at scalar boundaries. See [borrowed text](#borrowed-text). |

The UTF-8 scanner accepts embedded NUL. It stops at the leading byte of a
truncated or invalid sequence. It rejects overlong encodings, surrogates,
standalone continuation bytes and values above U+10FFFF. This API does
not normalize text or count grapheme clusters.

The word libraries below are plain S0 that a program joins before its
own code, so their top-level names share one namespace: C0 rejects a
duplicate top-level name (E15) and a local or input named like any
top-level one (E17). Any of them must join with any other, so a new
name has to be checked against all of them, not only against the files
its own tests join. The CLI suite builds the transfer programs with
io.lr and random.lr joined, since a type of io.lr once shared its name
with a local of random.lr.

## Integer division

[division.lr](division.lr) implements the
[division contract](../.x/spec/16-division.md) for fixed-width integers
held in a word. `int w` and `uint w` make a format for widths 1 through
32. A value keeps its two's complement bits in the low `w` bits and zero
above them. Bind a format once, since making it doubles a weight per bit.

```lr
let main :=
  | (_ : u32) -> (
    let byte := int 8;
    match check_divisor 3 with
      | nonzero divisor3 -> write (div byte 249 divisor3)
      | zero_divisor     -> write 90
  )
```

Here 249 is the word of -7, so this writes 253, the word of -3.
`div` and `mod` round the quotient down, `quot` and `rem` truncate it.
Signed and unsigned formats share one definition: the library divides
magnitudes, then gives the results their signs. The minimum divided by
-1 gives the minimum and remainder zero for both pairs, without a
trapping division.

`check_divisor` is the one zero test. It reads the word once and
returns `zero_divisor`, where full Lyren infers `fail zero_divisor`, or
`nonzero` with a `divisor`. The four operations take that evidence, so
none tests the divisor again or can fail, and each divides by exactly
the checked word. A later read of a changed place needs its own check.
S0 cannot seal the `divisor` wrapper: a forged `divisor 0` reaches the
machine division, which traps.

`literal_word` elaborates a sign and a magnitude, returning `in_range`
or `out_of_range` and never wrapping. `word_parts` gives the sign and
magnitude of a word. An operand with a bit above its width, or a width
outside 1 through 32, traps by a zero division, so `//compiler:cost`
reports no effect and no allocation for any of these functions. The
[division programs](../.x/tests/division/README.md) check every pair of
each format up to width 8 against an independent oracle, and the
boundary words and literals of every wider format against closed forms.

## Development containers

[container.lr](container.lr) reads the framing of
[Container 1.0](../.x/spec/34-artifacts.md#container-10) from one region
holding the whole artifact. `read_container artifact target` takes the
32-byte target identity and returns `framed` with the interface section,
`target_miss`, or `rejected` with a `container_fault`. It checks the
size limit and the 48-byte header first, then the target, then each
index entry in order, and finally that the payloads end the artifact.
So damaged headers are faults even for another target, and the first
bad entry decides.

| Checked | Fault |
| --- | --- |
| at most 1 GiB, at least 48 bytes | `oversized_file`, `short_header` |
| `LYRA`, major 1, any minor | `wrong_magic`, `other_major` |
| 1 to 4096 entries, zero reserved word, room for the index | `section_count`, `reserved_word`, `short_index` |
| flags 0 or 1, strictly increasing kinds, no unknown required kind | `reserved_flags`, `kind_order`, `unknown_required` |
| equal u64 lengths below 256 MiB, payloads in index order without gaps | `compressed`, `oversized_section`, `misplaced_payload`, `short_payload` |
| one required nonempty kind 1, no bytes after the last payload | `bad_interface`, `missing_interface`, `trailing_bytes` |

The library never hashes. The caller's provider computes the target
identity from the target descriptor and the SHA-256 of the section's
stored bytes. `admit section digest` returns `admitted` with a
`verified_section` only when that digest equals the one in the index,
and `digest_mismatch` otherwise, also for a digest that is not 32 bytes.
A decoder should take only a `verified_section`. S0 cannot seal it, so
nothing stops a caller from building one by hand. A known kind other
than 1 and an unknown optional kind are skipped after their bounds are
checked. The reader copies no bytes, and its loops are self tail calls,
so the stack depth does not grow with the entry count.

`target_descriptor triple abi endianness pointer_bits features` returns
`canonical` with the bytes to hash: each name, the decimal width and the
feature list, each followed by LF. Names are nonempty printable ASCII
without space or comma. `features` holds the enabled names separated by
single commas in strictly increasing byte order, or nothing. A zero
width or any other field gives `not_canonical`, so a caller cannot hash
two spellings of one target. `fault_name` gives each fault its
constructor's name for reports.

The [std suite](spec.lr) builds containers in memory: each fault, both
sides of the count and section limits, an empty optional section, a
higher minor with an unknown optional kind and 4,096 entries. Its digests
are stand-in bytes, so it checks the comparison, not SHA-256. It also
spells descriptors and refuses unsorted, repeated and empty features
and names with a space, comma, LF or non-ASCII byte. The 1 GiB limit is
beyond C0's arena and has no case. The
[container replay](../.x/tests/containers/README.md) runs every row of
containers.jsonl with real digests.

## Borrowed text

[text.lr](text.lr) implements text.from_utf8 and text.slice of
[43-operations.md](../.x/spec/43-operations.md#storage-text-and-services)
over a region, after utf8.lr. `from_utf8 region` returns `text_ok` with a
`text_view` of the whole region, or `utf8_error` with the offset where
`utf8_valid_prefix` stops, the first invalid sequence's leading byte.
`text_slice from to text` returns `text_sliced` with the byte range
[from, to) of the same region, or `boundary_error` with the first
offending index: `to` past the end, `from` after `to`, then either end
inside a scalar. Since the view holds checked text, a boundary is an end
of the text or a byte other than a continuation byte, and slicing never
rescans or copies. Cutting the two bytes `c3 a9` at byte one reports 1,
the operations_utf row, which the [std suite](spec.lr) checks with ten
adjacent cases. text.chars is the traversal `text_chars` in
[traversal/chars.lr](traversal/chars.lr), which yields the scalars of a
view as words without copying. text.graphemes is not provided.

## Fixed storage

[storage.lr](storage.lr) implements the vector and slice operations of
[43-operations.md](../.x/spec/43-operations.md#storage-text-and-services)
for words in a caller's region. Like the [traversals](traversal/) it is
plain S0 that a program joins, outside the package manifest. Nothing in
it allocates, and no vector grows.

| Operation | Contract | Result |
| --- | --- | --- |
| `vector_in region` | an empty vector: the length word, then size / 4 - 1 item slots | `vector_ready`, `region_too_small` below four bytes |
| `try_push x v` | vector.try_push with fixed capacity | `pushed`, or `vector_full x` with the region unchanged |
| `pop v` | vector.pop | `popped x`, `vector_empty` |
| `slice_of region`, `vector_items v` | every whole word of a region, the items of a vector | `word_slice` |
| `slice_get i s` | slice.get | `found_item x`, `index_outside` |
| `split_at i s` | slice.split_at: the first i items and the rest, sharing the region | `split_into (prefix, suffix)`, `split_refused` past the end |

A vector is its region: pushing and popping write the length word, so
every copy of the vector sees the change, as a `mut vector` would. A
slice is a start and a count over a region and copies nothing. S0
cannot enforce exclusive access, so the disjointness of a split's prefix
and suffix is a property of their ranges only. The
[operations programs](../.x/tests/operations/README.md) check
operations_push and operations_split.

[deque.lr](deque.lr) keeps a double-ended queue of words in a caller's
region the same way: the index of the front item, the count, then a ring
of size / 4 - 2 slots. `deque_in region` returns `deque_ready`, or
`deque_too_small` below eight bytes. `push_back x d` and `push_front x d`
return `deque_pushed`, or `deque_full x` with the region unchanged.
`pop_front d`, deque.pop_front, and `pop_back d` return `deque_item x` or
`deque_empty`. Every operation does a constant amount of work, and a
deque of capacity zero is always full and empty, without dividing by its
capacity. The [deque program](../.x/tests/operations/README.md) checks
the order of both ends across the end of the ring.

## Ordered maps and sets

[ordered.lr](ordered.lr) implements map.get, map.insert and
set.contains of
[43-operations.md](../.x/spec/43-operations.md#storage-text-and-services)
for word keys in a caller's region, as plain S0 outside the manifest.
Keys compare with word equality and unsigned order, a lawful total
order, so there is no hash, key policy or entropy. The region holds the
count, then the entries in increasing key order: a key and a value for
an `ordered_map`, a key for an `ordered_set`.

| Operation | Contract | Result |
| --- | --- | --- |
| `map_in region`, `set_in region` | an empty container with (size / 4 - 1) / 2 entries, or size / 4 - 1 keys | `map_ready`, `set_ready`, or `map_too_small`, `set_too_small` below four bytes |
| `map_get k m` | map.get | `map_found v`, `map_missing` |
| `map_insert k v m` | map.insert | `map_inserted`, `map_replaced previous`, or `map_full (k, v)` with the region unchanged |
| `set_contains k s` | set.contains | bool |
| `set_insert k s` | add a key | `set_added`, `set_present`, or `set_full k` |

A lookup is a binary search over the sorted entries. An insert of a new
key shifts the later entries up by one, so it moves at most the whole
container. Replacing the value of a resident key keeps that key, returns
the previous value and needs no room, so it succeeds in a full map. A
new key that finds no room comes back with its value, and nothing is
written. Words have no identity beyond their bits, so keeping the
resident key and releasing the input key are not observable here. The
[map program](../.x/tests/operations/README.md) checks both containers
and compares a 60-entry map with a table indexed by key.

[hashed.lr](hashed.lr) keeps a `hashed_map` of word keys with an
explicit hash, after ordered.lr, whose `map_lookup` and `map_insertion`
it returns. `hashed_in hash region` takes a `word_hash`: `multiplicative
m` sends a key to (key × m, wrapping) mod the slot count. Equal keys
always hash alike, word equality is lawful, and nothing comes from
entropy, so the hashed-collection requirements of 43-operations.md hold
by construction. The region holds the count and (size / 4 - 1) / 3 slots
of a used flag, a key and a value; it needs 16 bytes for one slot.
`hashed_get` and `hashed_insert` probe linearly from the home slot and
visit each slot at most once, so a full map refuses a new key with both
inputs after one pass, while a resident key's value is still replaced.
Nothing is removed, so a probe stops at the first unused slot. A
multiplier of 0 puts every key in slot 0; lookups stay correct and cost
up to one probe per entry.

## Word channels

[sync/channel.lr](sync/channel.lr) models sync.send for one sender and
one receiver of words in a caller's region, as plain S0 outside the
manifest. `channel_in region` returns both ends, distinct types over the
same region, or `channel_too_small` below 12 bytes. `send x tx` returns
`sent` or `send_failed (x, reason)` with `receiver_closed` or
`channel_full` and changes nothing; `receive rx` returns the oldest item,
`channel_empty` or `channel_closed`; `close_receiver rx` drops the queued
items and returns their count. It makes no claim about threads, memory
orders or progress. The [operations programs](../.x/tests/operations/README.md)
check operations_channel.

## Counted sharing

[rc.lr](rc.lr) models `rc a` of [chapter 21](../.x/spec/21-resources.md#sharing-and-asynchronous-work)
for word payloads in a caller's region, as plain S0 outside the manifest.
`rc_table_in region limit` lays out 16-byte records after a limit word, or
returns `rc_table_refused` below 4 bytes or at limit 0. `rc_new table x`
gives one strong owner of x or `no_free_record`, with no other storage to
fall back on. `rc_clone` and `weak_upgrade` give `new_owner`, `owners_full`
at the limit or `owner_expired`, and `rc_downgrade` gives `new_weak` or
`weak_handles_full`. A failure changes no count, so no count wraps.
`rc_release` returns `owners_left n` or, for the last strong owner,
`payload_released (x, w)`: the payload for the caller to destroy, once, and
the w weak handles that still keep its record, as the
[storage obligations](../.x/spec/26-destruction.md#storage-obligations)
ask. `weak_release` frees the record once no handle of either kind counts
it. A freed record starts its next generation, so a handle kept from its
earlier payload is refused. It makes no claim about send, sync or threads,
and since S0 copies a handle freely, it trusts each owner to release a
handle once. The [operations programs](../.x/tests/operations/README.md)
walk section 6.10 of the book.

## Exact transfers

[io.lr](io.lr) implements the progress rules of io.read,
io.read_exact and io.writer.write_all of
[library profile 1](../.x/spec/19-services.md#required-operation-contracts)
as plain S0 outside the manifest. S0 passes no functions, so the library
cannot call a reader or writer. It keeps the protocol instead, and the
caller makes the calls.

| Operation | Contract | Result |
| --- | --- | --- |
| `read_exact region`, `write_all region` | a transfer of the whole region | `transfer_pending`, or `transfer_complete` at once for an empty region |
| `next_range t` | what the next call is offered | `byte_range` of the region, the first unmoved byte and the rest of the count |
| `progressed n t` | account for a call that reported n bytes | `transfer_pending` with the rest, `transfer_complete`, or `transfer_stopped` |
| `provider_error code t` | account for a call that failed | `transfer_stopped` with `provider_failed` |
| `stdio_transfer state` | finish a transfer with the process's standard input for a read and standard output for a write | `transfer_complete` or `transfer_stopped` |
| `read_offer region` | io.read: what its one call is offered, the whole region | `byte_range` |
| `read_reported n offer`, `read_failed code` | account for that call | `read_up_to index`, or `read_error` with `overreported n` or `reader_failed code` |
| `stdio_read region` | io.read from the process's standard input | the same |
| `buffered_in region`, `buffer_bytes data w` | a writer that holds bytes in the region until a flush | `buffer_holds` with the writer, or `buffer_full` with it unchanged |
| `flush w`, `flushed state w` | io.flush: a write_all of the bytes held, then the writer after it | a transfer state, then the writer emptied or holding what did not move |

A report above the offered count stops the transfer as
`count_rejected` with the prefix and the count, before any arithmetic
trusts it. Zero progress stops a read as `premature_end` and a write as
`write_stalled`. Every failure carries the prefix that has moved, and a
later call is always offered the bytes after it, never offset zero
again. The library moves no bytes itself: whether a reader really
wrote what it reported is the caller's concern, so a rejected count
says only that none of those bytes count. The
[transfer programs](../.x/tests/services/README.md) check
services_read, services_write and services_bad_count.

`stdio_transfer` is the one transfer provider in std. Each call moves the whole
offered range through S0's one-byte `read` and `write`, except that a
read stops where the input ends, so `stdio_transfer (read_exact region)`
ends as `premature_end` with the bytes the input had. S0 traps on a host
failure, so this provider never reports a failure code, and a write
never stalls.

io.read makes one call instead of a transfer, and its result is the
index where the bytes of that call end. A count above the offer is
`overreported` and never added to an index. 0 for a nonempty region is
the end of input; for an empty region it says nothing about the input.
`stdio_read` fills the region until it is full or the input ends, so it
returns the region's size until the last bytes. The
[read_once program](../.x/tests/services/README.md) checks scripted
readers and standard input.

io.flush of
[43-operations.md](../.x/spec/43-operations.md#storage-text-and-services)
needs a writer that holds bytes, which `buffered_in` keeps in a caller's
region: the bytes held run from the first one not yet written to their
end. `buffer_bytes` copies all of its data after them or, when the room
after them is too small, nothing, so the caller flushes first; data
larger than the region never fits. `flush` is the write_all transfer of
the bytes held, which the caller finishes with its writer, and holding
nothing completes at once. `flushed` empties the writer once the flush
completed and otherwise keeps the bytes from the first one that did not
move, so the next flush offers only those. A stopped flush reports its
offset in the region, as any transfer does. The
[flush program](../.x/tests/services/README.md) checks scripted writers
and standard output.

## Secure entropy

[entropy.lr](entropy.lr) implements random.entropy of
[library profile 1](../.x/spec/19-services.md#cryptographic-services)
on top of the exact transfers of io.lr, joined after it. A target
declares `live_entropy`, an OS, hardware or platform service that the
caller holds and reads, or `no_entropy`. `entropy service region` is the
read_exact transfer of the whole region that the caller finishes with
its service, or `entropy_unavailable` without a service. A seeded
generator, a clock or a constant cannot stand in: the states and streams
of random.lr have other types, and C0 rejects `entropy (source_of s)
region` with E11. `entropy_bytes request region` then hands out
`secure_bytes region` only when every byte came from the service; a
short, failed or overreported read is `entropy_incomplete` with the
transfer's progress error and hands out no bytes, so nothing the service
did not write is used and nothing is padded. A request that is still
pending counts as incomplete too. S0 has no host entropy import, so the
service in the [entropy program](../.x/tests/services/README.md) is
scripted.

## Deterministic generators

[random.lr](random.lr) implements random.seed, random.step,
random.rng.fill_bytes and random.distribution.sample of
[library profile 1](../.x/spec/19-services.md#required-operation-contracts)
for one pinned generator, as plain S0 outside the manifest. There is no
default algorithm, implicit seed, host entropy or clock: a caller names
the generator and gives every seed byte.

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
traversal.lr already declares `step`. The
[counter program](../.x/tests/services/README.md) checks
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
The [sample program](../.x/tests/services/README.md) checks the
rejection, the budgets and the edges of both.

## Proofs about paths

[path.lr](path.lr) holds the first proofs for the
[dependent checker](../compiler/dependent/paths.md). The package build
skips it. Each one is an ordinary function over `elim`, so the kernel has
no rule for it.

| Name | Input | Result |
| --- | --- | --- |
| `transport h x` | `h : a = b` between types, `x : a` | `b` |
| `symm h` | `h : x = y` | `y = x` |
| `trans h k` | `h : x = y`, `k : y = z` | `x = z` |
| `cong f h` | `h : x = y` | `f x = f y` |
| `start x` | a term `x` | `x = x`, the start of a chain |
| `to z k` | `k : y = z`, then `h : x = y` | `x = z`, one more stage |

`transport (cong f h) w` takes a value `w` of `f x` to `f y`, so a proof
about two numbers changes the type of a value that they index. The
[example](../../tests/dependent/path/carry.lr) reads a reply to one
version of a protocol as a reply to another. The fragment has no imports,
so put the library before the program:

```sh
cat lyren/std/path.lr tests/dependent/path/carry.lr > unit.lr
lr check --dependent unit.lr
```

Along `refl` each function reduces to its input. A path is used once and
stays at run time unless it reduces, so an `@ 0` path cannot be an input
of `transport` (E49). A bare `refl` gives no path type to an argument.
Name it first, as in `let same : bool = bool := refl`.

## Operations with laws

[algebra.lr](algebra.lr) is the first module of the
[functional library](functional.md#laws). It follows path.lr. A law is a
type, and a structure is an operation next to the proofs of its laws.

| Name | Meaning |
| --- | --- |
| `associative f`, `commutative f`, `idempotent f` | Laws of an operation `f : a -> a -> a` |
| `left_unit f e`, `right_unit f e` | `e` changes nothing on that side |
| `semigroup a` | An associative operation, `(f, law)` |
| `monoid a` | A semigroup with a unit, `(semigroup, (e, (left, right)))` |
| `combine m`, `empty m` | The operation and the unit of a monoid |
| `first a`, `last a` | The semigroups that keep the first or the last value |
| `flipped m` | The monoid with its inputs exchanged |
| `units_agree` | A left unit equals every right unit of the same operation |

A proof by calculation is a pipeline. Each stage names the next term and the
reason:

```lr
let units_agree :=
  | {u : level} {a : type u} {f : a -> a -> a} {e : a} (left : left_unit f e) {i : a}
    (right : right_unit f i) : e = i ->
    start e
      |> to (f e i) (symm (right e))
      |> to i (left i)
```

[undo.lr](../../tests/dependent/algebra/undo.lr) has a chain of five stages.
In [regroup.lr](../../tests/dependent/algebra/regroup.lr) a law changes the
type of a value, and the compiled program holds no trace of the proof:

```sh
cat lyren/std/path.lr lyren/std/algebra.lr \
  tests/dependent/algebra/regroup.lr > unit.lr
lr check --dependent unit.lr
```

- **Pairs, not records.** The fragment has no records yet, so the parts have
  no names: `m.0.0` is the operation of a monoid.
- **No function composition.** `| x -> f x` does not convert to `f` here, so
  composition is no checked monoid.
- **Long chains are expensive.** The checker stops without a verdict when its
  fuel runs out. path.lr, algebra.lr and undo.lr together use half of it. So
  keep a unit to a few long chains.

## Atomic orders

[sync/atomic.lr](sync/atomic.lr) states the order rules of
[memory model 1](../.x/spec/22-memory.md#operations) as types for the
[dependent checker](../compiler/dependent/). The package build skips it.
Each operation type asks for evidence that a table permits its order:
`load_order`, `store_order`, `fence_order`, or `exchange_orders` for the
success and failure orders of a comparison. A permitted order reduces
its table to `unit`, which `trivial` inhabits. A forbidden order reduces
it to `empty`, and an order unknown at the call leaves it unreduced.
Both reject `trivial` with E37. A generic definition can take
`(legal : load_order o)` and leave the obligation to a caller that
knows `o`.

The fragment has no imports, so put the library before the program.

```
cat lyren/std/sync/atomic.lr tests/dependent/atomic/memory_cas_release.lr > unit.lr
lr check --dependent unit.lr
```

This reports E37 at `trivial`. Diagnostics print reduced tables, so
`forall (p : type 0) -> p` stands for `empty`.

The checked definition receives the operations as parameters, since the
fragment has no primitives, effects or sealed modules. A definition that
declares a weaker operation type of its own escapes the tables. Cells
hold u32 and evidence stays explicit until the checker inserts implicit
arguments. Only order legality is checked. Executions, races, progress
and target support are not. See the
[memory rows](../../tests/compiler/evidence/README.md#memory-rows).
