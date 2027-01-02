# Wire v2 inputs for the WASI replay

The Linux [check job](../../.github/workflows/check.yml) runs
[wasi_tests.lyr](../wasi_tests.lyr) in a copy of the workspace.
The driver initializes a private Git index there. It uses intent-to-add
for the copied sources and the generated root configuration so that
`lyr run check` can lint tracked files before building the compiler.
The copy inherits the repository's ignore rules. Tool downloads and build
outputs stay outside the index. The manifest, native and linker cases and the
scaffolded sample live beside the copy because width lint walks the whole tree.
On Apple silicon, `./x precheck` runs the driver's `--workspace-only` mode and
checks both lint and code width in the copy when its inputs change.
[assemble_fixtures](../lane_tests.lyr) builds the packaged assembler and printer
there, assembles each input once and checks that the printer returns the exact
source. The compiler and optimizer read the resulting `.cw` files directly.

| Input | Independent observation in Wasmtime |
| --- | --- |
| [poly.coda](../../coda/examples/poly.coda) | The [caller](../../tests/compiler/coda/polynomial.lyr) checks x² + 2 for every signed 16-bit input. |
| `wrong.coda` | Replacing the product with a sum in a scratch copy must make that caller trap. |
| [isolated.coda](isolated.coda) | With the argument service present, a store at 65536 must still trap just beyond the one user page. |
| `full.coda` | [abreast](../../tests/compiler/coda/graph/modules/abreast.coda) with 65,536 pages instead of one: `clear(-4, 8, 1)` must return 2021960035 before and after `abreast`. The first word is at the end of memory and the next seven wrap to zero. |

[lane_tests.lyr](../lane_tests.lyr) also runs the [services of the
start](../../tests/compiler/coda/graph/modules/wasi_start.coda) in a command of Preview 1 and
in components of WASI 0.2 and 0.3. All have to read the same arguments and trap at the same
places.

[generated_copy.lyr](generated_copy.lyr) is a Full command. Run
`lyr check .x/wasi/generated_copy.lyr` from the repository root. The replay
checks for missing core imports on the parsed tree, then sends that same tree
directly to the generator. It binds and lifts the result for Preview 1 and
both component profiles. Copying through a hard link must return 22 and a
new file must receive the original bytes.

[command_tests.lyr](../command_tests.lyr) builds the programs of
[tests/compiler/wasm/commands](../../tests/compiler/wasm/commands) for Preview 1, as components and for the
host, and compares what they write and how they end. All four run
[numbered scopes](../../tests/compiler/wasm/commands/workers.lyr) and the operations in
[files.txt](../../tests/compiler/wasm/commands/files.txt) and
[copy.txt](../../tests/compiler/wasm/commands/copy.txt). The host and both component
profiles also run the [connection examples](../../lyren/build/wasm.md#connections).
The replay also bounds the sizes that
[wasm.md](../../lyren/build/wasm.md#sizes) states. The
[program](../../tests/compiler/coda/linux/bound/streams.lyr) that asks for slices of its
streams does there what [bound.txt](../../tests/compiler/coda/linux/bound.txt) says for Linux
and Windows, apart from the status of a component of WASI 0.2 and one number of an error.

[waiting_tests.lyr](../waiting_tests.lyr) composes
[slow.lyr](../../tests/compiler/wasm/commands/slow.lyr) with [slow_files_2.wat](slow_files_2.wat) and
[slow_files_3.wat](slow_files_3.wat). Each is a host of `wasi:filesystem` whose files are the
standard input, because Wasmtime 52 cannot read a pipe as a file. The shell writes nothing
into that pipe before the clock beside the read has gone on.

[asks.wat](asks.wat) joins two components of Lyren, one of which calls the other, and in
[waits.wat](waits.wat) one waits for two calls of the other at once. [reads.wat](reads.wat)
has streams between them.
[world_tests.lyr](../world_tests.lyr) builds worlds with `lyr build --world` and calls
their functions. [handled.lyr](../../tests/compiler/wasm/world/handled.lyr) answers the requests of
`wasmtime serve`. Its [client](../../tests/compiler/wasm/world/handled_client.lyr) compares 27 answers
with those of `http.talk` and then leaves four requests in the middle of a body while
sixty others have to come back. All bytes around the program have to be those of
[handler.wat](../../coda/component/glue/handler.wat) and
[handler_frame.wat](../../coda/component/glue/handler_frame.wat).

[copy_tests.lyr](../copy_tests.lyr) runs `copy.txt` again with
[a program](../../tests/compiler/wasm/commands/copies.lyr) that goes through the generator.
In `write empty : ok`, the space before the colon starts an empty argument.
Writing `-` there would put one byte in the file. Both programs check that copying
the empty file onto itself fails and copying it over a longer file leaves zero bytes.
Both also follow a link to a directory and check that the rejected copy leaves
the text in the target intact. A direct copy from that directory must leave
a missing target absent.

The module [marks](../../tests/compiler/coda/graph/modules/marks.coda) checks the hash of a
component alone. Two paths to one folder have to agree, and those of two folders must not.

[inputs.sha256](inputs.sha256) pins the canonical bytes from the **old** inputs.
At `e96853f79`, run `//coda/graph:convert` of that commit on the
polynomial example, its `mul` → `add` mutation, the module built by
`start_isolated_memory` and the entire `abreast` module with its memory raised
from 1 to 65536. Keep all the functions and data, even though only `clear` runs.
Compare each result with the assembled bytes and compare the two Wasm outputs
with `cmp` before updating a fixture. Use `compile_wasi` for the isolated store
and `compile` for the others. Check the optimized module separately by printing
and reassembling it byte for byte. Its code may change as the pass evolves.
