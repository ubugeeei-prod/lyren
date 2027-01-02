# Dates and times

[time.lyr](time.lyr) · [calendar.lyr](calendar.lyr) · [clock.lyr](clock.lyr) · [period.lyr](period.lyr) · [zone.lyr](zone.lyr) · [Suite](spec.lyr) · [Standard library](../README.md)

## Tomorrow at the same time

Two meetings at 09:00 on consecutive days can be just 23 hours apart.
In [this example](../../../tests/stdlib/clock/tomorrow.lyr) the clock skips
an hour on 10 March. At 07:00 UTC the offset changes from UTC−05:00 to
UTC−04:00 and the clock jumps straight to 03:00.

Use `clock.on` to put a [`clock.reading`](#time-of-day) on a date. This gives
a `time.local` if the pair fits. To find the instant, give `zone.changing`
the initial offset and an ordered list of [transitions](zone.md#rules-and-limits).
Each new offset applies from its instant. `zone.resolve zone.reject` refuses
skipped and repeated times. On success, the `zone.zoned` value holds the
local time, offset and instant.

- **Tomorrow at 09:00.** Take a [calendar step](period.md) of one day
  with `period.add_local` and a zero duration. Resolve the new local time
  under the same rules.
- **After 24 hours.** Add the duration to the [instant](#instants) with
  `time.later`. Look up the new instant with `zone.at` to see the clock
  reading at the new offset.

After [boot](../../../.x/setup.md), run the example from the repository root
in Bash.

```bash
lyr=$(cat .work/boot-path)
"$lyr" exec tests/stdlib/clock/tomorrow.lyr
"$lyr" exec --native tests/stdlib/clock/tomorrow.lyr
```

Both runs pair each local clock reading with its UTC instant.

```text
today 09:00:00 2024-03-09T14:00:00Z
tomorrow 09:00:00 2024-03-10T13:00:00Z
after 24 h 10:00:00 2024-03-10T14:00:00Z
value ()
```

## Time of day

To move a daily alarm from 23:50 to 25 minutes later, all you need is the
time of day. A [`clock.reading`](clock.lyr) has no date, offset or time zone.

```text
$ cat alarm.lyr
let env.std.(time, time.clock)

let main :=
  | () -> match (clock.read "23:50", time.of time.minutes 25) with
    | (ok start, some delay) -> clock.show (start |> clock.later delay)
    | _                      -> "invalid alarm"
$ lyr exec alarm.lyr
value "00:15:00"
```

The field `nanoseconds` counts from midnight. Its type, `clock.within_day`,
restricts an `i64` to 0 through 86,399,999,999,999. Use `clock.at` to build
a reading from numbers. Even for a constant such as the last nanosecond
of the day, the checker can leave the bound on a large literal unproved.
`clock.at 23 59 59 999999999` gives `some` with that reading. The function
`time.clock h m s` gives a duration since midnight in whole seconds.

| Function | Answer |
| --- | --- |
| `clock.at h m s n` | A reading or `none`. Hours run from 0 to 23, minutes and seconds from 0 to 59, and nanoseconds within the second from 0 to 999,999,999 |
| `clock.parts t` | Those four numbers in order, each a `u32` |
| `clock.order a b` | `cmp.less`, `cmp.equal` or `cmp.greater`, with midnight first |
| `clock.later by t`, `clock.earlier by t` | The reading after adding or subtracting a signed `time.duration`, wrapping at midnight |
| `clock.of_local l` | The time of day in a `time.local` |
| `clock.on d t` | A `time.local` on the `calendar.date` given, or `none` outside the range of local times |
| `clock.read text` | A reading or a `time.problem` |
| `clock.show t` | The time with seconds and as many groups of three fractional digits as needed |

`read` takes `HH:MM` or `HH:MM:SS` in ASCII. Seconds may have a point followed
by one to nine digits. For example, `04:05:06.7` prints as `04:05:06.700`.
A tenth digit gives `unfit`. A wrong shape, including a trailing `Z`, gives
`malformed`. A well-formed time outside the ranges above gives `no_such_time`.
Only `show` builds a string.

As in [Temporal.PlainTime](https://tc39.es/proposal-temporal/docs/plaintime.html),
adding 24 hours leaves the reading unchanged. No date carries over at midnight.
To [split and reassemble a local time](../../../tests/stdlib/clock/local.lyr),
use `clock.of_local l |> clock.on (time.date_of l)`. For an instant, first
apply an offset with `time.local_at` or [zone rules](zone.md) with `zone.at`.

## Instants

In `env.std.time`, a `duration` measures how long something takes. An `instant`
is a point in time shared by all clocks. A `local` time records the date and
time on one clock, without an offset. The checker refuses to add two instants
or to take a local time for an instant.

```text
$ cat done.lyr
let env.std.time

let done : str -> string :=
  | started -> match (time.read started, 90 |> time.of time.minutes) with
    | (ok t, some long) -> ended (t |> time.later long)
    | _                 -> "no time"

let ended : option time.instant -> string :=
  | found -> match found with
    | some t -> time.show t
    | none   -> "never"

let main :=
  | () -> done "2026-12-25T23:15:00+09:00"
$ lyr exec done.lyr
value "2026-12-25T15:45:00Z"
```

| Function | Answer |
| --- | --- |
| `of unit n` | A `duration` of `n` `nanoseconds`, `microseconds`, `milliseconds`, `seconds`, `minutes` or `hours` |
| `whole unit d` | How many whole units a duration has |
| `longer by d`, `shorter by d`, `times n d` | Another duration |
| `later by t`, `earlier by t` | An `instant` that is a duration away |
| `between a b` | The duration from the instant `a` to the instant `b` |
| `clock hour minute second` | The duration since midnight, or `none` for a time that no clock shows |
| `at passed date` | The `local` time at which so much of a date has passed |
| `date_of l`, `since_midnight l` | Its two parts |
| `local_at ahead t` | What a clock shows at an instant that is so much ahead of UTC |
| `instant_at ahead l` | The instant at which that clock shows this |
| `show t` | The text of an instant by RFC 3339, in UTC |
| `read text` | The instant in such a text with any offset, or `malformed`, `no_such_time` or `unfit` |

- **Range.** Each type counts nanoseconds in an `i64`. Instants run from
  `1677-09-21T00:12:43.145224192Z` to `2262-04-11T23:47:16.854775807Z`.
  Local times have the same limits without the `Z`. A [date](#the-calendar)
  can lie far outside them. Both sides of an offset conversion must fit.
  Out of range, `clock.on`, `period.add_local` and `time.later` give `none`,
  `time.read` gives `err time.unfit` and zone lookups give `err zone.unfit`.
- **Days.** A day can have 23 or 25 hours, so `time.unit` has no day.
  Use `calendar.add_days` for a day count. For a [calendar step](period.md#add-a-step)
  use `period.add` on a date or `period.add_local` on a local time.
- **Leap seconds.** An instant counts 86,400 seconds for each day, as POSIX does. The text
  of a leap second is `no_such_time`.
- **Comparing.** The field `nanoseconds` holds the count, so `a.nanoseconds <
  b.nanoseconds` tells which of two comes first.

## The calendar

`env.std.time.calendar` counts days. A `date` is the number of days since
1 January 1970, so every value of the type is a day that exists, and a text or
three numbers become a date only where the month has that day.

```text
$ cat due.lyr
let env.std.time.calendar

let due : str -> string :=
  | paid -> match calendar.read paid with
    | ok d  -> month_later d
    | err _ -> "no date"

let month_later : ref calendar.date -> string :=
  | d -> match d |> calendar.add_months calendar.last_day 1 with
    | some next -> calendar.show next
    | none      -> "no day"

let main :=
  | () -> (due "2026-01-31", due "2026-02-30")
$ lyr exec due.lyr
value ("2026-02-28", "no date")
```

| Function | Answer |
| --- | --- |
| `on year month day` | The date, or `none` where the month has no such day |
| `read text` | The date in a text such as `2026-12-25`, or `malformed` or `no_such_day` |
| `show d` | That text for a date |
| `parts d` | The year, the month from 1 to 12 and the day of the month |
| `day_of_week d`, `day_of_year d` | `monday` to `sunday`, and 1 up to 365 or 366 |
| `iso_week d` | The year and the number of the week by ISO 8601 |
| `month_length year month` | 28 to 31 days, or `none` for a month that is not from 1 to 12 |
| `add_days n d` | The day `n` days later, or earlier below 0 |
| `add_months rule n d` | The same day of the month `n` months later |
| `days_between a b` | How many days `b` comes after `a` |
| `age_on today birth` | Whole years, or `none` before the birth |
| `span (first, last)` | Days in a row, both ends included |
| `fold step before s` | What `step` makes of the days of a span, one after another, as in `s \|> fold add 0` |
| `length s`, `holds d s`, `shared s t` | How many days, whether one is among them, and the days of both spans |

- **The 31st.** `add_months` asks what becomes of a day that the month does not
  have. `last_day` takes the end of that month, `next_month` the first day of the
  next one, and `no_date` gives `none`. No rule is the default.
- **29 February.** `age_on` lets a person born on that day grow older on 1 March
  in the years without it.
- **Years.** The calendar of today holds for all time, also before 1582. The year 0
  comes before the year 1, so 44 BC is the year -43. The type reaches from
  `-25252734927764585-06-07` to `+25252734927768524-07-27`, and a step past either
  end gives `none`.
- **Texts.** Four digits write the years 0 to 9999, as RFC 3339 asks. Other years have
  a sign, as in ISO 8601. `read` takes more zeros behind a sign, since other
  programs write them.
- **Empty spans.** A span whose last day comes before its first one has no days. Two
  spans that do not meet share such a span.

## Evidence

After [boot](../../../.x/setup.md), run the alarm from the repository root
in Bash with `"$(cat .work/boot-path)" exec tests/stdlib/clock/alarm.lyr`.
The [transcript](../../../tests/stdlib/clock/transcript.txt) runs the alarm,
the [meeting](#tomorrow-at-the-same-time),
[reading round trips](../../../tests/stdlib/clock/readings.lyr),
[invalid texts](../../../tests/stdlib/clock/bad_clock.lyr),
[steps across midnight](../../../tests/stdlib/clock/midnight.lyr) and
[local time boundaries](../../../tests/stdlib/clock/local.lyr) in the evaluator
and natively. The expected steps use integer addition or subtraction in
Python before taking the remainder modulo 86,400,000,000,000. The last four
checks reject out-of-range literals, adding two readings and taking an
instant for a local time. See the [laws](../../.x/spec/43-operations.md#time-of-day).

Java's `java.time` gave the expected lines for instants and durations.
[texts.lyr](../../../tests/stdlib/instants/texts.lyr) reads and shows instants,
[lengths.lyr](../../../tests/stdlib/instants/lengths.lyr) counts units and
[clocks.lyr](../../../tests/stdlib/instants/clocks.lyr) asks what clocks show.
[unfit.lyr](../../../tests/stdlib/instants/unfit.lyr) and
[malformed.lyr](../../../tests/stdlib/instants/malformed.lyr) have the texts that are no
instant by the grammar of RFC 3339, which is stricter than Java. Their
[transcript](../../../tests/stdlib/instants/transcript.txt) ends with the error for a
program that adds two instants.

For the calendar Python's `datetime` gave the expected lines, and for a year that it does
not know the same place in another cycle of 400 years.
[days.lyr](../../../tests/stdlib/time/days.lyr) asks about leap days, weeks that belong
to another year and both ends of the type, [steps.lyr](../../../tests/stdlib/time/steps.lyr)
about months, ages and distances, and [spans.lyr](../../../tests/stdlib/time/spans.lyr)
about days in a row. [folds.lyr](../../../tests/stdlib/time/folds.lyr) counts the working
days of some spans. [unread.lyr](../../../tests/stdlib/time/unread.lyr) holds texts that
are no date. [walk.lyr](../../../tests/stdlib/time/walk.lyr) goes through 400 years in
steps of 17 days and compares one number for all of them. The
[suite](spec.lyr) has the cases of the calendar of the bootstrap library, which counted
days in a `u32` and so had no day before 1970. It also has the days of years before
1000 and before 0, of a year behind a sign, of years a million million years away and
of the first and the last day of the type, with the numbers of a formula in Python that
agrees with `datetime` from the year 1 to 9999. `lyr test --mutate //std/time:spec`
leaves 19 changes of the calendar, none of which changes an answer: the fast and the
slow way to count give the same day, both sides of 1970 are one formula, three guards
repeat a test of the caller, and a year of 19 digits has no day in the type. The
[transcript](../../../tests/stdlib/time/transcript.txt) runs them as native programs, and
two of them also in the reference evaluator, whose room is too small for the others.
Then it shows the error for a number in the place of a date. The `time` task of the
workspace runs the suite.

## Limits

- **The system clock.** `env.std.host` has a clock that only tells how long something
  took: the difference of two answers of [`now`](../host.md) is a number of
  nanoseconds. Nothing asks the system which instant it is yet.
- **Time zones.** Supply a fixed offset or [explicit changes](zone.md).
  There is no lookup by city name or system time zone.
- **Names of days and months.** They belong to a language and come with one.
