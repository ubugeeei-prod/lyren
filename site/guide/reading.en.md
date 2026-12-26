# Reading Lyren

Start with a boolean and print a plus or a minus. One function chooses a number. Another operation sends a byte to the outside world.

## Read one clause at a time {#input}

```lyren
let signal :=
 // ^?
  | (true  : bool) : u32 -> 43
  | (false : bool) : u32 -> 45
```

`let` binds the name on the left to the definition on the right. Each `|` starts a clause. Both clauses take a `bool`. Each expression to the right of an arrow produces a `u32`. Together the clauses give us a function of type `bool -> u32`.

The first `true` is a pattern. If the input matches, the result is 43. Trace `signal false` in your head. The first pattern fails, the second succeeds, and the entire expression has the value 45.

## When does a number become a character? {#evaluation}

```lyren
let _ := write (signal false);
write 10
```

Replace the inner expression by 45. What remains is `write 45`. This is the point where a byte reaches standard output. In ASCII, byte 45 prints a minus sign. The following `write 10` ends the line.

[Open the complete example](/playground/?example=functions). Place the caret on a call to `signal` and press F12 to visit its definition. Shift + F12 finds both calls as well. Replace `false` in the call with 45. Predict where Check will report a type error.

## Follow the computation into machine code {#lowering}

Undo the edit and press Run. C0 translates the source to an intermediate instruction stream called B0. The Wasm backend turns B0 into the module your browser executes.

Select a block in the B0 tab and switch to x86-64. The Linux backend turns the same B0 into machine code. It reserves 64 bytes per instruction. The first starts at `0x400140`, the next at `0x400180`. The listing skips the NOPs that fill unused space.

## Which programs can I run? {#dialects}

The browser runs S0, the small dialect used to bootstrap the compiler. In the [tutorial](/learn/hello/), you will build up to a program that handles incomplete input.

The following chapters use a [locally built driver](/learn/boot/). Explore slice bounds, effects and ownership in the full dialect. Then use the separate dependent checker to express the length of a vector in its type.

## Choose a chapter by task {#map}

If nothing appears on screen, revisit [the first output](/learn/hello/) and compare returning a value with printing it. For the first byte of a message see [guards](/learn/guards/). To consume the entire input see [streams](/learn/streams/).

Start with [packets](/learn/packets/) to report incomplete input to a caller. Continue to [slices](/learn/native/) to show the checker why an access is safe.

## Quick reference for byte I/O {#io}

S0 reads one byte from standard input with `read 0`. The argument is ignored. An empty stream gives `4294967295`. A single newline gives `10` on the first call and `4294967295` on the next.

The expression `write 65` prints `A` and returns 65. The expression `write 256` traps. Even a program that simply copies input must check for EOF before writing.

In the browser the `wasm1` module imports `env.read` and `env.write` for this exchange. The host supplies bytes from the Playground input and collects the bytes you see in the output.

## Sources {#references}

:::sources
[S0](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md) ·
[Playground](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/README.md) ·
[Full dialect](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md)
:::
