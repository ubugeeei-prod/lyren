# Reverse-mode automatic differentiation

`env.std.autograd` records operations on row-major `f32` matrices. A backward pass
gives the gradient of a scalar loss with respect to every input and intermediate
matrix. A scalar is a 1 × 1 matrix.

## Fit a line

For samples 1, 2 and 3, the squared error of predicting `wx` instead of `2x` sums to
`14(w - 2)²`. At zero weight the loss is 56 and its derivative is −56.
[linear.lyr](../../../tests/stdlib/autograd/linear.lyr) computes both.

```lyren full
let env.core.(
  array.(array, slice),
  effect.(attempt, fail),
  failure.(bounds),
  mem.(arena, mut),
  num.(f32),
)
let env.std.autograd

let main :=
  | () -> with attempt
    let room := arena 1024
    let t    := mut (autograd.empty_in room)
    let samples : array f32 3 := [1, 2, 3]
    let offsets : array f32 3 := [-2, -4, -6]
    let x      := autograd.leaf 3 1 samples[0..3] t
    let w      := autograd.scalar 0 t
    let b      := autograd.leaf 3 1 offsets[0..3] t
    let y      := autograd.linear x    w    t
    let diff   := autograd.add    y    b    t
    let square := autograd.mul    diff diff t
    let loss   := autograd.sum square t
    autograd.backward loss t
    (first (autograd.value loss t), first (autograd.grad w t))

let first : slice f32 -> f32 / fail bounds :=
  | data -> data[0]
```

Run the example and the [suite](spec.lyr) from the repository root after `./x boot`.

```sh
lyr=$(cat .work/boot-path)
"$lyr" exec tests/stdlib/autograd/linear.lyr
# value ok (56, -56)
"$lyr" test //std/autograd:spec
```

[train.lyr](../../../tests/stdlib/autograd/train.lyr) uses positive targets and
`autograd.squared_error prediction target t` to compute the same loss in one
step. It reads the gradient, updates the weight with learning rate 1/32, calls
`autograd.clear t` and records the calculation again.
The first step takes the weight from 0 to 1.75.
After ten steps the `f32` weight rounds to 2.

## Tape

