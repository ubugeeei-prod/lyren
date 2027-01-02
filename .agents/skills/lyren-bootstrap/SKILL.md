---
name: lyren-bootstrap
description: Use for S0, C0, B0, seed updates, native backends, ABI lowering or self-hosting regressions in Lyren.
---

# Rebuild and audit the compiler

Start at the repository root. Follow [project instructions](../../../AGENTS.md).

Identify the failing layer from the [modules of C0](../../../lyren/bootstrap/c0/core/README.md),
[S0 grammar](../../../lyren/.x/spec/s0/) and [native replay](../../../tests/compiler/native/).
The checked-in compiler image consumes source. The Linux seed consumes a B0
image and emits an executable. Keep these artifacts distinct.

For an unchanged compiler on Linux x86-64 after boot, check the baseline.

```bash
(cd lyren/bootstrap/b0/native && sha256sum -c linux.sha256)
./x build
cmp .work/dev/bootstrap/compiler.b0 lyren/bootstrap/c0/core/compiler.b0
```

For an intentional compiler change, record the old hashes first. C0 is written in full
Lyren and compiles its [pinned S0](../../../lyren/bootstrap/pinned/README.md). Follow
[the core README](../../../lyren/bootstrap/c0/core/README.md#change-the-compiler). Build
in private storage. Preserve source order and the exact entry point. If new syntax cannot
bootstrap itself, use a reviewed bridge accepted by the previous stage.
Build the same final sources twice with successive generations. Compare
the two new images and run the example before updating tracked inputs.
Explain differences from the old image and update the affected checksum
only after verification. Keep the seed unchanged unless explicitly in scope.

For a trap inspect compiler, binder and linker output separately with
pipefail. Check C0's 135,167-byte limit on what [join.sh](../../../.x/join.sh)
writes. Watch token, arena and frame limits independently. Split units by
responsibility when needed.

Use the native job in [CI](../../../.github/workflows/check.yml) in a clean,
disposable checkout. Look up the suite in [suites.lyr](../../../tests/compiler/suites.lyr).
Check exit code, stderr, output bytes and retained image structure.
For ABI changes validate target conventions against [external boundaries](../../../lyren/.x/spec/35-abi.md).
Inspect link inputs as well as dynamic entries. A fixed point demonstrates
reproducibility only. Preserve failing seeds from [differential replay](../../../.github/workflows/differential.yml).
