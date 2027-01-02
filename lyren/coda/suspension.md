# Futures, handlers and workers in the direct compiler

[Direct compiler](README.md) · [Storage, failures and instances](programs.md) ·
[Coverage](coverage.md)

This proposal uses the [storage design](programs.md) for places, drops,
instances and failures. Program mode already handles [provider scopes](providers.md),
`attempt`, [handlers](links.md), [futures](#futures-without-a-state) that need no state, and
`join`, `race` and [scopes](#tasks-of-a-scope) with [states](#states-on-one-worker). Requests
of the host and the worker policy below are proposed for `next_coda`. The available
[thread operations](#6-workers) depend on the target.

## 1. Two mechanisms

| Mechanism | For | Cost |
| --- | --- | --- |
| A **link**: a place of the function that installs a handler, which requests reach by address | Handlers whose operations come back or never come back | A call for each request |
| A **state**: a value that says where a computation goes on, and what is live there | Futures, tasks, and operations with `async` | A store and a load for each stop |

A handler alone needs no state. If its body had to stop at each request, every function
between the two would be a state, and one that calls itself would have no finite size.

## 2. Handlers

`lsp_parse` leaves [`ANSWERS`, `REQUEST`, `LOST`, `LATER` and `SETTLED`](../elaborate/handlers.md#how-it-works)
in place of handlers and requests, and a clause gives `(s, v)` already. `next_coda` has to
lower these words.

### Links

A [link](links.md) has a number for the code of its clauses, the inputs that the handler
keeps, the link and the provider around it, and what its clauses capture.

- Installing a handler makes a place in the frame, and a word of the request header names
  the innermost one. No function gets an input for it. An input for each operation of a
  row would save the walk, but every type of a function value would then need the
  operations of its row in its key.
- A request walks from there to the nearest link that names the operation, by a `switch`
  over the handlers of the unit, and calls the clause.
- The clause runs under the link and the provider around its own link, and so under the
  handlers around the installation. A function that puts a handler around a call of itself
  has one instance.
- An operation of the host, as one of `io`, looks at the word
  [before the import](links.md#operations-of-the-host).
  Only the operations that some handler of the unit names need that.
- The body of a handler ends in no [tail call](programs.md#calls), since the word goes back
  behind it. A state has to keep the word and to put it in place at each poll.

### What a clause does

| Clause | Lowering |
| --- | --- |
| Ends with `k` | It gives the answer and writes the new inputs into the link. What it owns and does not pass on is dropped before it returns, so before the rest goes on. It can [give turns](links.md#requests-that-wait) before that |
| Never comes back, `LOST` | A tag in the result as for a failure, and an [edge up to the handler](links.md#a-request-that-never-comes-back). The drops on the way run first, under the handlers around them, then the clause |
| Works on behind `k`, `LATER` | It gives the answer first and puts a record in front of the list of the link: the number of the work and the values that it names. At the end `SETTLED` takes the final value through the list, the newest first |

- If the rest leaves the handler, the inputs in the link are dropped, then the list, and no
  work runs. If it is left by a
  clause of the same handler, the edge ends at `ANSWERS`, and the work runs with what that
  clause gives.
- Each `LATER` record reserves a block without asking a provider. Charge the
  attempt even if it fails and the bytes for as long as the record lives.
  This lowering is forbidden under [`no_alloc`](coverage.md#bounds). [Chapter 31](../.x/spec/31-cost.md#depth-and-effects)
  names a full memory `stack_full`, but no checker infers it yet, so the
  [program ends](links.md#work-behind-k) there.
- A clause for an operation of the host with `async`, as `take_file`, answers at once and
  is a call like any other. The function that asks is a state only because the host may
  answer instead.
- An operation *of the program* with `async`, and a `k` that is stored, need a state
  for the body. The checker takes neither. Then a recursive body is refused as in
  section 3, and `k` lives no longer than the function that holds the state.

### Two checks for resumption

Save this unit as `.work/ask.lyr` in a booted checkout. From the root,
run `"$(cat .work/boot-path)" exec .work/ask.lyr`. Replace
`k n` with `k n + 1` in the clause and run it again. The [evaluator](../interpret/README.md)
prints `value 7` and `value 8` respectively. The explicit [dialect](../build/commands.md#dialects)
keeps the workspace's S0 default from selecting the wrong parser.

```lyren
let ask : u32 -> u32 / ask

let give : (() -> u32 / (ask, e)) -> u32 / e :=
  | (ask n k) -> k n
  | x         -> x

let main : () -> u32 :=
  | () -> with give (ask 7)
```

| Clause | Provider requests | Extra records | Required result under `no_alloc` |
| --- | --- | --- | --- |
| `k n` | 0 | 0 | Accept with a fixed frame link |
| `k n + 1` | 0 | 1 | Reject at the dynamic reservation for `LATER` |

These are tests for steps 7 and 8. Program mode lowers the first one without
a block and the second one with one block, as no program can ask for `no_alloc` yet. The [S0 generator](../generate/settled.lyr) uses blocks even for
[links](../generate/requests.lyr). Its slot check alone cannot establish
either bound. For several deferred requests, [EFF.HANDLE.075](../.x/tests/effects/handlers/after.lyr)
also checks that the newest work runs first.

## 3. The state of a computation

The lowering splits a body at each point where it can stop. The *segments* between them
become functions of Coda. It does not jump into the middle of one function, since a loop
with two entries has no form in [WebAssembly](../../coda/graph/README.md).

```text
start(s, links) -> as poll                        the first poll
poll(s)    -> pending | ready value | failure     looks at the number in s
segment(s) -> the same                            one for each point
drop(s)                                           one for each type of state
```

`s` is the address of the state. A segment that goes on without a stop calls the next one
with `tail`, so a loop with an `await` in it runs in one frame.

| Question | Rule |
| --- | --- |
| What lies in the state? | Every value and place that is live over a point, a loan, a link or a temporary for cleanup included. The rest stays in registers or in the frame of its segment |
| How large is it? | The number, and the largest set over all points. Two places share bytes if no point has both alive, with the loans and drops that wait for them |
| A child that is awaited | Lies in the state by value, in the bytes of its point. The same holds for a call of a function with `async` in its row |
| A child in tail position | Replaces the state if nothing is left to drop, and if no loan, link, provider or registration leads into it |
| A state that would hold itself | Has no finite size and is refused. [#3582](https://github.com/lyren-lang/lyren/issues/3582) decided that the checker refuses it. A [call that is awaited where it stands](../elaborate/recursion.md#states-that-hold-themselves) is refused, a future with a name is let through ([#10069](https://github.com/lyren-lang/lyren/issues/10069)) |
| A future from one of several places | The type does not say which. It is a tag and the columns or bytes of the largest, like a [function](programs.md#6-instances) |
| Making a future | Evaluates and stores the captures, and the number 0. No code of the body runs |
| Which handlers and provider answer | Those around the `await`, not those where the future was made. The first poll gets their links and stores them in the state. A task gets those around its scope |
| Moving a future | A copy of its bytes until the first poll. A polled one stays where it is. Only `await`, a scope or a combinator polls, and each has put it into its last place before |
| `x.await` for another type | `into_future x` once, by the evidence of the type, then the same. What it gives has to be a future |
| Dropping it | Looks at the number and drops what is live there, the last acquired first. For the number 0 these are the captures |
| A result that lies in memory | The poll gets the address for it, as in a [call](programs.md#calls) |

A failure in a segment is an ordinary failure edge and ends the state. While a segment
runs, the number says *running*. The checker rejects a second poll, so a program cannot
see that number, and the tests look for it.

`main` with `async` has its state in the frame of the start code, which polls it in a
loop and waits for the host if nothing is ready.

### Futures without a state

A [wait for a time](#waits-for-a-time) then only sleeps. In a program without a scope that awaits no `join`
and no `race`, no task runs beside another one, and nothing can happen between a stop and the
next poll. Such a program needs no state. [futures.lyr](futures.lyr) rewrites the tree and the types before the
lowering, and [future_programs.txt](../../tests/compiler/coda/next/future_programs.txt)
compares the results with the evaluator:

| Form | Becomes |
| --- | --- |
| `future e` | A [function without inputs](programs.md#6-instances), made without running `e` |
| `future t` with a row | The type `() -> t` with that row |
| `x.await` | A call of `x`, so it finds the handlers and the provider around the `await` |
| `(future e).await` | `e` in its place, which may own what it names and fail. In a unit with a destructor, one that uses up an owner from around it stays a call. The owners that it leaves then end with it, not with the function |
| `give_turn ()` | Nothing, as no task waits for its turn |

The compiler adds a shared node for `()` on first use. A program without a
future can fill the last slot in the syntax tree and still compile, as in
the [JSPI test](../../tests/compiler/wasm/poll/jspi.test.mjs).

A future keeps the [ownership rules for functions](programs.md#functions-that-own).
Dropping it unpolled drops its moved captures. Borrowed places must outlive it.
A future that can fail is a [value that can fail](programs.md#values-that-can-fail),
also as a task or a child.

### States on one worker

If a program awaits a `join` or a `race`, every function with `async` in its row can stop.
[stops.lyr](stops.lyr) cuts it once its blocks are written, so the lowering itself knows no
points:

- Such a function has one more failure, the cancellation, which no source can name and no
  `attempt` takes. So a call of it goes through the edge that a failure takes, and a
  cancellation at a point drops what is live there. The number 255 in place of that of a
  failure says that the function has stopped.
- Its last input is the address of its state: the number of the point, its frame, what
  lives over the point, and behind them the state of the function that it waits for. A
  [byte for each value and block](stop_values.lyr) says what lives.
- It first [copies](stop_calls.lyr) an array that it gets from the frame of its caller.
- Each block behind a call that can stop becomes a [function](stop_code.lyr), and so does
  one that two of these reach. One of them goes to the next by a tail call, so a loop with
  an `await` runs in one frame. A function that calls itself at its end
  [stays whole](#loops-that-seldom-wait) besides.
- To poll again is one more function for each one that can stop, with a `switch` over the
  number of the point. It takes 1 to cancel. One that can end in a tail call of another
  answers for the points of that one too.
- The [size](stop_sizes.lyr) of a state is known when all functions are written. So code
  that places one state behind another asks a function without inputs for it, which
  `optimize` puts in place. A state that would hold itself is refused, mostly by the
  [checker](../elaborate/recursion.md#states-that-hold-themselves).

[turns.lyr](turns.lyr) keeps a word for each child, then its handlers, its provider and its
result. Room for what lies in memory follows, for a task of a scope, too. Each turn polls the
children that are not done in the order of the product. Then the function gives its own turn, so
one round of a group is one turn of who waits for it. What is left of the children after a
failure, a result of `race` or a cancellation goes in their order: one that waits is cancelled,
the result of one that is done is dropped, and one that never began drops what it took along.

[turn_owners.lyr](turn_owners.lyr) finds what a child takes along: an owner that it uses up.
Any other owner is only lent. The child then has its words, but no entry to drop them, or
the address of the place if it writes there. Code that would take them is refused. A child
with a name is a function value, which has its owners [in it](programs.md#who-owns) and is dropped as a whole.
The capture moves when the child is made. The drop stack protects it like any other product element while the other children are made. A failure then cleans up the
[initialized prefix](../.x/spec/29-concurrency.md#inputs-and-effects) in reverse order
(see `task_partial`). Once all children are ready, the group takes over cleanup.

A group that nothing awaits at once is a future: [futures.lyr](futures.lyr) writes
`join (…)` as `future ((join (…)).await)`. So a group inside a group has a state of its own,
and one with a name begins at its `await`. If a call makes a child, bind the
children from left to right before building the group. Only polling waits
for the await. A failed initializer drops the previous children in reverse
order. An unused group still makes all its children. A future that a child
names moves into the group, which ends what it holds, as in `capture_grouped`
of [the captures](../../tests/compiler/coda/next/capture_turns.txt). See `future_joined`,
`future_partial_join` and `future_unpolled_join` in
[the future programs](../../tests/compiler/coda/next/future_programs.txt).

A final `let t := future e` followed immediately by `t.await` has the
same lifetime as `(future e).await`. Check the binding of the receiver
before joining the steps. This preserves a tail call in `e`, including
a recursive transition with no outstanding cleanup. A state with a
pending addition still needs room for the state it awaits.

When a child fails, [its parent](turns.lyr) cancels unfinished siblings
before propagating the failure. A `defer` in the child can carry several
failure types together. [Re-raise the selected failure](effects.lyr) so
that a parent can catch each type separately. See
[`task_split_failures`](../../tests/compiler/coda/next/task_programs.txt)
and [two dials in rounds](../../tests/compiler/wasm/command/round_pair.lyr).

[`defer`](../elaborate/cleanups.lyr) runs its work on the way of a cancellation too. There
its turns do not give way, as in the evaluator, so nobody polls a child again that it
cancelled. A cancellation at a turn of the work waits in the frame until the work is
through, see [stop_works.lyr](stop_works.lyr). The work of a `defer` inside such a work
waits with it, and a wait for a time there [sleeps](clocks.lyr) on as if nobody had cancelled it.
[task_programs.txt](../../tests/compiler/coda/next/task_programs.txt) compares the order of
turns, drops and cleanups with the evaluator.

If the work of a cancelled child fails, [two words](lost_works.lyr) of the request header keep
the first such failure, and the child still tells that it was cancelled.
The low five bits identify the type. Zero means no error, 1 and 2 stand
for bool and u32, and 3 through 31 name distinct owner types. The compiler
registers these types before lowering any caller. Names with the same
representation stay distinct. The second word holds a `bool`, a `u32`, a
box, a string or a nominal owner of one word. An owner made with `new` over a
tuple of such words, up to 64 bytes, lies in a place of the module instead, and
only one can be there at a time. See the
[mixed cleanup programs](../../tests/compiler/coda/next/owned_cleanup_programs.txt).

Cancellation bypasses attempts. On the way
out it discards a matching failure at an explicit attempt and continues
to unwind. The attempts introduced by `defer` only transport results.
An attempt in the cleanup itself returns to that cleanup as usual.
If the outermost attempt returns a scalar owner to the program wrapper,
[the result drop](programs.md#destructors) runs after the cancelled
children finish and before the wrapper displays the active arm.

After each child finishes, the upper bits record its scope or a reserved
index for a local future. No later sibling can take that failure. A
cancelled nested group removes its own index on the way out so the
surrounding child can still handle the failure. See
[`scope_failing_defer`](../../tests/compiler/coda/next/scope_programs.txt)
and [chapter 29](../.x/spec/29-concurrency.md#closing-and-publication).

After all siblings finish, a `race` drops its withheld result for the
first escaping failure. A local failure reaches the nearest matching
attempt. A task failure cancels the body up to the owning scope, which
publishes the saved value. See
[`scope_cleanup_handler`](../../tests/compiler/coda/next/scope_programs.txt)
for both orders. A group that already failed keeps its own failure.
A cancelled cleanup transfers its result out of the binding that would
otherwise drop it. A matching attempt drops the error once. While draining
after an earlier failure, the occupied slot makes each later cleanup drop
its own error. A task that escapes transfers ownership to the scope.
[Suite 75](../../tests/compiler/coda/next/owned_cleanup_programs.txt) checks
the order of these drops before and after optimization. Wider errors
still need the generator.

#### Loops that seldom wait

If each block behind a call left its function, a loop around such a call would be two
functions that call each other, and no pass of Coda would see a loop. So a function that
calls itself at its end [keeps all of its blocks](stop_loops.lyr). Behind a call that has
not stopped it goes on in its own frame. Only if the call has stopped does it store its
state and leave. A later poll takes the parts for the rest of that turn, and their last
call enters the whole function again.

- The states, the numbers of the points, the order of the turns, cancellation, drops and
  the work of `defer` are the same, since only the way without a stop is another one.
- No jump goes into the middle of a function.
- The blocks stand there twice. But each part has one caller less, so `optimize` mostly
  puts it in place. 21 of 266 programs of the tests with futures have other code on
  x86-64, 430,104 instead of 464,488 bytes in sum. Four are larger, by up to 1,984 bytes.
- A function without such a call stays in parts, since it has no loop to win.

In the program of [#10960](https://github.com/lyren-lang/lyren/issues/10960) three loops
wait in each eighth or sixteenth turn. They take 3.541 instead of 4.391 billion
instructions on x86-64, and read the length of the vec once.

### Tasks of a scope

For a [WASI command](command.md), a scope whose whole body immediately awaits
its only child can run that child in place. [The scan](stops.lyr) must keep
looking for another scope or a group that needs states, even inside that
child. See [the single child](../../tests/compiler/wasm/commands/local.lyr),
[the worker count](../../tests/compiler/wasm/commands/numbered.lyr) and
`join_in_only_child` in [the command tests](../../tests/compiler/coda/next/command_programs.txt).

The body of [`with scope`](scopes.lyr) runs in its place, so it may use all that the function
has. The record of the scope and the place of each `spawn` in its text lie in the frame of
the function. The states of the tasks lie behind all that the body can call, one behind the
other in the order of the spawns.

- Each point in the body where the function would stop first calls a
  [function of the scope](scope_turns.lyr), which gives the tasks that wait one turn each, in
  the order of a queue. If the task that the body awaits has its result then, the body goes
  on at once. A failure of a task is kept, and cancels the point. The awaited task
  belongs to the wait from its beginning, so a cancelled wait drops the result that the
  task may have, before all else that the body holds
  ([`cleanup_await`](../../tests/compiler/coda/next/owned_cleanup_programs.txt)).
- So a failure passes each `attempt` in the body, as any cancellation does, and drops what
  the body has. The end of the scope takes it and goes on with that failure.
- The scope is an entry of the [list of drops](programs.md#5-drops). Whichever way leaves
  the body closes its tasks in the order of the spawns. The value of the body waits until
  no task does.
- In a function without `async` in its row a scope has no task and is only its body.
- Of two scopes in one function the inner one gives the turns, unless the body awaits a task
  of the other one. If the inner one is that of a call which is
  [lowered in its place](inlined.lyr), the scope around the call has a turn behind it, as
  for any other call that waits
  ([`scope_of_caller_nested`](../../tests/compiler/coda/next/scope_programs.txt)).

A task is the address of its place, and whoever has it owns the result. If the task is dropped
before it is through, a mark tells its scope to drop the result then.

A task is a child of a [group](group_tasks.lyr) too, in its own place. A `join` of tasks
alone waits for one after the other. In a mixed one the first task that is not done gives
all tasks of the scope a turn. A `race` looks for one that is done and otherwise polls its
own ones only. So does a join whose tasks are of two scopes, and a group that is a child of
another. The turn that ends such a round gives the tasks none. A group that has
[a name or a `match` around it](named_groups.lyr) is a future that waits for its tasks. If it
is a [child that never began](lost_groups.lyr), its tasks are cancelled as its own children.

In a loop, `(spawn f).await` can reuse a place. After making `f`, save the current tail of
the list and the address for the next state. The child stays linked during the wait, so
failure and cancellation close it with its siblings. On success the queue has already removed
the child. Restore the tail and the address and take the result before the next turn. So does
a final binding immediately followed by `next t.await`. See `future_repeated_task`.

[scope_loops.lyr](scope_loops.lyr) does the same for a task with a name that each turn ends.
An arm without `next` runs once, so what it spawns can stay. Refuse any other repeated spawn, and one outside the text of a scope.
[scope_programs.txt](../../tests/compiler/coda/next/scope_programs.txt) has the turns and
the ways out.

### Waits for a time

A program waits for the times of [`pass_time`](../std/process.md) in
[one place](clocks.lyr), between two polls of `main`:

- The clock is read there once, so all tasks of a round see the same time. A task that waits
  gives its turn until the reading reaches its deadline.
- In each round it also lowers a word to that deadline. A `give_turn` and a child or a task
  that is through set the word to 0. If it is larger behind the round, no task can go on, and
  the program sleeps until then in `ppoll`, or `poll` on macOS.
- A deadline counts from a reading of its own. Two equal spans that begin in the same round
  can therefore end in different ones. The evaluator, whose clock is a number, has a tie there.
- With no task beside it, the wait sleeps in its place.

A time limit is a `race` of the work with such a wait. It stops the work only where that
waits. Work without a wait goes on to its end in its first turn, and if it stands first the
timer never starts, which `lyr check` [says](../elaborate/effects.md#race-arms-that-never-start).
[time_programs.txt](../../tests/compiler/coda/next/time_programs.txt) compares both with the
evaluator. A command does [the same](command.md#rounds) for what its shorter forms leave.

### Waits for a connection

Linux [TCP](../std/tcp.md) uses [nonblocking calls](net_rt.lyr).
A [wait](net_waits.lyr) records a descriptor and events, yields and retries
on readiness. Between polls of `main`, `ppoll` checks all rows, sleeping until
readiness or the first deadline only if nothing moved. Two alternating tables
keep 128 results each. Without a row the task retries one millisecond later.
If a round has more rows than the process may have files, the system refuses the table.
Each row is then asked for alone, behind a millisecond in a round that may sleep.

Only the task can accept a caller. Cancellation leaves it for the next
`take_peer` and closes unfinished outgoing connections. A lone task waits in place.
[Lookups](host.md#the-addresses-of-a-name) wait so too. macOS needs the generator.

### Ends of a line

On Linux and macOS, [lines](lines.md) carry bytes or whole texts on one thread.
A wait gives its turn without putting the end in a descriptor row. Tasks on other
threads never have an end, as they [ask no host](#what-still-stays-with-the-parent).

### Waits for a program

A program for Linux starts others with [system calls](programs_rt.lyr), and `run_command`
with `async` [waits](programs.lyr) for them like for a connection:

- The words are checked and the files opened first. Then the program forks, and its
  [copy](program_children.lyr) becomes the other one. A pipe that closes at `execve` has the
  error if that fails, so no status is taken for one.
- `execve` wants addresses of the machine. `mremap` of the first page
  [gives](hosts.md#1-the-address-of-flat-memory) that of flat memory, and the import states
  that it reads all of the memory.
- The other program and all that it starts hold a pipe, whose end wakes the task. Its output
  goes to a file without a name, as errors that are taken do, which the task reads then.
- If the task is given up, the program is killed and waited for if its command says so.
- The variables of this program come from `/proc/self/environ`.

`run_program` and `run_command` without `async` wait in their place, and so do all without
a task beside them. A read of a file that names `async` takes
[a piece in each turn](files.md#beside-other-tasks).

### Replays

On one worker the clock is all that a program with tasks learns from outside of itself while
it decides which one goes on. A `W` behind the `PE` or `PM` of the request makes a program
that writes the list of its [decisions](replays.lyr) to its error output, and a `G` makes one
that gets such a list as its input. An ordinary build has neither.

| Kind | Entry of 16 bytes: kind, position in the source, value |
| --- | --- |
| 1 | A reading of the clock in nanoseconds |
| 2, 3 | The result of a task is there, or the task is gone. The value is its place in the memory, which is the same in both programs |
| 4 | A task that waits gets a cancellation |

The replay takes each reading from the list and never sleeps. It ends with a trap at an entry
that is not its own or if one is missing, so a replay that ends well gives the same list. It
does not look for entries behind its last one. Such a build takes no input of its own:
`pour_input` is refused, and so are connections, also at the end of a `with defer`, and other
programs. What else comes from the system, such as files and random bytes, is not in the list.
Neither build has the table of a round, so a task reads a file as a whole behind one turn.

## 4. Scopes and cancellation

### Wakes

Every child of a scope has a word that is 1 if it has to be polled, and the address of the
word of its parent. It starts with 1.

- A wake sets the word of the child, then that of each parent up to the task. If a word is
  1 already, it goes on all the same, since another wake may not have got further yet.
- Only who changes the word of the task itself from 0 to 1 puts it on the list of its
  worker, or sends that worker a message. So a task is there once. It leaves the list
  before its word becomes 0, and before its state ends.
- A poll sets its own word to 0 before it looks at anything.
- A scope that has polled its children looks at the reports once more. If they decide, it
  does so in the same poll. If a child's word is 1 again, the scope wakes itself by the
  whole way up. Its own word alone would reach nobody.
- A registration lies in the state of who waits, with the address of that child. It needs
  no request. Who waits registers, looks at the condition again, and only then answers
  `pending`.
- A registration is taken off and used under the lock of what it is registered with. So
  after a waiter has taken its own back, no wake can still write into the state. It takes
  that lock before it leaves the point also if a wake has already come.

### A turn

[Chapter 29](../.x/spec/29-concurrency.md#transition-at-a-poll-boundary) gives the order:

1. Take one snapshot: the reports, the cancellation from the parent, and one reading of
   the clock if there is a deadline.
2. Decide by the table of the chapter.
3. If nothing is decided, poll each child whose word was 1 at the snapshot, in the order
   of the positions, and at most once. **Stop as soon as a report decides the scope.**
   `race (future (log "a"; 1), future (log "b"; 2))` never starts the second child.

`join` and `race` have a fixed number of children, so the positions are numbers in the
code. For `with scope (e)` the body e is one more child, whose value is that of the
scope. A failure of e or of a task ends the scope.

A `fork` stands in the text of its scope and runs at most once for each entry of it. So
each one has a fixed place in the state of the scope, and the scope needs no request. A
`fork` elsewhere is refused. A helper that
[spawns into the scope of its caller](../elaborate/recursion.md#tasks-for-the-scope-of-a-caller)
is no function of the module. [inlined.lyr](inlined.lyr) lowers its body at each call,
which gives every call its own places. What `fork` gives is the
address of that place. `job.await` waits for its report and moves the value out. If the
handle is dropped, the task still runs, and the scope waits for it. Its result is dropped
at once, or as soon as it is reported, as the
[evaluator](../interpret/ownership.md) does.

### Closing

After the decision the scope is in the state *finishing*:

1. It admits nothing more and sets the cancellation of every child that runs, before it
   waits for one.
2. A child that has not begun is dropped by the worker that would run it, which reports
   that. One that waits
   goes on with a cancellation at its point. That is a failure edge that no `attempt`
   takes, so its drops run as for any failure.
3. **A cleanup is masked against what comes from outside of it**, whether a cancellation, a
   failure or the normal end led there. A cancellation or a deadline from there is kept
   and seen behind the cleanup. The child is polled until it is through. A scope that the
   cleanup opens itself cancels its own children as usual, or a `race` with a time limit
   would wait for its loser.
4. The report that was chosen is held. Every other success is dropped once. Other failures
   are kept in their slots until the result goes out, and then dropped, so that the
   [history](../.x/spec/29-concurrency.md#bounded-reporting) can name them. An escaping
   cleanup failure takes the place of a success that was chosen.
5. The result goes to the parent when all children are through and no registration or
   request is left.

An asynchronous `defer` is a duty from its registration on. A synchronous drop of a state
that holds one, also by way of `k`, is refused.

## 5. Requests of the host

An operation without `async` is a call of an import at its place, see the
[coverage](coverage.md#operations-of-the-host). One with `async` is a request, which lies
in the state of who waits, with its buffers:

- It is accepted once and completes once, also after a cancellation. The cancellation
  only asks. If the completion says success all the same, what it brought is given back,
  as a file that opened too late is closed. The driver of the generator does
  [not wait](../generate/turns.md#tasks-that-wait-for-the-host) for that, so it is no
  model here.
- Bytes that a cancelled read took go into the buffer of the reader, and the next read
  gives them first. A reader without a buffer is refused.
- The loop waits in one place for completions, messages and the earliest deadline. One
  wait and one reading of the clock give one batch.

Imports of system calls take a range of flat memory. That is enough for `read`, `write`,
sockets, `epoll` and the clock. A structure with addresses in it, as `execve` wants, gets
them by the [base](hosts.md#1-the-address-of-flat-memory). A program runs beside the tasks
by `fork` and `execve`, and its end is seen at a pipe, as in the generator.

**Files.** io_uring could take a request for a file, and its rings can lie in flat memory, as
the [older backend](../compiler/backends/native/ring_process.lyr) has them. But the kernel
writes there after the call has returned, which the reach `"args"` rules out.
The reach `!memory` allows it since [#3599](https://github.com/lyren-lang/lyren/issues/3599) was decided. Until the lowering uses it:

- A read with `async` opens its path without a wait (`O_NONBLOCK`) and waits in the same
  `ppoll` or `poll` as the connections before [each piece](files.md#beside-other-tasks). So a
  pipe, which can wait for a peer in the same worker, never blocks the others. A component
  of WASI waits so for the stream of any file, and Preview 1 only takes turns.
- A regular file is always ready there. One piece of it is read at once, and the other tasks
  wait meanwhile, which [rule 5](../.x/spec/29-concurrency.md#host-requests) allows where a
  target can only block. In a program with workers it still comes as a whole.
- Nothing writes with `async` yet. If nobody reads a pipe, opening it for writing would give
  an error at once, and the request would try again at a timer.

**A host that owns the loop.** There the program has no loop of its own. An export takes one
batch, runs a [turn](#a-turn) for each task that is ready, and returns with the next
deadline. The states lie in flat memory between the calls. That is the same code without the
wait.

## 6. Workers

Coda's [thread operations](../../coda/graph/threads.md) include `spawn` and
`join`. The verifier, interpreter and passes also know the Wire v2 forms
`wait` and `wake`. Programs on aarch64 macOS can start and join threads but
cannot yet wait or wake this way. The [workers on x86-64 Linux](../../coda/graph/threads.md#workers)
use separate imports. [Atomic operations](../../coda/graph/atomics.md) are
available on all processors except Cortex-M3.

A program for Linux on x86-64 runs tasks on other threads if one of its scopes has a
worker count other than 1. [workers.lyr](workers.lyr) decides it before the lowering.
Everywhere else each scope has one worker, which chapter 29 permits for any n. Then
`lyr build` [says so](../cli/scopes.lyr): aarch64 Linux has no thread operations yet, aarch64
macOS cannot `wait`, and WebAssembly has [other workers](../generate/turns.md#tasks-on-other-workers)
with `--wasm-poll`. A memory that the build states changes nothing about the threads, except
that a small one has fewer. Above 4 GiB they are the same.

The scope
stays with its parent. That thread alone takes failures and closes tasks. A worker takes a
task, gives it all its turns and reports its end.

| Subject | Rule |
| --- | --- |
| Which programs have workers | None with a [replay](#replays), a constant that a loan fills or that is a provider, or a cleanup that can fail beside other tasks |
| Modules built apart | [As in a joined program](split/README.md#tasks), but tasks that log stay with the parent |
| Which tasks leave | Those that compute and stop: their effects are at most `fail`, `diverge`, `alloc`, `sync`, `async` and [`log`](#logs). They may wait for a time, but ask no provider around the scope, and the loop around the `spawn` does not wait for them at once |
| How many threads | n - 1 for each scope and seven for the program. With a stated memory their frames take half of it at most, so 128 MiB have four and 256 MiB all seven. A scope calls one when it offers a task, and starts it if it never ran. If all are in use or the start fails, the parent runs the tasks |
| Number of a thread | Bits 3 to 5 of `room`. The sizes of all frames are multiples of 64, and a worker takes `128 - 8 * j` bytes first, so no function has a further input |
| Frames | `base + room + j * 16 MiB`. A program whose room is larger than that starts no thread |
| Header of requests | One for each thread, 1 KiB apart, or 2 KiB with [more than 4 GiB](coverage.md#memory-above-4-gib). It has the own free lists, provider and links |
| Request for memory | A block from the own list, then from the one cursor, moved with `atomic_cas` and compared with the end first |
| Drop | To the own list, whoever took the block |
| Lists of a worker that stops | Go in front of the parent's, which waits until the thread is through first |
| A value that crosses | Its bytes, as at every move. The blocks behind it stay where they are, and addresses stay true |
| Counts of `arc` | [Atomic](programs.md#counted-owners). Those of `rc` never cross |

### How a task is handed over

The [record of a scope](scopes.lyr) has two counts, one of offers and one of reports. In
front of each task lies its *claim*: 0 if nobody has it, 1 for a worker, 2 for a result, 3
for the parent, 4 once a worker has cancelled it, 6 if the parent asks for that, and 8 or
more for a failure. See [worker_turns.lyr](worker_turns.lyr) and
[worker_runs.lyr](worker_runs.lyr).

| Who | Steps |
| --- | --- |
| The parent offers | Put the task behind the last one of the list (`release`), add 1 to the offers, wake one |
| A worker looks | Read the offers, then the word that stops it, then the next link. Without a task, `wait` as long as the offers have that number |
| Either takes | `atomic_cas` of the claim from 0. The loser goes on |
| A task stops | It goes behind the others in the list of its worker. Before each turn the worker looks for a new task |
| A worker reports | Store the result, then the claim (`release`), add 1 to the reports, wake the parent |
| The parent looks at its turn | Read the reports, then the claim. It runs what nobody has, and takes what is there |
| The parent sleeps | If a round found each task with a worker, `wait` as long as the reports have the number from before the first look |
| The scope ends | Set the word that stops workers, so that they take no other task. Close the tasks in the order in which they were made. Then add 1 to the offers, wake all, and take back the call of each. A task that nobody took drops its captures |
| The parent closes a task that a worker has | If it can stop, change the claim from 1 to 6. Then wait for a report. The worker sees the 6 before the next turn, cancels the task and answers with 4 |

Each side reads the count before it looks, and the other one changes it behind its write.
`wait` compares the count once more under the lock of the system. So a wake between the
look and the sleep is not lost, and no step needs `seq_cst`.

A thread outlives its scope and sleeps until the next one calls it. A word in the header of
`main` tells how it stands. No scope starts one that is there already, and the end of `main`
joins them all.

| Word | Who changes it |
| --- | --- |
| 0, the thread sleeps | A scope writes its record and its index, then 1 (`release`), and wakes the thread |
| 1, called | The thread, with `atomic_cas` to 2. The end of the scope, with `atomic_cas` to 0: it does not wait for a thread that has not come yet |
| 2, at work | The thread writes 0 once it has read the scope for the last time, and wakes the parent, which waits for that |
| 3, `main` has its value | The thread ends |

A program that [waits for a time](#waits-for-a-time) has rounds on each thread, with their
own reading of the clock and their own time to wake up in the header. `main` sleeps at the
end of its round as before, and a worker in `wait` on the offers. Neither can be told of
everything: `main` waits for a time or a descriptor and not for a report, and a worker is not
woken if the parent asks for the end of a task. So both sleep for 1 ms at most while a worker
has a task, and then look at the claims again.

In the others only the scope around everything in `main` sleeps without a limit. One inside of others
sleeps 1 ms at most, since a task of an outer scope may have its turn. A parent does not
sleep beside a task that stays.

A task that has begun [stays on its worker](../.x/spec/29-concurrency.md#workers), so the
choice of its thread is the first `atomic_cas`. A thread without a task that has stopped
takes the next one. The others take as many as their part of those that have not ended,
since the start of a thread takes longer than many turns. A thread may have no time for its
part. So behind 64 turns, counted once all workers have begun, any other thread takes a task
that is still there. A worker with tasks sleeps only until a time.
A scope in a task of a worker starts no threads.

A task is never stopped in the middle. The end of a scope waits for it, as it waits for one
of its own. Which of two failures is first depends on the threads, and so does the order of
the changes that tasks make to an atomic cell. A test compares with the evaluator only what
every permitted order has in common.

### Logs

[Chapter 29](../.x/spec/29-concurrency.md#what-tasks-share-with-their-surroundings) keeps the
entries of a turn together, for any number of workers. So each thread, also that of `main`,
[collects](worker_logs.lyr) what it logs in 1 KiB of its own. It writes that

- at the end of each turn of a task, and before `main` gives one,
- before an atomic operation, a request or the end of a lock, and the end of a handle of an
  `arc`, since another task may observe these, and
- before `main` ends, fails or finds the call stack full.

Who writes takes the output with an `atomic_cas` and gives it back behind the last byte. A turn
that logs more than 1 KiB keeps the output from there to its end, or to the next of the places
above. So does one that offers a task, or the task could write before the turn has ended in
which `spawn` stands. And so does one with a `debug`, or a thread that ends the program with a
line such as `Not completed: the text space is full`: all threads share the bytes that wait for
the error output, and only the thread with the output uses them. All waits of a program with
workers lie behind one of them. So no thread waits while it has the output, and the others wait
at most for what a turn computes.

A trap inside of a turn loses the entries of this turn. The checker leaves no division or
index that could trap, so that is a fault of the compiler.

Only a unit in which some function logs has the code, about 650 bytes of its module. In two
cases its tasks that log stay with the parent as before, and the others leave:

- The unit asks the host for more than the time, or calls a function of C. Its output would
  need a place among the entries that wait.
- The unit has [channels](channels.md). Their operations wait inside of their steps.

[worker_logs.txt](../../tests/compiler/coda/next/worker_logs.txt) states the turns of its
programs and no order of them. In `worker_log_signals` two tasks wait for each other without
a turn, so it ends only if each has a thread.

### What still stays with the parent

| Tasks | What they need |
| --- | --- |
| Those that ask the host, and those that log in a unit that does | A place for the requests among the [collected entries](#logs) |
| Those that log beside channels | The same before each step of a channel |
| Those under a handler or `with (alloc r)` of the scope | Links and counts of arenas that two threads can change |
| Those that reach the provider of the program | A provider that is `sync`, and the same rule for its calls |

### Locks

`mutex` and `rw_lock` are code over [atomic forms](../../coda/graph/atomics.md). A lock is a
[cell](locks.lyr) of a word and its contents, and a guard is the address of that cell. The
[word](lock_calls.lyr) has a bit for each thread that holds the lock, and one each for a
guard that is alone, for *dirty*, for a poisoned lock and for threads that sleep. The first
write sets *dirty*. A failure that takes a guard with it then poisons the lock
([recovery](../.x/spec/29-concurrency.md#recovery)).

- Who asks takes the lock with one `atomic_cas`. Who finds its own bit has a guard in the
  same call, as no guard lives over a point: this is `reentrant`.
- Who waits sets the bit of the sleepers and sleeps on the word. The end of a guard takes
  both bits away in one step. It wakes all, since there may be readers.
- The wait keeps its thread. It ends, as who has a lock never sleeps before giving it back.
  [Channels](channels.md#between-threads) have no such bound, so their waits give turns.
- A last call behind a guard comes back. A program without workers uses no atomics.

## 7. Time limits, repetition and reports

These are library code over scopes, but the lowering has to give them what they need.

| Subject | Design |
| --- | --- |
| Time limit | A scope has a deadline word. A limit outside of a repetition is one deadline for all attempts, and one inside is set anew for each |
| Pause between attempts | A request to the clock like any other, in the state of the loop. A limit around the repetition covers it, too |
| Failure of a time limit | An ordinary failure of the scope. Inside of an attempt it is one that the policy of the repetition sees. The limit around all of them ends the loop |
| `retry n` | A loop that calls the function for the computation once for each attempt, since a future runs once. The count has the first attempt in it. A cancellation of the parent, a poisoned lock and a failed rollback end the loop. The cleanup of an attempt is through before the next one |
| History | Storage of the caller for N entries, 16 if it says nothing. The scope has a loan of it, so N can be an input: number, number of the parent, position, kind. The first N − 1 entries stay, and the last one is written over. A count of what was left out has 64 bits, stops at its largest value and then sets a flag |
| N = 0 | No entry is stored, but the count and its flag stay. A scope whose history nobody can read has neither |
| All failures wanted | They are typed results and no history. The slots of the children hold them, so the space is known before the scope begins |
| Record for a replay | A second build of the unit, with a call at each place where a scope decides: members of the batch, the clock, signals, reports, cleanups and what became of each value. It goes to a sink that the test supplies. The other build reads the same list in place of the clock and the host. [Done](#replays) for the clock |
| Locks across a stop | The checker rejects a guard that lives over a point. The lowering refuses the unit if it finds one in a state |

## 8. Order of work

Behind step 6 of the [other list](programs.md#9-order-of-work). The generator runs most of
these on x86-64 Linux, so its suites say what to expect. A name in "State" is a row of
[program_refusals.txt](../../tests/compiler/coda/next/program_refusals.txt).

| Step | Adds | Done when | State |
| --- | --- | --- | --- |
| 7 | [Links](links.md), `with (alloc r)`, `LOST` | The [requests](../.x/tests/effects/handlers/requests.lyr) agree with the evaluator. A function that puts a handler around itself has one instance | Done |
| 8 | [`LATER`](links.md#work-behind-k) | A recursion that asks at each level gives the value of the evaluator, and each record goes back, also after a failure | Done |
| 9 | [States](#states-on-one-worker), `await` | A loop with an `await` runs 10 million times in one frame. A drop at each point gives back every block | Done. A state that holds itself is refused (`task_recursion`, [#3582](https://github.com/lyren-lang/lyren/issues/3582)) |
| 10 | `join`, `race`, scopes on one worker, cancellation at `give_turn` | The timelines of [chapter 29](../.x/tests/concurrency.jsonl) without the host. A loser that was not started writes nothing | Done. Refused: overlapping submissions at one site (`scope_repeated_spawn`), `task_hidden` |
| 10b | Time limits, repetition, history and [replays](#replays) | The rest of those timelines. A run gives the same list as its replay | Done, the first three as [programs](../../tests/compiler/coda/next/time_programs.txt) in the language. |
| 11 | Requests of the host: the clock, sockets, files and [programs](#waits-for-a-program) | A task turns beside a connection that waits. A late success is given back | Done on Linux x86-64. macOS has the clock and [local lines](lines.md) ([`net_on_macos`](../../tests/compiler/coda/next/net_refusals.txt), [`reads_and_runs_macos`](../../tests/compiler/coda/next/read_macos_refusals.txt)). On Linux a [name](host.md#the-addresses-of-a-name) is looked up as well |
| 12 | Workers on supported targets | A test in which each step of the wake and sleep protocols is held up once. Every block is on one list at the end | Done on Linux x86-64 for tasks that [compute, stop and wait for a time](#how-a-task-is-handed-over) or for a [lock](#locks) or a [channel](channels.md), see [the test](../../tests/compiler/coda/next/workers.lyr). The others [stay with the parent](#what-still-stays-with-the-parent) |

## 9. What stays open

| Subject | State |
| --- | --- |
| Recursive `async` functions, `spawn` in a helper | Decided in [#3582](https://github.com/lyren-lang/lyren/issues/3582): a state that holds itself by value is refused. The checker still misses [named futures](../.x/spec/28-computation.md#boxed-futures) ([#10069](https://github.com/lyren-lang/lyren/issues/10069)), and a helper [may spawn](../elaborate/recursion.md#tasks-for-the-scope-of-a-caller) into the scope of its caller. One that calls itself in the returned place awaits each task before that and [runs as a loop](inlined.lyr) |
| Memory for `LATER` | Decided in [#3575](https://github.com/lyren-lang/lyren/issues/3575): `fail stack_full` in the row, before the request is made. Its [logical charges](../.x/spec/31-cost.md#logical-stack-charges) need implementation ([#10014](https://github.com/lyren-lang/lyren/issues/10014)). Until then the program ends with status 3 |
| Owned errors of a cancelled child | The generator handles errors that do not fit [in the header](#states-on-one-worker) and programs with more than 29 distinct cleanup owner types |
| Sockets, names, programs and files with `async` on macOS | A [step](coverage.md#what-can-be-built-now) in `next_coda`. The sockets have the generator |
| Size of a state | A state with many children by value can be large, and moving it before the first poll copies it. No measurement yet |
| Segments as functions | To be measured against one function with a `switch`, where the target allows that |
