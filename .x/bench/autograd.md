# Forward and backward passes on Apple M5

[Benchmarks](README.md) · [Autograd](../../lyren/std/autograd/README.md)

[autograd.lyr](workloads/autograd.lyr) draws two matrices once and runs 160 passes on
one tape. Each pass records X and W, computes X Wᵀ, sums its entries and
differentiates the sum. Clearing the tape keeps the storage. The three checksums
cover the bits of the output, the input gradient and the weight gradient of the
last pass, in row order.

Build once from the repository root after `./x boot`. Time the executable alone.

```sh
lyr=$(cat .work/boot-path)
work=$(mktemp -d .work/autograd-bench.XXXXXXXX)
"$lyr" build .x/bench/workloads/autograd.lyr --out "$work/pass"
"$work/pass"
# value ok (3669501937, 1281078912, 1164935680)
time "$work/pass"
"$lyr" exec --native tests/stdlib/linalg/products.lyr
# value ok 0
```

The [comparison](../../tests/stdlib/linalg/products.lyr) checks every bit of
both Lyren kernels against a scalar dot product over 24,000 shapes, layouts
and beta values.
The first nonzero result identifies a failing case.

## Performance KPIs

The primary KPI is median wall time for a complete forward and backward
workload with Apple Accelerate. Each time covers all passes in the row,
including process startup. The next targets are engineering goals for the
M5. The [reference run](#native-simd-and-apple-accelerate) on 2026-12-31
used Darwin arm64, native Coda and `da92338deb` with local changes.

| Work | Passes | Portable reference | Accelerate reference | Next target | Speedup at target |
| --- | ---: | ---: | ---: | ---: | ---: |
| 64 × 64 × 64 | 160 | 18 ms | 5 ms | ≤ 4 ms | ≥ 4.5× |
| 256 × 256 × 256 | 5 | 36 ms | 4 ms | ≤ 3 ms | ≥ 12× |
| 512 × 512 × 512 | 1 | 61 ms | 7 ms | ≤ 6 ms | ≥ 10.1× |
| Classifier, 16 × 64 × 64 | 480 | 27 ms | 17 ms | ≤ 15 ms | ≥ 1.8× |

Divide the fixed portable reference by the candidate Accelerate median.
The time limit decides each row. Report each result separately. All four
must meet their targets and the following checks for the milestone to pass.

- **Regressions.** For all seven [native workloads](#native-simd-and-apple-accelerate),
  each kernel must stay within `ceil(1.10 × its reference median in ms)`.
  Rounding up allows for the clock's 1 ms resolution. Include the odd shape,
  single row and single column even when optimizing square matrices.
- **Peak memory.** For the 64 × 64 × 64 workload, measure maximum resident
  set size with macOS `/usr/bin/time -l` in a separate warmup. Allow 2 MiB
  each for portable and SIMD, and 8 MiB for Accelerate. The reference peaks
  were 1.625 MiB and 6.875 MiB respectively, including loaded libraries.
- **Accuracy.** Require zero bit mismatches against the scalar reference in
  all 24,000 [product cases](../../tests/stdlib/linalg/products.lyr) for
  portable and SIMD. Repeat with Accelerate in place of SIMD and require
  absolute error below `1e-6` per element. For the seven complete workloads,
  compare Accelerate to portable on separate tapes. Require maximum absolute
  error ≤ `3e-6` separately for output, input gradient and weight gradient.
  A shape mismatch or nonfinite value fails these finite fixtures.

### How to score a change

1. Run `"$lyr" test //std/autograd:spec` and the [Apple checks](../../lyren/std/autograd/README.md#apple-accelerate).
   Confirm the Accelerate executable imports `_cblas_sgemm`. Check accuracy
   before timing. A failed build or incorrect answer fails the run.
2. Use the same M5, native profile, seeds 7 and 11, shapes, losses and pass
   counts as the reference. Build once. Warm each executable, then run 15
   rounds, rotating the three kernels and launching one process at a time.
   Require stable checksums per executable and identical portable and SIMD
   checksums. Save the samples, revision, macOS and tool versions.
3. Report median, minimum and maximum for each row. Confirm a target hit
   or a regression with a second independent 15-round run. If the two
   verdicts disagree, report the result as inconclusive. A missing kernel,
   skipped comparison or different host leaves the M5 KPI unverified.

## Local measurements on 2026-12-31

Both builds used the same checkout at `da92338deb` with local changes, the
default native Coda build for Darwin arm64, one process at a time and no
external math library. The earlier build was the initial local implementation
with one dot product per output and gradient slots for saved derivatives.
It predates the first commit of this package. The second uses 2 × 4 tiles,
contiguous runs of four for a vector, compact gradients and reused scratch
space. The order of each dot product stays the same.

One warmup per executable, then 15 pairs alternating which ran first. Each
run had to succeed and reproduce the earlier output byte for byte. Times
include process startup on a shared Mac. Each cell shows the median and
[min, max] in milliseconds from Bash 5.3.20 `time`, with `TIMEFORMAT='%3R %3U'`.
The machine was also running builds. An earlier 11-pair run varied widely,
especially for the classifier (125–2312 ms before and 39–355 ms after).

| Work | Passes | Wall before | Wall after | User CPU before | User CPU after |
| --- | ---: | ---: | ---: | ---: | ---: |
| 64 × 64 × 64 | 160 | 126 [113, 134] | 22 [20, 36] | 122 [110, 128] | 20 [19, 31] |
| 31 × 65 × 47 | 360 | 128 [115, 138] | 20 [18, 26] | 123 [113, 132] | 18 [17, 24] |
| 1 × 64 × 64 | 6000 | 141 [138, 306] | 32 [29, 49] | 138 [135, 186] | 30 [28, 38] |
| 64 × 64 × 1 | 6000 | 138 [133, 143] | 30 [29, 32] | 135 [131, 140] | 29 [28, 30] |
| Classifier | 480 | 107 [99, 141] | 32 [29, 35] | 104 [97, 127] | 30 [28, 33] |
| Elementwise | 1200 | 170 [151, 201] | 75 [71, 91] | 167 [148, 190] | 73 [70, 80] |
| Row bias | 1200 | 71 [66, 124] | 37 [35, 44] | 69 [64, 81] | 35 [33, 41] |
| SiLU | 500 | 89 [87, 108] | 65 [63, 75] | 88 [86, 104] | 64 [61, 73] |
| Softplus | 80 | 43 [42, 43] | 29 [28, 32] | 41 [41, 42] | 27 [26, 31] |
| Fit a line | 600000 | 95 [88, 131] | 88 [80, 134] | 92 [87, 121] | 84 [78, 97] |

To repeat a row, change `rounds` and the three dimensions `rows × width × cols`
in a private copy. Keep the two seeds and the checksum code.

- The classifier uses 16 × 64 × 64 and replaces the sum with mean cross
  entropy for the 16 labels 0 through 15 in order.
- Elementwise uses two 64 × 64 inputs and sums `0.5 * relu(X * W + W)`.
  Row bias uses a single row of W and sums `X * W + W`.
  SiLU and softplus each apply to `X * W` before summing. These four
  products multiply corresponding entries.
- Fit a line uses [train.lyr](../../tests/stdlib/autograd/train.lyr) with
  `fit 600000 0 t` as its last call. For this table both versions used
  `sub`, `mul` and `sum` as shown below. The first two calls add 11 steps
  to both times. The result stays `value ok (0x1.cp+0, 2, 2)`.

A separate `/usr/bin/time -l` warmup of the square case reported 2,485 million
retired instructions before and 643 million after, with the same peak RSS of
1,703,936 bytes. The elementwise case used 2,277,376 and 1,949,696 bytes.
Peak RSS grew by one 16 KiB page for the odd shape, classifier, row bias and
line fit. Each recorded step now holds one extra offset. The tape saves
one `f32` gradient slot per stored derivative and needs no derivative matrix
for ReLU, scaling or the exponential.

## Squared error, activations and short prefixes

A second experiment on the same checkout and machine starts from the tiled
implementation above. It repeats the warmup and 15 alternating pairs. Compare
within each row because the machine load varied between runs. The times are
medians and [min, max] in milliseconds, including process startup. Every
checksum and exit status matched.

| Work | Passes | Wall before | Wall after | User CPU before | User CPU after |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fit a line | 600000 | 100 [87, 153] | 67 [59, 90] | 95 [85, 103] | 62 [56, 71] |
| Squared error | 1500 | 51 [47, 58] | 16 [15, 21] | 49 [45, 55] | 14 [13, 18] |
| Exponential | 500 | 64 [61, 81] | 26 [22, 33] | 62 [59, 73] | 24 [21, 30] |
| Sigmoid | 500 | 79 [71, 197] | 49 [35, 102] | 74 [68, 115] | 46 [33, 67] |
| SiLU | 500 | 73 [61, 132] | 44 [36, 52] | 68 [59, 89] | 41 [34, 48] |
| Softplus | 80 | 27 [26, 37] | 8 [7, 9] | 25 [25, 31] | 6 [6, 7] |
| Short prefix | 100000 | 56 [53, 68] | 4 [3, 7] | 54 [52, 63] | 2 [2, 3] |

The first two rows switch to `autograd.squared_error`. In the line fit it
replaces these three calls. Both forms sum the loss over the entire matrix.

```lyren full
let loss := (
  let error   := autograd.sub prediction y t;
  let squared := autograd.mul error error t;
  autograd.sum squared t
)
```

For the second row, use the square benchmark's X and W as prediction and
target. Hash the scalar loss in place of the matrix output. The checksums
are `(1143706126, 56225082, 56225082)`. Peak RSS from the separate warmup fell
from 1,884,160 to 1,671,168 bytes. The two intermediate matrices and their
gradient slots disappear. The fused operation recalculates the differences
during the backward pass.

For the activation rows, take the sum of the named function on the elementwise
product of X and W. These data lie within [−0.25, 0.25]. The
[rounding check](../../tests/stdlib/autograd/rounding.lyr) covers a wider range
by comparing values and slopes against the original `f64` formulas. Raising
`sample 32768 3` to `sample 2000000 3` in a private copy also gave
`value ok (0, 0)`. This is a sample of binary32 inputs.

[autograd_prefix.lyr](workloads/autograd_prefix.lyr) first differentiates the last step
on a tape with 512 steps after the square of 3. It then differentiates the
square 100,000 times. The first change of root must reset the longer prefix.
Each subsequent reset visits only the two steps through the square. Run
`"$lyr" exec .x/bench/workloads/autograd_prefix.lyr` for `value ok (6, 0)`.
Peak RSS rose from 1,523,712 to 1,540,096 bytes in the warmup.

Controls using the earlier calls had mixed results. The wall medians stayed
at 19 ms for the square product, 17 ms for the odd product and 27 ms for the
classifier. The row bias took 32 then 30 ms. The line fit with separate
operations took 72 then 74 ms, the unfused squared error took 42 then 44 ms,
and the elementwise test took 65 then 67 ms. The time ranges for each of
those three pairs overlap.

## Native SIMD and Apple Accelerate

The benchmark supplies one product kernel to the forward and reverse passes.
Build the two other versions in the same scratch directory on Apple silicon.

```sh
sed 's/linalg.products/linalg.lanes/' .x/bench/workloads/autograd.lyr > "$work/simd.lyr"
"$lyr" build "$work/simd.lyr" --out "$work/simd"
sed 's/linalg.products/linalg.accelerate/' .x/bench/workloads/autograd.lyr > "$work/blas.lyr"
LYREN_LD="$PWD/lyren/std/linalg/darwin/ld.sh" \
  "$lyr" build "$work/blas.lyr" --out "$work/blas"
nm -u "$work/blas" | grep _cblas_sgemm
time "$work/simd"
time "$work/blas"
```

On the same M5, the native Coda build used the three kernels with the
same seeds and loss. The classifier uses the labels described above. The
table gives median wall time and [min, max] in milliseconds, including
startup. After warmup, 15 runs of each executable rotated which kernel ran
first. Bash 3.2.57 measured one process at a time with `TIMEFORMAT='%3R %3U'`.
Each process had to reproduce its own checksums. Other builds shared the Mac.

| Work | Passes | Portable | SIMD | Accelerate |
| --- | ---: | ---: | ---: | ---: |
| 64 × 64 × 64 | 160 | 18 [18, 19] | 11 [11, 14] | 5 [5, 6] |
| 31 × 65 × 47 | 360 | 16 [16, 16] | 11 [11, 11] | 5 [5, 6] |
| 256 × 256 × 256 | 5 | 36 [35, 38] | 20 [19, 20] | 4 [4, 5] |
| 512 × 512 × 512 | 1 | 61 [60, 68] | 33 [32, 64] | 7 [7, 7] |
| 1 × 64 × 64 | 6000 | 26 [25, 31] | 17 [17, 20] | 16 [16, 21] |
| 64 × 64 × 1 | 6000 | 28 [26, 34] | 18 [17, 22] | 14 [14, 17] |
| Classifier | 480 | 27 [26, 28] | 21 [20, 22] | 17 [17, 19] |

For the 64 × 64 case, a separate `/usr/bin/time -l` warmup measured
643, 346 and 58 million retired instructions respectively. Peak RSS was
1,703,936 bytes for both Lyren kernels and 7,208,960 bytes with Accelerate.
These short runs include framework startup. The one-row time ranges overlap.

SIMD reproduced every portable checksum. Accelerate's order of operations
can change the low bits. To measure that difference, run each loss once on
two tapes with the same inputs and compare corresponding entries before
hashing them. The maximum absolute differences over these seven workloads
were 2.39e-6 or less for outputs and 2.27e-6 or less for gradients.
The classifier alone gave 2.99e-7, 7.46e-9 and 3.73e-9 or less for output,
input gradients and weight gradients respectively. These are sample results.
The [Apple test](../../tests/compiler/darwin/autograd/accelerate.lyr) uses exactly
representable answers and a nonuniform seed.

## Training on the GPU

[autograd_train.lyr](workloads/autograd_train.lyr) trains a classifier with 784 inputs,
one hidden layer of 1,024 and 10 classes on a fixed batch of 1,024 rows. It
records the calculation once. Each step then
[replays](../../lyren/std/autograd/README.md#replay) it with new weights. The
program prints the loss before the first and before the last update.

```sh
export LYREN_LD="$PWD/lyren/std/linalg/darwin/ld.sh"
for device in accelerate metal; do
  sed "s/linalg.host/linalg.$device/; s/host.run/$device.run/; s/steps : u32 := 20/steps : u32 := 200/" \
    .x/bench/workloads/autograd_train.lyr > "$work/$device.lyr"
  "$lyr" build "$work/$device.lyr" --out "$work/$device"
done
"$work/accelerate"
# value ok (0x1.26b7d8p+1, 0x1.ef1adap+0)
"$work/metal"
# value ok (0x1.26b7d8p+1, 0x1.ef1ad8p+0)
```

The last bits differ because the GPU rounds `exp` and `log` in `f32`.

These are median wall times and [min, max] in milliseconds on 2027-01-01, on an
Apple M3 Pro with 18 GPU cores and macOS 26.7.5. After a warmup, five runs
rotated which program ran first. Other work shared the Mac. The time per step
leaves out the same program with zero steps, about 135 ms for 1,024 and 265 ms for
2,048, which goes mostly to recording the first pass with the portable kernel. The
first line records the calculation again at each step, with
`linear_with accelerate.sgemm`, `backward_with accelerate.sgemm` and a loop that
updates the weights.

| Hidden | Steps | Program | Wall | Per step |
| ---: | ---: | --- | ---: | ---: |
| 1,024 | 200 | Recorded anew, Accelerate | 3316 [3288, 3419] | 16.4 |
| 1,024 | 200 | Replay, Accelerate, one item at a time | 3144 [3096, 3226] | 15.0 |
| 1,024 | 200 | Replay, Accelerate | 872 [866, 887] | 3.7 |
| 1,024 | 200 | Replay, Metal | 505 [488, 571] | 1.9 |
| 2,048 | 50 | Replay, Accelerate, one item at a time | 1760 [1745, 1818] | 29.9 |
| 2,048 | 50 | Replay, Accelerate | 628 [626, 799] | 7.3 |
| 2,048 | 50 | Replay, Metal | 437 [426, 532] | 3.5 |

The lines with one item at a time are the [host](../../lyren/std/linalg/README.md#the-host)
before it used SIMD. The results have the same bits. The largest resident size for the
first network was 77 MiB with Accelerate and 85 MiB with Metal.

`metal.run` leaves short lists to Accelerate. The next table shows why. The CPU has
[become faster](#results-in-place) since, and the limit has moved. The table gives the
median microseconds per step for smaller networks, from 14 rounds of 100 steps.
`metal.submit` always takes the GPU. Its cost varied by up to a factor of two between
rounds.

| Batch × inputs × hidden | Accelerate | `metal.submit` | `metal.run` | It picks |
| --- | ---: | ---: | ---: | --- |
| 32 × 64 × 64 | 17 | 193 | 17 | Accelerate |
| 64 × 64 × 128 | 31 | 183 | 31 | Accelerate |
| 64 × 128 × 256 | 56 | 202 | 56 | Accelerate |
| 128 × 128 × 256 | 90 | 226 | 90 | Accelerate |
| 128 × 256 × 256 | 111 | 234 | 110 | Accelerate |
| 256 × 256 × 256 | 200 | 351 | 201 | Accelerate |
| 128 × 784 × 256 | 185 | 384 | 186 | Accelerate |
| 256 × 256 × 512 | 334 | 451 | 339 | Accelerate |
| 128 × 784 × 512 | 349 | 477 | 349 | Accelerate |
| 256 × 512 × 512 | 470 | 566 | 402 | Metal |
| 512 × 256 × 512 | 593 | 505 | 434 | Metal |
| 128 × 784 × 1,024 | 708 | 587 | 520 | Metal |
| 512 × 512 × 512 | 817 | 616 | 520 | Metal |

- **Batching.** The gain comes from sending the whole step at once. An experiment
  gave each product of the [benchmark above](#native-simd-and-apple-accelerate)
  its own submission. A pass of 1024 × 1024 × 1024 then took 9.5 ms, against
  7.7 ms with Accelerate, so there is no such kernel. The first use of Metal
  in a process also compiles the shaders.
- **Size.** A native program has a heap of 256 MiB, and values and gradients each
  double their buffer as they grow. A tape of 6.6 million items fit, one of
  11.6 million ended with `oom`. A heap of today has [2,000 MiB](../../lyren/coda/programs.md#large-blocks),
  and no one has measured a larger tape in it.
- **Other hosts.** The M5 of the [KPIs](#performance-kpis) and other GPUs have not
  run this benchmark.

### Several steps in one submission

`replay.train_each_on` sends the commands of several steps at once. These are the median
microseconds per step for K steps in a list that repeats one batch, from 18 rounds of 64
steps on the same Mac, with the [kernels below](#kernels-on-the-gpu).

| Batch × inputs × hidden | Accelerate | Metal, K = 1 | K = 4 | K = 16 |
| --- | ---: | ---: | ---: | ---: |
| 8 × 16 × 16 | 4 | 191 | 78 | 51 |
| 64 × 128 × 256 | 48 | 189 | 86 | 63 |
| 128 × 128 × 256 | 82 | 202 | 93 | 67 |
| 256 × 256 × 256 | 176 | 236 | 118 | 90 |
| 256 × 256 × 512 | 278 | 299 | 151 | 116 |
| 256 × 512 × 512 | 386 | 364 | 194 | 146 |
| 128 × 784 × 1,024 | 586 | 467 | 250 | 187 |

A submission costs the GPU about 150 µs and the twelve commands of a step about 50 µs.
`metal.run` counted 0.25 ms for a submission, since the GPU answers more slowly after a
pause. With that it chose the faster device for K = 1. For K = 4 and 16 it took up to
1.3 times as long as the other device near the limit.

### Batches ahead

`autograd.ahead` sends the next list while the GPU runs the one before. Both versions of
the [example](../../lyren/examples/autograd/README.md) trained on Fashion-MNIST in turns
with the other programs of its table. These are the milliseconds of an epoch, as the
median and [min, max] of the epochs 2 to 5 in three runs, with earlier kernels.

| Device, images in a batch | One list, then the next batches | Batches ahead |
| --- | ---: | ---: |
| Metal, 128 | 254 [246, 257] | 151 [151, 159] |
| Metal, 1,024 | 174 [165, 179] | 97 [96, 101] |
| Accelerate, 128 | 409 [407, 412] | 405 [404, 417] |
| Accelerate, 1,024 | 343 [342, 345] | 357 [355, 360] |

- **Pauses.** Before, the GPU rested for 95 to 97 ms between the 39 lists of an epoch:
  60 ms for reading, 18 ms for encoding and the rest for the end and the start of a list.
  Now it does not rest between them.
- **Load.** On a busier Mac Metal went from 337 [323, 523] to 148 [146, 158] ms, and from
  240 [165, 330] to 99 [96, 134] ms with the larger batch.
- **Length of a list.** With 1, 2, 4, 6, 12 or 24 steps in a list the medians stayed
  between 150 and 155 ms. The example keeps twelve, which leaves the program 4 ms to
  prepare the next list, or 2.4 ms with the [kernels below](#kernels-on-the-gpu).
- **Memory.** The GPU works on a copy outside the heap of the program. A stream of
  `at_once` works on the buffers of the tape.
- **On the CPU.** Accelerate took 4% longer with the larger batch. The cause is not
  known.
- **Results.** Losses and right answers of all epochs were the same in both versions.

### Kernels on the GPU

These are the microseconds that the GPU of the M3 Pro needs for the commands of a step
with 128 images, 784 inputs and 1,024 hidden values. Each number is the median of nine
runs that repeat one command 64 times.

| Command | Before | After |
| --- | ---: | ---: |
| Product 128 × 784 × 1,024 | 74 | 56 |
| Product 1,024 × 128 × 784 | 58 | 56 |
| Product 128 × 1,024 × 10 | 31 | 7 |
| Products 128 × 10 × 1,024 and 10 × 128 × 1,024 | 16 | 8 |
| Sum of a repeated row, `gather` | 29 | 6 |
| Sum with a repeated row, `plus` | 17 | 4 |

- **Products.** A tile was 24 × 24 outputs for one SIMD group. A sweep of 30 shapes with
  all tiles up to 32 × 32 and 1 to 8 groups for each tile led to the present choice. It
  takes on average 5% longer than the best tile for a shape and at most 36% longer.
- **Repeated operands.** For `gather` eight SIMD groups share the rows, and each lane has
  a column. `plus` runs over rows and columns and needs no division.
- **Whole epochs.** The [example](../../lyren/examples/autograd/README.md) went from
  152 [151, 159] to 94 [93, 105] ms with 128 images in a batch, and from 96 [96, 104] to
  80 [80, 87] ms with 1,024. MLX took 105 and 67 ms in the same rounds. The sums have
  another order now, which changed a loss by up to 0.022%. These numbers include the
  joined updates of the next section.
- **What is left.** With 1,024 images the two large products take 363 and 352 µs, against
  318 and 336 µs in MLX.

### Joined commands

Most time of a command on single items goes to reading and writing memory. With 1,024
images such commands took about 250 of the 1,250 µs of a step. The adapter
[joins them](../../lyren/std/linalg/README.md#metal) with the product in front.

| Commands of a step | Apart | Joined |
| --- | ---: | ---: |
| Product for the gradient of the large weights, update | 102 | 59 |

The rest saves a whole epoch of the [example](../../lyren/examples/autograd/README.md)
this many milliseconds, as the median and [min, max] of the epochs 2 to 5 in three runs.

| Images in a batch | Only updates joined | Bias, relu, gate and copies as well |
| --- | ---: | ---: |
| 128 | 94 [93, 102] | 79 [78, 83] |
| 1,024 | 80 [80, 83] | 71 [71, 78] |

- **Results.** Losses and right answers of all epochs have the same bits.
- **Last step.** Nothing in the last step of a list is joined, since its results stay on
  the tape. The larger batch gained less because its lists had two steps instead of
  twelve, which the [next section](#batches-as-bytes) changed.
- **Cost.** Looking for commands to join takes 2.8 ms of CPU time in an epoch of 468 steps.
  The GPU did not wait for it.

### Batches as bytes

The [example](../../lyren/examples/autograd/README.md) looked up the quotient of every
byte of an image and sent `f32` items. Now it sends the bytes, and the first command of
a step divides them. These are the milliseconds of an epoch as above, with the time for
reading in it. With 1,024 images a list of the old version had two steps, since more did
not fit into the heap. All others have twelve.

| Device, images in a batch | Quotients | Reading | Bytes | Reading |
| --- | ---: | ---: | ---: | ---: |
| Metal, 128 | 80 [79, 88] | 44 [43, 46] | 76 [75, 84] | 10 [9, 10] |
| Metal, 1,024 | 74 [72, 81] | 53 [51, 54] | 62 [62, 64] | 12 [12, 13] |
| Accelerate, 128 | 420 [418, 488] | 59 [58, 66] | 400 [394, 409] | 26 [26, 27] |
| Accelerate, 1,024 | 373 [370, 395] | 58 [58, 60] | 331 [328, 344] | 25 [24, 26] |

- **Longer lists.** They did not help on their own. With fewer images in the heap, so
  that twelve steps of 1,024 quotients fit, the GPU took 57 ms of an epoch instead of
  66. But it had nothing to do until the first list was ready, and the time outside its
  work grew from 6 to 20 ms.
- **Memory.** Batches on their way to the GPU take a quarter of the room, both on the
  tape and in the program.
- **Results.** Losses and right answers of all epochs have the same bits.
- **What is left.** With 1,024 images the copies of the tape take about 3 ms of an epoch
  at `open` and 1 ms at `close`. The GPU rests in that time.

### Commands on the CPU

These are medians of five runs of 200 commands with 65,536 items, or 40 for the curves, in
picoseconds per item. The product has 256 × 256 × 256 terms. One with 1,024 × 784 × 1,024
took 1.4 ps for each. The time of `classify` comes from a training step with 1,024 rows
and 10 classes.

| Command | Time | Command | Time |
| --- | ---: | --- | ---: |
| `multiply`, each term | 1.6 | `sum`, `squared`, `residual` | 660–710 |
| `gather` into one row, from each item | 60 | `gather_times`, `gather_over` | 1,400 |
| `scale`, `relu` | 80–90 | `zip` with one item per row | 1,900 |
| `fill` | 110 | `gather` into one item per row | 3,000 |
| `gate`, `zip` | 130–160 | `exp`, `logarithm`, `logistic` | 7,400–10,000 |
| `unpack` | 200 | `swish`, `smooth` | 13,600, 22,700 |
| | | `classify` | 24,000 |

### Results in place

The example with Accelerate took 385 ms for an epoch of Fashion-MNIST with 128 images in
a batch and 318 ms with 1,024. It takes 277 and 225 ms now, with the same losses in all
digits. PyTorch took 321 and 204 ms on its CPU in the same rounds. These are the changes
one after another, in milliseconds per epoch with a clock around each command, from one
run each.

| Change | 128 images | 1,024 images |
| --- | ---: | ---: |
| Before | 375 | 310 |
| Pack and unpack bytes with SIMD, write to dst at once | 345 | 289 |
| Start large steps at multiples of 64 bytes | 330 | 278 |
| Find the operands inside the loop, not in a call per sixteen items | 286 | 238 |
| Add four rows at once in `gather` | 284 | 233 |
| Give products their operands without a copy | 277 | 223 |

- A loop over 1,048,576 items took 70 µs, or 105 µs if its items did not start at a
  multiple of 64 bytes. Small products lost more: two of them took 105 and 47 µs at such
  places, and 384 and 101 µs elsewhere.
- The form of the loop, its direction and shorter pieces that fit the first cache made no
  difference. The same loop in C took 20 to 30% less time.

A faster CPU moves the limit for `metal.run`. These are microseconds per step of the
[training above](#training-on-the-gpu), as medians of five rounds of 200 steps, with one
step in a list. The GPU rests between two lists here and answers more slowly.

| Batch × inputs × hidden | Accelerate | `metal.submit` | `metal.run` | It picks |
| --- | ---: | ---: | ---: | --- |
| 128 × 128 × 256 | 62 | 371 | 59 | Accelerate |
| 256 × 256 × 256 | 133 | 461 | 132 | Accelerate |
| 256 × 256 × 512 | 221 | 575 | 220 | Accelerate |
| 128 × 784 × 512 | 259 | 614 | 261 | Accelerate |
| 256 × 512 × 512 | 329 | 656 | 328 | Accelerate |
| 512 × 256 × 512 | 387 | 662 | 386 | Accelerate |
| 256 × 784 × 512 | 444 | 680 | 447 | Accelerate |
| 128 × 784 × 1,024 | 497 | 848 | 497 | Accelerate |
| 512 × 512 × 512 | 572 | 827 | 576 | Accelerate |
| 256 × 784 × 1,024 | 841 | 1,022 | 1,015 | Metal |
| 1,024 × 512 × 512 | 1,081 | 1,140 | 1,159 | Metal |
| 512 × 784 × 1,024 | 1,632 | 1,379 | 1,383 | Metal |
| 1,024 × 784 × 1,024 | 3,166 | 2,088 | 2,064 | Metal |

With the earlier count of 0.25 ms for a submission, `metal.run` took up to twice as long
as Accelerate. It counts 0.42 ms now, which lies between a GPU that rests and one that
works anyway. Lists of several steps were not measured again. By the
[earlier times of the GPU](#several-steps-in-one-submission), four steps in a list with
256 × 256 × 512 take 1.5 times as long on the CPU, which `metal.run` picks for them.

### Moving the kernels

The recorded pass kept its speed when the kernels moved to `linalg`. On the M3 Pro,
25 alternating pairs of the square, odd, one-row and one-column workloads gave equal
checksums before and after. Medians stayed within 2%, or fell, except for one
row with Accelerate, which varied from 22 to 43 ms. Sixty more pairs of that one gave
17.1 and 17.2 ms.
