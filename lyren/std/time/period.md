# Steps on a calendar

A month from 31 January can end on 28 or 29 February. An hour from 23:30
ends on the next day. [`env.std.time.period`](period.lyr) keeps the calendar
step and the [clock duration](README.md#instants) separate so you can say
what should happen when a month is short.

```text
$ cat due.lyr
let env.std.option
let env.std.time.calendar
let env.std.time.period

let main :=
  | () -> (
    let by := period.step (years := 0, months := 1, weeks := 0, days := 0);
    calendar.on 2024 1 31
      |> option.and_then (| (d : calendar.date) -> d |> period.add calendar.last_day by)
      |> option.map (| (d : calendar.date) -> calendar.show d)
  )
$ lyr exec due.lyr
value some "2024-02-29"
```

## Add a step

`period.add rule by date` moves by all the years and months together. From
29 February 2024, a year and a month reach 29 March 2025. Only the target
month has to hold the 29th. Then each week adds seven days and the remaining
days follow.

Choose a [short month rule](README.md#the-calendar) explicitly.
`calendar.last_day` constrains the day to the end of the month.
`calendar.no_date` rejects a missing day with `none`, even if adding the
weeks or days would have reached another month. Lyren also offers
`calendar.next_month`, which takes the first day of the following month.

`wall |> period.add_local rule by elapsed` keeps the time of day through the
calendar step, then adds a `time.duration` in exact nanoseconds. For example,
from 30 January 2024 at 23:30, adding one month with `last_day` and one hour
reaches 29 February at 23:30 and then 1 March at 00:30. The clock may cross
midnight more than once. A `time.local` has no time zone or daylight saving
transitions. To move an instant by a fixed duration use `time.later`.

## Find the difference between dates

`period.between first last` gives whole years, months and remaining days.
Weeks are zero. It compares day numbers before shortening a month. From
28 February 2023 to 31 March the answer is one month and three days. Going
back takes a single step of −1 month. Whenever the answer is `some by`,
`first |> period.add calendar.last_day by` gives `some last`.

## Bounds and evidence

A `step` has four signed `i64` fields. Addition checks them on use. All
nonzero parts, including the elapsed duration, must have the same sign.
Years, months and weeks each have magnitude below 2³². At most
104,249,991,374 whole days fit below 2⁵³ seconds. An invalid step, a difference
with too many years or a result outside the range of the Lyren type gives
`none`. All three operations borrow their inputs and allocate nothing.

These rules cover the ISO calendar arithmetic of
[Temporal.Duration](https://tc39.es/proposal-temporal/docs/duration.html)
with Lyren's own date and local time ranges. The module has no duration
parser, rounding, other calendars or zone rules.

Node's Temporal supplied the examples for
[date addition](../../../tests/stdlib/time/period.lyr),
[local times](../../../tests/stdlib/time/period_local.lyr) and
[differences](../../../tests/stdlib/time/period_between.lyr) with
`largestUnit` set to `year`. For the [limits](../../../tests/stdlib/time/period_limits.lyr)
beyond Temporal's date range, each whole cycle of 400 years adds 146097 days.
The [transcript](../../../tests/stdlib/time/transcript.txt) runs those programs
in the evaluator and natively and checks that an instant cannot stand for
a local time. A [400-year walk](../../../tests/stdlib/time/period_cycle.lyr)
also compares a checksum of 146,097 differences with Node's result. It runs
natively because it reaches the evaluator's step limit.
