# Steps, constructors and matches without their parentheses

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

## Arms of several steps

An arm of several steps needs parentheses of its own, as in `| 0 -> (a; b)`. If it lacks
them and the `match` stands in others, its first `;` ends the `match`, and the bar of the
next arm is an operator. That is a tree without an error and has a meaning, so the parser
keeps it. The checker rejects nearly all of them for what is left of the `match`, and
[cut_arms.lyr](../lsp/cut_arms.lyr) of the language server finds the arm again and says
what it lacks.

The checker never sees a source with an error, though. So if one has such a bar, the
parser reads it once more, and [its own cut_arms.lyr](cut_arms.lyr) goes on with the arms:

```text
$ printf 'T(match x with\n  | 0 -> a; b\n  | _ -> c)' | syntax
parsed
(group (seq (match x (clauses (clause (0) a))) (-> (| b _) c)))
$ printf 'T(match x with\n  | 0 -> a; b\n  | _ -> 1 +)' | syntax
recovered
(group (seq (match x (clauses (clause (0) a))) b (missing group) (clauses (clause (_) (+ 1 (missing operand))))))
```

- Such a bar starts a line at the column of the arms that a `;` of the same parentheses
  ended, further right than column 0. An arrow or a guard follows its pattern. A bar at
  another column, or without an arrow, stays an operator.
- `(missing group)` stands where the steps of the arm end.
- If the second reading meets a [limit](README.md#limits-and-cost), the first one counts.

One arm or clause of 383 small programs lost its pair in a test. The checker accepts 65 of
those, whose last arm gives `()`: its other steps may as well follow the `match`. The rest
gave 436 errors before, none about the arm. Now each of the 318 gives one, at the arm. The
same was done to 74 places in this repository. There 40 name the arm or the clause now,
and 8 have a single update that lacks its parentheses, which N14 says. Two are accepted,
and 24 tell of something else, half of them at the `;` behind an update.

[ungrouped.txt](../../tests/compiler/syntax/ungrouped.txt) holds the cases.

## Clauses behind a match

A `match` without parentheses takes each bar on the lines below it. So the next clause of
a function is one more arm if the clause above it is such a `match`:

```text
$ printf 'Tlet f :=\n  | 0 b -> match b with\n    | _ -> 1\n  | _ _ -> 2' | syntax
recovered
(unit (let f (clauses (clause (0 b) (match b (clauses (clause (_) 1) (error | (clause (_ _) 2))))))))
```

The error is the bar, which starts further left than the arms. Its message used to give
their column first, and moving the clause there never helped. Now
[outer_arms.lyr](../lsp/outer_arms.lyr) of the language server says whose clause it is:
`This clause of f reads as an arm of match b, since no parentheses end it. Write ( in front
of that match and ) above this line`.

- The bar goes on with the list around the `match` whose bars have its column, or else with
  a function that takes as many inputs. One pattern is no clause of a function with several
  inputs. The written type counts them, or a clause that cannot be a constructor with what
  it holds, as `some n` can.
- With several matches inside of each other the outermost one below that list needs the
  parentheses. A `match` on several lines or over 48 bytes is `the match above`.
- If the first arm of a `match` starts no further right than the bar in front of it, all of
  its arms have to move. The message says so and gives the column.
- The message has no line number: a unit has the files that it imports in front.

There are 41 places in this repository where the parentheses of such a `match` can go away
and leave this error. Each message was followed to the letter there, and in 1,200 small
programs that lost all such pairs, one after the other. The checker accepts the 41 and
1,191 of the programs again. The other 9 pass the 32 levels of the parser, since each
clause is one level further in, and tell only of that.

[outer.lyr](../../tests/next/groups/outer.lyr) holds the forms.
