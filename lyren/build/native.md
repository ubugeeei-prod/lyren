# Standalone lyren for Linux x86-64 and Apple silicon

This single-file driver runs from a static ELF on Linux or a native
[Mach-O on Apple silicon](native_darwin.md) with an empty PATH. It
needs no Rust adapter, VM, adjacent tools, source tree or linker. It
accepts one [C0 source unit](../bootstrap/c0/core/) per process.

```
lyren check example.lyr
lyren build example.lyr > example && chmod 700 example
```

Check accepts fragments and never calls the user's main. Build requires a
`main` whose input and result are each `u32` or `()`. Both hosts write the same
Linux x86-64 executable as the
[direct compiler](../compiler/backends/native/#direct-source-to-elf-compiler).
Use a fresh output path. Redirection truncates an existing file before lyren
starts. Discard the output on any failure. Only run trusted programs.

| Exit | Meaning |
| --- | --- |
| 0 | Silent check or complete ELF on stdout |
| 1 | C0 rejection on stderr, or a runtime trap. Only exhausted fuel has a message |
| 2 | Wrong argument count or unknown command, with usage on stderr |
| 3 | Open failure with host errno, or a read/write error |

C0 reports a reason and zero-based byte offset. For example, `E11@36`
means a type mismatch at byte 36 and `E22` means a missing entry point.
See the [reason list](../bootstrap/c0/core/#output-and-diagnostics). The driver switches
to stdout only after successful compilation. Linux reads up to 128 bytes
per file syscall and writes one byte at a time. SIGPIPE can terminate the
Linux process. Darwin buffers 16 KiB in
each direction and treats a broken pipe as a write error.
Both may run five billion instructions.

## Build from the seed on Linux

Run these commands in order from the repository root in a fresh shell.
Follow the [native handoff](../compiler/standalone/#bootstrap-without-the-harness).
All subsequent compiler and linker invocations run native code.
The [binder input filter](native/bind_input.lyr) removes comments, spaces
that separate no two tokens and the indentation
[outside of blocks](native/README.md#prepare-the-source-units) from the
private driver unit to stay within C0's
122,879-byte limit. Save that unit for the second bind during replay.

```
set -e
work=$(mktemp -d)
seed=lyren/bootstrap/b0/native/linux0.static
core=lyren/bootstrap/c0/core
native=lyren/compiler/backends/native
cat "$native/linux_x64.lyr" "$native/lower_entry.lyr" > "$work/lower.lyr"
"$seed" < "$core/compiler.b0" > "$work/c0"
chmod 700 "$work/c0"
"$work/c0" < "$work/lower.lyr" > "$work/lower.b0"
cmp tests/bootstrap/lower.b0 "$work/lower.b0"
"$seed" < "$work/lower.b0" > "$work/lower"
chmod 700 "$work/lower"
sed '/^[[:space:]]*\/\//d' "$core"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr "$core/b0_entry.lyr" > "$work/core.lyr"
"$work/c0" < "$work/core.lyr" > "$work/rebuilt.b0"
cmp "$core/compiler.b0" "$work/rebuilt.b0"

sed '/^[[:space:]]*\/\//d' "$core"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr "$native/process_entry.lyr" > "$work/bind.lyr"
bash .x/join.sh "$native"/{process_table,linux_{x64,code,records,segments,threads,files,process}}.lyr | sed '/^[[:space:]]*\/\//d' > "$work/link.lyr"
cat "$core"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
  "$native"/{linux_x64,process}.lyr lyren/build/native.lyr > "$work/driver.lyr"
"$work/c0" < lyren/build/native/bind_input.lyr > "$work/trim.b0"
"$work/lower" < "$work/trim.b0" > "$work/trim"
chmod 700 "$work/trim"
"$work/trim" < "$work/driver.lyr" > "$work/lyren.lyr"
"$work/c0" < "$work/bind.lyr" > "$work/bind.b0"
"$work/c0" < "$work/link.lyr" > "$work/link.b0"
"$work/lower" < "$work/bind.b0" > "$work/bind"
"$work/lower" < "$work/link.b0" > "$work/link"
chmod 700 "$work/bind" "$work/link"
"$work/bind" < "$work/lyren.lyr" > "$work/lyren.link"
"$work/link" < "$work/lyren.link" > "$work/lyren"
chmod 700 "$work/lyren"
```

## Linux acceptance replay

Keep `work` from the build. Compare the two build tools against copies
built by lyren, then reproduce lyren itself. The input path contains a space
and check receives unrelated stdin. The probe exercises ordinary stdin
in a child program compiled by lyren.

```
lyren="$work/lyren"
readelf -lW "$lyren" > "$work/headers"
grep GNU_STACK "$work/headers"
if grep -E 'INTERP|DYNAMIC|RWE' "$work/headers"; then exit 1; fi
test "$(grep -c LOAD "$work/headers")" = 2
env -i PATH= "$lyren" build "$work/bind.lyr" > "$work/bind2"
env -i PATH= "$lyren" build "$work/link.lyr" > "$work/link2"
cmp "$work/bind" "$work/bind2"
cmp "$work/link" "$work/link2"
chmod 700 "$work/bind2" "$work/link2"
"$work/bind2" < "$work/lyren.lyr" > "$work/again.link"
"$work/link2" < "$work/again.link" > "$work/again"
cmp "$lyren" "$work/again"

cp lyren/compiler/examples/example.lyr "$work/a file.lyr"
env -i PATH= "$lyren" check "$work/a file.lyr" < "$lyren" > "$work/out" 2> "$work/err"
test ! -s "$work/out"
test ! -s "$work/err"
env -i PATH= "$lyren" build "$work/a file.lyr" > "$work/example" 2> "$work/err"
test ! -s "$work/err"
"$work/c0" < "$work/a file.lyr" > "$work/example.b0"
"$work/lower" < "$work/example.b0" > "$work/reference"
cmp "$work/reference" "$work/example"
"$lyren" build tests/bootstrap/probe.lyr > "$work/probe"
chmod 700 "$work/example" "$work/probe"
"$work/example" > "$work/out"
printf 'A\n' | cmp - "$work/out"
printf Z | "$work/probe" > "$work/out"
printf Z | cmp - "$work/out"
printf 'let id : u32 -> u32 := | x -> x' > "$work/fragment.lyr"
"$lyren" check "$work/fragment.lyr"
printf 'let main : u32 -> u32 := | _ -> write 256' > "$work/trap.lyr"
"$lyren" check "$work/trap.lyr"
```

Run the negative cases with `set -e` still active. Check the status even
when a command unexpectedly succeeds.

```
printf 'let main : u32 -> u32 := | _ -> false' > "$work/bad.lyr"
rc=0
"$lyren" build "$work/bad.lyr" > "$work/out" 2> "$work/err" || rc=$?
test "$rc" = 1
test ! -s "$work/out"
printf 'E11@37\n' | cmp - "$work/err"
rc=0
"$lyren" check "$work/bad.lyr" > "$work/out" 2> "$work/err" || rc=$?
test "$rc" = 1
test ! -s "$work/out"
printf 'E11@37\n' | cmp - "$work/err"
rc=0
"$lyren" build "$work/fragment.lyr" > "$work/out" 2> "$work/err" || rc=$?
test "$rc" = 1
test ! -s "$work/out"
grep '^E22@' "$work/err"
rc=0
"$lyren" checkx "$work/bad.lyr" > "$work/out" 2> "$work/err" || rc=$?
test "$rc" = 2
test ! -s "$work/out"
grep '^usage:' "$work/err"
rc=0
"$lyren" build > "$work/out" 2> "$work/err" || rc=$?
test "$rc" = 2
test ! -s "$work/out"
rc=0
"$lyren" check "$work/missing" > "$work/out" 2> "$work/err" || rc=$?
test "$rc" = 3
test ! -s "$work/out"
grep 'errno 2$' "$work/err"
rc=0
"$lyren" check "$work" > "$work/out" 2> "$work/err" || rc=$?
test "$rc" = 3
test ! -s "$work/out"
grep 'IO error' "$work/err"
rc=0
"$lyren" build "$work/a file.lyr" > /dev/full 2> "$work/err" || rc=$?
test "$rc" = 3
grep 'IO error' "$work/err"
rc=0
"$work/link" < "$work/example.b0" > "$work/out" || rc=$?
test "$rc" = 1
test ! -s "$work/out"
```

## Stream test double

Use the [Darwin replay](native_darwin.md) to exercise real argv,
descriptors and process status. The older stream fixture below is an
independent check of command dispatch.

With a native C0 and [Darwin lowerer](../compiler/backends/native/darwin_arm64.md),
use the same source concatenations. Compile bind and link with C0, lower
each B0 image to a Mach-O object and link each with the documented SDK
command. Run bind and link unchanged to produce the Linux ELF. Inspect
it with `objdump -p`. The ELF still requires Linux for execution.

For a local comparison, replace only `process.lyr` in the concatenation
with [native_stream.lyr](tests/native_stream.lyr) and build that tool for
Darwin as `$work/stream`. Use native Mac builds of C0 and the Linux
lowerer as `$work/c0` and `$work/lower`. The test double consumes one byte
per argument comparison and marks descriptor selections and explicit
exits on stdout.
It exercises the actual command branches, checker and emitter.

```
set -e
"$work/c0" < lyren/compiler/examples/tree.lyr > "$work/tree.b0"
"$work/lower" < "$work/tree.b0" > "$work/tree.elf"
printf '\002' > "$work/stderr"
printf '\002\001' > "$work/stdout"
printf '\003c\000' > "$work/check.in"
printf '\003bb\000' > "$work/build.in"
cat "$work/check.in" lyren/compiler/examples/tree.lyr | "$work/stream" > "$work/out"
cmp "$work/stderr" "$work/out"
cat "$work/build.in" lyren/compiler/examples/tree.lyr | "$work/stream" > "$work/out"
cat "$work/stdout" "$work/tree.elf" | cmp - "$work/out"
printf 'let main : u32 -> u32 := | _ -> false' > "$work/bad.lyr"
cat "$work/build.in" "$work/bad.lyr" > "$work/bad.in"
rc=0
"$work/stream" < "$work/bad.in" > "$work/out" || rc=$?
test "$rc" = 1
printf '\002E11@37\n' | cmp - "$work/out"
```

## Process boundary

[process.lyr](../compiler/backends/native/process.lyr) declares five trapping
stand-ins. [process_entry.lyr](../compiler/backends/native/process_entry.lyr)
uses the existing C0 analysis, checks each signature and keeps the five
functions and main live through tree shaking. The private link input
starts with `LRP1` and five relocated little-endian u32 indices in the
order shown in process.lyr, followed by normal executable B0. Bind and link are for
trusted tool sources. The table carries no type information.

[linux_process.lyr](../compiler/backends/native/linux_process.lyr) validates
the image, redirects the imports and stream operations in memory and
reuses the [compact
generator](../compiler/backends/native/README.md#compact-linux-programs).
Native routines run on the initial Linux stack, which holds argc and argv,
and find their operands on the stack of the program. The process opens one input read-only and relies on exit to close
it. LRP1 uses the 128-byte SysV red zone below the initial stack pointer
for input. Each successful open resets the cursor. Descriptor zero keeps
single-byte reads. LRP2 uses the machine stack for process operations and
keeps its original stream routines. A process without fuel writes a line
such as `lyren: Out of fuel after 20 billion steps` to stderr and exits 1.
Programs built by lyren retain normal stdin/stdout and receive no process imports.

For configurations, package resolution, caching and tasks, build the
[native workspace CLI](../../.x/checks.md). Its driver uses
LRP7 process bindings, stores records in a private seekable file and makes and
replaces files with [calls](../compiler/backends/native/file_process.lyr) of its own. LRP5
adds [workers](../compiler/backends/native/workers.md) on threads of their own.
The standalone driver here keeps C0 and the ELF emitter in one unit.
