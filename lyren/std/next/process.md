# Programs beside the tasks

[Library modules of the next dialect](README.md)

`env.std.process` runs other programs while this one goes on. It has what a shell writes
with `&`, `wait`, `|` and `timeout`. [`env.std.host`](host.md) makes the `command`, and
what waits here has the effect `async`, so the other
[tasks](../../.x/spec/29-concurrency.md) run meanwhile.

```text
$ cat both.lyr
let env.std.host.(command, tool, with_argument)
let env.std.process

let sleeps : string -> command :=
  | seconds -> tool "sleep" |> with_argument seconds

// This takes one second and not two.
let main :=
  | () -> (
    let first  := future (process.run (sleeps "1"));
    let second := future (process.run (sleeps "1"));
    (join (first, second)).await
  )
$ lyr exec --native both.lyr
value (ok 0, ok 0)
```

| Function | What it does | In a shell |
| --- | --- | --- |
| `run command` | Gives the status of the program once it has ended | `command` |
| `output command` | Gives the status and what the program wrote to its output, as `finished` | `$(command)` |
| `pipe commands` | Runs all programs of a `list` at the same time, each of which reads what the one before it writes. Gives one status | `a \| b \| c` |
| `pipe_output commands` | The same, and also takes the output of the last one | `$(a \| b \| c)` |
| `within time command` | As `output`, but kills the program once it took so long and gives `none` | `timeout` |
| `sleep time` | Waits so long. A time is a `duration` of [`env.std.time`](time.md) | `sleep` |
| `spread most count act` | Calls `act` with each number below `count`, at most `most` calls at a time | `xargs -P` |

Errors are those of [`env.std.host`](host.md).

- **A program ends with its task.** If a task is given up, as the loser of a `race` or
  since another task failed, its program is killed. What that program itself has started
  runs on, as `sleep` in `sh -c "sleep 9; echo"`.
- **The status of a pipe** is that of the last program in it that did not end with 0, as
  with `pipefail`. One that writes on after its reader has ended gets a signal, so
  `yes | head` gives 141, or an error of its own where this program was started with that
  signal ignored. If a program does not start, the others still run, with nothing
  to read, and the pipe gives the error.
- **A pipe has one way in and one way out.** Only the first program may have an input of
  its own, and only the last one a file for its output. Any other is an error.
- **What a pipe carries** need not be a text and has any length. Only what `output`,
  `pipe_output` and `within` take is a text and counts for the memory of the program.
- **The numbers of `spread`** go to an `act` that waits for its program with a function
  of this module. If `act` fails, no other call starts, and the programs of those that
  run are killed.

This makes the eleven goals of an array, up to four at a time, and stops at the first one
that fails:

```lyren
let make_all : () -> () / async, process, state, fail u32, diverge :=
  | () -> process.spread 4 11 (| i -> goal i)

let goal : u32 -> () / async, process, fail u32 :=
  | i -> match process.run (tool "make" |> with_argument goals[mod i 11]) with
    | ok 0 -> ()
    | _    -> fail i
```

The functions need a native program or a [recorded run](../../interpret/record.md), which
has one answer for each program. The tests in
[tests/next/process](../../../tests/next/process/) show them all, and
[site/build.lyr](../../../site/build.lyr) builds a site with them.
