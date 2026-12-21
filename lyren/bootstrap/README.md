# Self-hosting C0

On Apple silicon, [start from the MLIR seed](b0/mlir/darwin.md) to build
native C0 and the Mach-O backend without Rust or a previous lr.

On Linux x86-64 the checked-in images support two builds. Both compile
the subset of [S0 revision 7](../../spec/s0/) that C0 uses to write itself.

1. **Rebuild the compiler image.** The [B0 seed](b0/) interprets
   [compiler.b0](c0/core/compiler.b0). Feed it the [C0 core](c0/core/)
   and its B0 entry point. Use the output to compile the same sources
   again and compare both images with the original.
2. **Build standalone tools.** For the [native handoff](aot/), the seed
   first compiles the Linux backend from source using `compiler.b0`.
   It then runs this fresh backend image on itself. The resulting Linux executable
   lowers `compiler.b0` to native C0. Together they rebuild both images
   and produce `lyrenc` and `lyren-check`. The direct compiler then
   reproduces both executables from source.

The [MLIR interpreter](b0/mlir/) handles bounded B0 execution and byte I/O.
C0 reads source on stdin and writes an image on stdout. The [compiler
package](../compiler/) owns the other entry points and target backends.
The [bootstrap manifest](.config.lr) exposes only `//bootstrap:core` and
`//bootstrap:compiler`.

The [workspace CLI](../cli/#run-lr) still uses a Rust adapter and the
[shared B0 implementation](../compiler/b0/). Rust also builds the
[reference interpreter](../../tests/bootstrap/b0/) and [replay
harnesses](../../tests/compiler/). The [early hand translations](../../tests/bootstrap/c0/)
are test fixtures. Neither build above requires those fixtures or a Rust
toolchain when run directly.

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
| #24 | .x/audit.py, tests/{run.py,reference.py,literals.mjs} | Case identities, acceptance, diagnostics, malformed input and unsupported outcomes |
| #25 | tests/{build_model,compat}.py | Edits, cold and warm results, eviction and compatibility decisions |
| #26 | plectra/{bench,cli,core,session,test,examples/rpn}.mjs | Standalone checks, exact poly.wasm, cache traces and benchmark inputs |
| #27 | lyren/tooling/{document,test}.mjs | Incremental and fresh text, recovery, versions and formatting |
| #28 | .x/{check,replay}.sh | Full suite from two paths with different environments and failure propagation |
| #34 | docs/book/language-design.html | Offline navigation, anchors and searchable rule index without embedded scripts |

The starting inventory is five Python files, nine JavaScript modules and
two shell scripts, plus the book's embedded JavaScript. Count executable
content as well as extensions. Porting the seed to Lyren remains a goal
(#29). Publish the machine-level starting artifact, its provenance,
and a reconstruction from independently checked sources. A successful
self-build alone cannot vouch for that first artifact.
