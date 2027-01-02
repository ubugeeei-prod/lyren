# Isolate a B0 compiler with WASI

Use `lyr --b0-wasi WASMTIME MODULE [--lease-ms N] [--lease-store DIR] COMMAND`
to run each missing B0 compilation in a fresh WASI Preview 1 instance.
Each dispatch has a 120-second budget by default. Use `--lease-ms N` to
replace that budget. The timeout and file limits apply with or without a store.
As with the [native worker](distributed.md#delegate-a-b0-compilation),
the store requires a lease. Both executable paths must be absolute.
This option covers the compilation of prepared S0 units. Planning, linking,
tests, other commands and the existing reuse checks still run on the host.

## Try it

After `./x boot`, use Bash from the repository root. Set `WASMTIME` to
the absolute path of the trusted runtime binary if your shell uses a shim.
The driver starts it with an empty environment. Build the guest from the
same checkout as the driver. The wide C0 layout needs the Coda lowerer.

```bash
set -euo pipefail
lyr=$(cat .work/boot-path)
tools=$(dirname "$lyr")/workspace-tools
rt=${WASMTIME:-$(command -v wasmtime)}
trial=$(mktemp -d "$PWD/.work/wasi-b0.XXXXXXXX")
{
  printf F
  bash .x/join.sh lyren/bootstrap/c0/wide.files lyren/build/wasi_entry.lyr | \
    "$tools/c0_wide"
} | "$tools/lift" | "$tools/compile_wasi" > "$trial/worker.wasm"
"$lyr" --init-leases "$trial/store" "$trial/operator.key"
for name in writer reader; do
  cp -R lyren/build/tests/packages "$trial/$name"
  (cd "$trial/$name" && "$lyr" --b0-wasi "$rt" "$trial/worker.wasm" \
    --lease-ms 60000 --lease-store "$trial/store" \
    --build-trace "$trial/$name.jsonl" build //app:run)
done
grep worker.wasi "$trial/writer.jsonl"
grep lease.committed "$trial/writer.jsonl"
grep lease.replayed "$trial/reader.jsonl"
cmp "$trial/writer/.work/dev/app/run.b0" "$trial/reader/.work/dev/app/run.b0"
```

## Trust and wire format

Trust the runtime and compiler module. A dishonest compiler can still
return executable code. Keep the runtime path stable and protected. The
[driver](worker.lyr) captures the core module once, up to 16 MiB. For
each dispatch it passes those same bytes to the runtime on descriptor 3
and invokes `run -C cache=n -W fuel=60000000000 /dev/fd/3`.
No shell, user flags, directory
grants or environment entries are passed. Descriptor 3 is a host input
to Wasmtime. The [guest](wasi_entry.lyr) uses only stdin and stdout.
See [Wasmtime filesystem access](https://docs.wasmtime.dev/security.html#filesystem-access).

The [lift request](../../coda/lift/README.md) starts with `F` so the
guest uses Wasmtime fuel instead of Coda's smaller spend counter.
The runtime allows 60 billion units per dispatch. Fuel units differ
between engines. The [large input test](../../.x/lane_tests.lyr) checks
that the budget admits compilation of the dependent specializer.

The request key is the lowercase hex SHA-256 digest of ASCII
`lyren-b0-wasi-v1`, LF, the 64-byte local `c0_wide` identity, the
64-byte lowercase hex SHA-256 of the captured module and the prepared
unit. This separates native and guest lease records and distinguishes
different modules at one path. Normal product and checkpoint keys still
assume the guest implements the same compiler.

Stdin carries the [40-byte dispatch tag](leases.md#identify-one-dispatch),
the 64-byte request key and the unit. Even without a deadline, each call
gets a fresh tag. After compiling, the guest echoes the first 104 bytes
and writes the B0 image. Only a successful exit, exact echo, valid framing
and any required lease checks can admit it. This local protocol relies on
private streams for one instance. It does not authenticate a network peer.

Failure, a mismatched reply or expiry stops the build without invoking
native C0 as a retry. A stop also prevents publication.

## Runtime limits

The [driver](worker.lyr) starts the trusted `lyr-guard` sibling. The guard
closes descriptor 5 to ask for its limits. Only then does the driver sample
the same monotonic clock used for lease admission. If the budget has run
out, the driver closes the configuration pipe without writing. The guard
must read a full record on descriptor 4 before it can start Wasmtime.

The [Linux](native/tools/guard.lyr) and [Darwin](native/tools/darwin_guard.lyr)
launchers close descriptor 4, restore the default actions for SIGALRM and
SIGXFSZ and unblock both signals. They set a per-file limit. The process
that will execute the runtime arms a one-shot real timer before exec.
Without a lease store the guard runs the runtime directly.

* The [remaining time](lease.lyr) rounds up to whole milliseconds. The
  timer can interrupt a stalled runtime. The coordinator checks the original
  nanosecond deadline again after exit and after any staging. An alarm
  delivered late cannot authorize a late reply.
* Each of stdout and stderr has its own anonymous file. A maximum B0 has
  4 header bytes and 655,360 five-byte records. With the 104-byte ticket
  this allows 3,276,908 bytes per stream. The kernel file limit is one
  byte higher. That byte makes a short write detectable even if the
  runtime exits successfully. Reaching it or receiving SIGXFSZ produces
  `worker.oversize`. A guest failure always prevents installation.

The guard bounds the runtime under the assumption that it preserves the
timer and signal settings and runs the guest in-process. Fuel separately
limits guest computation. The launcher's own startup, signal delivery,
kernel waits, lock contention and cleanup can delay return to the caller.
This is no deadline for the whole build.

## Interrupt a running guest

With `--lease-store`, the driver opens the store directory separately on
descriptor 6 without holding a store lock. It withholds the configuration
if it already sees a stop. The guard restores the default SIGCHLD action
and forks once. The child closes 6 before starting Wasmtime. Only the
guard watches the directory. Neither process needs the controller key.

The guard is the sole waiter for its child. Only a zero result from a
nonblocking wait on the positive PID returned by fork permits a lookup
of `stopped`. On ENOENT the guard sleeps for 10 ms and retries the wait.
On a marker or any other lookup result it requests SIGKILL for that
child and waits to reap it before reporting `worker.interrupted`.
A completed wait or wait error cannot trigger a signal. Interrupted waits
retry. No PID comes from disk. The polling interval is no latency guarantee.

The [store lock](leases.md#stop-a-generation) still decides publication
and the stop reason. If the child exits before the guard sees the stop,
the driver can reject a complete reply without an interruption event.
This mechanism covers one direct runtime child on the local host. It
does not manage descendants or interrupt trusted native workers.

## Checks

The [native fixture](tests/lease_control.lyr) checks the exact argument list,
module descriptor, module replacement, stale replies and a failed exit
after complete output. It checks a delayed runtime, both streams over
budget and a successful exit at each side of the stderr boundary. It
also checks both stop reasons, a closed directory descriptor and the
distinction between a runtime exit of 126 and an actual interruption.
The [WASI suite](../../.x/lane_tests.lyr) builds
the real guest and compares its image with local C0. Its
[access probe](../../.x/wasi/worker_access.wat) opens a test file when
explicitly given the directory. Without that grant it sends a deliberately
wrong ticket. A trap or failed launch cannot pass as a denied open.
Replay the [dependent checks](leases.md#replay-the-checks) separately.
