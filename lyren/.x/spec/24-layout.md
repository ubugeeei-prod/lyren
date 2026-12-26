# Validity, layout and optimization 1

[23 · Addresses and access authority](23-provenance.md) · [Contents](README.md) · [25 · Construction in place](25-placement.md)

## A checked domain per type

Compute a layout from the closed representation type, transparent
definitions, checked representation contracts, target data layout and
layout revision. Keep size, alignment, stride, field offsets, scalar
validity domains, initialized ranges per variant, destruction obligations
and the discriminant codec together. Array stride rounds size up to
alignment. Check all size and address arithmetic. Zero-sized elements
still have a count, alignment, ownership and drop semantics.

`mem.size_of t`, `mem.align_of t` and `mem.offset_of t field` read that
layout. Each answers in bytes with the target's index type,
`uint env.target.index_bits`, as [an index](43-operations.md) has it, so a
place that expects another integer type rejects the query. The type is an
erased input. Resolve it like any other name and never evaluate it, also
when a pipeline supplies it. Every stage gives the same answer or none.

A niche is an initialized scalar encoding forbidden in every live value
of its carrier. A checked invariant may supply such exclusions. It must
hold at construction, mutation, recovery, foreign entry and every other
typed observation. Require a kernel-checked, decidable encoding with a
left inverse on live values and disjoint alternative codes. No search
timeout, local branch fact, profile frequency or assumption about a
private definition can change the layout. Intrinsic domains and explicit
checked representation witnesses are the sole inputs. Missing optional
witnesses select the conservative layout. Reject invalid declared witnesses.
Opaque clients consume a sealed layout descriptor without unfolding proofs.

For native profile 1, guarantee the following representations.

* A fixed-width integer reserves no bits for tags. Do not rely on
  serialization rules for unused high bits. A Boolean occupies one byte
  and admits 0 and 1. Floating NaNs are values.
* fin n represents naturals below n. fin 0 is empty. fin 1 is a singleton
  with zero payload bytes. For larger n use the smallest whole byte count
  covering n codes, unsigned, target byte order, with alignment of the
  corresponding fixed scalar when supported and byte alignment otherwise.
  Codes n and above are available. A narrowed index remains subject to
  checked extension before address arithmetic.
* On targets reserving zero for null, an ordinary thin nonnull reference
  uses one pointer word. Its option uses zero for none with identical size
  and alignment. Preserve provenance for some. Raw nullable pointers,
  mappings admitting address zero and linear-memory offsets do not have
  that niche. Never manufacture authority from an integer. Extra niches
  from pointer alignment require a separate checked target codec.

### Addresses and offsets

The selected target layout determines size, alignment and stride,
including in a Coda build. For the native 64-bit nonnull profile both
a thin reference and its option occupy eight bytes. An internal index
into a lowering arena is private. Materialize the declared representation
at every observable boundary, including byte views, foreign calls, inline
array stride and address observations. If this is impossible, stop before
emission. Do not report native sizes for an observable flat layout.

A target declaring 32-bit flat offsets with four-byte alignment admits
offset zero. A reference takes four bytes and its ordinary tagged option
takes eight including padding. A nonzero heap start today proves nothing
about imports, statics or later mappings. Cache layout queries by target
contract, independently of the backend selected to implement it.

## Sums

Remove only alternatives with checked empty payload types. An empty sum
is uninhabited. A sole surviving alternative uses its payload directly.
For a single payload and one or more fieldless alternatives, use a carrier
with sufficient niches whenever available. Preserve payload encodings.
Assign alternatives in declaration order to the lowest available codes.
Record residual exclusions so nested sums can repeat the operation.
A product can lend an always-initialized eligible scalar field. Prefer
the field with the most available codes, breaking ties by declaration
path. Read only that scalar before selecting the active alternative.
Other fields may be uninitialized in a fieldless case. Never inspect
padding, inactive storage or a partially moved field as a tag. For a
nested sum export only exclusions from a scalar initialized in every case.
An uninitialized storage wrapper exports no exclusions. No niche reuse
through a shared mutable cell whose contents can change independently.

Otherwise use a declaration-order unsigned tag of minimum whole-byte
width followed by the largest payload area aligned for every alternative.
Round size to overall alignment. A sum of fieldless alternatives needs
only the tag. Forward unused tag encodings as residual niches. Keep the
encoding stable throughout a build, including across debug and release.
Drop exactly the initialized fields of the active alternative. A moved
place is tracked separately. Never repurpose a live none as a drop flag.

