# Drawn programs about ownership

Suite 68 draws 1,500 programs that move, lend, capture and drop owners. A model says
for each one whether it keeps the rules of [chapter 21](../../../lyren/.x/spec/21-resources.md)
and [chapter 26](../../../lyren/.x/spec/26-destruction.md). The checker has to give the
same answer, and the run of an accepted program has to destroy each owner once. The log
of CI then says, for example:

```text
1500 programs drawn, 699 accepted, 688 of them run, 801 refused, 0 wrong
```

A wrong program ends the suite with its seed, its source and what each side said. The
seeds are always the same, so the next run draws it again.

## What a program looks like

```lyren
let work :=
  | (h0 : one) (h1 : mut two) (h2 : ref three) : u32 -> (
    let h0 := mut h0;
    let h3 := view h1;
    let h4 := future (size h3);
    let h5 := | () -> h4.await + size h2;
    let h6 := mut h0;
    3
  )
```

`main` calls `work` with an owner, an exclusive loan and a shared one. Each step binds
the next name: a new owner, a loan of a name or of a loan by a call or by `mut h`,
another name, an option, a pair or a cell with an owner, a function, a partial
application, a future, a match with two arms, an attempt that may fail, a sequence with
an owner of its own, or a scope with a task. Each owner has a type of its own, so the
line of the evaluator tells which one was destroyed. An owner, or an option, a pair or a
cell with one, stands in a mutable place, so a later step may lend it exclusively.
[functions.lyr](functions.lyr) has the functions that a program calls.

A step that breaks a rule goes away again three times out of four. Else the program ends
with it. So accepted programs get long, and a refused one breaks its rule at the end.

| File | Part |
| --- | --- |
| [program.lyr](program.lyr) | The steps of a program and what each one gives |
| [model.lyr](model.lyr) | The rules: states of names, loans, and what ends them |
| [captures.lyr](captures.lyr) | What a function, a future and a task hold at once |
| [draw.lyr](draw.lyr) | The dice |
| [text.lyr](text.lyr) | The source of a program |
| [replay.lyr](replay.lyr) | The filters, four workers and the count |

The model shares no code with the checker. It walks each path of a program from its first
step to its last. A use of a place ends the loans that do not allow it, and the next use
of a name that lost a loan breaks a rule. So does the end of a future that nobody ran,
since its drop uses what it borrows.

## What it finds

Each of these holes was open once. On the checker from right before each repair, so many
of the 1,500 programs are accepted that the model refuses. The later holes count too:

| Hole | Wrong programs |
| --- | --- |
| A function that consumes what it holds ran twice (#2624) | 18 |
| A function ran twice with a loan that its first run ended (#2663) | 6 |
| A function dropped the future that it owned without its loans (#2703) | 4 |
| Two futures held one function that changes a place (#2789) | 2 |

## Not yet

- The checker names the place of an error, but the model does not say where it has to be.
- The evaluator does not run a function or a future that calls a partial application
  with an owner. The suite counts such programs as accepted and not run.
- Accepted programs run in the evaluator only and not natively.
- Records, arrays, slices, vectors, boxes, arenas, handlers, `join`, `race` and calls of
  functions that the program declares itself do not occur.
