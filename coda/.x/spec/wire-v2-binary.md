# Wire v2 binary format (`.cw`)

[Contents](README.md) · [Text notation](wire-v2-text.md) ·
[Roadmap](roadmap.md) · [Decisions](decisions.md#adr-084) · [Contracts](contracts.md)

Status: approved ([ADR-084](decisions.md#adr-084)). The tools
[read and write a part](../../graph/wire.md) of it.

Wire v2 is the exchange format of the [tools](../../graph/README.md): a
canonical, self-framed binary module (`.cw`) and a lossless 1:1
[text notation](wire-v2-text.md) (`.coda`). All fixed-width integers are little-endian.

The [record grammar](wire-v2-records.md) completes the layouts below.
[Examples and mutations](../tests/wire-v2.md) give expected bytes. One version
covers F0 through F5, P2 and M2. P3 producers preserve loans and owners through
F2 grants and F4 shapes. A reader answers `unsupported` for a profile that it
does not implement. It replaced Wire v1, whose modules were JSON.

## 1. Goals and boundaries

1. **Canonical binary exchange; single verification path.** Today `next_coda`, `lift`,
   `optimize`, `compile`, `compile_wasi`, `compile_component`, and the native lowerers
   are separate standalone programs exchanging modules over pipes (combining stages into
   one in-process graph is an independent architectural change that does not require a
   new format). `.cw` stands at those pipe boundaries, in content-addressed build
   caches (LYRA Kind 4), and for external front ends; see the
   [measurements and migration roadmap](roadmap.md). `.coda` is a human-readable dump and
   test notation with no second verifier; `coda_dis` dumps `.cw` as `.coda`, and
   `coda_asm` assembles test fixtures into `.cw` ([ADR-084](decisions.md#adr-084)).
2. **Streaming and random access.** A module consists of a fixed header, strictly ordered
   self-framed sections for one-pass pipe reading, and a mandatory trailing index
   (`0xFF TRAILER`) for O(1) `mmap` seeking, LPT parallel code generation, and identical
   function deduplication.
3. **Zero-Trust and closed semantics.** Every unknown version, section ID, opcode, type,
   or non-zero reserved bit is refused ([ADR-038](decisions.md#adr-038)). Every limit is
   checked before allocation ([ADR-040](decisions.md#adr-040)). Every flag and trailer
   entry is recomputed and verified against the body ([ADR-053](decisions.md#adr-053)).
4. **Standalone and UB-free.** No Lyren type names, no Tono or Lyren proof terms, and no
   undefined-behavior flags (`undef`, `poison`, `nsw`, `noalias`, `unreachable`) can be
   encoded ([ADR-001](decisions.md#adr-001), [ADR-010](decisions.md#adr-010),
   [ADR-051](decisions.md#adr-051)).
5. **LYRA Container 1.0 boundary.** Evidence records (Kind 3), source spans (Kind 6),
   and LTO summaries remain outside `.cw` in the
   [LYRA container](../../../lyren/.x/spec/34-artifacts.md#container-10)
   ([ADR-046](decisions.md#adr-046)). A canonical module stored in LYRA Kind 4 omits
   `0x80 NAMES`. `.cw` embeds no SHA-256 digest; external digests are computed by the
   post-bootstrap build driver using an approved cryptographic provider per
   [cryptographic providers](../../../lyren/.x/spec/32-toolchain.md#cryptographic-providers)
   and serve as one input to a
   [query identity](../../../lyren/.x/spec/34-artifacts.md#query-identity).

## 2. Container layout and pipe protocols

```text
file    = header section* trailer
trailer = section(id = 0xFF, flags = 0x01, byte_len, [pad], trailer_payload)
```

- **Streaming reads.** A pipe reader validates the 16-byte header, streams sections in
  strictly ascending ID order, and stops cleanly at the last byte of `end_magic` in
  `0xFF TRAILER` with zero bytes of lookahead.
- **Concatenated stdin protocols.** In `evaluate` (`<request>\n<cw><program stdin>`)
  and multi-turn `coda/targets` (`<cw>[TURN,...]BYTES`), the trailing payload starts at
  the byte immediately following `end_magic[7]`; no newline is consumed or inserted.
  In `optimize`, multi-turn `some` requests preserve `.cw` across turns. When a tool
  accepts a request line before a module, format detection inspects the first byte right
  after the request newline without skipping whitespace (`0x43` requires the full 8-byte
  magic).
- **Producer emission.** Producers with an in-memory graph (`lift`, `next_coda`,
  `optimize`, `narrow`) emit `.cw` in two passes over memory (collect/sort
  tables and measure section lengths, then stream header, body, and `0xFF TRAILER`
  sequentially without seeking).

## 3. Header (16 bytes)

| Offset | Size | Field | Rule |
| --- | ---: | --- | --- |
| `0x00` | 8 | `magic` | `43 4F 44 41 0D 0A 1A 0A` (`"CODA\r\n\x1a\n"`). Refusal `D1` |
| `0x08` | 2 | `version` | `u16 = 2`. Any other value is `D1` |
| `0x0A` | 2 | `profile_flags` | Exact minimal bitwise OR of profiles used anywhere in the module, including unreachable code. Non-zero reserved bits are `D1`; any under- or over-claim (`actual != profile_flags`) is `D2` |
| `0x0C` | 4 | `reserved` | `u32 = 0`. Non-zero is `D1` |

| Bit | Name | Set iff present in the module |
| ---: | --- | --- |
| 0 | `HAS_MEM` | `0x01 CONFIG` sets `HAS_MEMORY` |
| 1 | `HAS_ROOM` | `0x01 CONFIG` sets `HAS_ROOM` |
| 2 | `HAS_DATA` | `0x08 DATA` is present |
| 3 | `HAS_IMPORTS` | `0x05 IMPORTS` is present |
| 4 | `HAS_SYS_IO` | `send` or `stop` appears in any function |
| 5 | `F1_FLOATS` | `f32`/`f64` type, constant, width, lane or float operation appears |
| 6 | `P2_FNREF` | A `fn` type appears in a value, parameter, result, or nested position (excluding signature wrappers for definitions and protocols), or `ref`/`call_ref`/`tail_ref`/`invoke_ref` appears |
| 7 | `F2_OWNED` | `ptr`/`own`/`state`/`or` outcomes or owned-memory ops appear |
| 8 | `F3_FLAT_ATOMICS` | Flat `atomic_load`/`atomic_store`/`atomic_rmw`/`atomic_cas` or `fence` appears |
| 9 | `F3_THREADS` | `spawn`, `join`, `wait`, or `wake` appears |
| 10 | `F3_OWNED_SYNC` | Owned atomics, `share`/`unshare`, `volatile_*`, shared grant modes, `MAPPINGS`, or `PROTOCOLS` appears |
| 11 | `F5_SIMD` | `v128`, SIMD ops, `feature`, or function `needs` appears |
| 12 | `F4_SHAPES` | `SHAPETAB`, a shape or nullable type, or an F4 operation appears |
| 13..15 | Reserved | Must be 0 |

For a profile that a reader implements, framing, decoding, and graph verification run
before target `unsupported` diagnostics, so malformed modules are never misreported as
target limitations ([extensions](extensions.md)). For a profile bit or a form that the
reader does not implement yet ([phases](roadmap.md#4-phased-migration-plan)), it answers
`unsupported`. That is no verdict about the module.

## 4. `PrefixVarInt` integer encoding

Unsigned variable-length integers (`uvarint32`, `uvarint64`) encode their byte length
`k` (`1..9`) in the trailing zero count `z = ctz(b0)` of the first byte `b0` (`b0 == 0`
gives `z = 8`, `k = 9`):

| Length `k` | `b0` low bits | Value bits | Payload bytes (LE) | Canonical minimum | Maximum |
| ---: | --- | ---: | ---: | ---: | ---: |
| 1 | `xxxxxxx1` | 7 | 0 | `0` | `127` |
| 2 | `xxxxxx10` | 14 | 1 | `128` | `16,383` |
| 3 | `xxxxx100` | 21 | 2 | `16,384` | `2,097,151` |
| 4 | `xxxx1000` | 28 | 3 | `2,097,152` | `268,435,455` |
| 5 | `xxx10000` | 35 | 4 | `268,435,456` | `2^35 - 1` (`u32`: `<= 2^32 - 1`) |
| 6..8 | `..100000` | 42 / 49 / 56 | 5..7 | `2^(7*(k-1))` | `2^(7*k) - 1` (`u64` only) |
| 9 | `00000000` | 64 | 8 | `2^56` | `2^64 - 1` (`u64` only) |

- **Decoding.** For `k = 1..8`: `val = ((u64)b0 >> k) | (le_u64(b[1..k]) << (8 - k))`
  (for `k = 8`, `(u64)b0 >> 8` is 0 and the 7 payload bytes supply all 56 bits). For
  `k = 9`: `val = le_u64(b[1..9])`.
- **Canonicality and width checks (`D3`).** Any value below its length's canonical
  minimum, or exceeding the field's target width (`u32` requires `k <= 5` and
  `val <= 2^32 - 1`), is refused with `D3`.
- **Signed (`svarint32`, `svarint64`).** Zigzag-encoded into `uvarint32`/`uvarint64`:
  `u = (n << 1) ^ (n >> (W - 1))`, decoded by `n = (u >> 1) ^ -(u & 1)`.
- **No buffer overread.** Native decoders using an unaligned 8-byte load fast path must
  guard with `remaining >= 9` first
  ([24-layout.md](../../../lyren/.x/spec/24-layout.md#L169)). S0 decoders (without `ctz`
  or bitwise shifts) use a shallow modulo cascade (`b0 % 2`, `b0 % 4`, ...) reading one
  byte at a time. Big-endian hosts (`s390x_linux`) byte-swap LE words explicitly.

## 5. Section framing

Sections occur once in ascending ID order. Require STRTAB, TYPETAB, FUNC_SIGS,
EXPORTS, FUNC_BODY and TRAILER. Require CONFIG exactly when memory or room is
declared. Omit other tables exactly when empty. ASSUMPTIONS is forbidden.
REQUIRED marks semantic content that must survive stripping. Even NAMES must
validate before stripping. Refuse a wrong flag or presence with D4.

`SHAPETAB` follows the bodies. Readers defer shape checks until it arrives.
The streaming reader buffers bounded references and checks all before use.

```text
Section {
  id:       u8         // unknown, duplicate, or out-of-order -> D4
  flags:    u8         // bit 0: REQUIRED (1 for 0x01..0x0D and 0xFF; 0 for 0x80 NAMES)
                       // bits 1..7: must be 0 -> D4
  byte_len: uvarint32  // payload length in bytes (excludes pad)
  pad:      u8[0..7]   // zero bytes to reach fixed section alignment -> non-zero is D4
  payload:  u8[byte_len]
}
```

- **Fixed alignment (relative to `.cw` byte 0).** Alignment is fixed per section ID to
  guarantee a unique byte representation: `0x04 CONSTPOOL` is **8-byte aligned**;
  `0x02 STRTAB`, `0x08 DATA`, `0x0C FUNC_BODY`, and `0xFF TRAILER` are **4-byte aligned**;
  all other sections are **1-byte aligned** (`pad` empty).
- **LYRA alignment note.** Because [LYRA 1.0](../../../lyren/.x/spec/34-artifacts.md)
  packs payloads without outer gaps, direct `mmap` word loads apply only when both host
  endianness is little-endian and the outer container offset satisfies the alignment.

## 6. Section catalog

| ID | Name | bit 0 | Align | Contents and canonical rules |
| --- | --- | :---: | :---: | --- |
| `0x01` | `CONFIG` | 1 | 1B | `cfg_flags: u8` (`bit0: HAS_MEMORY`, `bit1: HAS_ROOM`, others 0; `0` is refused). `HAS_MEMORY` carries `memory_pages: uvarint64` (`1..65536` for 32-bit addresses, `65537..2^32` for [wide 64-bit addresses](host.md#11a-wide-addresses)); `HAS_ROOM` carries `room_bytes: uvarint32` (`1..2147483647`) |
| `0x02` | `STRTAB` | 1 | 4B | `count: u32`, `offsets[count+1]: u32`, `utf8_bytes[]`. `offsets[0] == 0`, monotonic, `offsets[count] == bytes_len`. Valid UTF-8, no `Bidi_Control`, strictly ascending unsigned UTF-8 byte order, unique, no unused entries (`D8`). Empty `""` is allowed only when referenced by a Wasm import `(module, name)`. Defined function, import `@name`, mapping, and protocol `$name` entries match `^[a-z][a-z_0-9]{0,95}$` |
| `0x03` | `TYPETAB` | 1 | 1B | Closed, function-independent composite types only: `TAG_FN`, `TAG_OR`, `TAG_PTR(align >= 2, power of two)`, signature-level `TAG_OWN(k / in_k)`, signature-level `TAG_STATE(grant... using k / in_k)`, F4 tree and nullable pointer. `TAG_OR` is valid only as a function, import, or `fn` result list (`>= 2` outcomes, non-nested). `ptr(1)` uses primitive `0x05`. Grants inside `TAG_STATE` are sorted by the numbers `(place, from, to, mode)`. DAG order by height then encoded bytes per the record grammar, unique, no unused entries (`D8`) |
| `0x04` | `CONSTPOOL` | 1 | 8B | 24-byte header `n_i32, n_i64, n_f32, n_f64, n_v128, pad=0` (each `u32`; non-zero `pad` is `D8`), followed by tightly packed raw-bit arrays in descending alignment order: `v128[n_v128]` (16B LE `u64` pairs), `i64[n_i64]`, `f64[n_f64]`, `i32[n_i32]`, `f32[n_f32]`. **Logical flat constant ID space** is `[i32..., i64..., f32..., f64..., v128...]` so small `i32` constants occupy 1-byte IDs `0..63`. Order: `i32`/`i64` strictly ascending zigzag; `f32`/`f64`/`v128` strictly ascending unsigned raw bits (preserving `-0.0` vs `+0.0` and every NaN payload per [ADR-076](decisions.md#adr-076)). Unique, no unused entries (`D8`) |
| `0x05` | `IMPORTS` | 1 | 1B | External function declarations occupying unified function IDs `0 .. imp_cnt - 1`. Each entry: `name_str`, `from` (`c(sym)` / `linux(n)` / `wasm(mod,name)` / `start(argc\|arg_size\|arg_copy\|exit\|environment_size\|environment_copy)`), boundary arg/result lists only (internal Coda types derive deterministically), optional F2 `choose`, `reach` (`0` args, `1` all, `2` memory; `4`, `5` and `6` for the same with a stated `stack`, whose bytes follow as `uvarint`) |
| `0x06` | `FUNC_SIGS` | 1 | 1B | Lightweight headers for all defined functions `0 .. func_cnt - 1` (unified call ID `imp_cnt + i`): `name_str`, `sig_type` (`TAG_FN` in `TYPETAB`), `sig_flags` (`bit0: HAS_NEEDS`), optional `[needs_cnt, feature_str...]`. Precedes `FUNC_BODY` so mutually recursive calls verify in one pass |
| `0x07` | `EXPORTS` | 1 | 1B | Non-empty export list preserving exact export order (Wasm export order and `G10` refusal order). Each entry: `func_idx`, `kind` (`0 = internal/wasm`, `1 = c_abi`), and for `c_abi`: `symbol_str`, boundary arg/result lists. Refuses `HAS_NEEDS` functions and `fn` references (`G10`) |
| `0x08` | `DATA` | 1 | 4B | `seg_cnt: u32` (`>= 1`), header array `(addr: u32, len: u32)[seg_cnt]` (or `(addr: u64, len: u32)[seg_cnt]` when `memory_pages > 65536`), concatenated `raw_bytes[]`. Strictly ascending, disjoint, `len > 0`, `u64(addr) + u64(len) <= u64(memory_pages) * 65536`, total `<= 16,777,216` B. Requires `HAS_MEMORY` (`G7`) |
| `0x09` | `MAPPINGS` | 1 | 1B | Precedes `FUNC_BODY`. F3 device mappings: `name_str`, `base: u64`, `size: u64`, `align: u32`, `widths_mask: u8`, `direction: u8`, `bus_order: u8` |
| `0x0A` | `PROTOCOLS` | 1 | 1B | Precedes `FUNC_BODY`. F3 concurrency protocols: `name_str`, `kind: u8`, `order: u8`, `scope: u8`, `grant_sig: type_id` |
| `0x0B` | `ASSUMPTIONS` | 1 | 1B | Reserved for auditable `unsafe` external contracts (`rule.md` Q10). Refused in v2.0 (`D4`) |
| `0x0C` | `FUNC_BODY` | 1 | 4B | `func_cnt` length-prefixed isolated function bodies (§7) |
| `0x0D` | `SHAPETAB` | 1 | 1B | F4 layouts with recursive child IDs ([records](wire-v2-records.md#shapes)) |
| `0x80` | `NAMES` | 0 | 1B | Closed optional section storing `%val` (absolute ID `0..value_cnt-1`) and `^blk` (`0..block_cnt-1`) names in its own self-contained string pool (never referencing `STRTAB`). When present, validated for UTF-8, NFC uniqueness per namespace per function, the text identifier rules, no `Bidi_Control`, and no `Default_Ignorable_Code_Point`. Stripped when packaging into LYRA Kind 4 |
| `0xFF` | `TRAILER` | 1 | 4B | Mandatory final section (§9). Any trailing byte after `end_magic[7]` in standalone mode is `D1` |

**Primitive Type IDs (`0x00..0x0F`):** `0x00 i32`, `0x01 i64`, `0x02 f32`, `0x03 f64`,
`0x04 v128`, `0x05 ptr(1)`, `0x06 own` (block-inferred), `0x07 state` (block-inferred),
`0x08 state[]` (explicit empty grant set), `0x09..0x0F` reserved (refused). IDs
`>= 0x10` index `TYPETAB[id - 16]`.

## 7. `FUNC_BODY`, relative `ValRef`, and `switch`

```text
FuncBody {
  body_len:  uvarint32          // byte length from fn_flags through end of last block
  fn_flags:  u16                // bit0: USES_MEM, bit1: USES_FLOAT, bit2: USES_ATOMICS,
                                // bit3: USES_REF, bit4: USES_OWNED, bit5: USES_SIMD,
                                // bit6: HAS_CALL, bit7: HAS_CYCLE (3-color DFS from block 0)
                                // bits 8..15: must be 0. Recomputed exactly -> mismatch is G15
  block_cnt: uvarint32          // >= 1
  value_cnt: uvarint32          // exact total SSA values defined in this function
  inst_cnt:  uvarint32          // exact total instructions across all blocks (excluding terminators)
  block0:    Block0             // inherits parameter types from FUNC_SIGS[fn].sig_type
  blocks:    BlockN[block_cnt - 1]
}
```

- **Dominance order.** Blocks appear in dominance order (every dominator precedes the
  blocks it dominates). Because relative IDs alone do not forbid referencing a non-dominating
  earlier sibling or unreachable block, the verifier still builds the dominator tree and
  refuses any non-dominating use (`G1`).
- **Block-local F2 grants.** Non-entry `BlockN` parameters carry either a closed `type_id`
  or an inline F2 `state`/`own` grant list whose places carry a 2-bit tag (`0 = param_k`,
  `1` reserved here for result-only `in_k`, `2 = rel_val_v` resolved against `curr_v` at block entry before `param_cnt`
  is added).
- **`ValRef` and `curr_v` progression.** Every value operand is a `uvarint32` `ValRef`
  (immediates such as `spend`/`enter`/`leave` amounts, `slot`/`alloc`/`load_at` alignments,
  and `lane`/`shuffle` indices are plain `uvarint32`/`u8`, not `ValRef`):
  - **LSB = 1**: `CONSTPOOL[ref >> 1]`.
  - **LSB = 0**: relative SSA value `d = ref >> 1`, yielding absolute ID
    `v = curr_v - (d + 1)` (`d >= curr_v` is `G1`).
  - `curr_v` starts at `sig.in_cnt` at block 0, advances by `param_cnt` after each
    non-entry block header, and advances by `def_count(I)` **after** decoding all operands
    of instruction `I` (multi-result `r_0 .. r_{k-1}` receive IDs
    `curr_v .. curr_v + k - 1`, so immediately after `I`, `d = 0` denotes `r_{k-1}`).
    Unreachable blocks still advance `curr_v` in block order and see only their own values.
- **`switch` delta encoding.** Encodes `case_cnt: uvarint32` (`1..1024`), `sw_flags: u8`
  (`0`; reserved for future F15 default-less exhaustive switches), `c_0: svarint32`, and
  `delta_i: uvarint32` for `i >= 1`. Map `u_0 = (u32)c_0 + 0x80000000` (mod `2^32`); for
  each `i >= 1`, **refuse (`D5`) if `delta_i >= 0xFFFFFFFF - u_{i-1}`** (preventing
  `i32::MAX` wrap), then set `u_i = u_{i-1} + 1 + delta_i`.

## 8. Opcode table

Scalar arithmetic and comparison opcodes are polymorphic over their typed operands
(`ValRef` resolves every SSA value and `CONSTPOOL` entry to a unique type in one pass).
Conversions whose destination type is not implied by their operand (`from_u`, `from_s`,
`to_u`, `to_s`) carry a 1-byte destination primitive type ID immediately after the opcode.

| Range | Group | Opcodes |
| --- | --- | --- |
| `0x00..0x0F` | Terminators | `0x00 trap`, `0x01 return`, `0x02 jump`, `0x03 switch`, `0x04 tail`, `0x05 tail_ref`, `0x06 return_as` (F2), `0x07 alloc` (F2), `0x08 invoke` (F2), `0x09 invoke_ref` (F2) |
| `0x10..0x2F` | Integer ops | `0x10 add`, `0x11 sub`, `0x12 mul`, `0x13 div_u`, `0x14 rem_u`, `0x15 div_s`, `0x16 rem_s`, `0x17 and`, `0x18 or`, `0x19 xor`, `0x1A shl`, `0x1B shr_u`, `0x1C shr_s`, `0x1D eq`, `0x1E ne`, `0x1F lt_u`, `0x20 lt_s`, `0x21 wrap`, `0x22 zext`, `0x23 sext`, `0x2A mul_high_u` of two `i64`. `0x24..0x29` and `0x2B..0x2F` reserved (`D6`: future `clz`/`ctz`/`popcnt`/`rotl`/`rotr`/`bswap` in this order, and `mul_high_s`) |
| `0x30..0x4F` | Floats (F1) | `0x30 fadd`, `0x31 fsub`, `0x32 fmul`, `0x33 fdiv`, `0x34 fsqrt`, `0x35 feq`, `0x36 flt`, `0x37 fle`, `0x38 bits`, `0x39 from_bits`, `0x3A from_u(ty)`, `0x3B from_s(ty)`, `0x3C widen`, `0x3D narrow`, `0x3E to_u(ty)`, `0x3F to_s(ty)`. `0x40..0x4F` reserved (`D6`: future `fma`, rounding ops `ftrunc`/`ffloor`/`fceil`/`fnearest`/`fties_away`; non-deterministic `fmuladd` is excluded from F1) |
| `0x50..0x5F` | Calls & refs | `0x50 call`, `0x51 ref` (P2), `0x52 call_ref` (P2), `0x53 addr_of` ([a C export](host.md#32-exports-with-a-signature), no profile) |
| `0x60..0x7F` | Flat memory & actions | `0x60..0x63 load8/16/32/64`, `0x64..0x67 store8/16/32/64`, `0x68 copy`, `0x69 fill`, `0x70 read`, `0x71 write`, `0x72 send`, `0x73 stop`, `0x74 check`, `0x75 spend(n)`, `0x76 enter(n)`, `0x77 leave(n)`, `0x78 room` |
| `0x80..0x8F` | Flat F3 | `0x80 atomic_load`, `0x81 atomic_store`, `0x82 atomic_rmw` (`xchg/add/sub/and/or/xor/min_u/max_u/min_s/max_s`), `0x83 atomic_cas`, `0x84 fence`, `0x85 spawn`, `0x86 join`, `0x87 wait`, `0x88 wake` |
| `0x90..0xAF` | Owned F2, F3 and [devices](wire-v2-records.md#device-operands) | `0x90 slot`, `0x91 free`, `0x92 offset`, `0x93 address` (carries `address_observation` effect; never constant-folded), `0x94 load_at(ty,align)`, `0x95 store_at(ty,align)`, `0x96 copy_at`, `0x97 fill_at`, `0x98 copy_in`, `0x99 copy_out`, `0x9A split`, `0x9B merge`, `0xA0..0xA3 atomic_*_at`, `0xA4 share`, `0xA5 unshare`, `0xA6 volatile_load`, `0xA7 volatile_store` |
| `0xB0..0xBF` | F4 | `0xB0 empty`, `0xB1 pack`, `0xB2 unpack` (ending), `0xB3 null`, `0xB4 some`, `0xB5 if_some` (ending) |
| `0xF0 <subop>` | SIMD & CPU (F5) | `splat`, `lane`, `set_lane`, `shuffle`, `vadd`, `vsub`, `vmul`, `vdiv`, `vsqrt`, `vand`, `vor`, `vxor`, `vshl`, `vshr_u`, `vshr_s`, `veq`, `vlt_u`, `vlt_s`, `vfeq`, `vflt`, `vfle`, `vselect`, `vbits`, `load128`, `store128` (unaligned flat access per [vectors.md](vectors.md#2-instructions)), `feature`, `vfmin`, `vfmax`, `sha256_two`, `sha256_abcd`, `sha256_efgh`, `sha256_mix`, `sha256_next` |
| `0xF1..0xFE` | Future pages | Reserved (`D6`) |
| `0xFF` | Sentinel | Always refused (`D6`) |

## 9. Mandatory `0xFF TRAILER` (4-byte aligned, Zero-Trust)

```text
TrailerPayload {
  section_cnt: u32                           // count of body sections 0x01..0x80 (excludes 0xFF)
  sections:    SectionDirEntry[section_cnt]  // 12B each: id:u8, flags:u8, pad:u16=0,
                                             //   offset:u32 (byte offset of Section.id from 0),
                                             //   byte_len:u32 (payload length)
  func_cnt:    u32
  func_dir:    FuncDirEntry[func_cnt]        // 32B each (8 x u32):
                                             //   name_str_id: u32
                                             //   sig_type_id: u32
                                             //   fn_flags:    u16, pad: u16 = 0
                                             //   block_cnt:   u32
                                             //   value_cnt:   u32
                                             //   inst_cnt:    u32
                                             //   body_off:    u32 (byte offset of FuncBody.fn_flags)
                                             //   body_len:    u32 (equals FuncBody.body_len)
  trailer_len: u32                           // includes this u32, excludes end_magic
  end_magic:   u8[8]                         // 0A 1A 0A 0D 41 44 4F 43 ("\n\x1a\n\rADOC")
}
```

Compute with checked u64 arithmetic. Require
`trailer_len = 12 + 12 * section_cnt + 32 * func_cnt` and
`byte_len = trailer_len + 8`. Directories follow section and definition order.
Offsets are absolute from module byte zero. Count defined functions only.
Reject a truncated footer before subtraction. A standalone reader also checks
that the framing reaches exactly EOF.

- **Random access (`mmap`).** Read `EOF - 12`, verify `end_magic`, check
  `trailer_len <= file_len - 8` without wrap, jump to `EOF - 8 - trailer_len`, and
  validate all bounds before slicing `sections` or `func_dir`.
- **One-pass Zero-Trust verification (`D9`).** A streaming verifier records actual
  section `(id, flags, offset, byte_len)` and `FuncBody` headers while reading the body
  and refuses any single-field mismatch, non-zero pad, or wrong `trailer_len`/`end_magic`.

## 10. Limits, refusals, fuel, and pass obligations

| Limit | Wire v2 | Notes |
| --- | ---: | --- |
| Module size | 256 MiB | Matches LYRA 1.0 section cap |
| Functions + imports | 65,536 | Smaller S0 tools answer `unsupported size` |
| Blocks / SSA values per function | 65,536 / 1,000,000 | Checked before allocation |
| Items per type/arg list / `switch` cases | 128 / 1,024 | Those of the first format |
| `TYPETAB` entries / `fn` nesting depth | 2,048 / 64 | Count nested function types |
| `CONSTPOOL` entries / `STRTAB` bytes | 65,536 / 1 MiB | Checked before allocation |
| `memory_pages` / `DATA` bytes | 65,536 (4 GiB, narrow) or 2^32 (256 TiB, wide) / 16 MiB | Inherited from F0; wide in [host.md](host.md#11a-wide-addresses) |

- **Work budget.** Smaller tools may cap
  functions at 8,192, blocks at 4,096, values at 16,384 and nesting at 16.
  Report unsupported size within the wire limits and D7 beyond them.
  Charge work linearly for `STRTAB`, `TYPETAB`, `CONSTPOOL`,
  `SHAPETAB`, `TRAILER`, and `NAMES` alongside instructions, blocks, imports, and `DATA`, reporting
  `unsupported size` before native instruction budgets can expire.
- **Refusal codes.** Decoder/framing (`D1` header/magic/reserved/trailing bytes, `D2`
  `profile_flags` mismatch, `D3` non-canonical/overflow `PrefixVarInt`, `D4`
  unknown/misordered/duplicate/non-zero-pad section, `D5` `switch` wrap/empty cases, `D6`
  unknown/reserved opcode, `D7` limit exceeded, `D8` table canonical/UTF-8/Bidi fault,
  `D9` `TRAILER` mismatch, `D10` `IMPORTS`/`EXPORTS` form fault) and graph verification
  (`G1..G7`, `G9..G12` of the first profiles including thread restrictions, `G13`
  exported vector, `G14` F5 unguarded `needs` call or `ref`, `G15` function flags, `G16` shape fault).
  Owned memory (F2) keeps the codes `F3` to `F16` of the
  [verifier](../../graph/owned.md#rules-of-ownership).
- **Fuel.** Constant `ValRef` operands cost 0 fuel; every instruction and block ending
  costs one interpreter fuel unit before execution, including float operations.
  Starting an export costs zero. Separately, `spend 100` consumes 100 program
  budget units or ends exhausted without debiting them. No fuel means
  inconclusive before the debit. Compare completed runs across versions with
  sufficient fuel and identical program budgets ([execution](semantics.md#fuel)).
- **Pass and backend obligations.**
  - Passes modifying values, constants, or functions (`narrow`, `inline`, `uncalled`, etc.)
    must garbage-collect and re-sort `CONSTPOOL`/`STRTAB`/`TYPETAB`, recompute
    shape reachability and `profile_flags`/`fn_flags`, regenerate `0xFF TRAILER`, and either update or strip
    `0x80 NAMES`.
  - Identical-function deduplication (I8) and memoization (`rtmemo`) must hash resolved
    `(type, raw_bits)` constant values rather than raw `CONSTPOOL` IDs and must never
    merge functions whose addresses are observable
    ([36-freestanding.md](../../../lyren/.x/spec/36-freestanding.md#L121)).
  - A lowerer gets the [loader's cells](#constants-in-a-graph) as `const` instructions. Hoisting constants remains an optimization with its own check.

### Constants in a graph

Wire v2 has no `const` instruction, while the graph of `coda/graph` has one. A loader
may put a `const` cell into the graph for a constant operand.

- A cell stands in the block that uses it, ahead of its user. For an operand of an ending
  it stands at the end of the body. One cell in block 0 would not do, since a block that
  no path reaches sees only its own values.
- No `const` costs [fuel](semantics.md#fuel) or takes the turn of a thread, also one that
  a pass has made. The `.cw` writer turns each `const` back into a pool
  operand, so writing a module and reading it again does not change the fuel of a run.
- Cells count against a tool's limits on values of a function, instructions of a block,
  cells and work. A tool answers `unsupported size` for a module that they push over.
- `value_cnt`, `inst_cnt`, relative `ValRef`, `NAMES` and the places of refusals count
  only what the `.cw` module has, without these cells.
- No [grant](wire-v2-records.md#types-and-grants) names a cell, since `.cw` has no
  definition for it. A pass skips a fold or substitution that would make one do so. A
  writer that meets such a grant answers `unsupported`.

## 11. Open points

| Question | State |
| --- | --- |
| Byte order for F2 owned memory, F3 atomics, and F5 `v128` on big-endian `s390x_linux` | Same open point as [types.md](types.md#9-open-points); flat memory stays little-endian |
| Coda-native certificate codec for LYRA Kind 3 (optimization plan Decision C) | Deferred until a checked certificate consumer exists |
| Exact `ASSUMPTIONS` (`0x0B`) record schema for `unsafe` contracts | Deferred to Q10 of [order.md](../../optimizations/order.md#questions) |
