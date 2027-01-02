# Clocks that change their offset

[Dates and times](README.md) · [Standard library](../README.md)

`env.std.time.zone` takes the rules of a clock as data. An instant gives one
reading. In the other direction a clock can show a time twice or skip it entirely.

## A skipped time

At 07:00 UTC this clock jumps from just before 02:00 to 03:00. A meeting set for
02:30 moves to 03:30 with `compatible`. That is 07:30 UTC.

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
  option.(none, some),
  result.(err, ok),
  text.(string),
)
let env.std.(list.(cons, nil), time, time.calendar, time.zone)

let main : () -> string / alloc, fail oom :=
  | () -> (
    let offsets := (time.of time.hours (-5), time.of time.hours (-4));
    let date    := calendar.on 2024 3 10;
    let change  := time.read "2024-03-10T07:00:00Z";
    match (offsets, date, change, time.clock 2 30 0) with
      | ((some old, some new), some d, ok t, some past) -> (
        let spring := zone.transition (at := t, offset := new);
        let rules  := zone.changing (old, cons (spring, nil));
        match d |> time.at past with
          | some wall -> meeting rules wall
          | none      -> "outside the clock"
      )
      | _                                               -> "invalid example"
  )

let meeting : ref zone.rules -> time.local -> string / alloc, fail oom :=
  | rules wall -> match wall |> zone.resolve zone.compatible rules with
    | ok z  -> time.show z.instant
    | err _ -> "no meeting"
```

The result is `"2024-03-10T07:30:00Z"`. With `earlier` the meeting moves back to
01:30, or 06:30 UTC. With `reject` the result of `resolve` is `err zone.gap`.

## Readings

| Call | Successful result |
| --- | --- |
| `t \|> zone.at rules` | The reading at the instant `t` |
| `wall \|> zone.resolve policy rules` | The reading chosen for this `time.local` |
| `date \|> zone.start_of_day rules` | The first reading on or after this `calendar.date` |
| `date \|> zone.day_length rules` | The `time.duration` between this start and the next |

A `zone.zoned` reading keeps the `instant`, the actual `offset` as a signed
`time.duration` east of UTC and the resulting `local` time. For every reading
returned, `time.local_at z.offset z.instant` gives `some z.local`, and
`time.instant_at z.offset z.local` gives `some z.instant`. The caller keeps the
rules. To display the same event on another clock, use `z.instant |> zone.at other`.
To advance by an elapsed duration, use `time.later` and look up the new instant
again. The offset may have changed.

All four policies give the same instant for an ordinary time. At a change the
affected interval includes its lower wall time and excludes its upper one.

| Policy | Clock goes back (overlap) | Clock goes forward (gap) |
| --- | --- | --- |
| `compatible` | First visit | Shift forward by the gap |
| `earlier` | First visit | Shift backward by the gap |
| `later` | Second visit | Shift forward by the gap |
| `reject` | `err zone.overlap` | `err zone.gap` |

The policy is explicit. These choices follow
[Temporal disambiguation](https://tc39.es/proposal-temporal/docs/timezone.html).
The shift can be half an hour or even a whole day. A repeated midnight starts
the day on its first visit. A skipped midnight starts it at the transition,
as in [GetStartOfDay](https://tc39.es/proposal-temporal/#sec-temporal-getstartofday).
For example, a jump from 23:30 to 00:30 starts the day at 00:30. Resolving
00:00 with `compatible` instead gives 01:00. A wholly skipped date has the same
start as the next date and length zero.

## Rules and limits

- `zone.fixed ahead` uses one offset forever. For example, `time.of time.minutes 345`
  gives the duration for +05:45 inside `some`.
- `zone.changing (initial, changes)` takes a
  [list](../list.md) of transitions in increasing instant order. Each new offset
  applies from its instant inclusive until the next change. The initial and final
  offsets extend indefinitely on their respective sides. An empty list leaves
  the initial offset in force.
- Offsets have nanosecond precision and must lie strictly between −24 and +24
  hours. Each change must move the clock by a nonzero amount of at most 24 hours.
  This module requires at least 48 elapsed hours between changes so their affected
  intervals and the shifts out of a gap cannot interfere.
- Each call checks the complete table before answering. Any violation gives
  `err zone.invalid_rules`, even for an earlier query. Lookups borrow the rules,
  take linear time in the number of changes and allocate nothing. Constructing
  the list can fail with `oom`.
- `err zone.unfit` means a needed instant or wall time lies outside the
  [signed 64-bit nanosecond range](README.md#instants). Both local midnights
  and both day starts must fit for a length. There is no fallback to the other
  choice if the requested one is out of range.
- The module uses the existing Gregorian calendar and POSIX time scale. It has
  no zone names, database, recurring rules, host lookup or zoned text parser.

## Evidence

[Seasonal changes](../../../tests/stdlib/time/zone.lyr) compare with JavaScript
Temporal for New York and Lord Howe Island in 2024. For each wall time the
[transcript](../../../tests/stdlib/time/transcript.txt) shows the four policies
in table order, with the UTC instant, offset in minutes and minutes since local
midnight. [Boundary cases](../../../tests/stdlib/time/zone_edges.lyr) use
synthetic clocks. [Rule checks](../../../tests/stdlib/time/zone_rules.lyr)
include an invalid last change and times at both ends of the range.

To check a row independently in a JavaScript runtime with Temporal, give the
same date and wall time to `toZonedDateTime`. For example, this half-hour gap
moves 02:15 to 02:45. The instant is 15:45 UTC on the preceding date.

```js
const wall = Temporal.PlainDateTime.from("2024-10-06T02:15")
const z = wall.toZonedDateTime("Australia/Lord_Howe", { disambiguation: "later" })
console.log(z.toInstant().toString(), z.hoursInDay) // 2024-10-05T15:45:00Z 23.5
```
