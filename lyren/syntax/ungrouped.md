# Steps and constructors without their parentheses

A `;` separates steps in parentheses alone, and the constructors of a type stand in
parentheses. Whoever forgot the pair used to read about something else. The first `;`
ended the body, so the `let` in front of it lacked its steps, each later `;` was
unexpected, and each constructor lacked an arrow and a body. That made 4,165 errors out of
1,010 sources of this repository that lost one pair each. Now the same sources give 1,020.

[ungrouped.lyr](ungrouped.lyr) reads on as if the pair were there and leaves one error at
the place to mend:

```text
$ printf 'T| x ->\n  let a := g x;\n  h a' | syntax
recovered
(clauses (clause (x) (group (seq (let (a) (app g x)) (error ;) (app h a)))))
$ printf 'T| x -> let a := g x; h a' | syntax
recovered
(clauses (clause (x) (group (missing open) (seq (let (a) (app g x)) (error ;) (app h a)))))
$ printf 'Tlet t :=\n  | a\n  | b t' | syntax
recovered
(unit (let t (missing open) (sum (a) (b t))))
```

- A `;` in no parentheses is a `token_loose`. The [blocks](README.md#blocks) around it stay
  open, so the next line is the next step by its column alone. The `;` is an error, and
  the line break is enough without it.
- In parentheses a `;` ends the blocks inside them, as
  [the specification](../.x/spec/03-syntax.md#layout-of-sequences) asks. Only behind the
  `let` of a block it cannot, since that would lack its steps. There it is loose too.
- A body or a value that starts on the line of its arrow or `:=` opens no block. If a `let`
  stands there, or a loose `;` with another step behind it, one opens all the same, and
  `(missing open)` stands where the parenthesis belongs. A line behind a loose `;` sets the
  column of its steps. So does one that starts no further right than the first step.
- On the line of a declaration, the `let` behind `let x := 1;` is the next declaration.
- One error is enough. The first loose `;` of a sequence tells of the others, and a missing
  parenthesis of all of them. Such an error has the fact 1, printed as `(error ; #1)`.
- The bars behind the `:=` of a declaration are constructors if each has a name behind it
  and none has an arrow or a guard. A written type has to end in `type`. The parser looks
  ahead for that up to the next declaration, once for each.

An arm of several steps is no error of the syntax if its `match` stands in parentheses:
`(match x with | 0 -> a; b | _ -> c)` is a sequence whose second step is `b | _ -> c`. The
checker rejects it for the arm that is missing then.

[ungrouped.txt](../../tests/compiler/syntax/ungrouped.txt) holds the cases.
