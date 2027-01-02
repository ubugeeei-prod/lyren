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
- In `([1)`, the sign matches the group immediately around the open brackets.
  Layout ends the brackets with `token_unclosed` and gives the parenthesis to
  its own group. A stray sign in `g (1]` before a separator, an infix operator or
  another closing sign stays beside the missing close. In `(let x := g (1]; x)`
  the semicolon still separates the binding from its body, and in `g (1] * 2 + 3`
  the multiplication still binds first. The [editor](../lsp/fixes.lyr) can then
  replace just the stray sign, even across a comment.
- In `([{1) + 2`, the first reading ends with the brackets and parentheses
  still open. On the second reading a closing sign can reach back through
  consecutive opening signs, up to the tree height limit. Here the braces and
  brackets both end before the `)`, so `+ 2` stays outside the group. The search
  stops at an intervening name or block. It also skips runs opened after the
  last unmatched opener. In `(g ([{1)])` only the first group was left open,
  so the inner `]` and `)` still close their own groups.
- At column 0 only a `let` leaves a group, since each token of an expression can stand on
  a line of its own. A comma or a semicolon at the start of a line leaves none.
- What the lines do not tell stays as it was. A group on the last line of a
  declaration ends at the end of it, and `f (a b` and `f (a) b)` can both have lost
  their sign at more than one place.

A source whose groups all close is read once, and the columns inside its groups mean
nothing, as [the specification](../.x/spec/03-syntax.md#layout-of-sequences) asks. In
any other each part is read at most twice, so the work stays linear.

[unclosed.txt](../../tests/compiler/syntax/unclosed.txt) holds the cases.

The pass that reads operator declarations counts these inserted signs as closing
signs too. In [before_operator.lyr](../../tests/cli/groups/before_operator.lyr)
both the precedence group and the operator stay at the top level. The two errors
point at the opening signs.
