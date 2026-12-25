# Dates and times

[Library modules of the next dialect](README.md)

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
$ lyren exec --next lyren/std/next/time/calendar.lyr due.lyr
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

Python's `datetime` gave the expected lines, and for a year that it does not know the
same place in another cycle of 400 years.
[days.lyr](../../../tests/next/time/days.lyr) asks about leap days, weeks that belong
to another year and both ends of the type, [steps.lyr](../../../tests/next/time/steps.lyr)
about months, ages and distances, and [spans.lyr](../../../tests/next/time/spans.lyr)
about days in a row. [unread.lyr](../../../tests/next/time/unread.lyr) holds texts that
are no date. [walk.lyr](../../../tests/next/time/walk.lyr) goes through 400 years in
steps of 17 days and compares one number for all of them. The
[transcript](../../../tests/next/time/transcript.txt) runs them as native programs, and
two of them also in the reference evaluator, whose room is too small for the others.
Then it shows the error for a number in the place of a date.

## Limits

- **Every day of a span.** There is no `fold` over the days, since a native program
  cannot take a function together with a type parameter yet.
- **Names of days and months.** They belong to a language and come with one.
