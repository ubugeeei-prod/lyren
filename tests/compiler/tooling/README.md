# Checking the tooling harness on Apple silicon

From the repository root, keep all generated files under `.work/`.
Use the [native Mac tools](../../../lyren/build/native_darwin.md#build-a-mac-program).

1. Assemble `unit.lr` by concatenating `process.lr` and `host_process.lr` from
   `lyren/compiler/backends/native/`, `lyren/build/native/host.lr`, `tests/compiler/core.lr`, then
   the files in [tooling_parts](../suites.lr) in order. Resolve each part
   relative to `tests/compiler/` and append `.lr`.
2. Compile the unit with `c0`, lower the B0 with `lower` and link with macOS
   `ld`. Also pass the same source to the [process binder](../native/README.md#build).
   Expect an LRP2 image with 15 imports. The full replay needs Linux x86-64.
   The plain Mac build leaves the host calls as traps.
3. Build [the width rule](../../../.x/lint/code_width.lr) separately.
   Feed this directory's `layout.lr` to it on stdin. Expect empty output.
   In a scratch copy, append a line with 88 spaces followed by `x`.
   Expect one L8 report at byte column 89 without a source directive.

The [width fixtures](../../tooling/README.md) belong to
[native/tooling.lr](../native/tooling.lr).
