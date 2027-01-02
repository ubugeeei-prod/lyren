# Tables and lookup

Use an array when the key is a position, a map when a key selects a value and a set when membership alone matters. In the full dialect the last two use a comparison function that decides both order and equality.

## Constant arrays and comptime {#comptime}

[tables.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/tables.lyr) calculates four Gray codes before the program runs. The element type and length are both visible in `array u32 4`.

```lyren
let env.core.(array.(array), num.(u32))

let codes : array u32 4 := comptime [gray 0, gray 1, gray 2, gray 3]

let gray : u32 -> u32 :=
  | n -> n ^ (n >> 1)
```

Shift each input right by one bit and take the exclusive OR with the original. For 2, binary `10` and `01` give `11`, or 3. For 3, `11` and `01` give `10`, or 2. The stored array is `[0, 1, 3, 2]`. The [transcript](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) gives `value 2310` because `main` weights positions by 1, 10, 100 and 1000 in that order.

## Staging and index bounds {#bounds}

`comptime` fixes the contents. A later read still needs a valid index. The four literal indices are safe. For a variable `i : u32`, guard the read with `i < 4`. The [rejected calendar](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/arrays.lyr) shows why calling an unguarded function once with a valid index cannot justify every possible call.

The [staging rules](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/stages.md) reject a runtime input inside `comptime`. Keep the selection outside it. Calls such as `gray 2` work in array elements, but the checker still cannot use an evaluated call in a type index such as `fin (comptime (f 2))`. Types are checked before those calls run.

## map.get and map.contains {#lookup}

The [phone book](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/map/phones.lyr) imports `env.std.map` and starts with `map.empty ()`. Its comparator `by_name` takes two `ref string` inputs and compares their views with `texts`. Use the same order on every search and update. The tree cannot detect a switch of comparator and a search can miss an existing key.

```lyren full
let env.core.(
  effect.(log),
  mem.(ref),
  option.(none, some),
  text.(string),
)
let env.std.(io.(println), map)

let asked : string -> ref (map string string) -> () / log :=
  | name book -> match map.get by_name name book with
    | some phone -> println "${name} has ${string.view phone}"
    | none       -> println "${name} has none"
```

`map.get order key m` returns `option (ref v)`. The caller can read Leo's number through a loan and handle Bo's absence separately. Use `map.contains order key m` for a boolean answer. `map.look step start m` visits keys in comparator order, passing the accumulator, borrowed key and borrowed value to each step. The listing starts with Ada even though Mio went in first.

## map.insert and map.remove {#updates}

In [map.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/std/map.lyr), `map.insert order key value m` consumes `m`. Match `added next` for a new key or `replaced (before, next)` for an equal one. The resident key stays. Ada's second number replaces her first, so `before` holds `555 0102` and the listing shows `555 0199`.

`map.remove order key m` yields `missing next` or `removed (under (key, value), next)`. Continue with the returned map even on a miss. [moved.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/map/moved.lyr) gets N30 for asking `map.size m` after giving `m` away. Both updates can allocate and fail with `oom`. The [library guide](https://github.com/lyren-lang/lyren/blob/main/lyren/std/map.md) explains how these signatures differ from the proposed in-place operations.

## set.insert and set.look {#sets}

[set.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/std/set.lyr) provides `set.empty ()`, `set.insert order x s` and `set.remove order x s`. Both updates return the next set directly. Inserting an equal item keeps the first representative. Removing an absent item leaves the contents unchanged. `set.look step start s` passes each step the accumulator and one borrowed item.

In [sets.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/map/sets.lyr), `by_ten` compares integer quotients after division by ten. Insert 51, 20, 59 and 33. The 59 compares equal to 51, so `set.size s` gives 3. In order the items are 20, 33 and 51. Multiplying the accumulator by 100 and adding each item takes 0 through 20 and 2033 to 203351.

## Exercise — recover the stored key {#exercise}

In [few.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/map/few.lyr), insert 51 with value 7, insert 58 with value 8 and remove 55, all using `by_ten`. Predict the returned key, displaced value and removed value. Then remove 25 from the set above and test membership of 58 and 20.

All three map keys have quotient 5. The second insertion returns 7 and keeps key 51. Removal returns that key with 8, giving `(51, 7, 8)`. In the set, removing 25 removes 20 while 51 still represents 58. The [test transcript](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/map/transcript.txt) confirms `(true, false, 2)` for the two membership checks and the remaining size in both execution modes.
