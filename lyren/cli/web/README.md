# Link a Lyren browser client

`web-link` expands typed templates, discovers reachable Web IDL calls,
links the selected host hooks and checks the assembled source again.
It writes checked ASCII Lyren on stdout for C0. It never runs the client.

## Build the native driver

Concatenate the following paths relative to `lyren/` in order.

1. `compiler/backends/native/{process,host_process,report_process}.lr`
2. `cli/native/records.lr`
3. `cli/templates/stage.lr`
4. `cli/web/link.lr`

Use the [process binder and linker](../native_darwin.md) for your host.
Link the LRP4 image and install `web-link` in a private tool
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
`empty.lr` for this example. The fixture uses a native host that prints
one byte per setter call.

~~~text
/absolute/path/web-link empty.lr tests/compiler/web/idl/search.webidl
                        tests/compiler/web/idl/search_app.lr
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
source limit of 81,919 bytes. Template expansion has a 32,768-byte limit.

The driver inserts declarations between the prefix and client and
checks both passes against the same input snapshots. The second pass
keeps signatures for unused helpers. An unselected wrapper traps, so
the driver requires identical reachable names before returning source.
A host that introduces an extra wrapper call during linking fails this
check. Keep host adapters independent of the generated wrappers.

Errors go to stderr. A filter diagnostic names the stage and uses
offsets in its own input. Discard stdout on failure. Use the exact
successful output for [folding and Wasm emission](../../std/web/search_target.md).
This checks static call reachability. Handle lifetime, DOM availability
and browser exceptions remain responsibilities of the host adapter.
