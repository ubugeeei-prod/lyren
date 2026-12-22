# Next-dialect syntax tests

These programs test the [syntax library](../../../lyren/syntax/) against
the [clause boundary rules](../../../lyren/.x/spec/05-bars.md). The
[document runner](../document/runner.lr) builds and runs them in the
Linux bootstrap job. Each program starts with the five library sources in
their documented order, then [checks.lr](checks.lr).

| Program | Additional sources | Standard input |
| --- | --- | --- |
| Replay | [rewrite.lr](rewrite.lr), [bars.lr](bars.lr) | [bars.jsonl](../../../lyren/.x/tests/bars.jsonl) |
| Limits | [limits.lr](limits.lr) | Empty |

The runner also builds the [filter](../../../lyren/syntax/main.lr) from
the library and checks one tree and one limit failure through it.

## Replay

The replay decodes the id, source and status of each row. It looks up a
tree written from the rules before the parser ran, and the parser never
sees an id. A parse row needs a complete tree. A recover row needs a
recovered tree whose missing nodes sit at the expected offsets, as in
`(missing body@6)` after `| x ->`.

Each source is then rewritten five ways outside its literals and
comments. Every tree must stay the same apart from those offsets.

1. A line break before every token, using the token table of the parse.
2. Every space becomes LF.
3. Every space becomes CRLF.
4. Every space becomes a line comment `// | x -> y` on its own line.
5. Every name gains `_renamed`, compared by shape with names as `#`.

All 21 rows must appear exactly once.

## Limits

Each limit accepts its last valid input, then fails one step past it with
its own reason and no tree. The same arena then parses `x | y` again.

| Case | Last accepted | Reason past it |
| --- | --- | --- |
| Nested parentheses | 15 | Depth |
| Nested callbacks `(\| x -> ...)` | 10 | Depth |
| Nested matches | 15 | Depth |
| All nine operator levels in parentheses | 10 | Depth |
| Function type arrows | 30 | Depth |
| `x + x + ...` | 62 operators | Height |
| Source bytes | 65,535 | Source |
| `(x, x, ...)` | 16,384 tokens | Tokens |
| `f $ $ ...` | 1,024 error tokens | Repairs |

## Run on Apple silicon

Build each program like any C0 unit. For the replay:

```text
cat lyren/syntax/{arena,lexer,expressions,clauses,observe}.lr \
  tests/compiler/syntax/{checks,rewrite,bars}.lr > bars.lr
c0 < bars.lr > bars.b0
lower < bars.b0 > bars.o
ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o bars bars.o
./bars < lyren/.x/tests/bars.jsonl
```

It prints `bars: 21 rows, each with 5 token-aware rewrites`. The limits
program prints `limits: depth, height, source, tokens and repairs`. On
Apple silicon the replay took 0.07 s and the limits program 0.51 s, about
half of the native instruction budget.
