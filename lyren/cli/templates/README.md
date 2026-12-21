# Check a unit with typed literal templates

Build this optional CLI in a private native tool directory. Pass one
complete ASCII unit on stdin. Always start it by its absolute path.

~~~text
/absolute/path/macro-check --check < tests/compiler/macros/page.lr
/absolute/path/macro-check --expand < tests/compiler/macros/page.lr
~~~

Checking succeeds silently. Expansion prints ordinary checked source
that can go to C0. Both modes report errors on stderr and exit nonzero.
Discard stdout on any failure. The driver never executes the input.

For example, the second call below begins at byte 85.

~~~lr
let box! := | (x : bytes) : bytes -> ("[", x, "]")
let f := | (_ : u32) -> box!("x") box!("y")
~~~

The diagnostic starts with `E10@85 (template at byte 4)`. Check the
delimiter between the calls. Locations count from byte zero. The checker
often reports the next token or EOF. A location inside a generated literal
points to its call and includes the definition offset. A copied location
points directly to its original byte. An expansion size error and the C0
instruction limit use byte zero because neither identifies a source token.

With no arguments, the checker uses the native editor filter convention.
It writes a single diagnostic line to stdout on rejection. Tool failures
can terminate without a diagnostic. The default workspace, language
server and compiler grammar remain unchanged.

## Build

Stage three ordinary native executables in the same trusted directory.

* Build `macro-filter` and `macro-origin` as described in
  [Typed literal templates](../../compiler/macros/).
* For `lyren-check`, append `lyren/compiler/check_entry.lr` to the same
  seven C0 source files and compile and lower that unit.

Concatenate the following files in order, relative to `lyren/`.

1. `compiler/backends/native/{process,host_process,report_process}.lr`
2. `cli/native/records.lr`
3. `lsp/common.lr` and `cli/messages.lr`
4. `cli/templates/driver.lr` and `cli/templates/diagnostic.lr`

Use the [process binder and linker](../native_darwin.md) for your host.
Expect LRP4. Name the executable `macro-check`. The driver trusts the
launcher's path and the fixed tools next to it. Keep them stable.

## How locations survive checking

The driver takes one bounded snapshot, expands it, then passes the result
to the ordinary declaration checker. Even template-free input must pass
that checker. On rejection it queries the origin tool with the same input
and byte offset. The lookup replays expansion without checking the result.
An identical rejection locates an input error. A successful lookup maps a
checker error. Unexpected replies fail the command.

This covers the literal template subset and C0 checks. The driver does
not establish dependent proofs, effect safety or ownership.
