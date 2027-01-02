# Slices

[Standard library modules](modules.md)

`env.std.slice` asks about values that lie side by side. `team[0..3]` lends the first
three items of an array or a vec, and no function here copies one of them.

```lyren
let env.core.(
  array.(slice),
  bool.(bool),
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
  text.(string),
)
let env.std.(io.(println), slice)

let person := (
  name  : string,
  hours : u32,
)

let main :=
  | () -> (
    let team := [
      person (name := "Ada", hours := 31),
      person (name := "Leo", hours := 12),
      person (name := "Mio", hours := 40),
    ];
    told team[0..3];
    told team[1..2]
  )

let told : slice person -> () / log, alloc, fail oom :=
  | people -> (
    println "${slice.len people} worked ${slice.look with_hours 0 people} hours";
    println "${slice.count busy people} of them more than 30"
  )

let with_hours : u32 -> ref person -> u32 :=
  | sum p -> sum + p.hours

let busy : ref person -> bool :=
  | p -> 30 < p.hours
```

```text
$ lyr exec team.lyr
3 worked 83 hours
2 of them more than 30
1 worked 12 hours
0 of them more than 30
value ()
```

| Function | Answer |
| --- | --- |
| `at n xs` | A loan of the item behind the first `n`, or `none` |
| `first xs`, `last xs` | A loan of the item at that end, or `none` |
| `look step start xs` | `start` with a loan of each item taken in by `step`, the first item first |
| `each act xs` | Runs `act` on a loan of each item |
| `map f xs` | A [list](list.md) of `f` of each item |
| `count test xs` | How many items pass |
| `position test xs` | The place of the first item that passes, or `none` |
| `any test xs`, `all test xs` | Whether some item passes, and whether none fails |
| `least order xs` | The place of the least item, the first one of several, or `none`. `order \|> reversed` of [env.std.cmp](cmp.lyr) finds the greatest |
| `take n xs`, `drop n xs` | The first `n` items, and all but these |
| `take_exact n xs` | `some` of the first `n` items or `none` if too short |
| `split_exact n xs` | `some (prefix, rest)` at the same cut or `none` |

- The callbacks run from the first item to the last, each once, and their effects are
  those of the call. `position` and `any` stop at the first item that passes, and `all`
  stops at the first that fails.
- Each function ends if its callback does. Those of [env.std.vec](vec.md) have `diverge`
  in their type, and `xs[0..vec.len xs]` lends a whole vec to this module.
- `take 9` of five items is all five, and `drop 9` is none. A range as `xs[0..n]` needs a
  proof or a guard for `n` instead.
- What `at`, `first`, `last`, `take` and `drop` give keeps the array or the vec
  [from changing](../../tests/stdlib/slices/loan.lyr) as long as something uses it.
- An array does not become a slice by itself. Write the range, as `team[0..3]`.

[parts](../../tests/stdlib/slices/parts.lyr) puts each question to every part of an array
of six numbers and to a [list](list.md) of the same ones, and
[looks](../../tests/stdlib/slices/looks.lyr) shows where the functions stop. The
[transcript](../../tests/stdlib/slices/transcript.txt) has both as native programs.

## Reading a fixed header

For a two-byte header, `take 2 xs` can still give one byte. Use
`slice.take_exact 2 xs` to check once and pass the length to the reader.
In [this extractor](../../tests/stdlib/slices/exact.lyr) the pattern
`(header h)` binds a `slice u8 2`. Now `h[1]` is valid and
[`h[2]` is rejected](../../tests/stdlib/slices/exact_past.lyr).
A plain match on `slice.split_exact 2 xs` also gives the remaining slice.
An exact fit leaves an empty remainder. A cut at zero succeeds even on
empty input and leaves the whole input as the remainder.

Both operations borrow their input. They allocate no storage for elements
and copy none. The [original loan](../../tests/stdlib/slices/exact_loan.lyr)
lasts while the result is in use. The size argument has type `nat`. A numeral
gives the reader a fixed bound. A [named length](../elaborate/slices.md)
can also be passed on, but it might be zero. A plain `u32` is not a type index.

The same pattern works for [division](num/README.md). Match
`check_divisor d` and pass the `divisor` from `nonzero k` to `div` as `k`.
Handle `zero_divisor` separately. For a known length the
[prelude operation](../elaborate/slices.md#an-element-that-is-there)
`slice.at i xs` uses `i : fin n` with `xs : slice a n`. For one read at
a dynamic index, `slice.get` or this module's `at` already returns an optional
loan. A conversion from a checked position to `fin n` would be useful for
reusing one index across several slices of the same length. Neither read
requires that extra operation.

Not there yet: changing items in place, as sorting does.
