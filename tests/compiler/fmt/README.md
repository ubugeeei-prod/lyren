# Formatter tests

[runner.lr](runner.lr) runs `lr fmt` the way a user does, with the
driver and filters of the package. The Linux bootstrap job stages it
from the [workspace fixtures](../../../lyren/build/tests/workspace.lr).
Each expected layout was written from the
[layout rules](../../../lyren/syntax/README.md#layout) before the
formatter ran.

| Check | Input | Expected |
| --- | --- | --- |
| Sample | [sample.lr](sample.lr), its layout and a CRLF copy | [sample.out](sample.out), the same again, and CRLF |
| Attachment | [attached.lr](attached.lr) and its layout | [attached.out](attached.out), the same again, and the same `lr docs` page for both |
| Recovery | [recovered.lr](recovered.lr), a unit with three kinds of broken declaration, and two that end inside a broken last declaration | [recovered.out](recovered.out) and written layouts: each broken declaration as written, the complete ones laid out, no line break added after a broken last declaration, exit 0 |
| Kept | Three broken expressions and an S0 fixture | Every byte unchanged |
| Source limit | 65,536 and then 65,535 spaces | `lr: Next-dialect source limit at byte 65535`, then the spaces |
| Depth limit | 20 nested groups | `lr: Next-dialect depth limit at byte 16` |
| Layout limit | 2,099 elements of a sequence in 14 groups, 16 then 17 of them `ab;` | A 65,535-byte layout that formats to itself, then `lr: Next-dialect layout exceeds 65535 bytes` |
| Dialect | [sample.lr](sample.lr) without `--next`, and `lr help fmt` | The sample unchanged, since the S0 formatter skips non-ASCII text, and the usage |
| Arguments | `--next` after the file, no file, an extra argument | `lr: Expected lr fmt [--next] FILE.` |
| S0 | The five [S0 layout fixtures](../tooling/layout/) without `--next` | Their `.out` files |

A limit or a refused argument exits with status 1, prints nothing on
stdout and one line on stderr, and the next run succeeds.

## Representative sources

The runner also formats every tracked `.lr` file below `lyren/.x/tests`,
`lyren/.x/spec`, `lyren/syntax`, `lyren/fmt`, `tests/dependent` and the
guard and default cases in `tests/compiler`. A second `lr fmt --next`
over each result must print it unchanged. [check.lr](check.lr), built
after the syntax library and
[rewrite.lr](../syntax/rewrite.lr), then judges the first result without
the layout pass:

- The formatted text must parse to the same tree before name resolution,
  with every missing and error node, so a complete source stays complete.
- Every byte other than whitespace between tokens must survive in order,
  so no token, glyph, comment or literal changes. A comment may only
  change its line break between LF and CRLF.
- In a unit, every top-level declaration with a missing or error node
  must keep all its bytes. A recovered expression must come back byte for
  byte.

The checker keeps the parse arena, its input, both trees and the broken
declarations in one 983,040-byte arena, so sources over 24 KiB only take
the second pass. The runner prints the tally. When this was written it
read `fmt: sources at a fixed point, 279 laid out, 26 recovered, 0 kept,
0 over 24 KiB`. The recovered sources declare with `=`, as S0 and older
drafts do, which the next dialect does not parse; their declarations
written with `:=` are laid out. S0 revision 7 sources, such as the syntax
library itself, parse as the next dialect and lay out like it.

## Run on Apple silicon

Build a [package](../../../lyren/build/native_darwin.md#workspace-integration),
then build check.lr after the seven `lyren/syntax` sources and
`tests/compiler/syntax/rewrite.lr` like any C0 unit. The runner's `main`
assembles the checker with the Linux filter, so replace it with one that
takes the checker's path as a third argument. On Apple silicon the whole
run over 305 sources took 17 s, mostly in process start-up: each source
starts `lr` twice, each `lr` its filter, and the checker once.
