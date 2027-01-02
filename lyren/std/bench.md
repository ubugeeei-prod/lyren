# Benchmarks

[Standard library modules](modules.md)

`env.std.testing.bench` says how long one run of a function takes, from less than a
nanosecond to some seconds. Is a change worth it, and which of two ways is shorter?

```text
$ cat hashes.lyr
let env.core.array.(vec)
let env.core.effect.(diverge, state)
let env.core.mem.(alloc, arena, mut, ref)
let env.core.num.(u32, u64)
let env.core.text.(str, string)
let env.std.(hash, testing.bench, vec)

let main :=
  | () -> (
    let r  := arena 1000;
    let xs := mut (vec.empty_in r ());
    fill 0 xs;
    bench.run "mix a number" (| n -> hash.mix (u64 n));
    bench.run "sum of 1000" (| n -> sum 0 (u64 n) xs);
    bench.run "text of a number" width
  )

let fill : u32 -> mut (vec u64) -> () / alloc, state, diverge :=
  | n xs when n < 1000 -> (
    let _ := vec.push (u64 n) xs;
    fill (n + 1) xs
  )
  | _ _ -> ()

let sum : u32 -> u64 -> ref (vec u64) -> u64 / diverge :=
  | i total xs when i < vec.len xs -> sum (i + 1) (total + xs[i]) xs
  | _ total _ -> total

let width : u32 -> u64 :=
  | n -> (
    let text := "${n}";
    u64 (str.len (string.view text))
  )
$ lyr run hashes.lyr
1.08 ns (1.08 ns)  50 x 5556473  mix a number
 241 ns ( 242 ns)  48 x 25861  sum of 1000
19.7 ns (20.2 ns)  46 x 324442  text of a number
value ()
```

A line has the time of a run in the shortest round and in brackets that in the middle
one, then how many rounds there were of how many runs, and the title.

| Function | What it does |
| --- | --- |
| `run title body` | Measures `body` and writes such a line |
| `measure body` | Gives a `timing`: `lowest` and `median` in picoseconds, `rounds`, and the `runs` of each |
| `shown n` | So many picoseconds with three digits and a unit |

`body` takes the number of the run, from 0 on in each round, and gives an `u64`.

- **Give a number that depends on the work.** The compiler leaves out what nobody uses.
  The module adds the numbers up and looks at the sum, so all that they depend on has to
  run. The length of a list depends on less than its items do.
- **Take the number of the run.** Work that is the same each time may be done once for
  all runs. The sum above starts with `n`, which is enough. A body with nothing to do shows
  what the loop itself takes, 0.4 ns on this machine.
- **Prepare outside.** What the function around `body` makes takes no part, as `xs` above.
  What `body` changes, it has to make anew, and the time for that counts. Measure the
  making alone, too, and take it away.
- **Rounds.** A clock tells little about one short run. First, rounds of more and more
  runs find out how many of them take 5 ms. Then come at least five rounds, and more until
  they have taken 300 ms or are 60. The title comes last, once all is over.
- **The shortest round** is the one to compare. Something else on the machine makes a
  round longer and never shorter. If the one in the middle is far above it, the machine had
  other work, so measure again.
- **A native program.** The evaluator is far slower and soon ends at its limit.
  `lyr run` and `lyr build` make the same program. The clock is one of the few
  things that a program can ask of the system and still go
  [through Coda](../generate/program.md#through-coda). One that also reads a file or
  its arguments runs without these passes, and the times are those of that program.
- **A clock of its own.** The row has `clock`, so a test may
  [answer](../.x/spec/28-computation.md) `take_time` itself.
  [timings.lyr](../../tests/stdlib/testing/timings.lyr) does, and gets the same line on
  each machine.

The [benchmarks of the library](../../.x/bench/std/README.md) time whole programs
instead, beside the same ones in other languages.

## Not yet

- Nothing keeps the times of an earlier version, so no line says what changed.
- No way to stop the clock within a run.
- It counts no storage. The [events](../generate/runtime.md) of a test do.
