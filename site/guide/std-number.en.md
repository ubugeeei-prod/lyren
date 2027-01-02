# Numbers, money and time

This page divides whole numbers, adds tax to a price, finds the day on which a bill is due and measures a flight from Tokyo to Berlin.

In the Playground, [divide minutes into hours](/playground/?example=full/minutes),
[check an addition](/playground/?example=full/room) and [calculate tax](/playground/?example=full/tax).
When you [find a payment date](/playground/?example=full/due), change `2026-01-31` to `2028-01-31`.
The last day of the next month is now February 29. You can also
[measure a flight across time zones](/playground/?example=full/flight).

## Divide whole numbers {#whole}

Save this as `minutes.lyr`.

```lyren full
let env.core.(
  arith.(div, rem),
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  num.(u32),
  text.(string),
)
let env.std.io.(println)

let main :=
  | () ->
    println (clock 450)
    println (clock 1350)

let clock : u32 -> string / alloc, fail oom :=
  | minutes -> "${div minutes 60} hours and ${rem minutes 60} minutes"
```

```sh
lyr run minutes.lyr
```

```text
7 hours and 30 minutes
22 hours and 30 minutes
value ()
```

`div` divides and rounds down, and `rem` is what is left over. A `/` between whole numbers does not check, since it would not say how it rounds.

## Check the range {#range}

A `u32` counts from 0 to 4,294,967,295. If you add 1 to that with `+`, the answer is 0. `checked.add` gives `none` instead.

```lyren full
let env.core.(
  arith.(checked),
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  num.(u32),
  option.(none, some),
  text.(string),
)
let env.std.io.(println)

let main :=
  | () ->
    println (sum 4000000000 294967295)
    println (sum 4000000000 294967296)

let sum : u32 -> u32 -> string / alloc, fail oom :=
  | x y -> match checked.add x y with
    | some n -> "${n}"
    | none   -> "too large for a u32"
```

```text
4294967295
too large for a u32
```

An `i64` goes up to 9,223,372,036,854,775,807, and a `u64` to about twice as much. `checked.sub` and `checked.mul` do the same for the other two operations.

## Calculate with money {#money}

A decimal keeps the digits of the text, so `12.90` is exactly 12.90.

```lyren full
let env.core.(
  effect.(attempt, fail),
  failure.(oom),
  mem.(alloc, ref),
  result.(err, ok),
  text.(str, string),
)
let env.std.(
  io.(println),
  num.decimal,
  num.decimal.(cause, decimal, half_from_zero),
  parse,
)

let main :=
  | () ->
    println (bill "12.90")
    println (bill "12,90")

let bill : str -> string / alloc, fail oom :=
  | price -> match decimal.read price with
    | err what -> "${price} ${parse.message what}"
    | ok meal  -> match with (attempt cause) (with_tax meal) with
      | ok total -> "${price} is ${decimal.shown total} with tax"
      | err _    -> "${price} is too much"

let with_tax : ref decimal -> decimal / fail cause :=
  | price ->
    let rate  := decimal (units := 1081, places := 3)
    let total := (price |> decimal.times rate)?
    (total |> decimal.rounded half_from_zero 2)?
```

```text
12.90 is 13.94 with tax
12,90 has no digit at offset 2
```

`decimal (units := 1081, places := 3)` is 1.081. The product is exact and has five places, and the program says how to round it. Each step may have no answer, and [`?`](/learn/std-option/) hands that on.

## Calculate a date {#date}

This program adds a month to a date. February has no 31st day, and `calendar.last_day` takes the last day of the month in that case.

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  option.(none, some),
  result.(err, ok),
  text.(str, string),
)
let env.std.(io.(println), time.calendar)

let main :=
  | () ->
    println (due "2026-01-31")
    println (due "2026-02-30")

let due : str -> string / alloc, fail oom :=
  | sent -> match calendar.read sent with
    | err _  -> "there is no ${sent}"
    | ok day -> match day |> calendar.add_months calendar.last_day 1 with
      | some last -> "pay until ${calendar.show last}"
      | none      -> "pay some day"
