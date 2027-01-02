# Code in its place

Request `X` of [`next_coda`](../README.md) puts the code of each
[splice](../../elaborate/quotes.md) where the splice stands. The direct compiler then
reads a program without `quote` and `splice`, and no function of it waits for code.

```sh
printf X | cat - marked tree | next_coda > placed.tree
```

The input is that of every other request, so the program has passed all checks. The output
is a [tree image](../../elaborate/images.md) or one line:

| Output | Meaning |
| --- | --- |
| An image | At least one declaration has its code in place |
| `kept` | The program stays as it is |
| `limit code@OFFSET` | The code of the splice at OFFSET has no end or is over a limit |

## The steps

1. [values.lyr](values.lyr) computes the argument of a splice. It runs the functions that
   make code, over the checked tree: functions, numbers, bools, tuples, `match` with guards,
   `let` and code. A name of the running program is a value without a content.
   [numbers.lyr](numbers.lyr) has the integers of up to 64 bits with each operator and
   `div`, `mod`, `quot` and `rem`. They wrap as in the [evaluator](../../interpret/README.md),
   whose [words](../../interpret/words/radix.lyr) they share.
2. [copies.lyr](copies.lyr) copies the whole declaration and writes the expression of the
   code in the place of the splice. Each local that the copy binds gets a name that nothing
   else has, as `x#7`. So no binder takes a name of another scope. A value of the build in
   code becomes a literal, see [literals.lyr](literals.lyr).
3. [expand.lyr](expand.lyr) goes over the declarations and writes the image.

The [driver](../../cli/spliced.lyr) gives the new image to the same filters as one from
the parser: the group filter, the checker and the settling filter. Nothing here is trusted
with a rule of types, owners or effects. If one of them or the lowering refuses the new
tree, the driver takes the program as it was, where code is a function.

Code that reads a place gives its value. So `mut (splice c)` with `quote n` for `c` becomes
`mut (let value#8 := n; value#8)`, since `mut n` would lend the place of `n` itself
(`spliced_places`).

## What stays a function

The copy must never mean anything else, so a splice stays if

- **code holds an owner.** Code from `quote (read a)` gives `a` back when the code is
  dropped, also if it never ran. The expression would keep `a` to the end of its scope,
  where a weak handle can still find it (`spliced_kept_owner`).
- **a number in code has no scalar type.** In its place nothing may ask for the type that
  it had, so the copy writes `u8 200` for the 200 of a `u8` (`spliced_widths`). The other
  types of numbers, as `nat`, have no such word here.
- **a type or an unknown name is spelled like a local.**
- **a maker needs more** than step 1 knows: a sum or a record, what a text holds, a number
  of more than 64 bits, arithmetic on a `nat`, an `int` or a float, or an effect.
- **code holds a function or a tuple** of the build, which has no literal here.

The splice then stands as it was, with its maker and all splices in its argument, and the
others of the declaration still have their code in place (`spliced_partly_sum`). If the
checker or the lowering refuses the new tree, all splices of the program stay.

Programs that `lyr` [splits](../../build/commands.md) into modules, `--origins`, the generator
and the evaluator always run code as functions. The evaluator is the reference for the
[programs](../../../tests/compiler/coda/next/spliced_programs.txt) of suite 75, and each
of them may have no closure before the optimizer.

## Limits

A build takes 60,000 steps, calls 200 deep and the 65,520 nodes of an image for all splices
of a program. Over that the driver warns with `N39` at the splice whose code was being
made and compiles the program with functions:

```text
grows.lyr:10:3  warning[N39] Not in its place: the code of this splice is over the limit
```

It is a warning since the program has the same meaning. It can be slower, and a tail call in
its code takes a frame.

## Why the tree and not the lowering

A lowering with a static environment would put the code in place without names, but each
rule about owners, handlers, loans and the results of `match` would need a second version
for code from another scope. Here the checks run again on a source that anyone could have
written, and both machine code and WebAssembly get the same tree. The price is a second run
of three filters for a program with a splice, and nothing for any other.
