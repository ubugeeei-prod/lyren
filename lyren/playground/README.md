# S0 playground

Check, lint, format or run one S0 program in an offline page. The page
embeds the real compiler pipeline and the repository's source tools as
WebAssembly and runs them in a worker.

| Module | Source | Role |
| --- | --- | --- |
| compiler | [compiler.b0](../bootstrap/c0/core/compiler.b0) itself | Run: S0 to B0 |
| checker | C0 core and [check_entry.lr](../compiler/check_entry.lr) | Check: analysis, fragments allowed |
| backend | [lower.lr and wasm1.lr](../compiler/backends/wasm/) | Run: B0 to a wasm1 module |
| locate | [locate.lr](locate.lr) | Place a rejection in the editor |
| inspect | [inspect.lr](inspect.lr) | Summarize the image and module that Run built |
| share | [share.lr](share.lr) | Encode and decode a shared address |
| lint | [lint.lr](../lint/lint.lr) itself | Lint: the source lint's L1 to L6 |
| format | [table.lr](../fmt/table.lr), [align.lr](../fmt/align.lr), then [fmt.lr](../fmt/fmt.lr) | Format: the S0 formatter |

Each module is a B0 image lowered by the wasm1 backend. Run passes the
program to the compiler, the image to the backend and standard input to
the resulting module. Nothing reaches the network and no program runs
until you choose Run. There is no sample table and no interpreter.

## Supported dialect

The page accepts what C0 accepts: [S0 revision 7](../.x/spec/s0/)
with ASCII source, u32, bool and bytes, products, nominal sums and
wrappers, typed clauses, matches with guards and local bindings. Run
needs `main` of type `u32 -> u32`. Check also accepts declarations
without `main`. This is not the full Lyren language. Modules, the
standard library, dependent types and proofs are unavailable.

## Build the page

On Linux x86-64, run these commands from the repository root. Stop at
the first failure and keep `playground.html` only on success.

```sh
set -e
work=$(mktemp -d)
seed=lyren/bootstrap/b0/mlir/linux0.static
core=lyren/bootstrap/c0/core
wasm=lyren/compiler/backends/wasm
page=lyren/playground
doc=lyren/std/doc
"$seed" < "$core/compiler.b0" > "$work/c0"
chmod 700 "$work/c0"
{ cat "$wasm/lower.lr"; echo; cat "$wasm/wasm1.lr"; } > "$work/backend.lr"
"$work/c0" < "$work/backend.lr" > "$work/backend.b0"
"$seed" < "$work/backend.b0" > "$work/wasm1"
chmod 700 "$work/wasm1"
cat "$core"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lr \
  lyren/compiler/check_entry.lr > "$work/checker.lr"
"$work/c0" < "$work/checker.lr" > "$work/checker.b0"
{ cat lyren/std/utf8.lr; echo; cat "$doc/buffer.lr"; echo; cat "$page/locate.lr"; } \
  > "$work/locate.lr"
"$work/c0" < "$work/locate.lr" > "$work/locate.b0"
"$work/wasm1" < "$core/compiler.b0" > "$work/compiler.wasm"
"$work/wasm1" < "$work/checker.b0" > "$work/checker.wasm"
"$work/wasm1" < "$work/backend.b0" > "$work/backend.wasm"
"$work/wasm1" < "$work/locate.b0" > "$work/locate.wasm"
"$work/c0" < "$page/inspect.lr" > "$work/inspect.b0"
"$work/wasm1" < "$work/inspect.b0" > "$work/inspect.wasm"
{ cat lyren/std/utf8.lr; echo; cat "$doc/buffer.lr"; echo; cat "$page/share.lr"; } \
  > "$work/share.lr"
"$work/c0" < "$work/share.lr" > "$work/share.b0"
"$work/wasm1" < "$work/share.b0" > "$work/share.wasm"
"$work/c0" < lyren/lint/lint.lr > "$work/lint.b0"
"$work/wasm1" < "$work/lint.b0" > "$work/lint.wasm"
{ cat lyren/fmt/table.lr; echo; cat lyren/fmt/align.lr; echo; cat lyren/fmt/fmt.lr; } > "$work/format.lr"
"$work/c0" < "$work/format.lr" > "$work/format.b0"
"$work/wasm1" < "$work/format.b0" > "$work/format.wasm"
for f in lyren/lsp/common.lr lyren/build/messages.lr "$page/codes.lr"
do cat "$f"; echo; done > "$work/codes.lr"
"$work/c0" < "$work/codes.lr" > "$work/codes.b0"
"$seed" < "$work/codes.b0" > "$work/codes"
chmod 700 "$work/codes"
"$work/codes" > "$work/codes.txt"
for f in "$page"/{limits,emit,worker,worker_main}.lr
do cat "$f"; echo; done > "$work/worker.lr"
"$work/c0" < "$work/worker.lr" > "$work/worker.b0"
"$seed" < "$work/worker.b0" > "$work/worker"
chmod 700 "$work/worker"
"$work/worker" > "$work/worker.html"
for f in "$page"/{limits,emit,sharing,script,scripts}.lr
do cat "$f"; echo; done > "$work/script.lr"
"$work/c0" < "$work/script.lr" > "$work/script.b0"
"$seed" < "$work/script.b0" > "$work/script"
chmod 700 "$work/script"
"$work/script" > "$work/script.html"
for f in lyren/std/utf8.lr "$doc"/{document,check,html}.lr "$page/limits.lr" \
  lyren/book/module.lr "$page"/{catalog,inputs,reference,page}.lr
do cat "$f"; echo; done > "$work/page.lr"
"$work/c0" < "$work/page.lr" > "$work/page.b0"
"$seed" < "$work/page.b0" > "$work/page"
chmod 700 "$work/page"
for f in "$work"/{compiler,checker,backend,locate,inspect,share,lint,format}.wasm \
  "$work"/{codes.txt,worker.html,script.html} \
  "$page"/examples/{uppercase,count,frames,clauses,identifiers,postfix}.lr \
  lyren/compiler/examples/{tree,example}.lr "$page/examples/unknown.lr"
do wc -c < "$f" | tr -d ' '; cat "$f"; done > "$work/frames"
"$work/page" < "$work/frames" > "$work/playground.html"
```

