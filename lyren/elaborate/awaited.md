# Inputs that nothing tells

An input without a type takes the one that a signature, the function around it or
[a polymorphic use](declarations.md#polymorphic-inputs) gives there. Where none does, as in
`let twice := | x -> x * 2`, the source has to write it, and the unit is
`unsupported binder` at the first such input. [awaited.lyr](awaited.lyr) finds out which
type to write, so that the [message](../lsp/README.md#an-input-without-a-type) can say it.

The check goes on with an unknown type. While an input waits, every later verdict and
otherwise the end of the unit refuses that input, and what the later parts ask of it is
only a suggestion. So no unit is accepted because of one, and `elaborate_whole` makes
sure of that behind the last declaration. The checks that the settling filter would make
are dropped from the input on, since a type in them may be a suggestion too.

| Use of the input | Suggested type |
| --- | --- |
| Under a function, an operator or a pattern whose type is known | The type that is known there |
| `x * 2`, or a number as a pattern | A number of a type that a later use may tell |
| `x / 2` and `ieee.equal x y` | `f64`, unless an earlier use tells another one |
| `p.age`, if one record of the unit alone has the field | That record |
| `f x` | A function from the type of `x` |
| `xs[i]` | A slice |
| A call of the function itself, or by a later declaration of the unit | The type of what the call passes |
| A hole of a text, or the operand of a conversion | None, since several types fit |
| None that asks anything | Any type, as `a` |

If each use only reads a field or lends the input, and its values do not copy, the
suggestion is a loan, as `ref person`.

A function that calls itself has no type before its first such call, see
[declarations](declarations.md). While an input waits, the call takes one without any
known part instead, and the end of the declaration compares the two.

## What the reason tells

The [reason](README.md#reasons) has one of these words, the type of the input and, where
the clause or the product around it was read, the type of that:

```text
unsupported binder@15 untold	number	number -> _ -> () / log
```

| Word | Meaning |
| --- | --- |
| `untold` | A part shown as `_` or `number` was still open where the check ended |
| `free` | The whole declaration was read, and each `_` fits any type |
| `lends` | The type is known, but it is or may be a loan, which an input has to write |
| `shape` | A pattern stands in the place of a name, and the type is that of the function |

Here the type of a function may take 150 bytes.
