# Check a unit with typed templates

Build this optional CLI in a private native tool directory. Pass one
complete ASCII unit on stdin. Always start it by its absolute path.

~~~text
/absolute/path/macro-check --check < tests/compiler/macros/page.lyr
/absolute/path/macro-check --check < tests/compiler/macros/overload.lyr
/absolute/path/macro-check --expand < tests/compiler/macros/page.lyr
/absolute/path/macro-check --expand < tests/compiler/macros/labels.lyr
~~~

Checking succeeds silently for S0 and dependent declarations. Use
`--expand` only for S0. It prints checked source that can go to C0.
Both modes report errors on stderr and exit nonzero.
Discard stdout on any failure. The driver never executes the input.

For example, the second call below begins at byte 85.

~~~lyren
let box! := | (x : bytes) : bytes -> ("[", x, "]")
let f := | (_ : u32) -> box!("x") box!("y")
~~~

The diagnostic starts with `E10@85 (template at byte 4)`. Check the
delimiter between the calls. Locations count from byte zero. The checker
often reports the next token or EOF, but an unknown name at the name. A
location inside generated code points to its call and includes the
definition offset. A copied location points directly to its original byte.
An expansion size error and the C0 instruction limit use byte zero because
neither identifies a source token.

In the label example, change `status!(ready)` to `status!(enabled)`.
The caller's `enabled` is an integer. The generated Boolean patterns
fail with E18, pointing to the call. Restore `ready` to use the Boolean
in the same scope.

If the input starts with `let f := | (_ : u32) -> row_2!("text")`,
the checker reports `E63@24 Unknown template 'row_2!'.` Include the
private declaration of `row_2!` before the first ordinary binding in
the unit. The message quotes names up to 64 bytes. It omits longer
names and never includes the argument text.

With no arguments, the checker uses the native editor filter convention.
It writes a single diagnostic line to stdout on rejection. Tool failures
can terminate without a diagnostic. The default workspace, language
server and compiler grammar remain unchanged.

## Build

Stage these native executables in the same trusted directory.

* Build `macro-filter` and `macro-origin` as described in
  [Typed templates for literals and labels](../../compiler/macros/).
* For `lyr-check`, join `lyren/compiler/check_entry.lyr` behind the same
  [files of C0](../../bootstrap/c0/core.files) and compile and lower that unit.
* For `--check`, signatures and editor diagnostics, build `macro-stage`
  like `macro-filter`, replacing its last file with
  [stage.lyr](../../compiler/macros/stage.lyr). Build `dependent-cli` from
  the [packaged CLI entry](../../compiler/dependent/executable.lyr).
  Prepend `dialect.lyr`, the [checker sources](../../compiler/dependent/)
  and `specialize.lyr`, in that order. The separate name distinguishes
  its request protocol from the standalone `specialize` tool below.

Join the following files, relative to `lyren/`, in this order. The join puts the
process imports of the first one in front, see [join.sh](../../../.x/join.sh).

1. `build/native/records.lyr`
2. `lsp/common.lyr`, `compiler/dependent/tokens.lyr` and `build/messages.lyr`
3. `build/templates/{stage,driver,diagnostic,program}.lyr`

Use the [process binder and linker](../native_darwin.md) for your host.
Expect LRP7. Name the executable `macro-check`. The driver trusts the
launcher's path and the fixed tools next to it. Keep them stable.

## How locations survive checking

The driver takes one bounded snapshot. For `--check` and signatures it
runs `macro-stage` before the dialect scanner. The C0 input limit of
135,167 bytes applies even to a plain dependent unit. The private stage
checks templates but cannot establish that their output is well typed.

In [overload.lyr](../../../tests/compiler/macros/overload.lyr) the literal
patterns belong to the template. After expansion only typed overloads
remain. The driver sends the same automatic request as `lyr check`.
The packaged checker selects the dependent grammar for those rows.
Change the type of `answer` to `bool` to see E38 at byte 202 with
`Expected bool, found u32.` The types come from the checked expansion.
Only the offset goes through the origin lookup.

The driver accepts a single diagnostic line of at most 4,096 bytes.
On a dependent rejection it stops before querying signatures or S0.
Only an explicit S reply delegates checking to S0.

On the S0 route the driver replays the same snapshot through
`macro-filter` to check a declared entry point. It checks the output
again with `lyr-check`. On rejection the driver queries the origin
tool with the original input and byte offset. The lookup replays
expansion without checking the result.
An identical rejection locates an input error. A successful lookup maps a
checker error. Unexpected replies fail the command.

## Inspect template signatures

Build `macro-facts` like `macro-filter`, replacing its entry file with
[facts.lyr](../../compiler/macros/facts.lyr).

~~~text
/absolute/path/macro-check --template-types < tests/compiler/macros/labels.lyr
~~~

