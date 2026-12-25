# Repository lint rules

A lint task can name a rule: a Lyren program in the root's development
scope that runs in place of the built-in linter.

~~~lyren
let tabs := task (name := "tabs", action := lint_rule ".x/lint/tabs.lyr")
~~~

A workspace or a package lists its [tasks](../std/build/README.md#workspaces). The
rule path starts with `.x/` and continues inside that directory of the root.
Any other path is an error (C5) when the configuration is evaluated. Before
it builds the rule, the task refuses a symlinked `.x`, a symlink or parent
segment below it and a missing source.

## Write a rule

`lyr run tabs` builds the rule for the build host, Darwin arm64 or Linux
x86-64, with the packaged compiler. Then it runs the program on every text
file that Git tracks, in the order of `git ls-files` and with the contents of
the working tree. An untracked file does not count, and neither do links,
submodules and binary files, which are those with a zero byte. The task runs
`/usr/bin/git` without your environment, so the checkout has to belong to you.
If the root of the workspace is not that of a checkout, the rule gets what the
built-in linter reads: the root's `.config.lyr`, each package's `.config.lyr`
and every target source, in that order.

One run reads many files on stdin. Each comes as its path from the root, a
zero byte, its contents and another zero byte. The program answers on stdout,
in the same order. For each file it writes the findings, one line each, and a
zero byte.

~~~
L20@2:1 Tab character<TAB>Indent with spaces.
~~~

Write `L`, a code of up to four digits, `@`, the line, `:`, the column,
a space and a title, then optionally a TAB and a hint. Lines and columns
are positive and count bytes from one. Codes L1 through L6 belong to the
built-in linter. A title holds 1 to 120 printable ASCII bytes and a hint
1 to 200. The task fails when any file has a finding, as with the
built-in linter.

A rule can [import](../build/packages.md#one-file) from the members of the
workspace. [tabs.lyr](../build/tests/rules/tabs.lyr) reports every TAB byte. One
that is not for all files looks at the path first, as the three rules of this
repository do: the [line rule](../../.x/lint/lines.lyr) reports L7, the
[width rule](../../.x/lint/code_width.lyr) L8 and the
[order rule](../../.x/lint/order.lyr) L9. The tasks `lint_file_length`,
`lint_code_width` and `lint_file_order` run under `lyr run check`. Try a rule
on one file like this:

~~~console
{ printf 'notes.md\0'; cat notes.md; } | lyr exec .x/lint/lines.lyr
~~~

## Trust and limits

A rule runs only when a task names it. `lyr lint`, `lyr check`, builds,
dry runs and the editor never build or run one. The program has no host
imports. It can only read its input and write its report, within the
fuel budget and 1 MiB of memory of any generated program. There is no
wall-clock timeout. Every task run compiles the rule again and runs it from
memory, so it leaves no program under `.work` that a later run could trust.
`lyr --linked run TASK` runs it from a file in `.work/linked` instead, for a
profiler or a debugger.

The files are divided into groups of about a hundred, but the first one has a
group of its own. A run has files up to 1 MiB in all, or a longer one alone, and
a group with more text has several runs. The groups go on side by side, as many
as `--jobs` of [lyr run](../build/README.md#native-workspace-driver) allows, and
the findings keep the order of the files. If the program traps,
runs out of fuel or answers another number of files, each half of the files
gets a run of its own, down to a single file. So the fuel has to suffice for a
file and not for the tree. A file that fails alone stops the task. lyr names
it, after the program's own line about its fuel. The renderer checks each
record before it writes it. It refuses other output, including control bytes,
and names the file too. Up to 200 findings per file are shown.

## Cache

A clean task writes a stamp, `.work/lint.HASH.key`, with an entry for each file
that Git takes for unchanged: the mode, the object and the path. HASH names the
rule path. The stamp starts with the identity of lyr, the program and what starts
it. So an edited rule checks every file again, and a warm task does not open an
unchanged file. A file that differs from its object is checked each time, and so is
every file outside a checkout. A failed task publishes nothing. The built-in linter
keeps its stamp in `.work/lint.key`. An entry there is the path and the whole text
of an input, 3.7 MB in this repository.

A task compares all of an entry. A digest of ours would not do, since anybody can write
[two sources with one](../../tests/next/twins/README.md), and then a finding in the
second one would stay hidden. The name of an object is a digest of Git, which
refuses the known collisions. After a change of the linter a task looks for no entry
in its stamp. The entries follow the order of the files. If one is not where the last
one ended, the task looks behind the ones that have not been found, and then through
more and more of the next 2,048. It can check an unchanged file again after others
are removed, but the search stays cheap however much of the tree has changed.

The [rule checks](../build/tests/rules.lyr) run a rule task in copies of the
package fixture. They cover findings in human and JSON form, a dry run,
the cache, each refused declaration and source, a product build beside a
broken rule and, in a new repository, which files a rule reads and that files
in several runs give the same report for any number of jobs. Eight hundred small
files check that the task misses none, and seven long sources that the built-in
linter reports all of them in order.

## Source lint

`bash .x/join.sh lyren/lint/lint.lyr` joins the linter with the modules of
`std` that it imports. Compile the result with C0 and pass one source on stdin.
An empty output means no warnings. Diagnostics use L followed by a rule
number, an at sign, a one-based line and a one-based byte column.

A process for each source costs far more than the look at it. So one run also
takes many sources. Its input starts with a zero byte and a record separator, the
byte 30. Then each source comes as the files for a rule do, with its path, a zero
byte, its text and a zero byte. Its answer is its findings and a zero byte. Any
other text that starts with a zero byte is empty.

~~~console
{ printf '\0\36a.lyr\0'; cat a.lyr; printf '\0'; } | lyr exec lyren/lint/lint.lyr
~~~

A lint task and `lyr lint` without a file hand out the sources in groups of up
to 256 KiB, side by side like the groups of a rule. The fuel of a run would do for
four times as much of the sources here, but the costliest text, which is nothing but
parentheses, takes most of it.

| Rule | Meaning |
| --- | --- |
| L1 | Fourth nested parenthesis in an expression |
| L2 | Fourth nested match at increasing indentation |
| L3 | Inline match arm or sum constructor. A clause alone in its parentheses, such as `(| x -> x + 1)`, is a function as a value and may stay on its line. So may a line of types as in `path {| i -> a i} x y`, and the operator of `high << 8 \| low`. A line that begins with a bar has no other bar for an operator |
| L4 | Missing blank line between top-level declarations, except between two imports, with or without a scope |
| L5 | Source larger than 65535 bytes |
| L6 | Code past byte column 88 (opt in per file) |

The token scanner skips quoted text and line comments. A let that opens a sequence
begins a fresh expression context, in parentheses or in a
[block](../compiler/README.md#steps-of-a-block). Behind the sequence the
expression around it goes on. Match alignment uses the indentation of the source.
This is a style check independent of C0.
A repository adds its own checks as [lint rules](#repository-lint-rules).

### File length in this repository

The built-in linter sets no line limit. This repository keeps every text file
at 666 physical lines or fewer with its own [rule](../../.x/lint/lines.lyr),
which the `lint_file_length` task in `lyr run check` runs. The rule names the
only two exceptions: the index of the language rules, which is one table, and
the design book, which is an archive. Each LF ends one line,
including in CRLF. Blank lines and comments count. A nonempty suffix
without LF counts once. An empty file has zero lines. After 666
LF-terminated lines the next byte gets a single L7 at line 667, column 1.
Split the file by responsibility and keep the whitespace that makes it
readable.

The [native tooling suite](../../tests/compiler/tooling/layout.lyr) runs
the rule and the built-in linter at each boundary, with LF and CRLF line
ends.

### File order in this repository

A file [reads from top to bottom](../../.github/CONTRIBUTING.md#read-a-file-from-top-to-bottom).
The `lint_file_order` task runs the [order rule](../../.x/lint/order.lyr), which
reports L9 for each function that stands above all its callers in the file. It
says nothing of a function with the scope `{public}`, of one that the `env.test`
block calls, of a macro template, of one whose result is a type, and of the first
of functions that call each other. It takes a name in a comment, in a text, behind
a dot or before a colon for no call, and it does not look for calls in the holes
of a text.

The rule holds for every source. A list in it names the places that differ, and
the longest one that a path starts with decides. Some have an order of their own,
such as fixtures whose places a test pins and the
[bits of a word](../std/next/num/bits.lyr), whose widths the generator has to read
from the innermost one. Others wait for their turn, since the tree moves to this
order one directory at a time. A change that converts one takes its row out, so in
the end only the first kind is left.

Do not convert the programs that a suite compiles as its cases, such as those of
[execution](../../tests/compiler/execution/) and
[placement](../../tests/compiler/placement/). They are short, and tests pin
places in many of them. The [lessons](../compiler/examples/README.md) of the
dependent dialect and the [models](../.x/spec/core.lyr) of the specification
stay as well: each explains a name before it uses it.

The [tooling suite](../../tests/compiler/tooling/layout.lyr) runs the rule on
[one file](../../tests/tooling/order.input) with each of these cases.

### Width feedback

This repository enables [code width](../../.x/lint/code_width.lyr) with
the `lint_code_width` task in [the workspace](../../.config.lyr). It reports
L8 without per-file settings, in every `.lyr` file and in the blocks of
Markdown whose fence names `lyr`. Run `./x lint_code_width` or `./x check`.

For standalone L6 feedback, put `// lint: width=88` exactly on the first line of a source file to enable
L6. Use the usual `lyr lint FILE` command. The directive is an ordinary comment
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
    enabled       : bool,
    when_enabled  : u32,
    when_disabled : u32
  ) : u32 -> match enabled with
    | true  -> when_enabled
    | false -> when_disabled
```

The lint pass emits diagnostics only. Layout does not reflow long lines
or split literals. See the [native fixtures](../../tests/tooling/README.md)
for boundary cases and the rendered L6 warning.
