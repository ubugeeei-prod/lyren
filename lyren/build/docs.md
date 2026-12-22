# API documentation

[Workspace configuration](README.md)

Write a block of `///` comments immediately above a top-level `let`.
Start both the comments and the declaration in column one.

```lr
/// Return the input without changing it.
/// The argument is an unsigned word.
let identity : u32 -> u32 =
  | x -> x
```

Save this as `identity.lr` and run either command from the same directory.

```sh
lr docs identity.lr > api.html
lr docs < identity.lr > api.html
```

Open the resulting HTML locally. Entries follow source order and show the
name, any type on the declaration line and the comment text. Use an empty
`///` line to separate paragraphs. A blank source line, a regular `//`
comment or a divider beginning with `////` ends the block.

The command reads one source file or standard input without compiling or
running it. It accepts up to 81,919 bytes and rejects NUL. Use UTF-8 for
documentation. The S0 compiler still requires ASCII source. HTML markup
in comments is displayed as text. The generator does not infer types,
resolve imports or filter declarations by visibility.

[Editor hover](../lsp/README.md) shows the same block, also as text, for
a checked dependent declaration and every name that uses it.
