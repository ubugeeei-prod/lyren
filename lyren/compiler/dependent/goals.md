# Goals at a cursor

An editor can ask what the checker knows at a cursor: the binders in
scope and the type it expects there. In the [proof example](../../../tests/dependent/proof.lyr)
a cursor on `witness` in `identity (p n) witness` has the hypotheses
`p : (u32) -> type 0`, `n : u32` and `witness : (p n)`. Its goal is
`(p n)`, the domain of `identity` instantiated at `p n`.

Build the reporter like the CLI filter. Join `dialect.lyr`, the checker
sources, `display.lyr`, `goals.lyr` and `goals_main.lyr` with one LF between
files, drop indentation and whole-line comments with
[bind_input.lyr](../../build/native/bind_input.lyr) and compile with C0. Its
input is the cursor as a little-endian u32 byte offset, then the source.
It selects the grammar as `lyren check` does, checks a dependent unit without
running it and writes one line of JSON. The line is wrapped here.

```json
{"status":"checked","cursor":171,
 "name":{"start":171,"text":"witness","type":"(p n)"},
 "context":{"kind":"name","start":171,"name":"witness","type":"(p n)",
  "hypotheses":[{"names":["p"],"type":"(u32) -> type 0"},
   {"names":["n"],"type":"u32"},{"names":["witness"],"type":"(p n)"}],
  "goal":"(p n)"}}
```

- `status` is `checked` once every declaration and the kernel's recheck
  pass and `rejected` after an error. Source that the grammar scan gives
  to S0 has no goals and reports `s0`. An `error` carries the code and
  byte offset, and for a mismatch the expected type and the type found.
- `name` is the checked name whose spelling contains the cursor or ends
  at it, with the type the checker gave it, as in hover.
- `context` comes from the checker itself. While it checks, `check.lyr`
  keeps the binder or term checked in context that starts last at or
  before the cursor, the scope it was checked in and the type expected
  there. In a declaration's header the declaration name stands in. `kind`
  is `declaration`, `binder`, `name` or `term`, and `start` is the offset.
- `hypotheses` lists that scope, outermost first. Binders checked against
  one shared domain share a line, as in `a b : type u`. A written usage
  stays with its name, as in `n @ 0`. An inner binder with the same
  spelling marks the outer one with `✝`, since source can no longer name it.
  Inside a signature the list leaves out the levels inserted for its
  [eligible names](README.md#implicit-inputs), which only the checked type shows.
- `goal` is the expected type. A call head or an annotation that the
  checker synthesizes has none. At a binder it is the function type that
  the clause must still have from that binder on, as before an
  introduction, and in a declaration header it is the written signature.
  Without a signature neither has a goal. In the proof example's
  `identity`, the binder `x` has the hypothesis `t : type 0` and the goal
  `(t) -> t`.

After a rejection the context is the state the checker reached before
the error, which can lie before the cursor. It stays local to that
revision and never justifies a proof. The source limit is the checker's
65,535 bytes. A request shorter than four bytes or a cursor past the
source traps before any output.

The arena keeps where nodes start but not where they end. A cursor in
whitespace or on a closing parenthesis therefore reports the nearest node
to its left. A declaration's header starts at its `let`: the reporter
looks back from the name over spacing for the keyword, so a cursor on
`let` belongs to the declaration that it starts. A comment between `let`
and the name hides the keyword, and the header then starts at the name.
The 16 bytes from 65604 hold the probe: the cursor, then the node, scope
and expected type. Only the reporter sets the cursor and reads the slot. Elsewhere the cursor is zero, which no syntax node starts at, or
bytes of a request already consumed, and nothing reads what the probe
writes there.

## Skipping rejected declarations

A declaration rejected before the cursor's one would leave the cursor
without a context, so the reporter skips it, as Lean goes on to the next
command after a failed one. It finds declarations lexically: each starts
with `let` at the start of a line, and a rejected one ends where the next
one starts. The reporter replaces that declaration's bytes, except line
feeds, with spaces, clears the registers, the global buckets and the
probe as the solver bridge does, and checks again up to the end of the
cursor's declaration. Offsets and lines stay where they were.

```lyren
let a : type 0 := 7

let b :=
  | (x : u32) : u32 -> x
```

On the last `x` the first check stops at `7` with E38. The second check
runs without `a` and reaches `x`:

```json
{"status":"rejected","cursor":51,"error":{"code":38,"offset":18},
 "recovery":{"skipped":[{"start":0,"code":38,"offset":18}]},
 "name":{"start":51,"text":"x","type":"u32"},
 "context":{"kind":"name","start":51,"name":"x","type":"u32",
  "hypotheses":[{"names":["x"],"type":"u32"}],"goal":"u32"}}
```

- `status` and `error` still describe the whole unit. The first check's
  types went with its arena, so after a skip the error keeps only its
  code and offset. The unit stays rejected, so nothing it skipped can
  justify a proof.
- `recovery.skipped` lists each skipped declaration's `let` offset with
  the code and offset that stopped its check. A skipped declaration is
  out of scope below it, so a use of its name skips that declaration too
  (E32). If the last check also stopped, `recovery.error` carries its
  error with types, and `name` and `context` are its partial state.
- Every check runs before the first byte of output. A trap, such as the
  checker's fuel, leaves no partial reply.

Recovery keeps the last check's state and stops when

- the error lies in the cursor's own declaration or after it,
- the check already reached the cursor's declaration, as when the kernel
  rejects a unit after a complete pass,
- a skip would not lie past the previous one,
- the arena is full, since it would fill again,
- eight declarations are skipped, or
- the next check could take the bytes read past 98,304. A rejected check
  counts up to where it stopped and the next one up to the end of the
  cursor's declaration. Past the source limit the first check stops at
  65,535, so nothing is checked again.

A local `let` at the start of a line also counts as a declaration's
start, so a check after a skip can end inside the declaration that holds
it. Its context is then the partial state before that point, and
`recovery.error` says where the check stopped.

On darwin-01 a unit of 63,913 bytes, a rejected first line and 2,500
declarations after it takes 0.47 s natively with one skip. With a valid
first line it takes 0.46 s. The 98,304-byte bound limits a request to one
and a half times the source limit. Without it, eight rejected
declarations at the end of a 64 KB unit ran out of fuel after 1.3 s.
[Suite 37](../../../tests/compiler/evidence/README.md#goals-at-a-cursor)
replays the cases.
