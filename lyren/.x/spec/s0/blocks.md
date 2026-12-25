# Blocks

The steps of a [sequence](README.md#unit-and-sequences) can stand on lines of
their own, without parentheses and semicolons.

~~~lyren
let line :=
  | (a b : u32) ->
    let _ := write a
    let _ := write b
    ()

let main :=
  | (_ : u32) ->
    line 72 73
    let total :=
      40
        + 9
    match total with
      | 49 ->
        line 79 75
        line 33 10
      | _ -> (line 78 79; line 33 10)
    total
~~~

This prints `HIOK!`. With the signs it reads as follows, and both spellings give
the same image.

~~~lyren
let line :=
  | (a b : u32) -> (
    let _ := write a;
    let _ := write b;
    ()
  )

let main :=
  | (_ : u32) -> (
    line 72 73;
    let total := 40 + 9;
    match total with
      | 49 -> (line 79 75; line 33 10)
      | _ -> (line 78 79; line 33 10);
    total
  )
~~~

[Chapter 3](../03-syntax.md#layout-of-sequences) has the rules, which hold for
both dialects. In short, `->` in front of a body and `:=` in front of a value
open a block when they end their line, and the next token sets its column. A
later line at that column is the next step. A line further right, or one that
starts with `|` or `|>`, goes on with the step. A line further left ends the
block. Inside of parentheses and brackets only the blocks that opened there
count. Comments and blank lines have no column.

## Errors

| Layout | Error |
| --- | --- |
| A line that ends a block and stands at the column of no other one | E65 at its first token |
| A step that starts with an operator, as `+ 9` at the column of the block | E65 at the operator |
| A step of another type than `()` in front of another step | E64 at its first token |
| A body that does not stand further right than the block around it | E27 or E21 at the next token, as nothing opens |
| A semicolon that belongs to no parentheses | E10 at the semicolon |
| A `let` as the last step | E10 at the end of its line |

## What S0 does not check

The lexer of C0 writes the signs that a block leaves out, so everything behind
it reads the explicit form. It compares columns only in a block. The next
dialect refuses three layouts that S0 takes:

- A bar, a pipe or the body of an arm may stand further left than what it goes
  on with. The bar still belongs to the match to which the signs give it.
- An arm of an outer match may follow a match without parentheses if that match
  ends a block of two steps or more.
- A tab in front of the first token of a line makes the line go on with the step
  above it. Indent with spaces.

`lyren fmt` leaves the steps of a block on their lines, and a whole file as it is
if the layout would change a step. [`lyren fmt --blocks`](../../../fmt/blocks.md)
turns parentheses and semicolons into blocks.

## Tools that read a source

A tool that finds the steps of a source on its own has to know blocks too. Those
that do so ask [steps.lyr](../../../compiler/README.md#steps-of-a-block), which draws
the signs as C0 does. The next dialect has a reader of its own, in
[lyren/syntax](../../../syntax/README.md).

| Tool | How it reads blocks |
| --- | --- |
| C0, and with it `lyren check`, `types`, `cost`, `lyren build` of a configuration | The lexer draws the signs |
| The [trimmer](../../../build/native/bind_input.lyr) of the runtime texts | Keeps the line breaks and the columns that C0 compares |
| [Interface linker](../../../build/interfaces.lyr) | Shared reader |
| [Macros](../../../compiler/macros/README.md) | Tokens of C0 |
| [Origins](../../../compiler/inspect/README.md) of `lyren inspect` | Tokens of C0 |
| [Clause report](../../../compiler/clauses/README.md) | Tokens of C0 |
| [Choice of the grammar](../../../compiler/dependent/README.md) of a unit, and the dependent checker | Shared reader |
| `lyren fmt` | Shared reader. Keeps the form of the source, and writes blocks with [`--blocks`](../../../fmt/blocks.md) |
| `lyren fmt --next`, `lyren check --next`, `lyren run --next` and the editor for the next dialect | Lexer of lyren/syntax |
| [`lyren lint`](../../../lint/README.md) | Shared reader |
| Rules for [width](../../../../.x/lint/code_width.lyr), [length](../../../../.x/lint/lines.lyr) and [order](../../../../.x/lint/order.lyr) | Need no steps. A declaration starts at the margin |
| [`lyren docs`](../../../docs/docs.lyr) | Needs no steps. Only a line at the margin ends a declaration |
| [`lyren test`](../../../test/README.md) | Needs no steps. An `expect` stands on one line, and helpers pass through |
| Hover, definitions and hints of the [editor](../../../lsp/README.md) for S0 | Need no steps. The rows come from `lyren types` |
| Highlighting in the [editors](../../../editors/README.md) and in the book | Needs no steps |
