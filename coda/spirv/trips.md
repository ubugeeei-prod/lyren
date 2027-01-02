# Trip bounds for the example kernels

[Experiment #8196](https://github.com/lyren-lang/lyren/issues/8196) asks
how often an input bounds a loop. The [trips filter](trips_main.lyr)
found a bound for **12 of 13** reachable natural loops and direct self
tail calls across the seven GPU graph modules at `20301302f502`.
The typed library example adds one more bounded loop. The sample includes
deliberate refusals. It gives little evidence about unseen kernels.

A turn is a transfer back to the header. For tail recursion it is a call
back to the same function. Count separately for each entry to the loop.
For a natural loop, `%N` means argument N of the **current invocation**.
A tail call starts a new invocation with new inputs. For the chain of
self tail calls itself, read the bound at the start of the chain.
An upper bound applies even if execution traps earlier. It says nothing
about memory safety, parallelism, calls to other functions or the time a
device takes to complete a dispatch. Compilation and launch are unchanged.

| Input | Function and header | Bound per entry |
|---|---|---|
| gpu_auto | update, squares, shifted ^1 | %0 |
| gpu_auto | dependent, total, trapping ^0 | %0 |
| gpu_auto | stalled ^0 | unknown at ^2 |
| gpu_control | count, swap, escape ^1 | %0 |
| gpu_loops | step ^1, two ^1 and ^3 | %0 |
| gpu_facts, gpu_grid, gpu_map, gpu_team | all | no loops |
| [compute](../../lyren/std/shader/compute.md) | integer and float mix, square, integer twice | no loops |
| [typed offload](../../lyren/std/shader/teams.md#offload-an-ordinary-loop) | total_gpu ^0 | %0 |

## All kernel fixtures

At `15b0512f69`, the [kernel cases](../../tests/compiler/coda/graph/kernels.txt)
use 15 input modules. Count a header once per function, including a
self tail call as one loop. For these modules with loops, the name is the last word
on the request line, before any permission list. The default sum request
selects sum. A function can have both successful and refused requests.

| Scope | Bounded | Unknown |
|---|---:|---:|
| Every function in those modules | 26 | 5 |
| Named by a request | 21 | 1 |
| Named by a request without an unsupported result | 16 | 0 |

The only unknown in a named kernel is stalled. Its request is refused.
Some other requests only ask for analysis, and some countdowns compile
to a closed expression. The counts describe the input graphs.

In addition to the seven GPU modules above, these eight occur in the
same cases. Every known bound here is %0 except threshold, with %2.

| Module | Bounded | Unknown |
|---|---|---|
| [sum](../examples/sum.coda) | sum ^1 | |
| [polynomials](../../tests/compiler/coda/graph/modules/polynomials.coda) | squares, fourth, fixed ^0 and cubic, same ^1 | |
| [higher](../../tests/compiler/coda/graph/modules/higher.coda) | fifth, sixth, product ^0 and combined, idle ^1 | |
| [indexed_fold](../../tests/compiler/coda/graph/modules/indexed_fold.coda) | indexed ^1 | |
| [floats](../../tests/compiler/coda/graph/modules/floats.coda) | series ^1 | slow ^1 through ^4 |
| [float_branches](../../tests/compiler/coda/graph/modules/float_branches.coda) | threshold ^1 | |
| joins, map_words | no loops | |

The shader library writes requests. Its transpose uses the integer exports.
Product, pipeline, repeat and tune select operations from gpu_team. The
host's repetition, GLSL graphics stages, generated SPIR-V reduction loops
and dispatcher iterations are outside the input Coda graph. The compiler
can even [replace total_gpu with a closed expression](teams.md).

## What was checked

After verification, use the dominator tree to find every reachable edge
whose target dominates its source. Group them by header, treating a direct
self tail call as an edge to the entry. Inspect every incoming argument
including multiple transfers from the same block. For the first i32
parameter the supported rules are:

- Start at zero, test unsigned `i < limit`, advance by one. Even at the
  largest limit the last addition is from at most 4294967294.
- Start at a bounded value. Test zero before taking
  a back edge. Subtract one, optionally dividing that result by two as in
  escape. At zero, count and swap still compute a wrapped subtraction
  but never carry it around the loop.

The limit or starting value can be an input or a previously checked
outer counter. Its header dominates the use. Publish the fact only after
checking all incoming edges. A countdown never increases. An ascending
counter starts at zero and each step from i < limit gives i + 1 <= limit.
Thus even the final value is bounded by the same input.

Follow up to two operations when looking for this bound. Bitwise AND
cannot increase either unsigned operand. A logical right shift cannot
increase the left operand. Neither can unsigned quotient or remainder
when defined. A zero divisor traps before the result can be used.
These rules also apply when a limit varies from one turn to the next.
Every step still leaves the ascending counter within the same bound.

The step can use up to two additions or subtractions of i32 constants.
Check the net change modulo 2³². For example, sum and fixed add −1.
Cubic computes (i − 2) + 1. At i = 1 the intermediate wraps and the
result is zero. The guard rules out wrap of the net unit step. Reversing
a subtraction, as in 1 − i, is a different recurrence.

For a countdown, follow the arm taken when the counter is zero.
The selector can be the counter itself or a [floating comparison](../graph/floats.md)
of its signed or unsigned conversion with a literal. Both conversions
take zero to positive zero. Evaluate just this comparison with
[the Coda arithmetic](../graph/floats.lyr). For example, minus_zero
compares equal to negative zero and leaves through its default arm.
For an ascending loop, follow the false arm of its unsigned comparison.
The selected arm must return or jump to a strict dominator of the
header. Search all signed labels before taking the default.
Unrecognized guards, entries or steps give the block where inspection
stopped. This filter does not enumerate irreducible cycles or indirect
or mutual recursion. A line ending in `none` means no loop in this scope.

[Controls](../../tests/compiler/coda/spirv/trips.coda) include a stationary
counter, an even counter which wraps before reaching 4294967295, a
reloaded limit incremented in the body, and a second latch that repeats
one. Backwards alternates between 2 and 4294967295. Cancel subtracts
one and adds it back. The positive control second counts to the second
input. Climb subtracts −1 and commuted adds −1 on the left.

Triangle counts up to the outer index at each inner entry. This pattern also
occurs in [balance](../../tests/compiler/coda/graph/modules/additive_sums.coda).
Underflow counts down by two from one. The next outer value is 4294967295.
The prefix ABBABBB already shows two turns on the second inner entry,
exceeding the input. Both headers must stay unknown.

Otherwise continues on one and exits through the default, like the inner
loop of [pairs](../../tests/compiler/coda/graph/modules/chain_sums.coda).
Sentinel stops at −1 or zero. In past_zero both −1 and the default exit,
but zero takes a step to −1. A single turn exceeds its input of zero.

Bucket masks off all but the low byte, then shifts it right by five.
It mirrors [seven](../../tests/compiler/coda/graph/modules/expression_trips.coda).
Portions counts down from a remainder divided by a second input. Raised
uses OR, so an input of zero still takes one turn. Signed shifts
2147483648 right by 31 with sign extension, producing 4294967295.
Neither of the last two admits the input as a bound.

The growing control distinguishes the two readings. Starting at (4, 1),
three self tail calls reach (1, 4). Only this invocation enters ^3. It
takes four turns, exceeding the caller's original second input of one.
The trace below checks four entries to ^0 followed by five visits to ^3,
including its exit test.

[Tono comparisons](../../tono/bounds.md) could justify a two-step variant
given a precondition such as limit <= 4294967294, together with a link
from non-wrapping arithmetic to the Coda steps. None of the observed
unknowns follows from an unconditional strict decrease. For stalled,
still, cancel and reset there are stationary positive states. Backwards
cycles on input two. For written, an
argument about the mutable cell and word wrap is needed. No proof is
consumed here.

The four loops in slow jump back unconditionally. For threshold, the
comparison of converted zero with 0.1 gives one. That edge exits
before decrementing. The signed conversion can also end the loop
earlier, including a trap on input −1. The bound uses the unsigned
value of %2 and needs no monotonicity of the floating conversion.
Tono comparisons concern naturals and exact integers. They supply no
floating comparison here.

In unordered the comparison with NaN gives zero, so zero still
decrements. In other the conversion reads a different argument.
With inputs 0 and 1, the initial comparison is false and a decrement
wraps to 4294967295. Neither loop gets a bound.

## Replay

Use Bash from the root after the [tool build](README.md#try-it), adding
`graph:coda_dis` and `spirv:trips` to the same loop. Keep `D` and `tools`.
Use matching parser, checker, settlement and Coda filters from one build,
including `coda_lower`. If the census changes, compare the reported
headers and the requests for those names before updating the counts.

```bash
set -eo pipefail
G=tests/compiler/coda/graph/modules
cases=tests/compiler/coda/graph/kernels.txt
awk '{print $3}' "$cases" | LC_ALL=C sort -u > "$D/modules"
while read -r name; do
  src="$G/$name.coda"
  if [[ $name == sum ]]; then src=coda/examples/sum.coda; fi
  "$D/coda_asm" < "$src" > "$D/$name.cw"
  "$D/trips" < "$D/$name.cw" | sed "s/^/$name /"
done < "$D/modules" > "$D/loops"
awk '
  NR == FNR {
    split($0, parts, " [|] ")
    sub(/;.*/, "", parts[3])
    count = split(parts[3], request, " ")
    name = request[count]
    if (name == "-" && parts[2] == "sum") name = "sum"
    key = parts[2] " @" name
    selected[key] = 1
    if (parts[4] !~ /^unsupported/) accepted[key] = 1
    next
  }
  $3 != "none" {
    print
    key = $1 " " $2
    for (i = 3; i <= NF; i++) {
      if ($i != "<=" && $i != "unknown") continue
      all[$i]++
      if (selected[key]) named[$i]++
      if (accepted[key]) kept[$i]++
    }
  }
  END {
    print "all", all["<="], all["unknown"]
    print "named", named["<="], named["unknown"]
    print "accepted", kept["<="], kept["unknown"] + 0
  }
' "$cases" "$D/loops"
"$D/coda_asm" < tests/compiler/coda/spirv/trips.coda > "$D/controls.cw"
"$D/trips" < "$D/controls.cw" > "$D/report"
diff -u tests/compiler/coda/spirv/trips.txt "$D/report"
"$D/trips" < "$D/gpu_auto.cw" | grep -Fx '@stalled ^0 unknown at ^2'

for name in functions real total_gpu; do
  if [[ $name == total_gpu ]]; then
    cat lyren/std/gpu.lyr tests/stdlib/gpu/total.lyr > "$D/$name.lyr"
  else
    awk -v src="$name.lyr" '
      /^cat > / && index($0, src) { copy = 1; next }
      /^LYREN$/ { copy = 0 }
      copy
    ' lyren/std/shader/compute.md > "$D/$name.lyr"
  fi
  printf I | cat - "$D/$name.lyr" | "$tools/lsp_parse" > "$D/tree"
  printf M | cat - "$D/tree" | "$tools/lsp_check" > "$D/marks"
  printf C | cat - "$D/marks" "$D/tree" | "$tools/lsp_settle" | grep -x accepted
  if [[ $name == total_gpu ]]; then
    printf V | cat - "$D/marks" "$D/tree" | "$tools/next_coda" | "$tools/coda_lower" | "$tools/coda_close" |
      "$tools/coda_finish" > "$D/typed"
    { echo 'AP auto 129 1 1 total_gpu'; cat "$D/typed"; } |
      "$D/compile_spirv" | grep -x 'parallel auto-closed i32'
    printf 'kernel total_gpu\n' | cmp - <(head -c 17 "$D/typed")
    tail -c +18 "$D/typed" > "$D/$name.cw"
  else
    cat "$D/marks" "$D/tree" | "$tools/next_coda" | "$tools/coda_lower" | "$tools/coda_close" |
      "$tools/coda_finish" > "$D/$name.cw"
  fi
  "$D/trips" < "$D/$name.cw"
done
```

## Count turns independently

In private copies add one byte per header visit. A marks the outer
header, B the inner one. Subtract the initial visit for each entry.
Compare the unmodified evaluator's final line with and without markers.
The plain modules alone supply the reported bounds. Never dispatch
a counterexample.

```bash
set -eo pipefail
G=tests/compiler/coda/graph/modules
for module in gpu_auto gpu_control gpu_loops controls total_gpu sum polynomials higher \
              indexed_fold floats float_branches; do
  case $module in
    sum) source=coda/examples/sum.coda ;;
    controls) source=tests/compiler/coda/spirv/trips.coda ;;
    total_gpu) "$D/coda_dis" < "$D/total_gpu.cw" > "$D/total_gpu.coda"
           source="$D/total_gpu.coda" ;;
    *) source="$G/$module.coda" ;;
  esac
  awk -v module="$module" '
    /^  @/ {
      tail = /@(dependent|total|total_gpu|trapping|stalled|fourth|fixed|fifth|sixth|product)\(/
      if (module == "polynomials" && /@squares\(/) tail = 1
      nested = /@two\(/
      inner = /@(triangle|underflow)\(/
    }
    { print }
    tail && /^  \^0:/ || !tail && /^  \^1[(]/ { print "    write 65:i32" }
    inner && /^  \^2[(]/ { print "    write 66:i32" }
    nested && /^  \^3[(]/ { print "    write 66:i32" }
  ' "$source" | "$D/coda_asm" > "$D/$module.trace"
done

awk '
  /^  @/ { active = /@growing[(]/ }
  { print }
  active && /^  \^0:/ { print "    write 65:i32" }
  active && /^  \^3[(]/ { print "    write 66:i32" }
' tests/compiler/coda/spirv/trips.coda | "$D/coda_asm" > "$D/growing.trace"
{ echo '1000 growing 4 1'; cat "$D/growing.trace"; } |
  "$D/evaluate" > "$D/growing.out"
printf 'AAAABBBBB\nreturn 4\n' | cmp - "$D/growing.out"

{ echo '1000 underflow 1'; cat "$D/controls.trace"; } |
  "$D/evaluate" > "$D/underflow.out"
grep -q '^ABBABBB' "$D/underflow.out"
grep -x 'inconclusive fuel' "$D/underflow.out"

{ echo '1000 past_zero 0'; cat "$D/controls.trace"; } |
  "$D/evaluate" > "$D/past.out"
printf 'AA\nreturn -1\n' | cmp - "$D/past.out"

{ echo '1000 raised 0'; cat "$D/controls.trace"; } |
  "$D/evaluate" > "$D/raised.out"
printf 'AA\nreturn 1\n' | cmp - "$D/raised.out"
{ echo '1000 portions 16 0'; cat "$D/controls.trace"; } |
  "$D/evaluate" > "$D/divisor.out"
printf 'trap\n' | cmp - "$D/divisor.out"

observe() {
  local module=$1 name=$2 n=$3 expected=$4
  shift 4
  local bound='%0'
  if [[ $name == second ]]; then bound='%1'; fi
  if [[ $name == threshold ]]; then bound='%2'; fi
  local line="@$name ^1 <= $bound"
  case "$name" in
    squares) if [[ $module == polynomials ]]; then line="@$name ^0 <= $bound"; fi ;;
    total|total_gpu|dependent|trapping|fourth|fixed|fifth|sixth|product)
      line="@$name ^0 <= $bound" ;;
    triangle) line="$line ^2 <= $bound" ;;
    two) line="$line ^3 <= $bound" ;;
  esac
  "$D/trips" < "$D/$module.cw" | grep -Fx "$line" > /dev/null
  local request="${fuel:-3000000} $name $*"
  { echo "$request"; cat "$D/$module.cw"; } | "$D/evaluate" > "$D/plain"
  { echo "$request"; cat "$D/$module.trace"; } | "$D/evaluate" > "$D/seen"
  tail -n 1 "$D/seen" | cmp - "$D/plain"
  grep -Eq "^$expected( |$)" "$D/plain"
  awk -v n="$n" -v name="$name" '
    NR == 1 {
      if ($0 !~ /^A[AB]*$/) exit 1
      outer = split($0, visits, "A") - 2
      if (outer > n) exit 1
      for (i = 2; i <= outer + 2; i++) {
        inner = length(visits[i]) - 1
        if (inner > n) exit 1
        if (name == "triangle" && n <= 255 && i <= outer + 1 && inner != i - 2) exit 1
        if (inner >= 0) total += inner
      }
      if (name == "two" && n <= 255 && total != n * (n + 1) / 2) exit 1
      if (name == "triangle" && n <= 255 && total != n * (n - 1) / 2) exit 1
      print name, n, outer, total + 0
    }
  ' "$D/seen"
}

extra() {
  local n=$1 end=$2 f
  observe sum sum "$n" "$end" "$n"
  observe indexed_fold indexed "$n" "$end" "$n"
  observe floats series "$n" "$end" "$n"
  for f in squares fourth cubic fixed; do
    observe polynomials "$f" "$n" "$end" "$n" 1
  done
  observe polynomials same "$n" "$end" "$n"
  for f in fifth sixth product idle; do
    observe higher "$f" "$n" "$end" "$n" 1
  done
  observe higher combined "$n" "$end" "$n" 1 1
}

for n in 0 1 7 255 16383; do
  observe float_branches threshold "$n" return 0 0 0 1072693248 "$n"
  observe controls minus_zero "$n" return "$n"
done
observe float_branches threshold 4294967295 trap 0 0 0 1072693248 4294967295
printf 'A\ntrap\n' | cmp - "$D/seen"

extra 16383 return
for n in 0 1 7 255; do
  extra "$n" return
  for f in climb commuted triangle otherwise sentinel bucket; do
    observe controls "$f" "$n" return "$n"
  done
  for f in update squares shifted; do observe gpu_auto "$f" "$n" return "$n"; done
  for f in total dependent; do observe gpu_auto "$f" "$n" return "$n" 1; done
  if (( n )); then end=trap; else end=return; fi
  observe gpu_auto trapping "$n" "$end" "$n" 1
  for f in count escape; do observe gpu_control "$f" "$n" return "$n"; done
  observe gpu_control swap "$n" return "$n" 1 2
  for f in step two; do observe gpu_loops "$f" "$n" return "$n"; done
  observe total_gpu total_gpu "$n" return "$n" 1
  observe controls second "$n" return 0 "$n"
  observe controls portions "$n" return "$n" 2
done
observe gpu_auto update 16384 return 16384
observe gpu_auto squares 16384 return 16384
observe gpu_auto shifted 16383 return 16383
observe gpu_auto shifted 16384 trap 16384
observe gpu_control escape 4294967295 return 4294967295
observe controls sentinel 4294967295 return 4294967295
printf 'A\nreturn -1\n' | cmp - "$D/seen"

observe controls bucket 4294967295 return 4294967295
printf 'AAAAAAAA\nreturn 7\n' | cmp - "$D/seen"
observe controls portions 16 return 16 2
printf 'AAAAAAAAA\nreturn 8\n' | cmp - "$D/seen"

fuel=1000
max=4294967295
observe controls minus_zero "$max" "inconclusive fuel" "$max"
observe float_branches threshold 2147483647 "inconclusive fuel" 0 0 0 1072693248 2147483647
extra "$max" "inconclusive fuel"
for f in climb commuted triangle otherwise; do
  observe controls "$f" "$max" "inconclusive fuel" "$max"
done
for f in update squares shifted; do observe gpu_auto "$f" "$max" "inconclusive fuel" "$max"; done
for f in total dependent trapping; do
  observe gpu_auto "$f" "$max" "inconclusive fuel" "$max" 1
done
observe gpu_control count "$max" "inconclusive fuel" "$max"
observe gpu_control swap "$max" "inconclusive fuel" "$max" 1 2
for f in step two; do observe gpu_loops "$f" "$max" "inconclusive fuel" "$max"; done
observe total_gpu total_gpu "$max" "inconclusive fuel" "$max" 1
observe controls second "$max" "inconclusive fuel" 0 "$max"
unset fuel

for args in 'still 1' 'wrap 4294967295' 'written 1' 'reset 1' 'stalled 1 1' \
            'backwards 2' 'cancel 1' 'unordered 0' 'other 0 1'; do
  module=controls
  if [[ $args == stalled* ]]; then module=gpu_auto; fi
  { echo "1000 $args"; cat "$D/$module.cw"; } |
    "$D/evaluate" | grep -x 'inconclusive fuel'
done
```

On Darwin arm64, 164 paired observations completed with the expected
return or trap and no underestimates. At 0, 1, 7 and 255 the outer counts
equaled the input except for escape (0, 1, 1, 6), trapping (0, 0, 6,
254), bucket (0, 0, 0, 7) and portions (0, 0, 3, 0). For two the inner totals
were 0, 1, 28 and 32640, consistent with the sum from 1 through the input.
For triangle they were 0, 0, 21 and 32385, the sum of the indices below
the input. The largest valid word index in one page is 16383.
Update and squares completed 16384 turns. Shifted completed
16383, then trapped on a request for one more. Escape took 30 turns at
4294967295. Sentinel returned immediately there. Threshold trapped
before any turn at that input. The 31 fuel-limited comparisons checked
prefixes only, including the largest positive signed counter for threshold.
Both runs ran out of fuel, as did the nine negative probes. Fuel exhaustion
does not establish divergence.

### The last indexed word

Continue in the same Bash session after [counting turns](#count-turns-independently).
The 64 pages in indexed_fold contain 1,048,576 words. A whole run with
that input exhausts the evaluator's fuel. To check every index, replay
eight consecutive ranges using the preceding result as the initial sum.
Only the entry arguments change. Memory starts at zero and the loop
never writes it. Compare the sum at each boundary with the sum of the
indices modulo 2³². A count of 1,048,577 must trap on the next load.

```bash
set -eo pipefail
observe indexed_fold indexed 1048576 "inconclusive fuel" 1048576
# The index and previous sum are the only state across iterations.
# Each slice reads the same immutable zero-initialized memory.
seed=0
for ((lo = 0; lo < 1048576; lo += 131072)); do
  hi=$((lo + 131072))
  sed "s/→ ^1(0:i32, 0:i32)/→ ^1($lo:i32, $seed:i32)/" \
    "$G/indexed_fold.coda" > "$D/slice.coda"
  "$D/coda_asm" < "$D/slice.coda" > "$D/slice.cw"
  awk '{ print } /^  \^1[(]/ { print "    write 65:i32" }' "$D/slice.coda" |
    "$D/coda_asm" > "$D/slice.trace"
  for ext in cw trace; do
    { echo "3000000 indexed $hi"; cat "$D/slice.$ext"; } |
      "$D/evaluate" > "$D/end.$ext"
  done
  tail -n 1 "$D/end.trace" | cmp - "$D/end.cw"
  awk 'NR == 1 && (length != 131073 || /[^A]/) {exit 1}' "$D/end.trace"
  seed=$(awk '/^return / {print $2}' "$D/end.cw")
  test -n "$seed"
  (( (seed & 4294967295) == (hi * (hi - 1) / 2 & 4294967295) )) || exit 1
done
{ echo "3000000 indexed 1048577"; cat "$D/slice.trace"; } |
  "$D/evaluate" > "$D/past"
awk 'NR == 1 && (length != 131073 || /[^A]/) {exit 1}' "$D/past"
grep -x trap "$D/past"
```

On Darwin arm64 the eight ranges each took 131,072 turns. The final
sum was −524288 as a signed word, and the next load trapped. This checks
the loop body over the whole domain with explicit restarts. The standard
evaluator still reports inconclusive fuel on the full input.

### One uninterrupted run

On Darwin arm64, continue with the same assembled modules and the
workspace process binder and linker. Give a private copy of the
[evaluator](../graph/run_main.lyr) two larger budgets for this experiment.
Raising the step ceiling alone left the native process out of fuel.
The [linker prefix](../../lyren/build/native_darwin.md#a-budget)
requests 384 billion native instructions, encoded little-endian.
Keep the standard evaluator for the preceding checks.

```bash
if [[ $(uname -sm) == 'Darwin arm64' ]]; then
  bash .x/join.sh --tools "$tools" lyren/compiler/backends/native/process.lyr \
    coda/graph/run_main.lyr > "$D/long.lyr"
  grep -qx 'let most_steps := 3000000' "$D/long.lyr"
  sed 's/^let most_steps := 3000000$/let most_steps := 16000000/' "$D/long.lyr" |
    "$tools/bind" > "$D/long.link"
  { printf 'LRF0\200\001\000\000'; cat "$D/long.link"; } |
    "$tools/link" > "$D/long.o"
  cc "$D/long.o" -o "$D/long"

  "$D/trips" < "$D/indexed_fold.cw" | grep -Fx '@indexed ^1 <= %0'
  for n in 0 1 1048575 1048576 1048577; do
    for ext in cw trace; do
      { echo "16000000 indexed $n"; cat "$D/indexed_fold.$ext"; } |
        "$D/long" > "$D/long.$ext"
    done
    tail -n 1 "$D/long.trace" | cmp - "$D/long.cw"
    turns=$n
    if (( n > 1048576 )); then
      turns=1048576
      grep -x trap "$D/long.cw"
    else
      word=$(( n * (n - 1) / 2 & 4294967295 ))
      if (( word >= 2147483648 )); then word=$(( word - 4294967296 )); fi
      printf 'return %s\n' "$word" | cmp - "$D/long.cw"
    fi
    awk -v t="$turns" '
      NR == 1 && (length != t + 1 || /[^A]/) { exit 1 }
      END { if (NR != 2) exit 1 }
    ' "$D/long.trace"
  done
fi
```

The first four inputs took exactly n turns. The last two completed
sums were −1572863 and −524288. Asking for one more word trapped after
1,048,576 turns. The failed load adds no back edge. Only the counting
copy of the module writes markers.

### Device result

For a device comparison, keep the same `D` and build the
[Vulkan host](../../lyren/std/shader/compute.md#replay-on-a-software-vulkan-driver).
The trusted dispatch returned 4294443008 on both SwiftShader and an
Apple M2 Max via MoltenVK, the same 32 bits as the final sum above.
This checks the result independently of the instrumented loop. A timeout
(status 124) leaves the result unknown.

```sh
set -eu
{
  echo 'DP auto 1048576 1 1 indexed'
  echo 'kernel indexed'
  cat "$D/indexed_fold.cw"
} | "$D/compile_spirv" > "$D/index.gpu"
awk 'BEGIN { for (i = 0; i < 1048576; i++) print 0 }' |
  "$D/vulkan" --timeout-ms 5000 "$D/index.gpu" > "$D/word"
printf '4294443008\n' | cmp - "$D/word"
```
