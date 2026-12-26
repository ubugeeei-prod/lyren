# What a core library needs

[Plan of the standard library](surface.md)

The [plan](surface.md) lists every module and what each one waits for. This page is about
the part of it that ordinary programs reach for first: what the core libraries of Go, Rust
and MoonBit have, what `lyren/std` has of that today, and in which order the rest comes.
Each step ends with programs that measure the new module against these three languages, and
what makes Lyren slow there is repaired before the next step.

Read on 2026-12-26: the standard library of go1.27.5, `core`, `alloc` and `std` of Rust
1.100.1, and `moonbitlang/core` of moon 0.1.20261218.

## Order

| Step | Module | Go | Rust | MoonBit | Why it stands there | State |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | [`vector`](next/vector.md): search, sort, retain, remove | `slices`, `sort` | `slice`, `Vec` | `array` | Every program keeps items in a row, and the steps below are built on one | done, but for [adding several items](#what-the-language-lacks) |
| 2 | `hash_map` and `hash_set` that change in place | `map` | `HashMap`, `HashSet` | `hashmap`, `hashset` | The [map](next/map.md) of today is a tree, so each look takes a walk of comparisons and each change new nodes | next |
| 3 | `text.builder` | `strings.Builder`, `bytes.Buffer` | `String` | `StringBuilder`, `buffer` | A text of many parts copies the first ones again and again | |
| 4 | `heap` | `container/heap` | `BinaryHeap` | `priority_queue` | Schedulers and searches for the shortest way need the least item over and over | |
| 5 | `deque` | `container/ring` | `VecDeque` | `deque` | The [queue](next/queue.md) of today makes a cell for each item and takes from one end alone | |
| 6 | `encoding.base64`, `encoding.csv`, `encoding.json`, `checksum` | `encoding/...`, `hash/crc32` | none | `encoding/...`, `json` | Programs trade data with others. The [S0 libraries](README.md) have the rules and the cases | |
| 7 | `num.big` | `math/big` | none | `bigint` | [Exact numbers](next/exact.md) stop at 128 bits | |
| 8 | `testing.sample`, `testing.bench` | `testing/quick`, `testing.B` | none | `quickcheck`, `bench` | The programs that measure the steps above keep their own clocks | |

What the three have and `lyren/std` has too: options and results, orders, lists, sets and
maps in order, queues, texts with `split`, `trim` and `replace`, reading and writing of
numbers, bits, mathematics, random numbers, times, paths and files. The
[index of the modules](next/README.md) names them.

What stays out: a type of its own for shared cells (`Rc`, `Ref`), since a loan does most of
that, and `lazy`, which [functional.md](functional.md) decides.

## Speed

The [programs](../../.x/bench/std/README.md) do the same work in each language and have to
print the same line. The times are for a whole process on Linux x86-64, the lowest of 7 and
in brackets the median, in milliseconds.

| Program | Lyren | Go | Rust | MoonBit |
| --- | ---: | ---: | ---: | ---: |
| `sort`: `sort_unstable` of 1,000,000 numbers | 252.0 (259.2) | 135.5 (136.0) | 20.4 (26.4) | 104.9 (107.3) |
| `stable`: `sort` of 500,000 records by a key | 363.2 (374.5) | 135.4 (142.4) | 9.3 (9.9) | 99.8 (104.7) |
| `search`: 2,000,000 searches in 100,000 numbers | 437.2 (456.9) | 232.0 (242.2) | 33.7 (36.9) | 258.3 (275.3) |
| `sweep`: `retain`, `reverse`, `rotate` and `dedup` of 3,000,000 numbers | 107.7 (116.6) | 78.5 (84.3) | 21.4 (23.4) | 30.5 (32.1) |

Before step 1 the same programs took 1,409, 2,153, 2,297 and 276 ms. The
[report](../../.x/bench/performance.md#a-vector-in-place--2026-12-26) says what changed.

What is left, in the order of what it costs:

- Each function that calls another one first asks whether the stack has room for it, and
  each access to the memory compares the address with its end.
- The order is a function that the sort calls for each pair. Coda writes only functions of
  a few blocks in place of a call, and a comparison of two loans has more.
- `sort` turns neighbors round in place, where the other three merge through a second
  array.

## What the language lacks

- **A name for `alloc_error`.** `vector.push` gives an element back with its cause when
  storage is refused. A function that pushes several has no type to say so, and that keeps
  `insert`, `extend` and `split_off` out of step 1.
- **More instances.** A program has at most 192
  [instances](../generate/limits.md) of generic functions. One that sorts by many orders
  written where they are used reaches that.
- **Truth values in a text.** `"${b}"` reads numbers and texts, but no `bool`.
