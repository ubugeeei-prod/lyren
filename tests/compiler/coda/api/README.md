# Components of a source

[Suites of Coda](../README.md) · [World mode](../../../../lyren/coda/README.md#world-mode) · [The command](../../../../lyren/build/commands.md#components)

Suite 84 runs [replay.lyr](replay.lyr). It goes from a source in the full dialect to a
component that gives the exports of a world, as `lyr build --world` does, and needs no
program from outside. Each table has one case in a line, which starts with
`NAME | WORLD | SOURCE`: files of [worlds](worlds/) and [sources](sources/) without their
extensions.

| Table | Rest of a line | What it states |
| --- | --- | --- |
| [kept.txt](kept.txt) | A second source | It has only what the world needs. Both components have the same bytes, before and after all passes |
| [offers.txt](offers.txt) | Nothing | `next_coda` says that the source offers what [offers](offers/) has under its name |
| [calls.txt](calls.txt) | A request and an answer | What the engine of the [Wasm suite](../../wasm/README.md) says to a call of the module inside of the component. The number of an export stands for its name |
| [rounds.txt](rounds.txt) | A caller, a request and an answer | A function of [callers](callers/) joins the module and calls it as a host does: it asks for room, writes a text, calls, reads the result and calls the end |
| [imports.txt](imports.txt) | The rest of a line in the text of the module | The module imports that from the world. The last word says what a call can touch |
| [refused.txt](refused.txt) | An edit of the world, and a line | `compile_component` prints that line and no component |
| [wrong.txt](wrong.txt) | A tool, a table, its line and an edit of the tool | With that mistake the line fails |

The callers are functions in the [text of Coda](../../../../coda/graph/dis.md).
`coda_dis` prints the module of the source, the suite puts the caller behind its last
function and `coda_asm` reads the whole.

## What stays

[shelf.lyr](sources/shelf.lyr) has more than any world here asks for: functions with
numbers, closures and strings, a constant text and `fused`, which `next_coda` cannot lower.
The other sources were written by hand with the part that one world needs, so a line of
kept.txt fails if anything else stays in the component: a function, a text, an import or
the memory. It also fails if `fused` comes into the way.

These are the bytes of the components of shelf.lyr that `lyr build --world` makes:

| World | What it exports of shelf.lyr | Bytes |
| --- | --- | --- |
| [add](worlds/add.wit) | A sum of two numbers | 96 |
| [turned](worlds/turned.wit) | A choice of closures | 253 |
| [length](worlds/length.wit) | The length of a string | 356 |
| [greet](worlds/greet.wit) | A string in a string | 561 |
| [say](worlds/say.wit) | The same on the standard output | 1,485 |
| [shelf](worlds/shelf.wit) | All of these and more | 2,650 |

## The memory of a program

A source whose name starts with `heap_` is lowered with
[`WP`](../../../../lyren/coda/world.md#the-memory-of-a-program).
[heap_greet.lyr](sources/heap_greet.lyr) has the handler of `env.std.http` in small: its
inputs change with each request, it can fail, and it stands inside of an `attempt`. Its rows
in rounds.txt give the same address after one call and after twenty, so the end of a call
gives back all that the call used.
[heap_lists.lyr](sources/heap_lists.lyr) drops a list and makes another one, which are blocks
with an owner. With `W` the suite wants a refusal of it, since the end of a call would clear
what the lists of free blocks lead to. [heap_asks.lyr](sources/heap_asks.lyr) calls
[functions of the world](../../../../lyren/coda/world.md#functions-of-the-world). imports.txt
has what each of these can touch.

## An enum of many cases

The suite also writes a source and a world with an enum of 1,200 cases. Its tag has to go
through a function, and the module has to stay below 1,024 bytes.

## Streams

A source whose name starts with `waits_` is lowered with `WPJT`.
[waits_streams.lyr](sources/waits_streams.lyr) has ends of channels in its types, and
offers.txt says what [the world](offers/waits_streams.wit) of the source makes of them. The
streams themselves run in the [WASI checks](../../../../.x/world_tests.lyr).

## Calls with strings

A caller goes round as often as the request says, all with one instance. The answer has the
address of the last result, its length and its first letters. In round_again that is where a
first round puts it, so each `cabi_post_NAME` before gave the room of its call back. The last
word of the answers for `greet` is what stands there behind the end of the call, and that is
clear again.

The engine knows nothing of components. The [WASI checks](../../../../.x/wasi_tests.lyr)
validate three of these components with wasm-tools, read a world back and call functions
of two in Wasmtime. What the command says about a wrong world is in its
[transcript](../../wasm/world/transcript.txt).

## Integers that are floats

[exact.lyr](sources/exact.lyr) has integers of 33 to 53 bits, which are an `f64` in the
world. The rows `call_exact_*` give the two words of such a float, the lower one first. They
state the ends of each type and the floats next to them, which trap like a fraction, a NaN
and an infinity. A line of wrong.txt takes each of the two checks away.
