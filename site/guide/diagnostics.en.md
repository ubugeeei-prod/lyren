# Compiler diagnostics

Keep the command, source location and exit status together. The same expression can fail while the parser reads it, while the checker compares types or while the evaluator runs it. The command tells you which results to look up.

## Look up a code by stage {#lookup}

Start with the [CLI diagnostic format](https://github.com/lyren-lang/lyren/blob/main/lyren/build/README.md#cli-diagnostics-and-workspace-suites) and the [full-dialect code list](https://github.com/lyren-lang/lyren/blob/main/lyren/build/commands.md#exit-codes). For the full dialect, N1 through N33 cover the front end, N34 through N37 come from the evaluator and N38 and N39 come from the generator. A bracketed number on its own line in a transcript records the exit status.

For example, the [driver transcript](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L75-L79) shows N30 at the S0-only import `env.s0.io` in `first.lyr`. An unmarked project uses full Lyren and a check stays in that dialect even on error. The [explicit check](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L218-L219) with `lyr check --dialect s0 first.lyr` ends with `[0]`. Use that override for an S0 source. For a proof checked with `lyr check --dependent`, look up the E code in the [dependent transcript](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/dependent/transcript.txt).

## Path, character column and byte offset {#locations}

The [Unicode example](https://github.com/lyren-lang/lyren/blob/main/tests/cli/bytes.lyr) produces this [diagnostic](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L57-L61).

```text
bytes.lyr:3:10  error[N30] Expected bool, found u32
  | let café : bool := u32 1
  |          ^
```

Count from one. The space after `café` occupies column 9 and the colon occupies column 10. The accented letter takes two UTF-8 bytes but one column. The colon is 10 bytes from the start of line 3. The import and blank line take 39 bytes, so the zero-based offset in the file is 49.

`lyr --ai check FILE` writes one JSON object per diagnostic to standard error. Use `path`, `line` and `column` to find the text in an editor, and `offset` to locate it in the original bytes. Here the caret marks the annotation. Decide whether the binding should hold a word or the result of a comparison before changing the type.

## S0 binding errors and unknown names {#s0}

The [configuration fixture](https://github.com/lyren-lang/lyren/blob/main/lyren/build/tests/check/module.txt) reports E9 at line 1, column 9 of `let bad = nope`. Replacing `=` with `:=` repairs the binding. It leaves a separate question about the meaning of `nope`. Check again before assuming the initializer is valid.

In the [E19 fixture](https://github.com/lyren-lang/lyren/blob/main/lyren/build/tests/check/name.txt), the caret is under `bad` in the body at line 2, column 33. Check spelling and scope at that use. If the function is meant to return its argument, replace the wildcard parameter with a name and use that same name in the body. A wildcard never binds `bad`.

## Parser recovery and missing syntax {#syntax}

In the [syntax transcript](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L19-L32), N2 points to line 1, column 22. The clause ends at `| y`. The parser needs both an arrow and a body. Completing the clause with `-> y` addresses those two omissions. This alone says nothing about whether the clauses type-check.

Look further down the same report. N5 points back to opening parentheses on lines 5 and 6, while N15 identifies a backslash on line 6. Identify which expression each opening parenthesis should enclose before inserting a closing one. Recheck after editing because recovery can change the next reported position.

## N30 — effects and ownership {#n30}

Compare two entries in the [Lyren transcript](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt). The first comes from [reject/failures.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/failures.lyr).

```text
reject/failures.lyr:7:11  error[N30] The body has effects that its type does not name. Write / fail str behind the result type
  | let halve : u32 -> u32 :=
  |           ^
```

The odd branch can fail even though the sample caller supplies 12. Follow [failures.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/failures.lyr) through the callers. Both `halve` and `quarter` declare `/ fail string`. In `main`, `with attempt` makes the outcome available for matching. For 6, the first call yields 3 and the second fails with `3 is odd`.

At `reject/owners.lyr:12:25`, N30 points to the second `novel` in `shred novel + shred novel`. The first call takes ownership. In [owners.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/owners.lyr), `title` accepts `ref book` for two reads, then `shred` takes the book once. The run logs `Lyra` twice and returns 212.

## Exercise — E37 or E38 in a proof {#dependent}

The [rejected packet](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/dependent/reject/pairs.lyr) ends with this declaration.

```lyren
let reply : packet := (two, (7, end))
```

Why does the checker point to `end` when the header says `two`? The [record](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/dependent/transcript.txt#L25-L32) gives E37 at 30:33, with `Expected (u32, done), found done.` Substitute the header into `words n`. Two steps give `(u32, (u32, done))`. After 7 the checker still needs one word. The [accepted packet](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/dependent/pairs.lyr) supplies it.

```lyren
let reply : packet := (two, (7, (9, end)))
```

Compare E38 in [reject/levels.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/dependent/reject/levels.lyr). Here the declared type of `let all : type 0 := type 0` conflicts with the body. To keep the body, declare `type 1` because `type 0` itself lives one level up.

## Exercise — distinguish three failed runs {#status}

Read the [three executions](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L90-L113) of `stop.lyr`, `wide.lyr` and `budget.lyr`. Which one actually reached a failure written by the programmer?

Only [stop.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/cli/stop.lyr). It logs `before`, then `checked 7` fails the test `n < 3`. N34 and status 1 report the uncaught failure. N35 and status 2 for `wide.lyr` mean the evaluator lacks support for the expression. N36 and status 3 for [budget.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/cli/budget.lyr) mean the evaluator ran out of steps. Try a smaller count to test the loop. Neither warning establishes a result for the original input.
