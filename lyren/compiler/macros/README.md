# Typed templates for literals and labels

This is a provisional, opt-in source filter for #336. Its syntax applies
only to the filter. The ordinary C0 grammar and language specification
stay unchanged.

The [page example](../../../tests/compiler/macros/page.lyr) builds headings
and status labels. Here is a complete fragment.

~~~lyren
let heading! :=
  | (title : bytes, level : u32) : bytes ->
    ("<h", level, ">", title, "</h", level, ">\n")

let intro :=
  | (_ : u32) -> heading!("Lyren", 2)
~~~

The filter emits this ordinary Lyren declaration.

~~~lyren
let intro :=
  | (_ : u32) -> "<h2>Lyren</h2>\n"
~~~

## Select one scalar

The [selection example](../../../tests/compiler/macros/selection.lyr)
chooses a delay and a Boolean at expansion time. The complete program
prints `AB`. The following call produces the single atom `(10)`.

~~~lyren
let delay! :=
  | (slow : bool, rounds : u32) : u32 -> (
    match slow with
      | true  -> rounds
      | false -> 0
  )

let wait :=
  | (_ : u32) -> delay!(true, 010)
~~~

For a `u32` or `bool` result use a match with exactly one true arm and
one false arm, in either order. The test and each result must be a
literal or a parameter. Both arms must have the declared type, even if
one is never selected. The parentheses around the generated value
prevent it from joining a following identifier. Use the call where the
residual language admits a parenthesized atom.

## Choose a label at runtime

The [label example](../../../tests/compiler/macros/labels.lyr) prints
`YN`. A label takes one Boolean parameter and matches that parameter
against true and false, in either order. Both arms must be quoted bytes.

~~~lyren
let status! :=
  | (enabled : bool) : bytes -> (
    match enabled with
      | false -> "N"
      | true  -> "\x59"
  )

let message :=
  | (ready : bool) (enabled : u32) -> status!(ready)
~~~

Pass a Boolean literal or one name from the caller. The result is a
parenthesized match in the caller's scope. The unrelated integer
`enabled` cannot capture the argument. The generated test reads
`ready` once and introduces no binder. C0 checks its type at the use
site. Only the selected byte literal is evaluated. This form belongs
to the ordinary C0 path. The dependent checker does not accept bytes.

## Leave out the parentheses

As in S0, a match and a body of one piece need no parentheses. So a
template can stand in a [block](../../.x/spec/s0/blocks.md), as the
[block example](../../../tests/compiler/macros/steps.lyr) shows. Both
spellings expand to the same text. Only a list of pieces keeps its
parentheses. A call can be a step and can take several lines, as an
expansion keeps the column of every other line. The lexer of C0 reads
the columns, so a misplaced line is E65 at its first token in a template
too.

## What the filter checks

* Put private templates first, followed by at least one ordinary declaration.
  Use one typed clause per template with a nonempty parameter list and
  explicit result type. The exclamation mark distinguishes both the
  declaration and the call. No identifier acquires a special spelling.
* Except for a label test, supply one literal per parameter. A quoted literal
  supplies bytes, an unsigned decimal supplies u32, and true or false
  supplies bool. Calls cannot take arbitrary expressions, nest or recurse.
  A `bytes` body can be a label or a list of 1 to 64 quoted literals
  or parameters. Every body is checked, including unused templates.
* Each hole resolves to its declaration token. Separate templates can reuse
  a parameter spelling. A parameter cannot hide a template, global or
  constructor. Template names cannot double as ordinary bindings or bare
  references. The entry name main is unavailable to templates and parameters.
* Each ordinary literal call produces one atom. Numbers use canonical decimal,
  Booleans use their Lyren spelling and byte values use Lyren escaping.
  Markup is literal. Callers are responsible for HTML or other target
  escaping. No generated binding, dispatch or concatenation survives.
  A byte literal has the usual C0 allocation and stores.
