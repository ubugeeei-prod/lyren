# S0 playground

Check, lint, format or run one S0 program in an offline page. The page
embeds the real compiler pipeline and the repository's source tools as
WebAssembly and runs them in a worker.

| Module | Source | Role |
| --- | --- | --- |
| compiler | [compiler.b0](../bootstrap/c0/core/compiler.b0) itself | Check, and Run: S0 to B0 |
| backend | [wasm1.lyr](../compiler/backends/wasm/wasm1.lyr) | Run: B0 to a wasm1 module |
| locate | [locate.lyr](locate.lyr) | Place a rejection in the editor |
| inspect | [inspect.lyr](inspect.lyr) | Summarize the image and module that Run built |
| share | [share.lyr](share.lyr) | Encode and decode a shared address |
| lint | [steps.lyr](../compiler/steps.lyr) and [lint.lyr](../lint/lint.lyr) with the [modules](../std/README.md#modules) that they import | Lint: the source lint's L1 to L6 |
| format | [table.lyr](../fmt/table.lyr), [labels.lyr](../fmt/labels.lyr), [lines.lyr](../fmt/lines.lyr), [align.lyr](../fmt/align.lyr), [reordering.lyr](../fmt/reordering.lyr), [gaps.lyr](../fmt/spacing/gaps.lyr), [imports.lyr](../fmt/spacing/imports.lyr), [steps.lyr](../compiler/steps.lyr), [tokens.lyr](../fmt/tokens.lyr), [groups.lyr](../fmt/groups.lyr), [blocks.lyr](../fmt/blocks.lyr) and [fmt.lyr](../fmt/fmt.lyr) with the [modules](../std/README.md#modules) that they import | Format: the S0 formatter |

Each module is a B0 image lowered by the wasm1 backend. Run passes the
program to the compiler, the image to the backend and standard input to
the resulting module. Nothing reaches the network and no program runs
until you choose Run. There is no sample table and no interpreter.

## Supported dialect

The page accepts what C0 accepts: [S0 revision 7](../.x/spec/s0/)
with ASCII source, u32, bool, bytes and `()`, products, lists, nominal
sums and wrappers, typed clauses, matches with guards and sequences. Run
needs a `main` whose input and result are each `u32` or `()`, and any other
`main` is E46. Check also accepts declarations without `main`: C0 looks for
it after it checked everything else, so a program whose only error is E22 is
a valid fragment. This is not the full Lyren language. Modules, the standard
library, dependent types and proofs are unavailable.

## Build the page

On Linux x86-64, run these commands from the repository root. Stop at
the first failure and keep `playground.html` only on success.

```sh
set -eo pipefail
work=$(mktemp -d)
seed=lyren/bootstrap/b0/native/linux0.static
core=lyren/bootstrap/c0/core
wasm=lyren/compiler/backends/wasm
page=lyren/playground
"$seed" < "$core/compiler.b0" > "$work/c0"
chmod 700 "$work/c0"
bash .x/join.sh "$wasm/wasm1.lyr" > "$work/backend.lyr"
"$work/c0" < "$work/backend.lyr" > "$work/backend.b0"
"$seed" < "$work/backend.b0" > "$work/wasm1"
chmod 700 "$work/wasm1"
"$work/wasm1" < "$core/compiler.b0" > "$work/compiler.wasm"
"$work/wasm1" < "$work/backend.b0" > "$work/backend.wasm"
for f in "$page"/{locate,inspect,share}.lyr lyren/lint/lint.lyr
do
  name=$(basename "$f" .lyr)
  bash .x/join.sh "$f" | "$work/c0" > "$work/$name.b0"
  "$work/wasm1" < "$work/$name.b0" > "$work/$name.wasm"
done
bash .x/join.sh lyren/fmt/{table,align,fmt}.lyr |
  "$work/c0" > "$work/format.b0"
"$work/wasm1" < "$work/format.b0" > "$work/format.wasm"
for f in codes worker_main scripts page
do
  bash .x/join.sh "$page/$f.lyr" | "$work/c0" | "$seed" > "$work/$f"
  chmod 700 "$work/$f"
done
"$work/codes" > "$work/codes.txt"
"$work/worker_main" > "$work/worker.html"
"$work/scripts" > "$work/script.html"
for f in "$work"/{compiler,backend,locate,inspect,share,lint,format}.wasm \
  "$work"/{codes.txt,worker.html,script.html} \
  "$page"/examples/{uppercase,count,frames,clauses,identifiers,postfix}.lyr \
  lyren/compiler/examples/{tree,example}.lyr "$page/examples/unknown.lyr"
do wc -c < "$f" | tr -d ' '; cat "$f"; done > "$work/frames"
"$work/page" < "$work/frames" > "$work/playground.html"
```

The formatter has more source than C0 reads, so its comment lines go first.

On Apple silicon use the native C0 and lowerer from the
[Darwin guide](../build/native_darwin.md#build-a-mac-program). Lower
each B0 program to an object and link it with `/usr/bin/ld` instead of
running the seed on it.

The generator reads the compiler, backend, locate, inspect,
share, lint and format modules, the code table that
[codes.lyr](codes.lyr) prints, the worker script that
[worker_main.lyr](worker_main.lyr) writes, the page script that
[scripts.lyr](scripts.lyr) writes, then one program per example in the
order of [catalog.lyr](menu/catalog.lyr). A frame is a decimal byte
count, LF and exactly that many bytes. The generator checks every frame
before it writes the first byte of HTML. The modules take about 1 MB, so it
asks for 2 MiB of memory. Each program must be UTF-8 and at most 81,919
bytes. Each module must pass the Core WebAssembly envelope that the
[book packager](../book/wasm.lyr) checks: optional byte I/O imports, one
nullary `main` or `run` export and optional fixed memory. The engine still
validates instructions.
Each table row is E or L with one or two digits, TAB, a title, TAB, a
hint and LF, in printable ASCII. Each script must be ASCII and start and
end as its unit writes it. A malformed or missing frame or a trailing
byte exits with status 1 and no output.

The page and its two scripts are separate units because C0 compiles
every literal byte to about five instructions and a unit has at most
47,872 of them. The script units write only fixed
text, so they use the small writer in [emit.lyr](emit.lyr) instead of the
document library.

## Programs of Lyren

The [Playground of the site](../../site/README.md#implementation) runs Lyren
with the filters of `lyr`. The offline page of this directory does not. Two filters here
do what the driver of `lyr` does with files:

| Filter | Input | Output |
| --- | --- | --- |
| [unit.files](unit.files) | The library, then the source | The source behind the modules of env.std that it imports, as `lyr exec` joins them |
| [imports.files](imports.files) | The lengths of the library and of the rows, the rows of [request I](../elaborate/modules.md) of `next_groups`, then the source | The source with the imports of env.core that it lacks, as `lyr fix` writes them |

The library is one file. For each module it has the path from the root, LF, the text and a
NUL, and one more NUL ends it. The filters share [links.lyr](../cli/links.lyr),
[joined.lyr](../cli/joined.lyr) and [import_lines.lyr](../cli/import_lines.lyr) with the
driver. [store.lyr](store.lyr) holds the records in memory that the driver keeps in a file
of the host.

The unit filter records the end of each module while reading the library. The
offsets grow backwards from the end of the 3 MiB input area. The input takes
priority and can overwrite them. [Full library lookup](library/library.lyr) uses
only complete offsets beyond the final input byte, then scans the remaining
modules for NUL. Paths are compared in file order, so the first match wins.
The source follows the library with the same byte offsets. A leading byte order
mark becomes three spaces if a module precedes the source.

The hosted Workshops menu pairs each example below with a
[full program](../../site/guide/examples/std) of the same file name.
Use `?example=full/postfix` on the Playground to open the full calculator.
Where the offline version reads standard input, edit the `input` string
in the full version. The [worker tests](../../site/tests/worker/tutorial.cjs)
exercise both routes, including line recovery and the order of operands.
The full tree uses a table of sums, so the same row can contribute twice
without a second traversal. In the rejected full example, N30 selects
`total` on line 11, column 18. Change the call to `next 64` to print `A`.

## Examples

The [catalog](menu/catalog.lyr) maps frame numbers to examples in menu
order. The label and standard input follow the example when it moves.
The page generator imports this Lyren module through the [module
writer](../modules/README.md).

| Example | File | Output on its input |
| --- | --- | --- |
| Uppercase standard input | [examples/uppercase.lyr](examples/uppercase.lyr) | `HELLO, PLAYGROUND` |
| Count lines, words and bytes | [examples/count.lyr](examples/count.lyr) | `2 3 14` |
| Parse length-prefixed frames | [examples/frames.lyr](examples/frames.lyr) | `hello`, `lyren`, then an error at byte 20 |
| Overloaded clauses | [examples/clauses.lyr](examples/clauses.lyr) | `zero` and `some bytes` |
| Typed identifiers | [examples/identifiers.lyr](examples/identifiers.lyr) | `post 42 by user 7` |
| Evaluate postfix arithmetic | [examples/postfix.lyr](examples/postfix.lyr) | `14`, `2`, then three refused lines |
| Shared subtree | [tree.lyr](../compiler/examples/tree.lyr) | `A` |
| Choose a letter | [example.lyr](../compiler/examples/example.lyr) | `A` and LF |
| A rejected program | [examples/unknown.lyr](examples/unknown.lyr) | E19 at line 10, column 17 |

The frames example is a small instance of Lyren's motivating parser: it
borrows one input buffer, and an ordered guard compares each offset with
the bytes read before the read that depends on it. A refusal carries the
offset of the first byte it could not accept. S0 checks these bounds as it
runs and cannot yet prove them. The identifiers example gives two u32
numbers distinct types with `new`. Passing a post where a user is expected
stops Check with E11. The postfix example keeps its stack as a recursive
sum and matches the stack's shape for each operator, so a missing operand
and a division by zero are refused for their line instead of trapping.

## Use the page

Open `playground.html` in a browser from disk. Check, Lint, Format, Run,
Share and Stop start disabled and become available when all seven
modules compile. Check, Lint, Format and Run each start a fresh worker.
Stop and the 10-second limit terminate it. The result shows standard
output as UTF-8 text, the number of bytes written and how the run ended:
it finished, it trapped or it reached the 65,536-byte output limit.

After Run builds a module, Generated code shows the B0 image's size and
instruction count, the module's size and defined functions, and the
size of each section. Two links download the image and the module for
other tools. The inspector reads the module once, section by section,
and rejects a section out of order or shorter than its size. If it
fails, the summary stays empty and the run still goes ahead.

The editor starts with the first example. Choosing another example
restores its program and input, and Reset restores the program and
input last loaded. When either differs from them, the page asks before
replacing it, and the browser asks before you leave the page. Loading
stops a run in progress.

Share writes the program and its input into the address, as
`#program=TEXT&input=TEXT` with URL-safe base64, and shows the address to
copy. The page sends it nowhere. Opening such an address, or changing to
one, only fills the editor and selects Shared program. No program runs
until you choose Run, and changed text is replaced only after the same
question. The share module checks the whole address before the editor
changes: an unknown key, a digit outside the alphabet, nonzero spare
bits, text that is not UTF-8 or a program over 81,919 bytes leaves the
editor as it was. Input is limited to 65,536 bytes.

A rejection reports the C0 code, line and column, as `lyr --ai check`
would, followed by the title and hint that lyr check shows for that code.
Lint runs the [source lint](../lint/README.md#source-lint) and lists every
warning the same way, L1 to L6. L6 needs the `// lint: width=88` first
line. Like the editor, the page never runs a repository's own lint rules.
Diagnostic codes, below the limits, lists the 40 codes C0 can report and
the six lint codes. Go to the location
selects the name or numeral at the place of a rejection or the first
warning, or the character there. The offsets refer to the program that was
checked, so the button appears only while the editor still holds that text and
disappears on the first edit. A trap without a diagnostic is reported
as a failure, never as a location.

Format runs the [layout tool](../fmt/README.md) on the program: a blank line
between top-level declarations, typed clauses and inline match arms on
their own lines. It replaces the program only when the tool changed it
and the editor still holds the text that was sent. Undo format restores
the text from before until the next edit. The tool skips non-ASCII text,
unclosed quotes, unbalanced parentheses and sources over 65,535 bytes.
Its output is limited to 262,144 bytes.

The page uses only standard elements and no style. Scripts assign text,
never markup, so neither output nor diagnostics can inject HTML.

## Limits

The [limits module](menu/limits.lyr) supplies the bounds for input frames,
the page and both scripts. The timer converts the displayed seconds to
milliseconds.

* Program: 81,919 bytes, and as in C0 37,498 tokens and 47,872 B0
  instructions
* Each module run: five billion B0 steps, two stacks of 4,096 words and
  1 MiB of memory. A program that [asks for more](../.x/spec/s0/#memory)
  passes Check, and Run reports that the backend failed
* Standard output: 65,536 bytes; each action: 10 seconds
* Formatted program: 262,144 bytes

## Checks

The native suite in [tests/compiler/playground](../../tests/compiler/playground/)
builds all seven modules and the generator from this checkout. It runs on
Linux in the native job.

* Five real C0 rejections, including CR LF lines and characters needing one
  or two UTF-16 units, are placed by the native locator built from the
  page's B0 image. The lyr check renderer must report the same line,
  column and offset. Malformed replies exit 1 without output.
* The native lint, built from the lint module's B0 image, reports L4 for
  declarations without a blank line, with LF and with CR LF lines. The
  locator places it where the lyr renderer does. A line or column of zero
  and a line past the end are refused.
* The native inspector summarizes a one-instruction image and its module:
  the fixed sections that the wasm1 backend writes, then a 490-byte code
  section, 617 bytes in all. A bad image or module, a custom section, and
  a missing or short section each exit 1 without output.
* The native share codec encodes known strings, including digits 62 and
  63 as `-` and `_`, and gives back every example with its input. A
  program of 81,919 bytes round-trips in 109,226 digits and one digit
  more is refused. Bad keys, digits, lengths and spare bits, text that
  is not UTF-8 and a missing input part each exit 1 without output.
* The native layout tool, built from the format module's B0 image, adds
  the blank line between two declarations and puts inline match arms on
  their own lines. A second pass and every example come back unchanged,
  and so does a program with a non-ASCII name.
* Run needs `main` and Check does not. Both reject an empty program.
* Every example that runs gives the output in the table on its input,
  natively. C0 rejects the last one where the table says.
* The frames example prints an empty payload and refuses a missing
  length, a numeral that would wrap, a missing comma and bytes that are
  not digits. Input of 1,024 bytes fits its buffer and 1,025 bytes do
  not. C0 rejects the identifiers example with E11 when reply is passed
  to show_user.
* The postfix example adds to a nine-digit operand, refuses a tenth
  digit and a stray byte, wraps a product and a difference modulo 2^32,
  prints nothing for a blank line and evaluates a last line without a
  line break. A line of 4,096 operands needs no deeper calls than a
  short one. C0 rejects it with E10 when an arm of operate is blanked.
* Two generations of the page, the scripts and every module are
  identical. The menu lists the examples in order. The editor and every
  example template match their file and input after unescaping, with no
  raw angle bracket. Every control and the stated limits precede the
  modules.
* The code list has one row for each of the 40 C0 codes, from E1 to E65,
  then L1 to L6, with the message table's titles and hints escaped as
  text.
* A page built around one small module decodes, block by block, to that
  module with an independent base64 encoder. The scripts use the stated
  limits.
* With that small module in every slot, an empty input, an oversized
  count, invalid UTF-8, a trailing byte, a missing or short frame, source
  in a module slot, a WASI command, a table row without a hint, an empty
  table, and scripts that are cut short, start elsewhere or hold a
  non-ASCII byte each fail without output.

The suite runs in 1 MiB of B0 memory and never frees any, so it compares
modules and measures and reads examples with buffers it allocates once,
its share round trips stream through files, and its refusals write small
frames.

This suite runs neither the scripts nor the modules in an engine.
[Another one](../../tests/compiler/browser/) opens the page in a browser.
It runs the starting program, chooses the [count example](examples/count.lyr)
with the keyboard and checks its input and output. It compares both
downloads byte for byte with the B0 image and WebAssembly module built
outside the browser. Choosing the frames example hides the links again.
The suite also runs programs that trap or never end and one that C0 rejects.
It uses Go to the location, Lint, Format, Undo format and the address that
Share writes.