On Apple silicon use the native C0 and lowerer from the
[Darwin guide](../build/native_darwin.md#build-a-mac-program). Lower
each B0 program to an object and link it with `/usr/bin/ld` instead of
running the seed on it.

The generator reads the compiler, checker, backend, locate, inspect,
share, lint and format modules, the code table that
[codes.lr](codes.lr) prints, the worker script that
[worker_main.lr](worker_main.lr) writes, the page script that
[scripts.lr](scripts.lr) writes, then one program per example in the
order of [catalog.lr](catalog.lr). A frame is a decimal byte
count, LF and exactly that many bytes. The generator checks every frame
before it writes the first byte of HTML. Each program must be UTF-8 and
at most 81,919 bytes. Each module must have the wasm1 envelope that the
[book packager](../book/module.lr) checks: the byte I/O imports, one
`run` export and fixed memory. The engine still validates instructions.
Each table row is E or L with one or two digits, TAB, a title, TAB, a
hint and LF, in printable ASCII. Each script must be ASCII and start and
end as its unit writes it. A malformed or missing frame or a trailing
byte exits with status 1 and no output.

The page and its two scripts are separate units because C0 compiles
every literal byte to about five instructions and counts them against
one 65,536-instruction limit per unit. The script units write only fixed
text, so they use the small writer in [emit.lr](emit.lr) instead of the
document library.

## Examples

The catalog names each example, its file and the standard input that
comes with it. Its order is the menu order and the frame order.

| Example | File | Output on its input |
| --- | --- | --- |
| Uppercase standard input | [examples/uppercase.lr](examples/uppercase.lr) | `HELLO, PLAYGROUND` |
| Count lines, words and bytes | [examples/count.lr](examples/count.lr) | `2 3 14` |
| Parse length-prefixed frames | [examples/frames.lr](examples/frames.lr) | `hello`, `lyren`, then an error at byte 20 |
| Overloaded clauses | [examples/clauses.lr](examples/clauses.lr) | `zero` and `some bytes` |
| Typed identifiers | [examples/identifiers.lr](examples/identifiers.lr) | `post 42 by user 7` |
| Evaluate postfix arithmetic | [examples/postfix.lr](examples/postfix.lr) | `14`, `2`, then three refused lines |
| Shared subtree | [tree.lr](../compiler/examples/tree.lr) | `A` |
| Choose a letter | [example.lr](../compiler/examples/example.lr) | `A` and LF |
| A rejected program | [examples/unknown.lr](examples/unknown.lr) | E19 at line 7, column 25 |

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
Share and Stop start disabled and become available when all eight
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

A rejection reports the C0 code, line and column, as `lr --ai check`
would, followed by the title and hint that lr check shows for that code.
Lint runs the [source lint](../lint/README.md#source-lint) and lists every
warning the same way, L1 to L6. L6 needs the `// lint: width=88` first
line. Like the editor, the page never runs a repository's own lint rules.
Diagnostic codes, below the limits, lists the 34 codes C0 can report and
the six lint codes. Go to the location
selects the name or numeral at the place of a rejection or the first
warning, or the character there. For E19 C0 reports the token after the
unknown name, so the locator points at the name itself, like the lr
check renderer. The offsets refer to the program that was checked, so
the button appears only while the editor still holds that text and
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

* Program: 81,919 bytes, and as in C0 27,097 tokens and 65,536 B0
  instructions
* Each module run: five billion B0 steps, two stacks of 4,096 words and
  1 MiB of memory
* Standard output: 65,536 bytes; each action: 10 seconds
* Formatted program: 262,144 bytes

## Checks

The native suite in [tests/compiler/playground](../../tests/compiler/playground/)
builds all eight modules and the generator from this checkout. It runs on
Linux in the native job.

* Five real C0 rejections, including CR LF lines and characters needing one
  or two UTF-16 units, are placed by the native locator built from the
  page's B0 image. The lr check renderer must report the same line,
  column and offset. Malformed replies exit 1 without output.
* The native lint, built from the lint module's B0 image, reports L4 for
  declarations without a blank line, with LF and with CR LF lines. The
  locator places it where the lr renderer does. A line or column of zero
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
* The code list has one row for each of the 34 C0 codes, from E1 to E57,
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

No browser or Wasm engine runs in CI. The scripts and the engine's
handling of the modules need a browser check: open the page from disk,
wait for `Ready.`, choose Run on the starting program and look for
`HELLO, PLAYGROUND` in the output. Then choose A rejected program, Check
it and use Go to the location. Remove the blank line between two
declarations and choose Lint, then Format and Undo format.
