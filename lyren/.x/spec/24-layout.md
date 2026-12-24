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
