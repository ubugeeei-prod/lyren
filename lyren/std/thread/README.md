# Threads

[thread.lyr](thread.lyr) is the module `env.std.thread`. It runs jobs on
[worker threads](../../compiler/backends/native/workers.md), so that a program
can use several processors at once. The [bootstrap example](#build-a-program-with-workers)
uses S0, which cannot pass a function to a worker. It numbers the jobs from
zero and asks the team for one step at a time.

```lyren
let env.core.num.(u32)
let env.s0.mem.(alloc, bytes)
let env.deps.bootstrap.codec.little
let env.deps.bootstrap.io.print
let env.deps.compiler.backends.native.process.(process_exit)
let env.std.thread

let bytes_per_square := 4

let workers          := 4

let jobs             := 20

let main : () -> () :=
  | () -> (
    let region := alloc bytes_per_square;
    let team   := thread.team_of workers region jobs;
    let _      := summed team region 0 |> print.decimal;
    let _      := print.line "";
    ()
  )

let summed : thread.team -> bytes -> u32 -> u32 :=
  | team region sum ->
    match thread.next team with
      | thread.work job  -> (
        little.store region (job * job) 0 |> thread.finish team;
        0
      )
      | thread.done (..) -> summed team region (sum + little.load region 0)
      | thread.failed (job := job, ..) -> (
        let _ := thread.close team;
        let _ := print.text    "No square for job ";
        let _ := print.decimal job;
        let _ := print.line    "";
        process_exit 1
      )
      | thread.over -> sum
```

This program squares the numbers from 0 to 19, each in a worker of its own and
four of them at a time, and prints 2470. A worker leaves its result in the
region, and the program finds it there when it hears that the job is done.
If a job fails, the program closes the team, names the missing job and exits
with status 1 without printing a partial sum.

| Function | What it does |
| --- | --- |
| `team_of workers region count` | Makes a team for the jobs below `count`, of which up to `workers` run at the same time. That is at least 1 and at most 16. |
| `next team` | Answers with the next step |
| `finish team stop` | Ends a job. Its result is what the region holds up to `stop`, or all of the region if `stop` is past its end. This never returns. |
| `close team` | Starts no other job, waits for those that run and drops their results |
| `share items count job` | The items of a job if `count` jobs share them evenly: the first index, and the one after the last |

| Step | Who gets it | What it means |
| --- | --- | --- |
| `work job` | A new worker | Do this job, then `finish` it |
| `done (job, stop)` | The program | The region holds the result of the job up to `stop` |
| `failed (job, fault)` | The program | The job has no result |
| `over` | The program | There are no other jobs |

## Laws

- The program hears of each job below `count` once, in their order, however long
  each of them takes. After that every step is `over`.
- No more jobs run at once than the team has workers. A team can have fewer jobs
  than workers, or none.
- A job without a result changes nothing for the others.
- `close` leaves the region as it is, and nothing runs after it.

[Suite 60](../../../tests/compiler/workers/README.md#teams) checks them with
workers. `lyr test //std/thread:spec` checks `share` and a team without jobs,
which need none.

## What a job can see

A worker starts with a copy of the whole memory of the program. So a job reads
whatever the program has computed, and neither side sees a later write of the
other. Only the result comes back.

When a job starts depends on the number of workers. So let a job read what the
program wrote before its first `next`, and let it write into the region before
it reads there, because the result of an earlier job can still be in it. Then
every number of workers gives the same results.

A worker has the fuel of a whole program, but no input, output or arguments and
no workers of its own. It can open files. If a job lets the program run on to
its end instead of calling `finish`, it is done with an empty result.
[copy.lyr](../../../tests/compiler/workers/copy.lyr) copies files this way. It
reads its arguments before the first job, and each job closes what it has opened,
since the workers share the descriptors of the program.

## Faults

| Fault | What the job did |
| --- | --- |
| `stopped` | It trapped or had no fuel left, which the runtime also says on stderr. A job that asks its team for a step or closes it traps. |
| `exited status` | It called `process_exit`. The status 0 is a job that is done, and 1 and 3 are the faults `stopped` and `no_streams`. |
| `no_streams` | It called Read or Write |
| `no_thread` | It never ran. The system had no thread or no memory for it, and no other job of the team was left to wait for. |

A program has 16 workers at most, those of all its teams together. A team that
finds none free goes on with the ones that it has. If it has none, its next job
gets `no_thread`, and so do all jobs of a team that a worker makes.

`finish` outside of a worker stops the program.

## Build a program with workers

From the repository root, run `./x boot --jobs 1` if you have not built
the workspace tools yet. Save the first example as `.work/squares.lyr`.
Use Bash for these commands on Apple silicon or Linux x86-64.

The four runtime modules give this S0 program the worker calls of
[LRP5](../../build/native_darwin.md#process-boundary). The linker on Linux
writes an executable. On macOS it writes an arm64 object, which the system
linker combines with `libSystem`.

```bash
set -eo pipefail
tools=$(dirname "$(cat .work/boot-path)")/workspace-tools
work=$(mktemp -d .work/squares.XXXXXXXX)
native=lyren/compiler/backends/native
bash .x/join.sh --tools "$tools" \
  "$native"/{process,host_process,report_process,thread_process}.lyr \
  -- .work/squares.lyr | "$tools/bind" > "$work/squares.link"

case $(uname -s) in
  Darwin)
    "$tools/link" < "$work/squares.link" > "$work/squares.o"
    sdk=$(xcrun --sdk macosx --show-sdk-path)
    /usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
      -syslibroot "$sdk" -lSystem -o "$work/squares" "$work/squares.o"
    ;;
  Linux)
    "$tools/link" < "$work/squares.link" > "$work/squares"
    chmod 700 "$work/squares"
    ;;
esac
"$work/squares"
```

The program prints `2470`. For the Linux build through Coda, see
[programs of Coda](../../compiler/backends/native/workers.md#programs-of-coda).

## What it saves

[primes.lyr](../../../tests/compiler/workers/primes.lyr) counts primes in jobs of
half a million numbers. These are the seconds that `primes WORKERS 200` took on
25 December 2026, the least of three runs each. The Mac had other work.

| Machine | 1 worker | 2 | 4 | 8 |
| --- | ---: | ---: | ---: | ---: |
| Mac, arm64, 15 processors | 3.52 | 2.10 | 1.28 | 0.75 |
| Linux, x86-64, 4 processors | 0.59 | 0.30 | 0.20 | 0.19 |

Each job starts with a copy of the memory. So a job has to do more work than
that copy takes, or the program gets slower.
