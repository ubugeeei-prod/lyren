# Repository lint rules

A lint task can name a rule: a Lyren program in the root's development
scope that runs in place of the built-in linter.

~~~lr
let tabs : task = (
  action = action.lint,
  rule = ".x/lint/tabs.lr",
)
~~~

Only the workspace root declares tasks. The rule path starts with `.x/`
and continues inside that directory. The manifest reader rejects any
other path (C5) and a rule on any other action (C4). Before it builds
the rule, the task refuses a symlinked `.x`, a symlink or parent segment
below it and a missing source.

## Write a rule

`lr run tabs` builds the rule for the build host, Darwin arm64 or Linux
x86-64, with the packaged compiler. Then it runs the program once per
lint input: the root manifest, each package manifest and every target
source, in that order. Each run reads one input on stdin and writes its
findings on stdout, one line each.

~~~
L20@2:1 Tab character<TAB>Indent with spaces.
~~~

Write `L`, a code of up to four digits, `@`, the line, `:`, the column,
a space and a title, then optionally a TAB and a hint. Lines and columns
are positive and count bytes from one. Codes L1 through L6 belong to the
built-in linter. A title holds 1 to 120 printable ASCII bytes and a hint
1 to 200. The task fails when any input has a finding, as with the
built-in linter.

[tabs.lr](tests/rules/tabs.lr) reports every TAB byte. Try it on one
file with `lr exec lyren/cli/tests/rules/tabs.lr < FILE`. This
repository's own [line rule](../../.x/lint/lines.lr) reports L7, and its
[width rule](../../.x/lint/code_width.lr) reports L8. The
`lint_file_length` and `lint_code_width` tasks both run under `lr run check`.

## Trust and limits

A rule runs only when a task names it. `lr lint`, `lr check`, builds,
dry runs and the editor never build or run one. The program has no host
imports. It can only read its input and write its report, within the
fuel budget and 1 MiB of memory of any generated program. There is no
wall-clock timeout. Every task run builds the rule again rather than
trust an executable left under `.work`.

The renderer checks each record before it writes it. It refuses other
output, including control bytes, and names the input. A trap or
exhausted fuel stops the task and names the input as well. Up to 200
findings per input are shown.

## Cache

A clean task records one digest per input in `.work/lint.HASH.key`,
beside the program built at `.work/lint.HASH`. HASH names the rule path.
Each digest covers the program, the input path and its contents, so an
edited rule checks every input again. A failed task publishes nothing.
The built-in linter keeps its digests in `.work/lint.key`.

The [request checks](tests/requests.lr) run a rule task in copies of the
package fixture. They cover findings in human and JSON form, a dry run,
the cache, each refused declaration and source, and a product build
beside a broken rule.
