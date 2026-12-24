# Time

[calendar.lyr](calendar.lyr) is the module `env.std.time.calendar`. It has the
dates of the Gregorian calendar and no clock. A day is a word that counts
from 1970-01-01, which is day 0.

| Function | Answer |
| --- | --- |
| `date_of days` | `date (year := 2026, month := 12, day := 24)` for day 20811. Every word has a date. |
| `days_of date` | `day_number 20811`, or `no_day` for a date that does not exist or that no word counts |
| `weekday_of days` | `monday` to `sunday` |
| `spelled date` | The text of ISO 8601, `2026-12-24` |
| `parse text` | `means date`, or `no_date` for a text of another form or a date that does not exist |
