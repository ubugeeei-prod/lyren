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

The [verifier](verify.lyr) counts fixed fragments of the input and output
printers. Update those checks when deliberately changing printer syntax.
It also runs the emitted function on all byte values, 2^31 and 2^32 − 1.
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
| generate | `case.lyr`, `generate.lyr` |
| pass | Dependent checker, specializer and function entry as shown below |
| program | `operations.lyr`, `body.lyr`, `entry.lyr` |
| checked | `case.lyr`, `operations.lyr`, `body.lyr`, `verify.lyr` |

On Darwin arm64 run `./x boot` once, then these commands from the repository
root. The checker needs the
[wide C0](../../../lyren/bootstrap/c0/core/README.md#units-with-more-tokens),
which the boot builds beside the lowerer. Run each command only after the
previous one succeeds.

```
w=$(mktemp -d /private/tmp/lyren-scale.XXXXXXXX)
sdk=$(/usr/bin/xcrun --sdk macosx --show-sdk-path)
tools=$(dirname "$(cat .work/boot-path)")/workspace-tools
b=.x/bench/specialization
d=lyren/compiler/dependent
cat "$b"/{case,generate}.lyr > "$w/generate.lyr"
bash .x/join.sh "$d"/{arena,syntax,terms,faces,substitution,arithmetic}.lyr \
  "$d"/{composition,transport,glue,kernel,kernel_paths,kernel_sums,higher}.lyr \
  "$d"/{kernel_glue,uses,numbers,paths,univalence,modules,pairs,sums}.lyr \
  "$d"/{groups,check,declarations,facts,specialize}.lyr \
  "$d/tests/function_entry.lyr" > "$w/pass.lyr"
```

Compile each named unit with these commands, starting with `generate` and
`pass`. Repeat for `program` and `checked` after emitting the body.

```
name=generate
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
cat "$b"/{case,operations}.lyr "$w/body.lyr" "$b/verify.lyr" > "$w/checked.lyr"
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
the native comparison and specialization cases.

Run the integrated probes’ `native` command with a fresh absolute
scratch directory containing the current `bind` and `link` executables,
a path without spaces and a writable `reports/`. Use the native
probe's GNU time, Hyperfine and jq. Run serially because the existing timing
helpers reuse `result.bin` and `peak.txt`. The hook checks invalid depth,
a bad trailing declaration and an incorrect key before sampling.

* `reports/specialization-setup.csv` measures the first native build of
  each tool and each source generation once. Wall time includes GNU time
  and capture through the report driver. Saving and measuring the resulting
  file happen afterwards. Bootstrap and verifier builds are outside the timer.
* `reports/specialization.csv` measures the pass from process launch through
  output, including parsing, checking and normalization. The checked warmup
  supplies the reference for five single-run Hyperfine launches and five
  separate RSS launches. Each output must match. JSON indices for
  `scale-pass-INDEX.json` are 100 × ASCII letter code + 10 × depth + 0 through 4.
* Zero reported RSS is NA. Initial guards allow 16 MiB for the pass,
  64 KiB allocated for the S0 file and 32 KiB plus 20 bytes per S0 byte
  for the executable. Disk columns measure individual files with `du -sk`.
  Recheck these margins on Linux before tightening. Time remains descriptive.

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
