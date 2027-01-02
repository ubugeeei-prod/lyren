# Self-hosting C0

A checked-in lowerer translates [compiler.b0](c0/core/compiler.b0) into a
native compiler, which reads Lyren from stdin and writes B0 records on
stdout. On Linux x86-64 the lowerer is a
[static executable](b0/native/#first-boot-on-linux). On Apple silicon it is an
[object](b0/native/) for the system linker. Each can be
[built again](b0/native/#where-the-seeds-come-from) from the sources of one
older revision.

1. [Rebuild C0](c0/core/) twice and compare each image with the original.
2. Compile the Linux backend and use it to reproduce both executables.
3. [Build standalone tools](../compiler/standalone/) and reproduce
   `lyrenc` and `lyr-check` from source with the direct compiler.

The [bootstrap package](.config.lyr), a module of
[env.std.build](../std/build/), exposes `//bootstrap:core` and
`//bootstrap:compiler`. core is the [host](c0/host.lyr) of C0 and brings its modules.
A tool of another package depends on it and on each [module](c0/core/) whose names
the tool uses. The [compiler package](../compiler/) owns the
other entry points and backends. The [workspace adapter](../build/#run-lyr)
is separate from the native bootstrap.
The [early hand translations](../../tests/bootstrap/c0/) are fixtures.

## Longer-term goals

The [first compiler image](c0/core/#origin-of-the-starting-image) traces
back to a temporary Rust transcription. Byte equality demonstrates
repeatability. An AI has [reviewed](../../tests/bootstrap/c0/README.md#review-of-the-three-images)
the small images translated by hand. No person has, and nobody has reconstructed the
compiler image from its sources by another way.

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
generation and build policy in Lyren. [C0](c0/core/) is written in full Lyren, and so
are parts of the tools that lower a module to S0. Both start from the
[S0 of their modules](pinned/README.md) in the tree, which those tools write again.

See [retiring S0](../.x/spec/32-toolchain.md#retiring-s0) for the comparisons
required at each switch and the clean builds with the successor seed.
A [full default](../build/commands.md#dialects) alone still leaves this repository's
explicit S0 workspace, the configuration evaluator and compiler tools.

Keep each original observation until its replacement reproduces it from a
fresh path. Record disagreements, unsupported cases and negative controls.
Remove the old implementation and its runtime dependency in the same change
that switches the last consumer.

The [replay driver](../../.x/replay.lyr) owns the two working directories,
distinct environments, subprocess status and output checks (#28).
It launches processes through the [native host](../../.x/native_host.lyr).
The [corpus checks](../../.x/corpus.lyr) run the build, compatibility and
finite models as native Lyren programs.

Track the remaining host dependencies in #233. The compiler, driver,
editor and test harnesses are Lyren programs. Shell scripts still start the
boot and the tasks and draw their progress, and the workflows contain Bash.
The [language report](../../.x/languages/README.md) counts the source files of each
language. Three small comparison inputs stay in
[tests/bench](../../tests/bench/). Keep their orchestration and result
checking in Lyren. Retain workflow
metadata for the CI provider and keep its logic in Lyren.

Publish the machine-level starting artifact, its provenance and a
reconstruction from independently checked sources (#29). A successful
self-build alone cannot vouch for that first artifact.

## Library dependencies

Compiler tools still written in S0 use these packages through
`env.deps.bootstrap`. For example, depend on `//bootstrap/text:find` to
import `env.deps.bootstrap.text.find`. A Lyren program imports the
[standard library](../std/modules.md) through `env.std`. Only those
public modules ship with the driver.

| Package | Use |
| --- | --- |
| [codec](codec/README.md) | Words in bytes, LEB128, Base64 and hexadecimal text, JSON, [tables](../std/encoding/csv/README.md), and [mail and forms](codec/mime/README.md) |
| [int](int/) | Integer arithmetic and decimal conversion |
| [io](io/README.md) | Exact transfers, a buffered writer, printing and reading |
| [traversal](traversal/README.md) | Traversals, their stages and sinks |
| [wire](wire/README.md) | Addresses of the Internet, URLs and [messages and cookies of HTTP](wire/http/README.md), without connections |
| [provenance](provenance/README.md) | Addresses, origins, loans and device mappings |
| [text](text/README.md) | UTF-8 validation, borrowed text, copying, finding and splitting, and [Unicode](text/unicode/README.md) |
