# Native document checks

Use the [C0 unit order](../../../lyren/std/doc/README.md) for each row,
replacing the final source. Run each native program with empty stdin,
require status 0 and compare stdout byte for byte, including the last LF.
The expected files are fixed test inputs. Do not regenerate them on replay.

| Last source | Expected stdout |
| --- | --- |
| [intro.lyr](../../../lyren/.x/examples/intro.lyr) | [intro.html](intro.html) |
| [escape.lyr](escape.lyr) | [escape.html](escape.html) |
| [reject.lyr](reject.lyr) | [reject.txt](reject.txt) |
| [large.lyr](large.lyr) | 1,376,498 bytes in 8,208 lines |

The introduction links forward and back. Its example prints one byte,
ASCII A. The second page keeps distinct IDs for identical chapter titles
and includes escaped delimiters, literal entity text, a tab, a backslash
and four-byte UTF-8. The rejection list covers validation before output,
including mutation after a successful check.

For the large page, require 8,192 lines matching the extended regular
expression `^<p>(&#38;){32}</p>$`. Each paragraph occupies 168 bytes.
The remaining 242 bytes frame the page. A full output buffer or a fresh
entity string per escape would exceed the C0 arena.

## API pages

The same replay compiles [lyren docs](../../../lyren/docs/docs.lyr) and runs
it on [signatures.lyr](signatures.lyr). Require status 0 and the bytes of
[signatures.html](signatures.html). The fixture covers types that span
lines, `==` and `<=` in a type, next-dialect paths before `:=`, comments
inside a signature, a scope, typed clause heads after `:=` and three
broken declarations.

| Input | Status | Expected stdout |
| --- | --- | --- |
| CRLF signature with `α` and a Japanese comment | 0 | LF lines, UTF-8 unchanged |
| CRLF typed head on two lines, then `\| n -> n` | 0 | Both head lines, no body |
| CRLF typed clause right after `:=`, then `\| n -> n` | 0 | One head on its own line |
| The same clauses laid out below `:=` | 0 | The same page |
| NUL after a signature line | 1 | `NUL in documentation input.` |
| 81,919 bytes, one signature of 9,099 lines | 0 | 109,384 bytes |
| The same input followed by LF | 1 | `Documentation input exceeds 81919 bytes.` |

The large signature checks that each line stays in a constant-space loop.
C0 reuses a frame only for a direct self call, and fewer than 9,099 calls
[can nest](../../../lyren/.x/spec/s0/nested-calls.md). A call per line through
another function would trap after part of the page.

## Type boundaries

Concatenate only `lyren/std/doc/document.lyr` and the named fixture,
without a separator or process imports. Run C0 directly. Require status 1
and exactly the indicated diagnostic with LF. Never lower these outputs.

| Fixture | Diagnostic |
| --- | --- |
| [misplaced_heading.lyr](types/misplaced_heading.lyr) | E11@1061 |
| [raw_language.lyr](types/raw_language.lyr) | E11@1001 |
| [raw_link.lyr](types/raw_link.lyr) | E11@995 |

## Source filter boundaries

Check the build-time filter separately. Hex pairs below denote input bytes.

| Input | Expected output |
| --- | --- |
| 81,919 spaces | Unchanged |
| 81,907 spaces followed by 日 | Same spaces followed by `\xe6\x97\xa5` |
| 81,920 spaces or 81,907 spaces followed by 日本 | Trap, empty stdout |
| `00`, `e3 81`, `c0 80` or `ed a0 80` | Trap, empty stdout |
| `5c e6 97 a5` | Trap, empty stdout |
| `5c 5c e6 97 a5` | Two backslashes followed by `\xe6\x97\xa5` |

## Process integration

For Linux process builds, prepend the
[LRP4 common prefix](../../../lyren/build/native/tools/README.md) to the
unit before binding. Check for `LRP4` followed by 21 little-endian
32-bit import indices and the B0 image. Link with the current Linux
process linker and repeat the native checks on x86-64 Linux. The library
itself uses no process imports.
