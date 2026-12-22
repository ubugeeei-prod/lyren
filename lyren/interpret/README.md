# Reference evaluator

This library runs a next-dialect unit that the
[next-dialect checker](../elaborate/) accepted and observes it from
outside the program: each guard entry, the arm each guarded match
selects, each resource it destroys and where. It is the evaluator that
[pure guards](../.x/spec/06-guards.md) and the built-in interpreter of
[checked execution](../.x/spec/30-execution.md) describe, for the
checker's fragment. It trusts the checker's verdict, so run the checker
first.

Like the checker, the evaluator loads the tree image that the parse
filter wrote. Concatenate `lyren/syntax/arena.lr`, then `tree.lr`,
`words.lr` and `print.lr` from [lyren/elaborate](../elaborate/), then
these files in this order with one LF between files.

1. [arena.lr](arena.lr) holds the registers, tables, limits, outcomes and
   events.
2. [values.lr](values.lr) makes values and resources and drops them.
3. [evaluate.lr](evaluate.lr) evaluates names, calls, groups and
   sequences in frames of bindings.
4. [guards.lr](guards.lr) runs matches and their guards.
5. [records.lr](records.lr) constructs records field by field.
6. [run.lr](run.lr) calls `main` and checks that nothing leaked.
7. [observe.lr](observe.lr) reports a run in one line.

Append [main.lr](main.lr) for the filter. Request `R` runs the unit in
the image that follows it, and request `L` runs it the same way and also
lists the text of each log entry, in order, after `logs`. When the unit
calls `default`, the
resolutions that the checker's request `E` wrote for the same image
follow the image. Each must name an application in the image and a
nominal declaration of the unit, the table must end the input and hold at
most 256 records, or nothing runs and the filter prints
`unsupported tree`. Trimmed, the filter takes 52,419 bytes and 12,726
of C0's 21,999 tokens.

```text
$ printf I | cat - lyren/.x/tests/guards/fallback.lr | parse > fallback.image
$ printf C | cat - fallback.image | elaborate
accepted
$ printf R | cat - fallback.image | interpret
entries 1 body recover drops recover value 2
```

The guard ran once and failed, the fallback arm took the payload, and
`recover` dropped it when its call ended. main gave 2.

## Ownership at run time

Only a value of a nominal type, or an option that holds one, is a
resource and moves. Every other value is shared by all of its uses. Each
call has a frame of bindings. An owner drops what it still holds when its
frame ends, in reverse order of acquisition, and a view never does.

- An argument for a `ref` or `mut` input is lent: a place stays with its
  owner and the callee's binding is a view. Any other argument moves, and
  the callee owns it. An implicit input such as `{e : effect}` takes no
  argument, since effects are not values.
- A clause value runs in a frame of its own, like a declared function,
  and its drops count for the declaration that calls it.
- `future e` keeps `e` unevaluated. `.await` runs it in a frame of its
  own, which sees the unit's declarations but no local of the place that
  made the future, and gives its value.
- A cell moves like a resource and dropping it drops its contents.
  `cell.set` lends the cell, replaces the contents in place, so every
  loan sees the write, and drops the old contents in the running call. A
  cell made for the write alone is dropped after it.
- A match evaluates its subject once and a hidden binding owns it. An
  arm's binder is a view of the payload, or of the whole subject for a
  lone name.
- A guard runs once and its entry is recorded. When it fails, the arm's
  views are discarded and nothing is destroyed. The next arm sees the
  original owner intact.
- When the guard holds, or the arm has none, the view becomes the owner
  and the hidden owner gives up what the view holds. Then the body runs.
  Whatever no arm took is dropped when the match ends.
- After `main` returns, its value is dropped and every resource must have
  been dropped exactly once.

## Construction

A nominal value is a new resource that holds its representation. A plain
`new u32` takes the representation as given. With constructor clauses,
as in `new u8 with | () -> 3 | (n : u8) -> n`, the argument selects the
clause whose input takes its kind: `()` takes unit, `u8` and `u32` take a
number, and a nominal input the value of its declaration. That clause
runs in a frame of the nominal declaration, which owns the argument, and
its body gives the representation. `main` reports such a value with its
declaration and representation, as `value retry_count 3`. The scalar
constructors `u32` and `u8` give their numeral.

