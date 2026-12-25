# Groups without a closing sign

No line inside parentheses, brackets or braces is compared with the
[blocks](README.md#blocks) around them. So a group that lacks its closing sign takes in
the rest of its declaration, and one forgotten `)` used to cost every step behind it.

Where a declaration ends inside a group, [blocks.lyr](blocks.lyr) goes back to the sign
that opened the outermost one and reads up to that place once more. This time a line
that leaves a group ends it. The pass adds `token_unclosed` there, a token of no width,
and the parser reads it as `(missing close)`:

```text
$ printf 'T| x ->\n  let a := f (x (1)\n  g a' | syntax
recovered
(clauses (clause (x) (group (seq (let (a) (app f (group (app x (group 1)) (missing close)))) (app g a)))))
```

- A line leaves a group if it stands no further right than the line that opened it.
  The group ends behind the last token before that line. A comma or a semicolon there
  belongs to the group around it, so in `x := f (1,` the group ends in front of it.
- A closing sign at the start of a line passes each group whose own line starts further
  right, as long as the line of the group around it starts at the column of the sign or
  further right. The groups that it passes end in front of it, and it closes the next.
- At column 0 only a `let` leaves a group, since each token of an expression can stand on
  a line of its own. A comma or a semicolon at the start of a line leaves none.
- What the lines do not tell stays as it was. A group on the last line of a
  declaration ends at the end of it, and `f (a b` and `f (a) b)` can both have lost
  their sign at more than one place.

A source whose groups all close is read once, and the columns inside its groups mean
nothing, as [the specification](../.x/spec/03-syntax.md#layout-of-sequences) asks. In
any other each part is read at most twice, so the work stays linear.

[unclosed.txt](../../tests/compiler/syntax/unclosed.txt) holds the cases.
