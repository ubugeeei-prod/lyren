# Checking the tooling harness on Apple silicon

From the repository root, keep all generated files under `.work/`.
Use the [native Mac tools](../../../lyren/build/native_darwin.md#build-a-mac-program).

1. Assemble `unit.lyr` with [join.sh](../../../.x/join.sh) from
   `tests/compiler/native/bootstrap.lyr`, whose imports come along, and the files
   in [tooling_parts](../suites.lyr) in order. Resolve each part relative to
   `tests/compiler/` and append `.lyr`.
2. Compile the unit with `c0`, lower the B0 with `lower` and link with macOS
   `ld`. Also pass the same source to the [process binder](../native/README.md#build).
   Expect an LRP7 image with 33 imports. The full replay needs Linux x86-64.
   The plain Mac build leaves the host calls as traps.
3. Run [the width rule](../../../.x/lint/core/code_width.lyr) with the workspace
   driver using `"$lyr" exec --native .x/lint/core/code_width.lyr`.
   Feed `layout.lyr`, a zero byte and this directory's file of that name to it
   on stdin. Expect only a zero byte. In a scratch copy, append a line with 88
   spaces followed by `x`. Expect one L8 report at byte column 89 before the
   zero byte, without a source directive.

The [width fixtures](../../tooling/README.md) belong to
[native/tooling.lyr](../native/tooling.lyr), except for `width-symbols` and
`width-markdown`, which the [workspace rule tests](../../../.x/lint/core/check_rules.lyr)
pass to the width rule. These tests also run the [order fixture](../../tooling/order.input)
and the large batches through the workspace driver on both Linux and macOS.
