# Typed byte templates

This is a provisional, opt-in source filter for #336. Its syntax applies
only to the filter. The ordinary C0 grammar and language specification
stay unchanged.

The [page example](../../../tests/compiler/macros/page.lr) builds headings
and status labels. Here is a complete fragment.

~~~lr
let heading! :=
  | (title : bytes, level : u32) : bytes ->
    ("<h", level, ">", title, "</h", level, ">\n")

let intro :=
  | (_ : u32) -> heading!("Lyren", 2)
~~~

The filter emits this ordinary Lyren declaration.

~~~lr
let intro :=
  | (_ : u32) -> "<h2>Lyren</h2>\n"
~~~

## What the filter checks

* Put private templates first, followed by at least one ordinary declaration.
  Use one typed clause per template with a nonempty parameter list and
  explicit `bytes` result. The exclamation mark distinguishes both the
  declaration and the call. No identifier acquires a special spelling.
* Supply exactly one literal per parameter, in order. A quoted literal
  supplies bytes, an unsigned decimal supplies u32, and true or false
  supplies bool. Calls cannot evaluate expressions, read caller variables,
  nest or recurse. The body lists 1 to 64 quoted literals or parameters.
  Every body is checked, including unused templates.
* Each hole resolves to its declaration token. Separate templates can reuse
  a parameter spelling. A parameter cannot hide a template, global or
  constructor. Template names cannot double as ordinary bindings or bare
  references. The entry name main is unavailable to templates and parameters.
* Each call produces one quoted atom. Numbers use canonical decimal,
  Booleans use their Lyren spelling and byte values use Lyren escaping.
  Markup is literal. Callers are responsible for HTML or other target
  escaping. No generated binding, dispatch or concatenation survives.
  The resulting literal has the usual C0 allocation and stores.
* The filter discards the declaration prefix including comments before
  templates and whitespace after the final template. It preserves the rest
  of the source outside calls. C0 tokens distinguish comments and strings
  from calls. With no template declarations or bang tokens the filter
  returns the lexically valid input byte for byte, leaving ordinary semantic
  checks to the downstream compiler.

## Integration

Concatenate the [C0 core](../../bootstrap/c0/core/) in this order.

1. lexer.lr, image.lr, signatures.lr, expressions.lr
2. variants.lr, emit.lr, clauses.lr

Append these files in order, with LF between files.

1. [templates.lr](templates.lr) parses the prefix and resolves holes.
2. [render.lr](render.lr) writes a single escaped atom into staging storage.
3. [expand.lr](expand.lr) checks arguments and splices atoms at token boundaries.
4. [filter.lr](filter.lr) checks the staged unit and owns main.

Compile with the current C0 and lower as an ordinary native program.
No process imports are required. Feed a complete unit on stdin. On success
pass stdout to the usual check, compile or bind step. With templates present
the filter runs C0 declaration and body checks on the staged source first.
It also checks the entry signature when main is defined. Library fragments
may omit main. The filter never runs the supplied program.

On failure discard stdout as source. Recognized errors use the C0 diagnostic
line and exit 1. E60 means too many pieces and E61 means a template has
a visibility directive. Template errors use original byte offsets. Final
C0 errors refer to the expanded source. There is no source map yet. A trap
without a diagnostic is a tool failure. No source bytes are flushed before
the checks finish.

The lexer decodes strings in place. The filter keeps original spelling
in the unused instruction area until the second lex. The 949,000-byte
arena leaves 14,000 bytes for clause groups. A separate 32,768-byte
buffer bounds expanded source, including retained comments and escapes.
Overflow reports E1 at 32768. Original input keeps the C0 limit of 81,919
bytes. C0 token, name, depth and instruction limits still apply.

The filter currently mirrors the entry steps of C0 analyze to accept
an in-memory source. A shared checked-buffer entry would remove that
duplication. Keep the filter opt-in until the syntax, module boundary
and diagnostic locations have an owner decision.

## Native replay

The native suite builds the filter against the same core used for
bootstrap. It compares expanded and handwritten programs using the
third-generation compiler and lowerer.

For standalone replay, build the current process binder from the
same seven core files followed by process_entry.lr in
[the native backend](../backends/native/). Build the test runner from
the following concatenation.

1. lyren/compiler/backends/native/{process,host_process,report_process}.lr
2. lyren/cli/native/host.lr
3. tests/compiler/native/{run,elf}.lr
4. tests/compiler/macros/{rejections,limits,replay,standalone}.lr

Bind the runner and check the LRP4 tag and twenty little-endian import
indices preceding B0. Use the [Darwin process linker](../../cli/native_darwin.md)
or the Linux linker built from linux_x64.lr followed by linux_process.lr.

~~~text
replay DIR EXPAND C0 LOWER object|elf
~~~

Supply absolute paths to a fresh private directory and three native
executables. EXPAND is this filter, C0 compiles source to B0 and LOWER
consumes plain B0. Success is silent with status zero.

* In object mode the runner compares Darwin arm64 Mach-O objects and
  checks the header. Link DIR/page as an object with the usual arm64
  system linker and compare program stdout to tests/compiler/macros/page.txt.
* In elf mode use the ordinary Linux lowerer from linux_x64.lr and
  lower_entry.lr. The runner compares and inspects the ELFs, runs the
  expanded page on Linux x86-64 and compares stdout to the same fixture.

The [replay](../../../tests/compiler/macros/replay.lr) also checks exact
source, repeatability, a second pass, byte-for-byte B0 equality, all byte
values, overload selection, scope, type errors and resource boundaries.
