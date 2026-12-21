# C0 lexer fragments

[digit.lr](digit.lr) is a Lyren definition, paired with a single-byte
[probe](probe.lr). [digit.b0](digit.b0) is a hand translation of both,
not compiler output. No source parser is involved in its execution.

| Index | Instruction | Correspondence |
| --- | --- | --- |
| 0 | Read | read 0 ignores its argument |
| 1–2 | Const 48, Sub | byte - 48 modulo 2^32 |
| 3–4 | Const 10, Lt | unsigned comparison produces 0 or 1 |
| 5 | Write | the two match arms write that same value |
| 6 | Halt | main result discarded |

The B0 unit suite checks the image against the independent ASCII digit
predicate for every octet and EOF. It cannot detect source drift until C0
itself can compile these definitions. At that point repeat the same checks
against the generated image.

## Compiling one decimal expression

[decimal.lr](decimal.lr) and digit.lr define a narrow compiler from a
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
| 32–42 | Emit the header and Const opcode |
| 43–60 | Emit the value least significant byte first |
| 61–71 | Emit Halt with zero operand and stop |

For example, input 42 produces these 14 bytes. Executing that image leaves
42 on the stack. It does not print the value.

```text
4c 42 30 01  01 2a 00 00 00  00 00 00 00 00
```

Only the produced constant image is generated automatically. Rebuilding
the decimal compiler from its Lyren definition still requires a source
compiler for S0.
