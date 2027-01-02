# Rules of mutexes

What the [checker](README.md) asks of `mutex a` and its guards, after
[chapter 21](../.x/spec/21-resources.md#counted-owners-and-synchronization).
[MEM.SHARE](../.x/tests/ownership/sharing/guards.lyr) shows the rules.

```lyren
let env.core.bool.(bool, false, true)
let env.core.effect.(state)
let env.core.mem.(mut, ref)
let env.core.num.(u32)
let env.core.proof.(refine)
let env.core.result.(err, ok)

let ledger :=
  refine (u32, u32) (| (free, used) -> (free + used = 8) ∧ (free < 9) ∧ (used < 9))

let take : ref (mutex ledger) -> bool / state :=
  | m -> match mutex.try_lock m with
    | ok held -> (
      let g := mut held;
      let (free, used) := mutex.get g;
      match free with
        | n when 0 < n -> (
          let _ := mutex.write g (n - 1, used + 1);
          true
        )
        | _            -> false
    )
    | err _   -> false
```

Whoever locks the mutex finds two numbers that make eight, and has to leave two that do.
With `used` in the place of `used + 1` the write is `rejected type`. Nothing tests the
condition when the program runs.

## Operations

| Operation | Type |
| --- | --- |
| `mutex.new` | `a -> mutex a` |
| `mutex.lock` | `ref {r} (mutex a) -> result (guard a) (lock_error a) / async, state r` |
| `mutex.try_lock` | `ref {r} (mutex a) -> result (guard a) (lock_error a) / state r` |
| `mutex.get` | `ref (guard a) -> a / state r` |
| `mutex.write` | `mut (guard a) -> a -> a / state r` |
| `repair` | `(a -> bool) -> recovery a -> bool / state r` |

`new` moves its argument into the mutex. `write` takes the next value and
returns the old one. The checker admits a cell or a strong or weak counted
handle as well as values that copy. Both `get` and `repair` need a copy. The mutex
drops the value it still holds when it ends. The [ownership cases](../.x/tests/ownership/sharing/mutexes.lyr)
check the order of both destructors and a weak upgrade after the last release.

The checker rejects [a second `try_lock` on the same name](../../tests/soundness/ownership/mutex_relock.lyr)
while the first guard is live, even through a `ref` input. [Drop the guard](../../tests/soundness/ownership/mutex_relock_twin.lyr)
before trying again. When different names hide the reentry, the
[run reports it](../../tests/soundness/ownership/mutex_taken_twice.lyr).

`try_lock` gives `err busy` immediately if another worker holds the mutex.
`lock` can wait for that worker to release it, so the caller needs `async`
even when the mutex is free. The wait ends before either kind of guard
exists. Reentry gives `err reentrant`. A poisoned mutex gives
`err (poisoned h)` with exclusive access through `h`.

Storage reachable through a replacement must live as long as the storage
the guard already reaches. The guard may end before the mutex. See the
[short arena](../../tests/soundness/effects/mutex_short_arena.lyr) and its
[twin](../../tests/soundness/effects/mutex_same_arena.lyr).

A guard may be of any of [several mutexes](../../tests/soundness/ownership/mutex_of_two.lyr),
and its type tells only which storage ends first. So the loans of the guard decide. Each
mutex that it may lock has to be a local that began in the scope of the arena and holds
storage of it already. A function that takes a loan as an input knows no such mutex, so
in the scope of an arena of its own it writes no storage of that arena into any. The same
holds for a [function that is given the guard](../../tests/soundness/ownership/mutex_stored_by_helper.lyr).

`drop g` ends a guard early. Otherwise the guard ends with its scope,
including on failure. A guard dropped by failure after a successful write
poisons the mutex. Failure while computing the first replacement leaves
the old value intact and the guard clean. An `attempt` that catches a failure
inside the guard's scope leaves that guard live.

## Reader-writer locks

`rw_lock.new x` moves `x` into an `rw_lock a`. Several workers can hold
`read_guard a` at once. A writer needs exclusive access and receives the
same `guard a` as a mutex writer.

| Operation on `ref {r} (rw_lock a)` | Result | Effects |
| --- | --- | --- |
| `rw_lock.try_read_lock` | `result (read_guard a) (lock_error a)` | `state r` |
| `rw_lock.read_lock` | `result (read_guard a) (lock_error a)` | `async, state r` |
| `rw_lock.try_write_lock` | `result (guard a) (lock_error a)` | `state r` |
| `rw_lock.write_lock` | `result (guard a) (lock_error a)` | `async, state r` |

`rw_lock.get` copies through either guard. `rw_lock.write` replaces the
value through a mutable exclusive guard. A read request that finds poison
also takes exclusive access, returning `err (poisoned h)` for [repair](#recovery).
No other reader can observe the payload during recovery.

The [checker](../.x/tests/ownership/sharing/readers.lyr) rejects another
acquisition through the same name while the loan is needed for unlocking.
This includes an unopened result, a [nested tuple](../../tests/soundness/ownership/rw_nested_reader.lyr),
a [wildcard](../../tests/soundness/ownership/rw_unnamed_reader.lyr) until its
arm ends and an [earlier argument](../../tests/soundness/ownership/rw_reader_in_argument.lyr)
until the call takes it. A pending future that only borrows the lock
holds no guard. Matching `err busy` also rules out a guard.
To switch from reading to writing, drop the reader, acquire the writer
and read again. Another writer may have intervened. Reentry through an
alias that the checker cannot resolve gives `err reentrant` at run time.
Sharing a loan across workers requires [both send and sync](sharing.md)
of the payload.

No request has priority. Readers that overlap without a gap can keep a
writer waiting for as long as they go on. A wait has no limit of time, as that
for a mutex has none. If a thread [ends with the lock](../generate/counts.md#a-holder-that-ends),
the program ends as well. All others wait while a holder computes, so do
long work before you take the guard.

## Recovery

`lock_error a` can hold a recovery handle. Until a match rules that out,
the whole error keeps the loan and follows the guard rules below. Matching
`poisoned h` gives the handle its type. It admits `mutex.get` and
`mutex.write` just like a guard. Only a recovery handle admits `repair`.

```lyren full
let env.core.(
  bool.(bool, decide_bool, false),
  effect.(state),
  mem.(mut, ref),
  num.(u32),
  result.(err),
)

let valid : u32 -> bool :=
  | n -> decide_bool (n = 8)

let fix : ref (mutex u32) -> u32 -> bool / state :=
  | m n -> match mutex.try_lock m with
    | err (poisoned held) -> (
      let h := mut held;
      let _ := mutex.write h n;
      repair valid h
    )
    | _                   -> false
```

`repair` (also `mutex.repair`) consumes the handle and runs a named,
pure, total function on a copy of the current payload while the mutex is
still locked. It returns the check's answer and releases the mutex. Only
`true` clears poison. A failed check, a drop, `err _` or an exit by failure
leaves poison in place. Edits survive all these exits. In the
[recovery cases](../.x/tests/ownership/sharing/recovery.lyr), writing `7`
leaves `7` visible under a recovery handle. Writing `8` and passing the check
lets the next caller read `8` through an ordinary guard.

## Conditions

The condition is the [refinement](refinements.md) in the type of the contents. `new` and
each `write` take a whole value, so each needs a proof, as an argument does. So the
condition holds at every moment, and a guard may end anywhere: early, at the end of a
scope or by a failure. An update of several steps computes in locals and writes once.

A second condition says which contents may [follow others](transitions.md) in a write.

A `ref (mutex ledger)` is no `ref (mutex (u32, u32))`, and neither are their guards, since
whoever has one could write any two numbers.

## Guards

- A guard has the loan of its mutex, so the mutex can neither end nor move before it.
  Unlocking uses that loan even if the guard is unused. An `err _` pattern
  releases a recovery handle at arm exit. To end the loan inside the arm,
  name the error and drop it first.
  A [payload view](sharing.md#borrowing-the-payload) lends such a place.
  In `mutex.try_lock (arc.view x)` the guard keeps the loan of `x` until it
  ends. A temporary mutex made for the call has no such owner.
- It never copies. No write and no `mem.swap` replaces it.
- No task, future or function value captures one, no type parameter stands for one, and
  no declared record or sum holds one. Their types would not show it.
- No name has a guard or a loan of one where its function waits. A guard
  that [an earlier argument](sharing.md#suspension) holds also prevents
  a wait, including a call to `mutex.lock`. A new acquisition after
  `drop g` is allowed. For other suspensions the checker is conservative
  about unnamed results. Keep the guard in a helper and await in its caller.
  A call through a letter may wait, so it is refused under a guard. It passes if the
  row of that function keeps the wait out, as in
  [`(u32 -> u32 / (¬async, e))`](../.x/tests/effects/rows/excluded.lyr).

A shared loan of a mutex goes to another task if its contents may.
The [native generator](../generate/counts.md#shared-mutexes) can share
plain words across workers. The evaluator runs on one thread.

## Not yet

- Parking a waiting task and the import `env.std.mutex`.
- A loan of the contents, which chapter 21 calls read. `mutex.get` copies them.
- Other owners, linear duties and contents that hold a loan or a function.
- Checking a payload that cannot copy, anonymous checks and explicit
  `recovery a` annotations.
