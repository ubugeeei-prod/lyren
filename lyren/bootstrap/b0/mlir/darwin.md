# Bootstrapping on Apple silicon

Start in `lyren/bootstrap/b0/mlir` on macOS with MLIR 17.0.6 on PATH
and the Apple command line tools. No Rust toolchain, previous Lyren
installation or prebuilt Mach-O is required. Use a fresh directory and
stop on any error.

## First seed

```
set -e
work=$(mktemp -d)
mlir-translate --mlir-to-llvmir vm.mlir -o "$work/vm.ll"
mlir-translate --mlir-to-llvmir darwin.mlir -o "$work/darwin.ll"
/usr/bin/clang -O2 -arch arm64 -Wno-override-module "$work/vm.ll" "$work/darwin.ll" -o "$work/seed"
```

With an existing lr, `lr run darwin_seed` creates the same tool in
`.work/seed`. The hosted entry in [darwin.mlir](darwin.mlir) accepts
one image path. It uses libSystem to read at most one byte beyond the
image limit. The [shared interpreter](vm.mlir) checks all records before
execution and allows five billion instructions. The seed returns 1 on
invalid arguments, image errors, traps and stream errors. A signal can
also terminate the process. Discard output after any failure.

## Native handoff

Only the first two invocations use the interpreter. The checked-in
compiler image compiles the Darwin backend. That backend lowers its own
image into an arm64 object. The system linker and SDK are still needed
to link Mach-O executables. All subsequent compilation and lowering use
the native Lyren tools.

```
core=../../c0/core
native=../../../compiler/backends/native
sdk=$(xcrun --sdk macosx --show-sdk-path)
"$work/seed" "$core/compiler.b0" < "$native/darwin_arm64.lr" > "$work/lower.b0"
"$work/seed" "$work/lower.b0" < "$work/lower.b0" > "$work/lower.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" -lSystem -o "$work/lower" "$work/lower.o"
"$work/lower" < "$core/compiler.b0" > "$work/compiler.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" -lSystem -o "$work/compiler" "$work/compiler.o"
```

## Reproduce both stages

```
{ cat "$core/compiler.lr"; echo; cat "$core/b0_entry.lr"; } > "$work/compiler.lr"
PATH= "$work/compiler" < "$work/compiler.lr" > "$work/rebuilt.b0"
cmp "$core/compiler.b0" "$work/rebuilt.b0"
PATH= "$work/compiler" < "$native/darwin_arm64.lr" > "$work/rebuilt-lower.b0"
cmp "$work/lower.b0" "$work/rebuilt-lower.b0"
PATH= "$work/lower" < "$work/rebuilt.b0" > "$work/rebuilt.o"
cmp "$work/compiler.o" "$work/rebuilt.o"
PATH= "$work/lower" < "$work/rebuilt-lower.b0" > "$work/repeated.o"
cmp "$work/lower.o" "$work/repeated.o"
```

The four comparisons cover the two images and both relocatable objects.
The linked programs may carry linker-specific metadata. This checks
reproducibility starting at the existing [compiler image](../../c0/core/).
Its independent reconstruction is still open.

## Positive and negative controls

```
"$work/compiler" < ../../../compiler/examples/example.lr > "$work/example.b0"
"$work/lower" < "$work/example.b0" > "$work/example.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" -lSystem -o "$work/example" "$work/example.o"
printf 'A\n' > "$work/expected"
PATH= "$work/example" > "$work/actual"
cmp "$work/expected" "$work/actual"
printf 'let main : u32 -> u32 = | _ -> false' > "$work/error.lr"
if "$work/seed" "$core/compiler.b0" < "$work/error.lr" > "$work/detail"; then exit 1; fi
printf 'E11@36\n' > "$work/expected"
cmp "$work/expected" "$work/detail"
printf 'LB0\001\000\000\000\000\000' > "$work/halt.b0"
"$work/seed" "$work/halt.b0" < /dev/null
dd if=/dev/zero bs=327676 count=1 >> "$work/halt.b0" 2>/dev/null
if "$work/seed" "$work/halt.b0" < /dev/null; then exit 1; fi
```

The last image has a valid first instruction and one byte beyond the
maximum. Silently truncating it would run Halt and falsely succeed.
Keep only `compiler` and `lower` for ordinary S0 development.
