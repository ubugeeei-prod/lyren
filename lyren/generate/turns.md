# Turns of tasks in native code

A task that calls `give_turn`, `pass_time`, an operation of a
[connection](../elaborate/host.md#connections) that waits, or a `run_command`, `take_file`
or `take_text` with `async` in its row, see
[operations of the host](../elaborate/host.md), pauses in the order that the
[evaluator](../interpret/ownership.md#turns-of-tasks) has too. A unit without them has none of what follows, and neither has a function that never pauses.

## Functions that pause

S0 cannot leave a function in its middle. So a function that calls one of them, itself
or through others, may give the status 3 and a frame instead of its value. The frame is
a block of the machine with the variables that the function has bound, the frame of its
callee and the number of the point.

For each point the generator lowers the function once more and keeps what follows the
point. That gives another S0 function, which loads the variables and goes on. The head
of [pauses.lyr](pauses.lyr) shows one, and [resumes.lyr](resumes.lyr) writes them.
`resume` finds the function by the number in the frame. A call that ends a body gives
the frame of its callee on, so a loop of tail calls pauses in constant space.

A long function without a pause goes on in [parts](parts.lyr). One that may pause does
not, since its points name its own variables, so it meets the limit on frame words.

Which functions pause is known once all of them have their types: `settle_pauses`
spreads it from the callees to the callers.

## Tasks that pause

Where a task or the body of a scope may pause, the order of the tasks is known only at
run time. So the tasks of all scopes of that function lie in the machine, and
[tasks.lyr](tasks.lyr) writes the queue that runs them. A `fork` makes a frame that
starts the task. While a task runs, it has the provider that it selected and the handler
around the scope. Unlike any other task, it may take an owner.

If a task fails, each frame that is left goes on with a failure that no `attempt`
catches, in the order of the forks. So it drops what it holds as after any other
failure.

## Children that pause

If a child of a `join`, or the first one of a `race`, may pause, all children lie in the
machine, each like a task with a frame that starts it. [joins.lyr](joins.lyr) writes
`join_run`, which gives every child without a result a turn. If one of them paused, it
gives the status 3 with the block of the children as the frame. So the function that
awaits them has a point there as at any other call, and `resume` runs the next round.
Once the scope is decided, the results become variables, and the children that are left
go on with a failure, as above.

If the first child of a `race` never pauses, it wins before the others start. Then the
race stays a call of that child.

## Tasks that wait for the host

[`pass_time`](../elaborate/host.md) submits a request and pauses. The request is a block
of the machine and the frame of that pause, so scopes, joins and races treat it like any
other. [loops.lyr](loops.lyr) writes the loop:

- A task asks its request at each turn whether it is complete. All requests that are asked in
  one round see the same time and the same completions, so among those the order of the tasks and children
  decides, as chapter 29 says of a [batch](../.x/spec/29-concurrency.md#commitment).
- If nothing moved on in a whole round, every task waits. The loop blocks there and
  nowhere else.
- A task that never goes on gives its request up.

What depends on the system is a driver. Another one takes its place without a change of
the generated code:

| Function | What it does |
| --- | --- |
| `driver_submit` | Reads the clock for a new deadline |
| `driver_command` | Starts the program of a request |
| `driver_file` | Starts to read the file of a request |
| `driver_net` | Starts what a connection is asked for |
| `driver_ready` | Whether a request has its answer, asked at the turn of its task |
| `driver_wait` | Finds the requests that are complete, and blocks first if every task waits |
| `driver_finish` | Gives the answer of a request that is complete |
| `driver_cancel` | Gives up a request, and does not wait for it |

A request keeps in one word what the driver still waits for, and zero once it is
complete. The word is a descriptor or says that the
driver itself takes note of the answer. It knows nothing of programs or files. So a request of another
kind needs a function that submits it and its answer, and no other way to wait.

There are two drivers:

| Driver | Where | How it waits |
| --- | --- | --- |
| [program_loop.lyr](program_loop.lyr) | A program of a user | It sleeps in the system until a descriptor is ready or the monotonic clock reaches the deadline: in `epoll_wait` on Linux, see [queue_process.lyr](../compiler/backends/native/queue_process.lyr), and elsewhere in `poll`, see [poll_process.lyr](../compiler/backends/native/poll_process.lyr) |
| [runtime_events.lyr](runtime_events.lyr) | A test, as in the evaluator | Its clock is a number, which moves to the deadline at once. A program or a file has the answer of the recorded run when it is submitted |

The driver of a program makes its queue for epoll with the first descriptor. If the
system has none or refuses a descriptor, the driver closes the queue and uses `poll` from
then on. It can do so at any time, since the requests themselves name what they wait for.

### Programs beside the tasks

A started program holds one end of a pipe, whose other end is ready when that closes. So
its request is complete once the program has ended, and all that it started and that kept
the descriptor. Its output goes to a file without a name, so it never waits for a reader.
If the request is given up, the program runs on, and nobody reads its output or its
status. A program that does not start completes its request at once with the error.

### Files beside the tasks

A file is always ready for `epoll` and `poll`, even if its octets come from a slow disk.
So on Linux the driver gives the work to the system, which opens and reads the file
through the rings of io_uring, see [program_ring.lyr](program_ring.lyr) and
[ring_process.lyr](../compiler/backends/native/ring_process.lyr). The descriptor of the
rings stands beside those of the programs, so the driver still waits in one place.

The program makes the rings with the first such file. It reads up to eight files at the
same time, each in pieces of 4,096 octets. Without io_uring, and for a ninth file, the
driver reads the file at once, as an operation without `async` does, and the task goes
on at a later turn. So the answer is the same, but the other tasks wait meanwhile. macOS
always does so, and many containers do not allow io_uring, and a Linux before 6.5 has no
rings of this kind. So do not read a pipe with a name this way if another task starts
its writer later: where the driver reads at once, the program would wait forever.

If the request is given up, the driver asks the system to stop and does not wait for it.
The place for the pieces stays taken until the system has answered.

### Connections beside the tasks

A connection does not block the program, see
[socket_process.lyr](../compiler/backends/native/socket_process.lyr). The driver of
[program_net.lyr](program_net.lyr) tries what a request asks for, and waits for the
descriptor as for that of a program if there is nothing yet. Once it is ready, the driver
tries again at the turn of the task, and waits once more if another task was faster. So
two tasks can wait for callers of one port. A given-up request took no caller and no
bytes, and the next task that asks gets them.

Of the tasks of a worker that want a caller of one port, only one waits for the system.
The others stand in line, and the first hands the wait on once it has its caller or is
given up. So a caller wakes one task of each worker, not all of them, and a worker is less
likely to take several callers that come at once.

`epoll` takes a descriptor once, but one task may read a connection while another one
writes to it. So each wait has a copy of the descriptor, which goes with the request.

`tell_peer` writes when it is submitted, since a text can move until later. If there is
no room, its answer is 0 as soon as there is some, and the library writes again.

This way waits alike with `epoll` and `poll`. A driver that hands accept, read and write
to io_uring can take its place, since the requests stay the same.

## Tasks on other workers

`with (scope n) (e)` lets up to `n - 1` tasks of `e` run at the same time as the rest of
the program:

```lyren
let count : u32 -> u32 -> u32 / diverge :=
  | (n : u32) (s : u32) -> match n with
    | 0 -> s
    | _ -> count (n - 1) (s * 31 + n)

let main :=
  | () -> with (scope 3) (
    let left  := fork (future (count 40000000 1));
    let right := fork (future (count 40000000 2));
    let own   := count 1000 3;
    own + left.await + right.await
  )
```

Each such task gets a [thread](../compiler/backends/native/workers.md) with a copy of the
whole memory, so it finds all that it captures where it was, and nobody sees what it
writes. Only its result comes back. [away.lyr](away.lyr) writes the code, and
[program_away.lyr](program_away.lyr) has what depends on the system.

A task starts on its own worker at its first turn, so once the body awaits something. It
does so if

- its scope states a number, and fewer than `n - 1` of its tasks run elsewhere,
- the source writes the future at the fork, as in `fork (future (e))`,
- its effects are at most `async`, `diverge`, `state`, `alloc` and `net`. A `log`, a failure
  or another request to the host would be lost,
- it changes no place that it captures and does not own. It may read them,
- its result is a number, a `fin`, a `bool`, `()`, an enumeration, a text or a product of
  these with at most 32 words,
- it never pauses, or it has [connections](#tasks-with-connections).

Every other task runs on the worker of the scope, as all do without a number. The same
holds if the system has no thread to give, for 16 of them run already, and for a scope
inside a task that has a thread.

The scope waits for the thread like for a [program](#programs-beside-the-tasks): the
thread closes a pipe at its end, whatever ends it. If the scope fails, it waits for the
threads too, and nobody takes their results.

A text is a number that names its place in the memory. One that was there before the thread
began has the same number in both memories. The thread writes the octets of a new one to a
file without a name, which the caller made before, and the caller reads them behind its
own texts. What the task built on its way stays with the thread, so the caller has more
room left than with one worker. If the octets have no room there, the task runs again as
below.

Some tasks cannot end on their worker. One asks an arena around it for room, which counts
what it grants, and another finds a table full and has to say so. Then the worker ends,
and the task runs once more on the worker of the scope, which kept the captures. It does
so in a scope that fails too, so the arena has granted the same as with one worker. Such a
scope asks for one worker less from then on. A worker has fuel of its own. If that ends,
the program ends with status 1.

### Tasks with connections

A task with `net` in its row waits in a loop of its own, with its own `epoll`, `join` and
`race`. So a server answers on as many workers as its scope states, and all of them take
their callers from one port:

```lyren
let serve : tcp.listener -> () / async, net, diverge :=
  | at -> with (scope 4) (
    let first  := fork (future (answer_all at));
    let second := fork (future (answer_all at));
    let third  := fork (future (answer_all at));
    answer_all at;
    first.await;
    second.await;
    third.await
  )
```

What such a task said to another program cannot be said again. So it never runs a second
time, and these rules hold for it alone:

- It stays if it names a [declared arena](../.x/spec/25-placement.md), itself or through
  another function, if it captures a vector or if the scope lies in a `with (alloc r)`. An
  arena around it could count what it asks for only at home.
- If a table of its worker is full, or its texts have no room in the caller, the program
  ends with status 3 and says what is full, as with one worker.
- A scope that gives it up closes a pipe, on which the loop of the worker waits too. The
  task ends at its next turn and drops what it holds. One that computes without a pause
  goes on until then. If the program ends early with a reason of its own, it closes these
  pipes as well. After a trap or without fuel it cannot, and then waits for the tasks.
- One that waits for a time alone, without `net`, stays, since it needs no thread.

### What a thread costs

The copy has its price for each task: about 0.3 milliseconds on a server of 2025, and up to
0.5 more for each MiB that the program has used. With
[`--memory`](program.md) of 256 MiB it takes about 3 milliseconds. That suits a server, whose
tasks start once, and gives each of its workers as much room. So state a number where the tasks compute
for longer than that. If the tasks of a function cannot lie in the machine, for example
since it has too many variables, they all stay, as if the scope had no number.

A program of a test has one worker, and so has the evaluator. So a test sees the order of
the events that the evaluator has.

## What is unsupported

A pause is an unsupported `expression`

- while the function has a local provider or a handler of its own open, since their
  records nest in the machine,
- in the code of a handler,
- in a child of `join` or `race` beside a task, or whose sibling is a `join` or a `race`
  itself,
- in a race of tasks,
- in a task or a child that has a scope of its own with a pause.

An await in an arm, an `attempt` or a handler of a task that no earlier await took is
unsupported too, also where a queue without pauses would have run the task by then.
