# Slices and lists

A slice is a part of an array, and a list can grow while the program runs. This page adds up the hours of a week, looks for a free day and finds the three days that paid best.

In the Playground, [sum the hours](/playground/?example=full/week), [find a day off](/playground/?example=full/days),
[calculate the pay](/playground/?example=full/pay) and [select the top three days](/playground/?example=full/best).
Then [try using the same list twice](/playground/?example=full/twice).

## Add up the items {#look}

Save this as `week.lyr`.

```lyren full
let env.core.(mem.(ref), num.(u32))
let env.std.(io.(println), slice)

let main :=
  | () ->
    let hours := [u32 7, 9, 0, 6, 10]
    println "${slice.look add 0 hours[0..5]} hours in the week"
    println "${slice.look add 0 hours[1..4]} of them from Tuesday to Thursday"

let add : u32 -> ref u32 -> u32 :=
  | sum hour -> sum + hour
```

```sh
lyr run week.lyr
```

```text
32 hours in the week
15 of them from Tuesday to Thursday
value ()
```

`[u32 7, 9, 0, 6, 10]` is an array. `hours[1..4]` is a slice of it: the items at 1, 2 and 3, without a copy. `slice.look add 0` starts at 0 and lets `add` take in one item after another.

`ref u32` in the type of `add` says that it only looks at an hour. The array keeps it.

## Search and count {#ask}

`slice.count` and `slice.position` take a function that answers `true` or `false` for an item.

```lyren full
let env.core.(
  bool.(bool),
  mem.(ref),
  num.(u32),
  option.(none, some),
)
let env.std.(io.(println), slice)

let main :=
  | () ->
    let hours := [u32 7, 9, 0, 6, 10]
    println "${slice.count long hours[0..5]} long days"
    match slice.position free hours[0..5] with
      | some n -> println "day ${n + 1} is free"
      | none   -> println "no day is free"

let long : ref u32 -> bool :=
  | hour -> 8 < hour

let free : ref u32 -> bool :=
  | hour -> hour < 1
```

```text
2 long days
day 3 is free
```

`slice.position` gives an [option](/learn/std-option/), since perhaps no day is free. Places count from 0, so the program adds 1 for people.

## Change each item {#map}

`slice.map` calls `pay` for each item and makes a list of the answers.

```lyren full
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
)
let env.std.(io.(println), list, slice)

let main :=
  | () ->
    let hours := [u32 7, 9, 0, 6, 10]
    hours[0..5]
      |> slice.map pay
      |> list.each show

let pay : ref u32 -> u32 :=
  | hour -> hour * 15

let show : ref u32 -> () / log, alloc, fail oom :=
  | euros -> println "${euros} euros"
```

```text
105 euros
135 euros
0 euros
90 euros
150 euros
```

An array has a fixed number of items, which you write down. A list has as many as the program finds.

## Sort and select {#pipeline}

This program finds the three days that paid best. Each step takes the list from the step before.

```lyren full
let env.core.(
  bool.(bool),
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
)
let env.std.(cmp.(ordering, words), io.(println), list, slice)

let main :=
  | () ->
    let hours := [u32 7, 9, 0, 6, 10]
    hours[0..5]
      |> slice.map pay
      |> list.filter some_pay
      |> list.sort most_first
      |> list.take 3
      |> list.each show

let pay : ref u32 -> u32 :=
  | hour -> hour * 15

let some_pay : ref u32 -> bool :=
  | euros -> 0 < euros

let most_first : ref u32 -> ref u32 -> ordering :=
  | x y -> words (u32 y) (u32 x)

let show : ref u32 -> () / log, alloc, fail oom :=
  | euros -> println "${euros} euros"
```

```text
150 euros
135 euros
105 euros
```

`list.sort` wants to know which of two items comes first. `words` compares two numbers, and `most_first` passes them in the reverse order. `u32 y` reads the number from the loan `y`.

## Use a list twice {#twice}

`list.fold` uses its list up. Save this as `twice.lyr` and check it.

