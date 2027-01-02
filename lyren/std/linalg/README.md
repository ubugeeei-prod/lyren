# Matrix commands on the CPU and the GPU

`env.std.linalg` computes on row-major `f32` matrices. It has kernels for one
matrix product, and lists of commands that a CPU or a GPU runs as a whole.
[Autograd](../autograd/README.md) records its calculations and replays them
as such lists.

| Module | Holds | Runs on |
| --- | --- | --- |
| [products](products.lyr) | The interface of a product kernel and the portable one | Everything |
| [lanes](lanes.lyr) | The same product with SIMD | Native Coda programs |
| [accelerate](accelerate.lyr) | The same product by Apple's BLAS | Apple silicon, [linked](#link-the-adapters) |
| [metal](metal.lyr) | Command lists on the GPU | Apple silicon, [linked](#link-the-adapters) |
| [commands](commands.lyr) | The commands, without a way to run them | Everything |
| [stream](stream.lyr) | Lists that go to a device while it still runs the one before | Everything |
| [host](host.lyr) | Command lists on the CPU with any product kernel | Everything |
| [spans](spans.lyr) | The loops of the host over whole slices, sixteen items at a time | Everything |
| [packed](packed.lyr) | Bytes, four in an item, and their quotients | Everything |
| [buffers](buffers.lyr) | Buffers that grow by zeros, and starts at multiples of 64 bytes | Everything |
| [activation](activation.lyr), [loss](loss.lyr) | Elementwise functions and softmax cross entropy with their slopes | Everything |

## Matrix products

[products.sgemm](products.lyr) computes `C = A B + beta C`. The product descriptor
gives the dimensions after transposition, A of shape m × k and B of shape k × n.
The kernel checks all three slice lengths before writing. With zero beta it ignores
the old contents of C.

The portable kernel selects strides once and accumulates two rows by four
columns at a time. One row uses four sums, and a single column can be computed
as a row of the transposed product. It preserves the order of the dot product
and rounds the multiplication and addition separately. The
[scalar comparison](../../../tests/stdlib/linalg/products.lyr) checks the
portable and SIMD kernels on 24,000 cases. These cover dimensions from 0 to
9, additional output widths from 14 to 23, all four transpose pairs and three
beta values.

A [proof](../proof/linear/README.md) about a model of these loops shows that they
give `A B + beta C` over exact numbers, and the same bits as three plain loops with
rounding. Change the model together with the loops.

In [lanes.sgemm](lanes.lyr) each lane accumulates one dot product in the same
order as the portable code. Four rows share a load of four weights, or sixteen
for contiguous data. The portable kernel covers short rows and columns.

[accelerate.sgemm](accelerate.lyr) checks the dimensions before calling C.
An empty dimension or a declined call takes the portable path. Accelerate may
use fused operations and a different reduction order, so allow for rounding.
There is no such kernel for the GPU. One submission for each product
[took longer](../../../.x/bench/autograd.md#training-on-the-gpu) than Accelerate.

## Commands

A [command](commands.lyr) reads and writes two buffers, called values and
grads. A `place` names a buffer and the first item in it. Start from
`blank code rows cols dst` and set the fields that the command uses. In the
table n is rows × cols, i counts the n items, and j is the item of a small
matrix of inner × width that lies under i when it repeats across and down.
Width divides cols, and inner is 1 or rows.

| Code | Result at dst |
| --- | --- |
| `skip` | Nothing |
| `fill` | real, n times |
| `multiply` | X Y with inner terms. `flip_x` and `flip_y` say that an operand is stored transposed |
| `zip op` | x[i] op y[j] for `plus`, `minus`, `times` and `over` |
| `scale` | real × x[i] |
| `gate` | x[i] where y[i] is above zero, x[i] × 0 elsewhere |
| `gather` | At each j, real × the sum of x[i] over its copies |
| `gather_times` | The same for x[i] × y[i] |
| `gather_over` | The same for x[i] × (y[i] / z[j]) |
| `residual` | 2 z[0] (x[i] − y[i]) |
| `relu`, `exp` | The function of x[i] |
| `bend curve` | The function of x[i], n items, then its slopes, n more |
| `sum`, `squared` | The sum of x[i], or of (x[i] − y[i])² |
| `classify` | The mean cross entropy of the rows of X, then its n partial derivatives. Y holds one class per row as the bits of a `u32` |
| `unpack` | Byte i of X over real. An item of X holds four bytes, the first in its lowest bits |

`add` adds the result to what dst holds, except for `classify`, which
refuses it. With `single`, x[0] stands for every x[i] of `zip`, `scale` and
`gate`. Commands take effect in the order of the list.

A `device` is a function that runs a list on the two buffers and may use a
third as scratch space. `host.run`, `host.run_with kernel`, `accelerate.run`
and `metal.run` are devices. They fail with `bounds` for an operand past the
end of its buffer or a class without a column.

### The host

The [host](host.lyr) writes results to dst at once where it can. Otherwise it computes
them in the scratch buffer and copies them.

- `scale`, and `relu`, `gate` and `zip` with whole rows of Y without `add`, go from the
  last item to the first. So they replace only items that they have read, unless an
  operand starts between the first result and the last. Such a command takes the scratch
  buffer.
- A product, or an `unpack` without `add`, copies the operands that lie in the buffer of
  the result if they have fewer items than it.
- `accelerate.run` needs no copy for a product. Lyren cannot lend two parts of one buffer
  at once if one of them changes, so [products.c](darwin/products.c) takes the whole
  buffer and the places in it. It declines an operand that overlaps the result.

`fill`, `scale`, `gate`, `relu`, and `zip` and `gather` with a row of Y for whole rows
take sixteen items at a time. `gather` adds four rows at once, in their order. The other
commands take one item. All ways give the same bits. The [measurements](../../../.x/bench/autograd.md#commands-on-the-cpu) give the
time of each command.

### Streams

A device waits for its list, so the GPU rests while the program prepares the next one.
A [stream](stream.lyr) takes that list early. It has six operations on a `session`:

| Operation | What it does |
| --- | --- |
| `open values grads s` | Take both buffers, which stay empty until `close`. False if the device is missing, and then they keep their items |
| `send at items s` | Put items among the values for the next list |
| `send_bytes at data s` | The same for bytes, four in an item, with zeros behind the last one |
| `start list at count s` | Run a list and keep count values from an index on, as this list leaves them |
| `receive out s` | Wait for the oldest list and take what it kept. The length of out is that count |
| `close values grads s` | Wait for all lists and give both buffers back |

The results are those of lists that run one after another. Two lists may be under way.
A third `start`, or something sent for it, fails with `bounds` until a `receive`. So do an index
past the end and a `receive` without a list. After `oom` the buffers stay in the session,
and what they hold is undefined.

`metal.on_gpu` is a stream, and `stream.at_once device` makes one of any device, which
then runs each list at `start`. [autograd.ahead](../autograd/README.md#batches-ahead)
trains with either.

### Another GPU

`commands.encode` writes a list as words, eleven per command. It is all that
the Metal adapter gets, so an adapter for another GPU can start from the same
words. The [host](host.lyr) gives the expected results. To check an adapter,
run the cases of [metal.lyr](../../../tests/compiler/darwin/linalg/metal.lyr) on it.

| Word | Holds |
| ---: | --- |
| 0 | The opcode, 0 to 22, with the numbers of `number` in [commands.lyr](commands.lyr) |
| 1–4 | rows, cols, inner, width |
| 5 | add 1, flip_x 2, flip_y 4, single 8, and 16, 32, 64, 128 if dst, x, y, z lie in grads |
| 6–9 | The first item of dst, x, y, z |
| 10 | The bits of real |

## Metal

`metal.run` estimates what the GPU saves for a list. A submission costs about
0.42 ms and each command 6 µs more, so short lists go to Accelerate. The
[measurements](../../../.x/bench/autograd.md#results-in-place) give these numbers.
Near the limit the choice can take 1.5 times as long as the other one. `metal.submit`
always asks the GPU first, and `metal.offer` says whether the GPU ran the list.

- The whole list becomes one command buffer. Dispatches run concurrently
  unless one touches what an earlier one wrote. Only then does the
  [adapter](darwin/metal.m) insert a barrier.
- The [product kernel](darwin/kernels.metal) gives a tile of up to 32 × 32 outputs
  to each threadgroup, which reads both operands in place. Up to eight SIMD groups
  share the terms if these are many or the tiles few. A tile past the edge moves
  back inside the matrix.
- The adapter [joins commands](darwin/commands.h) if nobody can see what lies between
  them, because a later command of the list writes over it. A product then adds a
  repeated row, applies `relu` or `gate`, or changes weights by `scale` with `add`.
  Readers of a copy, which is a `scale` by one, take the original. The results have the
  same bits.
- The GPU works on the pages of the two buffers without a copy. An import
  [may not keep an address](../../coda/README.md#native-calls), so every call maps
  the pages again. That took about 0.2 ms for 30 MB on an M3 Pro.
- `metal.on_gpu` copies both buffers at `open` and works on the copy, so it needs no
  address after a call. `send` copies its items to a buffer of their own, and the GPU
  moves them in front of the next list. A session that nobody closes keeps its memory
  until the program ends. A class without a column counts as the last one there, since
  the CPU cannot look at the copy while the GPU works.
- Metal declines a list before it starts if the GPU lacks SIMD group matrices
  (family 7, from the M1 on), if a result overlaps an operand of the same
  command, or if a class has no column when the list starts. The host then
  runs the list. It reads operands before it replaces them, so it can
  take an overlap, and it fails with `bounds` for the class.
- Threads of a program can share the GPU. One list runs at a time.
- If the GPU runs out of memory in the middle, the call fails with `oom`. The
  buffers may then hold a part of the results.
- `exp`, `log` and the curves round in `f32` on the GPU. The host computes them
  in `f64`. Metal may treat subnormal numbers as zero.

## Link the adapters

`accelerate` and `metal` need Apple silicon and the Xcode command line tools.
Name the [linker script](darwin/ld.sh) for the build of a program that imports
them. It compiles the adapters and links only the ones that the program calls.

```sh
lyr=$(cat .work/boot-path)
export LYREN_LD="$PWD/lyren/std/linalg/darwin/ld.sh"
"$lyr" exec --native tests/compiler/darwin/linalg/accelerate.lyr
# value ok (true, 0)
"$lyr" exec --native tests/compiler/darwin/linalg/metal.lyr
# value ok (true, 0)
"$lyr" exec --native tests/compiler/darwin/autograd/metal.lyr
# value ok (true, true)
"$lyr" test //std/linalg:spec
```

The first program compares Accelerate with the portable kernel on 3,456 products with
operands in all places. The second one compares the GPU with the host on 3,792 commands,
and on every byte over 255. It also runs 4,000 random lists as they are and once more so
that nothing can join, and wants equal bits. The third program trains a network on both.
For a Mac without a suitable GPU the last two print `false` in front. The Macs of CI have
none, so run them after a change to the adapter. To let Metal check the calls and the memory accesses of a
built program, set `MTL_DEBUG_LAYER=1` and `MTL_SHADER_VALIDATION=1`.

The [build cache](../../build/README.md) keys the linker by its path. After an
edit in `darwin`, use another path to the script, or the old adapter stays.

The adapters borrow the slices for the duration of a call. The C stack limit of
1 MiB including the frameworks is an assumption. The interpreter and other
targets cannot run these imports. [shim.c](darwin/shim.c) is copied unchanged from
[autograd_accelerate at ba6ffbd](https://github.com/mizchi/blood_libs/tree/ba6ffbd82acda5dba0d328756ebfcccfc034f61f/pkgs/autograd_accelerate)
under the [MIT license](darwin/LICENSE).