* The filter discards the declaration prefix including comments before
  templates. It also discards the whitespace after the final template and
  each comment there that does not start at the margin. So a header for the
  [memory](../../.x/spec/s0/#memory) stands right after the templates, where
  the output starts. The filter preserves the rest of the source outside
  calls. C0 tokens distinguish comments and strings from calls. With no template declarations or bang tokens the filter
  returns the lexically valid input byte for byte, leaving ordinary semantic
  checks to the downstream compiler.

## Integration

Concatenate the [C0 core](../../bootstrap/c0/core/) in this order.

1. layout.lyr, lexer.lyr, modules.lyr, image.lyr, signatures.lyr, expressions.lyr
2. variants.lyr, emit.lyr, clauses.lyr

Append these files in order, with LF between files.

1. [templates.lyr](templates.lyr) parses the prefix and resolves holes.
2. [render.lyr](render.lyr) stages an escaped atom or parenthesized match.
3. [expand.lyr](expand.lyr) checks arguments and expands at token boundaries.
4. [filter.lyr](filter.lyr) checks the staged unit and owns main.

The unit exceeds the 122,879 source bytes that C0 reads, so run it through
[bind_input.lyr](../../build/native/bind_input.lyr), which drops comments
and needless spaces. Then compile with the current C0 and lower as an
ordinary native program.
No process imports are required. Feed a complete unit on stdin. On success
pass stdout to the usual check, compile or bind step. With templates present
the filter runs C0 declaration and body checks on the staged source first.
It also checks the entry signature when main is defined. Library fragments
may omit main. The filter never runs the supplied program.

On failure discard stdout as source. Recognized errors use the C0 diagnostic
line and exit 1. E60 means too many pieces and E61 means a template has
an explicit visibility scope. E63 points at the name in a call such as
`missing!(1)` when no private template declares it. This applies even
if the declaration prefix is empty. A bare bang and a late declaration
still use E19. Template errors use original byte offsets. Final
C0 errors refer to the expanded source. A trap
without a diagnostic is a tool failure. No source bytes are flushed before
the checks finish.

The lexer decodes strings in place. The filter keeps original spelling
in the unused instruction area until the second lex. The 949,000-byte
arena leaves 14,000 bytes for clause groups. A separate 32,768-byte
buffer bounds expanded source, including retained comments and escapes.
Overflow reports E1 at 32768. Original input keeps the C0 limit of 122,879
bytes. C0 token, name, depth and instruction limits still apply.

The filter currently mirrors the entry steps of C0 analyze to accept
an in-memory source. A shared checked-buffer entry would remove that
duplication. Keep the filter opt-in until the syntax, module boundary
and diagnostic locations have an owner decision.

## Find an expansion origin

For a byte position in expanded source, build a second native tool with
[origin.lyr](origin.lyr) in place of filter.lyr. Give it the decimal offset
on the first line, followed by the exact original input to the filter.
Count bytes from zero. End of file is a valid position.

~~~text
25
let m! := | (x : u32) : bytes -> (x)
let n! := | (y : bytes) : bytes -> (y, y, y, y)
let f := | (_ : u32) -> (m!(001), n!("abcd"))
~~~

Position 25 is the opening quote of `"1"`. The tool prints `110` and `4`
separated by a tab, then LF. These are the original byte offsets of the
call name and its template name. Both quotes and all generated bytes
between them share this origin. The same rule covers the parentheses
of a generated scalar. For copied text the only result is the
original byte offset. Position 28, the comma after the call, maps to 117.

The lookup replays the same expansion through the last call. It skips
residual type checking so it can locate a position even in a rejected
program. E62 marks a malformed query at the first invalid query byte,
or reports the supplied offset when it exceeds the expanded length.
Queries take one to five decimal digits followed by LF.

Use this tool only for positions known to refer to the expanded unit.
The filter diagnostic alone does not identify the phase. Expansion errors
already refer to the input and resource errors can use sentinel positions.
The ordinary CLI and editor do not yet request this translation. The
[opt-in checker](../../build/templates/) performs it automatically.

## Native replay

The native suite builds the filter against the same core used for
bootstrap. It compares expanded and handwritten programs using the
third-generation compiler and lowerer.

For standalone replay, build the current process binder from the
same core files followed by process_entry.lyr in
[the native backend](../backends/native/). Join the test runner with
[join.sh](../../../.x/join.sh) from these files. `run.lyr` brings the other
modules along that it imports.

1. lyren/compiler/backends/native/{process,host_process,report_process}.lyr
2. tests/compiler/native/run.lyr
3. tests/compiler/macros/{rejections,limits,replay,standalone}.lyr

Bind the runner and check the LRP4 tag and 21 little-endian import
indices preceding B0. Use the [Darwin process linker](../../build/native_darwin.md)
or the [Linux process linker](../backends/native/README.md#compact-linux-programs).

~~~text
replay DIR EXPAND C0 LOWER object|elf
~~~

Supply absolute paths to a fresh private directory and three native
executables. EXPAND is this filter, C0 compiles source to B0 and LOWER
consumes plain B0. Success is silent with status zero.

* In object mode the runner compares Darwin arm64 Mach-O objects and
  checks the header. Link DIR/page as an object with the usual arm64
  system linker and compare program stdout to tests/compiler/macros/page.txt.
* In elf mode use the ordinary Linux lowerer from linux_x64.lyr and
  lower_entry.lyr. The runner compares and inspects the ELFs, runs the
  expanded page on Linux x86-64 and compares stdout to the same fixture.

The [replay](../../../tests/compiler/macros/replay.lyr) also checks exact
source, repeatability, a second pass, byte-for-byte B0 equality, all byte
values, overload selection, scope, type errors and resource boundaries.
