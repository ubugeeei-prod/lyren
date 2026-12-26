# Addresses and access authority

[22 · Memory model 1](22-memory.md) · [Contents](README.md) · [24 · Validity, layout and optimization 1](24-layout.md)

**Next-dialect design.** An address identifies a numeric location in a
target address space. A pointer also carries a relationship to a live
allocation or mapping, its permitted range and the permissions inherited
from its origin. This information is semantic. No global lookup table,
extra pointer word or runtime tag is required by default.

## One derivation rule

The next dialect exposes three checked operations in `env.std.ptr`.
For a pointer `p` to a four-byte `u32` at address 4096 with eight bytes
remaining, each expression derives a pointer at 4100.

```lyren
let env.std.ptr.(address, offset, with_address, map_address)

let next     := offset p 1
let absolute := with_address p 4100
let mapped   := map_address p (| a -> a + 4)
```

- `with_address p a` selects an absolute byte address in the target
  address space of `p`. Check the original bounds, including one-past.
  A refusal yields no pointer.
- `offset p n` moves by elements of the pointee type. Infer the stride
  from its target layout. Check the scaled displacement and address
  addition before narrowing. Refuse overflow even if wrapping would
  return to the original range. Apply the same absolute-address rule.
- `map_address p f` evaluates the arguments once in ordinary call order.
  Apply `f` once to `address p`, then use `with_address` on the same
  origin and the returned number. Preserve callback effects and failure.
  Refusal after the call neither retries it nor rolls back its effects.

The three operations share the checked derivation result. Discharge
proved checks statically. Specializing a known transform requires no
closure allocation or indirect call. Keep any observable effects even
when the final address or refusal is known at compile time.

Extracting an address grants no access. Deriving a pointer at an address
uses one explicit origin. The origin can be a pointer, a scoped foreign
loan or a platform mapping. Preserve its allocation identity, address
space, lifetime, bounds and permissions. Narrowing is allowed. Never
widen a subobject loan to its parent or recover write permission from
a shared view. The integer alone cannot choose the origin.

For an access of positive width, check the entire byte range without
wrapping, alignment, liveness, initialization for reads, representation
validity and alias permissions. A one-past address can serve as an end
marker but cannot be dereferenced. A zero-byte range may end at that
marker and still requires a live origin for a typed view. A raw empty
buffer descriptor alone does not establish a typed reference. Explicit
unaligned scalar operations relax alignment only. They cannot produce a
misaligned reference. Typed offsets scale by element size.

A checked derivation must prove or check its range. Pointer formation
alone proves no later access valid. A raw integer cast can describe an
address but cannot grant dereference authority even inside unsafe.
Unchecked operations require an explicit unsafe boundary and a valid
external justification. A failed static proof alone does not prove an
access invalid. Keep known violations distinct from unproved obligations.

## Pointer signatures

A is the unsigned word of the pointer's target address space and D its
signed counterpart of the same width. In the default space use
`uint env.target.address_bits` and `int env.target.address_bits`.
P stands for exactly the same `ptr t` or `ptr_mut t` throughout a row.

| env.std.ptr | Signature |
| --- | --- |
| address | `P -> A / address_observation` |
| offset | `P -> D -> P / fail bounds` |
| with_address | `P -> A -> P / fail bounds` |
| map_address | `P -> (A -> A / e) -> P / address_observation, e, fail bounds` |
| as_const | `ptr_mut t -> ptr t` |
| read, read_unaligned | `ptr t -> t / unsafe` |
| write, write_unaligned | `ptr_mut t -> t -> () / unsafe` |

Use the [normal precondition rule](30-execution.md#operation-preconditions)
for checked derivation. Negative distances are valid. Compute in mathematical
integers. Include zero displacement and the end marker. Reading an address
observes this run's placement, never a portable constant. Record the
observation for replay. A numeric address cannot enter conversion or a
persistent key as identity. The address observation is a runtime effect,
even inside an unsafe block. A checked relative offset exposes no address.

Conversion to shared permission is explicit and irreversible. A mutable
pointer cannot write through an overlapping live loan. Reads require
copying values. Writes require a valid writable slot and cannot abandon
a live owner's duty. Use a checked exclusive place and replace to take an
owner while leaving a replacement. A raw address alone cannot transfer
that duty. Unaligned variants take copying scalars only and relax only
alignment. No unsafe operation waives validity or lifetime requirements.

### Device access

`env.std.volatile.read : ptr t -> t / unsafe` and
`env.std.volatile.write : ptr_mut t -> t -> () / unsafe` require a live
register mapping. Platform code supplies `mapping t` from a board
resource or trusted import with region, base, byte extent, alignment,
integer width, direction and bus order. `mapping.read_port` and
`mapping.write_port` take that mapping and a byte offset, check the
complete register under the requested permission and return the
corresponding scoped pointer or `fail bounds`. Missing permission or
unsupported width rejects construction. No integer constructor exists.

Require one naturally aligned target transaction of the declared width.
Preserve each operation once in source order, including unused reads.
Forbid splitting, combining, widening, speculation and substitution by
RAM operations. Device barriers follow the device contract. A backend
without a matching transaction must refuse the program.

## Three sources

- For tagged values, extract the address, manipulate its bits, then
  restore a valid address with the original live pointer. Tag arithmetic
  creates no new loan. Equal addresses do not imply equal permissions.
- For integer-only foreign calls, retain an explicit scoped loan and use
  it as the origin when a number returns. A returned number is untrusted.
  Validate the selected range and foreign contract. Retaining a loan
  prevents conflicting use. For asynchronous callbacks retain the owner
  and the loan until callbacks are quiescent, or use a checked registration
  with generation tracking. A stale callback must not match a new loan.
  If a foreign API returns fresh storage, its trusted import contract must
  establish an origin and the matching release duty.
- For MMIO, platform code establishes a mapping from a verified device
  contract or an explicit trusted platform boundary. Derive only permitted
  registers within that mapping. Respect width, access direction, target
  address space and device ordering. Volatile access alone grants no
  permission, atomicity or synchronization. An ordinary RAM pointer with
  the same numeric address cannot substitute for a mapping.

Free, reset, unmap and replacement allocation invalidate old origins,
even when the address is reused. Reborrowing cannot revive them. The
optimizer must preserve these distinctions across integer round trips,
inlining and separate compilation. A successful round trip through a live
origin needs no global exposure or registry search.

[Cases](../tests/provenance.jsonl) describe abstract access judgments.
Use an aligned eight-byte initialized RAM allocation with a live exclusive
loan unless a row overrides it. Offsets are bytes. Treat denied cases as
negative model checks, never perform an invalid native access. A dynamic
checked operation must refuse an invalid request before access. Unchecked
caller obligations do not imply a runtime trap.

[Suite 40](../../../tests/compiler/provenance/) replays the
[S0 programs](../tests/provenance/). Its [typed case](../tests/provenance/typed.lyr)
uses an explicit stride and a specialized transform. Generic callback
execution remains a next-dialect obligation. Test an effectful transform
with a counter on both success and refusal. Each must increment once.
A failing transform must propagate its failure before derivation.
