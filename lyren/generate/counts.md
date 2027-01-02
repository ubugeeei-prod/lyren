# Native counted owners

The [checker](../elaborate/sharing.md) decides which handles may move or
cross a task boundary. The [generator](counts.lyr) passes each as one
owned word. Moving it transfers a drop. Only `clone`, `downgrade` and a
successful `upgrade` add a handle. A `view` borrows the payload through
the strong handle and adds nothing.

## Storage and lifetime

[Construction](boxes.lyr) evaluates the payload before requesting a slot
from the selected provider. For structural cleanup the unwind stack owns
the payload and any temporary block until the request succeeds. The [placement
cases](../../tests/compiler/placement/owned.md) check refusal, reverse
field order and a weak handle that outlives the payload.

The [type](counted_types.lyr) records family, strength and payload type.
At run time the slot number plus 2^29 denotes a strong handle and the
number plus 2^30 a weak one. Both fit below the immediate tags at 2^31.
The [runtime](runtime_counts.lyr) uses three words of the same slot.

| Offset | Contents |
| --- | --- |
| 4 | One word of the value or the block of a larger value |
| 8 | Strong count, initially one |
| 12 | Weak count, initially zero. Only a free slot uses this word as a link. |

The last strong release sets its count to zero before retiring the
payload. A subsequent upgrade returns `none`. The final release of both
kinds returns the slot. A retain at the largest `u32` fails with
`out_of_range` before touching the count.

