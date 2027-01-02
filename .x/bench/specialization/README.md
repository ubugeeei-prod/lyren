# Specialization at scale

Run the [checked pass](../../../lyren/compiler/dependent/specialize.lyr) as a
native process. Each request is one letter, a depth digit and LF. Depths
3, 5 and 8 select sizes 8, 32 and 256. Tree cases spell out both halves of
a balanced tree, even when the halves are identical. The pass counts uses
without a visit budget. Checking a generic tree of size 512 already
exceeds the checker's own limits, so depth 8 stays the largest size.

| Case | Twin | Work for size n | Step calls | Joins | Locals | S0 byte ceiling |
|---|---|---|---:|---:|---:|---:|
| R | r | Repeat the same application n times | 1 | depth | depth | 64 + 32 × depth |
| D | d | Use n distinct keys | n | n − 1 | 0 | 64 + 24 × n |
| O | d | Alternate two overloads for n keys | n | n − 1 | 0 | 64 + 24 × n |
| U | u | Check n unused bindings and keep a single call | 1 | 0 | 0 | 64 |

Uppercase cases instantiate generic `apply`. Lowercase cases call the
concrete operation directly. The control `u` has no idle declarations.
All cases must emit one function. Compare the complete S0 with its twin.
Use distinct filename prefixes such as `mono-r3` and `R3` on macOS.

The [verifier](verify.lyr) reads the three request bytes and the
program's output byte for input zero. The [contract](core/contract.lyr)
checks each word before the next read. It expects the answer modulo 251
and leaves the first source byte for the fragment reader.

The verifier counts fixed fragments of the input and output
printers. Update those checks when deliberately changing printer syntax.
The contract requests one result at a time from the emitted function,
first for every byte, then for 2^31 and 2^32 − 1. It stops at the first
mismatch and accepts only after all 258 replies.
The [full Lyren contract](core/contract.lyr) predicts the counts and values
independently of the generator. From the root after boot, run its
[eight-leaf check](core/check.lyr) with
`"$(cat .work/boot-path)" exec .x/bench/specialization/core/check.lyr`.
It exits with status zero and writes nothing on success. It checks the
source and body counts separately, including the overload split, the
single root beyond the named locals and the exact byte ceiling.

The [fragment reader](core/fragments.lyr) ends the source at NUL and
the emitted body at EOF. The terminator takes no buffer space. EOF
before the separator fails even when the source buffer has room.
The verifier calls `next_byte` once per read. It checks both the byte
limit and the slice length before writing. A full source window needs
another window to find the separator. A full body still needs EOF.
The single-part readers use the same checks and report the last byte
of a window as stored.
The verifier reads the source in windows, then reuses the buffer for
the whole body. The buffer holds 1024 bytes or the case's S0 byte
ceiling, whichever is larger. The source limit stays at 65535 bytes.

The [source counter](core/prints.lyr) retains one byte less than the
longest marker between windows. It subtracts matches wholly inside
that prefix, so each crossing counts once. It checks the first byte of
each marker before comparing the remaining bytes and advances one byte
even after a match. Only the source terminator allows the verifier to
accept the counts and start reading the body.

For example, the windows
`aba` and `baba` with a shared `ba` spell `ababa`. Both `aba` and `ba`
occur twice. A named local counts as a binding too.
The contract checks for one more binding than locals before reporting
the root, steps, joins, locals and body length. The prefix check also
stops at the end of the input. Run the [boundary cases](core/check_fragments.lyr)
with `"$lyr" exec .x/bench/specialization/core/check_fragments.lyr`
using the packed `lyr` below.

The S0 adapter passes the occupied window and the running counts to `inspect_source`.
It calls `inspect_body` only after the source check succeeds. Both sets of printer
markers live in Lyren. The [module writer](../../../lyren/modules/README.md)
lowers their plain `str.bytes` calls to the same S0 byte literals.

The [printer checks](core/prints.lyr) choose the call fragment for the
requested form and require the emitted root before counting bindings.
Run the [combined check](core/check_prints.lyr) with the same module names
as the verifier. Its short markers separate root position from counts.

```bash
dir=$(mktemp -d .work/prints.XXXXXXXX)
bash .x/join.sh --raw -- .x/bench/specialization/core/check_prints.lyr > "$dir/check.lyr"
"$lyr" exec --interpret "$dir/check.lyr"
```

The [statistics writer](core/statistics.lyr) formats six unsigned decimal
fields with five commas and a final LF. Its [check](core/check_statistics.lyr)
covers the exact O8 row and the 66-byte limit with six maximum-width values.
It also checks the expected output of the rejection cases. Invalid requests
and the wrong leaf key produce no output. An unused ill-typed declaration
prints `E38@`, the byte offset of its value and LF. All four probes must
exit with status 1 and leave stderr empty. The report checks the length before
requesting a record window. The full Lyren reader checks the prefix and
final LF before reading the offset in place. Only the expected number of
decimal digits fits. Silent rejections need no window. The window begins
at the returned position, which can differ between inline and file records.
Run `"$lyr" exec .x/bench/specialization/core/check_statistics.lyr`.

