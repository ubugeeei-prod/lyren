# Proofs from other tools

A tool that writes proofs asks [requests.lyr](requests.lyr). One process of this filter
checks many units against the same library, and it answers with the places of the tool.
The [kernel](README.md#checker-source-order) accepts each unit or refuses it, so the tool
and its text need no trust.

## Requests

Stdin holds one request after another. A word has four bytes, the lowest one first.

| Part | Meaning |
| --- | --- |
| A word | 0 for a unit that stays, 1 for one that ends |
| A word | How many places follow, at most 8,192 |
| Two words for each place | An offset in the text and what the tool calls it. The offsets grow. |
| A word | The number of bytes of the text |
| The text | Declarations of the [dependent dialect](README.md) |

All later units can use the names of a unit that stays. So the first request is the
library, and a lemma stays too. A goal ends: its names, records and text make room for the
next one. A refused unit leaves nothing behind.

Names are unique among the units that stay and the one at hand (E33). An `opaque` value
costs later units the least, because no comparison looks into it.

## Answers

Each request has one line on stdout, in the same order.

| Line | Meaning |
| --- | --- |
| `K` | The kernel accepted every declaration of the unit. |
| `E37@2000 Expected nat, found u32.` | An [error](README.md) with the place of the last offset that is not after it. A mismatch also names both types. |

Without places the number is the offset in the text. The line ends in an offset or in a
message for people.

A unit without a line has no answer. The process has a budget of instructions, and it
ends with exit status 1 when that is used up or when a request is cut short. Units with
E39 may have met a limit of the process as well: the text of all units that stay and of
the one at hand has 65,535 bytes, their records share one arena, and the kernel numbers
at most 16,000 declarations and calls. So ask about both kinds again after the library, in
a process of their own.

`K` says that the text is right, not that it states what the tool wanted. A tool writes the
type of each goal itself. A proof that it took from somebody else must not reach the text
unread, since a line that starts with `let` begins another declaration.

## An example

The library and a lemma stay:

```lyren
let twice :=
  | (n : nat) : nat -> 2 * n

let grows := opaque
  | (n : nat) : n ≤ twice n -> refl

let doubled := opaque
  | {x y : nat} (h : x ≤ y) : twice x ≤ twice y -> 2 * h
```

Then each goal is a unit that ends, and all of them can have the same name:

```lyren
let goal := opaque
  | (x y : nat) (h : x ≤ y) : x ≤ twice y -> grows x + doubled h
```

The [fixtures](../../../tests/dependent/requests/) of suite 66 have more of them, with the
answers in answers.txt.

## Why the kernel can skip what stays

The filter has two arenas. The elaborator works in the first one. The kernel has the
second one, gets the new records of each unit and checks these alone. Nothing else writes
there. So an older record is still the one that the kernel accepted, also if the
elaborator changed its own copy.

When a unit ends, the next one uses the same addresses for other records. An application
that stays can still hold a result for a key at such an address. Both sides number their
[rounds](kernel.lyr), and a result of another round never counts.

## Build

No package builds this filter yet. The tool that needs it adds an entry to the
[configuration](../.config.lyr), with `dependent_core`, `display` and this file. By hand,
give the files of the [checker](README.md#checker-source-order), `display.lyr` and
`requests.lyr` to [join.sh](../../../.x/join.sh), as
[suite 66](../../../tests/compiler/requests/README.md) does.
