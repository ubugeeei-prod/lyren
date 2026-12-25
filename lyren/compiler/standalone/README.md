# Standalone C0 tools for Linux x86-64

Run the commands below from `lyren/compiler/standalone`. The two files to
keep are `lyrenc` and `lyren-check`. Each is a static ELF that reads one
[C0 source unit](../../bootstrap/c0/core/) on stdin. They have no checkout, VM,
Rust, LLVM, assembler, linker or shared library dependency at run time.
The workspace CLI and editor are outside this milestone.

## Package with the workspace CLI

Use a packed workspace `lyren` from the current revision on PATH. The
[task](.config.lyr) builds the existing `//compiler:native` and
`//compiler:check` targets with the root Linux release profile. It
requires a fresh destination and does not invoke rustc. It works on
Apple silicon for cross-compilation. Run the outputs on Linux x86-64.

```
lyren run package_tools
```

The task exports the binaries to `.work/bin`. The separate fixed-point
replay remains in the test suite. To start without an existing workspace
CLI, follow [the seed sequence](#bootstrap-without-the-harness).

## Independent replay


The [native replay](../../../tests/compiler/native/) parses program headers
in Lyren. Child processes run with an empty environment. CI also runs the
rebuilt checker from an empty directory.
Native C0 must reproduce both starting images. The direct compiler must
then reproduce its own ELF and the checker's ELF byte for byte. The test
also checks a fragment, a type error, the example and [a byte stream
probe](../../../tests/bootstrap/probe.lyr) with both input and EOF.

## Use the exported tools

Set `work=.work` after `lyren run package_tools`, or keep `work` from the seed sequence.

```
PATH= "$work/bin/lyren-check" < ../examples/example.lyr
PATH= "$work/bin/lyrenc" < ../examples/example.lyr > "$work/example" &&
  chmod 700 "$work/example" &&
  PATH= "$work/example"
```

Checking succeeds silently, accepts complete declarations without
`main` and never runs them. Compilation requires a `main` whose input and
result are each `u32` or `()`.
The example prints A followed by LF. Both tools report recognized source
errors on stdout and exit 1. For example, the 37 bytes
`let main : u32 -> u32 := | _ -> false` produce `E11@37` and LF.
Discard all output after any failure. A trap can occur without a
diagnostic. Only execute results built from trusted sources.

## Bootstrap without the harness

The [fixed Linux seed](../../bootstrap/b0/native/#first-boot-on-linux) translates the C0 image
to a native compiler. That compiler builds the backend image. The same
seed translates it into the native backend.
Intermediate B0 records are data for the backend. The direct compiler
keeps them in its arena and emits ELF on stdout.

Run this sequence in a fresh shell from `lyren/compiler/standalone` on Linux x86-64.
Start with the shipped seed, `compiler.b0` and ordinary shell tools.
Compare the rebuilt compiler image with `compiler.b0` and the rebuilt
backend with the first native build. The last two checks compare
the native tools against the direct compiler's output.

```
set -e
work=$(mktemp -d)
native=../backends/native
{ cat "$native/linux_x64.lyr"; echo; cat "$native/lower_entry.lyr"; } \
  > "$work/lower.lyr"
seed=../../bootstrap/b0/native/linux0.static
"$seed" < ../../bootstrap/c0/core/compiler.b0 > "$work/c0"
chmod 700 "$work/c0"
"$work/c0" < "$work/lower.lyr" > "$work/seed-lower.b0"
"$seed" < "$work/seed-lower.b0" > "$work/lower"
chmod 700 "$work/lower"
join=../../../.x/join.sh core=../../bootstrap/c0/core
bash "$join" "$core"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses,b0_entry}.lyr > "$work/c0.lyr"
"$work/c0" < "$work/c0.lyr" > "$work/compiler.b0"
cmp ../../bootstrap/c0/core/compiler.b0 "$work/compiler.b0"
"$work/c0" < "$work/lower.lyr" > "$work/lower.b0"
cmp "$work/seed-lower.b0" "$work/lower.b0"
# The direct compiler is longer than the 122,879 bytes that C0 reads. The one
# with the wide limits builds it, and it has these limits to read itself.
bash "$join" "$core"/{layout_wide,lexer,modules,image,signatures,expressions,variants,emit,clauses,b0_entry}.lyr |
  "$work/c0" | "$work/lower" > "$work/c0_wide"
chmod 700 "$work/c0_wide"
bash "$join" "$core"/{layout_wide,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
  "$native"/{linux_x64,compile_entry}.lyr > "$work/lyrenc.lyr"
"$work/c0_wide" < "$work/lyrenc.lyr" > "$work/lyrenc.b0"
mkdir "$work/bin"
"$work/lower" < "$work/lyrenc.b0" > "$work/bin/lyrenc"
chmod 700 "$work/bin/lyrenc"
"$work/bin/lyrenc" < "$work/lyrenc.lyr" > "$work/rebuilt"
cmp "$work/bin/lyrenc" "$work/rebuilt"
bash "$join" "$core"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
  ../check_entry.lyr > "$work/check.lyr"
"$work/c0" < "$work/check.lyr" > "$work/check.b0"
"$work/lower" < "$work/check.b0" > "$work/bin/lyren-check"
chmod 700 "$work/bin/lyren-check"
"$work/bin/lyrenc" < "$work/check.lyr" > "$work/rebuilt-check"
cmp "$work/bin/lyren-check" "$work/rebuilt-check"
```

The [reference image](../../../tests/bootstrap/lower.b0) is a test fixture.
Packaging rebuilds it from Lyren source. The fixed-point test compares
the generated bytes with this fixture and with subsequent native stages.
See [the C0 image history](../../bootstrap/c0/core/#origin-of-the-starting-image).
