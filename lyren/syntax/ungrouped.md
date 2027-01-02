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
  ahead for that up to the next declaration, once for each. At a clause arrow,
  adjacent `=` and `>` keep the clause and its body, with one `(error =>)` before
  the body. The editor offers to replace both signs with `->` there.

## Nested paths

In `let p : a = b = c := h` the second `=` belongs to the broken path.
[Group the nested path](../.x/spec/10-elaboration.md#binding-update-and-equality)
as `(a = b) = c` or `a = (b = c)`. The parser keeps `h` as the value.
In `let p : a = b = h` there is no `:=` at the level of the binding.
The editor still offers to replace the second `=` with `:=` there.

## Arms of several steps

An arm of several steps needs parentheses of its own, as in `| 0 -> (a; b)`. If it lacks
them and the `match` stands in others, its first `;` ends the `match`, and the bar of the
next arm is an operator. That is a tree without an error and has a meaning, so the parser
keeps it. The checker rejects nearly all of them for what is left of the `match`, and
[cut_arms.lyr](../lsp/cut_arms.lyr) of the language server finds the arm again and says
what it lacks.

During recovery the editor can wrap the steps of such an arm with two
insertions. Select any part of the steps in the N18 diagnostic. It leaves
aligned lines that need a semicolon removed and final updates alone.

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
- A [declared operator](../../tests/cli/groups/operator_arm.lyr) keeps its
  meaning in the second reading. Splitting an arm changes token indices, so
  the parser reads the operator declarations again before building the tree.
  An incremental reading that splits arms keeps no earlier declarations.
- If the second reading meets a [limit](README.md#limits-and-cost) or cannot
  install the grammar again, the first one counts.

One arm or clause of 383 small programs lost its pair in a test. The checker accepts 65 of
those, whose last arm gives `()`: its other steps may as well follow the `match`. The rest
gave 436 errors before, none about the arm. Now each of the 318 gives one, at the arm. The
same was done to 74 places in this repository. There 40 name the arm or the clause now,
and 8 have a single update that lacks its parentheses, which N14 says. Two are accepted,
and 24 tell of something else, half of them at the `;` behind an update.

[ungrouped.txt](../../tests/compiler/syntax/ungrouped.txt) holds the cases.

## Clauses behind a match

A bar that starts a line goes to the list whose bars have its column, by rule 4 of
[chapter 5](../.x/spec/05-bars.md). So the clauses of a function go on behind a `match`
without parentheses:

```text
$ printf 'Tlet f :=\n  | 0 b -> match b with\n    | _ -> 1\n  | _ _ -> 2' | syntax
parsed
(unit (let f (clauses (clause (0 b) (match b (clauses (clause (_) 1)))) (clause (_ _) 2))))
```

A bar at the column of no list stays in the `match` above it, as an error. The message of
the language server gives the two columns that can be meant: `This bar stands at the column
of no list. Start it at column 5 for an arm of match b, or at column 3 for a clause of f`.

- The second column is the one of the lists around the `match` that is nearest to the bar.
  Lists outside of the brackets around the bar do not count, and neither do lists whose
  bars all stand inside of a line.
- The same rule applies after a `loop ... with`. The message names the loop and
  shows its initial state, including all arguments of an application.
- A `match` or `loop` on several lines or over 48 bytes is `a match` or `a loop`.
- If the first arm of a `match` starts no further right than the bar in front of it, all of
  its arms have to move. The message says so and gives the column.
- The message has no line number: a unit has the files that it imports in front.

[lists.txt](../../tests/compiler/syntax/lists.txt) has the trees of nested lists, and
[outer.lyr](../../tests/cli/groups/outer.lyr) the messages.