The [report reader](core/rows.lyr) checks all six counters against the
two-byte label and the exact length of the emitted body. For example,
the R8 printer emits nine bindings. The row must report one root and
eight named locals. The fields use the writer's decimal spelling, with
no padding. LF or NUL ends the row before the host's extra NUL.
The host rejects an empty capture or more than 66 bytes before copying
from the record store. It keeps the occupied length and writes a fresh
sentinel into the same 137 bytes later used for timings and CSV. Only
the checked counters and label survive that reuse.
Run the [reader checks](core/check_rows.lyr) after boot from the root.

```bash
dir=$(mktemp -d .work/rows.XXXXXXXX)
bash .x/join.sh --raw -- .x/bench/specialization/core/check_rows.lyr > "$dir/check.lyr"
"$lyr" exec --interpret "$dir/check.lyr"
```

The [report writer](../core/csv.lyr) appends four setup fields after
the label and seven result fields after the verifier counts. These
suffixes take at most 45 and 78 bytes respectively, including the LF.
The [row check](core/rows.lyr) returns the two label bytes and the
verified counts by value before measurement. The writer needs at most
137 bytes for the complete line. The label takes two, the single root
takes two including its comma, and the five remaining counts take at
most 55 before the 78-byte suffix. Each depth reuses that space for the
timing row. The first measurement replaces the previous peak. After
reading the timings the driver copies one complete line into a record.
Run `"$lyr" exec .x/bench/core/check_csv.lyr` to check
both layouts, missing RSS and the exact buffer limits.

For a leaf with key k the value is 17x + k. Each join triples the left
operand and adds the right one. Total weight is n². Each bit of a zero-based
index is set on one quarter of the weight, so consecutive one-based keys
add n²(n − 1)/4 to the repeated result. All arithmetic wraps at 32 bits.

## Native units in concatenation order

Use a fresh private directory for artifacts. Paths below refer to the directory
of benchmark sources except for the pass, which uses repository paths.
`body.lyr` is the exact stdout from the pass.

| Executable | Sources, in order |
|---|---|
| generate | [generate.lyr](generate.lyr) alone in Lyren |
| pass | Dependent checker, specializer and function entry as shown below |
| program | `operations.lyr`, `body.lyr`, `entry.lyr` |
| checked | Joined `case.lyr` and `operations.lyr`, then `body.lyr`, `verify.lyr` |

The [report](report.lyr) reads the fixed sources once before forking
the depth workers. It also prepares the pass commands once. Each worker
writes the next source at the [input path](../core/csv.lyr) shared by
Hyperfine and the RSS probe. The parent waits for that worker before
starting the next one. All 21 cases still generate their own source and
check both outputs for each of five distinct exports.

The [unit plans](core/budget.lyr) put each emitted body
between the two records for its executable. Only the measured program
counts toward the native byte limit.

The same module checks the verifier input size before the driver reserves
one record. It holds the three-byte request, one result byte, the source,
a NUL and the emitted body. The driver copies the source once, including
for the deliberate wrong-key rejection.