| Call | Result |
| --- | --- |
| `empty_in provider` | An empty tape using the caller's storage provider |
| `leaf rows cols data t` | A variable holding a copy of the `slice f32` |
| `scalar x t` | A leaf holding one `f32` |
| [`octets.leaf`](octets.lyr) `rows cols by data t` | A leaf holding each `u8` of a slice divided by a number |
| `shape x t` | The pair of row and column counts |
| `value x t`, `grad x t` | A borrowed `slice f32` in row order, with the shape of `x` |
| `backward loss t` | Seed a scalar loss with 1 and compute gradients |
| `pull y seed t` | Compute the gradient of the dot product of `y` and `seed` |
| `clear t` | Discard all steps, keeping the buffers for reuse |
| `write x data t` | Replace the items of a leaf before a [replay](#replay) |
| `octets.write x data t` | The same for a leaf from `octets.leaf` |
| `relabel y labels t` | Replace the classes of a cross entropy before a replay |

Record one operation at a time, passing the mutable tape last. A variable belongs
to the tape that returned it. A clear changes the generation, so an old handle
fails even after another leaf takes its slot. Two different tapes can have the
same slot and generation. Keep their handles separate. Use the functions above to
read the tape and finish using borrowed slices before changing it.

Both dimensions must be positive and their product must fit a `u32` and equal the
number of items. Incompatible shapes, stale or missing slots, invalid class indices
and wrong seed lengths fail with `bounds`. A rejected seed leaves previous gradients
intact. Storage refusal raises `oom` without publishing a partial step. The tape owns
the saved values, gradients and scratch space. Recording may grow them. The default
backward pass allocates nothing and needs no host services.

The tape keeps one gradient slot per visible scalar. Saved partial derivatives
occupy only the value buffer. `scale` stores its factor once, and `relu` and
`exp` get their slopes from their outputs. A new pull zeros only steps reached
by the preceding pull. The tape's `active` field holds the length of the prefix
through that root. Later steps cannot contribute, so reset skips them. A clear
sets the prefix length to zero and keeps the scratch buffer at its largest size.
Use `empty_in` to construct tapes. A step with 64 items or more starts at a multiple of
64 bytes in both buffers, since [the CPU takes half as long
again](../../../.x/bench/autograd.md#results-in-place) for other places. Up to 15 zeros
lie in front of it. Code that inspects a step directly must use `start` for values and
`adj` for gradients. Prefer `value` and `grad` to indexing these buffers.

## Operations and laws

Each successful pull replaces the previous gradients. It visits the recorded steps
in reverse order, adding each contribution to its input's gradient. Thus `mul x x`
with seed `g` gives `2gx`, including when `x` itself was computed. Unreachable steps
have zero gradient and their rules do not run. A fresh leaf has zero gradient.

| Call | Value | Contribution for output gradient G |
| --- | --- | --- |
| `add a b t` | A + B | G, G |
| `sub a b t` | A − B | G, −G |
| `mul a b t` | A × B elementwise | G × B, G × A |
| `divide a b t` | A / B elementwise | G / B, −G × (A / B) / B |
| `scale x by t` | X × by | G × by |
| `sum x t` | Sum of all entries | G at every entry |
| `squared_error x y t` | Sum of (X − Y)² over all entries | 2 G (X − Y), −2 G (X − Y) |
| `linear x w t` | X Wᵀ | G W, Gᵀ X |
| `through rule x t` | First member of `rule xᵢ` at each entry | G times the second member |
| `relu x t` | max(0, X) | G above zero, 0 elsewhere |
| `exp x t`, `log x t` | Exponential and natural logarithm | G × exp(X), G / X |
| `sigmoid x t` | S = 1 / (1 + exp(−X)) | G × S × (1 − S) |
| `silu x t` | X × S | G × (S + X × S × (1 − S)) |
| `softplus x t` | log(1 + exp(X)) | G × S |
| `cross_entropy scores labels t` | Mean negative log probability of the chosen class in each row | G × (softmax − one-hot labels) / rows |

For the first four operations B may have one row or as many rows as A. Its width
must divide the width of A. B repeats across the row, then down the rows if needed.
The gradient sums over all copies. In `linear`, X and W must have equal widths.
Each row of W produces one column of the output.

`squared_error` requires identical shapes. It records one scalar and recomputes
the differences in reverse, multiplying each by the seed before doubling.
Use separate `sub`, `mul` and `sum` calls when you need intermediate values
or gradients, or want to broadcast a target.

The formulas describe real derivatives at finite, differentiable inputs. Arithmetic
rounds to `f32` and can give infinities or NaNs. The
[activation rules](../linalg/activation.lyr) evaluate `exp`, sigmoid, SiLU and softplus
in `f64`. For inputs in [−80, 80] they use short series after range
reduction. Close to an `f32` rounding midpoint they retry with the full
[math](../math.md) functions. Arguments outside that interval also take
the full path. The [rounding test](../../../tests/stdlib/autograd/rounding.lyr)
compares both values and gradients with those formulas.

Cross entropy takes one zero-based `u32` label per row and subtracts the
largest score before exponentiation. When the target has the largest score,
`log1p` keeps [small losses and their gradients](../../../tests/stdlib/autograd/confident.lyr).
[The classifier](../../../tests/stdlib/autograd/classifier.lyr) checks a tie at
10,000. [The other examples](../../../tests/stdlib/autograd/transcript.txt) check
unequal scores, rejected labels and activation derivatives in both execution modes.
The CLI transcript runs them independently of the package suite.

## Replay

A training loop repeats one calculation on new data. Record it once, then let
`env.std.autograd.replay` repeat the forward and the backward pass on the same
tape. [replay.lyr](replay.lyr) turns the steps into one list of
[matrix commands](../linalg/README.md#commands), which a device runs as a whole.

| Call | Result |
| --- | --- |
| `replay.gradients loss t` | Evaluate the scalar loss again and compute all gradients below it |
| `replay.train loss weights rate t` | The same for the weights only, then subtract rate × gradient from each |
| `train_each_on device count loss weights rate feeds losses t` | The same as `train_on` for count steps, each with its own part of the feeds |
| `gradients_on device loss t`, `train_on device loss weights rate t` | The same on a chosen device |

```lyren full
let env.core.(
  array.(slice),
  effect.(fail, state),
  failure.(bounds, oom),
  mem.(alloc, mut),
  num.(f32, u32),
)
let env.std.(autograd, autograd.(tape, variable), autograd.replay, linalg.metal)

// X and loss come from one recording on t, and so do the weights.
let {pub} step :
  slice f32 -> slice u32 -> variable -> variable -> slice variable -> mut tape ->
    () / alloc, fail oom, fail bounds, state :=
  | batch labels x loss weights t -> (
    autograd.write   x    batch  t;
    autograd.relabel loss labels t;
    replay.train_on metal.run loss weights 0.1 t
  )
```

The plain calls use the portable CPU code. For Apple silicon pass
`accelerate.run` or `metal.run`, and see how to
[link them](../linalg/README.md#link-the-adapters).

Every replay waits for the device. To wait once for several steps, put their data on the
tape first and train with `train_each_on`. A `feed` says which leaf holds the items for
all steps, one step after another, and what they stand for: another leaf, or the classes
of a cross entropy, stored with `autograd.write_classes`. For a leaf from
`octets.leaf` store the bytes with `octets.write`, four in an item. Each step needs a
multiple of four. The leaf `losses` receives the loss of each step. The steps give the
same bits as one `train_on` for each. The
[benchmark](../../../.x/bench/autograd.md#several-steps-in-one-submission) shows what
that saves.

### Batches ahead

`env.std.autograd.ahead` sends the next batches while the device still trains on the
ones before, so that a GPU never waits for the program. It takes a
[stream](../linalg/README.md#streams), such as `metal.on_gpu`, and a `course` from
`ahead.empty_in`.

| Call | Result |
| --- | --- |
| `open device count loss weights rate feeds losses t c` | Prepare lists of up to count steps, with the inputs of `train_each_on`. False if the device is missing |
| `send device leaf items t c` | New items for a leaf that a feed reads from, or for its first part |
| `send_classes device leaf width labels t c` | The same for classes below width |
| `send_bytes device leaf data t c` | The same for bytes, which the device divides itself |
| `start device steps c` | Train for some steps on what was sent, without a wait |
| `receive device out c` | Wait for the oldest list and take the loss of each of its steps |
| `close device t c` | Wait for all lists and bring the values and gradients back |

Start two lists, then receive one before each further `send`. Between `open` and `close`
the device has the numbers of the tape, so `value` and `grad` fail with `bounds`. The
weights and losses have the same bits as after `train_each_on`. The
[example](../../examples/autograd/train.lyr) trains this way, and the
[benchmark](../../../.x/bench/autograd.md#batches-ahead) shows what it saves. Data that
is stored as bytes [takes less time](../../../.x/bench/autograd.md#batches-as-bytes) and a
quarter of the memory if it goes to the device as such.

### What a replay leaves

- After `train`, `value loss t` is the loss before the update. The gradients of
  the weights and of steps on the way to them are defined. Other leaves, such
  as the input data, hold zero. Leaving them out saves the largest product of
  many networks.
- The first contribution to a gradient overwrites it. Only later ones add.
- A weight must be a leaf. A step with a custom rule from `through` stops a
  replay of every later loss, since the tape keeps its results and not the
  function. Both fail with `bounds` before anything changes.
- A replay leaves the tape as a pull does, so `backward`, `grad` and further
  recording work as before.
- If the device fails, the gradients are undefined. Clear the tape and record again.
- Results round as in the [commands](../linalg/README.md#metal) of the device. On
  the CPU they can differ from a recording in the last bits of a repeated
  operand, because its copies are summed in another order.

The [suite](spec.lyr) compares a replay of all operations to a new recording.
[metal.lyr](../../../tests/compiler/darwin/autograd/metal.lyr) trains a network on the
GPU and on the CPU. The [benchmark](../../../.x/bench/autograd.md#training-on-the-gpu)
measures a training step. The [example](../../examples/autograd/README.md) trains
on MNIST and compares the speed and the losses with MLX and PyTorch.

## Product kernels

Forward evaluation uses beta 0 and the two backward products use beta 1 to
add to existing gradients. To supply a [kernel](../linalg/README.md#matrix-products),
pass it first to `linear_with` for recording and to `pull_with` or
`backward_with` for the reverse pass. It must implement the same products. A
failing custom kernel can leave partial gradients. Repeat the pull with a
working kernel before reading them. The [benchmark](../../../.x/bench/autograd.md)
gives the [performance KPIs](../../../.x/bench/autograd.md#performance-kpis) for a
full pass.

The interface follows the matrix convention of
[Blood's autograd](https://github.com/mizchi/blood_libs/tree/main/pkgs/autograd).
For forward derivatives of a scalar function see [dual numbers](../math.md#slopes).

### Apple Accelerate

On Apple silicon with the Xcode command line tools, import
`let env.std.(autograd, linalg.accelerate)`. Use
`autograd.linear_with accelerate.sgemm x w t` and
`autograd.backward_with accelerate.sgemm loss t` for a scalar loss, or
`autograd.pull_with accelerate.sgemm y seed t` for a matrix output.
These send the forward product and both gradient products to
`cblas_sgemm`. Existing `linear`, `backward` and `pull` calls stay portable.

Run the [example](../../../tests/compiler/darwin/autograd/accelerate.lyr) from the root
after `./x boot`. The seven checks cover availability, forward values,
both gradients, shared inputs, subranges and zero beta or inner dimension.

```sh
lyr=$(cat .work/boot-path)
LYREN_LD="$PWD/lyren/std/linalg/darwin/ld.sh" \
  "$lyr" exec --native tests/compiler/darwin/autograd/accelerate.lyr
# value ok (true, true, true, true, true, true, true)
```
