# A row with two ends

[Standard library modules](modules.md)

`env.std.deque` keeps items in a row that takes and gives them at the front and at the back.
None of the four asks how many items there are, so it serves for jobs that wait, for the
last steps that a program can undo and for a window that moves over a long input. The
[vec](vec.md) has one such end, and the [heap](heap.md) gives the least item first.

```text
$ cat history.lyr
let env.std.(deque, deque.(deque))

let r := arena 100000

let main :=
  | () -> (
    let done : deque string := mut (deque.empty_in r);
    remember "open the door"    done;
    remember "light the lamp"   done;
    remember "sweep the floor"  done;
    remember "water the plants" done;
    log (deque.look told "to undo:" done);
    undo done;
    remember "feed the cat" done;
    undo done;
    undo done;
    undo done;
    undo done
  )

// Keep the last three steps. The oldest one goes at the front.
let remember : string -> mut (deque string) -> () / alloc, fail oom, state, diverge :=
  | step done -> (
    deque.push_back step done;
    match deque.size done > 3 with
      | true  -> (
        let _ := deque.pop_front done;
      )
      | false -> ()
  )

let undo : mut (deque string) -> () / state, log :=
  | done -> match deque.pop_back done with
    | none      -> log "nothing to undo"
    | some step -> log "undo ${step}"

let told : string -> ref string -> string :=
  | line step -> "${line} ${step},"
$ lyr exec history.lyr
to undo: light the lamp, sweep the floor, water the plants,
undo water the plants
undo feed the cat
undo sweep the floor
undo light the lamp
nothing to undo
value ()
```

`d` is a deque. The first item stands at the front, and n counts the items in front of a
place, so `at 0 d` is the first one.

| Function | Answer |
| --- | --- |
| `size d` | How many items the deque has |
| `at n d` | A loan of the item behind the first n, or `none` |
| `first d`, `last d` | A loan of the item at the front or at the back, or `none` |
| `look step start d` | `start` with a loan of each item taken in by `step`, the first one first |

| Function | Change |
| --- | --- |
| `empty_in r` | A new deque, whose storage comes from the provider `r` |
| `push_back x d`, `push_front x d` | The deque has one item more, at that end |
| `pop_front d`, `pop_back d` | Gives the item at that end, or `none` |
| `replace n x d` | `x` stands where the item behind the first n did. Gives that one, or `none` and drops `x` if there was none |
| `swap i j d` | The items behind the first i and the first j trade places |
| `rotate n d` | The first n items go behind the others |
| `truncate n d` | The first n items stay |
| `clear d` | No item stays |

`swap`, `rotate` and `truncate` change nothing where a number reaches past the last item.

- **A queue without an end.** What leaves makes room for what comes. So as many items as
  you like may go through a deque, and its storage only has to hold those that wait at one
  time. The [queue](queue.md) is a value instead: a program can keep an old one, and each
  item has a cell of its own.
- **Loans.** What `at`, `first` and `last` give is a loan of the deque. It cannot change
  [while that is in use](../../tests/stdlib/deques/kept.lyr), and a deque behind a `ref`
  [cannot change at all](../../tests/stdlib/deques/shared.lyr). To change an item take it
  out and put it back, or give another one to `replace`.
- **Boxes.** An item may be a text, a box or a record with either, and each leaves the
  deque [once](../../tests/stdlib/deques/owned.lyr). `at`, `first` and `last` lend a box
  [where it lies](../../tests/stdlib/deques/lent.lyr).
- **Storage.** The slots stand in one vec, which grows to twice its size when all are
  taken. No other change asks for storage, and nothing gives it back before the deque ends,
  not even `clear`.
- **Refused storage.** A push fails with `oom` where the provider refuses. The deque
  [has what it had](../../tests/stdlib/deques/refused.lyr), also in its order where the
  row goes round, and the new item is gone.

[deque.lyr](deque.lyr) lets the row go round in the vec. It knows the slot of the first
item and how many there are, and behind the last slot the row goes on at the first one. The
number of slots is a power of two, so a mask finds the slot of an item and nothing divides.
When the vec grows, the row broke off somewhere, and the shorter of its two parts moves.
A slot is an `option`, so an item can leave it without another one in its place. For a
number that makes the slot twice as large.

`rotate` of a full row changes one number. Otherwise it moves the items on the shorter side
one by one through the free slots.

The lines of twelve [walks](../../tests/stdlib/deques/walks.lyr), each of many changes to a
deque, come from a model in Python. [Laws](../../tests/stdlib/deques/laws.lyr) runs what
[chapter 46](../.x/spec/46-library-laws.md#a-row-with-two-ends) says. The
[transcript](../../tests/stdlib/deques/transcript.txt) runs all of them as native programs.
[Speed](core.md#speed) has the times beside three other languages.