```lyren full
let env.core.(mem.(ref), num.(u32))
let env.std.(io.(println), list, slice)

let main :=
  | () ->
    let hours := [u32 7, 9, 0, 6, 10]
    let pays  := slice.map pay hours[0..5]
    let total := list.fold add 0 pays
    println "${total} euros for ${list.size pays} days"

let pay : ref u32 -> u32 :=
  | hour -> hour * 15

let add : u32 -> u32 -> u32 :=
  | sum euros -> sum + euros
```

```sh
lyr check twice.lyr
```

```text
twice.lyr:9:45  error[N30] An earlier use moved pays, and a value of type list u32 does not copy. If a function only reads it, let it take a ref (list u32) and leave its call as it is
  |     println "${total} euros for ${list.size pays} days"
  |                                             ^
```

One repair is to bind `let days := list.size pays` before `list.fold`
and print `${days}` in place of `${list.size pays}`.

For a second repair, start again and replace `list.fold` with `list.look`.
Check the program. The error now points at `add`. The list stays available
because the function receives a reference to each item. Change the type
of `add` to `u32 -> ref u32 -> u32` and leave its body alone. Both repairs
print `480 euros for 5 days`.

In the tables below, `ref (list a)` leaves the list available and
`list a` uses it up.

## Functions for slices {#slices}

| Name | Type | What it does |
| --- | --- | --- |
| `slice.look` | `(b -> ref a -> b / e) -> b -> slice a -> b / e` | Goes from item to item with an answer so far |
| `slice.each` | `(ref a -> () / e) -> slice a -> () / e` | Does something with each item |
| `slice.map` | `(ref a -> b / e) -> slice a -> list b / e, alloc, fail oom` | Makes a list of what a function gives |
| `slice.count` | `(ref a -> bool / e) -> slice a -> u32 / e` | How many items pass a test |
| `slice.position` | `(ref a -> bool / e) -> slice a -> option u32 / e` | The place of the first item that passes |
| `slice.any` | `(ref a -> bool / e) -> slice a -> bool / e` | Whether some item passes |
| `slice.all` | `(ref a -> bool / e) -> slice a -> bool / e` | Whether every item passes |
| `slice.least` | `(ref a -> ref a -> ordering / e) -> slice a -> option u32 / e` | The place of the least item |
| `slice.first` | `slice a -> option (ref a)` | The first item |
| `slice.last` | `slice a -> option (ref a)` | The last item |
| `slice.take` | `u32 -> slice a -> slice a` | The first few items |
| `slice.drop` | `u32 -> slice a -> slice a` | All but the first few |

## Functions for lists {#lists}

| Name | Type | What it does |
| --- | --- | --- |
| `list.map` | `(a -> b / e) -> list a -> list b / e, alloc, fail oom` | Changes each item |
| `list.filter` | `(ref a -> bool / e) -> list a -> list a / e, alloc, fail oom` | Keeps the items that pass a test |
| `list.sort` | `(ref a -> ref a -> ordering / e) -> list a -> list a / e, alloc, fail oom` | Puts the items in order |
| `list.fold` | `(b -> a -> b / e) -> b -> list a -> b / e` | Goes from item to item with an answer so far |
| `list.find` | `(ref a -> bool / e) -> list a -> option a / e` | The first item that passes a test |
| `list.take` | `u32 -> list a -> list a / alloc, fail oom` | The first few items |
| `list.append` | `list a -> list a -> list a / alloc, fail oom` | Two lists as one |
| `list.reverse` | `list a -> list a / alloc, fail oom` | Reverses the order of the items |
| `list.each` | `(ref a -> () / e) -> ref (list a) -> () / e` | Does something with each item, and the list stays |
| `list.size` | `ref (list a) -> u32` | How many items there are, and the list stays |

`alloc` says that a function asks for memory, and `fail oom` that there may be none left. Slices need none of that, apart from `slice.map`.

:::sources
[env.std.slice](https://github.com/lyren-lang/lyren/blob/main/lyren/std/slice.md) · [env.std.list](https://github.com/lyren-lang/lyren/blob/main/lyren/std/list.md) · [Arrays that grow](https://github.com/lyren-lang/lyren/blob/main/lyren/std/vec.md)
:::
