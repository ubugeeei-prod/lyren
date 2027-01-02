# Cooperative kernels and loop offload

See [Lyren calls and Vulkan examples](../../lyren/std/shader/teams.md) for
a runnable pipeline. These are optional requests to [compile_spirv](README.md).
The compiler checks the whole Wire v2 module and disallows imports. It
checks one selected export against the requested operation before writing
any bytes. The export's name alone conveys no information about its behavior.

## Interface

Start with a request line, for example `DP scan 65 2 1 sum\n`.
Only [`auto`](#recognizing-a-loop) needs additional permission lines.
Use single ASCII spaces, decimal dimensions and a final LF. The two initial
letters are adjacent.

- `A` reports the schedule and arithmetic. `K` returns a shader. `D` returns
  a 64-byte [LGP2 record](README.md#grid-dispatch-record) and the shader.
  [Device search](#subgroup-sums-and-device-search) uses a separate record
  with two shaders and has no standalone `K` form.
- `P` selects i32 words with arithmetic modulo 2³². `F` explicitly accepts
  native binary32 arithmetic, including device-dependent rounding, division,
  contraction, subnormal handling, NaNs and reassociation. Parallel sums
  and dot products can differ from a serial fold. Use the existing
  [strict maps](README.md#binary32-arithmetic) for reproducible Coda f32
  results. Neither existing maps nor grids change their precision.

All dimensions are in 1..1,048,576 except the XOR mask in 0..63.
The row count r is at most 65,535 and m at most 524,280. Products giving
buffer lengths must fit in 1,073,741,823 words. The example host has
[smaller limits](../../lyren/std/shader/grid.md). The request names one
export using 1..96 printable non-space ASCII characters excluding comma.

| Fields after the two letters | Export | Read bindings in order | Write binding | Launch width × height |
| --- | --- | --- | --- | --- |
| `exchange n r mask name` | identity | r × n | r × n | n × r |
| `sum n r 1 name` | addition | r × n | r | [64 × r, r × 1 or 4r × 1](#short-rows) |
| `subgroup n r 1 name` | i32 addition | r × n | r | 64 × r |
| `tune n r 1 name` | i32 addition | r × n | r | 64 × r |
| `scan n r 1 name` | addition | r × n | r × n | [64 × r](#wide-integer-scans), [r × 1 or 4r × 1](#short-rows) or [64g × r](#split-scan-groups) |
| `matmul m k n name` | multiplication | m × k, k × n | m × n | [by schedule](#matrix-schedules) |
| `vector n 1 1 name` | point expression | n per argument | n | ⌈n/4⌉ × 1 |
| `auto n 1 1 name` | word loop | see below | n or 1 | ⌈n/4⌉ or 64 × 1 |

Use row-major storage, one word per element, including the bits of an
f32. Bind the inputs starting at binding 0 in set 0 and the output next,
all disjoint. Supply the launch width as the push constant. Dispatch
**exactly** ⌈width/64⌉ × height × 1 groups, with local size 64 × 1 × 1.
The record describes this launch, with depth and job count both one.
Kernels mask partial tiles but rely on the host for the number of groups.
A record and its shader must stay together.

## Workgroup invariants

[The wrapper](cooperative.lyr) checks the one-block identity or the single
binary operation on the two arguments. [Workgroup code](workgroup.lyr)
owns both control and synchronization. It uses up to two arrays of 64
words in Workgroup storage. Every `OpControlBarrier` has Workgroup execution
and memory scopes and AcquireRelease | WorkgroupMemory semantics.

Loop tests use only a constant extent and the same tile origin in every
lane. Stores under varying predicates rejoin before any subsequent barrier.
Padding lanes select a safe input address before forming a pointer,
participate in every barrier and suppress their outputs. Missing values
contribute zero wherever they can affect an output.
All peers finish publishing before any read and finish reading before a
slot is reused. No barrier depends on an arbitrary user branch, and no
operation needs synchronization across workgroups.

- [Exchange](collectives.lyr) reads the input at column `x XOR mask`.
  Since the mask is below 64, the group number stays the same. Apply
  XOR before adding the row offset, even when rows are unaligned. In
  a partial group the peer may be absent even if the destination
  exists. Such a lane writes zero. The checked identity and disjoint
  bindings allow the load to bypass shared storage and barriers.
- Except for [short rows](#short-rows) and [split scans](#split-scan-groups),
  one group owns a row. A sum accumulates
  every 64th element per lane and combines partials at decreasing XOR
  distances down to 1. Only lane zero writes the result. A scan combines
  successively longer prefixes and adds the preceding chunk's carry.
- In an 8 × 8 [matrix product](matrix.lyr), lane (i,j) computes one result
  with two four-element vector products or native `OpDot` instructions per step.
  The [dispatch](matrix.md#direct-reads) bypasses shared storage for
  k ≥ 32 and at most 16,384 results on this grid.
- [Vector maps](vectors.lyr) group four consecutive scalars per invocation.
  One to three inputs and one result have the selected type. The single
  block can use inputs, literals and [point operations](point.lyr). Integer
  operations are addition, subtraction, multiplication, bitwise AND, OR and
  XOR. Native float operations are addition, subtraction, multiplication
  and division. Memory still uses scalar loads and stores. For vector
  and offloaded maps, 64 lanes cover 256 elements. Only a multiple of
  256 allows every access to skip the guard. For example, 260 elements
  form 65 whole vectors but leave 63 lanes idle in the second group.

### Partial vectors

For r = n % 4, a vector starting below n has its first r words.
It has all four if it starts below n − r. Share these tests across
all inputs and the two runs of stores. With r = 0 only the second
run is needed. Select index zero for each absent component before
forming any pointer. Its value cannot affect a live component because
every point operation acts independently on each component.

The same indices supply the offloaded loop counter and the guarded
stores. See [vector instruction counts and measurements](vectors.md).

### Short rows

For plain integer `DP` sums and scans use r × 1 when n ≤ 16 and r ≥ 64.
Sums also use this grid for [17–128 words](short_sums.md) and at least 128 rows. Scans
use it for [17–24 words](short_sums.md#prefix-scans) and at least 512 rows.
Lane x owns row x, checks x < r before reading at x × n and adds in order.
A scan stores every prefix. A sum stores the last total at x. For
25–128 words, a sum loops over eight words at a time and finishes with
zero to seven more terms. The loop enters from the active arm of the
row guard. Shorter rows expand fully. Neither path needs shared storage.

For integer `DP` scans, launch 4r × 1 for [25–64 words](short_sums.md#smaller-scan-batches)
from 64 rows and for 65–96 words from 512 rows. With 64–1,024 rows,
also use this grid for [multiples of eight up to 128 words](short_sums.md#even-runs)
above 64 words.
Each group holds up to 16 rows. Four adjacent lanes handle one
row, each scanning ⌊n/4⌋ consecutive words. After one barrier, each
lane adds the totals of earlier lanes in its own four to every local
prefix. The fourth lane continues over the remaining n mod 4 words.
In a partial group, inactive lanes read from the beginning of the
buffer and reach the barrier. They skip every store.

Integer `DP` sums of 129–512 words with [≥96 rows](short_sums.md#six-groups) use
4r × 1. Wider rows must have whole batches of eight per lane, so
n must be divisible by 32. For [128–511 rows](short_sums.md#aligned-sums)
use this grid through 704 words. From 512 rows use it when
[n × r ≤ 524,288](rows.md#whole-batches-for-four-lanes).

Each lane sums ⌊n/4⌋ consecutive words with the eight-word loop above.
All lanes publish their sums and reach one barrier,
including inactive lanes that read from the start of the first row.
Only the first lane of each live row reads its three neighbors,
adds the last n mod 4 words and stores the result. Integer addition
wraps modulo 2³², so regrouping preserves the result.

Other sums and scans keep 64 × r except for [split scans](#split-scan-groups).
Standalone shaders, tuned bundles, subgroups and native floats keep
their original grid. See the [short row replay](rows.md) for comparisons.

### Row schedules

[The planner](schedule.lyr) compares the number of barriers, breaking
ties by shared storage. With one shared array a reduction of depth d
needs 2d − 1 barriers. Alternating two arrays takes d. The first stage
writes the left array. After every publication, all lanes synchronize
before reading. The following stage writes the other array. Its barrier
also orders the preceding reads before the next overwrite. A one-stage
tree therefore needs only one array. A row of one integer needs none.

With a group per row of up to 64 integers, remove the loop and round the active width up
to a power of two. All 64 lanes still participate. In a
[wide scan](#wide-integer-scans) of two, four or eight words per lane,
first combine up to four consecutive lane totals ending at each lane,
then up to four such runs at offsets 0, 4, 8 and 12. Missing predecessors
contribute zero. Doubling twice gives prefixes of up to 32 and 64 lanes.

For scans across chunks the last stage publishes its operands on the
right tile. Entries 31 and 63 hold the two half sums. Each lane can add
them to its previous carry after the last barrier. The next chunk writes
the left tile first. Its first barrier orders every carry read before
the next write to the right tile. Native floats keep the six doubling
stages and two extra barriers for broadcasting lane 63, preserving their
addition order.

For example, compare `KP sum 4 65535 1 sum` and `KP scan 4 65535 1 sum`
on [these functions](../../tests/compiler/coda/graph/modules/gpu_team.coda).
Validate for Vulkan 1.1 and count `OpControlBarrier` in the disassembly.
The sum went from 11 barriers to 2 and the scan from 14 to 2. On an
Apple M4 Max with MoltenVK, median time per submission went from 453
to 329 µs and 247 to 192 µs respectively. Measure 14 alternating rounds
of 12 submissions after three warmups, waiting for queue idle each time.
Use a separate recording for each shader, with no transfers in the timed
region. At 64 words and 8,192 rows the sum was about 157 µs in both and
the scan went from 168 to 171 µs. These timings depend on the device.

### Wide integer scans

With one group per row, each lane accumulates consecutive prefixes in
registers. Use two words per lane for 65–128 words, four for 129–256,
eight for 257–8,191 and 32 for longer rows. The group scans 64 lane
totals. [Rows of 65–512 words](rows.md#single-chunk-scans)
fit in one chunk and need no loop or carry. Longer rows add the carry from
the preceding chunk of 512 or 2,048 words. Subtracting the lane total gives
the offset for each local prefix modulo 2³². This would change floating-point
results, so native float scans still handle one word per lane at a time.

Split a partial chunk at the row length modulo the lane width. Lane starts
are multiples of that width, so each run is wholly inside or outside the
row. Use one predicate per run to select a safe base and guard its stores.
Both paths rejoin before the next chunk. An absent run reads from the first
lane of the same row. Its sum cancels in the subtraction above. All valid
prefixes precede it and no next chunk needs the carry.

For up to eight words per lane, combine four runs twice, then double twice.
At 32 words per lane, keep six doubling stages. Both finish on the right
tile. In one group, 1,048,576 words take 3,072 barriers, down from 4,096.
At 1,024 × 1,024 the 32-word version lost on M2 Max. With eight words,
median times in µs on M2 Max via MoltenVK and SwiftShader respectively
were 1,010 → 984.5 and 9,536.5 → 7,658.5 at 512 × 2,048, 289 → 209 and
161.5 → 79 at 4,096 × 1, and 1,207.5 → 1,019.5 and 5,568.5 → 1,971.5
at 8,191 × 128. At 513 × 2,044 the M2 Max median rose from 1,042 to 1,045.

Against `ccecddf15a`, four stages at 8,191 × 128 took 1,703 to 1,475 µs
on SwiftShader and 1,010 to 989.5 µs on M2 Max. The M2 Max results
were mixed. At 512 × 1,024 its median rose from 549.5 to 582.5 µs.

To [compare two compilers](../../tests/compiler/coda/spirv/rows.c), start
with the [host setup](../../lyren/std/shader/teams.md#prepare-the-shaders).
Set `before` to the trusted executable from before the scan change.
Use the same Wire module for both compilers. Either scan can use
[multiple groups](#split-scan-groups). To check the replay itself, use
the current compiler for both paths and compare `16384 1` and
`16385 2` in separate runs. Each produces 32 pairs. Mixing the two
shapes in a single pair must exit 2 before device selection.

```bash
cc -std=c11 -O2 -Wall -Wextra -Werror $(pkg-config --cflags vulkan) \
  tests/compiler/coda/spirv/rows.c $(pkg-config --libs vulkan) -o "$D/rows"
for dims in '512 2048' '513 2044' '4096 1' '8191 128' '8191 2' '8192 2' '8193 2' '10239 2' '349525 3' '1048576 1'; do
  { echo "DP scan $dims 1 sum"; cat "$D/ops.cw"; } > "$D/request"
  "$before" < "$D/request" > "$D/old.rows"
  "$D/compile_spirv" < "$D/request" > "$D/new.rows"
  for file in old new; do
    tail -c +65 "$D/$file.rows" | spirv-val --target-env vulkan1.1 -
  done
  "$D/rows" "$D/old.rows" "$D/new.rows"
done > "$D/scans.csv"
```

After six warmups the CSV gives width, rows, round and two durations in
nanoseconds (old, new). The 32 pairs alternate order, including copies
and queue completion. Each round changes every row and checks every
prefix and both input copies. On one M2 Max via MoltenVK, the median
for 1,048,576 × 1 went from 14,046 to 2,087 µs. SwiftShader went from
43,321 to 3,754.5 µs. Those figures predate the carry change.

To isolate the carry change, compare with the preceding wide scan and
include `8191 128`. In a separate 32-pair run, 1,048,576 × 1 took
3,946.5 → 3,519.5 µs on M2 Max and 3,634.5 → 3,422.5 µs on SwiftShader.
At 8,191 × 128 the four stages gave 1,195 → 1,153.5 µs on M2 Max and
6,831 → 4,750 µs on SwiftShader. At 349,525 × 3 the M2 Max medians
were close at 2,497 and 2,470.5 µs.

To isolate the grouped tail checks, use the preceding six-stage scan
and include `8224 2`, `12305 2` and `1048575 1`. In 32 pairs the median
for 349,525 × 3 went from 2,684 to 2,442 µs on M2 Max and 2,090.5 to
1,763.5 µs on SwiftShader. For 1,048,575 × 1 the M2 Max took 3,635.5
then 3,719.5 µs while SwiftShader went from 5,037.5 to 3,525.5 µs.
The tail change alone leaves rows divisible by 2,048 untouched.

### Split scan groups

Integer `DP scan` uses two groups for [one row](scans.md#one-row)
of 14,337 to 16,383 words. From 16,384 words per row, use four groups
per row for one or two rows and two for three rows. Let g be the
groups per row and C the row length in 2,048-word chunks, rounded up.
Group j owns chunks from ⌊jC/g⌋ up to but excluding ⌊(j+1)C/g⌋.
Clip the last chunk to the row. Rounding each range length up independently
can put the fourth group past the end of a nine-chunk row.

Each group sums all earlier chunks of its row to initialize its carry.
Every earlier chunk is complete. Lanes read 16 words at stride 64 in
each half chunk, then combine their totals with a six-stage tree.
The reduction uses the right tile last. The scan writes the left tile
and reaches a barrier before reusing the right one. Groups share only
read-only input and write disjoint intervals. No group waits for another.

This trades extra reads for shorter scan chains. Keep one group per row
for four or more wide rows. See [the comparison](scans.md)
for two through four rows. In a pilot with four groups per row on
SwiftShader, 131,073 × 7 took 1,253.5 µs against 962.5 µs with one.

To replay the original four-group split, use `d9a11cbb93` as the new
compiler in [the comparison above](#wide-integer-scans). Start from a
compiler before the split and include `16385 1`, `16384 2`, `524287 2` and
`349525 3`. In 32 alternating pairs at 1,048,576 × 1 the M2 Max median
went from 1,946.5 to 1,657 µs and SwiftShader from 3,432 to 2,064 µs.
At 524,287 × 2 the M2 Max went from 2,388.5 to 2,019 µs. SwiftShader
went from 2,160 to 2,530.5 µs despite a small win in 17 of 32 pairs.

### Subgroup sums and device search

`KP subgroup 129 2 1 sum` uses the same per-lane serial fold as `sum`.
All 64 lanes, including padded lanes, reach both barriers with
AcquireRelease and WorkgroupMemory. Lane zero clears a shared word
before the first barrier. Each subgroup uses `OpGroupNonUniformIAdd`
with Reduce and `OpGroupNonUniformElect` to choose one writer. Writers
use relaxed `OpAtomicIAdd` at workgroup scope. After the second barrier
the same lane-zero predicate guards both the load and the output store
(`H?RSJ` in the [traces](../../tests/compiler/coda/graph/kernels.txt)).
Addition modulo 2³² permits any grouping, including partial subgroups.

The shader declares GroupNonUniform and GroupNonUniformArithmetic.
For `DP subgroup` the host checks [compute support and feature flags](https://docs.vulkan.org/refpages/latest/refpages/source/VkPhysicalDeviceSubgroupProperties.html)
before creating a pipeline. Use `DP tune` to include the portable tree
on devices without subgroup arithmetic. `AP` explains either plan.

`DP tune` emits four ASCII bytes `LGA1` in place of the LGP2 magic.
The other 15 little-endian u32 fields describe a single row reduction
with width 64, height r, depth 1 and one job. Binding 0 has n × r readable
words and binding 1 has r writable words. Limit r to 16,384 and n × r to
1,048,576 to fit the [host](../../lyren/std/shader/teams.md#tuning-row-sums).
Two complete SPIR-V 1.3 modules follow in order, the standalone tree
and subgroup shaders. Each has its own header, ID space and one function.
Walk instruction lengths past each five-word header through its
`OpFunctionEnd`. There is no padding or trailer. The host accepts at most
8,192 words across the pair. It checks the framing.
Validate both modules before using a trusted bundle.

Integer trees use a u32 `OpSpecConstant` (ID 0, default n) for width when
n ≥ 65,536. For 12,288 ≤ n < 65,536 they offer it for up to four rows.
For five to eight rows below 65,536, require n ≥ 16,384 and n mod 512
in 1–128. Those trees already use a separate tail loop, so a live width
keeps the full batches free of padding checks. Only the tuning host
overrides the width for [two passes](../../lyren/std/shader/teams.md#split-wide-rows),
each with a full tree.

Integer `sum` and `subgroup` batch 512 words from n ≥ 8,192.
From 1,536 to 8,191 words, batch only when r ≤ 128 and n mod 64 ≠ 0.
Then [`subgroup`](rows.md#medium-subgroup-sums) batches 512 words.
The [integer tree](rows.md#medium-tree-sums) uses 512 words per batch
if n mod 512 is 129–384. It can then read the tail before the loop.
Other eligible short trees batch 256 words.
Each lane adds every 64th word. Substitute zero for missing terms.
A specialized tree for 12,288–32,767 words always emits a tail loop.
It skips that loop for a live width divisible by 512. With a width of
12,288 the first pass sums full chunks of 2,048. The second pass uses
only the tail loop to sum six partials per row.

Other batched sums take a tail of 1–128 words first to save checks in
full batches. For 129–384 remaining words, the schedule depends on the
reduction and row width.

- A [subgroup sum](rows.md#subgroup-tails) has a fixed width. Below
  131,072 words, emit three to six stripes before the loop. Only the
  last stripe can be partial. At larger widths use a separate tail loop.
- A [fixed-width tree](rows.md#fixed-width-tree-tails) with a 512-word
  batch reads 129–256 remaining words in three or four stripes before
  the loop. Below 28,672 words it also reads 257–384 remaining words
  in five or six stripes. Only the last stripe can need padding.
  Every load includes the row offset. Specialized trees cannot use the
  declared remainder. They use a separate tail loop for n ≥ 131,072
  and r ≥ 2. Other trees check the last stripes inside the main loop.

For either tail loop, round the live width down to a batch boundary.
For n = 131,073 the second pass must read only 65 partials. Wrapping
addition permits reordering.
See [folds](#automatic-folds) and [countdowns](#countdown-batches).

When the tail stays in the loop of a fixed-width integer tree or subgroup
sum, the last batch has 1 + ((n − 1) mod B) words for a batch size B.
Every earlier batch is full. Each complete stripe of 64 words in that
last batch can therefore skip its comparison and both selects in every
batch. A subgroup sum at 8,577 words has 385 words left. All lanes read
six stripes directly. Only lane zero may read the seventh stripe.
At 8,192 words all eight stripes are complete. Trees with a width
specialization still check against the live width in both passes.

Unmasked sums step by 64 words. Folds keep their column index.
For 16,384 × 64 this removes seven integer additions from each shader.
With the [host setup](../../lyren/std/shader/teams.md#prepare-the-shaders),
check the tree record. It shrank from 2,928 to 2,788 bytes.

```bash
{ echo 'DP sum 16384 64 1 sum'; cat "$D/ops.cw"; } |
  "$D/compile_spirv" > "$D/complete.rows"
od -An -v -tu4 -j84 "$D/complete.rows" | awk '
  { for (i = 1; i <= NF; i++) {
      if (!left) { adds += $i % 65536 == 128; left = int($i / 65536) }
      left--
  } }
  END { if (left || adds != 24) exit 1 }'
```

See [integer sum comparisons](rows.md#integer-sum-comparisons) for
direct and cached timings across aligned and partial batches.

### Wide native float sums

For [native float sums](rows.md#wide-native-float-sums) with n ≥ 8,192
and n mod 64 ≠ 0, emit eight successive additions per lane in the loop.
Read only complete batches there. Finish the remaining stripes in order,
padding the final stripe with positive zero before the last addition.
The six XOR stages and the writer stay the same. Aligned widths and
shorter rows keep one addition per lane per iteration.

### Matrix schedules

`AP` reports the schedule for `DP` and `AF` reports it for `DF`.
Use the launch dimensions in the returned record. A standalone
shader (`KP` or `KF`) always uses the original 8 × 8 mapping.

A [dense native float dispatch](matrix.md#dense-native-float-products)
uses 16 × 16 tiles when both output axes are at least 64,
m × n ≥ 65,536 and k ≥ 32. It uses the [integer output mapping](#dense-integer-products)
with two four-term dots per result and step. All other native float
dispatches use 8 × 8 tiles.

| Schedule | Width × height | Output per workgroup |
| --- | --- | --- |
| `matrix-8x8` | 64⌈n/8⌉ × ⌈m/8⌉ | 8 rows × 8 columns |
| `matrix-16x16` | 64⌈n/16⌉ × ⌈m/16⌉ | 16 rows × 16 columns |
| `matrix-dot` for vectors | 64 × (m × n) | one scalar |
| `matrix-dot` for other products | 64n × m | one scalar |
| `matrix-1x64` | n × m | 64 adjacent columns |
| `matrix-64x1` | m × n | 64 adjacent rows |
| `matrix-2x32`, `matrix-4x16`, `matrix-16x4`, `matrix-32x2` | 64⌈n/w⌉ × ⌈m/h⌉ | h rows × w columns |

For integer products with 257 ≤ k < 2,048, assign a group to each
scalar when the output contains at most ⌊k/64⌋ words. At k ≥ 2,048
the limit is 64 words. For a single row or column with k ≥ 1,024
allow up to 65,535 words. Lane i accumulates terms i, i + 64 and
so on. Guard both operands at the tail. Combine the 64 partials with
the [integer tree](#row-schedules) and let lane zero store the result.
Each group waits at six barriers regardless of k.

For k ≥ 8,192, process batches of 512 terms. At 4,096–8,191 use
[batches of 128](matrix.md#pairs-in-shorter-columns-and-small-grids) if m > 1 or n = 1.
In either case keep the compact loop if 64 divides k. Each lane in a
full batch reads eight or two pairs, spaced 64 terms apart. Emit the
remaining complete rounds directly and guard both loads in the final
partial round. Each lane keeps the same order of additions.

A vector uses the group row as the only free output index. Longer
vectors would exceed the height limit and keep the square schedule.
For a matrix the group row selects the left row and the group column
selects the right column. Each group rereads both inputs independently,
so keep shared tiles for larger matrices.

For other integer results with at most four rows or columns, compare the
workgroup counts after rounding up each dimension. Switch to a strip
along the longer axis only if it halves the number of groups or better.
Keep the square tile for k above 256, and for strided reads across
several output columns when k exceeds 8. Strips accumulate one output
per lane without barriers. Inline up to four terms and loop over longer
products. For k = 5–31, take two terms per turn if the long axis fills
at least 64 groups exactly. From k = 32, guard the lane once, taking
four terms per turn. At 1 × 256 × 4,096, 32 alternating pairs including copies
took 486 → 436.5 µs on M2 Max and 771 → 656.5 µs on SwiftShader.
See [strip comparisons](matrix.md#strip-loops) for the cutoff.

For a short axis of two to four outputs and k up to eight, also
compare a [rectangular tile](../graph/tiles.lyr) of 64 lanes. Split the
lane into row and column by division and remainder with the tile width.
Guard both coordinates before every memory access. Require fewer groups
than strips and at least a third fewer groups than squares. If a strip
already beats the square, the rectangle must save at least a quarter
of its groups. This avoids switching for just one fewer partial group
on a very long axis. The launch record and shader use [one shape](plan.lyr).

For calibration, compare both layouts on the same matrices using the
[timing procedure above](#row-schedules) with 10 rounds of 8 submissions.
On Apple M4 Max, `DP matmul 1 1 262144 times` took 512 → 162 µs and
`DP matmul 65536 8 4 times` took 221 → 172 µs. Forcing a strip on
`65536 16 4` instead took 199 → 226 µs and on `256 256 256` took
410 → 692 µs. Both keep the square schedule. The choice is a static
heuristic. Check other devices before changing it.

### Shallow integer products

When both output axes exceed four, consider a strip for k ≤ 4 and at
least 262,144 output words. The lane can expand the entire dot product
without shared tiles or barriers. Use adjacent columns (`matrix-1x64`)
when n > 8 and the launch height m fits 65,535. For n ≤ 8 use adjacent
rows (`matrix-64x1`). Keep the 8 × 8 square if the strip needs more
workgroups after rounding, or if either limit fails. Shorter outputs can
lose even when the group counts tie. On one M2 Max, a forced row strip
for 257 × 4 × 63 took 199.5 µs against 193 µs for the square over 96 pairs.

### Dense integer products

The [scheduler](schedule.lyr) uses 16 × 16 tiles for m and n at least
64, m × n ≥ 65,536 and k ≥ 32. Native floats keep their original order
of operations. For each inner index two left and two right words supply
four wrapping products, accumulated in a vector. Loop over complete
batches of four indices, then emit the remaining k mod 4 outer products.
Both left rows retain stride k. Lanes need no shared storage or barriers.

When both output axes divide evenly into tiles, lane 8i + j owns columns
2j and 2j + 1 in rows i and i + 8. Otherwise the same lane starts at row
2i and column 2j and covers a 2 × 2 square. Skip the lane before loading
either input if its starting row or column lies outside the matrix.

On an odd axis, a pair starting at the final coordinate reads the last
two coordinates and writes only the second. For a 257 × 259 output,
the bottom right lane reads rows 255 and 256 and columns 257 and 258.
It stores only (256, 258). The adjacent lanes own the other three cells.
This keeps the four-product loop unchanged and every input read in bounds.

The lower limit leaves at least 256 groups with the four-index loop.
In the [replay](#replay-integer-products), at 256 × 512 × 512 the
median fell from 541 to 457 µs on M2 Max via MoltenVK and from
31,352 to 5,654.5 µs on SwiftShader. At the limit, 128 × 65 × 512
took 228 to 220 µs and 4,523.5 to 627 µs, respectively. Forcing the
same schedule below the limit at 128 × 512 × 256 raised the M2 Max
median from 323 to 336 µs. That shape keeps the 8 × 8 square.

At 513 × 511 × 513, comparing the previous square dispatch at
`c56f858756` with the guarded tile using `matrix --dispatch` gave
886 to 764 µs on M2 Max and 66,020.5 to 11,034 µs on SwiftShader.
All 32 pairs on each device favored the guarded tile.

At 512 × 48 × 512, the same comparison against `516aeeaf53` took
292 to 275.5 µs on M2 Max and 13,786 to 1,434 µs on SwiftShader.
Shorter products can still favor sharing. Forcing a dense tile on
256 × 16 × 256 raised the M2 Max median from 194 to 211 µs.

With four tiles or more on each axis, 112 × 128 × 4096 took 621.5 to
544.5 µs on M2 Max and 37,578.5 to 5,310 µs on SwiftShader compared
with `7a461a41fa`. Forcing the schedule at 32 × 40 × 8192 raised
the M2 Max median from 507.5 to 601.5 µs.

### Replay integer products

[Compare the square and dispatch schedules](matrix.md) with fresh
inputs, a CPU reference and 32 alternating pairs per shape. The same
tool can compare dispatches from two compiler revisions.

## Recognizing a loop

`AP auto n 1 1 name` checks a permitted export and reports the schedule
that `KP` or `DP` would emit. For [Lyren source](../../lyren/std/shader/teams.md#offload-an-ordinary-loop)
use `let {pub} name := gpu.offload f` and the `V` output of `next_coda`.
An ordinary library or program never opts in.

For hand-written Coda, insert one ASCII `kernel name\n` per permitted
export between the request and the unmodified Wire module. For example,
send `DP auto 129 1 1 sum\nkernel sum\n` then the assembled sum module.
The reader accepts up to 4096 entries. It requires exactly one match
for the selected name. Missing permission gives `unsupported missing kernel`
even for analysis. Duplicate matches give `unsupported kernel entry`.
These lines express the caller's intent. The compiler still checks
dependence, and the caller must trust the module.

`TP auto n 1 1 name` packages a seeded countdown for
[typed dispatch](../../lyren/std/gpu.md). Other schedules are refused.
The first twelve bytes are ASCII `LGT1`, the one-based line number of
the selected descriptor and the iteration count n, both little-endian
u32. The rest is the corresponding `DP` output, a 64-byte LGP2 record
and the shader. The launch width is 64 even when n differs.

The first argument is specialized to n.
[Detection](offload.lyr) traces SSA definitions, checks the
entry, test, exit and backedge, and limits the body to total i32 expressions
from the point subset and the accesses below. Examples are in
[gpu_auto.coda](../../tests/compiler/coda/graph/modules/gpu_auto.coda)
and [sum.coda](../examples/sum.coda).

| Schedule | Recognized iteration | Inputs → output in words | Launch width |
| --- | --- | --- | --- |
| `auto-map4` | ascending prefix update | n → n | ⌈n/4⌉ |
| `auto-fold` | ascending prefix sum of terms | n → 1 | 64 |
| `auto-closed` | polynomial countdown with optional seed | 0 or 1 → 1 | 64 |
| `auto-countdown` | descending sum of terms | none → 1 | 64 |
| `auto-countdown` | self tail call with a seed | 1 → 1 | 64 |

The four-block ascending loop starts at zero, uses unsigned `i < n` and
increments by one. It reads once at byte address `4*i`. An update stores
once to the same address after the load. A fold carries a zero-initialized
sum and does not store. The prefix must fit the declared memory. The bound
on n prevents address wrap, so two distinct iterations cannot touch the
same word. Supply the **live memory prefix** after initialization as input.
For an update, replace just that prefix with the result. The shader does
not instantiate the module's memory or replay its data segments.

A countdown starts at n and exits on zero. A self tail call takes a
seed. A loop has an initial sum of zero or a seed from its second input.
For a [polynomial sum](../graph/reduction.md#polynomial-sums) through
degree five, the compiler evaluates the contribution at n. Only lane
zero reads the optional seed and writes the result. This schedule needs
no workgroup storage, loop or barrier. It keeps the dispatch and bindings.

Other countdowns can use a tree reduction for a unary loop with zero
initial sum or a seeded tail call. Each step subtracts one and adds a
term of the current count. When checking that term, the compiler leaves
the accumulator unbound so a second use refuses offload. Addition modulo
2³² permits regrouping the contributions and adding the seed once.

Unknown control flow, potential traps, shifted stores, other effects and
native float recurrences are refused. There is no implicit device choice,
cost model or CPU fallback. The schedule alone makes no speed guarantee.

### Countdown batches

For n ≥ 8,192 with a partial 64-lane stripe and a verified body of at
most 96 bytes before the terminator, start with the lowest n % 512
counts. Each lane adds terms 64 apart in that remainder. Mask the
whole term for absent counts. A missing count can wrap below zero,
and even the term at zero may be nonzero. The remaining loop adds
eight terms per lane, starting at n and stopping above the remainder.
Only lane zero loads and adds the seed after the last tree barrier.
Complete stripes, smaller inputs and larger bodies keep the original loop.

Use the [row replay setup](#wide-integer-scans) and an earlier compiler
in `before`. Compare typed records for [sixth powers](../../tests/compiler/coda/graph/modules/higher.coda).
The timer covers opening and checking the record, submitting work and
flushing the reply to a temporary file. It excludes starting a process.
The replay varies the seed and checks each reply against a scalar loop.

```bash
"$D/coda_asm" < tests/compiler/coda/graph/modules/higher.coda > "$D/higher.cw"
for n in 8191 8192 8193 8641 8703 16383 131073 349525 1048575 1048576; do
  { echo "TP auto $n 1 1 sixth"; echo 'kernel sixth'; cat "$D/higher.cw"; } > "$D/in"
  "$before" < "$D/in" > "$D/old.tp"
  "$D/compile_spirv" < "$D/in" > "$D/new.tp"
  "$D/rows" --sixth "$D/old.tp" "$D/new.tp"
done > "$D/sixth.csv"
```

In 32 alternating pairs on one M2 Max via MoltenVK, the median at
1,048,575 fell from 941 to 188 µs. On SwiftShader it fell from 1,991
to 333.5 µs. Both won all 32 pairs at that size. Small changes were
noisier. At 8,641 the M2 Max won 21 pairs but the separate medians
rose from 257 to 406 µs. At 1,048,576 the records were identical.

### Automatic folds

A verified fold body of at most 96 bytes before its terminator batches
eight terms per lane from 8,192 inputs. At 6,144 to 8,191, batch only
if the last 512-word group has six or seven full stripes and a partial
one. Longer bodies keep the single-term loop. Repeated calls can benefit,
but at 8,191 the first SwiftShader launch rose from 43 to 63 ms.
Each term uses its own index and input, 64 apart. Mask the entire term
since a padded zero load still contributes i in `input[i] + i`.

For batched folds with 1 through 384 words after the full batches,
evaluate those words first with their original indices. Use their sum
as the initial carry. Otherwise keep the tail in the loop. Omit checks
only for stripes that fit even in the last batch. With 448 words left,
seven stripes fit. At 449, masking only the eighth saves 644 SPIR-V bytes.
An eight-stripe peel at 524,287 words lost all 32 pairs on one M2 Max.

Use the [scan comparison](#wide-integer-scans) setup and an earlier
compiler in `before`. The `--indexed` check expects the single row of
[indexed_fold.coda](../../tests/compiler/coda/graph/modules/indexed_fold.coda).
It computes the wrapping sum independently after every input change.

```bash
"$D/coda_asm" < tests/compiler/coda/graph/modules/indexed_fold.coda > "$D/index.cw"
for n in 6143 6527 6529 6592 6593 8191 8192 8193 8576 8577 8640 8641 8703 \
         16383 65536 131073 262145 349525 524287 524288 1048065 1048575 1048576; do
  { echo "DP auto $n 1 1 indexed"; echo 'kernel indexed'; cat "$D/index.cw"; } > "$D/in"
  "$before" < "$D/in" > "$D/old.rows"
  "$D/compile_spirv" < "$D/in" > "$D/new.rows"
  "$D/rows" --indexed "$D/old.rows" "$D/new.rows"
done > "$D/indexed.csv"
```

In the initial comparison against the single-term loop, the median
of 32 alternating pairs including copies and completion at 1,048,575
words went from 8,225.5 to 2,630 µs on an M2 Max via MoltenVK
and from 2,290 to 1,242.5 µs on SwiftShader. At 1,048,576 it
went from 3,163.5 to 2,592.5 µs and from 2,233.5 to 1,222 µs respectively.
The M2 Max medians at 8,193 were close at 299 and 296.5 µs.

Against the eight-term loop with checks, taking the tail first at
349,525 words took the M2 Max median from 2,125.5 to 1,267.5 µs and
SwiftShader from 412 to 391 µs. At 1,048,065 words the medians fell
from 8,124.5 to 2,068.5 µs and from 1,169.5 to 1,109.5 µs. At 8,193
SwiftShader went from 45.5 to 46.5 µs. The records at 524,287 and
1,048,575 words were unchanged.
