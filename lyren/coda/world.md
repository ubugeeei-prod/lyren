# Worlds of a source

What [World mode](README.md#world-mode) of `next_coda` puts into a module for a component.
[world.lyr](world.lyr) writes the world of the source, and
[world_border.lyr](world_border.lyr) builds the functions around those that need one.

- A `{pub}` declaration of the final module is offered if its [types](#types) can cross and
  it has 16 inputs at most. `u33` to `u53` and `i33` to `i53` are `f64` in the world, so
  that a caller in JavaScript gets [no `BigInt`](../build/commands.md#components) for them. A
  name with an upper case letter, a word that starts with a digit, or one of this filter's
  own prefixes is not offered.
- An operation without a body that names an effect of the host is a
  [function of the world](#functions-of-the-world).
- An offered function whose name is a word of `api.wit` is a root. The filter lowers a
  function only if a root reaches it, so neither a text nor an unsupported form of another
  function comes into the way. If there is no root, there is no module.
- A function whose values have the same words on both sides and that cannot fail is exported
  as it is. Any other one gets a function around it. More than 16 words of inputs, and a
  result of more than one word, go through the memory. `cabi_realloc` makes room for what
  a caller has there.
- So does a function with an integer that is an `f64` in the world. It changes such an input
  with `to_u` or `to_s` and the result with `from_u` or `from_s`. A `check` compares the
  float with what the integer gives back, so a fraction traps, and another one keeps the
  value inside its type. `to_u` and `to_s` themselves trap for a NaN and an infinity.
- Each `cabi_post_NAME` sets the cursor of the memory back and clears what the call used.
  This is sound because a constant makes its value again at each use. Only a lent array
  stays in static memory. One that would keep the address of a block, as of a text that
  a call joins, is refused here, so no address outlives a call.
- The same holds for a function that takes a block of its own or gives one back, as for a
  `vec` that it makes or drops. Its lists of free blocks would lead into what the end of a
  call clears. So a module that has such a function needs the
  [memory of a program](#the-memory-of-a-program).

## Types

[world_types.lyr](world_types.lyr) decides what can cross and has the words and the bytes of each
type, and [world_says.lyr](world_says.lyr) its text. [world_take.lyr](world_take.lyr) makes values of the source from those of a
caller, and [world_give.lyr](world_give.lyr) the other way round.

| Here | There | Inside, on the way in and out |
| --- | --- | --- |
| Numbers of 8, 16, 32 and 64 bits, `bool`, `char` | The same | As they are |
| `u33` to `u53`, `i33` to `i53` | `f64` | Changed and checked |
| `string`, `str` | `string` | A `string` keeps the block of `cabi_realloc`, and a `str` points into it |
| `slice t`, `vec t` | `list<t>` | A slice has the items of the caller. With the memory of a program a `vec` gets a buffer that its owner can give back |
| `option t` | `option<t>` | `none` can hide in the bytes of `t` inside |
| `result t e` | `result<t, e>` | `ok` has the tag 1 here and 0 there |
| `(a, b)`, `(x : a, y : b)`, records | `tuple<a, b>`, `record { x: a, y: b }` | The same fields in the same order |
| Sums | `enum`, `variant` | Each case has words of its own here, and there they share them |

- The tag of a sum whose cases hold nothing goes through as it is, so an `enum` costs the same
  with a thousand cases as with two.
- A list is copied only if its items have other bytes on the two sides, as texts and options
  do. What is no larger inside takes the place of the caller's items.
- A `()` is no type of WIT. As an input, a result or what a case holds it is left out.
- `str`, `slice t` and `ref t` can go in and can be a result, whose memory lives until the
  caller asks for the end. They cannot come from a function of the world.
- **A failure is the error of a `result`.** `u32 -> u32 / fail e` is
  `func(a: u32) -> result<u32, e>`. `oom` is not part of it: it ends the call with a trap, as
  a text of the caller without room does, and `attempt` catches it inside. A function
  with two other types of failure does not cross.
- A sum or a record that holds itself does not cross, since WIT has no such type, and
  neither does a name that is none of WIT. `flags` and resources have no form here.

Two products with the same labels and types are one type of Lyren, so the world of a source
has the fields in place of a name: `func(a: record { x: u32 })`.
[`compile_component`](../../coda/component/README.md#the-world-of-the-source) compares these
with the types that the user has given names.

## Functions of the world

```lyren
let env.core.(num.(u32), text.(str, string))

let tick : u32 -> u32 / io

let name_of : str -> string / io
```

These are `import tick: func(n: u32) -> u32;` and `import name-of: func(s: string) -> string;`.
The parser marks them as it does the [callbacks of JavaScript](../build/web/jspi.md), here with
its request `W`, and [world_ask.lyr](world_ask.lyr) lowers the call. Their row names one effect
of the host, which only says that the host can see the call. A function that nothing calls asks
the world for nothing.

- The places for many inputs and for a result lie in the frame. A list that changes its form
  gets a block, and all blocks of a call go back behind it. So does what the operation took as
  an owner, since the world has a copy.
- A call needs the memory of a program, as each request to a host does.
- An address among the words of a call is a number like any other. So
  [world_reach.lyr](world_reach.lyr) states with each import what the host can touch: nothing
  if all goes in words, the memory if an input or the result lies there, and everything if
  the host asks for room with `cabi_realloc`. Without that the optimizer would take the
  result of the first call for that of the second one.

With `async` in its row the function is an `async func` of the world, which can take its time:

```lyren
let env.core.(num.(u32), task.(async, future, join), text.(string))

let fetch : string -> string / async, io

let {pub} both : string -> string -> (string, string) / async, io :=
  | a b -> (join (future (fetch a), future (fetch b))).await
```

The call comes back at once, with the result or with a task of the host. Then the task of the
program waits for that beside all its others, in the same [rounds](suspension.md) and in the
same wait, as it does for a connection. So two calls of two components
take as long as the slower one. The place of the result lies in the frame or in the state of
the task meanwhile, and the inputs stay until the call is over. Whoever gives up a call, as
`race` does, waits until the other side has ended it, and drops a result that came after all.

## Streams and futures

One side of a channel can be another component:

| In the source | In the world |
| --- | --- |
| `let sum : receiver u32 -> u32 / async := ...` | `export sum: async func(items: stream<u32>) -> u32;` |
| `let count : u32 -> sender u32 -> () / async, state := ...` | `export count: async func(n: u32) -> stream<u32>;` |
| `let read : string -> (receiver u8, receiver (result () e)) / async, io` | `import read: async func(name: string) -> tuple<stream<u8>, future<result<_, e>>>;` |
| `let store : receiver u8 -> u32 / async, io` | `import store: async func(bytes: stream<u8>) -> u32;` |

Who reads has the `receiver` and who writes the `sender`, with the operations of
[typed channels](channels.md). An export that gives a stream is the one who writes it, and a
value that it returned could write nothing any more. So it takes the `sender` as an input. Its
streams go out before its first line, and what it returns follows in a future behind them. So
`a -> sender b -> c` is `func(a) -> tuple<stream<b>, future<c>>`, and with a failure that
future has a `result`. Such an export is an `async func`.

The world can have a `future` in place of each stream. It is one with a single item, behind
which `recv` gives `none`. A stream without a type is that of `()`.

- The host reads and writes in the ring of the channel, so an item that has the same bytes on
  both sides is not copied here. Each other one goes through a second ring, where
  [world_converts.lyr](world_converts.lyr) changes its form. What an item holds on its way out
  stays where it is until the other component has read it.
- A `send` waits while the ring is full, which has 4 KiB, or as many items as
  [`channel.new`](channels.md) says if the source made the channel. With a room of 0 an item
  only goes once the last one is with the host.
- Who drops a `receiver` ends the stream, and the next `send` on the other side gives `closed`.
  This also ends a read that still waits, for example in a `race` that is over.
- A call is over once all its streams are: what was sent is read, or nobody reads it. Others
  can begin meanwhile.
- An end goes through the border as an input, as the result or as a part of a product there. A
  list, a case of a sum and a stream hold none. The items of a stream are all that else crosses
  and lends nothing, but for a `char`, whose stream the Component Model refuses so far.

Without the memory of a program nobody could wait, so `next_coda` refuses `W` and `WP` there.
In the world of the source each place with a `stream` has a number, in the order of that text.
The module says by it which functions of the host it needs, see
[pipes.wat](../../coda/component/glue/pipes.wat), and imports `[task-return]NAME` for the
result of an export that goes on.

## Functions that wait

An export whose row has `async` can use all that waits in a
[command](command.md): `sleep`, files, connections, tasks beside each other and such functions
of the world. It is an `async func` there, and `lyr` asks for `WPJT` then: the memory of a
program, with the host of a component and the first page for it, and [rounds](suspension.md)
for its tasks.

Calls of one component overlap. While all tasks of a call wait, it returns to the host, which
can begin another one and calls back with the next event. So a component can read a stream
that another function of its own writes, and two calls that sleep for 400 ms take 400 ms
together. [world_tasks.lyr](world_tasks.lyr) writes four functions for that:

| Function | What it does |
| --- | --- |
| `task_NAME` | The function around the export. It can stop, so it has a [state](suspension.md#3-the-state-of-a-computation) |
| `NAME` | Makes a block for that state and polls it once |
| `cabi_callback` | Polls the state again that an event of the host belongs to |
| `rt_call_rests` | Tells the host what a poll means: wait for the set of this call, go on after a turn of others, or the end |

- Each call has a set of handles for what it waits for, its own timer and its own streams, see
  [calls.wat](../../coda/component/glue/calls.wat). So an event wakes the call it is for.
- The result goes out by the import `[task-return]NAME`. Behind that a call only waits for the
  end of its streams.
- A caller can give a call up, as `race` does. Then each of its tasks is cancelled, what they
  hold is dropped, and the call ends without a result.
- Each call gives back what it took, also what it lent to the function. Once none is left, the
  whole heap is cleared as well.
- `run` of a [command](command.md) is the only function that waits in place. It is called once.
- A function that waits and has no `async` in the world is refused, since only an `async func`
  may hold its caller up.

## The memory of a program

With `W` a module has the memory of a library: a heap that only grows, no drops and a trap
without room. That makes the smallest components. But a handler, a scope of a provider and a
function value that can fail need more. With `WP` the functions are lowered as those of a
program, so `box`, `vec` and texts come from free lists, each owner is dropped and a request
without room fails with `oom`. The exports of the world take the place of `main`.

- The heap is that of a [command](command.md): up to 64 MiB, whose pages cost nothing until a
  call uses them, and no runs of pages.
- All of its state is in the [request header](requests.lyr). So `cabi_post_NAME` clears the
  header, and the next call finds the memory as the first one did, whatever a call left.
- A program says on the error output why it stops. A component has no stream that its world
  does not name, so it traps.
- A closure that leaves the frame of its maker makes `coda_lower` lower the module a second
  time. So it reads the text of the world once, in front of both.

[`lyr build --world`](../cli/world.lyr) asks for `W` first and for `WP` only after a refusal,
so a component that needs none of this stays as small. After a refusal of a recursion it asks
for `WPR`. `env.std.http` needs `WP`: [`answered`](../std/http/exchange.lyr) runs the
program under a handler, and `http.play` works in a component too.

## Size and tests

A component takes
[as many bytes](../../coda/graph/wire.md#constants-in-webassembly) from either format.

[Suite 84](../../tests/compiler/coda/api/README.md) holds this mode to modules of sources
that have nothing but what a world needs.
