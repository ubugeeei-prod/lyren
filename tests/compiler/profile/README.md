# Profiler replay

Suite 50 runs the [entry trace](../../../lyren/compiler/inspect/README.md#entry-traces)
of `lyren/compiler/inspect` on programs whose counts and output are known
apart from the profiler. [main.lyr](main.lyr) builds `origins`, the
profiling pass and its report with the suite's C0. Its five groups each
run in a process forked from the small starting arena and add their
cases to one listing, which must match [rows.txt](rows.txt).
[cases.lyr](cases.lyr) and [session.lyr](session.lyr) hold the cases. The
suite shares the helpers of [replay.lyr](../inspection/replay.lyr) and
[entries.lyr](../inspection/entries.lyr) and the fixtures of
[suite 42](../inspection/).

- **Escaped output.** [escape.lyr](../inspection/escape.lyr) writes 127,
  128, 200, 255 and LF. Its instrumented run must be exactly the codes
  derived from codes.lyr, the split own bytes and the report's request `o`
  must both equal the plain build's output, and a run cut after the
  escape byte is refused with `malformed trace@4`.
- **Known counts.** In [fib.lyr](../inspection/fib.lyr) `fib 10` enters
  `fib` 177 times, `2 * fib 11 - 1`, and a self tail-recursive loop
  enters once for its five steps.
- **A real workload.** C0 instrumented while it compiles `scale.lyr`. It
  has far more than 127 functions, so most enter with long codes, and it
  writes an image full of bytes from 128 up. Request `o` must give back
  exactly the plain C0's image, and the report's total must equal the
  entries the suite splits from the run itself. The listing keeps the
  totals and the ten hotspots.
- **Run limit.** A run of 4 MiB is read in full, one more byte is
  refused with `run limit`.
- **Sessions.** The suite binds and links
  [session.lyr](../../../lyren/compiler/inspect/session.lyr) with `./bind`
  and `./link` and gives it the suite's tools. One session of `fib.lyr`
  writes `55` to its output file and the profile and `exit 0` to
  standard output. [trap.lyr](../inspection/trap.lyr) writes `A`, then
  traps, and its profile ends with `exit 1`. A source C0 rejects stops
  the session with exit 1 and `session: c0 failed` on standard error.

The suite uses the Darwin recipe of suite 42: build the runner with the
binder and the Darwin process linker, replace `build` in a private copy
of `tests/compiler/native/run.lyr` so that it lowers to a Mach-O object
and calls `/usr/bin/ld`, and put `c3` and `lower3` in the directory you
pass as the second argument. The sessions also need `./bind` and
`./link` in the working directory, as the runner does. On Apple silicon
the suite took about a minute, most of it in the sessions' first runs of
new executables and in `xcrun`.
