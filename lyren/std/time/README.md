# Time

[calendar/calendar.lyr](calendar/calendar.lyr) is the full-dialect nested package
`//std/time/calendar` (`env.std.time.calendar`). It has the dates of the Gregorian
calendar and no clock. A day is a word that counts from 1970-01-01, which is day 0.

| Function | Answer |
| --- | --- |
| `date_of days` | `date (year := 2026, month := 12, day := 24)` for day 20811. Every word has a date. |
| `days_of date` | `day_number 20811`, or `no_day` for a date that does not exist or that no word counts |
| `weekday_of days` | `monday` to `sunday` |
| `text_width date` | The byte length of ISO 8601, `10` for `2026-12-24` |
| `write_iso out date` | Writes ISO 8601 into a 16-byte buffer and returns its byte length |
| `parse text` | `parsed date`, or `wrong at` with the index of the first character that does not fit. For the 30th of February this is where the day starts. |
| `exists date` | Whether the calendar has a date that a program put together itself |

`parse` and `exists` know every year, so `1969-07-20` is a date. Only `days_of` starts
with 1970, since a word has no number for the days before.
