# Library modules of the next dialect

The modules here are written in the [next dialect](../../build/next.md). The
S0 libraries of the same names stay beside them until every user has moved, as
the [plan](../surface.md#when-a-module-is-done) asks. Each file ends with the
header of its module, and a program imports it by that path.

| File | Module |
| --- | --- |
| [num/bits.lyr](num/bits.lyr) | `env.std.num.bits` |

Name the file of a module before the program that uses it:

```text
$ cat turn.lyr
let env.std.num.bits

let main :=
  | () -> bits.rotate_left 1 2147483648 + bits.count 7
$ lyren exec --next lyren/std/next/num/bits.lyr turn.lyr
value 4
```

## Bits of a word

The functions take a `u32`, answer for every word and request no effect.
Their names and argument order are those of the
[S0 module](../num/README.md#bits-of-a-word), so the word comes last.

| Function | Answer |
| --- | --- |
| `count` | How many bits are 1 |
| `width` | How many bits the word needs, 0 for zero |
| `leading_zeros`, `trailing_zeros` | Zeros above the highest 1 and below the lowest 1, 32 for zero |
| `rotate_left by`, `rotate_right by` | The bits moved in a circle, by any count |
| `reverse`, `reverse_bytes` | The bits or the bytes in the other order |

The operators `&`, `|`, `^`, `~`, `<<` and `>>` are the rest of the S0 module.
Only a count that is no numeral has no operator yet.

[library_bits](../../../tests/compiler/placement/values/library_bits.lyr) calls
each function on edge words. Suite 41 runs it as a native program, and the
[transcript](../../../tests/next/transcript.txt) runs it in the reference
evaluator.
