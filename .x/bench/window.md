# Items of a window · 2026-12-27

An Apple M3 Pro with other work on it. This program sums up to 1,024 words a million times
and takes four in a round:

```lyren
let env.core.(
  array.(slice),
  effect.(diverge, state),
  mem.(mut, stack),
  num.(u32),
)

let fill : mut (slice u32) -> u32 -> () / state :=
  | xs i when i < slice.len xs -> (
    xs[i] := i * 2654435761;
    fill xs (i + 1)
  )
  | _ _ -> ()

let total : slice u32 -> u32 -> u32 -> u32 -> u32 / diverge :=
  | xs m i acc when 3 < slice.len xs ∧ i < slice.len xs - 3 ->
    total xs m (i + 4) (acc + (xs[i] + xs[i + 1] + xs[i + 2] + xs[i + 3]))
  | _ _ _ acc -> acc

let once : slice u32 -> u32 -> u32 -> u32 -> u32 / diverge :=
  | xs long limit acc when long ≤ slice.len xs -> total xs[0..long] limit 0 acc
  | _ _ _ _ -> 0

let rounds : slice u32 -> u32 -> u32 -> u32 / diverge :=
  | _ 0 acc  -> acc
  | xs n acc ->
    rounds xs (n - 1) (once xs (1020 + 4 * (n & 1)) (1024 - 4 * ((n + 1) & 1)) acc)

let main :=
  | () ->
    let xs := mut (stack.array u32 1024)
    let _  := fill (mut xs[0..1024]) 0
    rounds xs[0..1024] 1000000 1
```

The checker proves the four indices, but `next_coda` does not read these proofs and writes
four checks. [`ranges`](../../coda/graph/bounds.md#items-of-a-window) now finds that they
hold. 25 runs in turn, in milliseconds with the start of the process:

| Program | Median | Shortest |
| --- | ---: | ---: |
| Before | 381.5 | 368.8 |
| After | 311.8 | 302.3 |
| The same loop in C, `clang -O2` without vectors | 95.1 | 90.6 |
| In C with NEON, one vector a round | 112.0 | 107.8 |

The rest of the distance to C is not explained yet. Each load of Coda still compares its
address with the [size of the memory](../../coda/arch/aarch64/README.md#memory-and-streams).
