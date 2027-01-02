# Small models in Lyren

Train a linear model, check a prediction and run dense layers with the
same code on Linux x86-64 and WebAssembly. The library uses integer
arithmetic and caller-owned tensors. It needs no downloaded models,
network connection, JavaScript math library or accelerator.

[Signed arithmetic, normalization and activation](rules/thousandths.lyr)
are [Lyren library operations](rules/.config.lyr). Each checked operation returns
an option. The [S0 adapter](fixed.lyr) stops on a missing result, so an
invalid operand still stops a tensor operation even if the other operand is zero.

## Fit a line

[demo.lyr](demo.lyr) learns from two observations, `(-1, -1)` and
`(1, 3)`. Each input row has one feature and a constant one for the
intercept. The two training calls update the same weight matrix.

~~~lyren
let env.core.num.(u32)
let env.s0.mem.(bytes)
let env.std.ml.tensor.(ml_get, ml_tensor)
let env.std.ml.train.(ml_predict, ml_train)

let predict : bytes -> bytes -> bytes -> u32 :=
  | x y query -> (
    let weights := ml_tensor 2 1;
    let _       := ml_train x y weights 250 10;
    ml_get (ml_predict query weights, 0, 0)
  )
~~~

Here 250 means a learning rate of 0.25. The final argument is a count
of ten full passes. With `query` containing the row `[2000, 1000]`, the
predicted word is 4995, or 4.995. The fitted line is close to
`y = 2x + 1`. The slight error comes from finite iterations and rounding.

Run the [site build](../../../site/build.sh) from the repository root.
The native host targets Linux x86-64.

~~~sh
bash site/build.sh
site/.work/demo
node --test site/tests/ml.mjs
~~~

~~~text
initial mse  5.000
step 4 mse   0.019
slope        1.998
intercept    0.999
predict(2)   4.995
~~~

For a stand-alone build with existing host tools, set `host` to the
directory containing `c0_wide`, `filter`, `wasm1` and the five
[module writer filters](../../modules/README.md).

~~~sh
set -euo pipefail
mkdir -p site/.work site/.generated
for name in demo ml_spec data_probe; do
  bash .x/join.sh --tools "$host" "lyren/std/ml/$name.lyr" |
    "$host/c0_wide" > "site/.work/$name.b0"
  "$host/filter" < "site/.work/$name.b0" > "site/.work/$name"
  chmod 700 "site/.work/$name"
  "$host/wasm1" < "site/.work/$name.b0" > "site/.generated/$name.wasm"
done
~~~

## From data to predictions

| Module | Operations |
| --- | --- |
| [fixed](fixed.lyr) | `fixed_add`, `fixed_sub`, `fixed_mul`, `fixed_div`, `fixed_abs`, `fixed_less`, `fixed_valid`, `fixed_check` |
| [tensor](tensor.lyr) | `ml_tensor rows cols`, `ml_rows t`, `ml_cols t`, `ml_get (t, row, col)`, `ml_set (t, row, col, value)`, `ml_valid t` |
| [tensor](tensor.lyr) | `ml_add a b`, `ml_sub a b`, `ml_hadamard a b`, `ml_scale a factor`, `ml_transpose a`, `ml_matmul a b`, `ml_matmul_into a b out` |
| [data](data.lyr) | `fit_range x`, `normalize bounds x`, `permutation rows seed`, `batch x order start count` |
| [nn](nn.lyr) | `ml_dense x weights bias`, `ml_relu x`, `ml_leaky_relu x slope`, `ml_hard_tanh x`, `ml_hard_sigmoid x`, `ml_argmax scores row` |
| [train](train.lyr) | `ml_predict x weights`, `ml_mse prediction target`, `ml_gradient x y weights`, `ml_sgd weights gradient rate`, `ml_train x y weights rate epochs` |

Fit ranges on training rows only, then reuse the same two-row bounds
on held-out data. Normalization clips to [0, 1] and maps constant
columns to zero. To keep inputs aligned with targets, pass the same
permutation and slice to both calls to `batch`.

For a batch of **N** examples with **D** features and **K** outputs, the
input shape is N × D, weights are D × K, and targets are N × K.
`ml_predict` computes XW. `ml_dense` adds a separate 1 × K row of biases.
The linear trainer instead uses a constant feature when a bias is needed.
The hard sigmoid clamps (x + 3) / 6 to [0, 1]. Hard tanh clamps x to
[-1, 1]. The leaky slope is a fixed-point value between 0 and 1000.
`ml_argmax` returns the first largest column within the requested row.

`ml_mse` averages squared errors over all N × K entries. The analytic
gradient of linear mean squared error is 2 Xᵀ(XW − Y) / (NK). The
implementation evaluates that formula with fixed-point operations.
For one mini-batch, call `ml_sgd w (ml_gradient x y w) rate`. This
subtracts the scaled gradient from `w` in place. A rate from 1 to 1000
is valid. `ml_train` repeats full-batch updates with a cached transpose
and two reusable work buffers. Memory use stays constant across epochs.
The nonlinear layers are for inference. The trainer only differentiates
the linear model.

## Bounds and failure behavior

* A value is a signed integer in thousandths, stored in a two's-complement
  u32. Encode −1.25 as `0 - 1250`. Valid magnitudes run through 65535.
  This limit guarantees that a product of magnitudes fits one word before
  rescaling. Products and quotients round toward zero. Matrix products
  truncate each term before adding it. A displayed MSE of zero can
  therefore hide small nonzero errors.
* Counts and indices are ordinary unsigned integers. Indexing starts at
  zero. Both dimensions must be positive. At most 4096 elements fit in
  one tensor. Allocation zeroes every element. The two little-endian
  header words give rows and columns, followed by row-major values.
  Total size is 8 + 4 × rows × columns bytes.
* Validate external bytes with `ml_valid` before use. The predicate checks
  the exact length, dimensions and every element. `fixed_valid` checks a
  single word. Invalid arithmetic, a zero divisor, incompatible shapes,
  out-of-range indices and invalid rates terminate execution. An
  intermediate dot product, partial sum or squared error must fit even
  if a later average would bring it into range. Scale features first.
* Most operations allocate new tensors. `ml_set`, `ml_matmul_into`,
  `ml_sgd` and `ml_train` write into caller storage. Keep their destinations
  separate from other operands. A failed in-place operation can leave a
  partially updated destination.

[ml_spec.lyr](ml_spec.lyr) checks tensor operations, activations and
training. [The host tests](../../../site/tests/ml.mjs) compare native
and Wasm output to an independent matrix calculation and run each
rejection case in isolation. [The data tests](../../../site/tests/content/dataset.lyr)
exercise the [data probe](data_probe.lyr).
