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
name, the declared type and the comment text. Use an empty `///` line to
separate paragraphs. A blank source line, a regular `//` comment or a
divider beginning with `////` ends the block.

The signature ends where the definition begins, at `:=` or at a lone `=`
outside brackets. Comparisons such as `==` and `<=` stay in the type. In
the [next dialect](../.x/spec/10-elaboration.md#binding-update-and-equality)
`=` forms a path type, so a `:=` later on the same line takes precedence.
A long type may continue on indented lines and keeps their indentation.
Trailing `//` comments and lines holding only a comment are left out.

```lr
/// Folding two literals agrees with the evaluator.
let fold_literals :
  forall (a b : u8) ->
    eval (fold_root (add8 (lit a, lit b))) == a + b =
  | a b -> refl
```

A blank line, a line in column one or an indented clause starting with `|`
ends a signature that has no definition, so a broken declaration never
takes in the declarations after it. A declaration without a type, such as
`let shape := ( ... )`, shows only its name. The page never shows a
definition body.

The command reads one source file or standard input without compiling or
running it. It accepts up to 81,919 bytes and rejects NUL. Use UTF-8 for
documentation. The S0 compiler still requires ASCII source. HTML markup
in comments is displayed as text. The generator does not infer types,
resolve imports or filter declarations by visibility.

[Editor hover](../lsp/README.md) shows the same block, also as text, for
a checked declaration and every name that uses it.