On Darwin arm64 run `./x boot` once, then these commands from the repository
root. The checker needs the
[wide C0](../../../lyren/bootstrap/c0/core/README.md#units-with-more-tokens),
which the boot builds beside the lowerer. Run each command only after the
previous one succeeds.

```
w=$(mktemp -d /private/tmp/lyren-scale.XXXXXXXX)
sdk=$(/usr/bin/xcrun --sdk macosx --show-sdk-path)
lyr=$(cat .work/boot-path)
tools=$(dirname "$lyr")/workspace-tools
b=.x/bench/specialization
d=lyren/compiler/dependent
"$lyr" build "$b/generate.lyr" --out "$w/generate"
bash .x/join.sh -- "$b"/{case,operations}.lyr > "$w/verifier-head.lyr"
bash .x/join.sh "$d"/{arena,syntax,terms,faces,substitution,arithmetic}.lyr \
  "$d"/{monomials,factor_keys,products,composition,transport,glue,rows,kernel{,_paths,_sums}}.lyr \
  "$d"/{higher,kernel_{glue,ends,uses,calls},projections}.lyr \
  "$d"/{calls,uses,numbers,paths,univalence}.lyr \
  "$d"/{modules,pairs,sums,nested{,_maps,_inductions},groups,written_rows,check}.lyr \
  "$d"/{solutions,evidence,implicits}.lyr \
  "$d"/{signatures,declarations,facts,specialize}.lyr \
  "$d/tests/function_entry.lyr" > "$w/pass.lyr"
```

Compile the remaining units with these commands, starting with `pass`.
Repeat for `program` and `checked` after emitting the body.

```
name=pass
"$tools/c0_wide" < "$w/$name.lyr" > "$w/$name.b0"
"$tools/darwin_arm64" < "$w/$name.b0" > "$w/$name.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$sdk" -lSystem -o "$w/$name" "$w/$name.o"
```

In zsh, time generation once and warm up the pass once per input. Repeat
the timed launch and comparison five times. Take the median elapsed time
and maximum process RSS. Check each exit status and every byte.

```
TIMEFMT='%*E elapsed %M peak KiB'
printf 'O8\n' > "$w/case.in"
time "$w/generate" < "$w/case.in" > "$w/source.lyr"
"$w/pass" < "$w/source.lyr" > "$w/body.lyr"
time "$w/pass" < "$w/source.lyr" > "$w/sample"
cmp "$w/body.lyr" "$w/sample"
cat "$b/operations.lyr" "$w/body.lyr" "$b/entry.lyr" > "$w/program.lyr"
cat "$w/verifier-head.lyr" "$w/body.lyr" "$b/verify.lyr" > "$w/checked.lyr"
```

After compiling both units, give the tiny program one zero byte. Feed the
verifier the selector, that one-byte result, the dependent source, one
NUL and the emitted S0. The O8 row must be `256,1,256,255,0,4791` with the
current printer. The columns are n, roots, steps, joins, locals and S0 bytes.

```
printf '\0' > "$w/zero"
"$w/program" < "$w/zero" > "$w/result"
cat "$w"/{case.in,result,source.lyr,zero,body.lyr} > "$w/check.in"
"$w/checked" < "$w/check.in"
wc -c "$w"/{source.lyr,body.lyr,program}
du -k "$w"/{source.lyr,body.lyr,program}
```

## Linux report

The [probe driver](../../probes.lyr) links [report.lyr](report.lyr) as a separate
LRP7 process. It builds the standalone compiler once and shares it between
the native comparison and specialization cases. It joins the verifier
prefix once before the rejection cases and reuses it for every body.

Run the integrated probes’ `native` command with a fresh absolute
scratch directory containing the current `bind`, `link`, packed `lyr` and
its adjacent `workspace-tools` as in the [native probe](../README.md),
a path without spaces and a writable `reports/`. Use the native
probe's GNU time, Hyperfine and jq. Run serially because the existing timing
helpers reuse `result.bin` and `peak.txt`. The hook checks invalid depth, trailing input,
a bad trailing declaration and an incorrect key before sampling.

* `reports/specialization-setup.csv` measures the first native build of
  each tool and each source generation once. Wall time includes GNU time
  and capture through the report driver. The `generate` row now includes the
  packed compiler writing the executable with `--out`. Earlier builds used
  the standalone S0 compiler and saved its stdout after the timer. The pass
  build and source generation still save stdout afterwards. Bootstrap and
  verifier builds are outside the timer.
* `reports/specialization.csv` measures the pass from process launch through
  output, including parsing, checking and normalization. The checked warmup
  supplies the reference for five single-run Hyperfine launches and five
  separate RSS launches. Each output must match. JSON indices for
  `scale-pass-INDEX.json` are 100 × ASCII letter code + 10 × depth + 0 through 4.
  The [schedule check](core/check_schedule.lyr) covers the 105 names and
  the order `r R d D O u U` at depths 3, 5 and 8. Each depth runs in a
  separate process. Both `D` and `O` use the body of `d` for comparison.
  Missing that body fails the report. The [contract](core/contract.lyr)
  selects the next column and its comparison target. The driver copies
  each label before reusing its two bytes. Run the check after boot with
  `"$(cat .work/boot-path)" exec .x/bench/specialization/core/check_schedule.lyr`.
* Zero reported RSS is NA. Initial guards allow 16 MiB for the pass,
  64 KiB allocated for the S0 file and 32 KiB plus 20 bytes per S0 byte
  for the executable. Disk columns measure individual files with `du -sk`.
  Recheck these margins on Linux before tightening. Time remains descriptive.
  The [budget checks](core/check_budget.lyr) exercise each inclusive limit
  and the next value, including the zero RSS sentinel. Run them from the
  root with the packed compiler after boot.

```sh
"$(cat .work/boot-path)" exec .x/bench/specialization/core/check_budget.lyr
```

## Darwin arm64 observations

After the shared application cache landed, five measured launches per
depth-eight input gave these median wall times and maximum RSS readings.
zsh measured the native function stage after one warmup. Each timed output
matched the warmup. Generation and native builds are outside the timer.
The ELF column counts cross-compiled Linux bytes for the operations, emitted
function and byte adapter. Runtime checks on this host used Mach-O.

| Case | Input bytes | Median ms | Peak KiB | S0 bytes | ELF bytes |
|---|---:|---:|---:|---:|---:|
| r8 | 13884 | 108 | 1952 | 262 | 24195 |
| R8 | 16516 | 281 | 2368 | 262 | 24195 |
| d8 | 14288 | 129 | 2000 | 4791 | 102211 |
| D8 | 16920 | 305 | 2400 | 4791 | 102211 |
| O8 | 21272 | 379 | 2560 | 4791 | 102211 |
| u8 | 82 | 4 | 1808 | 52 | 19075 |
| U8 | 16588 | 310 | 2480 | 52 | 19075 |

The 256 unused declarations add checking time even though both versions
emit the same 52 bytes of S0.
