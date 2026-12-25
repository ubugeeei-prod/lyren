# Nested calls

Each call that has not returned holds a frame, also that of `main`. All frames
share 64,512 bytes, whatever [memory](README.md#memory) the program has. The size of a
frame depends on the function:

- It has four bytes for each word that names hold at the same time. Names are
  parameters, locals and the names in patterns. A u32 or a bool takes one word,
  bytes and a list take two.
- It has at least sixteen bytes for each word of an unfinished expression that
  waits for the result of a call, and also if no word waits. In `1 + f x` one
  word waits for `f`.

So a program can rely on these numbers of open calls:

| Words in names | Words that wait | Bytes of a frame | Calls |
| --- | --- | --- | --- |
| Up to 4 | Up to 1 | 16 | 4,032 |
| Up to 16 | Up to 4 | 64 | 1,008 |
| Up to 62, the most of a function | Up to 15 | 248 | 260 |

An expression that takes more than 57 words at once, for example for the fields of
large products, makes the frame larger as well. The
[calling convention](../../../bootstrap/c0/core/calling-convention.md#frames) has
the exact rule. A call that finds too little room always stops the program, before
the called function does anything.

## Loops

A direct call of a function to itself in tail position takes over the frame of its
caller. So a loop in this form runs for any number of rounds, and every loop
over data needs it, with the result so far as an input.

~~~lyren
let sum :=
  | (data : bytes) (at total : u32) : u32 -> match at = size data with
    | true  -> total
    | false -> sum data (at + 1) (total + get (data, at))
~~~

The last arm could also add `get (data, at)` to the result of `sum`. Then each
byte keeps a frame, and a text of 4,032 bytes already stops the program. Calls
between two functions, also in tail position, hold a frame each.

## What slack answers

`slack ()` answers how many more calls can nest at least, whichever functions of
the program they are. It is the room that is left, divided by the largest frame
of the program. So it is 0 where the next call might stop the program, but calls
of small functions can still go on there. A walk over nested data asks before it
goes deeper, so that it can still name the place that is too deep.

~~~lyren
let visit :=
  | (tree : bytes) (node : u32) : u32 -> match true with
    | _ when slack () < 20 -> too_deep node
    | _                    -> visit_parts tree node
~~~

The answer changes when another function of the program gets a larger frame. Leave
room for the calls that do not ask.
