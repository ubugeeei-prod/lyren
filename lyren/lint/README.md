# Repository lint rules

A lint task can name a rule: a Lyren program in the root's development
scope that runs in place of the built-in linter.

~~~lyren
let tabs : task = (
  action = action.lint,
  rule = ".x/lint/tabs.lyr",
)
~~~

Only the workspace root declares tasks. The rule path starts with `.x/`
and continues inside that directory. The manifest reader rejects any
other path (C5) and a rule on any other action (C4). Before it builds
the rule, the task refuses a symlinked `.x`, a symlink or parent segment
below it and a missing source.

## Write a rule

`lyren run tabs` builds the rule for the build host, Darwin arm64 or Linux
x86-64, with the packaged compiler. Then it runs the program once per
lint input: the root's `.config.lyr`, each package's `.config.lyr` and
every target source, in that order. Each run reads one input on stdin
and writes its findings on stdout, one line each.

~~~
L20@2:1 Tab character<TAB>Indent with spaces.
~~~

Write `L`, a code of up to four digits, `@`, the line, `:`, the column,
a space and a title, then optionally a TAB and a hint. Lines and columns
are positive and count bytes from one. Codes L1 through L6 belong to the
built-in linter. A title holds 1 to 120 printable ASCII bytes and a hint
1 to 200. The task fails when any input has a finding, as with the
built-in linter.

[tabs.lyr](../build/tests/rules/tabs.lyr) reports every TAB byte. Try it on one
file with `lyren exec lyren/build/tests/rules/tabs.lyr < FILE`. This
repository's own [line rule](../../.x/lint/lines.lyr) reports L7, and its
[width rule](../../.x/lint/code_width.lyr) reports L8. The
`lint_file_length` and `lint_code_width` tasks both run under `lyren run check`.

## Trust and limits

A rule runs only when a task names it. `lyren lint`, `lyren check`, builds,
dry runs and the editor never build or run one. The program has no host
imports. It can only read its input and write its report, within the
fuel budget and 1 MiB of memory of any generated program. There is no
wall-clock timeout. Every task run compiles the rule again and runs it from
memory, so it leaves no program under `.work` that a later run could trust.
`lyren --linked run TASK` runs it from a file in `.work/linked` instead, for a
profiler or a debugger.

The renderer checks each record before it writes it. It refuses other
output, including control bytes, and names the input. A trap or
exhausted fuel stops the task and names the input as well, after the
program's own line about its fuel. Up to 200 findings per input are shown.

## Cache

A clean task records one digest per input in `.work/lint.HASH.key`. HASH
names the rule path. Each digest covers the program and what starts it, the
input path and its contents, so an edited rule checks every input again. A
failed task publishes nothing.
The built-in linter keeps its digests in `.work/lint.key`.

The [rule checks](../build/tests/rules.lyr) run a rule task in copies of the
package fixture. They cover findings in human and JSON form, a dry run,
the cache, each refused declaration and source, and a product build
beside a broken rule.

## Source lint

Compile lint.lyr with the revision 7 compiler and pass one source on stdin.
An empty output means no warnings. Diagnostics use L followed by a rule
number, an at sign, a one-based line and a one-based byte column.

| Rule | Meaning |
| --- | --- |
| L1 | Fourth nested parenthesis in an expression |
| L2 | Fourth nested match at increasing indentation |
| L3 | Inline match arm or sum constructor |
| L4 | Missing blank line between top-level declarations, except between two imports |
| L5 | Source larger than 65535 bytes |
| L6 | Code past byte column 88 (opt in per file) |

The token scanner skips quoted text and line comments. A parenthesis introducing
a let sequence begins a fresh expression context. Match alignment uses
the indentation of the source. This is a style check independent of C0.
A repository adds its own checks as [lint rules](#repository-lint-rules).

### File length in this repository

The built-in linter sets no line limit. This repository keeps every file
at 666 physical lines or fewer with its own [rule](../../.x/lint/lines.lyr),
which the `lint_file_length` task in `lyren run check` runs. Each LF ends one line,
including in CRLF. Blank lines and comments count. A nonempty suffix
without LF counts once. An empty file has zero lines. After 666
LF-terminated lines the next byte gets a single L7 at line 667, column 1.
Split the file by responsibility and keep the whitespace that makes it
readable.

The [native tooling suite](../../tests/compiler/tooling/layout.lyr) runs
the rule and the built-in linter at each boundary, with LF and CRLF line
ends. It also counts every tracked file, including fixtures and the suite
itself, with its own reader. The temporary
`migration` table pins exact paths and counts in `git ls-files` order.
Lower the count when a file shrinks. Remove its row when it reaches 666
lines or leaves the tree, and renumber subsequent rows. Growth fails CI.
These ceilings never suppress other lint rules or change CLI output.

### Width feedback

This repository enables [code width](../../.x/lint/code_width.lyr) with
the `lint_code_width` task in [the workspace](../../.config.lyr). It reports
L8 without per-file settings. Run `./x lint_code_width` or `./x check`.

For standalone L6 feedback, put `// lint: width=88` exactly on the first line of a source file to enable
L6. Use the usual `lyren lint FILE` command. The directive is an ordinary comment
to the compiler. Leaving it out keeps L1 through L5 unchanged.

L6 points to the first code byte beyond column 88 on each line. A name
crossing the boundary gets a warning at 89. If whitespace or a quoted
literal crosses it, the next code token gets the warning. Comments,
quoted text and trailing whitespace alone never trigger L6. Columns are
one-based byte positions, including one byte per tab. They do not measure
Unicode display cells. CRLF counts as one line break.

Try moving long arguments onto aligned lines. For a repeated group of
arguments, give the group a type or extract a helper with a clear purpose.

```lyren
let choose :=
  | (
    enabled : bool,
    when_enabled : u32,
    when_disabled : u32
  ) : u32 -> match enabled with
    | true -> when_enabled
    | false -> when_disabled
```

The lint pass emits diagnostics only. Layout does not reflow long lines
or split literals. See the [native fixtures](../../tests/tooling/README.md)
for boundary cases and the rendered L6 warning.
