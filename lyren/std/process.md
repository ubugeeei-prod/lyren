# Programs beside the tasks

[Standard library modules](modules.md)

`env.std.process` runs other programs while this one goes on. It has what a shell writes
with `&`, `wait`, `|` and `timeout`. [`env.std.host`](host.md) makes the `command`, and
what waits here has the effect `async`, so the other
[tasks](../.x/spec/29-concurrency.md) run meanwhile.

```text
$ cat both.lyr
let env.core.task.(future, join)
let env.core.text.(string)
let env.std.(host.(command, tool, with_argument), process)

let sleeps : string -> command :=
  | seconds -> tool "sleep" |> with_argument seconds

// This takes one second and not two.
let main :=
  | () -> (
    let first  := future (process.run (sleeps "1"));
    let second := future (process.run (sleeps "1"));
    (join (first, second)).await
  )
$ lyr run both.lyr
value (ok 0, ok 0)
```

| Function | What it does | In a shell |
| --- | --- | --- |
| `run command` | Gives the status of the program once it has ended | `command` |
| `output command` | Gives the status and what the program wrote to its output, as `finished`, and its errors if the command has [`with_error_taken`](host.md) | `$(command)` |
| `pipe commands` | Runs all programs of a `list` at the same time, each of which reads what the one before it writes. Gives one status | `a \| b \| c` |
| `pipe_output commands` | The same, and also takes the output of the last one | `$(a \| b \| c)` |
| `within time command` | As `output`, but kills the program once it took so long and gives `none` | `timeout` |
| `sleep time` | Waits so long. A time is a `duration` of [`env.std.time`](time/README.md) | `sleep` |
| `spread most count act` | Calls `act` with each number below `count`, at most `most` calls at a time, where 0 counts as 1 | `xargs -P` |

Errors are those of [`env.std.host`](host.md).

- **A program ends with its task.** If a task is given up, as the loser of a `race` or
  since another task failed, its program is killed. What that program itself has started
  runs on, as `sleep` in `sh -c "sleep 9; echo"`.
- **A program that closes the descriptors it inherited** and goes on, as `lsof` does, can
  hold up the other tasks and its time limit until it ends.
- **Ctrl-C ends this program at once**, without its cleanup. To clean up, wait for the
  signal with [`env.std.process.signal`](signal.md).
- **A time limit stops what waits.** A `race` with `sleep` gives up a program, but no
  computation of your own that never waits. Put `give_turn ()` into its loop, or else the
  limit does not start or comes too late, see
  [arms that never start](../elaborate/effects.md#race-arms-that-never-start).
- **A function starts few programs.** The generator keeps what lives across each wait, so
  one with more than about four commands meets a limit, `N39`. Put some of them into a
  function of their own.
- **The status of a pipe** is that of the last program in it that did not end with 0, as
  with `pipefail`. One that writes on after its reader has ended gets a signal, so
  `yes | head` gives 141. On Linux a program inherits what that signal does, so it gets an
  error of its own where this program was started with the signal ignored. On macOS it
  always gets the signal, see [broken.lyr](../../tests/stdlib/process/broken.lyr). If a
  program does not start, the others still run, with nothing to read, and the pipe gives
  the error.
- **A pipe has one way in and one way out.** Only the first program may have an input of
  its own, and only the last one a file for its output. Only the last one of `pipe_output`
  may have [`with_error_taken`](host.md). Any other is an error.
- **What a pipe carries** need not be a text and has any length. Only what `output`,
  `pipe_output` and `within` take is a text and counts for the memory of the program.
- **The numbers of `spread`** go to an `act` that waits for its program with a function
  of this module. If `act` fails, no other call starts, and the programs of those that
  run are killed.

This makes the goals `part_0` to `part_10` of a makefile, up to four at a time, and stops
at the first one that fails:

```lyren
let env.core.(
  effect.(diverge, fail, state),
  failure.(oom),
  mem.(alloc),
  num.(u32),
  result.(ok),
  task.(async),
)
let env.std.(host.(tool, with_argument), process)

let make_all : () -> () / async, process, state, alloc, fail u32, fail oom, diverge :=
  | () -> process.spread 4 11 (| i -> goal i)

let goal : u32 -> () / async, process, alloc, fail u32, fail oom :=
  | i -> match process.run (tool "make" |> with_argument "part_${i}") with
    | ok 0 -> ()
    | _    -> fail i
```

The functions need a native program or a [recorded run](../interpret/record.md), which
has one answer for each program. The tests in
[tests/stdlib/process](../../tests/stdlib/process/) show them all.
