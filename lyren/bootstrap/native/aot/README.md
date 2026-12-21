# Standalone C0 tools for Linux x86-64

Run the commands below from `lyren/bootstrap/native/aot`. The two files to
keep are `lyrenc` and `lyren-check`. Each is a static ELF that reads one
[C0 source unit](../../c0/core/) on stdin. They have no checkout, VM,
Rust, LLVM, assembler, linker or shared library dependency at run time.
The workspace CLI and editor are outside this milestone.

## Build and verify from checkout

On Linux x86-64 with rustc and GNU readelf, choose a fresh destination.
The directory containing the temporary executables must allow execution.

```
work=$(mktemp -d)
rustc --edition=2021 --test -Cstrip=symbols ../replay.rs -o "$work/replay"
TMPDIR="$work" LYREN_AOT_OUT="$work/bin" "$work/replay" --exact standalone_aot --nocapture
```

With an existing `lr`, [the task manifest](.config.lr) also offers
`lr run package_tools` for a fresh `.work/bin`. Both routes run the same
test. Omit `LYREN_AOT_OUT` when running the test directly to verify
without exporting. The harness refuses to overwrite a destination.
Use the binaries only after the test passes.

The harness inspects program headers with readelf. It runs each native
stage in an empty directory with a cleared environment and empty PATH.
Native C0 must reproduce both starting images. The direct compiler must
then reproduce its own ELF and the checker's ELF byte for byte. The test
also checks a fragment, a type error, the example and [a byte stream
probe](probe.lr) with both input and EOF.

## Use the exported tools

```
PATH= "$work/bin/lyren-check" < ../../c0/core/example.lr
PATH= "$work/bin/lyrenc" < ../../c0/core/example.lr > "$work/example" &&
  chmod 700 "$work/example" &&
  PATH= "$work/example"
```

Checking succeeds silently, accepts complete declarations without
`main` and never runs them. Compilation requires `main : u32 -> u32`.
The example prints A followed by LF. Both tools report recognized source
errors on stdout and exit 1. For example, the 36 bytes
`let main : u32 -> u32 = | _ -> false` produce `E11@36` and LF.
Discard all output after any failure. A trap can occur without a
diagnostic. Only execute results built from trusted sources.

## Bootstrap without the harness

The [MLIR seed](../../b0/mlir/) runs once, interpreting the backend on
its own image to emit a native backend. That backend translates the
checked-in C0 image. All remaining compilation and lowering run natively.
Intermediate B0 records are data for the backend. The direct compiler
keeps them in its arena and emits ELF on stdout.

Use a private working directory and stop on the first failed command.

```
work=$(mktemp -d)
../../b0/b0-linux-x86_64 lower.b0 5000000000 < lower.b0 > "$work/lower"
chmod 700 "$work/lower"
"$work/lower" < ../../c0/core/compiler.b0 > "$work/c0"
chmod 700 "$work/c0"
cat ../linux_x64.lr ../lower_entry.lr > "$work/lower.lr"
"$work/c0" < "$work/lower.lr" > "$work/lower.b0"
cmp lower.b0 "$work/lower.b0"
cat ../../c0/core/compiler.lr ../linux_x64.lr ../compile_entry.lr > "$work/lyrenc.lr"
"$work/c0" < "$work/lyrenc.lr" > "$work/lyrenc.b0"
mkdir "$work/bin"
"$work/lower" < "$work/lyrenc.b0" > "$work/bin/lyrenc"
chmod 700 "$work/bin/lyrenc"
"$work/bin/lyrenc" < "$work/lyrenc.lr" > "$work/rebuilt"
cmp "$work/bin/lyrenc" "$work/rebuilt"
cat ../../c0/core/compiler.lr ../../c0/core/check_entry.lr > "$work/check.lr"
"$work/bin/lyrenc" < "$work/check.lr" > "$work/bin/lyren-check"
chmod 700 "$work/bin/lyren-check"
```

## Reconstruct the starting backend

`lower.b0` is the 15,864-byte C0 output for the existing
[backend](../linux_x64.lr) and [entry](../lower_entry.lr). To verify it
independently of the packaged tools, start with the shipped compiler
image and seed in a separate run.

```
work=$(mktemp -d)
cat ../linux_x64.lr ../lower_entry.lr > "$work/lower.lr"
../../b0/b0-linux-x86_64 ../../c0/core/compiler.b0 5000000000 < "$work/lower.lr" > "$work/lower.b0"
cmp lower.b0 "$work/lower.b0"
```

The existing `native_compiler_fixed_point` replay also checks this
comparison. Regenerate the image when backend changes affect its bytes.
Reproducibility still assumes the [starting compiler](../../c0/core/#origin-of-the-starting-image).
