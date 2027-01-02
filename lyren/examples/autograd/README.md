# Train an image classifier

[train.lyr](train.lyr) learns to name the images of MNIST or Fashion-MNIST with
[autograd](../../std/autograd/README.md), on the CPU or on an Apple GPU. The same
training in MLX and PyTorch shows how fast and how exact it is.

The network has 784 inputs, one hidden layer of 1,024 with `relu` and 10 classes,
with a bias in both layers. It descends the mean cross entropy of 128 images at a
time at a rate of 0.1, for 468 steps in an epoch. The last 96 images of each epoch
stay out.

| File | What it holds |
| --- | --- |
| [prepare.py](prepare.py) | Writes the images, the first weights and the order of the batches as plain bytes |
| [train.lyr](train.lyr) | Records the network once and replays it, while it reads the next batches |
| [compare.py](compare.py) | The same training with MLX or PyTorch, on the same files |

## Get the data

The repository holds no images. Download them from Hugging Face into `.work`, which
Git ignores, and do not commit them. Both sets have the MIT license, and the commands
name a fixed revision of each.

| Set | Images | Download |
| --- | --- | ---: |
| [MNIST](https://huggingface.co/datasets/ylecun/mnist) | Handwritten digits | 18 MB |
| [Fashion-MNIST](https://huggingface.co/datasets/zalando-datasets/fashion_mnist) | Clothes | 36 MB |

This needs Python 3.12. Run it at the root of the checkout:

```sh
work=$(mktemp -d .work/digits.XXXXXXXX)
python3.12 -m venv "$work/venv"
"$work/venv/bin/pip" install mlx==0.33.0 torch==2.16.0 numpy==2.6.0 \
  pyarrow==27.0.0 pillow==13.0.0
get() {  # get NAME REPOSITORY REVISION DIRECTORY
  mkdir "$work/$1"
  for part in train test; do
    curl -fsSL -o "$work/$1/$part.parquet" \
      "https://huggingface.co/datasets/$2/resolve/$3/$4/$part-00000-of-00001.parquet"
  done
  "$work/venv/bin/python" lyren/examples/autograd/prepare.py \
    "$work/$1/train.parquet" "$work/$1/test.parquet" "$work/$1/plain" 5
}
get mnist ylecun/mnist 77f3279092a1c1579b2250db8eafed0ad422088c mnist
get fashion zalando-datasets/fashion_mnist \
  531be5e2ccc9dba0c201ad3ae567a4f3d16ecdd2 fashion_mnist
```

The last argument of `prepare.py` is the number of epochs to draw an order for. A
longer training needs a larger one.

## Try it

This needs Apple silicon and the Xcode command line tools. Boot first, then go on in
the same shell:

```sh
LYREN_LD="$PWD/lyren/std/linalg/darwin/ld.sh" "$(cat .work/boot-path)" build \
  lyren/examples/autograd/train.lyr --out "$work/train"
"$work/train" metal "$work/mnist/plain" 5
"$work/venv/bin/python" lyren/examples/autograd/compare.py mlx "$work/mnist/plain" 5
```

Each line gives the epoch, the milliseconds of training, those of them spent on
reading batches, the mean loss and how many of the 10,000 test images are right.
The test is not part of the time. The other devices of `train` are `accelerate` and
`host`. The other programs of `compare.py` are `torch-mps`, `torch-cpu` and
`torch-f64`.

For Fashion-MNIST give `"$work/fashion/plain"` instead.

## Accuracy

All programs reach the same accuracy. These are the right answers among 10,000 after
five epochs, and how far the mean loss of an epoch is from the same training in
`f64`, relative to it. Three runs of a program gave the same answers.

| Program | MNIST | Loss, epoch 1 | Loss, epoch 5 | Fashion-MNIST | Loss, epoch 1 | Loss, epoch 5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Lyren, Metal | 9,578 | 1e-8 | 2e-5 | 8,568 | 2e-8 | 3e-5 |
| Lyren, Accelerate | 9,578 | 3e-8 | 2e-5 | 8,563 | 3e-8 | 1e-4 |
| MLX | 9,577 | 1e-7 | 2e-5 | 8,570 | 2e-5 | 2e-4 |
| PyTorch, MPS | 9,576 | 3e-9 | 5e-5 | 8,564 | 3e-5 | 1e-4 |
| PyTorch, CPU | 9,575 | 2e-8 | 9e-6 | 8,559 | 6e-6 | 2e-5 |
| PyTorch, CPU, `f64` | 9,577 | | | 8,570 | | |

Rounding moves the weights a little at each step, and later steps enlarge that. So
the distances grow with the epochs, and their order says little about a library.

## Speed

On the same GPU, Lyren takes 27% less time than MLX with 128 images in a batch and 4%
less with 1,024. On the CPU it takes 14% less time than PyTorch with 128 images and 10%
more with 1,024.

These are milliseconds for one epoch of Fashion-MNIST, as the median and [min, max] of
the epochs 2 to 5 in three runs. The programs ran one at a time in a rotating order on
2027-01-01, on an Apple M3 Pro with 18 GPU cores and macOS 26.7.5. Other work shared
the Mac.

| Program | 128 images in a batch | 1,024 images in a batch |
| --- | ---: | ---: |
| Lyren, Metal | 80 [80, 80] | 66 [65, 66] |
| MLX | 110 [109, 111] | 69 [68, 69] |
| PyTorch, MPS | 122 [121, 127] | 72 [71, 73] |
| Lyren, Accelerate | 277 [277, 279] | 225 [223, 233] |
| PyTorch, CPU | 321 [318, 324] | 204 [202, 209] |

For the second column set `batch` and `BATCH` to 1,024 in both programs and `trial` to
250. A larger test would leave the
[heap of 256 MiB](../../../.x/bench/autograd.md#training-on-the-gpu).

Lyren reads twelve batches while the GPU trains on the twelve before. The GPU did not
rest between two lists. Reading takes about 11 ms on the CPU at the same time, since it
only copies the [bytes](../../../.x/bench/autograd.md#batches-as-bytes) of the images and
the GPU divides them by 255. In eleven of the twelve steps the GPU also
[joins commands](../../../.x/bench/autograd.md#joined-commands) that belong together,
such as a product, its bias and relu.

On the CPU the products take about 60% of the time with 128 images in a batch and 70%
with 1,024. PyTorch uses Accelerate for them too. The other commands of Lyren run on one
core and [write most results in place](../../../.x/bench/autograd.md#results-in-place).
