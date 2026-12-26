# Guards

A guard is a proposition that can be decided or a bool, see
[lowering](lowering.md). A guarded arm covers nothing, so a match of only guarded arms
lacks one. A text in a pattern, as in `name "lyr"`, is a guard here too.

- **In turn.** Where an arm has a guard, one flat match of S0 tries the arms in their
  order and gives the number of the first one that matches. The match itself then
  selects by the number, so the names of an arm bind and an owner moves only after its
  guard held:

  ```lyren
  let v2 := match true with
    | _ when (
      let (v3, v4) := (
        let v5 := match text_same m v1 t1 with | true -> 1 | false -> 0;
        (0, v5)
      );
      v4
    ) = 1 -> 0
    | _ -> 1;
  match v2 with
    | 0 -> ...
    | _ -> ...
  ```

- **When a guard runs.** Only if no arm before it matched, as in the evaluator, and only
  for a value of the shape of its pattern: the number beside a numeral, or the
  constructors that the pattern names. So `name s when str.len s = 2` reads no text where
  the payload is a number. An arm without a guard is one test of its shape.
- **One word.** Each guard runs in a group of its own, which gives one word. The
  variables of the group end with it, so a long row of guards nests nothing.
- **A `mut` input.** In clauses such as `| p i when i < p.n -> …` with `p : mut held`
  the name `p` is the place, and the match takes nothing out of it. So each guard reads
  what lies there, and the clause that wins may write it. A numeral for such
  an input beside a clause that names it, as in `| 0 i -> …` and `| n i -> …`, is
  unsupported `expression`.
- **Values that copy.** A guard may use an array, or a value whose owners are all
  arrays, by value: `| q when head q = 0 -> …` gives `head` a copy, and the arm still has
  the value. Where a loan gives the subject, `q` is a loan as well. A match on an array
  itself takes no guard yet, which is unsupported `expression`.
- **What a guard may do.** It may call any function that is pure, also one that calls
  itself, and so may the operand of `decide_bool`. It may not log, request memory, make
  or write a cell, build a text, divide by anything but a numeral or call a function that
  does. Those are unsupported `expression`, as is a guard that moves an owned value,
  inside `attempt` too. The effects of functions that call each other settle over the
  passes that also find their [requests](lowering.md): a function counts as pure until a
  pass finds an effect in it or in one that it calls, and nothing is written before a
  pass finds nothing new.
