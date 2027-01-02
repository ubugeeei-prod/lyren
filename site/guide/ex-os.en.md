# An OS kernel in miniature

Send 7 and 8 around a ring of three tasks. A adds one, B doubles the result,
and C collects the replies. Watch what happens when C tries to send the
second byte before A has picked up the first.

:::hint Can C overwrite the first byte?
Each inbox has room for one byte. Compare the instruction addresses for C
at ticks 6 and 15.
:::

Boot the disk in QEMU, type in Notes and press Tab. Which task reads the key?
In which order does the compositor redraw the two windows?
[Open the project](https://github.com/lyren-lang/lyren/tree/main/lyren/examples/os)

```lyren
let env.core.(
  arith.(mod),
  array.(slice),
  bool.(bool, false, true),
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u8, u32),
  option.(none, option, some),
  text.(bytes, str, string),
)

let env.std.(io.(print, println), text)

let status := (
  | ready
  | receiving
  | sending
  | halted
)

// Name, program, PC, register, state and one optional message.
let task := (
  | cpu (u32, bytes, u32, u32, status, option u32)
)

// The running task comes first, followed by its destination and its sender.
let ring := (
  | queue (task, task, task)
)

let main :=
  | () -> (
    let input := "4\n?+!?+!\n?*!?*!\n7!+!??\n";
    let (q, rest) := line input;
    let (a, bc) := line rest;
    let (b, last) := line bc;
    let (c, _) := line last;
    match (quantum (str.bytes q), load 0 a, load 1 b, load 2 c) with
      | (some n, some x, some y, some z) -> schedule (queue (x, y, z)) n n 36
      | _ -> println "Need quantum 1-9 and 3 lines of 1-16 ops: 0-9 + * - ^ ! ?"
  )

let line : str -> (str, str) :=
  | input -> match text.cut "\n" input with
    | none -> (input, "")
    | some (row, rest) -> match text.drop_end "\r" row with
      | some part -> (part, rest)
      | none      -> (row,  rest)

let quantum : bytes -> option u32 :=
  | q when slice.len q = 1 -> (
    match q[0] with
      | b when 49 ≤ b ∧ b ≤ 57 -> some (u32 b - 48)
      | _                      -> none
  )
  | _                      -> none

let load : u32 -> str -> option task :=
  | id row when 0 < str.len row ∧ str.len row ≤ 16 -> (
    let code := str.bytes row;
    match valid code 0 with
      | true  -> some (cpu (id, code, 0, 0, ready, none))
      | false -> none
  )
  | _ _ -> none

let valid : bytes -> u32 -> bool :=
  | code i when i < slice.len code -> (
    match instruction code[i] with
      | true  -> valid code (i + 1)
      | false -> false
  )
  | _ _ -> true

let instruction : u8 -> bool :=
  | 33 -> true
  | 42 -> true
  | 43 -> true
  | 45 -> true
  | 63 -> true
  | 94 -> true
  | b when 48 ≤ b ∧ b ≤ 57 -> true
  | _                      -> false

let schedule : ring -> u32 -> u32 -> u32 -> () / log, alloc, fail oom :=
  | k q left ticks -> match pick k with
    | none -> (
      println (outcome k);
      report k
    )
    | some offset -> match ticks with
      | 0 -> (
        println "tick limit";
        report k
      )
      | _ -> (
        let next := match offset with
          | 0 -> k
          | 1 -> rotate k
          | _ -> rotate (rotate k);
        let after := step next (37 - ticks);
        match pick after with
          | some 0 when 1 < left -> schedule after q (left - 1) (ticks - 1)
          | _                    -> schedule (rotate after) q q (ticks - 1)
      )

let rotate : ring -> ring :=
  | queue (a, b, c) -> queue (b, c, a)

let pick : ref ring -> option u32 :=
  | queue (cpu (_, _, _, _, ready, _), _, _) -> some 0
  | queue (_, cpu (_, _, _, _, ready, _), _) -> some 1
  | queue (_, _, cpu (_, _, _, _, ready, _)) -> some 2
  | _                                        -> none

let outcome : ref ring -> str :=
  | queue (
    cpu (_, _, _, _, halted, _),
    cpu (_, _, _, _, halted, _),
    cpu (_, _, _, _, halted, _),
  ) -> "complete"
  | _ -> "deadlock"

let name : u32 -> str :=
  | 0 -> "A"
  | 1 -> "B"
  | _ -> "C"

let report : ring -> () / log, alloc, fail oom :=
  | queue (a, b, c) -> match first a with
    | 0 -> (
      show a;
      show b;
      show c
    )
    | 1 -> (
      show c;
      show a;
      show b
    )
    | _ -> (
      show b;
      show c;
      show a
    )

let first : ref task -> u32 :=
  | cpu (id, _, _, _, _, _) -> id

let show : task -> () / log, alloc, fail oom :=
  | cpu (id, _, pc, r, state, _) -> (
    let label := match state with
      | ready     -> "ready"
      | receiving -> "receiving"
      | sending   -> "sending"
      | halted    -> "halted";
    println "${name id} pc=${pc} r=${r} ${label}"
  )

let step : ring -> u32 -> ring / log, alloc, fail oom :=
  | k tick -> (
    let queue (current, dest, prev) := k;
    let cpu (id, code, pc, r, _, inbox) := current;
    print "${tick} ${name id}@${pc} ";
    let op      := slice.get pc code;
    let current := cpu (id, code, pc, r, ready, inbox);
    match op with
      | none    -> stop (queue (current, dest, prev))
      | some 33 -> send (queue (current, dest, prev))
      | some 63 -> receive (queue (current, dest, prev))
      | some b  -> queue (execute current (u8 b), dest, prev)
  )

let stop : ring -> ring / log :=
  | queue (cpu (n, p, i, r, _, m), dest, prev) -> (
    println "halt";
    queue (cpu (n, p, i, r, halted, m), dest, prev)
  )

// Keep the same PC on a wait. Only the matching operation can wake a peer.
let send : ring -> ring / log, alloc, fail oom :=
  | queue (cpu (n, p, i, r, _, m), cpu (d, code, pc, v, state, none), prev) -> (
    print "! ${r} -> ${name d}";
    let s := match state with
      | receiving -> (
        print " wake ${name d}";
        ready
      )
      | _         -> state;
    println "";
    let dest := cpu (d, code, pc, v, s, some r);
    queue (cpu (n, p, i + 1, r, ready, m), dest, prev)
  )
  | queue (cpu (n, p, i, r, _, m), dest, prev) -> (
    println "! wait full";
    queue (cpu (n, p, i, r, sending, m), dest, prev)
  )

let receive : ring -> ring / log, alloc, fail oom :=
  | queue (cpu (n, p, i, r, _, none), dest, prev) -> (
    println "? wait empty";
    queue (cpu (n, p, i, r, receiving, none), dest, prev)
  )
  | queue (cpu (n, p, i, _, _, some value), dest, prev) -> (
    print "? r=${value}";
    let sender := match prev with
      | cpu (d, code, pc, v, sending, m) -> (
        print " wake ${name d}";
        cpu (d, code, pc, v, ready, m)
      )
      | other -> other;
    println "";
    queue (cpu (n, p, i + 1, value, ready, none), dest, sender)
  )

let execute : task -> u8 -> task / log, alloc, fail oom :=
  | t 94 -> (
    let cpu (n, p, i, r, _, m) := t;
    let target := match r with
      | 0 -> i + 1
      | _ -> 0;
    println "^ pc=${target}";
    cpu (n, p, target, r, ready, m)
  )
  | t op -> (
    let cpu (n, p, i, r, _, m) := t;
    let value := calculate op r;
    println "r=${value}";
    cpu (n, p, i + 1, value, ready, m)
  )

let calculate : u8 -> u32 -> u32 / log, alloc, fail oom :=
  | 43 r -> (
    print "+ ";
    mod (r + 1) 256
  )
  | 45 r -> (
    print "- ";
    mod (r + 255) 256
  )
  | 42 r -> (
    print "* ";
    mod (r * 2) 256
  )
  | b _  -> (
    let n := u32 b - 48;
    print "${n} ";
    n
  )

```

:::play ex-os
Open in Playground
:::

## Run the ring {#run}

Edit the string called `input` in `main`. Each `\n` ends a line.
The first line sets the time slice to four ticks. The next three are the
programs for A, B and C, in that order.

```text
4
?+!?+!
?*!?*!
7!+!??
```

Read `6 C@3 ! wait full` as follows. At tick 6, C tries to send from
instruction 3, counting from zero. The destination inbox is full.
Here is the complete output.

```text
1 A@0 ? wait empty
2 B@0 ? wait empty
3 C@0 7 r=7
4 C@1 ! 7 -> A wake A
5 C@2 + r=8
6 C@3 ! wait full
7 A@0 ? r=7 wake C
8 A@1 + r=8
9 A@2 ! 8 -> B wake B
10 A@3 ? wait empty
11 B@0 ? r=8
12 B@1 * r=16
13 B@2 ! 16 -> C
14 B@3 ? wait empty
15 C@3 ! 8 -> A wake A
16 C@4 ? r=16
17 C@5 ? wait empty
18 A@3 ? r=8
19 A@4 + r=9
20 A@5 ! 9 -> B wake B
21 A@6 halt
22 B@3 ? r=9
23 B@4 * r=18
24 B@5 ! 18 -> C wake C
25 B@6 halt
26 C@5 ? r=18
27 C@6 halt
complete
A pc=6 r=9 halted
B pc=6 r=18 halted
C pc=6 r=18 halted
```

## Program the virtual CPU {#cpu}

One full Lyren program simulates a single CPU, a timer and a kernel. The tasks
share that CPU. Each has a program counter `pc`, a byte register `r`, a
state and an inbox. The host runs no separate threads for A, B or C.
There is no hardware interrupt or memory protection.

Choose a slice of 1 to 9 ticks. Write 1 to 16 instructions per task
without spaces. Both `pc` and `r` start at zero.

- A digit loads its value into `r`. The instructions `+`, `-` and `*`
  add one, subtract one and double. Arithmetic wraps modulo 256.
- `^` jumps to instruction 0 if `r` is nonzero. Otherwise it falls through.
- `!` sends a copy of `r` to the next task in the ring A → B → C → A.
- `?` takes the byte from the task's own inbox into `r`.

When `pc` reaches the end of the program, `slice.get` returns `none` and
the task halts. A digit `0` still loads zero. An inbox can also hold zero.
The receiver can tell `some 0` from an empty inbox, `none`.

In `queue (a, b, c)`, the first task sends to the second and receives from
the third. Rotating to `queue (b, c, a)` gives B the first chance to run
and keeps both neighbors of every task in the same order.

## Follow a blocked send {#wake}

Each instruction attempt costs one tick, including a wait or a halt.
When a task blocks, halts or uses up its slice, `pick` scans the ring
starting with its successor. Waking a task makes it eligible for a later
turn. At tick 4, A wakes and C keeps running.

At tick 6, C still holds 8 in its register. A's inbox still holds 7.
The failed send leaves C's `pc` at 3. At tick 7, A takes the 7 and wakes
C by freeing the slot. C retries the send at tick 15. Follow the two
replies back to C at ticks 16 and 26 to see why its final register holds
18 even though it received 16 first.

## Change the time slice {#experiment}

Change only the first digit of `input` to `1`. Will C still have to wait for space?
Predict when A will first read its inbox.

:::answer Check your answer
A reads 7 at tick 5, immediately after C sends it. By the time C sends 8
at tick 8, the slot is free. The run takes 25 ticks and ends with the same
three register values.
:::

## Stop the machine {#stop}

Set `input` to `"4\n?\n?\n?\n"`. All three tasks wait at
address 0. With no ready task and at least one waiter, the kernel reports
`deadlock`. If all three have halted it reports `complete`.

Now change A's line to `1^`. A keeps jumping back to the load, so the
kernel still has work after 36 ticks. It prints `tick limit` and the saved
state of each task.

## Sources {#sources}

:::sources
[env.std.slice](https://github.com/lyren-lang/lyren/blob/main/lyren/std/slice.md)
:::