The driver uses the editor dialect scanner, checks the complete expansion
and then asks for signatures from the original snapshot. The private
facts filter alone does not check the surrounding program. Each row has
three tab-separated fields followed by LF. They give the original byte
offset, the identifier without its bang and the template signature.

In this example `status` is declared at byte 4 and called at byte 249.
Both rows end in `(bool) -> bytes (template at byte 4)`. Only declarations
and calls produce rows. Comments, strings and ordinary bindings do not.
An accepted unit without templates produces no rows. The driver accepts
up to 135,167 bytes of facts. Discard stdout on failure.

## Emit a folded program

Use `--emit-b0` for a complete unit with a `u32 -> u32` entry point.
In addition to the check tools above, install the native C0 compiler
as `c0` and the [constant folder](../../compiler/opt/fold.lyr) as `fold`.
For the compiler, join the [files of C0](../../bootstrap/c0/core.files) and
[b0_entry.lyr](../../bootstrap/c0/b0_entry.lyr) with [join.sh](../../../.x/join.sh).

~~~text
/absolute/path/macro-check --emit-b0 < tests/compiler/macros/labels.lyr > labels.b0
~~~

Keep the binary output only on success. Lower it with the
[native or Wasm backend](../../compiler/). Running this example writes
`YN`. The [witness example](../../../tests/compiler/macros/witness.lyr)
works with the same command and runs silently.

The driver expands the templates and sends the executable request to
`dependent-cli`. An S reply sends the expansion directly to C0. For
a dependent unit the kernel rechecks evidence before specialization,
then C0 checks the generated main. A dependent failure stops the build.
This path does not prove general ownership or effect safety.

Both routes require an entry point. The fold pass validates the complete
[B0 image](../../bootstrap/b0/) before rewriting constants. The driver
keeps both images in private file records and checks the header and
unchanged instruction count before copying the result to stdout.
The 327,684-byte image limit is independent of the source limit.

## Specialize a dependent unit

The optional `--specialize` mode accepts one complete
[dependent unit](../../compiler/dependent/) with a `u32 -> u32` main.
Install [specialize](../../compiler/dependent/specialize.md) beside
the tools above with `specialize_main.lyr` as the final file.

~~~text
/absolute/path/macro-check --specialize < tests/compiler/macros/witness.lyr
~~~

The [example](../../../tests/compiler/macros/witness.lyr) uses a template
in a type and a value. The function takes a witness of `p 1` and returns
it at `p (1)`. After checking every declaration the specializer reduces
the call with a constant type family. The driver passes the result to
the ordinary S0 checker before publishing this program.

~~~lyren
let main : u32 -> u32 :=
  | x0 -> 1
~~~

Change just the first call to `index!(false)`. The witness of `p 1`
cannot supply `p (0)` for an arbitrary family. Expect E38 at the original
witness use and empty stdout. This check also applies to unused definitions.
The driver maps dependent diagnostics back through expansion. An error
from the final S0 check uses a position in the generated program and
carries the prefix `Specialized S0`.

This mode shares the C0 lexer with the template filter. Its token and
u32 literal limits also apply to universe numerals. Expanded units with
templates have a 32,768-byte limit. The dependent checker accepts no
byte strings, I/O or mutable storage. This path does not establish
general ownership or effect safety. The [native editor](../../lsp/native/)
can check dependent fragments with templates without specializing.

## Call a checked scalar function

Use `--function` when the caller supplies runtime inputs. Build a sibling
named `specialize-function` using the same dependent core and pass as
`specialize`. Replace only the entry with the existing
[function entry](../../compiler/dependent/tests/function_entry.lyr).
Both routes check all declarations after expansion. The
[kernel](../../compiler/dependent/kernel.lyr) rechecks the resulting normal
values before the specializer selects the root.

~~~text
/absolute/path/macro-check --function < tests/compiler/macros/lanes.lyr
~~~

In [lanes.lyr](../../../tests/compiler/macros/lanes.lyr), `lane!(true)`
selects the index 1. The two inputs to `select_lane` have types `p 0`
and `p 1`. Only the second input supplies the declared result for every
family `p`. Changing the call to `lane!(false)` leaves the body returning
the wrong witness. Expect E38 at that use of `second` and no output.

The original example specializes to this S0 declaration.

~~~lyren
let specialized : u32 -> u32 -> u32 :=
  | x0 x1 -> x1
~~~

Append the [two-byte caller](../../../tests/dependent/specialize/wrapper.lyr)
and compile the combined source with C0. With input `AB` it writes `B`.
The caller owns both reads and the write. Reserve `specialized` and the
generated parameter names when composing the source.

Use at least one scalar input and a scalar result (`u32` or `bool`).
The command checks the emitted function on its own. A remaining call
to an external operation fails that check with a location in the S0
declaration. The driver cannot check the purity of a later caller.
