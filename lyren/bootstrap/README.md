# Self-hosting C0

A checked-in lowerer translates [compiler.b0](c0/core/compiler.b0) into a
native compiler, which reads Lyren from stdin and writes B0 records on
stdout. On Linux x86-64 the lowerer is a
[static executable](b0/mlir/#first-boot-with-the-fixed-linux-seed). On
Apple silicon it is an [object](b0/native/) for the system linker. The
[MLIR recipe](b0/mlir/) builds both again, each from the sources of one
older revision. `./x boot` does not need it.

1. [Rebuild C0](c0/core/) twice and compare each image with the original.
2. Compile the Linux backend and use it to reproduce both executables.
3. [Build standalone tools](../compiler/standalone/) and reproduce
   `lyrenc` and `lyren-check` from source with the direct compiler.

The [bootstrap package](.config.lyr), a module of
[env.std.build](../std/build/), exposes `//bootstrap:core` and
`//bootstrap:compiler`. core brings all units of C0 in the order of the
compiler. A tool of another package depends on it and on each unit whose names
the tool uses. The [compiler package](../compiler/) owns the
other entry points and backends. The [workspace adapter](../build/#run-lyren)
is separate from the native bootstrap.
The [early hand translations](../../tests/bootstrap/c0/) are fixtures.

## Longer-term goals

The [first compiler image](c0/core/#origin-of-the-starting-image) traces
back to a temporary Rust transcription. Byte equality demonstrates
repeatability. Independent reconstruction and review remain open.

The [planned stages](../.x/spec/32-toolchain.md) introduce modules, polymorphism
and borrowing in C1, effects and dependent checking in C2, then paths and
universes in C3. Each stage should build with its predecessor and meet the
[distribution contract](../.x/spec/contracts.md). Compare binaries, public
types and test results across successive generations under pinned inputs.
The [native replay](../../tests/compiler/native/README.md#two-generations) does
this for the generation of the seed and the last one.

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
| #34 | lyren/.x/book/language-design.html | Offline navigation, anchors and searchable rule index without embedded scripts |

The [replay driver](../../.x/replay.lyr) owns the two working directories,
distinct environments, subprocess status and output checks (#28).
It launches processes through the [native host](../../.x/native_host.lyr).
The [corpus checks](../../.x/corpus.lyr) run the build, compatibility and
finite models as native Lyren programs.

Track the remaining host dependencies in #233. The compiler, driver,
editor and test harnesses are Lyren programs. Shell scripts still start the
boot and the tasks and draw their progress, and the workflows contain Bash.
The [language report](../../.x/languages.md) counts the source files of each
language. Three small comparison inputs stay in
[tests/bench](../../tests/bench/). Keep their orchestration and result
checking in Lyren. MLIR belongs only in the initial seed. Retain workflow
metadata for the CI provider and keep its logic in Lyren.

Publish the machine-level starting artifact, its provenance and a
reconstruction from independently checked sources (#29). A successful
self-build alone cannot vouch for that first artifact.