The checker selects a clause by the argument's type, which this
evaluator does not keep. When the kind fits two clauses, as a number fits
both a u8 and a u32 input, the call is unsupported rather than guessed.

A `default ()` call that the checker resolved constructs its target
exactly as applying that type to `()` does, through the same unit entry
and with no dictionary in between, so `default ()` at `retry_count`
reports `value retry_count 3` like `retry_count ()`. Without its
resolution the name `default` has no value and the run is unsupported.

A record runs its construction in two passes. The explicit fields are
evaluated once, in source order, in the caller's scope. Then each field
in declaration order either keeps its explicit value or runs its
initializer, in a frame of the record's declaration that sees only the
fields bound before it, so an overridden initializer never runs. The
record holds the field values and drops them, in order, after its own
resource. `main` reports a record by label, as in
`value size (width 512, height 512)`.

## Failure

`fail x` raises `x` as the declared failure of the call, as
[effects and handlers](../.x/spec/21-resources.md#effects-and-handlers)
describe. No handler runs in this fragment, so the failure unwinds to
main's caller, and the run reports what
[checked execution](../.x/spec/30-execution.md#integrated-mode) calls an
expected program failure:

```text
$ printf L | cat - sequence_stop.image | interpret
entries 0 body - drops - logs before failed "stop"@217
```

- Evaluation stops at the raise. A sequence runs its next element, a
  call its next argument and its body, and a match its arms only after
  what comes before completes, so the log after the failure never runs.
- Failure is an exit for ownership. Each frame the failure leaves drops
  what its owners still hold, in reverse order of acquisition, and those
  drops count for the frame's declaration. When an argument fails, the
  call never starts, and the caller drops the arguments it already gave.
  When a record's initializer fails, the record's frame drops the field
  values it holds, and the record never exists.
- The failure owns its value. After main's frame is gone the run drops
  it, so `fail (reason 7)` reports `drops end failed reason 7@199`.
- The events before the raise stay. The line ends with the failure
  instead of main's value and with the offset of the `fail` that raised
  it.

A raise is not an outcome: an invalid drop or a leak found while the
failure unwinds still ends the run as `invalid`.

## Outcomes

A run that does not complete prints its outcome, its detail and the
source offset, as in `invalid 2@318`.

| Outcome | Detail |
| --- | --- |
| `invalid` | 1 a moved value was used, 2 a resource was dropped twice, 3 one leaked, 4 no arm matched |
| `unsupported` | 1 an expression, 2 a call, 3 a loan used as a value, 4 no `main` of unit |
| `limit` | 1 declarations, 2 bindings, 3 events, 4 resources, 5 values, 6 steps, 7 depth |

An invalid outcome means the checker accepted a unit it should have
rejected. A missing feature and an exhausted limit never count as a
completed run or a failure. Once a run raised a failure or ended, a
missing feature that only reflects the value it did not give is no new
outcome.

## Limits and cost

| Limit | Bound |
| --- | --- |
| declarations | 1,024 |
| bindings | 512 |
| events | 512 |
| resources | 2,048 |
| values | 4,096 records of 16 bytes |
| steps | 200,000, plus one per declaration a name lookup scans |
| depth | 40 nested evaluations |
| resolutions | 256 resolved `default` calls, read before the run |

The arena takes 92,224 bytes beside the syntax arena. A value is never
freed during a run, and a top-level value is evaluated again at each use.

## Not yet

Partial application, clause values and futures that use a local of
their surroundings, suspension itself, loans as values, products other
than records, field projection, sums beyond `option`, local `let`,
effects other than `log` and `fail`, handlers of a failure, destructors
with effects, constructor clauses and top-level values that hold
resources are missing. The [execution suite](../../tests/compiler/execution/)
keeps a clause value that uses an input of its surroundings as an
unsupported run.