```

```text
pay until 2026-02-28
there is no 2026-02-30
```

## Time between two instants {#instant}

This program takes a departure in Tokyo and a landing in Berlin, each with the offset of its city.

```lyren full
let env.core.(
  arith.(div, rem),
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  option.(none, option, some),
  result.(err, ok),
  text.(str, string),
)
let env.std.(io.(println), time, time.(duration))

let main :=
  | () ->
    // From Tokyo to Berlin, with the clocks of both cities.
    println (flight "2026-12-28T10:00:00+09:00" "2026-12-28T15:30:00+01:00")

let flight : str -> str -> string / alloc, fail oom :=
  | leaves lands -> match (time.read leaves, time.read lands) with
    | (ok start, ok end) -> told (time.between start end)
    | _                  -> "this is no time"

let told : option duration -> string / alloc, fail oom :=
  | none -> "longer than 292 years"
  | some long ->
    let minutes := time.whole time.minutes long
    "${div minutes 60} hours and ${rem minutes 60} minutes"
```

```text
13 hours and 30 minutes
```

`time.read` gives an instant, which is the same everywhere. So `time.between` measures accurately across time zones. An instant and a date have different types, so the checker refuses one in place of the other.

## Functions for decimals {#decimals}

| Name | Type | What it does |
| --- | --- | --- |
| `decimal.read` | `str -> result decimal problem` | Reads a decimal |
| `decimal.shown` | `ref decimal -> string / alloc, fail oom` | Writes it with all its places |
| `decimal.plus` | `ref decimal -> ref decimal -> result decimal cause` | Adds |
| `decimal.less` | `ref decimal -> ref decimal -> result decimal cause` | Subtracts |
| `decimal.times` | `ref decimal -> ref decimal -> result decimal cause` | Multiplies, with the places of both |
| `decimal.over` | `rounding -> u32 -> ref decimal -> ref decimal -> result decimal cause` | Divides, rounding to the given number of places |
| `decimal.rounded` | `rounding -> u32 -> ref decimal -> result decimal cause` | Rounds to the given number of places |
| `decimal.share` | `u64 -> ref decimal -> result shares cause` | Shares an amount without losing a cent |

## Functions for dates and instants {#times}

| Name | Type | What it does |
| --- | --- | --- |
| `calendar.read` | `str -> result date problem` | Reads a date such as `2026-12-28` |
| `calendar.show` | `ref date -> string / alloc, fail oom` | Writes it |
| `calendar.add_days` | `i64 -> ref date -> option date` | The given number of days later |
| `calendar.add_months` | `short_month -> i64 -> ref date -> option date` | The given number of months later |
| `calendar.days_between` | `ref date -> ref date -> option i64` | How many days lie between two dates |
| `calendar.day_of_week` | `ref date -> weekday` | The day of the week |
| `time.read` | `str -> result instant problem` | Reads an instant with its offset |
| `time.show` | `ref instant -> string / alloc, fail oom` | Writes it in UTC |
| `time.later` | `ref duration -> ref instant -> option instant` | The instant after the given duration |
| `time.between` | `ref instant -> ref instant -> option duration` | How long it is from one instant to the other |
| `time.of` | `unit -> i64 -> option duration` | A duration of the given number of units |
| `time.whole` | `unit -> ref duration -> i64` | How many whole units a duration has |

A program that measures how long something takes calls `env.std.host.now`. The library has no function for today's date yet.

:::sources
[Decimals and ratios](https://github.com/lyren-lang/lyren/blob/main/lyren/std/exact.md) · [Dates and times](https://github.com/lyren-lang/lyren/blob/main/lyren/std/time/README.md) · [env.std.math](https://github.com/lyren-lang/lyren/blob/main/lyren/std/math.md) · [Whole numbers](https://github.com/lyren-lang/lyren/blob/main/lyren/std/modules.md)
:::
