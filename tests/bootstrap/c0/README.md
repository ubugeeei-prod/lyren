# Historical C0 fixtures

These hand translations exercise the [B0 instruction set](../../../lyren/bootstrap/b0/).
The [self-build](../../../lyren/bootstrap/c0/core/) starts from `compiler.b0`.
The word packer here predates the [CLI archive encoder](../../../lyren/build/pack.lyr).

## C0 lexer fragments

[digit.lyr](digit.lyr) is a Lyren definition, paired with a single-byte
[probe](probe.lyr). [digit.b0](digit.b0) is a hand translation of both,
not compiler output. The [C0 core](../../../lyren/bootstrap/c0/core/) also compiles the Lyren source directly.

| Index | Instruction | Correspondence |
| --- | --- | --- |
| 0 | Read | read 0 ignores its argument |
| 1–2 | Const 48, Sub | byte - 48 modulo 2^32 |
| 3–4 | Const 10, Lt | unsigned comparison produces 0 or 1 |
| 5 | Write | the two match arms write that same value |
| 6 | Halt | main result discarded |

The B0 unit suite checks the image against the independent ASCII digit
predicate for every octet and EOF. The core compiler tests repeat these
checks against the generated image.

## Compiling one decimal expression

[decimal.lyr](decimal.lyr) and digit.lyr define a narrow compiler from a
nonempty sequence of ASCII digits to a B0 image. Supply the digits on stdin
without a trailing newline. Empty output means rejection. An execution trap
is a separate failure. This probe has no source diagnostics yet.

The checked-in [image](decimal.b0) is a manual translation. Its entire
[instruction listing](decimal.b0.txt) is checked against the decoded image.
Indices are zero-based.

| Indices | Meaning |
| --- | --- |
| 0–7 | Start at zero, read the required first byte and check its offset from 48 |
| 8–16 | Keep a copy of the digit in byte zero, reject an accumulator above 429496729 |
| 17–25 | Multiply by ten and add. A result below the digit means unsigned carry. Reject at 25 before any write |
| 26–31 | Read a byte. Branch to 2 for a tail call, otherwise pop EOF |
| 32–41 | Emit the header and Const opcode |
| 42–60 | Emit the value least significant byte first |
| 61–71 | Emit Halt with zero operand and stop |

For example, input 42 produces these 14 bytes. Executing that image leaves
42 on the stack. It does not print the value.

```text
4c 42 30 01  01 2a 00 00 00  00 00 00 00 00
```

The original images remain hand translations. Rebuilding
the decimal compiler from its Lyren definition is tested with the core
compiler.
A [migrated form](../../../lyren/.x/tests/division/README.md#migrated-emitter)
divides with quot and rem of the standard library. Its suite requires the bytes
that decimal.lyr writes.

## Rebuilding the images

[pack.lyr](pack.lyr) uses the same digit classifier. Its manually translated
seed reads a decimal opcode line followed by a decimal operand line per
instruction. Every line ends in LF. The first pair in digit.words is 18
and 0 (Read). The packer emits a header and little-endian records.
It checks u8 and u32 ranges, trapping on invalid text via an out-of-range
byte write. Discard partial output on failure. The decoder separately
rejects invalid opcodes, reserved operands, targets and empty programs.

From this directory on Linux x86-64, lower the packer and then
use its rebuilt executable to encode the decimal compiler.

```
set -e
work=$(mktemp -d)
seed=../../../lyren/bootstrap/b0/mlir/linux0.static
"$seed" < pack.b0 > "$work/pack"
chmod 700 "$work/pack"
"$work/pack" < pack.words > "$work/pack.b0"
cmp pack.b0 "$work/pack.b0"
"$seed" < "$work/pack.b0" > "$work/again"
chmod 700 "$work/again"
"$work/again" < decimal.words > "$work/decimal.b0"
cmp decimal.b0 "$work/decimal.b0"
```

The initial listings were transcribed from the hand-built images.
Re-encoding them checks the transport, not the correctness of that
translation. The seed inlines the digit check, turns tail calls into
branches and uses one scratch byte at address zero.

| Index | pack.b0 |
| --- | --- |
| 0–7 | Emit the header |
| 8–20 | Read pairs until EOF at a record boundary |
| 21–45 | Accumulate a digit and check both overflow conditions |
| 46–48 | Reject via a byte trap |
| 49–55 | Continue until LF and return the word |
| 56–75 | Write four little-endian bytes and return |
