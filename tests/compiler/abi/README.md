# C boundary probes

Suite 44 of the [native replay](../native/) runs [replay.lr](replay.lr).
It joins the [C profile modules](../../../lyren/compiler/backends/native/abi.md)
with [words.lr](words.lr), [calls.lr](calls.lr) and [probes.lr](probes.lr),
compiles the unit with the suite's C0 and runs it once with
[abi.jsonl](../../../lyren/.x/tests/abi.jsonl) on stdin. The run must exit
0 with empty stderr, and its listing must match [rows.txt](rows.txt).

The probes print each row's id followed by checked or pending. A checked
row spells what the module observes in the words of its row and must
equal the row's expect exactly. Otherwise the probes print the
observation and trap. Each probe runs on both named native targets and
prints one observation when they agree, or each target's when they do
not. Then the probes print adjacent records, contracts and images and
the number of checked rows.

| Row | Probe |
| --- | --- |
| `abi_record` | Offsets, size and alignment of header(u8,u32) |
| `abi_layout` | The header contract with count claimed at offset 1 |
| `abi_padding` | The header image 01ffffff28000000, padding bytes ff |
| `abi_bad_bool` | Byte 2 lifted as a Boolean |
| `abi_reg` | ly_change on x86_64-linux-none: each member's register bits at the call and the return, values from `change` in [calls.lr](calls.lr), and padding inside those registers |
| `abi_sret` | ly_change on thumbv7m-none-eabi: where the result lives and where the argument's members sit |

`change` is the provider of the [peer fixtures](../../../lyren/.x/tests/interop/README.md)
written in S0. It flips the low bit of the tag and adds 2 to the count,
so tag 1 count 40 returns tag 0 count 42.

The adjacent records show tail padding, flat placement of (u8,u8,u32)
where nested pairs would take 12 bytes, the address width and members
the board lacks: u64, f32 and f64. They also show an empty record,
an unsupported width, and 1023 and 1024 members around the member limit.
The adjacent contracts accept the header claims in either order and
reject a moved, repeated, unknown or unclaimed member, an extra claim,
and a wrong alignment or size. The adjacent images read the header with
zero padding, reject one byte short and one byte long, read and reject
a Boolean member, read a u64 above 2^32 and a negative i32, and lift
bytes 0, 1 and 255.

The adjacent calls list every argument's homes, then the result's, on
both targets: ly_add, the header both ways, records of two and three
eightbytes, SSE and mixed eightbytes, seven integer arguments, a record
that no longer fits in registers followed by an integer that still
does, nine doubles, a result in memory before six integers, a header
split between r3 and the stack, the stack after that split, a header
after four words, results of four and five bytes, Booleans and
addresses, and 127 and 128 parameters around the limit. The board
refuses each 64-bit or floating value.

Expected values come from the row's expect and, for adjacent cases, from
the rules in [35-abi.md](../../../lyren/.x/spec/35-abi.md#native), the
[board contract](../../../lyren/.x/spec/36-freestanding.md#board-contract),
section 3.2.3 of the [System V AMD64 psABI](https://gitlab.com/x86-psABIs/x86-64-ABI)
and stages A to C of [AAPCS32](https://github.com/ARM-software/abi-aa/blob/main/aapcs32/aapcs32.rst).
The C declarations in the peer fixtures assert the same header size,
alignment and offset.

`abi_reg` and `abi_sret` are checked at the lowering: the homes are the
lowering's decisions and the values come from running `change`. No
adapter moves values into those homes yet, so no foreign caller has
exercised these conventions against Lyren code.

## Pending rows

- Spans and status results: `abi_pointer`, `abi_length`, `abi_empty`,
  `abi_overflow` and `abi_status`
- Ownership, callbacks and failure: `abi_owner`, `abi_release`,
  `abi_callback`, `abi_throw`, `abi_panic` and `abi_quiesce`
- Foreign peers and bindings: `abi_target`, `abi_zig`, `abi_cpp`,
  `abi_mismatch`, `abi_archive`, `abi_lto` and `abi_excluded`
- WebAssembly: `abi_wasm`, `abi_grow`, `abi_wit` and `abi_version`
