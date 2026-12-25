# Random numbers

[Library modules of the next dialect](README.md)

`env.std.random` has three published generators. A program names one and gives it
a seed, and the same seed gives the same numbers on every machine.

```text
$ cat dice.lyr
let env.std.random

let two_dice : random.source -> string / diverge :=
  | s -> match random.between 1 6 s with
    | (a, rest) -> match random.between 1 6 rest with
      | (b, _) -> "${a} and ${b}"

let main :=
  | () -> two_dice (random.xoshiro 2026)
$ lyren exec --next lyren/std/next/{num,num/u32,num/u64,hash,random}.lyr dice.lyr
value "6 and 1"
```

A `source` is the state of a generator and has one owner. A draw takes it and
gives the next one beside the number. A second draw from the same source is an
ownership error, so no program uses one number twice by mistake.

| Function | Answer |
| --- | --- |
| `split_mix seed` | A source of SplitMix64: quick, with a state of one word |
| `pcg seed stream` | A source of PCG32: small, with 2^63 streams for one seed |
| `xoshiro seed` | A source of xoshiro256\*\*: for long runs |
| `next s` | 64 bits |
| `up_to most s` | A number from 0 to `most`, both included |
| `between a b s` | A number from `a` to `b`, both included and in either order |
| `unit s` | An `f64` from 0 up to 1, without the 1 |
| `chance p s` | Whether an event of the probability `p` happens |
| `task n s` | A source for the task with the number `n`, while `s` stays as it is |

- Each number of `up_to` and `between` is as likely as any other. They draw again
  where a number would favor some, less than twice on average. No number of draws
  is certain to be enough, so their type says `diverge`.
- For a number below `n` write `up_to (n - 1)`, or `between 0 (n - 1)`. There is
  no function for it, since nothing lies below 0.
- `chance` never happens at 0 or less and always at 1 or more. A NaN is no
  probability, and nothing happens at one.
- Tasks that run at the same time take `task 0 s`, `task 1 s` and so on. Their
  numbers look unrelated to each other and to those of `s`. The same number and
  the same state give the same source again.
- PCG32 gives 32 bits at a time. `next` takes two of them, the low half first.
- **No secrets.** Whoever sees a few numbers can work out the others. A key or a
  token needs the random numbers of the system, which `random_bytes` of
  [`env.std.host`](host.md) gives.

## Items of a list

`env.std.random.items` has one function for a [list](list.md):

```text
$ cat drawn.lyr
let env.std.list.(build)

let env.std.random

let env.std.random.items

// The winner among so many tickets, which are numbered from 100 on.
let winner : u32 -> random.source -> string / diverge, alloc, fail :=
  | tickets s -> match items.choice (build tickets numbered) s with
    | (some ticket, _) -> "ticket ${ticket}"
    | (none, _)        -> "no ticket was sold"

let numbered : u32 -> u32 :=
  | n -> n + 100

let main :=
  | () -> (winner 40 (random.split_mix 7), winner 0 (random.split_mix 7))
$ cd lyren/std/next
$ lyren exec --next --native cmp.lyr list.lyr num.lyr num/u32.lyr num/u64.lyr hash.lyr random.lyr random/items.lyr drawn.lyr
value ("ticket 132", "no ticket was sold")
```

`choice xs s` gives one item, each with the same chance, or `none` for an empty list,
and the source behind its draws. It uses the list up, drops the other items and draws
once for each item after the first one, since only the end of a list tells how many there
are. A native program has lists of `u32` alone so far.

## Evidence

[vectors.lyr](../../../tests/next/random/vectors.lyr) has the first numbers that the
authors of SplitMix64 and PCG32 publish. The words of xoshiro256\*\* come from a
program in Python that gives the published numbers for the state 1, 2, 3, 4. A task
of `split_mix` gives what Java's `SplittableRandom` gives after its `split`.
[ranges.lyr](../../../tests/next/random/ranges.lyr) asks for both ends of each range,
and [rolls.lyr](../../../tests/next/random/rolls.lyr) counts the eyes of a die. The
[transcript](../../../tests/next/random/transcript.txt) runs them and shows the error
for a source that is used twice.

Python made the same [choices](../../../tests/next/items/transcript.txt) from lists of 0
to 33 items, and the same 5,000 choices from five items. Those from three items run in the
reference evaluator too.

## Limits

- **Shuffling.** It gives a list and a source, and a native program cannot give a pair with
  a list in it yet. So there is no `shuffle`.
- **Long native runs.** A program has fuel for about 900,000 calls of `next` of
  PCG32, 1,200,000 of the other two, and 370,000 of `between`. Then it ends with
  `Out of fuel`.
