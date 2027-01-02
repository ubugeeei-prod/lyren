# Call cooperative kernels from Lyren

Use the [S0 request writers](primitive.lyr) and the optional
[Vulkan host](vulkan.c) to call a kernel and consume its result in a Lyren
program. See the [schedules and ABI](../../../coda/spirv/teams.md) for
accepted expressions, limits and buffer layouts.

## Prepare the shaders

Continue in the Bash session from [the vector example](compute.md#a-vector-and-a-scalar)
with `coda_asm`, `compile_spirv`, `spirv-val` and the host available.
Build [product.lyr](product.lyr), which writes a request,
[pipeline.lyr](pipeline.lyr), which makes two synchronous GPU calls, and
[repeat.lyr](repeat.lyr), which reuses one plan,
[alternate.lyr](alternate.lyr), which alternates a scan and sum, and
[tune.lyr](tune.lyr),
which selects a subgroup sum or a device search.

```bash
for tool in product pipeline repeat alternate tune; do
  case $(uname -sm) in
    'Linux x86_64')
      "$lyr" build "//std/shader:$tool" --profile release
      cp ".work/release/std+shader/$tool" "$D/$tool" ;;
    'Darwin arm64')
      "$lyr" build "//std/shader:$tool" --profile dev
      "$tools/darwin_arm64" < ".work/dev/std+shader/$tool.b0" > "$D/$tool.o"
      cc "$D/$tool.o" -o "$D/$tool" ;;
  esac
done
"$D/coda_asm" < tests/compiler/coda/graph/modules/gpu_team.coda > "$D/ops.cw"
{ "$D/product"; cat "$D/ops.cw"; } | "$D/compile_spirv" > "$D/product.gpu"
tail -c +65 "$D/product.gpu" | spirv-val --target-env vulkan1.1 -
for op in scan sum; do
  { echo "DP $op 4 1 1 sum"; cat "$D/ops.cw"; } |
    "$D/compile_spirv" > "$D/$op.gpu"
  tail -c +65 "$D/$op.gpu" | spirv-val --target-env vulkan1.1 -
done
```

Import `env.std.shader.primitive`. Pass an arithmetic choice, a primitive
and an export name to `valid_primitive`, `analyze_primitive`,
`primitive_shader` or `dispatch_primitive`. The first checks the request
shape. The others write the analysis, shader or dispatch request before
the module. A bad shape traps before the first byte. The compiler checks
the export and proves the required loop properties.

- `exact_words` selects i32. Use `native_f32` only when device rounding
  and reassociation are acceptable. Buffers always carry raw words.
- `sum_rows (n, rows)` and `scan_rows (n, rows)` require an addition.
  The scan includes the current element and restarts for every row.
- `subgroup_rows (n, rows)` and `tuned_rows (n, rows)` require
  `exact_words` and addition. Use `tuned_rows` only with the analysis and
  dispatch writers. A standalone shader request for it traps before output.
- `exchange_lanes (n, rows, mask)` requires an identity. Each group of 64
  reads its XOR peers. Missing peers supply zero.
- `matrix_product (m, k, n)` requires multiplication. The example requests
  a 9 × 11 by 11 × 17 native float product. For either arithmetic,
  `analyze_primitive` describes the [dispatch layout](../../../coda/spirv/teams.md#matrix-schedules).
  Read its dimensions from the record. Standalone matrix shaders keep
  the original 8 × 8 tile.
- `vectorize n` maps a straight-line expression four elements at a time.
- `offload n` requires a [GPU library](#offload-an-ordinary-loop) and
  selects a vector map or reduction for a recognized word loop.

## Run a Lyren program

On a little-endian POSIX host with Vulkan, pass a **trusted executable**
and trusted dispatch files in slot order. The program scans [1, 2, 3, 4]
in slot zero, then adds the prefixes [1, 3, 6, 10] in slot one.

```bash
"$D/vulkan" --run "$D/pipeline" "$D/scan.gpu" "$D/sum.gpu" > "$D/out"
printf '20\n' | cmp - "$D/out"
```

Import `run_gpu` and `finish_gpu` from [`env.std.shader.device`](device.lyr).
`run_gpu slot inputs outputs` borrows two byte regions and blocks for the
result. Concatenate readable bindings in binding order as little-endian
words. Reserve the exact byte length of all writable bindings in that
order. An input may double as an equal-sized result because the program
sends the entire input first. Each binding has its own device buffer. Every call submits a
dispatch with fresh contents.

The host starts the program by path without a shell. Standard input and
output are reserved for the session. Each call writes a slot byte (0..254),
two little-endian u32 byte lengths and the payload. The host checks the
lengths against the selected record before accepting the payload and
replies with byte zero followed by the output. `valid_call` checks slot,
word alignment and a 16 MiB maximum per region. A missing slot or shape
mismatch ends the session with status 2. A failed or short reply traps in
Lyren. Call `finish_gpu 0` once to send byte 255 and enable ordinary stdout.
Use the native unbuffered S0 byte streams. The host handles LGP1, LGP2
and LGA1, including the [grid limits](grid.md). No driver is needed for
compilation or the [CPU checks](../../../coda/spirv/README.md#tests).

### Tuning row sums

Only `tuned_rows` requests a device search. The ordinary path keeps the
first Vulkan device even after a tuned call. Explicit `subgroup_rows`
fails on that device if the compute stage lacks basic or arithmetic
subgroup support. Both the tree and subgroup variant use one workgroup
per row by default.
See the [LGA1 layout and limits](../../../coda/spirv/teams.md#subgroup-sums-and-device-search).

Use the example above to build both variants for four words. Check the
standalone modules and compare them to the bundle before running it.

```bash
for mode in S T; do
  { printf '%s' "$mode" | "$D/tune"; cat "$D/ops.cw"; } |
    "$D/compile_spirv" > "$D/$mode.gpu"
done
for op in sum S; do
  tail -c +65 "$D/$op.gpu" > "$D/$op.spv"
  spirv-val --target-env vulkan1.1 "$D/$op.spv"
done
cat "$D/sum.spv" "$D/S.spv" | cmp - <(tail -c +65 "$D/T.gpu")
"$D/vulkan" --run "$D/repeat" "$D/T.gpu" > "$D/out" 2> "$D/timing"
printf 'ok\n' | cmp - "$D/out"
test "$(grep -c '^selected device' "$D/timing")" = 1
cat "$D/timing"
```

On a fresh search the host computes one reference sum per row. For a
width of one, the input words are already the answers. Check both paths.
In the five-word case the first row wraps to one and the second starts
at the sixth word.

```bash
{ echo 'DP tune 5 2 1 sum'; cat "$D/ops.cw"; } |
  "$D/compile_spirv" > "$D/two_rows.gpu"
echo '4294967295 2 0 0 0 1 2 3 4 5' |
  "$D/vulkan" "$D/two_rows.gpu" > "$D/out"
printf '1\n15\n' | cmp - "$D/out"

{ echo 'DP tune 1 5 1 sum'; cat "$D/ops.cw"; } |
  "$D/compile_spirv" > "$D/single_words.gpu"
printf '%s\n' 0 1 2147483648 4294967295 99 > "$D/words"
"$D/vulkan" "$D/single_words.gpu" < "$D/words" | cmp - "$D/words"
```

The first call times the tree and each supported subgroup variant on
enumerated Vulkan devices, including software implementations. It can
also [split wide rows](#split-wide-rows) across workgroups. Only
one logical device and at most two recordings are live at a time. For each
candidate the host warms up three times and takes the median of five
submissions, including host copies and the wait for queue completion.
It checks each result against a CPU sum modulo 2³² and verifies that the
input is unchanged. Only passing candidates compete. The winner runs
again for the reply. A session remembers the two most recently used
winners, keyed by exact shader bytes and both binding sizes. A third
distinct search evicts the older choice. This costs up to 64 KiB of
bundle copies per instance. If a copy cannot be allocated, the checked
reply still succeeds and the existing choices stay intact.

Each new call uploads fresh inputs. Switching logical devices discards
the command recordings. The physical device choices remain valid until
the session closes its Vulkan instance.

For tuned calls the host copies back just the output. During search
and the final checked run it compares the idle coherent input mapping
directly with the original host words. The next submission uploads those
original words even if the previous candidate changed its mapping.
A cache hit skips the search and its comparisons. With 1,048,576 input
words, this saves one 4 MiB host copy per call.

For ordinary dispatches the host reads each result directly from the
idle mapping before accepting the next request. It clears write-only
mappings in place before submission. For an exchange of 1,048,576
words this avoids a 4 MiB temporary output and three 4 MiB copies
(initial zeros, input readback and output readback). It still zeroes
4 MiB on every call. The lower-level `launch` helper used by the
[map test](../../../tests/compiler/coda/spirv/map.c) still uploads
and reads back every binding to check inputs and inactive lanes.

Check the wide case with two rows of 524,287 words. Each row ends on a
partial chunk. The first sums copies of −1 modulo 2³² and the second has
a single nonzero word at its end. Stream the input to avoid a large file.

```bash
{ echo 'DP tune 524287 2 1 sum'; cat "$D/ops.cw"; } |
  "$D/compile_spirv" > "$D/wide.gpu"
awk 'BEGIN {
  for (i = 0; i < 524287; i++) print "4294967295"
  for (i = 1; i < 524287; i++) print 0
  print 17
}' | "$D/vulkan" "$D/wide.gpu" > "$D/out"
printf '4294443009\n17\n' | cmp - "$D/out"
```

Search includes device setup and compilation. Use it when enough calls
can share that cost. Timings can vary with load, and the selected plan
may lose on later calls. Compare warmed timings with `sum_rows` for the
intended shape, separately from first-call latency.

### Split wide rows

From 12,288 words per row the host looks for a
[width specialization](../../../coda/spirv/teams.md#subgroup-sums-and-device-search)
with a matching default. Below 65,536 words the compiler offers it for
up to four rows. For five to eight rows it requires at least 16,384
words per row and a remainder of 1–128 words after full batches of 512.
CPU devices and bundles without the specialization keep the original search.
The extra candidate uses two pipelines in one command buffer.

1. Upload each row into its own span rounded up to 2,048 words. Clear the
   tail on every upload. Each workgroup writes one 2,048-word sum into a
   scratch buffer. The input binding and session lengths stay unpadded.
2. A compute write-to-read barrier publishes the partials. Run one group
   per original row with width ⌈n / 2,048⌉ and read back only the row sums.

The host checks the padded range and group count against device limits.
A failed candidate cannot win. The recording key includes the chunk size
because a split and a single dispatch share the same shader bytes. During
search the input check includes all padding words.

Replay with a trusted bundle on a single device. The test keeps separate
recordings for the two schedules, changes each row every round and checks
wrapping results and input preservation. It also switches schedules on one
device and tests a real search followed by a cache hit. With the three-row
bundle the test requests 3, 3, 1, 3, 2, 3 and 1 rows. Only the binding
sizes and dispatch height vary. Four searches are expected, including
a final miss for the single row evicted by the two-row request.

```bash
cc -std=c11 -O2 -Wall -Wextra -Werror $(pkg-config --cflags vulkan) \
  tests/compiler/coda/spirv/rows.c $(pkg-config --libs vulkan) -o "$D/rows"
for op in sum subgroup tune; do
  { echo "DP $op 349525 3 1 sum"; cat "$D/ops.cw"; } |
    "$D/compile_spirv" > "$D/$op.rows"
  tail -c +65 "$D/$op.rows" > "$D/$op.body"
done
for op in sum subgroup; do
  spirv-val --target-env vulkan1.1 "$D/$op.body"
done
cat "$D/sum.body" "$D/subgroup.body" | cmp - "$D/tune.body"
"$D/rows" "$D/tune.rows" > "$D/rows.csv" 2> "$D/rows.log"
test "$(grep -c '^selected device' "$D/rows.log")" = 4
test "$(wc -l < "$D/rows.csv")" -eq 32
```

After six warmups the CSV records width, rows, round and two durations
in nanoseconds (tree, split). Order alternates. Timings include host
copies and waiting for completion. They exclude compilation, the initial
search, input generation and reference checks. On one M2 Max via MoltenVK
with the earlier 512-word chunks, the median for 349,525 × 3 went from
2,754.5 to 368 µs. A second sweep in reverse shape order gave 2,871.5
and 378 µs. At 131,072 × 8 the
first sweep gave 427 and 368 µs. On SwiftShader the forced split lost all
32 pairs at 349,525 × 3. No timing is a test assertion.

To isolate the chunk size, run the same bundle with both widths.
The first duration uses 512 words and the second uses 2,048. The test
also switches between them in one session and checks the partial count
and both ends of the padding. With 2,048 words per group, even the
widest supported host row needs at most 512 partial sums.

```bash
"$D/rows" --chunks "$D/tune.rows" > "$D/chunks.csv"
test "$(wc -l < "$D/chunks.csv")" -eq 32
```

On M2 Max via MoltenVK this gave 358.5 and 348.5 µs at 349,525 × 3
and 216 and 190 µs at 65,536 × 1. Gains for many rows were smaller.
In one reverse sweep 65,536 × 16 took 357 and 359.5 µs. CPU devices
still skip this candidate during tuning.

To compare actual choices, set `before` to the compiler that first
offers split at 131,072 words. Use the same host with both bundles.
It finds no width specialization in the older bundle below that limit.
Each search has its own session. Six warmups include the search, then
32 pairs time the cached choices, including transfers and completion.
The input changes on each round.

```bash
for shape in 65535:1 65536:1 65537:1 65536:8 65537:8 65536:16 131071:8 131072:8; do
  { echo "DP tune ${shape%:*} ${shape#*:} 1 sum"; cat "$D/ops.cw"; } > "$D/in"
  "$before" < "$D/in" > "$D/old.rows"
  "$D/compile_spirv" < "$D/in" > "$D/new.rows"
  "$D/rows" --tuned "$D/old.rows" "$D/new.rows"
done > "$D/tuned.csv"
```

On one M2 Max, at 65,537 × 1 the median fell from 335 to 215 µs.
Reversing the order of shapes gave 333.5 and 213 µs. At 65,537 × 8
it fell from 376 to 287 µs. At 65,536 × 16 the results varied, from
502.5 to 557.5 µs in one sweep and 622.5 to 549 µs in the other.
The extra candidate costs time on the first call even if it loses.
In ten separate searches with an open device and empty caches, the
median at 65,537 × 1 rose from 7.55 to 10.19 ms. Use the repeated
workload to decide whether to request tuning.

To isolate the four-row change, repeat the loop with `before` built at
`50b9ed5187` and shapes `32768:1 32769:4 32769:5 49152:4 65535:1`.
At 49,152 × 4 the M2 Max median went from 362 to 226.5 µs and from
381 to 241.5 µs in reverse order. With the device open and caches empty,
ten pairs of initial searches took medians of 8.12 and 11.32 ms. At
these rates it takes about 24 more calls to recover the extra search.
In a separate trial at 49,153 × 16, offering the extra candidate raised
the cached median from 498.5 to 580 µs. The row limit excludes this case.

For the 16,384 threshold, use the current host with a control compiler
at `cd4a9b3ade`. Pair each width below with 1, 2, 3 and 4 rows. Reverse
both lists and swap the files passed to `--tuned` for the second sweep.

```text
16384 16385 16401 18432 20479 20480 22221 24576 24577 26624 28672 30555 32767
```

With 32 alternating pairs per shape on M2 Max via MoltenVK, 50 of 52
cached medians fell forward and 46 in reverse. At 24,576 × 3 the split
won 31 pairs each way. Medians in µs went from 273 to 188.5 and from
276 to 194.5. At 16,384 × 1 they went from 185 to 180 and from 200.5
to 195.5. At 16,401 × 1 they rose from 287.5 to 314.5 forward and fell
from 208 to 189 in reverse. SwiftShader skipped the split and 23 and 31
medians fell. The standalone tree also changes because it shares the
[width specialization](../../../coda/spirv/teams.md#subgroup-sums-and-device-search).

Use `--search` below for the first call. At 24,576 × 3 the median
of ten pairs on M2 Max rose from 6.47 to 9.64 ms. At the forward
cached rates it takes about 38 more calls to recover that cost.
At 16,384 × 1 it rose from 4.82 to 7.63 ms for a cached saving of
only 5 µs per call.

For the 12,288 threshold, use a control at `81293832c1` and repeat the
four-row comparison above with these widths.

```text
12289 12416 12417 12672 12799 13013 13312 13841 14337 14847 15360 16123
```

On the M2 Max the search chose split for 40 of 48 shapes in each order.
Cached medians fell on 45 shapes forward and 37 in reverse. At 14,337 × 2
they fell from 205.5 to 188.5 µs and from 219 to 206 µs. The first search
with an open device took 7.76 and 14.03 ms over ten pairs. At the forward
rates it takes about 370 more calls to recover the difference. At 14,337 × 4
the cached median rose from 332.5 to 403 µs forward and fell from 211.5 to
200 µs in reverse. SwiftShader skipped the split and 19 and 27 cached
medians fell.

Check the standalone tree separately with `DP sum` and `--sum`. Its M2 Max
median fell on 39 and 26 of those shapes. In the initial sweep at 16,383 × 1,
the extra tail loop raised the median from 199 to 209.5 µs and from 201.5
to 213 µs. Use the measured cost for the intended rows.

For five to eight rows, use a control at `6f3081ccd3`. Run the
`--tuned` comparison ten times at 16,401 × 7, swapping the files
each time. On M2 Max the new bundle chose split nine times. Across
320 cached pairs the median went from 218 to 205 µs, with 254 wins.
SwiftShader took 95 µs for both medians. The M2 Max search over ten
pairs with `--search` went from 5.80 to 9.16 ms. At these rates it
takes about 260 cached calls to recover the extra cost.

To check more shapes, generate the dimensions below. Reverse the
output and swap the arguments to `--tuned` for the second sweep.

```bash
for base in 16384 20992 24576 31232 32768 36352 40960 49152 56832 65024; do
  for tail in 1 25 64 65 111 128; do
    echo "$((base + tail)) $((5 + (base / 512 + tail) % 4))"
  done
done
```

Of 60 cached medians, 47 fell on M2 Max and 56 in reverse. At
16,409 × 6 the median rose from 239.5 to 251 µs and fell from
226.5 to 208 µs in reverse. SwiftShader had 29 and 27 lower medians.
Keep the fixed tree for longer tails. In a separate trial, allowing
a live width at 32,897 × 5 raised the direct tree median from
237 to 287.5 µs and from 248.5 to 312.5 µs in reverse.

### Measure the first search

Use the same two trusted bundles as for `--tuned`. To measure identical
bundles, use `new.rows` for both paths. Run on a single visible device
to isolate its cost.

```bash
"$D/rows" --search "$D/old.rows" "$D/new.rows" > "$D/search.csv" 2> "$D/search.log"
awk -F, 'NF != 5 || $3 != NR - 1 {exit 1} END {if (NR != 10) exit 1}' "$D/search.csv"
test "$(grep -c '^selected device ' "$D/search.log")" -eq 20
```

Each of ten pairs alternates the launch order and changes the input.
Before each timed call, the replay opens a fresh session and its primary
device. Choices and command recordings start empty. The timer covers
the search, including any device switches, candidate warmups, validation
and the final checked dispatch. Driver caches can persist across sessions.
The CSV gives width, rows, zero-based pair number and nanoseconds for
each bundle in argument order. Compare with `--tuned` on the same files
to estimate how many cached calls recover the extra search time.

### Check the effect of launch order

In the [row replay](../../../tests/compiler/coda/spirv/rows.c), the host
updates the input and computes the reference before the first launch.
It checks the first result before the second launch. The second call
can be faster even for identical bundles. Keep the alternating pairs
and also compare first with first and second with second in adjacent
rounds. The latter comparison uses different input values. Check the
selected plans in stderr because the two searches are independent.

For a control, use the current bundle twice. To include the effect of
all the row changes, set `before` to a trusted compiler at `2d537927ef`,
before split sums, and keep the same host for both.

```bash
set -eo pipefail
for shape in 65536:16 349525:3 1048575:1 1048576:1; do
  { echo "DP tune ${shape%:*} ${shape#*:} 1 sum"; cat "$D/ops.cw"; } > "$D/in"
  "$before" < "$D/in" > "$D/old.rows"
  "$D/compile_spirv" < "$D/in" > "$D/new.rows"
  for left in new old; do
    "$D/rows" --tuned "$D/$left.rows" "$D/new.rows" |
      awk -F, -v label="$left" '
        $3 != NR - 1 { exit 1 }
        NR % 2 { first = $4; second = $5; later += $5 < $4; next }
        { a += $5 < first; b += second < $4; later += $4 < $5 }
        END {
          if (NR != 32) exit 1
          print $1, $2, label, later, a, b
        }
      '
  done
done
```

After width, row count and left bundle, the counts are times the second
launch won out of 32, then times the new bundle won in each position
out of 16. On an M2 Max via MoltenVK at `50b9ed5187`, two identical
split plans at 65,536 × 16 gave 32 second-launch wins. Against the old
bundle, the new one won only 8 and 7 position comparisons. At 349,525 × 3,
1,048,575 × 1 and 1,048,576 × 1 it won all 16 in both positions, also
when reversing the sweep. These are observations, never timing gates.

### Repeated calls

The host opens the device on the first nonempty launch in a session.
It keeps the two most recently used recordings on that device. Reuse
requires identical shader bytes, push constant, workgroup counts, binding
sizes in order and split schedule. Each request still reads and checks
the record. A third distinct call evicts the least recently used entry.
Switching devices releases both. This applies to `--run` and `--typed`.

The host waits for the queue before reading or replacing data in coherent
buffers. Each submission refreshes all bindings and zeroes write-only
outputs. Share leading buffers until one is missing or too small for the
padded span. Count full capacities even for smaller descriptors. Logical
lengths still distinguish commands and tuning choices. [Pipelines](batches.md)
and split scratch buffers can survive a change of row count.
Either recording can be evicted first.

The two recordings together may hold up to 16 MiB of buffer payload
(including padding and partial sums) and 4 MiB of shader copies, plus
driver storage and alignment. Count shared storage once. A larger pair
falls back to one recording. On a setup allocation failure with a spare,
the host releases it and tries setup once more. It never retries a
submission. Empty calls need no device.

Run [repeat.lyr](repeat.lyr) to change the inputs of a four-word sum
32 times. It checks every result before requesting the next one.
Suite 3 also supplies a repeated stale result and checks that it stops.

```bash
"$D/vulkan" --run "$D/repeat" "$D/sum.gpu" > "$D/out" 2> "$D/device"
printf 'ok\n' | cmp - "$D/out"
test "$(grep -c 'device type' "$D/device")" = 1
```

For a local comparison on Apple M4 Max with MoltenVK, build each host
as in [the compute guide](compute.md), and use the same executable
and shader with both. Time the whole command including startup. Warm
both once, alternate order for 12 rounds and compare medians. On one
machine this took 57.25 ms with a fresh device per call and 31.18 ms
with reuse. Changing the count in `repeat.lyr` to 128 and rebuilding
gave 144.15 and 44.67 ms. At one call both took about 24.6 ms. These
measurements include process and pipe costs.

### Alternating kernels

After preparing the four-word shaders above, run 32 rounds of scan then
sum. The example checks every prefix and sum with changing inputs. Suite 3
also verifies both request streams and stops on a stale prefix or sum.

```bash
"$D/vulkan" --run "$D/alternate" "$D/scan.gpu" "$D/sum.gpu" > "$D/out"
printf 'ok\n' | cmp - "$D/out"
cc -std=c11 -O2 -Wall -Wextra -Werror $(pkg-config --cflags vulkan) \
  tests/compiler/coda/spirv/cache.c $(pkg-config --libs vulkan) -o "$D/cache"
tail -c +65 "$D/scan.gpu" > "$D/scan.spv"
tail -c +65 "$D/sum.gpu" > "$D/sum.spv"
"$D/cache" "$D/scan.spv" "$D/sum.spv"
```

The replay expects two module creations for 64 submissions. It checks
output sentinels, eviction after changing one binding size, memory limits
and cleanup. After reusing a sum recording with a larger output, it
also checks that the three unwritten words are zero on the next call.
Nine injected errors on stderr are expected. They exercise recovery,
persistent memory pressure and device errors, including failures after
the second recording has bound the shared buffers.

To compare hosts, warm each command once and alternate order for 16 pairs.
On one M2 Max with MoltenVK the median process time fell from 79.91 to
58.87 ms (32 rounds) and from 174.07 to 103.22 ms (128 rounds). Edit the
initial count in a private copy to change the rounds. A single round took
42.55 and 42.77 ms. Both hosts compiled both shaders in that case.

### Storage during a split search

After building the cache replay above, use two trees that support width
specialization. The second needs one word of padding with 2,048-word
chunks. The replay checks changed inputs, wrapping sums, partial storage
with different chunk sizes, eviction, cleanup and injected setup failures.

```bash
for n in 1048576 1048575; do
  { echo "DP sum $n 1 1 sum"; cat "$D/ops.cw"; } |
    "$D/compile_spirv" | tail -c +65 > "$D/$n.spv"
done
"$D/cache" --split "$D/1048576.spv" "$D/1048575.spv"
```

On M2 Max via MoltenVK and on SwiftShader, holding the direct and split
recordings for 1,048,576 words used three buffers requesting 4,196,356
bytes in total. Separate storage took five buffers and 8,390,664 bytes.
These counts exclude driver overhead. At 1,048,575 words the split needs
one extra word. Starting direct takes five buffers, starting split three.

Eight calls alternate **two split reductions** of 1,048,576
and 1,048,575 words. Both inputs occupy 1,048,576 words after padding.
The last word changes from data to zero and back. Sharing 512 partials
reduced requests from four buffers totaling 4,198,404 bytes at `4069694a91`
to three totaling 4,196,356 on both drivers. A final setup failure after
borrowing all three buffers leaves the previous recording usable.

For timing, compare [searches](#split-wide-rows) of the same `DP tune`
bundle with and without split sharing. In a private copy of `rows.c`,
disable sharing in `shared_prefix` when either chunk is nonzero for one
of the two sessions. Use `--search` for ten alternating pairs after
opening each device. Reverse the sessions and repeat. At 1,048,576 × 1
the M2 Max search medians in microseconds went from 32,565.5 to 32,478
and 33,435 to 33,157. At 32,768 × 1 they went from 7,686 to 7,481 and
19,957.5 to 21,986. Cache hits require no new buffers and showed no
consistent speedup. CPU devices still skip split candidates in a search.

### Alternating large maps

Each of these maps uses 12 MiB across two inputs and one output. The
replay changes both inputs on each call and checks all words. Eight
submissions should create two shader modules and share three buffers.
With separate buffers the pair would exceed the limit and require eight
module creations.

```bash
for op in times sum; do
  { echo "DP vector 1048576 1 1 $op"; cat "$D/ops.cw"; } |
    "$D/compile_spirv" > "$D/$op.map"
  tail -c +65 "$D/$op.map" > "$D/$op.map.spv"
  spirv-val --target-env vulkan1.1 "$D/$op.map.spv"
done
"$D/cache" --vectors "$D/times.map.spv" "$D/sum.map.spv"
{ echo "DP sum 16384 64 1 sum"; cat "$D/ops.cw"; } |
  "$D/compile_spirv" | tail -c +65 > "$D/rows.spv"
"$D/cache" --products "$D/times.map.spv" "$D/rows.spv"
```

The second replay sums each row of the product through host memory.
The sum borrows both map inputs, using just 256 bytes of the second.
Together they request 12 MiB. At `2733611554` they exceeded 16 MiB by
256 bytes. Sharing just the first buffer cut module creations from eight
to two and requests to 12 MiB plus 256 bytes.
For the old host, copy only `products` and its option, omitting the final
resource assertions. Warm both once and alternate 16 process pairs. Check
each product and sum. Median time including startup for four rounds
fell from 94.0 to 86.3 ms on M2 Max via MoltenVK and 316.8 to 114.4 ms on
SwiftShader. First-round medians rose from 50.8 to 51.8 and 80.1 to 80.3 ms.

### Large replies from a Lyren program

[wide.lyr](wide.lyr) sends three rows of 349,525 odd integers to an XOR
exchange, then feeds the reply to the tuned sum above. A mask of one swaps
adjacent lanes and zeroes the unpaired last word in each row. The first
k odd integers sum to k². For a row spanning indices `start` through `end`
inclusive, its sum after exchange is `end² - start²` modulo 2³², plus the
edit to the first word. The example checks all three row sums, the changed
lanes and the missing peers on each of four rounds.

Start after [the split replay](#split-wide-rows). The example reserves
15 MiB for its two large regions, frames and execution budget. On Apple
silicon use the [Coda program backend](../../../coda/arch/aarch64/README.md)
for buffered streams. Both this route and the plain Darwin lowerer use
the same B0 input. The latter makes a system call per byte, which can
dominate the runtime of a multi-megabyte reply.

```bash
case $(uname -sm) in
  'Linux x86_64')
    "$lyr" build //std/shader:wide --profile release
    cp .work/release/std+shader/wide "$D/wide" ;;
  'Darwin arm64')
    "$lyr" build //std/shader:wide --profile dev
    "$tools/lift" < .work/dev/std+shader/wide.b0 |
      "$tools/aarch64_macos" > "$D/wide.o"
    cc "$D/wide.o" -o "$D/wide" ;;
esac
{ echo 'DP exchange 349525 3 1 same'; cat "$D/ops.cw"; } |
  "$D/compile_spirv" > "$D/swap.rows"
tail -c +65 "$D/swap.rows" | spirv-val --target-env vulkan1.1 -
"$D/vulkan" --run "$D/wide" "$D/swap.rows" "$D/tune.rows" \
  > "$D/out" 2> "$D/timing"
printf 'ok\n' | cmp - "$D/out"
test "$(grep -c '^selected device' "$D/timing")" = 1
```

Time the whole command after warming each build twice. In 32 alternating
pairs on an M2 Max via MoltenVK, checking each received byte with `put`
alone took a median 261.6 ms against 266.2 ms with a separate EOF check
(21 wins). This includes filling the input, pipes, tuning and all eight
GPU calls. A short reply traps because [S0](../../.x/spec/s0/README.md)
returns 4,294,967,295 at EOF and `put` rejects values above 255.

## Offload an ordinary loop

Import [env.std.gpu](../gpu.md). Keep the
original function for ordinary CPU calls. Publish a descriptor and
call `dispatch` explicitly, as in [total.lyr](../../../tests/stdlib/gpu/total.lyr).

```lyren
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  num.(u32),
)

let env.std.gpu

let total : u32 -> u32 -> u32 :=
  | n acc -> match n with
    | 0 -> acc
    | _ -> total (n - 1) (acc + n)

let {pub} total_gpu : gpu.kernel (u32 -> u32 -> u32) := gpu.offload total

let compute : u32 -> u32 / gpu.execute, alloc, fail oom :=
  | n -> gpu.dispatch total_gpu n 1
```

Here `auto` specializes the first argument to 129 and recognizes a sum.
The compiler folds the sum at this extent. The only input word is the
initial accumulator. The result should equal
1 + 129 × 130 / 2. Build the executable and the typed shader from the
same module. The CLI loads the standard module for the executable.
Include it explicitly for the parse filter.

```bash
cp tests/stdlib/gpu/total.lyr "$D/total.lyr"
"$lyr" build "$D/total.lyr"
printf I | cat - lyren/std/gpu.lyr "$D/total.lyr" | "$tools/lsp_parse" > "$D/tree"
printf M | cat - "$D/tree" | "$tools/lsp_check" > "$D/marks"
printf C | cat - "$D/marks" "$D/tree" | "$tools/lsp_settle" | grep -x accepted
printf V | cat - "$D/marks" "$D/tree" | "$tools/next_coda" | "$tools/coda_lower" | "$tools/coda_close" |
  "$tools/coda_finish" > "$D/total.gpu-input"
{ echo 'AP auto 129 1 1 total_gpu'; cat "$D/total.gpu-input"; } |
  "$D/compile_spirv" | grep -x 'parallel auto-closed i32'
{ echo 'TP auto 129 1 1 total_gpu'; cat "$D/total.gpu-input"; } |
  "$D/compile_spirv" > "$D/total.tgpu"
tail -c +77 "$D/total.tgpu" | spirv-val --target-env vulkan1.1 -
"$D/vulkan" --typed .work/next/total "$D/total.tgpu" > "$D/out"
printf 'value 8386\n' | cmp - "$D/out"
```

For each additional descriptor or count, generate another `TP` file.
Supply the files in any order. The host selects by entry and count.
Only a dispatch requests execution. Running the executable on its own
fails with code 3 in Lyren. For a [memory loop](../../../coda/spirv/teams.md#recognizing-a-loop),
continue to use `DP` with the live memory prefix. Apply an update result
to that prefix. Unrecognized loops fail at shader compilation.
