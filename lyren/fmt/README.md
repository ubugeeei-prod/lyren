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

The [line document library](../document/) maintains versioned snapshots,
maps UTF-16 edit ranges and reuses parsed lines. Its conservative formatter
handles plain bindings while preserving incomplete lines. The
[native edit matrices](../../tests/compiler/document/) cover 936 insertions
and 1,104 range replacements.