| Native type | Bytes | Encoding |
| --- | ---: | --- |
| fin 254 | 1 | 0 through 253 |
| option (fin 254) | 1 | none is 254 |
| option (option (fin 254)) | 1 | outer none is 255 |
| option (option (option (fin 254))) | 2 | outer explicit tag |
| option (fin 255) | 1 | none is 255 |
| option (fin 256) | 2 | explicit tag |
| option (uint 64) on sysv64 | 16 | tag, seven padding bytes, payload |

[C-layout and foreign calls](35-abi.md) use explicit foreign codecs.
Validate external bytes before forming typed values. A matching size
alone never implies ABI compatibility. Include layout identity in the
[artifact](34-artifacts.md) dependencies of every layout consumer including
specialization, arrays, FFI shims and inlined code. Changing only proof
terms with the same checked domain and codec leaves layout identity intact.
The [Rust option guarantees](https://doc.rust-lang.org/std/option/#representation)
and [Zig optional pointers](https://ziglang.org/documentation/0.15.2/#Optional-Pointers)
motivate the pointer case. The finite-index rules are Lyren decisions.

## Explicit layouts

`layout m t` is a type of its own. It holds the values of the record t, and
the modifier m places its fields. No conversion joins it with t or with
another layout of t.

* `layout packed t` places the fields in declaration order without padding.
  Its alignment is one.
* `layout c t` places the fields as the [native C profile](35-abi.md#native)
  does. A field whose type has no C layout there is an error where the
  layout is formed, not only at a foreign boundary. Examples are a Boolean,
  an option, a text, a sum, a plain record and a packed one.
* `layout (align n) t` has the alignment n, a power of two. An n below the
  alignment that t needs is an error. A plain record needs at least the
  alignment of each of its fields. Only `packed` removes an alignment.

The forms nest. `layout (align n) (layout c t)` keeps the places of the C
layout, raises the alignment to n and rounds the size up to n. Around a
plain record the order of the fields stays open, and so does the size.

| Type, for header := (magic : u32, tag : u8) | Size | Alignment |
| --- | ---: | ---: |
| layout c header | 8 | 4 |
| layout packed header | 5 | 1 |
| layout (align 16) (layout c header) | 16 | 16 |
| layout (align 16) (layout packed header) | 16 | 16 |

A field of a packed record may lie at any address. A use of its value is
accepted, also through a path such as w.inner.y, and relaxes alignment only.
A reference to the field is rejected, since no operation
[produces a misaligned reference](23-provenance.md#one-derivation-rule).
A field whose type has the alignment one may still be lent.

## Using proofs in Coda

Keep stored layout separate from register representation. A loop may
widen packed indices once, split tags from payloads or eliminate both
entirely. Reconstruct the required representation at observable boundaries.
Require simulation of values, effects, failure, destruction, pointer
authority and [memory ordering](22-memory.md). Never speculate a load of
an inactive field, even when a later select would discard the value.

For each optimization cite the checked fact, its scope, origin and version
of each affected place. Propagate facts along dominated paths. At joins
retain only consequences true for all predecessors. Kill invalidated facts
on writes, aliasing calls, suspension or synchronization when the relevant
state can change. A fresh atomic load needs its own justification.
Examples of admissible transformations follow.

* For i of type fin n and a live slice of length n, remove the element
  bounds branch only with matching length, representable scaled offset
  and live authority. A proof about an old length cannot justify a new one.
* Use interval bounds to remove an impossible overflow branch or dead
  match arm. Preserve observable effects in evaluating its condition.
  Preserve wrapping semantics where overflow remains possible.
* Vectorize disjoint ranges only with dependence, tail and alignment
  evidence. Preserve strict floating evaluation and atomic event semantics.
  No read past the last element, even inside mapped padding.

Optional optimization failure retains the checked baseline. A mandatory
resource bound still fails if unmet. Proof-only data and certificates stay
outside the deployed image. Compare legal candidates with deterministic
target costs. For speed prioritize estimated critical path and throughput,
then deployed bytes. For size prioritize final deployed byte savings,
including helpers and padding, then estimated cycles. Break ties by stable
candidate identity. Do not use elapsed compilation time to choose a layout.
Report the selected codec, remaining checks and missed constraints via
the same semantic queries as type preview. Keep estimates separate from
measurements. Compare matched packed and explicit-tag kernels on identical
inputs, checking code bytes, working set, cycles and tail latency separately.

See [acceptance scenarios](../tests/layout.jsonl) and the
[finite codec model](../tests/niches.lyr).
