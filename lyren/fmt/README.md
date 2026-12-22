# Formatters

`lr fmt FILE` lays out S0 source and `lr fmt --next FILE` lays out
next-dialect source. Both print to stdout and leave the file alone. The
dialect never comes from the contents of the file: S0 stays the default,
and only `--next` before the file selects the next dialect. A `--next`
after the file, a missing file or another argument fails with
`Expected lr fmt [--next] FILE.` rather than laying out S0.

```text
$ lr fmt --next sample.lr
let combine :=
  | x y -> (x | y)
```

Each command runs a filter installed beside `lr`. The
[workspace builder](../../.x/workspace.lr) lists `fmt` with the shared
filters and builds `fmt_next` beside the editor's next-dialect filters,
which stay out of the tool archive. [The formatter
tests](../../tests/compiler/fmt/) run both through `lr`.

## S0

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

## Next dialect

The `fmt_next` filter is the [syntax library](../syntax/) followed by
[next.lr](next.lr). It parses the source and writes the
[layout](../syntax/README.md#layout) of a complete tree, which changes
only whitespace between tokens. Comments, literals and glyphs such as `→`
keep their bytes, the text parses to the same tree, and a second pass
prints it unchanged. A blank line after a comment stays, so
[lr docs](../build/docs.md) finds the same documented declarations
before and after formatting.

The formatter never rewrites text it could not parse. A declaration with
a missing or error node comes back byte for byte, with the whitespace and
comments before it, and with the rest of the file when it is the last
one, while the complete declarations around it are laid out, exit 0. One
unfinished arm therefore no longer keeps a whole file unformatted, and a
file whose only declaration is broken comes back unchanged, so an editor
gets no edit for it. A recovered expression comes back unchanged. An S0
declaration written with `=` does not parse as the next dialect and
stays as written; S0 revision 7 code that also parses as the next
dialect is laid out by its rules, since `--next` asks for them. A
[limit](../syntax/README.md#limits-and-cost) stops
the filter before it writes any layout. `lr` then prints one line and
exits with status 1:

```text
$ lr fmt --next deep.lr
lr: Next-dialect depth limit at byte 16
```

The parser limit is `source`, `token`, `node`, `depth`, `repair`, `step`
or `height`, and the offset is where the parse stopped. A source of
65,536 bytes stops at byte 65,535. A layout may take as many bytes as a
source, so every layout can be formatted, parsed and checked again. One
that would take more fails with `Next-dialect layout exceeds 65535
bytes`, even when its source is short: indentation can make a layout
much longer than its source.

On Apple silicon the filter took 0.16 s for the largest representative
source, 15,566 bytes, and 0.50 s for five of them joined into 52,203
bytes, whose 52,727-byte layout formats to itself. Its trimmed unit is
59,296 bytes, 18,951 C0 instructions and 14,504 tokens. It would pack
into about 13 KB, more than the tool archive had left.
