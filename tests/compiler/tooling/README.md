# Checking the tooling harness on Apple silicon

From the repository root, keep all generated files under `.work/`.
Use the [native Mac tools](../../../lyren/cli/native_darwin.md#build-a-mac-program).

1. Assemble `unit.lr` by concatenating `process.lr` and `host_process.lr` from
   `lyren/compiler/backends/native/`, `lyren/cli/native/host.lr`, `tests/compiler/core.lr`, then
   the files in [tooling_parts](../suites.lr) in order. Resolve each part
   relative to `tests/compiler/` and append `.lr`.
2. Compile the unit with `c0`, lower the B0 with `lower` and link with macOS
   `ld`. Also pass the same source to the [process binder](../native/README.md#build).
   Expect an LRP2 image with 15 imports. The full replay needs Linux x86-64.
   The plain Mac build leaves the host calls as traps.
3. Build `lyren/tooling/lint.lr` separately with the same Mac tools. Feed
   this directory's `layout.lr` to it on stdin. Expect status 0 and empty
   output. In a scratch copy, append a new line with 88 spaces followed
   by `x`. Expect only `L6@N:89` and LF, where N is the new line number.
4. Remove the first line from that copy. Expect empty lint output again.
   This is why the harness checks the directive separately. To exercise
   that failure in full replay, remove the directive from the harness in
   a disposable source tree. Expect the path and the missing directive.

The [width fixtures](../../tooling/README.md) belong to
[native/tooling.lr](../native/tooling.lr).
