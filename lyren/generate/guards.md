# Guards

A guard is a proposition that can be decided or a bool, see
[lowering](lowering.md). A guarded arm covers nothing, so a match of only guarded arms
lacks one. A text in a pattern, as in `name "lyr"`, is a guard here too.

- **What a guard may do.** It may not log, request memory, make or write a cell, build a
  text, divide by anything but a numeral or call a function that does or that calls
  itself. Those are unsupported `expression`, as is a guard that moves an owned value,
  inside `attempt` too. So it changes nothing to run one whose arm is not reached.
- **One word.** Each guard runs in a group of its own, which gives one word. The
  variables of the group end with it, so a long row of guards nests nothing.
- **Numbers, texts and names.** Where no pattern looks inside the subject, one flat
  match of S0 tries the arms in their order and gives the number of the first one that
  matches. A guard runs only if no arm before it did, and one beside a numeral only for
  that number. The match itself then selects by the number:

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

- **Constructors.** A decision between patterns may ask for a guard in several of its
  cases. So these guards run before it, in the order of their arms, each into a word `g`
  named after its offset, which the decision reads as `g53 = 1`. One whose pattern names
  a constructor runs only for a value of it: `name s when str.len s = 2` reads no text
  where the payload is a number. About forty of them fit a function, see
  [limits](limits.md).
