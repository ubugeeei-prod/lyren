# Threads

[Coda graphs](README.md)

`spawn` starts a thread that runs a function of the module, and `join` waits for its end.
All threads of a run share the memory. Together with the [atomic forms](atomics.md) this is
the profile [Flat F3](../.x/spec/extensions.md#flat-f3) without [volatile access](wire.md#device-mappings). The verifier,
the interpreter and the passes know both forms, and [`wait` and `wake`](#sleep) of Wire v2.
Programs for [macOS on aarch64](#in-a-program-for-macos) and for
[Linux on x86-64](#in-a-program-for-linux) start threads. `next_coda` uses the latter for its
[workers](../../lyren/coda/suspension.md#6-workers). No other lowerer has them yet.

```text
coda 2 {
  memory 1
  export @main
  @put(%0: i32, %1: i32) → () {
  ^0:
    st32 [%0], %1
    ←
  }
  @main(%0: i32) → i32 {
  ^0:
    %1 := spawn @put(64:i32, %0)
    chk %1
    join %1
    %2 := ld32 [64:i32]
    ← %2
  }
}
```

`main` lets another thread write its input to address 64, waits for it and reads the word.
With the input 7 it returns 7.

## Form

| Form | Inputs | Result |
| --- | --- | --- |
| `%h := spawn @f(a, ...)` | The inputs of f | An `i32`, the handle of a new thread that runs f. It is 0 if the system started none, and then f has done nothing |
| `join h` | An `i32`, a handle | No result. Waits until the thread has returned from f |

- f is a function of the module without results. It gives something back through the memory.
  Its inputs can have any type, also that of a [reference](references.md).
- A handle is never 0, and no two threads of a run get the same one. The format has no types
  that a value can leave, so nothing but the run itself looks at how a handle is used. It is
  an ordinary word that a module can store and hand to another thread.
- Each handle can be joined once, by any thread. `join` traps for a number that is no handle,
  for 0 and for a handle that another `join` has taken, also if that one still waits.
- Neither form needs `memory`.

## Sleep

Wire v2 has two more forms. A thread sleeps until another one says that a word has changed,
so it need not turn in a loop:

```text
%2 := wait [64:i32], 0:i32, -1:i64
%3 := wake [64:i32], 1:i32
```

| Form | Inputs | Result |
| --- | --- | --- |
| `wait [%a], %b, %t` | An address, an `i32` and an `i64` | 1 at once if the `i32` at a is not b. Else 2 at once if t is 0. Else the thread sleeps, and gets 0 after a `wake` and 2 after t nanoseconds. A negative t has no end |
| `wake [%a], %n` | An address and an `i32` without a sign | How many threads it has woken: those that sleep at a, but no more than n |

- Both trap if a is no multiple of 4 or if the word leaves the memory. Without `memory` they
  are G7, and an input of another type is G2.
- `wait` reads the word as a [relaxed](atomics.md#orders) atomic load does. A `wake` touches no byte.
- To wake a thread orders nothing. The woken one has to learn from the memory what the other
  thread did, as with an `ald` that acquires. A 0 does not say that the word is
  another one now, so the program looks again.
- Neither one starts a thread, so a module with them can have `spend`.
- The [other tools](#the-other-tools) that have no threads answer
  `unsupported instruction` for a module with one.

The function `worker` in
[waits.coda](../../tests/compiler/coda/wire/text/waits.coda) takes a lock with
`acas`, sleeps while another thread has it, and gives it back with a store that
releases and a `wake`.

## The end of a run

- The run ends when the export returns. If a thread is left then that no `join` has come back
  from, the return traps, whether that thread has ended or not. So the end of a run does not depend on
  who was faster, and nothing runs behind it.
- A trap in any thread is one of the whole run, and `stop` in any thread ends it.
- There is no form that ends or leaves alone another thread. A module that wants to cancel
  work tells the thread through the memory and joins it. So the memory is there for as long as
  a thread is.
- The export never waits for a circle of threads that wait for each other, since each handle
  is taken once and the export has none. A thread that joins itself never ends, and the return
  of the export traps then.

## What threads share

| Part | |
| --- | --- |
| Memory | One for all. What the starter did before `spawn` happens before the first step of f, and all that f did happens before `join` goes on. The [orders](atomics.md#orders) of atomic forms and fences say the rest |
| Room | Each thread has the full `room` of the module for itself |
| Input and output | One of each. A `read`, `write` or `send` is one step for all threads, so the bytes of a `send` stay together. These steps have some order, and it orders nothing else |
| Units | None. A module with `spawn` has no `spend`, since the order of the threads would decide who finds too few |

**Races.** Two accesses to one byte by different threads are a race if one of them writes and
neither [happens before](../../lyren/.x/spec/22-memory.md) the other, unless both are atomic
and cover the same bytes. Two atomic ones that share only some of their bytes count as a race
as well. That holds for `mcpy`, `mfill` and `send` with each of their bytes. The interpreter
stops at a race. Compiled code will not look for one, but it stays inside of what the
[page on hosts](../.x/spec/host.md#4-threads) says: each byte that a plain load gives was
written there by some store or is that of the start. So a race is a fault of the producer and
still gives nobody a way out of the memory.

## Refusals

| Code | Reason |
| --- | --- |
| P5 | A `spawn` of a name without a function |
| G12 | A `spawn` of an [import](imports.md) or of a function with results, or in a module that has a `spend` anywhere |
| G3 | Another number of inputs than f has |
| G1, G2 | An input that is no visible value, or of another type than f or `join` takes |

They come in the order G12, G3 and then each input.

## In the interpreter

The threads take turns by their numbers, and a turn is one transition. The export has the
lowest number, and a new thread gets the lowest that is free. Threads that wait or have ended
have no turn. So a request has one answer, which is the same on every machine, also if it is a race.

A `wake` takes the sleeping threads with the lowest numbers. No time passes while a thread can
go on. If none can, as much passes as the shortest sleep still takes, and the thread with it
goes on. Of two with the same time that is the one with the lower number. If nobody sleeps
for a time either, nothing can happen any more, and the answer is `inconclusive fuel`, as for a
loop without end.

| Answer | Exit | Meaning |
| --- | --- | --- |
| `race N` | 0 | The next access would race with one before it. N is the address of the first byte that both touch. This is neither a `trap` of the module nor a [refusal](#refusals) |

The interpreter keeps for each thread how much it knows of every other one, for each atomic
store what it hands on, and for each byte the last accesses that something can still race
with. It compares each access with those. Two accesses also race if they are far apart in
the run, as long as nothing orders them. An atomic access hands on what C++20 says: a load
that acquires learns from the store that it reads, also through read-modify-writes by any
thread in between, and fences do the same for relaxed accesses.

**What one run cannot show.** A run is one order of the steps. An answer other than `race`
says that this order has none up to where the run ended, and an `inconclusive` run ended
early. It does not say that the module has none.

- A race on a path that only another order takes does not show, for example behind a flag
  that this run found set.
- Every load gives the last word that was written, as if all were `seq_cst`. Two threads
  that each store and then load the other's word never both find the old one here, although
  relaxed orders permit that.
- A `wait` never gives 0 without a `wake` here, although it may. A time never runs out while
  another thread turns in a loop.
- An atomic load of a word without anything to wait for has the one result that this order
  gives. Others can be right as well.

The fuel counts the transitions of all threads together. The limits are those of this tool
and not of the format:

| Limit | |
| --- | --- |
| Threads at a time | 8 with the export. With none free `spawn` gives 0. An ended thread counts until its join, and for a thread that does not know of that join yet also after it |
| Frames | 42,788 bytes for each thread, else `inconclusive room` |
| Pages of memory | 16 in a module with one of the forms, else `inconclusive room` |
| Accesses kept | About 390,000 for all bytes together, else `inconclusive room` |
| [Steps](README.md#run-a-module) | Each turn takes 3 more, and each access 1 for every two bytes and accesses before it that it looks at |

## In the passes

| Pass | With threads |
| --- | --- |
| `loads`, `given` | Forget the memory at both forms, as at an [atomic form](atomics.md#in-the-passes), and at a call that reaches one |
| `loads`, `hoist`, `fuse`, `nest`, `assured`, the packs of [lanes](vectors.md) | Move and join plain accesses [between two such places](#plain-accesses-between-two-orders) |
| All | Treat `wait` and `wake` as such a form, which stays where it is |
| `dead`, `pure`, `share`, `hoist` | Leave each `spawn` and `join` where it is, also if nobody reads the handle. A function with one acts |
| `charges` | Joins no `enter` over one. A `leave` may move, since no other thread sees the room |
| `thread` | Lets no edge go through a block with one, so none is copied |
| `uncalled`, `given` | A function that a `spawn` names stays, and it keeps all its inputs |
| [`seek`](reduction.md#a-byte-that-a-loop-looks-for) | Leaves each loop of a module with one. A word has bytes that the loop did not read, and another thread may write them |
| [`move`](tails.md) | A `spawn` keeps its target from moving into a tail call |
| `inline`, `embed` | Take nothing into the place of a `spawn`. A function that has one can go to the place of its call |

### Plain accesses between two orders

Whether a module has threads says nothing about a loop. What counts is where the loop or the
block can learn from another thread: at a `spawn`, a `join`, a `wait`, a `wake`, an atomic
form, a fence, an import, or a call of a function that reaches one of them. Between two such
places the [rules for hosts](../.x/spec/host.md#4-threads) let a pass move and join plain
loads as in a module with one thread: the value is one that some store has written, and none
that the thread had to forget. So the header of a vec leaves a loop that neither writes it nor
has such a place, in a module with threads too.

- A loop with such a place keeps its loads, since the other thread may have written in
  between. `joined`, `in_turns`, `behind_call` and `told` in
  [thread_loops.coda](../../tests/compiler/coda/graph/modules/thread_loops.coda) read another
  word in each turn.
- No pass adds a store, and none makes one wider. `appends` and the
  [scan of bytes](reduction.md#a-byte-that-a-loop-looks-for) still leave a module with threads
  alone, and so do `copies`, `given`, dead stores and the checks that an access covers.
- A load may stand on a way that had none, if its address is a literal in the memory. Nobody
  uses its value there. The interpreter can name a race at it that the module did not have in
  this run, and a program does not notice.
- [`nest`](embed.md#accessors) reads again in the call if the question in front
  of it failed. That is the same as a call that came a little later, since nothing of the first
  reads is used then.

A pass can change how many transitions a thread takes. So a module whose answer depends on
the order of its threads can give another one behind the passes, and both are right.

## In a program for macOS

`//coda/targets:aarch64_macos` takes a module with threads. The
[page on systems](../system/README.md#threads) has the parts. This is what a module sees:

| | |
| --- | --- |
| Threads at a time | 256 beside the export. With none free, or if macOS refuses the thread or its stack, `spawn` gives 0. An ended thread counts until its join |
| Handles | A run has 2^32 less 256. A `spawn` behind the last one gives 0 |
| Stack | Each thread gets one as large as that of the export: what the [bound](../machine/README.md#the-bound-of-the-stack) says for whoever needs the most, or 8 MiB. A full one ends the run as `inconclusive room` does |
| Input | A `read` waits for no other form than another `read`. So the others go on while one thread waits for input, and a trap or `stop` still ends the run. The program keeps no output back that long |
| Output | An end writes the output that waits once. Nothing of what other threads write behind that comes out |
| Races | The program does not look for them |
| `wait`, `wake` | Not yet. The function of the library for them, `os_sync_wait_on_address`, came with macOS 14.4, and a program here runs from macOS 13 on |

A program can also call [functions of C](../system/README.md#functions-of-c) and
[services of the process](imports.md#services-of-the-process) in its threads. Two threads can be in
C at once, so such a function has to allow that.

## In a program for Linux

`//coda/targets:x64_linux` takes a module with threads, also with `wait` and `wake`. The
[page of x86-64](../arch/x64/README.md#threads) has the parts. This is what a module sees:

| | |
| --- | --- |
| Threads at a time | 128 beside the export. With none free, or if Linux refuses the thread or its stack, `spawn` gives 0. An ended thread counts until its join |
| Handles | 2^25 less 1 for each of the 128 places. A place whose handles are used up starts no thread again, and `spawn` gives 0 when it comes to that one |
| Stack, input, output, races | As [for macOS](#in-a-program-for-macos) |
| `wait`, `wake` | The futex of Linux. A `wait` can give 0 without a `wake` |
| Imports | A module with threads cannot start [workers](#workers) or name symbols of a linker |

## Workers

A program for Linux on x86-64 can start [workers](../arch/x64/README.md#workers). These are no
threads of this page. A module asks for them through [imports](imports.md), and each one goes on
with a copy of the memory. So what a worker stores nobody else sees, while a thread gives its
results through the memory. No module has both: x86-64 refuses a `spawn` beside those
imports, and macOS refuses the imports.

| | Threads, on macOS | Workers, on x86-64 |
| --- | --- | --- |
| Memory | One for all | A copy for each, and 8 MiB beside it that all share |
| Starts with | A function of the module, with its inputs | The code behind the import, with a copy of the stack |
| Who starts and joins | Any thread | The first thread only. A worker gets -1 |
| At a time | 256 | 16 |
| If none starts | `spawn` gives 0 | An error below zero |
| Handle | No two of a run are equal | A number from 1 to 16, which the next worker can get again |
| A second join, or one without a thread | A trap | The status -22, and the program goes on |
| A thread that joins itself | Waits forever | Cannot ask |
| A trap or `stop` in one | Ends the run | Ends that worker, and the join gives its status |
| The export returns with one left | A trap | The program waits for it |
| A trap or `stop` in the first thread | Ends the run at once | The program waits for all workers, also for one that waits for input |
| A full stack | Ends the run with status 2 | Ends that worker with status 2 |
| Size of the stack | That of the export, or more if a thread needs it | That of the program |
| Input and output | One buffer each, with a lock | A buffer for each worker, without a lock |
| `wait` and `wake` | Refused | Refused, but not beside threads on x86-64 |

## The other tools

`compile`, `compile_wasi`, `narrow`, the lowerer for [exports](../arch/aarch64/README.md#object-file)
and those for all other targets print `unsupported instruction` for a module with one of the four
forms, also in a block that no path reaches. The one for programs for macOS does so for `wait` and
`wake`, and the one for Linux on x86-64 knows all four.
[kinds.lyr](kinds.lyr) looks for them. The [component compiler](../component/README.md#what-stays)
checks every function but refuses these forms only in functions the world keeps.

A lowering needs these parts. [threads.lyr](../system/macos/threads.lyr) of macOS has all but the last two,
and [threads.lyr](../arch/x64/threads.lyr) of x86-64 has all but the last one:

- A start for a thread that sets up its stack and its registers and hands over the inputs, and
  the [bound of the stack](../machine/README.md#the-bound-of-the-stack) for each thread.
- The room of each thread, and its limit, in a place of the thread.
- A table of handles that gives each `join` its thread once, and a count of threads without a
  join for the return of the export.
- A lock around the waiting output and one around the input, and an end of the process that
  writes the output once. With one for both, a run could not end while a thread waits for input.
- The [system calls](../.x/spec/machine.md) for `wait` and `wake`, whose time and count they have
  to convert.
- For WebAssembly a `shared` memory, a global of its own for the room of each instance, and a
  host that starts threads.

## Not yet

- **A start through a reference.** `spawn` takes a name.
- **Volatile access on a target.** It stays [open](atomics.md#not-yet).
- **Other orders of the threads.** [Issue 3537](https://github.com/lyren-lang/lyren/issues/3537)
  has the open questions of the profile.

## In the cells

A `spawn` has the cells of a call, and a `join` its one operand behind the operation. The forms are
`words.spawning` and `words.joining`. The reader notes whether a module has one of them, and
whether it has a `spend`. [threads.lyr](threads.lyr) has the turns, the handles and who sleeps,
[clocks.lyr](clocks.lyr) what each thread knows, and [races.lyr](races.lyr) the accesses.
