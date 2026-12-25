# Nested calls

Each call that has not returned holds a frame, also that of `main`. Only a call
[in tail position](#loops) takes the place of its caller. All frames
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

A call is in tail position if its result is the result of the function. Such a
function gives its frame back before the called one takes its own, so nothing of it
stays. So a loop in this form runs for any number of rounds, and every loop over
data needs it, with the result so far as an input.

~~~lyren
let sum :=
  | (data : bytes) (at total : u32) : u32 -> match at = size data with
    | true  -> total
    | false -> sum data (at + 1) (total + get (data, at))
~~~

The last arm could also add `get (data, at)` to the result of `sum`. Then each
byte keeps a frame, and a text of 4,032 bytes already stops the program.

The called function can also be another one. So each state of a scanner can be a
function that calls the next state:

~~~lyren
let blank :=
  | (text : bytes) (at words : u32) : u32 -> match at = size text with
    | true  -> words
    | false -> match 32 < get (text, at) with
      | true  -> word text (at + 1) (words + 1)
      | false -> blank text (at + 1) words

let word :=
  | (text : bytes) (at words : u32) : u32 -> match at = size text with
    | true  -> words
    | false -> match 32 < get (text, at) with
      | true  -> word text (at + 1) words
      | false -> blank text (at + 1) words
~~~

These calls are in tail position:

- The last expression of the body, also as the last step of a sequence.
- The last expression of an arm, if nothing follows the last arm of its match. The
  same holds for a match in an arm of another one.
- The function behind the last `|>` of such an expression.

An operand, an input of another call, the value of a `let` and what a `match` looks
at are not. A called function with a larger frame than its caller can still find too
little room.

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
