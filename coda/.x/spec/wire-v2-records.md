# Wire v2 records

Status: approved ([ADR-084](decisions.md#adr-084)). [Wire v2 in the graph](../../graph/wire.md)
says which of them the tools read. These layouts complete
the [binary format](wire-v2-binary.md) and [text notation](wire-v2-text.md).
[Vectors](../tests/wire-v2.md) have the expected bytes.

## Conventions

Read fields left to right. Hexadecimal pairs are literal bytes. U is a
PrefixVarInt u32, Q a PrefixVarInt u64, B a byte, V a ValRef. A list [X]
is U count then exactly that many X. Parentheses group without adding bytes.
An enumeration uses a B starting at zero in printed order. No implicit
padding, terminator or count. Require exact consumption of every frame.
Reject truncation with D1, leftover section bytes with D4, unknown instruction
forms with D6, bad boundary descriptors with D10 and malformed tables with D8.
Check length against remaining input by subtraction before advancing. Check
counts against limits before multiplying in u64 or allocating.

Indices are U starting at zero. S indexes STRTAB, T is a type ID, F indexes
imports then definitions, H indexes SHAPETAB.
Of call, tail, ref and spawn, only call can name an import.
Invoke may also name a multi-outcome import. Apply the [host rules](host.md) to
imports and [extension contracts](extensions.md) to settled profiles.

The canonical input is an ordered module. Preserve import, definition, export,
shape, mapping, protocol, data segment, block and instruction order. Preserve
even unreachable blocks. Require dominators first among reachable blocks.
Sibling order is part of the input. Reordering a graph can change its identity.
Sort unordered tables as specified below. Compare bytes unsigned, shortest
prefix first. All index checks include entries in dead code.

## Types and grants

~~~text
TYPETAB = [Type]
Type    = 00 [T] Results                  TAG_FN
        | 01 [[T]]                       TAG_OR
        | 02 U                           TAG_PTR alignment
        | 03 Owner                       TAG_OWN
        | 04 [Grant]                     TAG_STATE
        | 05 H                           tree
        | 06 T                           nullable pointer
Results = 00 [T] | 01 T                  ordinary list or TAG_OR ID
Owner   = Place Amount By
By      = 00 | 01 | 02 F                 alloc, slot, releasing import
Grant   = Place Amount Amount Mode
Mode    = r rw w shared.r shared.rw      enumeration
Place   = U                              4 * index + tag
Amount  = 00 U | 01 Place U              literal or scaled place
~~~

Use [grant rules](types.md#31-grants-in-a-type). Place tags 0 and 1 mean
same-list position and function input in a result. Tag 2 means an earlier
dominating value at block entry, indexed by distance d as in ValRef. Tag 3
is invalid. Check scaled amounts exactly. Require positive scale. Sort grants
by place, start, end and mode, each as a number and not by its encoded bytes:
1 comes before 128. An amount compares its form first, then its place, then
its literal or scale. Reject duplicate entries.
Two `r` ranges in one call-input or result list may overlap as permitted by
[lending rules](memory.md#6-lending-to-a-call); reject any overlap involving
`rw`, `w`, or shared modes, and any overlap in block states. Apply the
[sharing rules](memory.md) to shared grants. Require
atomic access and restrict writes to shared.rw. Reserve TAG_STATE for
nonempty lists. Use primitive 08 for state[].
The only valid child of nullable is a ptr type. No nested outcomes.

Primitive types have height zero. A table entry has height one plus the
maximum height of its T children (empty maximum zero). H and F are indices
outside the type DAG. Emit by increasing height, then by the unsigned bytes
of each record with child IDs already assigned. Require strictly earlier
children. Check distinct records and use by marking from signatures, block
types, instructions and boundary or protocol descriptors, visiting each
entry once. Never recursively expand a shared subtree.

## Other sections

~~~text
CONFIG     = B conditional_fields
IMPORTS    = [(S Origin [Boundary] BResults Choose Reach)]
Origin     = 00 S | 01 U | 02 S S | 03 Service    C, Linux, Wasm, start
           | 04 S S                               framework of macOS, symbol of C
           | 05 S S                               library of macOS, symbol of C
Service    = argc arg_size arg_copy exit environment_size environment_copy
Boundary   = 00 T | 01 | 02 | 03 | 04             typed, s8, s16, u8, u16
           | 05 Length | 06 Length | 07 | 08       flat.r, flat.rw, hid, hid(i64)
Length     = 00 Q | 01 U U                         bytes or arg index and scale
BResults   = 00 [Boundary] | 01 [[Boundary]]        ordinary or outcomes
Choose     = absent zero not_zero not_negative
Reach      = 00 | 01 | 02 | 04 U | 05 U | 06 U       args, all, memory, then with a stack
FUNC_SIGS  = [(S T Sig)]
Sig        = 00 | 01 [S]                           absent or nonempty needs
EXPORTS    = [(F Export)]
Export     = 00 | 01 S [Boundary] [Boundary]        internal or C
MAPPINGS   = [(S u64 u64 u32 B Direction Bus)]
Direction  = read write both
Bus        = little big
PROTOCOLS  = [(S Kind Order Scope T)]
Kind       = mutex rwlock semaphore atomic external
Scope      = thread process device
NAMES      = [String] [(F [Name] [Name])]
String     = U bytes                               byte count then UTF-8
Name       = U U                                   absolute ID, local string index
~~~

CONFIG has flags followed by memory pages if bit 0, then room bytes if bit 1,
both U. STRTAB, CONSTPOOL, DATA and TRAILER use the fixed fields in the
[binary catalog](wire-v2-binary.md#6-section-catalog). For boundary tag 00
admit only i32, i64, f32, f64 and F2 types allowed by the host contract.
Choose is present as a byte even when absent semantically. Only two outcomes
allow a nonzero selector. Require strictly increasing feature strings by ID.

Mapping and protocol `name_str` entries must match `^[a-z][a-z_0-9]{0,95}$`
and be unique across mappings and protocols (refused with `D8` otherwise) so
every `$name` round-trips 1:1 with `.coda`. Mapping widths use bits 0 through
3 for 8, 16, 32 and 64 bits. Require a
nonempty mask, other bits zero, nonzero size, aligned base and a power-of-two
alignment. Reject overlap and wrapping endpoints. Protocol T names a function
signature describing the grants taken and returned. The signature wrapper
alone does not set P2. Use [protocol review](memory.md#7-sharing-and-atomic-access).
A declaration alone grants no access or synchronization. An interpreter
without a protocol model gives inconclusive. A target
without a matching device or protocol implementation reports unsupported.

NAMES lists only definitions with names, in increasing unified F order.
First list values then blocks, each strictly increasing by ID. Validate
names in separate namespaces. The local NFC string pool is strictly sorted
by UTF-8 bytes, unique and fully used. Numeric IDs need no name record.
A stripped module omits NAMES and rebuilds its trailer.

## Blocks and operands

FUNC_BODY concatenates one FuncBody per definition without another count.
Read one Block0 then the indicated number of BlockN records.

~~~text
Block0 = [Instruction] Ending
BlockN = [Parameter] [Instruction] Ending
Parameter = 00 T | 01 Owner | 02 [Grant]
Edge   = U [V]                          block index, explicit arguments
~~~

Use inline parameters only for descriptors containing tag 2, including
references in amounts. All other descriptors use T. Entry parameters come
from the signature. Count every parameter and instruction result once.
Use the [instruction rules](instructions.md) for arity, result order, types,
effects and trapping. Check block targets before operand visibility.
Ending opcodes only occur at the end. For each opcode below read precisely
the listed operands. A dash consumes zero bytes.

~~~text
00 trap            -                 01 return         [V]
02 jump            Edge              03 switch         V Keys Edge... Edge
04 tail            F [V]             05 tail_ref       V [V]
06 return_as       U [V]             07 alloc          V U V Edge Edge
08 invoke          F [V] [Edge]      09 invoke_ref     V [V] [Edge]
10..20             V V               21..23            V
30..33,35..37      V V               34,38,39,3C,3D    V
3A,3B,3E,3F        B V               50 call           F [V]
51 ref             F                 52 call_ref       V [V]
53 addr_of         F
60..63             V                 64..67            V V
68,69              V V V             70,78             -
71,73,74           V                 72                V V V
75..77             U                 84 fence          Order
85 spawn           F [V]             86 join           V
87 wait            V V V             88 wake           V V
90 slot            U U V             91 free           V V V
92 offset          V V               93 address        V
94 load_at         Width U V V       95 store_at       Width U V V V
96..99             V V V V           9A split          V V V
9B merge           V V               A4,A5             V
A6 volatile_load   Width U Q V       A7 volatile_store Width U Q V V
B0 empty           H                 B1 pack           H V V V [V]
B2 unpack          V Edge Edge       B3 null           T
B4 some            V                 B5 if_some        V Edge Edge
~~~

Keys is the complete [switch key stream](wire-v2-binary.md#7-func_body-relative-valref-and-switch).
Read exactly case_cnt edges in key order then the default. Alloc edges are
success then failure. Invoke edges follow outcome order. At the target block,
explicit edge arguments come first and implicit results follow them, matching
[instruction rules](instructions.md#outcomes) (for `alloc`, `invoke`,
`invoke_ref`, `unpack` and `if_some`). Null takes its underlying ptr type.
Use the [thread contract](../../graph/threads.md) including G12, zero on
spawn failure, one consuming join per handle and the acquire on completion.
Forbid transfer of F2 or F4 values by flat spawn. Wait and wake use the
separate [memory operations](instructions.md#5-flat-memory-and-other-actions).

~~~text
Width = i8 i16 i32 i64 f32 f64 v128
Order = rlx acq rel ar sc
Op    = xchg add sub and or xor min_u max_u min_s max_s
80 load    Width Order V
81 store   Width Order V V
82 rmw     Op Width Order V V
83 cas     Width Order Order V V V
~~~

A0 through A3 append a state V to the corresponding 80 through 83 record.
V2 uses 85 and 86 in place of the earlier proposed thread operation.
Only integer widths are legal for atomics and volatile. All ten Op values
apply to flat and to owned memory. Apply G11 to both orders of CAS.

After F0 read a B subopcode in the following table (hex). L is Width
excluding v128. Use the [lane restrictions](vectors.md#2-instructions).
Every other opcode and subopcode is reserved.

~~~text
00 splat       L V               01 lane       L B V
02 set_lane    L B V V           03 shuffle    16 bytes V V
04..07         L V V             08 vsqrt      L V
09..0B         V V               0C..14        L V V
15 vselect     V V V             16 vbits      L V
17 load128     V                 18 store128   V V
19 feature     S                 1A vfmin      L V V
1B vfmax       L V V             1C sha256_two   V V V
1D sha256_abcd V V V             1E sha256_efgh  V V V
1F sha256_mix  V V               20 sha256_next  V V V
~~~

The S of `feature` and of needs is a canonical Lyren name as in the
[text](wire-v2-text.md), such as `x64.avx2`. A well-formed name that a reader lacks
is no verdict. A shape, a lane or a byte of a shuffle out of its range is D6 there.

### Device operands

For A6 and A7, U indexes MAPPINGS in ascending base order, Q is the
constant byte offset and V supplies the unsigned dynamic `i32` offset.
A7 appends the word to write. Neither instruction takes or returns a
state. No other meaning of the reserved opcodes is valid. Use D8 for a
missing mapping index, G2 for a wrong operand type and the
[device checks](instructions.md#7-atomic-volatile-and-device-access)
for the selected register.

```text
coda 2 {
  export @main
  map $port = 4096 + 8 align 4 [16] both big
  @main(%0: i32) → i32 {
  ^0:
    %1 := vld.i16 [$port + 2 + %0]
    vst.i16 [$port + 2 + %0], %1
    ← %1
  }
}
```

The two instruction records are `a6 01 01 05 01` and
`a7 01 01 05 05 01`. The load advances `curr_v` from 1 to 2.
The store reads %0 at distance one and %1 at distance zero and
defines nothing. Both set USES_MEM. Neither sets USES_OWNED or
USES_ATOMICS. Module bit 10 covers the mapping and its operations
without requiring F2, HAS_MEM or F3_FLAT_ATOMICS.
The [graph package](../../graph/wire.md#device-mappings) says which
tools read them, and how `evaluate` gets the
[replies of a device](../../graph/wire.md#in-the-interpreter).

## Flags

Except for HAS_CYCLE, compute a union over the signature, needs, local types
and actual instructions
including endings and unreachable code. Include types of operands, results
and referenced signatures. Cache type summaries in DAG order. Never inherit
callee body flags. For module flags also include declarations and constants.
A signature container alone never counts as a function value.

| Function bit | Direct evidence |
| --- | --- |
| USES_MEM | 60 through 69, 72, 80 through 83, 87, 88, 07, 90 through 92, 94 through 99, A0 through A3, A6, A7, B1, B2, SIMD loads or stores |
| USES_FLOAT | f32 or f64 type, float opcode, float width or float lane |
| USES_ATOMICS | 80 through 84, 87, 88, A0 through A3 |
| USES_REF | P2 evidence as for the module |
| USES_OWNED | F2 or F4 type or operation, including owned synchronization |
| USES_SIMD | F5 evidence as for the module |
| HAS_CALL | call, tail, invoke, their indirect forms or spawn |
| HAS_CYCLE | A back edge during DFS from block zero, ignoring dead cycles |

## Shapes

~~~text
SHAPETAB = [(U U [(U H)])]       object size, alignment, child slots
~~~

At most 2,048 shapes. H refers to declaration position, including forward
and self references. Distinct positions describe distinct layouts even with
equal fields. Mark reachable declarations from tree types and operands with a
visited set. Reject unused entries. Each child occupies eight bytes at the
given offset, aligned to eight, disjoint, wholly inside the object and in
increasing offset order. Size is positive, alignment a power of two and at
least eight for nodes with children. Other bytes are payload. Recursion
crosses a pointer slot only. Check the table once without unfolding a tree. A layout that
breaks one of these rules is G16 at the shape.

The P3 producer lowers a recursive sum by assigning one shape to its
payload layout, putting a tag in the payload for distinct constructors
and using empty children for inactive slots. A linked list needs one child
slot, a binary tree two. Empty may represent a constructor with no payload.
For a borrowed optional reference use a nullable pointer beside the original
loan. The verifier checks grants and moves independently of source types.

A tree H is a linear nullable root. Empty produces an empty root of H.
Pack takes the base pointer of a live alloc object with exactly that size
and sufficient alignment, its matching owner, an exclusive state for the
whole object and one linear child of the declared shape per slot. Require
initialized rw payload and w slots. Split off unrelated grants first.
Consume the owner, state and children together. Install child pointers and
retain their provenance and ownership under the root. No other grant or
owner may reach those bytes. No raw access, copy or conversion constructs
a root. Reject slot owners and repeated moves, including a root used as
its own child. Thus a recursive layout still builds finite trees.

Unpack consumes a tree. The first edge receives the original ptr with the
declared alignment, owner, state and children in slot order. Clear slots
to uninitialized w before exposing the bytes. The second edge receives
nothing for an empty root. A caller must unpack and release each node or
transfer the tree exactly once on every returning path. Apply the
[F2 checks](ownership.md) at joins and calls. Reject shape or linearity
mismatches with G16. Slot offsets never determine types by inspecting bytes.

Some wraps a live nonzero ptr and preserves provenance. Null produces absence.
If_some sends the unwrapped pointer on its first edge or no value on its
second. These options carry no grant and cannot extend a loan. Neither
nullable pointers nor tree roots are integers or ordinary load/store values.
On Native Profile 1 use one 64-bit pointer with zero for absence, keeping
owner and grant information in the verifier. Targets unable to reserve zero
or preserve pointer identity report unsupported. These are internal types,
forbidden at host boundaries.
