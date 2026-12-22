# S0 formatter

[fmt.lr](fmt.lr) runs as a standalone Lyren program. Follow the
[native build instructions](../../.x/checks.md) through
`probes pack`. The resulting `workspace-tools/fmt` filter takes a source
file on stdin and writes the formatted bytes to stdout.

It changes spacing between top-level declarations and around sum constructors.
A typed clause starts on its own line with a two-space indent. A leading
comment block stays with its declaration. Each inline match arm starts on
a fresh line.
Local bindings keep their layout. The pass preserves LF and CRLF inputs and skips
unterminated quotes and non-ASCII input, unbalanced parentheses and sources
larger than 65,535 bytes. It only checks lexical boundaries. Other invalid
S0 programs may still receive whitespace edits.

The [line document library](document/) maintains versioned snapshots,
maps UTF-16 edit ranges and reuses parsed lines. Its conservative formatter
handles plain bindings while preserving incomplete lines. The
[native edit matrices](../../tests/compiler/document/) cover 936 insertions
and 1,104 range replacements.

## Model fixtures

Combine model.lr with a consumer and compile as S0 revision 3. Call
read_line with a reusable 196608-byte arena and offset 1. Zero means
EOF. A positive result is the object offset until the next read.
The first byte at each offset identifies the kind. The side table
records the exclusive end of each parsed value.

This reader accepts one object per line, nested objects and arrays,
plain printable ASCII strings without escapes, booleans and unsigned
decimal u32 integers. It rejects duplicate keys, unsupported JSON,
more than 16 container levels with scalar leaves, and lines longer
than 65533 bytes excluding LF. Invalid records trap before delivery.

## Source lint

Compile lint.lr with the revision 7 compiler and pass one source on stdin.
An empty output means no warnings. Diagnostics use L followed by a rule
number, an at sign, a one-based line and a one-based byte column.

| Rule | Meaning |
| --- | --- |
| L1 | Fourth nested parenthesis in an expression |
| L2 | Fourth nested match at increasing indentation |
| L3 | Inline match arm or sum constructor |
| L4 | Missing blank line between top-level declarations |
| L5 | Source larger than 65535 bytes |
| L6 | Code past byte column 88 (opt in per file) |

The token scanner skips quoted text and line comments. A parenthesis introducing
a let sequence begins a fresh expression context. Match alignment uses
the indentation of the source. This is a style check independent of C0.
A repository adds its own checks as [lint rules](../cli/lint.md).

### File length in this repository

The built-in linter sets no line limit. This repository keeps every file
at 666 physical lines or fewer with its own [rule](../../.x/lint/lines.lr),
which the `lint_file_length` task in `lr run check` runs. Each LF ends one line,
including in CRLF. Blank lines and comments count. A nonempty suffix
without LF counts once. An empty file has zero lines. After 666
LF-terminated lines the next byte gets a single L7 at line 667, column 1.
Split the file by responsibility and keep the whitespace that makes it
readable.

The [native tooling suite](../../tests/compiler/tooling/layout.lr) runs
the rule and the built-in linter at each boundary, with LF and CRLF line
ends. It also counts every tracked file, including fixtures and the suite
itself, with its own reader. The temporary
`migration` table pins exact paths and counts in `git ls-files` order.
Lower the count when a file shrinks. Remove its row when it reaches 666
lines or leaves the tree, and renumber subsequent rows. Growth fails CI.
These ceilings never suppress other lint rules or change CLI output.

### Width feedback

This repository enables [code width](../../.x/lint/code_width.lr) with
the `lint_code_width` task in [the workspace](../../.config.lr). It reports
L8 without per-file settings. Run `./x lint_code_width` or `./x check`.

For standalone L6 feedback, put `// lint: width=88` exactly on the first line of a source file to enable
L6. Use the usual `lr lint FILE` command. The directive is an ordinary comment
to the compiler. Leaving it out keeps L1 through L5 unchanged.

L6 points to the first code byte beyond column 88 on each line. A name
crossing the boundary gets a warning at 89. If whitespace or a quoted
literal crosses it, the next code token gets the warning. Comments,
quoted text and trailing whitespace alone never trigger L6. Columns are
one-based byte positions, including one byte per tab. They do not measure
Unicode display cells. CRLF counts as one line break.

Try moving long arguments onto aligned lines. For a repeated group of
arguments, give the group a type or extract a helper with a clear purpose.

```lr
let choose :=
  | (
    enabled : bool,
    when_enabled : u32,
    when_disabled : u32
  ) : u32 -> match enabled with
    | true -> when_enabled
    | false -> when_disabled
```

The lint pass emits diagnostics only. Layout does not reflow long lines
or split literals. See the [native fixtures](../../tests/tooling/README.md)
for boundary cases and the rendered L6 warning.

## Tests

[example-suite.lr](../../tests/example-suite.lr) shows a complete suite.
Put ordinary S0 helpers before one env.test block. Keep the explicit
comparison import immediately after the opening line. Start each case
with a nonempty quoted ASCII title without escapes. Give it one or more
assertion lines. Blank lines and whole-line comments between cases and
assertions are allowed.

```lr
env.test (
  let env.test.(expect, to_be);

  | it "should add"
    | expect (1 + 2) to_be 3
    | expect (2 + 2) to_be 4
)
```

The bootstrap accepts u32 expressions separated by a space, to_be and a
space. Evaluation is left to right and each expression runs once.
The comparison helper prints the first mismatch with the case title,
one-based source line and observed values before trapping. A complete
case prints one ok line. Names beginning with suite_ and main are
reserved for generated code.

Compile suite.lr and feed it the test source. On failure discard partial
output and read the last T1 diagnostic for the source line. On success
prepend test_runtime.lr and LF to the generated S0, then compile and
run with empty input. The normal C0 source and frame limits apply to the
expanded program. Type errors refer to the expanded source.
