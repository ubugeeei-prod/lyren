# Link a Lyren browser client

For a Lyren client, [choose a poll host](poll.md#choose-a-host).
The [two-future example](promises.md) runs with generated JavaScript or
a custom TypeScript host.

`web-link` expands typed templates, discovers reachable Web IDL calls,
links the selected host hooks and checks the assembled source again.
By default it writes checked ASCII Lyren on stdout for C0. Pass
`--wasm` to emit a folded WebAssembly module. Neither mode runs the client.

## Build the native driver

Join the following paths, relative to `lyren/`, in this order. The join puts the
process imports of the first one in front, see [join.sh](../../../.x/join.sh).

1. `build/native/records.lyr`
2. `build/templates/stage.lyr`
3. `book/wasm.lyr`
4. `build/web/link.lyr`

Use the [process binder and linker](../native_darwin.md) for your host.
Link the LRP7 image and install `web-link` in a private tool
directory. Build these native filters beside it.

* [macro-filter](../../compiler/macros/) checks the templates.
* Follow the [Web IDL build instructions](../../std/web/idl.md) to build
  `web-idl-probe`, `web-idl-reach`, `web-idl-live` and `web-idl-client`
  from the corresponding entries. Use the same C0 core for the filter,
  reachability pass and compiler.

The driver trusts its absolute launch path and those fixed siblings.
Keep that directory and the input files stable during a build.

## Try a search client

Start at the repository root. Supply an empty regular file as
`empty.lyr` for this example. The fixture uses a native host that prints
one byte per setter call.

~~~text
/absolute/path/web-link empty.lyr tests/compiler/web/idl/search.webidl
                        tests/compiler/web/idl/search_app.lyr
~~~

Pass all three paths in one invocation. Compile the output with C0
and the native lowerer. The resulting program prints `vth`.

In a real build pass the following files in order.

1. The prefix contains private templates and any shared types and helpers.
2. The Web IDL file declares the complete projected interface.
3. The client contains the host hooks and application including `main`.
4. Optionally supply the reviewed **direct** bindings from an explicit
   selection. The driver requires an exact match with the minimal live
   surface before assembling the client.

Use the [document filter](../../std/doc/) on UTF-8 Lyren sources first.
The IDL limit is 16,384 bytes. Both assembled units must fit the C0
source limit of 135,167 bytes. Template expansion has a 32,768-byte limit.

The driver inserts declarations between the prefix and client and
checks both passes against the same input snapshots. The second pass
keeps signatures for unused helpers. An unselected wrapper traps, so
the driver requires identical reachable names before returning source.
A host that introduces an extra wrapper call during linking fails this
check. Keep host adapters independent of the generated wrappers.

Errors go to stderr. A filter diagnostic names the stage and uses
offsets in its own input. Discard stdout on failure.

## Emit WebAssembly

In the same directory install [macro-check](../templates/#emit-a-folded-program)
with its `--emit-b0` tools, and install the Coda tools as `coda-lift`
(`//coda/lift:lift`), `coda-optimize` (`//coda/graph:optimize`) and
`coda-compile` (`//coda/graph:compile`).

For the [rule search handler](../../std/web/search_target.md), pass
the assembled prefix and client with the reviewed direct bindings.

~~~text
/absolute/path/web-link --wasm base.lyr search.webidl client.lyr reviewed.lyr \
  > search.wasm
~~~

After both reachability checks, the driver sends the same S0 unit to
`macro-check --emit-b0`, lifts the folded image with `coda-lift`, runs
`coda-optimize` (`all`) and lowers the Coda module to Core WebAssembly
with `coda-compile`.
It checks the book module envelope, including byte I/O imports and the
`main` entry export, before writing up to 262,144 bytes. The engine still
validates instructions. Handle lifetime, DOM availability and browser
exceptions remain responsibilities of the host adapter.
