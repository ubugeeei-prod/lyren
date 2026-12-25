# Queues

[Library modules of the next dialect](README.md)

`env.std.queue` holds values that wait in a row. The one that came first leaves first,
as visitors at a counter, jobs of a worker or the places that a search has yet to look
at.

```text
$ cat tickets.lyr
let env.std.queue
let env.std.queue.(first, nobody)

let main :=
  | () -> (
    let waiting :=
      queue.empty ()
        |> queue.push "Ada"
        |> queue.push "Leo";
    match queue.pop waiting with
      | nobody -> log "nobody came"
      | first (name, row) -> (
        log "${name} is first, ${queue.size row} behind";
        row
          |> queue.push "Mio"
          |> served
      )
  )

// How many wait has no bound that the types show, so this may go on for ever.
let served : queue.queue string -> () / log, alloc, fail oom, diverge :=
  | row -> match queue.pop row with
    | nobody -> log "closed"
    | first (name, rest) -> (
      log "then ${name}";
      served rest
    )
$ lyren exec --next lyren/std/next/cmp.lyr lyren/std/next/list.lyr \
    lyren/std/next/queue.lyr tickets.lyr
Ada is first, 1 behind
then Leo
then Mio
closed
value ()
```

| Function | Answer |
| --- | --- |
| `empty ()` | A queue where nobody waits |
| `q \|> push x` | `q` with `x` behind all others |
| `pop q` | `first (x, rest)`, or `nobody` |
| `peek q` | A loan of the item that `pop` would give, or `none` |
| `is_empty q`, `size q` | Whether nobody waits, and how many do |
| `of_list xs`, `to_list q` | The items in the order in which they leave |

- `push`, `pop` and `to_list` use the queue up, so there is one queue at a time and an
  item leaves it once. `peek`, `is_empty` and `size` take a loan.
- `pop` says `nobody` where a queue is empty. Nothing stops the program.
- A queue has no limit of its own. What bounds it is its storage, and `push` and `pop`
  both name `alloc, fail oom`.
- It belongs to one task. Handing values to another task is not here.

A queue is two lists, the items that leave next and the latest ones the other way
round. `push` takes one slot. When the first list runs out, `push` or `pop` turns the
second one round, which takes one slot for each of its items, once in the life of an
item. So `n` items come and leave in `2 * n` slots, and
[cost](../../../tests/next/queue/cost.lyr) shows that ten do in 20 and not in 19. One
call may take as many steps as items wait, so a program with a deadline for each call
needs another queue. `peek` and `is_empty` look at the first item alone, and `size`
counts them all.

The [walks](../../../tests/next/queue/walks.lyr) make sixteen rows of twelve calls and
[looks](../../../tests/next/queue/looks.lyr) asks queues without items, with one and
with more. Their lines come from a queue in Python. The
[transcript](../../../tests/next/queue/transcript.txt) runs them, and shows the error
for a queue that is [used twice](../../../tests/next/queue/moved.lyr).

A native program has queues of `u32` alone so far, and calls every function but `peek`.
