# Native Coda checks

The Linux bootstrap job builds both release targets with the workspace
CLI, then checks the example and all 47 cases below. The expectations
use literal diagnostics, hand-encoded sections and the checked-in
polynomial. They share no instruction encoders with the compiler.
The same job runs the [session checks](../../../coda/native/session.md)
in session_bounds.lyr, session_capacity.lyr, session_limits.lyr and
session_probe.lyr. The lifecycle checks in session.lyr and
session_reuse.lyr follow the shared lifecycle_fixtures.lyr. The edit
checks in session_edits.lyr, session_shifts.lyr and session_bodies.lyr
follow edit_fixtures.lyr and edit_paths.lyr. session_moves.lyr follows
edit_fixtures.lyr alone.
It also replays the Wire inputs of these cases and the 94 verifier cases
through the session probe and compares each result with the compiler.

## Test sources

Start with the [compiler build](../../../coda/native/) and its private
directory D. Assemble these units from the repository root.

```
N=lyren/compiler/backends/native
V=tests/compiler/coda
Q=tests/compiler/coda-native
cat "$N"/{process,host_process}.lyr lyren/build/native/host.lyr \
  "$V"/{fixtures,limits,cases}.lyr "$Q/cases.lyr" > "$D/common.lyr"
cat "$D/common.lyr" "$V/probe_io.lyr" "$Q/probe.lyr" > "$D/checker.lyr"
cat "$D/common.lyr" tests/compiler/native/{run,elf}.lyr \
  "$Q/replay.lyr" > "$D/replay.lyr"
cat "$Q/polynomial.lyr" > "$D/polynomial.lyr"
cat coda/wire.lyr "$Q/stress.lyr" > "$D/stress.lyr"
```

Build checker, polynomial and stress as ordinary native units. Only
the Linux replay needs the process binder.

| Case | Expected behavior |
| --- | --- |
| 00 | Reordered, escaped, exact decimal input matches poly.wasm |
| 01 | Two arguments in reverse order and a zero-argument call |
| 02–03 | Hash collision, canonical exports and mutual recursion |
| 04 | Inline polynomial with three locals |
| 05–08 | Bad return, arity, duplicate export and invalid dead function |
| 09–20 | Existing malformed instruction and number diagnostics |
| 21–33 | Signed LEB boundaries, negative zero and exact exponents |
| 34–37 | Postfix polynomial, identity, leading zeros and subtraction |
| 38–44 | Stack, token and integer errors in postfix input |
| 45–46 | Renumbered calls after adding an export, earlier return value |

## Portable probe

For each two-digit ID, `Gnn` produces the input. Run rpn for 34 through
44 and unit otherwise. Require empty stderr. Supply `Cnn`, the decimal
exit code, LF and all stdout to the checker. For C00 alone, insert the
72 bytes of `coda/examples/poly.wasm` immediately after C00. Both
checker invocations must exit zero. A successful check is silent.

```
printf G01 | "$D/checker" > "$D/input"
"$D/unit" < "$D/input" > "$D/out" 2> "$D/err"
result=$?
test ! -s "$D/err"
printf 'C01%s\n' "$result" > "$D/transcript"
cat "$D/out" >> "$D/transcript"
"$D/checker" < "$D/transcript"
```

Also run the [94 Wire cases](../coda/) with the compiler. On success,
validate the module separately and give that verifier probe an empty
stdout field. On failure, pass the full diagnostic unchanged.

## Linux replay

Build the current binder and process linker as ordinary native units
from these sources. This runner uses exactly the LRP2 host imports.
Check the first four bytes before linking. No report imports are needed.

```
C=lyren/bootstrap/c0/core
sed '/^[[:space:]]*\/\//d' "$C"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
  "$N/process_entry.lyr" > "$D/bind.lyr"
cat "$N"/{process_table,linux_{x64,code,records,segments,process}}.lyr > "$D/link.lyr"
```

```
"$D/bind" < "$D/replay.lyr" > "$D/replay.lrp"
test "$(head -c 4 "$D/replay.lrp")" = LRP2
"$D/link" < "$D/replay.lrp" > "$D/replay"
chmod 700 "$D/replay"
```

On Linux x86-64 run `replay COMPILER RPN DIR` from the repository root,
with executable paths and a fresh private directory. The runner checks
the repository example and all 47 cases. Success is silent. Inspect
DIR/stdin, DIR/stdout and DIR/stderr after a failed generated case.

## Execute the generated Wasm

The [WASI runner](../../../.x/wasi_tests.lyr) builds both front ends in a
clean workspace. It validates their outputs with wasm-tools and runs the
caller on Wasmtime. The negative control compiles a different polynomial
and must trap at the comparison.

Set W to the local Wasmtime executable. The independent caller checks
every input from -32768 through 32767. Repeat the preload command with
rpn.wasm and with the module from case 45. A deliberately wrong result
must trap. For example, use `x x + 2 +` in place of `x x * 2 +`.

```
"$D/polynomial" > "$D/check.wasm"
"$W" run -C cache=n --preload "subject=$D/poly.wasm" --invoke check "$D/check.wasm"
"$W" run -C cache=n --invoke main "$D/poly.wasm" 65536
```

The last result is 2 after i32 wraparound. For case 01 invoke main
with 10 and 3 and expect -72. Case 03 is recursive without a base
case. Validate its bytes without calling it.

## Resource boundaries

With empty stdin, stress emits 10,000 exported functions, all 129
signatures, reversed exports and a forward call to index 9999.
Expect 157,592 bytes of Wasm and return value 41.

```
"$D/stress" < /dev/null > "$D/full.json"
"$D/unit" < "$D/full.json" > "$D/full.wasm"
"$W" run -C cache=n,parallel-compilation=n --invoke f0 "$D/full.wasm"
```

With P, stress emits 10,001 operands and 10,000 additions. Expect
20,002 for input 2. With N, the extra addition must fail with status 1
and exactly `P9@40004` followed by LF. No partial JSON may precede it.

```
printf P | "$D/stress" > "$D/large.rpn"
"$D/rpn" < "$D/large.rpn" > "$D/large.json"
"$D/unit" < "$D/large.json" > "$D/large.wasm"
"$W" run -C cache=n --invoke main "$D/large.wasm" 2
printf N | "$D/stress" | "$D/rpn"
```
