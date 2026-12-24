# API documentation

[Workspace configuration](README.md)

Write a block of `///` comments immediately above a top-level `let`.
Start both the comments and the declaration in column one.

```lyren
/// Return the input without changing it.
/// The argument is an unsigned word.
let identity : u32 -> u32 :=
  | x -> x
```

Save this as `identity.lyr` and run either command from the same directory.

```sh
lyren docs identity.lyr > api.html
lyren docs < identity.lyr > api.html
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

```lyren
/// Folding two literals agrees with the evaluator.
let fold_literals :
  forall (a b : u8) ->
    eval (fold_root (add8 (lit a, lit b))) = a + b :=
  | a b -> refl
```

A blank line, a line in column one or an indented clause starting with `|`
ends a signature that has no definition, so a broken declaration never
takes in the declarations after it. A declaration without a type, such as
`let shape := ( ... )` or `let base := 33`, shows only its name.

A definition by clauses without a declared type shows each typed clause
head instead. The clauses start on the next line, after a `:=` that ends
its line, or right after `:=`. A head runs from its `|` to the first `->`
outside brackets, on as many lines as it takes, so it states the inputs
and the result. An untyped head such as `| n` is left out. `lyren fmt` moves
a clause on the line of `:=` to a line of its own, two spaces in, and the
page shows its head there already. Later lines of such a head keep their
indentation as written.

```lyren
/// The checked sum of two words.
let checked_add :=
  | (a : u32, b : u32) : checked_u32 -> (
    let sum := a + b;
    match sum < a with
      | true  -> overflow
      | false -> exact sum
  )
```

This entry shows `let checked_add` and `  | (a : u32, b : u32) : checked_u32`.
Only lines that start with `|` at the indentation of the first clause begin
a head. Deeper lines, such as the arms of a `match`, belong to a body. The
page never shows a definition body.

The command reads one source file or standard input without compiling or
running it. It accepts up to 81,919 bytes and rejects NUL. Use UTF-8 for
documentation. The S0 compiler still requires ASCII source. HTML markup
in comments is displayed as text. The generator does not infer types,
resolve imports or filter declarations by visibility.

[Editor hover](../lsp/README.md) shows the same block, also as text, for
a checked declaration and every name that uses it.