For a [declared destructor](../elaborate/sharing.md#payload-destruction)
no call of the program needs to name it. So the [collector](reach.lyr) takes the
destructor of each type that `main` needs, with what its body needs. A
[row](holders.lyr) carries the call number and the receiver words. The
request takes this row once, including on refusal. The final strong
release calls the function with those words and preserves the machine's
pending failure and result across the call. The function owns the
remaining fields. Layout 4 lends the first word directly and layout 5
opens the row.

In a [user program](program.md) that can create handles, dropping a
container visits the slots it owns immediately. Deferring the visit until
the next allocation would let an upgrade succeed after `drop (box x)`.
The [test runtime](runtime.md) also accounts for handles in a returned
value. A remaining count leaves an unclaimed live slot and fails the test.

## Workers

[Other workers](turns.md#tasks-on-other-workers) receive a private copy of
the machine. Each worker can read its own copy of immutable data. An `arc`
can hold plain words, a box or [mutex](#shared-mutexes) of plain words
or one strong or weak `arc` of plain words.
A destructor on plain data can run on either worker, even
if it logs. The parent [collects the log](turns.md#tasks-on-other-workers)
when it joins the worker.
All workers must agree on the strong and weak counts.

The [generator](counts.lyr) scans the whole unit for selections on `rc`
or `arc` before lowering any spawn. In such a unit a task can leave only
if it directly captures an eligible strong or weak `arc` or a shared loan
of an eligible mutex. The other captures must be plain values.
A mask records the handles and loans among
at most 31 capture words. Tasks that can pause, use connections or name
an arena stay local. The scope must also have a spare worker and use the
default heap. A local that hides the prelude can still restrict parallelism.

Before starting a thread the [parent](program_away.lyr) pins a
[shared record](program_counts.lyr) for each marked capture. For a handle a tag from
249 through 254 encodes the original layout plus 249. Offset 8 holds the
address of this record. A nested handle is pinned once per outer record.
Handles for the same
slot use one record. Pinning keeps the record available until the join
without adding a strong or weak handle. The last strong release and the
zero test and increment of an upgrade take the same lock. Once the strong
count reaches zero every later upgrade returns `none`, even before the join.
The thread that took the count to zero unlocks before calling the
destructor or releasing a nested handle. Only the parent reclaims private
box and row storage at the last join.
If a thread ends inside the lock, the program [ends](#a-holder-that-ends).

If the system refuses the thread, the parent undoes the pins and runs
the original frame locally. Once started, a task that can change shared
counts or a mutex must never run again. On a successful join the parent clears the
transferred handles from its copy of the frame. The last join restores the
local counts and returns the slot if both are zero.

The compiler fixtures omit core imports. From the repository root, use a
fresh directory outside the workspace and add them to copies of the fixtures.

```sh
examples=$(mktemp -d)
cp tests/compiler/program/shared_counts.lyr "$examples/"
lyr fix "$examples/shared_counts.lyr" > "$examples/shared.lyr"
lyr run "$examples/shared.lyr"
```

The [program](../../tests/compiler/program/shared_counts.lyr) allows either
order of upgrade and last release. It also checks each outcome separately
and compares two captures of one slot with and without a spare worker.
The [nested case](../../tests/compiler/program/count_cleanup.lyr) tries
the inner weak handle in the child before the join. The
[destructor case](../../tests/compiler/program/count_drop.lyr) transfers
the only strong handle. The [logging case](../../tests/compiler/program/count_logs.lyr)
also returns a new string. The [cancellation case](../../tests/compiler/program/count_cancel.lyr)
checks that discarding the result keeps the log. Captures inside containers,
deeper owners and records with owned fields stay local, and so does a task
that operates on an atomic cell.

In a [local race](turns.md#children-that-pause) each future keeps its
handles until it runs or is cancelled. The [race program](../../tests/compiler/program/count_race.lyr)
checks that the losing handle drops before the caller can use the winner.
The winner still admits a weak upgrade until the caller releases it.

In the [join program](../../tests/compiler/program/count_join.lyr) the
first child has returned a handle and the second has paused when the
third fails. The fourth never starts. The failing child drops its own
handle first. The join releases handles 1, 2 and 4 in order before the
caller catches the failure. A weak upgrade of handle 1 then fails.

In [count_row.lyr](../../tests/compiler/program/count_row.lyr) the first
child pauses and the second returns a tuple with handles in its last two
fields. The first then fails. The join releases handle 2 before handle 1
and passes both words of the failure to the caller.

## Local mutexes

The [generator](mutexes.lyr) keeps the protected words in a block. Its
header names the drop row of an owned payload or the width of plain data.
The low two bits record
whether the mutex is open, held, dirty or poisoned. A successful
`mutex.lock` or `mutex.try_lock` returns a guard pointing to that block.
The three words of the result are `(0, block, 0)` for success, `(1, 0, 0)`
for busy, `(1, 1, 0)` for reentry and `(1, 2, block)` for poison. The
[error row](lock_types.lyr) owns the guard only in the last case.
A write evaluates the replacement first, marks
the guard dirty and returns the previous words. The [release program](../../tests/compiler/program/count_mutex.lyr)
checks which handle the caller drops and which the mutex drops.

A mutable local can keep the guard in a [place](pointers.lyr). The record
and the block it names have different lifetimes. Use the guard's usual
drop action on the word read from the record, then free the record.
The [guard cases](../.x/tests/ownership/sharing/guards.lyr) exercise both
mutex and write guards beside unrelated cells.

On a failure the generator checks the active cleanup entries down to the
nearest `attempt`, including guards inside tuples. A [runtime](runtime_counts.lyr)
counter marks that cleanup so even a shared drop helper poisons a dirty
guard. A guard outside the attempt can still unlock normally.

A poisoned acquisition takes exclusive access and marks the holder's private
block for recovery. A write keeps that mark. [Repair](../elaborate/mutexes.md#recovery)
clears it only when the check returns true, then drops the guard. Every
release with the mark still set restores poison, even on a clean drop.

## Shared mutexes

A worker can borrow a mutex directly or reach it through a captured `arc`.
The [generator](counts.lyr) requires at most 40 plain words. A private
address would point into a different heap on the next worker, so a
[mutex holding a cell](../../tests/compiler/program/mutex_cell.lyr) or a
counted handle keeps its borrowers local. So does a mutex
[inside of a record](../../tests/compiler/program/mutex_held.lyr) or another
value that a task shares.

Before copying the machine, the parent [pins](program_mutexes.lyr) the
mutex in shared memory. The block header now points to a record holding
the gate, lock state, width, pin count and payload. Further captures
reuse that record. The last join or failed spawn restores the words and
poison flag to the parent's block before recycling the record.

Workers use a short gate to change the lock state. Free is 0, a writer
holds 1, poison is 3 and each reader adds 4. Finding poison reserves a
writer in the same step, even for a [read request](../../tests/compiler/program/rw_repair.lyr).
The local header detects reentry before taking the gate. Each `try_`
operation checks the state once under the gate and reports
[busy](../../tests/compiler/program/mutex_busy.lyr) on a conflict.
Waiting operations release the gate between checks.
The worker waits synchronously. It checks 4,096 times without a pause. Then it
sleeps for a millisecond at a time and checks 64 times after each. The wait has no
limit, so a holder can compute for as long as it needs. Nobody who waits
[holds a guard](../elaborate/mutexes.md), so no circle of waiting threads can
form. There is no fairness guarantee.

The holder copies the words into its own block after reserving access.
Dropping a dirty guard publishes the new words before releasing the writer
or restoring poison. [Readers](../../tests/compiler/program/rw_tasks.lyr)
only subtract their share. The last reader leaves the lock free.
Use the same directory to check two additions with one and four workers.

```sh
cp tests/compiler/program/mutex_tasks.lyr "$examples/"
lyr fix "$examples/mutex_tasks.lyr" > "$examples/mutex.lyr"
lyr run "$examples/mutex.lyr"
```

[Two handles](../../tests/compiler/program/shared_mutex.lyr)
exercise the same rule on a pair and check the final weak upgrade.
[Failure in a child](../../tests/compiler/program/mutex_poison.lyr) leaves
the mutex poisoned for the next worker and the parent.
[Repair across workers](../../tests/compiler/program/mutex_repair.lyr)
checks that the next holder sees both the edits and the new poison flag.

### A holder that ends

A thread can end with a lock that it will never open. A table of its worker is full, it
traps or it has no fuel left. No task that waits for this lock can go on, so the
[whole program ends](../../tests/compiler/schedules/stopped.lyr) with the reason of the
holder.

- The pipe of a worker closes with its thread, whatever ends it. The parent looks at these
  pipes while it waits for a lock, and also while it waits for the end of a
  [cancelled task](../../tests/compiler/schedules/left.lyr).
- A worker with a result moves the place in its file behind the end of every log. So the
  parent sees without a join which worker ended with one. It must not join that one
  early, since the last join takes the mutex out of the shared memory.
- The parent joins a worker without a result and ends the program. First it puts a word in
  the shared memory. Each waiting worker reads that word before it sleeps, and ends too.

A trap or spent fuel in the parent can bypass its cleanup. The native
[exit routine](../compiler/backends/native/workers.md#shared-memory) publishes
the parent's status before it joins any worker. Each worker checks that status
before sleeping on a lock. A nonzero status ends the worker. A long wait
for a live holder has no deadline. The [thread test](../../tests/compiler/files/threads.lyr)
checks the notification with a real trap, and
[fallen.lyr](../../tests/compiler/schedules/fallen.lyr) spends the fuel of a parent that
holds the mutex.

## What confirms the workers

The [corpus](../../tests/compiler/program/) runs each program with real threads, which
shows the few orders of their steps that a processor happens to take. Three more checks are
about the others.

- **Every order.** A [search](../../tests/compiler/schedules/README.md) runs the generated
  programs, as the process linker and Coda make them, in all orders of their accesses to the
  shared words. It compares each answer and checks each step against the rules above. The
  same search has to find 21 changes of the runtime with one mistake each. It also lets
  any thread end in front of any step, and the program still comes to an end.
- **Any number.** The dependent checker accepts proofs that these rules are enough for any
  number of workers. A [writer has the lock alone](../../tests/dependent/theorems/locks.lyr)
  and no holder sees a part of another value. The
  [strong count](../../tests/dependent/theorems/counts.lyr) is the number of handles, and
  the value ends once, with the last of them.
- **One order for all threads.** The search and the proofs take this for granted. The
  [litmus test](../../tests/compiler/files/README.md) tries it with real threads.

None of them says that a waiting worker gets the lock, since others can come before it each
time. One [program](../../tests/compiler/schedules/patient.lyr) keeps a mutex for about a
second, and its caller waits. When a wait ended after 16,777,216 turns, this program always
stopped with `Not completed: mutex stalled`, although no worker was stuck.
