# 数，金額，日付と時刻

このページでは，整数を割り，値段に税を足し，支払いの期限を求め，東京からベルリンまでの飛行時間を計算します．

Playground で[分を時間と分に分け](/ja/playground/?example=full/minutes)，[加算の範囲を調べ](/ja/playground/?example=full/room)，
[税額を計算します](/ja/playground/?example=full/tax)．[支払期限を求める](/ja/playground/?example=full/due)例では `2026-01-31`
を `2028-01-31` に変えてください．翌月の末日が 2 月 29 日になります．
[時差を考慮した飛行時間](/ja/playground/?example=full/flight)も求められます．

## 整数を割る {#whole}

次のプログラムを `minutes.lyr` として保存します．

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

`div` は割って切り捨て，`rem` は余りを返します．整数に `/` は使えません．どう丸めるのかが分からないからです．

## 範囲を調べる {#range}

`u32` は 0 から 4,294,967,295 までの数を表せます．そこに `+` で 1 を足すと，答えは 0 になります．`checked.add` は代わりに `none` を返します．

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

`i64` は 9,223,372,036,854,775,807 まで，`u64` はその約 2 倍まで表せます．引き算と掛け算には `checked.sub` と `checked.mul` があります．

## 金額を計算する {#money}

decimal はテキストの桁をそのまま持つので，`12.90` は正確に 12.90 です．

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

`decimal (units := 1081, places := 3)` は 1.081 です．積は正確で，小数点以下が 5 桁あります．どう丸めるかはプログラムが決めます．どの手順でも失敗して答えが得られないことがあり，[`?`](/ja/learn/std-option/) がそれを呼び出し元に渡します．

## 日付を求める {#date}

このプログラムは，日付に 1 か月を足します．2 月に 31 日はないので，`calendar.last_day` が月の最後の日を選びます．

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

## 2 つの時刻の間の時間 {#instant}

このプログラムは，東京の出発時刻とベルリンの到着時刻を，それぞれの時差を付けて受け取ります．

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

`time.read` が返す時刻は，世界のどこでも同じ瞬間を指します．そのため `time.between` は，時差があっても正しく計算します．時刻と日付は型が違うので，取り違えると検査で見つかります．

## decimal の関数 {#decimals}

| 名前 | 型 | すること |
| --- | --- | --- |
| `decimal.read` | `str -> result decimal problem` | 小数を読む |
| `decimal.shown` | `ref decimal -> string / alloc, fail oom` | すべての桁を書く |
| `decimal.plus` | `ref decimal -> ref decimal -> result decimal cause` | 足す |
| `decimal.less` | `ref decimal -> ref decimal -> result decimal cause` | 引く |
| `decimal.times` | `ref decimal -> ref decimal -> result decimal cause` | 掛ける．小数点以下の桁数は両方の和になる |
| `decimal.over` | `rounding -> u32 -> ref decimal -> ref decimal -> result decimal cause` | 割って，指定した桁数に丸める |
| `decimal.rounded` | `rounding -> u32 -> ref decimal -> result decimal cause` | 指定した桁数に丸める |
| `decimal.share` | `u64 -> ref decimal -> result shares cause` | 端数を失わずに分ける |

## 日付と時刻の関数 {#times}

| 名前 | 型 | すること |
| --- | --- | --- |
| `calendar.read` | `str -> result date problem` | `2026-12-28` のような日付を読む |
| `calendar.show` | `ref date -> string / alloc, fail oom` | 日付を書く |
| `calendar.add_days` | `i64 -> ref date -> option date` | 指定した日数だけ後の日付 |
| `calendar.add_months` | `short_month -> i64 -> ref date -> option date` | 指定した月数だけ後の日付 |
| `calendar.days_between` | `ref date -> ref date -> option i64` | 2 つの日付の間の日数 |
| `calendar.day_of_week` | `ref date -> weekday` | 曜日 |
| `time.read` | `str -> result instant problem` | 時差の付いた時刻を読む |
| `time.show` | `ref instant -> string / alloc, fail oom` | UTC で書く |
| `time.later` | `ref duration -> ref instant -> option instant` | その長さだけ後の時刻 |
| `time.between` | `ref instant -> ref instant -> option duration` | 2 つの時刻の間の長さ |
| `time.of` | `unit -> i64 -> option duration` | 単位と数から長さを作る |
| `time.whole` | `unit -> ref duration -> i64` | 長さに含まれる単位の数 |

処理にかかった時間を測るには `env.std.host.now` を使います．今日の日付を返す関数は，まだありません．

:::sources
[小数と分数](https://github.com/lyren-lang/lyren/blob/main/lyren/std/exact.md) · [日付と時刻](https://github.com/lyren-lang/lyren/blob/main/lyren/std/time/README.md) · [env.std.math](https://github.com/lyren-lang/lyren/blob/main/lyren/std/math.md) · [整数](https://github.com/lyren-lang/lyren/blob/main/lyren/std/modules.md)
:::
