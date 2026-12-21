# Self-hosting C0

On Apple silicon, [start from MLIR](b0/mlir/#apple-silicon) to build
native C0 and the Mach-O backend. On Linux x86-64 the checked-in
[static lowerer](b0/mlir/#first-boot-with-the-fixed-linux-seed)
translates [compiler.b0](c0/core/compiler.b0) into a native compiler.
That compiler reads Lyren from stdin and writes B0 records on stdout.

1. [Rebuild C0](c0/core/) twice and compare each image with the original.
2. Compile the Linux backend and use it to reproduce both executables.
3. [Build standalone tools](../compiler/standalone/) and reproduce
   `lyrenc` and `lyren-check` from source with the direct compiler.

The [bootstrap manifest](.config.lr) exposes `//bootstrap:core` and
`//bootstrap:compiler`. The [compiler package](../compiler/) owns the
other entry points and backends. The [workspace adapter](../cli/#run-lr)
and remaining Rust tests are separate from the native bootstrap.
The [early hand translations](../../tests/bootstrap/c0/) are fixtures.

## Longer-term goals

The [first compiler image](c0/core/#origin-of-the-starting-image) traces
back to a temporary Rust transcription. Byte equality demonstrates
repeatability. Independent reconstruction and review remain open.

The [planned stages](../../spec/toolchain.md) introduce modules, polymorphism
and borrowing in C1, effects and dependent checking in C2, then paths and
universes in C3. Each stage should build with its predecessor and meet the
[distribution contract](../../docs/contracts.md). Compare binaries, public
types and test results across successive generations under pinned inputs.

[Related work on compiler bootstrapping](https://rustc-dev-guide.rust-lang.org/building/bootstrapping/intro.html)

## Moving the toolchain to Lyren

Use Lyren for new language tools. Keep parsing, type checking, code
generation and build policy in Lyren.

Keep each original observation until its replacement reproduces it from a
fresh path. Record disagreements, unsupported cases and negative controls.
Remove the old implementation and its runtime dependency in the same change
that switches the last consumer.

| Work | Current files | Required comparison |
| --- | --- | --- |
| #24 | .x/audit.py, tests/{run.py,literals.mjs} | Case identities, acceptance, diagnostics, malformed input and unsupported outcomes |
| #26 | plectra/{bench,cli,core,session,test,examples/rpn}.mjs | Standalone checks, exact poly.wasm, cache traces and benchmark inputs |
| #27 | lyren/tooling/{document,test}.mjs | Incremental and fresh text, recovery, versions and formatting |
| #34 | docs/book/language-design.html | Offline navigation, anchors and searchable rule index without embedded scripts |

The [replay driver](../../.x/resources.lr) now owns the two working
directories, distinct environments, subprocess status and output checks
(#28). It still uses the existing Rust transport to launch processes.
The build, compatibility and finite models are already Lyren programs.

Track the remaining host dependencies in #233. This includes Rust in the
driver, editor, test harnesses and measurements, and executable code embedded
in documentation. The only source exceptions are the three small comparison
inputs in [tests/bench](../../tests/bench/). Keep their orchestration and
result checking in Lyren. MLIR belongs only in the initial seed. Retain
workflow metadata for the CI provider and keep its logic in Lyren.

Publish the machine-level starting artifact, its provenance and a
reconstruction from independently checked sources (#29). A successful
self-build alone cannot vouch for that first artifact.
