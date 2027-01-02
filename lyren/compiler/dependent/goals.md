# Goals at a cursor

An editor can ask what the checker knows at a cursor: the binders in
scope and the type it expects there. In the [proof example](../../../tests/dependent/proof.lyr)
a cursor on `witness` in `identity (p n) witness` has the hypotheses
`p : u32 -> type 0`, `n : u32` and `witness : p n`. Its goal is
`p n`, the domain of `identity` instantiated at `p n`.

Build the reporter like the CLI filter. Join `dialect.lyr`, the checker
sources, `display_rows.lyr`, `display.lyr`, `goals.lyr` and `goals_main.lyr` with
[join.sh](../../../.x/join.sh) and compile with the
[wide compiler](../../bootstrap/c0/core/README.md#units-with-more-tokens). Its
input is the cursor as a little-endian u32 byte offset, then the source.
The reporter [scans the source](dialect.lyr) for dependent syntax, checks
a dependent unit without running it and writes one line of JSON. To check
the proof from the command line, run `lyr check --dependent tests/dependent/proof.lyr`.

In the [`argument` case](../../../tests/dependent/goals/cases.jsonl), the final
`witness` starts at byte 255 (line 10, column 20). The line is wrapped here.

```json
{"status":"checked","cursor":255,
 "name":{"start":255,"text":"witness","type":"p n"},
 "context":{"kind":"name","start":255,"name":"witness","type":"p n",
  "hypotheses":[{"names":["p"],"type":"u32 -> type 0"},
   {"names":["n"],"type":"u32"},{"names":["witness"],"type":"p n"}],
  "goal":"p n"}}
```

- `status` is `checked` once every declaration and the kernel's recheck
  pass and `rejected` after an error. Source that the grammar scan gives
  to S0 has no goals and reports `s0`. The `error` is the one that stands first
  in the text. It carries the code and byte offset, and for a mismatch the
  expected type and the type found.
- `name` is the checked name whose spelling contains the cursor or ends
  at it, with the type the checker gave it, as in hover.
- `context` comes from the checker itself. While it checks, `check.lyr`
  keeps the binder or term checked in context that starts last at or
  before the cursor, the scope it was checked in and the type expected
  there. In a declaration's header the declaration name stands in. `kind`
  is `declaration`, `binder`, `name` or `term`, and `start` is the offset.
- `hypotheses` lists that scope, outermost first. Binders checked against
  one shared domain share a line, as in `a b : type u`. A written usage
  stays with its name, as in `n @ 0` or `x @ q`. At `value` in
  `(key : nat, value : nat)` the only hypothesis is `key : nat`.
  An inner binder with the same
  spelling marks the outer one with `✝`, since source can no longer name it.
  Inside a signature the list leaves out the levels inserted for its
  [eligible names](implicits.md#levels-without-a-binder), which only the checked type shows.
- `goal` is the expected type. A call head or an annotation that the
  checker synthesizes has none. At a binder it is the function type that
  the clause must still have from that binder on, as before an
  introduction, and in a declaration header it is the written signature.
  Without a signature neither has a goal. In the proof example's
  `identity`, the binder `x` has the hypothesis `t : type 0` and the goal
  `(t) -> t`.

If the cursor's own declaration is rejected, the context is the state that
the checker reached before the error, which can lie before the cursor. It stays
local to that revision and never justifies a proof. The source limit is the
checker's 65,535 bytes. A request shorter than four bytes or a cursor past the
source traps before any output.

The arena keeps where nodes start but not where they end. A cursor in
whitespace or on a closing parenthesis therefore reports the nearest node
to its left. A declaration's header starts at its `let`, so a cursor on that
word or between it and the name belongs to the declaration that it starts.
Four words near the end of the arena, `probed` in [arena.lyr](arena.lyr), hold the
probe: the cursor, then the node, scope and expected type. Only the reporter sets the cursor and reads the slot.
Elsewhere the cursor is zero, which no syntax node starts at, or bytes of a
request already consumed, and nothing reads what the probe writes there.

## Rejected declarations

An error rejects one declaration. The checker goes on with the others, as Lean
goes on to the next command after a failed one, so the cursor keeps its context
when another declaration is rejected.

```lyren
let env.core.num.(u32)
let env.core.universe.(type)

let a : type 0 := 7

let b : u32 -> u32 :=
  | x -> x
```

On the last `x` the answer holds the error in `a` and the context in `b`.
Offsets below count UTF-8 bytes from the first `let`, with LF line endings.

```json
{"status":"rejected","cursor":105,
 "error":{"code":38,"offset":71,"expected":"type 0","found":"u32"},
 "recovery":{"skipped":[{"start":53,"code":38,"offset":71}]},
 "name":{"start":105,"text":"x","type":"u32"},
 "context":{"kind":"name","start":105,"name":"x","type":"u32",
  "hypotheses":[{"names":["x"],"type":"u32"}],"goal":"u32"}}
```

- `status` and `error` describe the whole unit. It stays rejected, so nothing
  in it can justify a proof.
- `recovery.skipped` lists the rejected declarations other than the cursor's own
  one, above and below it, each with the offset of its `let` and the code and
  offset of its error. The first eight in the text are listed.
- The use of a rejected name rejects that declaration too. The list shows this
  as E32, like an unknown name, but it is never the error of the unit.
- If the cursor's own declaration is rejected as well, `recovery.error` carries
  its error with types.
- An error in [clauses](matches.md) has the value that no clause takes in `missing` (E73)
  or the open call in `call` (E75).
- An error in the syntax of a declaration spoils the text up to the next line
  that starts with `let`. An unknown character spoils its part of the text as a
  whole, from one such line to the next. What stands there can declare any
  name, so an unknown name elsewhere is not the error of the unit.
- A unit past the source limit is not checked at all (E39). One that fills the
  arena is checked up to the declaration that does (E39).
- The [reporter](goals_main.lyr) uses the editor's `wide` arena. The
  [CLI](executable.lyr) uses the larger `roomy` arena. See the
  [sizes](arena.lyr). The [arena case](../../../tests/dependent/goals/full_arena.lyr)
  exhausts both arenas. To see the difference, replace the declaration of
  `sixteen` with `let eight := twice (twice (twice wrap)) u32` in a copy.
  With the current sizes, `lyr check --dependent` accepts the copy and the
  reporter returns E39 at a cursor on `b`.
- The WebAssembly module of the [editor](../../goals/README.md#safety-with-untrusted-source)
  has no fuel. Its host ends a check that takes too long.
- Every check runs before the first byte of output. A trap, such as the
  checker's fuel, leaves no partial reply.

A local `let` at the start of a line counts as the start of a declaration, but
only after an error.

Nothing is checked twice. On an Apple M5 Pro a unit of 63,920 bytes, one line
and 2,130 functions after it, takes about 0.2 s natively, whether that first
line is rejected or not.
[Suite 37](../../../tests/compiler/evidence/README.md#goals-at-a-cursor)
replays the cases.
