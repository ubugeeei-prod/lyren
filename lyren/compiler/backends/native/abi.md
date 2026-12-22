# C boundary records

[abi.lr](abi.lr) applies C profile 1 of
[35-abi.md](../../../.x/spec/35-abi.md#native) to records on the two named
native targets. It is plain S0, so C0 compiles it into any program that
appends it. No front end produces records or contracts yet. Callers build
them with the constructors.

```lr
let header :=
  | (_ : u32) : c_members ->
    c_member ("tag", c_unsigned 8, c_member ("count", c_unsigned 32, c_members_end))
```

| Target | Convention | Member types | Address |
| --- | --- | --- | --- |
| `linux_sysv64`, x86_64-linux-none | sysv64 | 8, 16, 32 and 64-bit integers, f32, f64 | 8 bytes |
| `board_aapcs32`, thumbv7m-none-eabi | aapcs32-base | 8, 16 and 32-bit integers | 4 bytes |

The board row follows the [board contract](../../../.x/spec/36-freestanding.md#board-contract),
which has neither 64-bit integers nor floating point. A `c_boolean`
crosses as a u8 on both targets.

## Layout

`c_lay_out (target, members)` places each member in declaration order at
the next multiple of its alignment, which equals its size. The record
aligns to its widest member and its size rounds up to that alignment.
The result is `c_laid_out` with the size, the alignment and one offset
per member, or `c_refused` with a reason and the member at fault:

| Refusal | Cause |
| --- | --- |
| `c_no_members` | An empty record |
| `c_outside_profile` | A member type the target lacks, or a width other than 8, 16, 32 or 64 |
| `c_too_many_members` | More than 1023 members, the C17 limit for one structure |

The member limit bounds the work and keeps every offset and size below
2^14, so the sums cannot overflow. Counting stops one member past the
limit.

## Contracts

`c_check_contract (members, laid, contract)` compares an
[interface contract](../../../.x/spec/18-interfaces.md#interface-contracts)
with the layout of the same members. A contract claims each member's
offset by name, in any order, then the alignment and the size. It must
claim every member exactly once, since an unclaimed member could move
without changing any claimed number. The check reports the first breach:
an unknown member, more claims than members, a member claimed twice or
not at all, a moved member, then a wrong alignment or size. Its work is
at most quadratic in the member limit.

## Images

`c_read_image (target, members, laid, image)` decodes one foreign record
before any typed value exists. The image must hold exactly one record.
Only member bytes are read, so padding never matters. A Boolean member
must hold 0 or 1, as checked by `c_lift_boolean`. The values are two
words per member, low then high. Signed members keep their bits.

## Checks

[Suite 44](../../../../tests/compiler/abi/) replays the
[ABI scenarios](../../../.x/tests/abi.jsonl) with this module. To run its
probes on Apple silicon, build `c0` from `compiler.b0` with the Mac
lowerer as in [Darwin ARM64 object generation](darwin_arm64.md), then run
from the repository root:

```
cat lyren/compiler/backends/native/abi.lr tests/compiler/abi/words.lr \
  tests/compiler/abi/probes.lr > "$work/abi.lr"
"$work/c0" < "$work/abi.lr" > "$work/abi.b0"
"$tools/lower" < "$work/abi.b0" > "$work/abi.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/abi" "$work/abi.o"
"$work/abi" < lyren/.x/tests/abi.jsonl | cmp - tests/compiler/abi/rows.txt
```

## Limits

Records are flat. Nested records, arrays, spans, unions, bitfields and
packing are not modeled. Names are compared byte for byte, with no
normalization. No signature is lowered and no code passes these records
yet, so argument and result registers remain open. The checks do not
consult the native representation chosen by [layout](../../layout/).
