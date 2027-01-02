# Count passes over a unit

Use this [#6847](https://github.com/lyren-lang/lyren/issues/6847)
probe to tell why a [returned group](../../lyren/generate/turns.md#returned-groups)
needed another pass. The same `unsupported expression` can mean that the
next match needs a 33rd retry record or that a single group needs 41 words.

## Baseline

Measured on macOS arm64 with one generator process at a time. Both
requests agree on the counts below except where noted. Each pass calls
[lower_loaded](../../lyren/generate/taken.lyr) once, including the last
pass. Each `retry pass=` line before the last one records a retry.
Each `retry visit=` line gives the declaration index passed to
[lower_alone](../../lyren/generate/functions.lyr). This includes partial
work in a failed pass. Indexes can be reused after a restart.

| Input | Passes | Peak records | Result |
| --- | ---: | ---: | --- |
| RUN.UNIT.643 | 3 | 2 | tag, then width 9 |
| RUN.UNIT.644 | 2 | 1 | tag |
| RUN.UNIT.645 | 13 | 12 | six pairs of tag and width 10 |
| 17x3 | 1 | 0 | success without retry |
| 16x4 | 2 | 16 | success |
| 17x4 | 2 | 17 | success |
| 25x4 | 4 with drafts, 2 without | 25 | local limit after all 25 tags |
| 33x4 | 2 | 32 | retry-limit at 5672..5710 |
| 40 | 4 | 3 | tag, width 40, then early parts |
| 41 | 2 | 1 | product-limit at 417..649 |

With and without [width collection](../../lyren/generate/widths.lyr),
both modes emit 19,803 bytes of S0 for `17x3` and 15,490
for `17x4`. Compare each input across modes. The two programs differ.

At 157bec02e6 each wide match needed a second retry to learn the width
of six words. The seventeenth match ran out of retry records. Now
[the first request](../../lyren/generate/one_of.lyr) saves the widths
it already knows. RUN.UNIT.645 still widens on later arms.

[choices.lyr](workloads/choices.lyr) writes one unit per invocation. In `16x4`, 16
independent matches return races. One child captures four words on the
wider arm. In `40` and `41` the arms place their captures in alternating
positions, so the sum of the maxima matters. The other three inputs come
from [task_results.lyr](../../lyren/.x/tests/evaluation/units/task_results.lyr)
with explicit imports.

## Independent matches

On 3 January 2027 the 17 four-word matches went from 18 passes to two.
The three-word control still takes one. Reversing the declarations gave
the same counts. Putting the caller first still needed 18 passes. It
types its callees recursively before the outer walk reaches them.
An intervening dependency ends a batch. Neither case licenses changing
the order in which the generator visits functions on the successful pass.

The first failure reserves one row. The generator then tries adjacent
unvisited functions of rank one with a match as their body. A candidate
must request that exact match and supply a concrete width through
`first_width`. No candidate may add a place demand. A probe uses the
current unused width row as scratch, records only a position and width
outside the live prefix, and restores the state that survives a restart.
The normal reset discards all provisional declarations and drafts.

The next pass consumes a candidate only on reaching the same untyped
function in order. An earlier failure can still claim the next free row.
A skipped function, a new demand or the end of the table stops reuse.
The normal tagged lowering checks every arm and handles any further
width mismatch. There is no probe output in the finished program.

The call marks of a unit occupy a square bounded by its declaration
count. A retry clears that square before restoring the shorter prefix.
[Table output](../../lyren/generate/state.lyr) therefore skips the unused
caller rows when searching for the next nonzero word. It still measures
the run from the preceding end, including every skipped zero. Compare
the encoded results before and after this change with the same lowering.
Across 204 requests, including six refusals, the streams were identical.

On 3 January 2027, an Apple M2 Max ran the filters from 2689c43a1d and
the two changes above, built with the same wide C0 and Coda tools.
Time the uninstrumented `next_generate` from spawn through exit, reading
a saved `next_load` request and collecting stdout. Check each response
against that tool's warm-up and compare the finished S0 between tools.
Two series used opposite initial orders, each with a warm-up pair and
then 21 and 41 pairs respectively. Reverse the order every two rounds.
The one-minute load stayed between 13.88 and 16.11. These are pooled
medians in milliseconds. A separate 11-pair run used `/usr/bin/time -l`
to count retired instructions.

| Input | Before | After | Median retired instructions (millions) |
| --- | ---: | ---: | ---: |
| 17x3 drafts | 12.57 | 12.27 | 48.55 → 45.39 |
| 17x3 plain | 14.52 | 12.95 | 52.85 → 49.62 |
| 17x4 drafts | 23.34 | 13.84 | 112.92 → 51.06 |
| 17x4 plain | 21.76 | 14.30 | 113.17 → 54.92 |

The small difference for 17x3 with drafts changed sign between series
(11.76 to 11.57 and 12.57 to 12.67). The reduction in work on that input
is clearer in the instruction counts. Both four-word medians fell in
both series.

## Build a private generator

Run the blocks in the same Bash session from the repository root. The
first adds six words to the saved header in a copy of the boot unit.
It also snapshots the 4,100 bytes of use indexes and 57,344 bytes of text
records and data after those six words. It checks them after every pass and
reset, without restoring them or charging the probe to the copy counts.
It saves the request before `note_taken` consumes it and calls
[retries.lyr](reports/retries.lyr) after the retry decision. It counts the bytes
passed to `clear_registers` in `run_again` and `clear_calls`. On the first pass it checks
[the clearing loop](../../lyren/generate/registers.lyr) on every length
from zero to 24 words with a nonzero word on either side of the range.
At the end of each pass it checks
for both a read and a call from the dispatcher to each recorded arm.
It dirties the final call mark before each reset. Before restoring the
tables it checks the full call matrix, appended declarations, groups,
failures, filler count, handoffs and text lookup including skipped ranges.
A missing or stale mark leaves a line in the output that fails the comparison below.
Before restarting it fills the unused instance rows with all bits set.
It also poisons the constructor entries and parts, leaving the three
cleared registers intact.
The [full Lyren classifier](core/retry.lyr) distinguishes a new layout
from a move or parts request, records the peak before a draft reset and
counts the ranges cleared by each restart. The adapter reads a new record
only when the count grew. The installed tools and their output stay unchanged.
Run the [classifier tests](core/check_retry.lyr) with the packed driver
before joining the private generator.

```bash
set -euo pipefail
export LC_ALL=C
./x boot --jobs 1
lyr=$(cat .work/boot-path)
b=$(dirname "$lyr")
t="$b/workspace-tools"
u=$(mktemp -d .work/retries.XXXXXXXX)
grep -Fqx 'let first_kept := 16' "$b/units/next_generate"
sed '
  /^let first_kept := 16$/s/16$/61484/
  /:= move_tables g kept false;/i\
    let _ := retry_snapshot g kept;
  /:= lower_alone g b index;/i\
    let _ := retry_field "retry visit=" index;\
    let _ := write 10;
  /^let clear_calls :/s/bytes ->/bytes -> bytes ->/
  /^let clear_calls :/,/^    )$/ {
    s/| g rows width/| g kept rows width/
    s/clear_calls g /clear_calls g kept /
    s/clear_registers g /retry_clear g kept /
  }
  /^let run_again :/,/^  )$/ {
    /:= clear_calls g n width;/i\
        let _ := retry_corner g n;
    s/clear_calls g /clear_calls g kept /
    s/clear_registers g /retry_clear g kept /
    /:= forget_drafts g;/a\
        let _ := retry_check_tables g kept;\
        let _ := retry_poison g (load_word kept 0);
    /:= move_tables g kept true;/i\
        let _ := retry_check_calls g behind;
    /:= lower_loaded g b last;/a\
    let count := load_word g generate_taken_base;\
    let owner := load_word g (generate_taken_base + 4);\
    let name  := load_word g (generate_taken_base + 8);\
    let plain := draft_word g 0;
    /^    match again with$/i\
    let _ := retry_pass g b kept count owner name plain again;
  }
' "$b/units/next_generate" > "$u/probe.lyr"
grep -Fqx 'let first_kept := 61484' "$u/probe.lyr"
test "$(grep -c ':= retry_snapshot ' "$u/probe.lyr")" = 1
test "$(grep -c ':= retry_check_tables ' "$u/probe.lyr")" = 1
test "$(grep -c ':= retry_poison ' "$u/probe.lyr")" = 1
test "$(grep -c ':= retry_pass ' "$u/probe.lyr")" = 1
test "$(grep -c ':= retry_field "retry visit=" ' "$u/probe.lyr")" = 1
test "$(grep -c ':= retry_check_calls ' "$u/probe.lyr")" = 1
test "$(grep -c ':= retry_corner ' "$u/probe.lyr")" = 1
grep -q 'retry_clear g kept start (start + width)' "$u/probe.lyr"
"$lyr" exec --interpret .x/bench/core/check_retry.lyr
bash .x/join.sh --tools "$t" -- .x/bench/core/retry.lyr >> "$u/probe.lyr"
cat .x/bench/reports/retries.lyr >> "$u/probe.lyr"
# The reference takes the ordinary one-request path at each failure.
test "$(grep -c 'probe_widths g b next' "$b/units/next_generate")" = 1
sed 's/probe_widths g b next/0/' "$b/units/next_generate" > "$u/serial.lyr"
for tool in probe serial; do
  "$b/bind" < "$u/$tool.lyr" | "$b/link" > "$u/linked"
  case $(uname -s) in
    Darwin)
      xcrun ld -arch arm64 -platform_version macos 13.0 13.0 \
        -syslibroot "$(xcrun --show-sdk-path)" -lSystem -o "$u/$tool" "$u/linked" ;;
    Linux)
      mv "$u/linked" "$u/$tool"
      chmod u+x "$u/$tool" ;;
  esac
done
"$lyr" build .x/bench/workloads/choices.lyr --out "$u/make"
printf 'Probe directory %s\n' "$u"
```

## Replay and compare

The second block compares the exit status and every byte of the refusal or
finished S0. The [generator](../../lyren/generate/README.md) now passes
binary tables to `next_finish`. Poisoning unused slots can change these
tables. Separate the text trace by its byte length and finish both streams
independently. An unexpected diagnostic in the trace fails the comparison.

`V` allows drafts and `v` starts without them. Use distinct
file names even on case-insensitive file systems. Keep the three
expected failures separate from successes. When support changes, update
the corresponding controls below.

```bash
for name in 17x3 16x4 17x4 25x4 33x4 40 41; do
  "$u/make" "$name" > "$u/$name.lyr"
done
# Type the flag in 643 so the next group is a separate parameter.
src=lyren/.x/tests/evaluation/units/task_results.lyr
for id in 643 644 645; do
  {
    echo 'let env.core.(bool.(bool, false, true), effect.(log), num.(u32))'
    echo 'let env.core.task.(async, future, join, race)'
    sed -n "/id := \"RUN.UNIT.$id\"/,/^    \"\"\",/s/^    //p" "$src" |
      sed '$d;s/| flag (/| (flag : bool) (/'
  } > "$u/$id.lyr"
done

# Keep a use index and two different texts live across the layout retry.
{
  echo 'let env.core.(array.(array), mem.(ref), num.(nat))'
  sed '/^let main :=/,$d' "$u/644.lyr"
  cat <<'LYR'
let first :=
  | {n @ 0 : nat} (xs : ref (array u32 n)) {h @ 0 : 0 < n} : u32 -> xs[0]
let main :=
  | () -> (
    (choose true).await;
    (choose false).await;
    let xs : array u32 2 := [7, 8];
    first (ref xs)
  )
LYR
} > "$u/lookup.lyr"

for n in 0 1 8 21 32; do
  {
    echo 'let env.core.(num.(u8), task.(async))'
    echo 'let give_turn : () -> () / async'
    echo 'let step : u8 -> u8 / async :='
    echo '  | n -> ('
    for ((i = 0; i < n; i++)); do echo '    give_turn ();'; done
    echo '    n'
    echo '  )'
    echo 'let main :='
    echo '  | () -> step 6'
  } > "$u/turn$n.lyr"
done

cp tests/compiler/placement/values/turn_peer.lyr "$u/turn_peer.lyr"
for name in lookup 643 644 645 17x3 16x4 17x4 25x4 33x4 40 41 turn{0,1,8,21,32,_peer}; do
  (printf I; cat "$u/$name.lyr") | "$t/lsp_parse" > "$u/image"
  (printf C; cat "$u/image") | "$t/lsp_check" > "$u/check"
  (printf Z; cat "$u/check" "$u/image") | "$t/lsp_settle" | grep -qx accepted
  (printf E; cat "$u/check" "$u/image") | "$t/lsp_settle" > "$u/answers"
  "$t/next_collect" < "$u/image" > "$u/table"
  for mode in V v; do
    case "$mode" in
      V) trace="$u/$name.drafts" ;;
      v) trace="$u/$name.plain" ;;
    esac
    (printf %s "$mode"; cat "$u/image" "$u/table" "$u/answers") |
      "$t/next_load" > "$u/request"
    before=0
    serial=0
    after=0
    "$t/next_generate" < "$u/request" > "$u/plain" || before=$?
    "$u/serial" < "$u/request" > "$u/full" || serial=$?
    test "$before" = "$serial"
    "$u/probe" < "$u/request" > "$u/observed" || after=$?
    test "$before" = "$after"
    case "$name" in
      25x4|33x4|41) test "$after" = 1 ;;
      *) test "$after" = 0 ;;
    esac
    sed '/^retry total /q' "$u/observed" > "$trace"
    grep -q '^retry total ' "$trace"
    if grep -v '^retry ' "$trace"; then exit 1; fi
    header=$(wc -c < "$trace")
    tail -c "+$((header + 1))" "$u/observed" > "$u/payload"
    if test "$after" = 0; then
      "$t/next_finish" < "$u/plain" > "$u/expected"
      "$t/next_finish" < "$u/payload" > "$trace.s0"
      "$t/next_finish" < "$u/full" > "$u/reference"
      cmp "$u/expected" "$u/reference"
      cmp "$u/expected" "$trace.s0"
    else
      cmp "$u/plain" "$u/full"
      cmp "$u/plain" "$u/payload"
      cat "$u/payload" >> "$trace"
    fi
    visits=$(grep -c '^retry visit=' "$trace")
    printf '%s %s exit=%s visits=%s ' "$name" "$mode" "$after" "$visits"
    grep '^retry total ' "$trace"
    case "$name" in
      17x3|17x4) echo "$name $mode bytes=$(wc -c < "$trace.s0")" ;;
      turn*)
        peak=$(awk '/let p := frame_new m / {if ($6 > n) n = $6}
                    END {print n+0}' "$trace.s0")
        echo "$name $mode bytes=$(wc -c < "$trace.s0") peak_words=$peak"
        case "$name" in
          turn0) test "$peak" = 0 ;;
          turn_peer) test "$peak" = 2 && test "$visits" = 15 || exit 1 ;;
          *) test "$peak" = 1 && test "$visits" = 7 || exit 1 ;;
        esac ;;
    esac
  done
  case "$name" in
    17x3|17x4|turn*) cmp "$u/$name.drafts.s0" "$u/$name.plain.s0" ;;
  esac
done

for mode in drafts plain; do
  for name in lookup 643 644 645 17x3 16x4 17x4 40; do
    grep -q '^retry pass=.* done$' "$u/$name.$mode"
  done
  grep -q '^retry total passes=2 peak=1 ' "$u/lookup.$mode"
  grep -q '^retry total passes=1 peak=0 ' "$u/17x3.$mode"
  grep -q '^retry total passes=2 peak=16 tables=61180 .* cleared=89412 ' "$u/16x4.$mode"
  grep -q '^retry total passes=2 peak=17 ' "$u/17x4.$mode"
  grep -q '^retry total passes=2 peak=32 ' "$u/33x4.$mode"
  grep -q '^limit 2@' "$u/25x4.$mode"
  grep -q '^retry pass=.* retry-limit .*at=5672\.\.5710$' "$u/33x4.$mode"
  grep -q '^retry pass=.* product-limit words=41 at=417\.\.649$' "$u/41.$mode"
done
grep -q ' records=0 no-drafts ' "$u/25x4.drafts"
grep -q '^retry total passes=4 peak=25 ' "$u/25x4.drafts"
grep -q '^retry total passes=2 peak=25 ' "$u/25x4.plain"
test "$(grep -c '^retry visit=' "$u/16x4.drafts")" = 134
test "$(grep -c '^retry visit=' "$u/16x4.plain")" = 182
```

## Check cleanup after replay

Combine each control with the losing futures from
[MEM.SHARE.632](../../lyren/.x/tests/ownership/sharing/race_captures.lyr).
Run this block in the same session. Give the fixtures their own workspace
so they use the default dialect. Otherwise they inherit S0 from the
[repository root](../../.config.lyr). The first race releases one token.
The second releases four in reverse order. Neither losing body should log.

```bash
printf '%s\n' 'let env.std.build.(workspace)' 'let {pub} root := workspace ()' > "$u/.config.lyr"
src=lyren/.x/tests/ownership/sharing/race_captures.lyr
{
  echo 'let env.core.(bool.(bool, false, true), effect.(attempt, log), mem.(alloc), num.(u32))'
  echo 'let env.core.task.(async, future, race)'
  sed -n '/id := "MEM.SHARE.632"/,/^    """,/s/^    //p' "$src" | sed '$d'
} > "$u/owners.lyr"
cat > "$u/owners.expected" <<'OUT'
first
closed 1
second
closed 5
closed 4
closed 3
closed 2
end
OUT
for width in 3 4; do
  base="$u/17x$width"
  sed -e '1d' -e 's/^let main :=/let run :=/' "$base.lyr" > "$base.decls"
  {
    head -2 "$u/owners.lyr"
    cat "$base.decls"
    tail -n +3 "$u/owners.lyr" | sed '/(choose true).await;/i\
    let total := run ();' | sed 's/log "end"$/log "end"; total/'
  } > "$base.owners.lyr"
  cp "$u/owners.expected" "$base.owners.expected"
  echo "value $((width*(width+1)/2))" >> "$base.owners.expected"
done
echo "value ()" >> "$u/owners.expected"
for name in owners 17x3.owners 17x4.owners; do
  for method in interpret native; do
    result=$u/$name.$method.log
    echo "$name $method"
    "$lyr" exec --"$method" "$u/$name.lyr" > "$result" 2>&1 || { head -15 "$result"; exit 1; }
    diff -u "$u/$name.expected" "$result"
  done
done
```

## Pauses

The numbered `turn` inputs keep one argument across repeated calls to `give_turn`.
Count the largest payload in a generated `frame_new`, excluding its header
and child. Bytes count the generator output before adding the runtime.
Each input takes one pass. The two modes emit the same text. The byte
counts below were checked on b4db6ffcae.

| Calls | Visits with drafts | Visits without drafts | Bytes | Peak words |
| ---: | ---: | ---: | ---: | ---: |
| 0 | 2 | 4 | 804 | 0 |
| 1 | 7 | 7 | 7,559 | 1 |
| 8 | 7 | 7 | 15,339 | 1 |
| 21 | 7 | 7 | 32,897 | 1 |
| 32 | 7 | 7 | 50,134 | 1 |

At 112de6d9e3, 32 calls took 38 visits and 231,642 bytes with the same
one-word payload. [Replay](../../lyren/generate/resumes.lyr) now writes
the next unit call and its resume entry together. They pass the same
variables, cancellation flag and encoded status to one continuation.
A missing binding, an open match or attempt, or a loop part keeps its
own replay. [turn_shared](../../tests/compiler/placement/values/turn_shared.lyr)
checks immediate success, cancellation and repeated suspension with a live array.

In [turn_peer](../../tests/compiler/placement/values/turn_peer.lyr) a peer
logs between two calls that each pause twice. The caller keeps one word
across both calls, then two across its own pause. The peer keeps none.
Both modes take 15 visits and write 13,851 bytes.

At 050ceb5af4 the first pause saved one word and each later pause saved
two more. With 21 calls the largest frame saved 41 words and the output
was 366,031 bytes. The 22nd call reached the binding and group limit.
The [placement case](../../tests/compiler/placement/values/turn_chain.lyr)
also checks a child that pauses again before it logs its result.

## Read a trace

In `$u/33x4.drafts`, the last two `retry pass=` lines are

```text
retry pass=1 records=1 tag first=115 at=177..215
retry pass=2 records=32 retry-limit first=5610 at=5672..5710
```

`first` is the start of the first arm. Group lines by this offset to
count retries per match. `tag` requests a tagged place and `width` gives
the new total in words. `at` is a half-open byte range in the input file,
using the longest node that starts at the reported offset. Other retries
record a closure move, a parts policy, a return to the home thread or a
restart without drafts. A terminal `stopped` leaves the reason to the
ordinary verdict.

Only the first row is live at the end of pass one. Each of the next 31
functions claims its own row when it is reached on pass two. The last
match still fails at the original offset. No probe increases the limit.

For `16x4.drafts`, one retry restores 61,180 table bytes and 1,232 mark
bytes, clears 89,412 bytes and discards 2,688 draft bytes. With `v` only
the last figure changes, to zero. These logical counts include clearing
the shape index twice (32,784 bytes each). They exclude the initial
snapshot and the temporary save and restore in `move_probe` (5,192 bytes
each). Draft records end at the output buffer. `peak` includes the count
before a fallback clears the retry table.

## Earlier measurements

Before width collection, 16 retries restored 978,880 table bytes and
19,712 mark bytes, cleared 860,392 bytes and discarded 87,172 draft bytes.

At 7dcf9217e4 the retries cleared 2,683,968 bytes. Both ends of a call
index declarations. At the end of a pass with `n` declarations, each of
the first `n` rows now clears only its first `n` bytes rounded up to a
word. The appended declarations, groups, failures and handoffs use the
same bound. Constructor counts reset before reuse, and the unused space
after the text lookup stays untouched. Rounding down instead leaves a
`stale word` on the 16-match input.

Ordinary macOS arm64 generators built with wide C0, one process at a
time, took the following times in ms. Compare 7dcf9217e4 with the
bounded reset. After one first pair, alternate order for eleven pairs.
Time each fresh process on the saved request with `/usr/bin/time -l`
inside a monotonic clock interval. Check exit status and output each
time. These are warm file caches, with no reuse between processes.

| Request | First pair | Before median (range) | After median (range) | Median retired instructions (millions) |
| --- | --- | --- | --- | --- |
| 16x4 drafts | 70.92 / 70.25 | 69.99 (68.55–71.78) | 67.99 (67.54–68.99) | 552.19 → 523.58 |
| 16x4 plain | 69.72 / 68.26 | 71.00 (69.84–71.81) | 69.44 (68.72–70.58) | 560.06 → 531.20 |
| 17x3 drafts | 34.07 / 34.38 | 33.75 (33.18–34.20) | 33.92 (33.38–34.46) | 216.77 → 216.64 |

The 17x3 control never retries. Its times overlap. No input gained a
retry slot or a wider result.

At 2a4748fe2c the retries cleared 3,404,864 bytes, including the 4,096
bytes per retry added for handoffs in 62ce6e3e3c. There are no initial
instances here. Skipping 512 unused [rows](../../lyren/generate/rows.lyr)
of eleven pairs saves 45,056 bytes per retry. A temporary row is cleared
when taken. A permanent row gets a complete copy before it becomes visible.

At 4219f6cac3 the retries restored 978,944 table bytes and cleared
4,322,432 bytes. [Lowering](../../lyren/generate/taken.lyr) now leaves
the read-only use and text tables in place, saving 61,444 bytes of
clearing per retry even on this input with no literals or use records.
The last lookup position still resets.

At 32f22cec97 the same retries cleared 20,216,960 bytes. Each retry
cleared all 1,024 rows of [call marks](../../lyren/generate/recursion.lyr).
The input starts with 17 declarations, but lowering adds functions.
Before width collection, 16 retries cleared between 22 and 84 rows each. The count includes
all declarations at the end of that pass, before restoring the original 17.

At 01ee70a16f the same input visited functions 1,357 times with drafts
and 1,405 times without them. Recording the
[read and call](../../lyren/generate/stored.md#call)
directly for a finished arm that adds no effects, requests, failures or
result regions brought those counts to 779 and 827 in 17 passes.

The totals use the lengths in the saved header, the ranges measured in
`run_again` and `clear_calls`, the ranges cleared by
[forget_drafts and gives_up_drafts](../../lyren/generate/drafts.lyr)
and [keep_home](../../lyren/generate/away.lyr), and the length of the kept
drafts before each reset. Check those ranges again when changing the reset
code. The probe walks syntax nodes to show spans, so time ordinary builds
separately.
