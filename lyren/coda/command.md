# Commands of WASI

[`next_coda`](README.md)

An `I` behind the `P` of a request asks for a program whose host is WASI, and a `J` for one
in a [component](files.md#a-component). Then [compile_wasi](../../coda/graph/webassembly.md)
with the line `front` makes a module of WASI Preview 1 from it. The source is the same as
for a processor, and so is what it prints. The module is not: there a runtime waits in each
file, and here each byte goes over a network.

For [temporary names](../../tests/compiler/wasm/command/round_temporaries.lyr),
[the driver](../cli/webassembly.lyr) sends the checked tree so that each loan
keeps its owner for the duration of the call. With a
[comptime port](../../tests/compiler/wasm/command/staged_dial.lyr), request
`K` also [names the owners](../interpret/stages.md#owners-that-live-on).
The driver checks the resulting tree again to get types for those names.
If the check fails, the generator can still use the same evaluated tree.

## Where things stand

[command.lyr](command.lyr) has the addresses. No part of the module asks for more memory while
it runs.

| Address | What is there |
| ---: | --- |
| 0 | The range that a `send` gives to the host, and how much of it the host took |
| 16 | What `poll_oneoff` takes and answers when a `send` has to wait. A timer has that from 0 on |
| 48 | 1 while a statement writes to the error output |
| 52 | How many bytes wait |
| 56 | The frames that stand within the first 1,024 bytes |
| Behind these | The bytes that wait, up to address 4,120. So there are at most 4,064 |
| 4,160 | The texts of the source, and its [tables](tables.lyr) |
| Behind these | The heads of the heap, all other frames, and the heap up to the end of the memory |

An access has room for an address below 128 in one byte and needs two for one below 16,384. Most
programs name the words of their frames more often than anything else, so frames stand in front
of the bytes that wait as far as 1,024 bytes have room for them, see
[front_frames.lyr](front_frames.lyr). They stay behind the heads of the heap if the program opens
files, whose paths may take all the room of the bytes that wait, and if it has a task on another
thread or belongs to a component.

Frames stand [from the leaves up](low_frames.lyr): a function that calls nobody has the first
bytes, and any other one comes right behind all that its callees use. So the words of a small
function have the same short addresses whoever calls it, while calls that wait for each other
still have different ones. `towers` has 1,633 bytes in place of 1,684 that way, and `lcd`, whose
frames need more than 1,024 bytes, has 17,361 in place of 17,660. Two kinds of frames go down from
the top of the room instead, where the function finds them as it starts: those of a cycle that
waits for itself, and those that take arguments or results from the frame of the caller. The
functions that lead to one of these may still stand in front of the bytes that wait.

The heads have slots for [constant providers](providers.md) only in a program with such a
constant. Without them they take 128 bytes instead of 640, and more of the frames behind them
have short addresses. [Module setup](main.lyr) records world mode once. The
[frame scan](frame_scan.lyr) uses the same decision for text storage and
the request header. Worlds, components and separate objects keep the slots.

A [component](files.md#a-component) with files keeps 904 bytes waiting and has the texts and what
follows from 65,536 on, since the host answers in the first page.

## Output

A call of the host costs about as much as writing a hundred bytes to the memory, but the code
that keeps a buffer for the whole run costs bytes in each module, and a trap would lose what
waits in it. So nothing waits longer than its statement:

- A text goes to the host from where it lies. `println "Hello, World!"` is one text with the end
  of its line in it, so that program needs no buffer.
- A text with holes comes in pieces. The holes have their values before the first piece goes out,
  so nothing that can trap runs in between. If a hole shows a number, the pieces wait in the
  buffer and go out with the last one. Where the provider of a `with alloc` can be in place,
  the text comes first, as that can refuse it. It never is in `main` outside of the scopes, so
  long as nothing calls `main` by its name.
- `log` shows a text as a source has it, with `\n` for the end of a line. The compiler
  [spells](spelled.lyr) what it knows. The code that looks at each character as the program
  runs is only in a module that logs a text from elsewhere.
- A piece of up to eight characters is a number in the call and needs no place in the memory.
  Letters that come right behind such a call go into its number, as far as that has room.
- `value ()`, which a program without a result shows at its end, goes the way of its other
  output.

If the host has no room for the bytes, as a pipe that does not block and whose reader is slow,
the module waits in `poll_oneoff` until it has, and goes on. If the host does not take them at
all, the module traps. A program for a processor ends with a
status there, and says as little.

## Texts

A `str` is two words here, as in every other mode: where its bytes start and how many there
are. So a part of a text is no copy, and [text_rt.lyr](text_rt.lyr) looks only whether both ends
are between characters. A `string` is the address of a record with its length in front, which
[data.md](data.md) describes.

## Nodes

In a library the nodes of a sum that holds itself, as a list, stay until the end. In a
program they are blocks like those of a box, and their owner gives them back, see
[nodes.lyr](nodes.lyr). A sum with a single constructor that has a payload keeps no tag in its
nodes, so `cons (1, rest)` takes 8 bytes and not 16.

The drop of a list or a tree is [one loop](programs.md#drops-without-recursion), so a million
nodes need no stack for that.

The depth of calls is a matter of the engine. It has a stack of its own and traps at
its end. The frames of functions that call themselves and wait have about 1 MiB together. They
end at the address 1,048,576 where they can, since an address below it is a number of three
bytes in the module.

## Blocks

The blocks of a command have the sizes 8 * 2^k up to 128 MiB, and no table for runs of units.

- **The size.** The number k is read from the exponent of the size as an `f64`, see
  `req_class_bits` in [request_classes.lyr](request_classes.lyr). The writer of WebAssembly makes
  [a count of zeros](../../coda/graph/webassembly.md#shorter-instructions) of that, so it
  takes 12 bytes and no loop. Nobody asks for a block of no bytes. A library and a
  processor keep the loop, which needs no registers for floats.
- **Growth.** All vecs grow in `rt_buffer_grow`, which a `push` calls only when there is no
  room. It doubles the slots if it gets 0 for their number. The code for that at each `push`
  took 1,300 bytes of the 13,000 in Havlak.

## Input

`gather_input` and its kin read with `fd_read` of the host. The import has
[reach](../../coda/graph/imports.md) into the memory, since the host writes there. Each error is
`5` here, for a command keeps no table of the numbers of its host.

Each argument comes from `args_get`, which writes all of them behind the heap at once. The
first question of the program asks for that, see [arguments_rt.lyr](arguments_rt.lyr) and
[host.md](host.md#arguments).

[files.md](files.md) has the files, the time and the random bytes.

## Timers

With no other task to run, [`sleep`](../std/process.lyr) needs no event loop.
[figures.lyr](figures.lyr) adds the seconds and nanoseconds of `pass_time` to
the monotonic clock once. It checks the clock before each wait and after
each wake. Preview 1 passes the remaining duration to `poll_oneoff`. A
[component](../../coda/component/README.md#time-and-random-bits) passes the
same absolute deadline again if the host returns early.

[A future](suspension.md#futures-without-a-state) runs on the caller's stack
at `await`. A [local](../../tests/compiler/wasm/command/individual.lyr) can
wait repeatedly and return an owner at one later `.await` in the block.
[Sequential dials](../../tests/compiler/wasm/command/sequential.lyr) start in
await order with ordinary callback values.

With only `give_turn`, [one worker](suspension.md#states-on-one-worker) keeps
the [named child](../../tests/compiler/coda/next/future_programs.txt) callable.
Beside a [timer](../../tests/compiler/wasm/command/turn_timer.lyr) or a
[dial](../../tests/compiler/wasm/command/turn_join.lyr), a yield queues the
child for the next turn. Poll sockets with deadline zero. Cancellation
finishes the [defer](../../tests/compiler/wasm/command/turn_dials.lyr) without
yielding again. A pending timer still waits for its original deadline.

[Preparation](futures.lyr) tags a named await as a call with one unit argument.
[Commands](future_bindings.lyr) resume the saved group or inline a single-use
body. Other receivers use ordinary calls. A nested group takes its result
type from the prepared function.

[providers.lyr](providers.lyr) can also run
[`with scope (spawn (future work)).await`](../../tests/compiler/wasm/commands/rest.lyr) when
the immediate wait is the whole scope. With a
[worker count](../../tests/compiler/wasm/commands/numbered.lyr), it evaluates that
expression first and skips the child if control leaves the scope.
Such a [scope](../../tests/compiler/wasm/commands/local.lyr) alone needs no worker
state. Keep scanning for groups and other scopes that take turns on
[one worker](suspension.md). A scope that spawns
[two writers](../../tests/compiler/wasm/command/round_writers.lyr) on
one stream uses [rounds](#rounds).

A [named child](future_bindings.lyr) can stand beside an inline future
in the same [join or race](../../tests/compiler/wasm/command/ordered.lyr).
Each name must appear once. A group can take `right` or `future (right.await)`.
Bindings survive [other waits](../../tests/compiler/wasm/command/interlude.lyr). A
[saved dial](../../tests/compiler/wasm/command/deferred.lyr) starts DNS
only when the group polls it. The group polls in argument order, even when the
[dials](../../tests/compiler/wasm/command/queued.lyr) were bound in reverse
order. Prepare the caller's drop flags before dispatch. A
[deadline](../../tests/compiler/wasm/command/alarm.lyr) can then cancel
the lookup or the current connection just as for an inline child.

Keep cleanup flags through aliases and shadowing. Follow each single use to
a [group](../../tests/compiler/wasm/command/assembled.lyr) child or an await in a
[tuple field](../../tests/compiler/wasm/command/tuple_dials.lyr), a fully applied
[direct](../../tests/compiler/wasm/command/argument_dials.lyr) or
[piped](../../tests/compiler/wasm/command/piped_dials.lyr) call, a
[match subject](../../tests/compiler/wasm/command/quad_dials.lyr),
[constructor payload](../../tests/compiler/wasm/command/option_dials.lyr),
[`attempt` body](../../tests/compiler/wasm/command/attempt_dials.lyr),
[`?` operand](../../tests/compiler/wasm/command/try_dials.lyr),
[eager operator](../../tests/compiler/wasm/command/operand_dials.lyr),
[short-circuit expression](../../tests/compiler/wasm/command/guarded_dials.lyr) or
[record or array](../../tests/compiler/wasm/command/report_dials.lyr).
Enter a [block](future_inputs.lyr) only if its cleanup leaves the task alone.
A child can use [`some both.await`](../../tests/compiler/wasm/command/child_dials.lyr).
A [delay](../../tests/compiler/wasm/command/child_limit.lyr) postpones both lookups.
A [later one](../../tests/compiler/wasm/command/resumed.lyr) lets a sibling win.

A [saved join](../../tests/compiler/wasm/command/reserved.lyr) consumes its children.
A synchronous helper can return it with a delay before polling.
A [race](../../tests/compiler/wasm/command/choice.lyr) transfers the winner's storage
after dropping [owned captures](../../tests/compiler/wasm/command/losing_captures.lyr).

A [nested group](../../tests/compiler/wasm/command/clusters.lyr) shares the
outer poll loop but keeps its scope. A sole await needs no extra frame.
The checked result type determines layout and failure cleanup. A child can
pass a saved future to a [join](../../tests/compiler/wasm/command/nested_dials.lyr)
or [match a race](../../tests/compiler/wasm/command/nested_limit.lyr) directly.
In a [nested race](../../tests/compiler/wasm/command/nested_race.lyr) the winner
cancels the other dial but leaves the joined timer running. With
[saved groups](../../tests/compiler/wasm/command/composed.lyr) DNS waits for
the outer await. A [losing join](../../tests/compiler/wasm/command/bracket.lyr)
drops completed results and cancels pending requests.

One trailing `pass_time` bounds the group, even with a
[helper](../../tests/compiler/wasm/command/limited.lyr) or
[saved option](../../tests/compiler/wasm/command/cached_limit.lyr).
A [leading delay](../../tests/compiler/wasm/command/leading_limit.lyr) returning
only a value uses the same deadline. Keep capture order. If an earlier
[timer](../../tests/compiler/wasm/command/leading_log.lyr) wakes during cleanup,
park the error or [winner](../../tests/compiler/wasm/command/leading_winner.lyr)
for one poll. Deliver it if the timer waits again. Drop it if the timer wins.
At expiry, skip retries and callbacks. Closing a stream or
[unpacking a join](../../tests/compiler/wasm/command/relayed.lyr) can also
cross the deadline. [Tuples](../../tests/compiler/wasm/command/bundled.lyr)
preserve retry and cleanup order. [lane_owners](socket_spill.lyr) keeps the
[message](../../tests/compiler/wasm/command/owned_dials.lyr) with the caller
until the timer wins.
[Reversing the pair](../../tests/compiler/wasm/command/wrapped_dials.lyr)
produces identical Wasm on both previews.

The [timer stress case](../../tests/compiler/wasm/command/releases.lyr) cancels
7,001 times. Leaking each 10,000-byte string would exhaust the command heap.

Poll a [synchronous child](../../tests/compiler/wasm/command/ready_timer.lyr)
once. In a [race](../../tests/compiler/wasm/command/ready_winner.lyr), omit
[later bodies](../../tests/compiler/wasm/command/skipped_waits.lyr) and their imports.
For a [join](../../tests/compiler/wasm/commands/batches.lyr) or a
[race](../../tests/compiler/wasm/commands/deadlines.lyr) with one delay per child,
[timers.lyr](timers.lyr) computes all deadlines before waiting. After the
delay each child can print literal text and return an integer, unit
or a payload-free constructor of an inline sum. A timer can wrap such a
value in `ok` or `err`. A [timeout](../../tests/compiler/wasm/command/timeout_error.lyr)
can return `err failed` while an earlier refusal gives `err refused`.
A helper can take integer literals, local integers or literal text. `pause ()`
saves no argument.
A computed unit may have effects, and a helper that takes an owned string
needs a drop on resumption or cancellation. These arguments
[ask for rounds](../../tests/compiler/coda/next/timer_refusals.txt).
A child can [return an owned error](../../tests/compiler/wasm/command/owned_error.lyr)
after a delay. The winner gives the string to the caller.
Follow calls to `pass_time` so the library handles negative and large durations.

After each wake the command reads the clock again. If no timer is ready it
waits for the time left until the earliest deadline. A `race` runs only the
remaining steps of the first ready child in argument order. A `join` runs each
ready batch in argument order and returns the results in argument order.
[Pairs](../../tests/compiler/wasm/commands/paired.lyr) have two direct paths. A larger
join carries the previous clock sample and completed results around a loop.
For [a result with a tag](../../tests/compiler/wasm/command/reports.lyr)
the loop keeps both the tag and every payload column. Each child runs once,
on the first sample that reaches its deadline.

A [second delay](../../tests/compiler/wasm/command/twice.lyr) in a child or
its helper selects the [shared dispatcher](socket_waits.lyr). Each delay
starts when the child reaches it. A new request belongs to the next
[turn](../.x/spec/29-concurrency.md#transition-at-a-poll-boundary), even if
the clock has already passed its deadline. This lets a ready sibling win
a [race](../../tests/compiler/wasm/command/rounds.lyr) before the first
child resumes again. If no child waits for a socket, the outer group
waits on the clock alone. Preview 1 passes the remaining duration to
`poll_oneoff`. Previews 2 and 3 use the absolute deadline.

A task can travel through a [tuple or helper](task_pairs.md) before the join.
Only the ordinary fields run at construction. Each task keeps its captures
until it starts or the caller drops it.

For a [`spread` of equal delays](../../tests/compiler/wasm/commands/timers.lyr), starts and
deadlines have the same order. [spread.lyr](spread.lyr) keeps one deadline per
active lane in the loop's arguments. After the oldest timer fires, the command
finishes that job and starts the next one in the freed slot. Time spent writing
the result counts toward the other timers' waits.

When a [delay reads the job index](../../tests/compiler/wasm/command/varied.lyr),
[spread_indexed.lyr](spread_indexed.lyr) keeps the deadline and job number of
each lane in 16 bytes of the frame. It waits for the earliest deadline, then
visits the lanes in join order with the same clock reading for all of them.
A [lane that takes a new job](../../tests/compiler/wasm/command/refill.lyr)
starts its delay at the time of that call. A nonpositive delay finishes in
the same turn. A write can make another timer due for the next
[batch](../.x/spec/29-concurrency.md#commitment).

[spread_shape.lyr](spread_shape.lyr) checks the shared counter and the recursive
join in the [library](../std/process.lyr) by following the calls and binders.
The limit and count must be literals. Zero lanes means one and zero jobs means
no calls. Both paths accept up to 127 active lanes. A lambda without
captures can sleep and print text with the index, directly or through a helper
that takes an integer literal and the text. Other cases wait [in rounds](#rounds).

## Rounds

The forms above need no state for a task. If a command has tasks that they do not
take, `next_coda` answers `unsupported rounds`, and `lyr` asks again with a `T` behind
`PI` or `PJ`. Then each function with `async` has a [state](suspension.md#states-on-one-worker),
as in a program for a processor, and `main` is polled [in rounds](suspension.md#waits-for-a-time).
[command_waits.lyr](command_waits.lyr) ends one with a single wait for what comes first:

- A component with connections calls `tcp_next`, which takes the earliest deadline too.
  If a task has moved on, the deadline is long over, so the host gets a turn and no more.
- Any other component waits for the clock, and Preview 1 in `poll_oneoff`.
- A connection that is not ready registers with `tcp_wait` and gives its turn. In each
  later round `tcp_wait` tells whether it still waits, without a call of the host. A
  cancellation calls `tcp_forget`.
- For [joined dials](../../tests/compiler/wasm/command/round_dials.lyr),
  the lookup and each connection attempt have their own events. A child
  gives its turn until `tcp_next` returns the matching event. The checked
  `by_name` loop keeps its [address records](socket_records.lyr) and cursor
  across turns, so [two clients](../../tests/compiler/wasm/command/round_exchange.lyr)
  can reach the last address in different lists.
  A shared `connect` for literal DNS names checks the
  [port](../../tests/compiler/wasm/command/round_ports.lyr) before submitting
  the caller's name and length. When a
  [computed host](../../tests/compiler/wasm/command/round_changed.lyr) needs
  the parser, share its retry loop with the literal calls. Only a local
  probe can retry the same address on error 22.
- A command of Preview 1 that [waits for its input](input_waits.lyr) asks `poll_oneoff`
  for that and the clock in one call. A component registers with `input_wait`, and its
  rounds end in `tcp_next` too. It reads its input in one way only, so a read without
  `async` takes the same stream there and waits for that alone.

So any nesting of `join`, `race` and scopes works, with timers, connections and files
beside each other. A file comes [in pieces](files.md#beside-other-tasks), one in each turn of
its task. In a component its [stream](flowing_files.lyr) registers with `file_wait`, so the
rounds of a program with such a read end in `tcp_next`.
[twice.lyr](../../tests/compiler/wasm/commands/twice.lyr) waits twice in each child.
[sends.lyr](../../tests/compiler/wasm/commands/sends.lyr) and
[talks.lyr](../../tests/compiler/wasm/commands/talks.lyr) serve and call in one program:

| Program | WASI | Generator | Rounds |
| --- | --- | ---: | ---: |
| `beside` | 0.1 | 26,451 | 6,323 |
| `beside` | 0.3 | 26,043 | 10,818 |
| `sends` | 0.2 | 47,378 | 19,800 |
| `sends` | 0.3 | 44,833 | 18,123 |
| `talks` | 0.2 | 60,412 | 30,638 |
| `talks` | 0.3 | 58,445 | 28,966 |
| `finds` | 0.2 | 35,734 | 17,606 |
| `finds` | 0.3 | 33,773 | 16,581 |

Sizes are in bytes, on 2027-01-01.

## Connections

Coda [packs known addresses](socket_address.lyr) at compile time. Outside joins
it can inline [up to eight calls](socket_lookup.lyr) per declaration or share
a retry loop for [one literal address](sources.md). Both paths call
[`wasi_sockets`](../../coda/component/README.md#connections-of-wasi-03) by value.
[Listeners](../../tests/compiler/wasm/commands/ports.lyr) close on return and failure.

A single task can [accept or connect](../../tests/compiler/wasm/commands/peers.lyr).
If an operation would block, [sockets.lyr](sockets.lyr) registers a wait,
sleeps only if the host returns an event number and retries. A failed
connect closes its handle in the host. A successful one lends the stream
to the callback under the same cleanup as a listener. For a direct connect,
[the shared parser](../generate/socket_literals.lyr) checks every call site.
Literal IP addresses and local names such as `localhost` can skip DNS
in [dial](../std/net/tcp.lyr). They still retry once on error 22
with a valid port. A computed host can require a list of candidates.
The [instance table](instances.lyr) keeps local retries, possible DNS
lookups and [early errors](../../tests/compiler/wasm/command/rejected_calls.lyr)
separate even with the [same callback](../../tests/compiler/wasm/commands/dialing.lyr).

A [lookup](socket_lookup.lyr) returns owned text locally for IP addresses
and `localhost`. The [label check](socket_address.lyr) recognizes both full
names and prefixes of `localhost`. Invalid names give `unknown`. A remote
reply has a handle even if ready. Finishing and cancelling share that handle.
Clear delivered events before resuming children. On an unrelated wake,
check the saved deadline and keep cleanup armed if still waiting.
[Format](socket_names.lyr) up to 32 space-separated addresses in host order
(1,279 bytes for IPv6). With [files](files.md#a-component), reserve 1,280
bytes between the frames and heap so the next
[file read](../../tests/compiler/wasm/command/hosts.lyr) can still find
the preopens. The [test host](../../tests/compiler/wasm/command/sockets.mjs) supplies
mixed families, out-of-order replies and a failing sibling. When a lookup
[races a timer](../../tests/compiler/wasm/command/deadline.lyr), a late
wake retires the host task. Release the reply without reading its bytes.
Only a lookup still waiting for its event needs cancellation.

[Public lookups](../../tests/compiler/wasm/command/addresses.lyr) pass a literal
or borrowed constant through `dns.lookup` and `find_host`. In a group, bind
[helper](../../tests/compiler/wasm/command/helper_answers.lyr) inputs. Only a
[recursive call](../../tests/compiler/wasm/command/repeated_lookup.lyr)
needs a loop with fresh arguments. The library still handles errors and
builds its list. Check the decoded string before submitting a remote name.
The reply still needs formatting space even when no name needs parsing.
[Local answers](../../tests/compiler/wasm/command/local_answers.lyr) need no
resume key. If [every child](../../tests/compiler/wasm/command/local_join.lyr)
finishes on the first poll, omit socket and clock waits.
A [join](../../tests/compiler/wasm/command/ready_join.lyr) retains synchronous
results. A [race](../../tests/compiler/wasm/command/ready_race.lyr)
cancels only [pending work](../../tests/compiler/wasm/command/local_race.lyr).
Count each lookup site once, including calls through a helper's parameter.
For up to eight sites, check for a constant at the call. A parameter can
then refer to a literal in the caller. Computed names still use the shared
function. Decide before lowering an argument that can
[call the same function](../../tests/compiler/wasm/command/lookup.lyr).

For the [checked loop](socket_dial_shape.lyr) in `tcp.connect`, copy up to
[32 addresses](socket_records.lyr) and release the reply before dialing.
Pack each 18-byte host record into 16 address bytes and one family byte.
[Coda loads](../../coda/.x/spec/semantics.md) need no alignment. The callback
can reuse the 544 bytes. Keep
[concurrent lists](../../tests/compiler/wasm/command/reuse_dials.lyr) apart.
One helper returns a result or a handle, event and cursor. In a join reuse the
[lookup slot](../../tests/compiler/wasm/command/after_lookup.lyr) or compare the
last wake with the dial's event. Lower a changed loop as usual.

Check [static strings](data.lyr) at compile time, even through a loan.
For a [block with a result](../../tests/compiler/wasm/command/peers.mjs),
inspect its final expression on either side of `ref`. Lower the entire
argument once so a log, wait or earlier dial still precedes the lookup.
After staging, a [constant name](../../tests/compiler/wasm/command/round_constants.lyr)
can refer directly to the interned text. Count and specialize calls with
the same [operand](socket_lookup.lyr). Keep the port on the original call,
and compare the actual literals for [repeated peers](../../tests/compiler/wasm/command/repeated_peers.lyr).
In rounds, include child calls in this count because they use ordinary
instances. A [direct join](../../tests/compiler/wasm/command/before_join.lyr)
emits its own waits, so its calls do not count towards the inline limit.
A [local that hides the constant](../../tests/compiler/wasm/command/round_hosts.lyr)
still takes its own value at run time.

Index [captured literals](../../tests/compiler/wasm/command/round_locals.lyr)
by checked binder before lifting the child. In an
[owned tuple](../../tests/compiler/wasm/command/round_targets.lyr)
or [nested loans](../../tests/compiler/wasm/command/round_fields.lyr), follow
fields visible in both the pattern and the value. For a
[saved tuple](../../tests/compiler/wasm/command/round_saved.lyr), record
the original tuple node at each move. Destructuring can then find its fields
without replaying any expressions. Pass literal and match nodes through
the table to lowering. Keep captures, evaluate
discarded fields and arguments in order, and use the interned address only
in the inlined call's argument list. Read
[mutable names](../../tests/compiler/wasm/command/round_changed.lyr) at run time.
Capture marks and literals grow towards each other in the [tree arena](state.lyr).
Restore the byte count before reading the spellings.

For [repeated moves](../../tests/compiler/wasm/command/round_moved.lyr)
within a sequence, [reclaim the old drop slot](empty_places.lyr) only
when the source binder has given up its entire SSA value. Slide any newer
live, named SSA values down in order and push the new binding last. Stop
at a temporary, guard or place. Slots below the sequence's entry mark
belong to enclosing scopes and branch snapshots.

A [fixed peer](../../tests/compiler/wasm/command/round_peers.lyr) needs no parser.
For a [match](socket_address.lyr), inspect the result of each arm, including
guarded arms. Let the program evaluate the subject, guards and selected body
once. If every arm gives a [DNS name](../../tests/compiler/wasm/command/round_numeric.lyr),
send the selected name with its own length. If the only alternatives are
addresses, `localhost` or [malformed names](../../tests/compiler/wasm/command/peers.mjs),
skip DNS. For up to eight distinct spellings, key the instance by the match node
and compare the selected interned string pointer with the literals. Pick
the packed address or return error 200 for a malformed name. For a longer
list, check every arm before choosing a parser. A bad port returns error
22 first. A failed parse with a valid port means an unknown host.

If only dotted IPv4 addresses and malformed names remain, call
`rt_octets` once before the [retry loop](socket_records.lyr). Load the
address into a local before waiting. A sibling can overwrite the shared
buffer while this dial is asleep. Two such dials need neither IPv6 nor
DNS imports. An IPv6 or `localhost` alternative, even past the eighth
spelling, still needs the full local parser.

For a [choice between addresses and names](../../tests/compiler/wasm/command/round_hosts.lyr),
keep up to eight distinct spellings of addresses and malformed names.
DNS names all take the same path and occupy no slots.

Track [nested matches](../../tests/compiler/wasm/command/peer_attempts.mjs)
separately from those eight spellings. Follow up to 32 distinct match
nodes per scan, even after a long list of literals. Several arms can name
the same saved match. Visit it once, since its results already contribute
to the choice. Reuse the [decoding buffers](socket_lookup.lyr) for every
literal in the scan. S0 retains each allocation until the filter exits.

An address selects a packed [17-byte record](socket_records.lyr) with a zero
cursor. The [text scan](socket_address.lyr) reserves space for those records
in addition to the original strings. Allow one record per distinct address
spelling, rounded up to a word for the next string.
A malformed name gives a negative end value, so no socket opens.
In rounds, select the end before calling the shared continuation. An end of
zero submits the selected name and uses a nonzero cursor for the reply.
Only the local probe may repeat a single address on error 22. Both paths
share the same wait and cancellation code.

Before lowering either child, collect up to eight distinct spellings of
addresses and malformed names. A direct join emits comparisons only for
each child's own alternatives. In rounds the [instance key](inst_match.lyr)
records how many shared entries to compare. Append new spellings so an
earlier instance keeps the same alternatives.

When a [mixed choice](../../tests/compiler/wasm/command/peers.mjs) or the
combined table overflows, a list of dotted IPv4 addresses and remote names
needs only one call to `rt_octets`. Write into the child's first record.
On success, set the IPv4 tag and start with a zero cursor. Otherwise
submit the original name. The reply overwrites any partial octets and
can include IPv6.

If a list also has malformed spellings, [check the length and DNS
labels](socket_lookup.lyr) before submitting a name. A failed check gives
error 200 without a lookup. Remember malformed arms even while the table
fits, since another call can overflow it later.

If the only alternatives are remote names and rejections, keep those
checks and [skip the local address probe](socket_names.lyr). A single DNS
answer gets no second attempt on error 22. Replies can still include IPv6.
Scan the arms past the table limit. A first IPv4 address after nine
rejections needs the probe, as does a sibling sharing the same parser
for a local IPv4 list.

Use the full classifier for IPv6 literals, `localhost`, unknown results
and nested matches beyond the traversal budget. One such caller or a
lookup returning text makes the shared start handle both address families.

In rounds, share the full local parser when one long list needs it and
the other needs only IPv4. Preserve error 200 if either list contains
malformed names. Share the lookup loop when a long list needs the full
parser for addresses and malformed names and a sibling needs DNS.
With the IPv4 parser alone, share that loop when the DNS choice has at
least seven packed addresses. In a [direct join](../../tests/compiler/wasm/command/peers.mjs)
that already needs the full parser for a long local list, reuse it for a
mixed choice with five or more addresses to save the records and comparisons.
An overflowing IPv4 list with malformed names and DNS already needs label
checks. Count it as one past the packing limit so it shares the lookup loop
with a sibling that checks both address families and rejects malformed names.

The [frame scan](frame_scan.lyr) marks callers that may dial
[computed peers](../../tests/compiler/wasm/command/round_changed.lyr).
Check each marked body once when it reaches lowering, before either child
starts. Both children can then share the parser and retry loop. All instances
of a [single-clause helper](../../tests/compiler/wasm/command/round_instance.lyr)
share the mark. A single site in that helper can produce several calls.
Share the retry loop for a fixed address after rechecking its spelling in
each instance. Inspect individually selected clauses at lowering because the
frame scan skips them.
An [unused helper](../../tests/compiler/wasm/command/peers.mjs) alone must
never add DNS imports to a command that connects only to literal addresses.

Skip the numeric probe for a non-address only if both paths use the same inputs.
[Check the port once](../../tests/compiler/wasm/command/dial_ports.lyr) for all
attempts before submitting the name with its case and trailing dot intact.
[Ports above 65,535](../../tests/compiler/wasm/command/bad_ports.lyr) and
[malformed names](../../tests/compiler/wasm/command/invalid_dials.lyr)
fail on the first poll. Port error 22 takes precedence over name error 200.
On error 22, [retry a local address](../../tests/compiler/wasm/command/local_dials.lyr)
once at the same wait site. Parse each
[computed host](../../tests/compiler/wasm/command/computed_retries.lyr) once.
A zero handle marks a local result. A zero event can mean DNS answered immediately.

[Two clients](../../tests/compiler/wasm/command/exchange.lyr) can reach
the last IPv6 address in a [mixed list](../../tests/compiler/wasm/command/exchange.mjs),
write in short steps and read their own reply.
A [join](../../tests/compiler/wasm/command/resolved.lyr) shares the code to
submit names, limit replies and release each handle. A zero destination
selects text and a frame address selects records, even for computed names.

The same loop waits for bytes or room to send. [A read](files.lyr) reserves
space for up to 262,144 bytes before calling the host. A failed reservation
leaves the input alone. The [library](../std/net/tcp.lyr) retries short
writes. See [octets.lyr](../../tests/compiler/wasm/commands/octets.lyr).
When [two writers](../../tests/compiler/wasm/command/writers.lyr) share a
stream, they can wake on the same event. In a direct join or in rounds,
each send takes its [pending flush count](../../coda/component/README.md#connections-of-wasi-02)
into its own frame before yielding. Otherwise another writer can claim the
count as soon as the stream becomes writable. On a wake, a writer with a
saved count checks the flush again without resending those bytes.

[Two immediate children](socket_tasks.lyr) can each start with a single
request, such as `accept` on a local listener with a pure named callback
returning `u32`. Poll both requests before waiting and resume each match
with its own answer. Keep the results in source order.

Even a [literal dial](../../tests/compiler/wasm/command/literal_retry.lyr)
can need a second handle. Use the [nested join](socket_waits.lyr) from
the start, just as for [DNS](../../tests/compiler/wasm/commands/redial.lyr). The inlined
`dial` can suspend during lookup and again on each address. A retry
uses the same dispatch as a resumed wait and keeps the
[deadline](../../tests/compiler/wasm/command/retry_timer.lyr) of the join.
The first success runs the callback once. Otherwise the last error wins.
Bind a [saved callback](../../tests/compiler/wasm/command/composed.lyr) to the
join first. On [failure](../../tests/compiler/wasm/command/abandon.lyr), close
its stream once and cancel the other child's pending lookup or dial.

A [child](../../tests/compiler/wasm/command/staggered.lyr) can wait before DNS
and in the callback. Follow [saved dials](../../tests/compiler/wasm/command/delayed.lyr)
through awaits. Inspect [inputs](future_inputs.lyr), including `?` operands,
and all [arms](../../tests/compiler/wasm/command/branch_dials.lyr) for socket
dispatch. Lower the original body so only selected arms start DNS and keep
the result type and drop scope. Early wakes preserve each deadline. A
[late refusal](../../tests/compiler/wasm/command/checked_limit.lyr) loses to
the timer. The stream closes on callback return. Its result can outlive a wait.

In a [race with a delayed dial](../../tests/compiler/wasm/command/fallback.lyr)
the first dial can succeed or fail before the other lookup starts. If the
second dial wins, cancel the first lookup or forget its pending connection.

A [partial callback](../../tests/compiler/wasm/command/tagged.lyr) supplies
the first inputs of a named function. Evaluate them once, after the address
and port for an ordinary call and before both for a piped call. Each child
keeps its own inputs across lookup, retries and waits in the callback. Only
a successful acquisition supplies the final borrowed handle. Check
[loans](closures.lyr) as for ordinary partial applications. The dispatcher
has no closure to drop if the callback never runs, so these inputs and
the captures of a local callback must leave ownership with the caller.

A [local binding](../../tests/compiler/wasm/command/saved.lyr) evaluates the
inputs at the `let`, before either dial starts. Both children can
[share the binding](../../tests/compiler/wasm/command/shared.lyr), including
when one uses a literal address and the other retries after DNS. An
[accept and a connect](../../tests/compiler/wasm/command/ends.lyr) can
also share a callback. Keep the inputs in the caller only when every use
passes the binding directly to `accept` or `connect` in a join or race
with a suspending child. Check every use in the sequence, including
the steps before and after the call.
When the [child has a name](../../tests/compiler/wasm/command/booked.lyr),
check its only consumer before keeping the callback in the caller. Binding
the callback evaluates its prefix. Binding the future leaves its port
expression for the first poll.
The binding may also name a [declared function or a
lambda](../../tests/compiler/wasm/command/named.lyr). A lambda can read
immutable integers and [borrow text](../../tests/compiler/wasm/command/readers.lyr)
from the enclosing frame. The [capture scan](sources.md) checks each use.
A [helper](../../tests/compiler/wasm/command/labels.lyr) can lend its own
`ref string` parameter to a local callback. The caller still owns the text
after a failed dial or a
[cancelled callback](../../tests/compiler/wasm/command/postponed.lyr).
An [inline dial and a named retry](../../tests/compiler/wasm/command/mixed.lyr)
share one dispatch even when the inline dial has a numeric address.
Other captures, other uses and single-request pairs keep the ordinary
closure representation.

A [timer](../../tests/compiler/wasm/command/timeout.lyr) racing a dial
keeps one deadline through lookup and all attempts. It cancels only the
pending lookup or connection.

For [nested timeouts](../../tests/compiler/wasm/command/layers.lyr) the
socket waits until the earliest deadline. A reply at that instant still
loses to the timer. Reuse the clock reading through synchronous cleanup.
After cleanup that can wait, recheck enclosing deadlines before continuing.
In [patience](../../tests/compiler/wasm/command/patience.lyr) the
middle timer wins at 100 ns. A wake at 200 ns expires the outer
timer and skips both inner continuations.

A deadline can also [bound a whole group](../../tests/compiler/wasm/command/bounded.lyr).
The group waits for the earlier of its own wake time and the enclosing
deadline. At expiry it releases any delivered reply without reading it
and cancels only the requests it still owns. If the group finishes in
time, a following delay still counts against the original deadline.
With [two dials](../../tests/compiler/wasm/command/cutoff.lyr) one
callback can have returned its text while the other dial is retrying.
Expiry then drops the held text and cancels the pending attempt.
The parent checks its clock again when a nested group publishes its
result. If the [parent has expired](../../tests/compiler/wasm/command/expired.lyr),
it drops the whole result once. The children have already given it up.

When an accept loses a race with a timer on its right, the command calls
`tcp_forget` before the timer continues. This leaves the listener available
for the [next call](../../tests/compiler/wasm/commands/meeting.lyr).

Two [dials](../../tests/compiler/wasm/commands/sprint.lyr) can also race each other.
The first child to finish writes the shared result, even if it returned
an error. The other child loses its pending lookup or connection before
the caller reads that result. In [standby](../../tests/compiler/wasm/commands/standby.lyr)
two listeners race to accept a connection. A second call reaches the
listener whose accept lost the first race.

The winner of a race gives the caller a [fresh value](parts.lyr), just
as a join does. A [callback](../../tests/compiler/wasm/command/loaned.lyr)
can borrow a label from the caller and return its own text. Cancellation
closes the losing stream and leaves the label with the caller. Initialize
the caller's drop flags before dispatch, since a sibling can win before
the callback even starts.

A [file transfer](../../tests/compiler/wasm/commands/sends.lyr) joins a server on
the left with a client on the right. The [server](socket_offers.lyr)
accepts once, reads a text and writes all its bytes. It returns unit
and ignores errors. The client starts with a connect and can read
repeatedly. Its ordinary match arms keep their results and failures.

The [join](socket_transfer.lyr) keeps a 20-byte frame record. It borrows
the listener and path until accept, then owns the stream and the text.
Before a socket wait, each live server can advance by one operation.
Only the bytes accepted by the host advance its offset. A reader that
finishes early still waits for the server. A reader that fails unwinds
the join and releases the pending wait, stream and text.

Two [listeners](../../tests/compiler/wasm/commands/ipv6.lyr) can each run an
asynchronous callback. Opening the port is synchronous. Its callback
may join an accept and a connect while the other port is also live.
[Inlining](socket_inline.lyr) checks the deferred close and the loan
of the listener before replacing the library call. The listener stays
on the child's drop stack until the callback returns or unwinds.

In [talks.lyr](../../tests/compiler/wasm/commands/talks.lyr) a server echoes
what two clients send. The first client sleeps longer, so the second
one hears its reply first. In [clients.lyr](../../tests/compiler/wasm/commands/clients.lyr)
one [join](socket_waits.lyr) runs the server and both clients together.
Test 4-byte resume keys in aligned pairs, reading a lone key separately
to avoid the result after it. Only timed children get 8-byte deadline slots.
Nested joins pass the earliest deadline to the outer join for `tcp_next`.
An unbounded group needs no deadline stores or scan.

A [timer beside a lookup](../../tests/compiler/wasm/command/beside.lyr)
contributes its own deadline. An early reply leaves the timer running,
and the timer finishing leaves the lookup pending. Even a nested group
of timers yields to the outer join so it can deliver a socket event.
Save the earlier of the timer and its enclosing timeout in the child frame.
Early wakes leave the resume key and cleanup flag intact. At or past the
saved deadline, check the timeout first on the same tick. If a sibling wins,
cancel the [sleeping callback](../../tests/compiler/wasm/command/labels.lyr)
and close its stream once.

A [timer child](../../tests/compiler/wasm/command/intervals.lyr) can keep
an owner across waits. Each interval starts at resumption, even on a late
wake. A [racing timer](../../tests/compiler/wasm/command/second_tick.lyr)
needs its own resume blocks and cleanup if it can wait again.

[Inlining](socket_inline.lyr) exposes waits in named helpers and callbacks
borrowing one stream or listener. They can return unit, tuples or owned text.
A tail call and a wake use the same dispatch. Compute [frame](socket_spill.lyr)
addresses from the frame base before the outer dispatch, even for nested
keys. Reuse a definition or reload common to all paths. Stop at back edges.
If no child can suspend, skip the check for pending children.
A join uses the same aligned tuple offsets for reads and drops.
An [inner join](../../tests/compiler/wasm/command/retained.lyr) can
return two DNS results alongside 64-bit values from earlier calls.
Direct calls record wide columns for spills while the signature is available.
Fallible calls start with a 32-bit tag. Indirect async calls use the generator.

Tuple delivery clears result flags and transfers ownership. On
[failure](socket_cancel.lyr), drop completed results by type and drain only
the groups inside the [matching handler](socket_failures.lyr) before raising
the selected error. One error type needs no selector. A
[child that always raises](../../tests/compiler/wasm/command/refuse.lyr)
keeps its resume cases and width but stores nothing.

Each wait registers with its [race](../../tests/compiler/wasm/command/contenders.lyr)
and all enclosing races and failure handlers. Resumption or cancellation
clears the shared flag. A [loser](../../tests/compiler/wasm/command/deferred_dials.lyr)
withdraws its request before unwinding in reverse order. Unpolled children
enter no defer. A [failed join](../../tests/compiler/wasm/command/draining_failure.lyr)
that drains past a deadline drops the error and skips the child's continuation.
If a [defer is waiting](../../tests/compiler/wasm/command/draining_dials.lyr),
resume at the original deadline. Dispatch only to emitted chains. A
[join](../../tests/compiler/wasm/command/draining_join.lyr) can omit its
failure path. Withdraw [both dials](../../tests/compiler/wasm/command/draining_pair.lyr)
before blocking on either defer. Finish both defers before publication.
An [attempt in the child](socket_failures.lyr) can catch a cleanup failure.
Drop its payload at the handler boundary without resuming a cancelled child.
An attempt around the parent's await cannot take that failure in the child.
Socket waits and escaping failures in cancelled cleanup remain unsupported.

[reclaim.lyr](../../tests/compiler/wasm/commands/reclaim.lyr) discards more text than
fits in the heap, then checks that two live addresses stay distinct.

An accept or read can race a timer on its right. When the timer wins,
`tcp_forget` withdraws the pending request before the child releases
its locals. A borrowed stream stays open for the next read. When an
allocation failure escapes a join, [cleanup](socket_cancel.lyr) also
unwinds suspended siblings. In [cancel.lyr](../../tests/compiler/wasm/commands/cancel.lyr)
the caller receives a byte, raises `oom`, catches it outside the join and
reads EOF because cancellation closed the server's stream.
After [both dials retry](../../tests/compiler/wasm/command/interrupted.lyr),
a callback can fail while its sibling waits to write, flush or read. The
failing callback closes its stream first. Cancellation withdraws the
sibling's wait before closing its stream and discards any saved count.

## Names of hosts

[Component lookups](socket_lookup.lyr) handle addresses, `localhost` and
invalid names locally. Other names go to `resolve` of
[`wasi_sockets`](../../coda/component/README.md#connections-of-wasi-03).
See [finds.lyr](../../tests/compiler/wasm/commands/finds.lyr) for a host that denies
lookups and [names.lyr](names.lyr) for the separate Linux implementation.

In a direct join and in [rounds](#rounds), only a pending lookup needs
cancellation. If a [timer wins on delivery](../../tests/compiler/wasm/command/round_lookup.lyr),
release the reply without reading it. A [losing dial](../../tests/compiler/wasm/command/round_timeout.lyr)
still owns its connection until it polls the handle, even after the event.
See [Connections](#connections) for retries and stream cleanup.

## Functions that can fail

No value is a function that can fail, since a reference in Coda has one list of results. Such a
function is an input only where its call names it, also with its first inputs as in
`regex.fold (counted 3) 0 text x`, see [partials.lyr](partials.lyr). A `let` may give it another
name first, and so may one for a lambda that cannot fail and goes where a function may, see
[known_callees.lyr](known_callees.lyr). A lambda on the frame can call the named function.
Its environment holds one word for the callee's environment. Lowering keeps the target,
signature and effects in the same pool as the known inputs of instances. Each captured
local callee takes one of its 1,024 rows and one of the 128 names in the lifted body.

## What it refuses

A form without a lowering is `unsupported` with its place. The
[driver](../cli/webassembly.lyr) then tries the generator. The following forms are
among those that `next_coda` refuses.

- `process`, and [host name lookup](#names-of-hosts) in a command of Preview 1.
- A closure that owns something, or one that can leave its frame with a local name
  for a [function that can fail](#functions-that-can-fail).
- A [part](parts.lyr) that moves out of a record with more than 64 owning leaves.
