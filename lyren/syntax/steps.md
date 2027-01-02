# Missing separators between steps and fields

Line breaks mean nothing inside parentheses, so a step without its `;` takes in the lines
below it. In `let x := g a` with `h x` on the next line all four words are one call. The
parser then met the `)` and said that the expression after the binding is missing, a line
or more behind the place.

[steps.lyr](steps.lyr) reads such a step twice. The first reading is the usual one. If it
leaves an error, the file looks for the first token below the step that starts its own
line at the same column, outside of the groups in the step. It reads the step once more
up to that token and then what starts there. If both together go as far as the
first reading and leave fewer errors, the parser can recover a separator. Here it
is a `;`.

```text
$ printf 'T(\n  let x := g a\n  h x\n)' | syntax
recovered
(group (seq (let (x) (app g a)) (missing semicolon) (app h x)))
```

- A source without errors is never read again, so its columns still mean nothing. That
  leaves `log 1` above `log 2`, which is a complete call. The checker rejects its second
  input, and [the editor](../lsp/README.md#sources-in-lyren) then names the `;` as well.
- An update above another step has no error of its own: `x := 1` takes in the line below
  it up to the next `:=`, or up to the end of the group. So a step with a `:=` in front of
  a `:=` or a `)` counts as one with an error.
- `(x := 1` above `y := 2)` can lack a comma between two fields too. It becomes a sequence
  only if a `;` follows the two. A comma before or after the pair instead identifies a
  product. If the next line starts with a name and `:=`, the parser keeps both fields
  and puts the missing comma at the end of the first value. In
  `(x := 1,` above `y := 2` above `z := 3)`, the editor can insert a comma just after
  `2`. With no separator to settle the choice, the first reading stands.
- Three or more assignments can lack separators. When trying the second
  assignment, stop before a third name followed by `:=` at the same column.
  Otherwise the second value can take the name as an argument. For the first
  pair, the first comma or semicolon at this level settles the choice even
  when it follows the third assignment. A separator inside a value belongs
  to its own group.
- A line further right goes on with its step, a line at the first column may start a
  declaration, and a minus goes on with the step above it.
- An error of another kind in the step stays, since the second reading has it as well.
  A step keeps its first reading unless the second has fewer errors, so it does in
  `let x := g (1 + )` above `h x;`. Without that `;` the first reading also lacks what the
  `let` scopes over, and the second one stays.

A local binding first in parentheses starts a sequence even if a comma
follows it. In `(let x := 1, let y := 2; x + y)` both bindings keep
their scope. A comma between steps stays as an error on that sign, so
the editor can replace it with a semicolon. A product already started
with a comma, as in `(x, let y := 2, y)`, keeps its ordinary reading.
The commas in a pattern or value belong to their own group.

Once a comma has established a product, a semicolon after an assignment
and before a name and `:=` is an error on that sign. In
`(a := 1, b := 2; c := 3)` both `b` and `c` stay fields. A missing value still
gets its own diagnostic. The editor replaces just the semicolon, keeping
comments in place. A real comma before the next field rules out that edit.

Steps with errors that stand in each other are read again more often with each level.
So a unit may read about twice its own size again, and a small one some more. Behind
that each step keeps its first reading, so the work stays linear. The size counts bytes
as well as tokens, since a long string is a single token. One test of
[the server](../../tests/compiler/lsp/next_checks.lyr) has 16,000 lines below a step far
to the right, and a text of 110,000 bytes in six groups that each lack a `;`.

[steps.txt](../../tests/compiler/syntax/steps.txt) holds the cases.
