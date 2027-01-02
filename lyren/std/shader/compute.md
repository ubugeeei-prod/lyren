# Dispatch a compute kernel

[compute.lyr](compute.lyr) is an S0 library for explicit compute plans.
The kernel functions are ordinary, checked Lyren exports. The plan selects
them and specifies how to read and write the arrays. A [Vulkan host](vulkan.c)
performs the dispatch. No GPU, SDK or driver is needed to build the shader.

See [grids](grid.md) for multiple results, coordinates and indirect reads.

See [cooperative kernels](teams.md) for workgroup operations and calls
from a running Lyren program.

## A vector and a scalar

Follow [Try it](../../../coda/spirv/README.md#try-it) through the build of the
tools. Continue in the same Bash session. Lower this source in [library
mode](../../coda/README.md) so the exports stay callable.

```bash
cat > "$D/functions.lyr" <<'LYREN'
let env.core.num.(u32)

let twice : u32 -> u32 :=
  | x -> x + x

let {pub} mix : u32 -> u32 -> u32 :=
  | x y -> match x with
    | 0 -> y
    | _ -> twice x + y

let {pub} square : u32 -> u32 :=
  | x -> x * x
LYREN
printf I | cat - "$D/functions.lyr" | "$tools/lsp_parse" > "$D/tree"
printf M | cat - "$D/tree" | "$tools/lsp_check" > "$D/marks"
printf C | cat - "$D/marks" "$D/tree" | "$tools/lsp_settle" | grep -x accepted
cat "$D/marks" "$D/tree" | "$tools/next_coda" | "$tools/coda_lower" | "$tools/coda_close" |
  "$tools/coda_finish" > "$D/functions.cw"
```

The [host plan](dispatch.lyr) names two stages and five elements.
The [shader package](.config.lyr) builds `dispatch` with the bootstrap
compiler and a dependency on `compute`. Keep the exported functions in
the library above. Running `dispatch` writes the request
`D4 5 eb + mix square` followed by a newline.

```lyren
let env.std.shader.compute.(kernel, each, broadcast, separate, four, dispatch)

let main :=
  | () -> (
    let k := kernel (["mix", "square"], [each, broadcast], separate, four);
    dispatch k 5
  )
```

Build that plan, send it to the compiler before the library and check the
shader following the 32-byte dispatch record.

```bash
case $(uname -sm) in
  'Linux x86_64')
    "$lyr" build //std/shader:dispatch --profile release
    cp .work/release/std+shader/dispatch "$D/dispatch" ;;
  'Darwin arm64')
    "$lyr" build //std/shader:dispatch --profile dev
    "$tools/darwin_arm64" < .work/dev/std+shader/dispatch.b0 > "$D/dispatch.o"
    cc "$D/dispatch.o" -o "$D/dispatch" ;;
esac
"$D/dispatch" > "$D/request"
cat "$D/request" "$D/functions.cw" | "$D/compile_spirv" > "$D/mix.gpu"
tail -c +33 "$D/mix.gpu" | spirv-val --target-env vulkan1.1 -
```

With the Vulkan headers, loader, `pkg-config` and a Vulkan 1.1 device, run
the optional host. Use only **trusted** kernels, dispatch records and inputs
for which the loops terminate. The host does not validate arbitrary SPIR-V.
On macOS use a loader with portability enumeration and a MoltenVK driver.
Select a driver with `VK_DRIVER_FILES` if necessary.

```bash
cc -std=c11 -O2 -Wall -Wextra -Werror $(pkg-config --cflags vulkan) \
  lyren/std/shader/vulkan.c $(pkg-config --libs vulkan) -o "$D/vulkan"
echo '0 1 2 3 4 10' | "$D/vulkan" "$D/mix.gpu" > "$D/out"
printf '%s\n' 100 144 196 256 324 | cmp - "$D/out"
```

The first five words supply x. The last word is y for every element. The
two stages evaluate `(2*x + 10)²` with no intermediate buffer. The zero
case returns y directly. The host reports the device on standard error.

### Decimal input and output

A single launch consumes decimal words from standard input before opening
the device. Only this reader uses the stream, so POSIX builds can skip
locking it for each byte. Other builds use `getchar`. Results are written
in batches of 512 words. The host copies two digits at a time from the
end of each number. Only the most significant pair can lose a leading
zero. Binary sessions keep their own framing.

Check a full batch of ten-digit words, the pairs 00 through 99 both
at the end of small numbers and after several pairs of zeros, and
a one-word tail. The final input has no newline. A negative input
maps to its unsigned bit pattern. An out-of-range word or an extra word
must fail before submission and produce no result.

```bash
"$D/coda_asm" < tests/compiler/coda/graph/modules/gpu_team.coda > "$D/ops.cw"
{ echo 'D1 1025 e + same'; cat "$D/ops.cw"; } |
  "$D/compile_spirv" > "$D/identity.gpu"
tail -c +33 "$D/identity.gpu" | spirv-val --target-env vulkan1.1 -
awk 'BEGIN {
  for (i = 0; i < 512; i++) print "-1"
  for (i = 0; i < 256; i++) print i
  for (i = 0; i < 256; i++) printf "1000000%03d\n", i
  printf "-2147483648"
}' > "$D/decimal.in"
awk 'BEGIN {
  for (i = 0; i < 512; i++) print "4294967295"
  for (i = 0; i < 256; i++) print i
  for (i = 0; i < 256; i++) printf "1000000%03d\n", i
  print "2147483648"
}' > "$D/decimal.out"
"$D/vulkan" "$D/identity.gpu" < "$D/decimal.in" | cmp - "$D/decimal.out"
for suffix in '0' ' 0'; do
  status=0
  { cat "$D/decimal.in"; printf '%s' "$suffix"; } |
    "$D/vulkan" "$D/identity.gpu" > "$D/out" || status=$?
  test "$status" = 2
  test ! -s "$D/out"
done
```

## A finite wait for one submission

For [#8196](https://github.com/lyren-lang/lyren/issues/8196), the
optional host accepts `--timeout-ms N FILE` for one LGP1 or LGP2 dispatch.
N is an unsigned decimal from 0 to 4294967295. Zero polls once. The
ordinary command and both session modes keep their original queue wait.
Tuning has multiple submissions and rejects this option.

The limit covers only `vkWaitForFences`. Setup, submission, scheduling and
process exit can take longer. A zero-sized dispatch submits nothing. For
a submitted dispatch, success permits readback and normal teardown.
A timeout exits **124** without printing results. Bad arguments exit 2
and a Vulkan failure exits 1.

A timeout does not cancel device work. Until completion is known the
fence, command buffer, mappings and their device must stay alive. This
one-shot process exits without reusing or destroying them on a timeout
or failed wait. Only the caller's original inputs and dispatch file remain
available for a fresh process. A device may still be busy or lost.
Continue to use only trusted terminating kernels.

### Replay on a software Vulkan driver

Select a Vulkan 1.1 software implementation such as SwiftShader with the
loader, check the device printed on stderr and continue from the host
build above. This finite loop adds odd numbers and subtracts even ones.
Pairing 16383 with 16382 down to 3 with 2, then adding 1, gives 8192.

```bash
"$D/coda_asm" < tests/compiler/coda/graph/modules/gpu_loops.coda > "$D/loops.cw"
{ echo 'D1 1 e + step'; cat "$D/loops.cw"; } | "$D/compile_spirv" > "$D/step.gpu"
{ echo '1000000 step 16383'; cat "$D/loops.cw"; } |
  "$D/evaluate" | grep -x 'return 8192'

run_step() {
  echo 16383 | "$D/vulkan" "$@" "$D/step.gpu" > "$D/step.out"
}
run_step
printf '8192\n' | cmp - "$D/step.out"
status=0
run_step --timeout-ms 0 || status=$?
case $status in
  124) test ! -s "$D/step.out" ;;
  0) printf '8192\n' | cmp - "$D/step.out"
     echo "Already complete, timeout unobserved" ;;
  *) exit "$status" ;;
esac
run_step --timeout-ms 5000
printf '8192\n' | cmp - "$D/step.out"
for bad in '' -1 +1 ' 0' 0s 4294967296; do
  status=0
  run_step --timeout-ms "$bad" || status=$?
  test "$status" = 2
  test ! -s "$D/step.out"
done
```

On Darwin arm64 with SwiftShader (LLVM 10.0.0) and separately on an
Apple M2 Max via MoltenVK, three polls each returned 124 with empty
stdout. Ordinary and 5000 ms runs returned 8192 on both. A 1 ms wait
completed on SwiftShader and timed out on the GPU. Timing can vary.
These runs used the installed loaders and local C declarations derived
from ash 0.38.0 bindings. The build above uses standard Vulkan headers.

The [fence test](../../../tests/compiler/coda/spirv/fence.c) also forces
success, timeout, submission failure and failure after submission.
It checks conversion of the largest duration and whether the fence
remains pending. Expect exit 0 and two diagnostics for simulated errors.

```bash
cc -std=c11 -O2 -Wall -Wextra -Werror -Wno-unused-function \
  $(pkg-config --cflags vulkan) tests/compiler/coda/spirv/fence.c \
  $(pkg-config --libs vulkan) -o "$D/fence"
"$D/fence"
```

## Floating-point inputs

Reuse the dispatch request and host from above. The first five words are
the bits of 0, 1, −1, 3 and a NaN. The last word broadcasts 1. Each lane
takes the mean of its two inputs, then squares the result.

```bash
cat > "$D/real.lyr" <<'LYREN'
let env.core.num.(f32)

let {pub} mix : f32 -> f32 -> f32 :=
  | x y -> (x + y) / 2.0

let {pub} square : f32 -> f32 :=
  | x -> x * x
LYREN
printf I | cat - "$D/real.lyr" | "$tools/lsp_parse" > "$D/tree"
printf M | cat - "$D/tree" | "$tools/lsp_check" > "$D/marks"
printf C | cat - "$D/marks" "$D/tree" | "$tools/lsp_settle" | grep -x accepted
cat "$D/marks" "$D/tree" | "$tools/next_coda" | "$tools/coda_lower" | "$tools/coda_close" |
  "$tools/coda_finish" > "$D/real.cw"
cat "$D/request" "$D/real.cw" | "$D/compile_spirv" > "$D/real.gpu"
tail -c +33 "$D/real.gpu" | spirv-val --target-env vulkan1.1 -
echo '0 1065353216 -1082130432 1077936128 2139095041 1065353216' |
  "$D/vulkan" "$D/real.gpu" > "$D/out"
printf '%s\n' 1048576000 1065353216 0 1082130432 2143289344 | cmp - "$D/out"
```

The outputs encode 0.25, 1, 0, 4 and the canonical NaN. Each arithmetic
operation has its own [binary32 rounding step](../../../coda/spirv/README.md#binary32-arithmetic),
including across fused stages.

## Operations

Import the constructors and operations from `env.std.shader.compute`.
A `kernel (stages, inputs, output, tile)` describes a plan. Each stage is
an export name. Inputs are `each`, `broadcast` or `reverse`. Output is
`separate` or `replace i` for the zero-based input binding i. Select `one`,
`two` or `four` rows of 64 elements per workgroup. See the [ABI and
restrictions](../../../coda/spirv/README.md#requests).

| Expression | Result |
| --- | --- |
| `valid_plan k` | Check the shape, name bytes and binding numbers without I/O |
| `analyze k` | Write a request for dependence and uniformity analysis |
| `shader k` | Write a request for the SPIR-V module alone |
| `dispatch k n` | Write a request for a launch record and its shader |

The three writers borrow their inputs and stream one line to standard output.
An invalid plan or count traps before writing the first byte. Check the exit
status of each program. The compiler checks export types, calls, control flow
and conflicting access against the module. It writes a diagnostic and exits
1 on refusal. The host reads decimal words in binding order, one for each
broadcast and n for every other input. At n = 0 it consumes no words and
skips execution. Floats use their bit patterns. Each output word is printed
unsigned on its own line. Malformed input returns 2, device errors return 1.

The host takes the first Vulkan device and requires host-visible coherent
storage buffers. It supports little-endian hosts, at most 1,048,576 elements
and 4 MiB of shader code. It maps one buffer per binding, up to four
arrays, and reads ordinary results directly from those mappings. A single
launch releases them on successful completion. For reuse across calls see
[GPU sessions](teams.md#alternating-kernels).
