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
