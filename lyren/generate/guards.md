# Guards

A guard is a proposition that can be decided or a bool, see
[lowering](lowering.md). A guarded arm covers nothing, so a match of only guarded arms
lacks one. A text in a pattern, as in `name "lyr"`, is a guard here too.

- **When they run.** Guards run before the match, in the order of their arms, each into
  a word `g` named after its offset. One whose pattern names a constructor runs only for
  a value of it, so `name s when str.len s = 2` reads no text where the payload is a
  number. Beside a numeral that word also says whether the subject is the numeral.
- **Which arm runs.** The arms are tried in order in a match of their own, as
  `| _ when g53 = 1 -> 0`, which gives the number of the one that holds, and the match
  selects by that number. So no guard stands beside a name that S0 would read as a
  declaration.
- **What a guard may do.** Running a guard whose arm is not reached changes nothing,
  since a guard, like an operand of `decide_bool`, may not log, request memory, make or
  write a cell, build a text, divide by anything but a numeral or call a function that
  does or that calls itself. Those are unsupported `expression`, as is a guard that
  moves an owned value, inside `attempt` too.
