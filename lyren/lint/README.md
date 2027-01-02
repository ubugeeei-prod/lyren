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
x86-64, with the packaged compiler. The [usual dialect selection](../build/commands.md#dialects)
applies to the rule file. For example, [this Full rule](../build/tests/rules/full/tabs.lyr)
uses buffered input and remembers which field is in progress across reads.
The driver recompiles the rule and its imports before checking clean file keys.

The task runs the program on every text
file that Git tracks or would add, in the order of `git ls-files` and with the
contents of the working tree. So a new file counts before `git add`. One that a
`.gitignore` names does not count, and neither do links, submodules and binary
files, which are those with a zero byte. The task runs the
[Git of the system](../build/native/README.md#programs-of-the-system) without your
environment, so the checkout has to belong to you.
If the root of the workspace is not that of a checkout, the rule gets what the
built-in linter reads: the root's `.config.lyr`, each package's `.config.lyr`
and every target source, in that order.

One run reads many files on stdin. Each comes as its path from the root, a
zero byte, its contents and another zero byte. The program answers on stdout,
in the same order. For each file it writes the findings, one line each, and a
zero byte. The [grouping threshold](../build/lint_groups.lyr) can fall inside
a path. The rule still receives the complete name. L7 compares the archive
name as it arrives and keeps the last nine bytes of the final component. L8 keeps the last four bytes and L9 also keeps enough of
the start to match the longest configured prefix.

~~~
L20@2:1 Tab character<TAB>Indent with spaces.
~~~

Write `L`, a code of up to four digits, `@`, the line, `:`, the column,
a space and a title, then optionally a TAB and a hint. Lines and columns
are positive and count bytes from one. Codes L1 through L6 belong to the
built-in linter. A title holds 1 to 120 printable ASCII bytes and a hint
1 to 200. By default a finding displays as a warning and fails the task.
A repository rule may prefix its own code with `?` for a nonblocking
warning or `!` for a blocking error. For example, `?L7@667:1 Long file`
reports a warning with code L7. The prefix does not appear in the displayed
code. The strongest finding determines the outcome, even across files or
groups. Malformed reports and tool failures still fail the task.

A rule can [import](../build/packages.md#one-file) from the members of the
workspace. [tabs.lyr](../build/tests/rules/tabs.lyr) reports every TAB byte. One
that is not for all files looks at the path first, as the rules of this
repository do: the [line rule](../../.x/lint/core/lines.lyr) reports L7, the
[width rule](../../.x/lint/core/code_width.lyr) L8 and the
[order rule](../../.x/lint/core/order.lyr) L9. The
[style rule](../../.x/lint/core/style.lyr) reports L10 and L11. The tasks
`lint_file_length`, `lint_code_width`, `lint_file_order` and `lint_style`
run under `lyr run check`. Try a rule
on one file like this:

~~~console
{ printf 'notes.md\0'; cat notes.md; } | lyr exec --native .x/lint/core/lines.lyr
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

Only a task with no findings writes a stamp, `.work/lint.HASH.key`, with an entry for each file
that Git takes for unchanged: the mode, the object and the path. HASH names the
rule path. A run with warnings leaves the previous stamp in place, so files
that gave warnings are checked again. The stamp starts with the identity of lyr, the program and what starts
it. So an edited rule checks every file again, and a warm task does not open an
unchanged file. A file that differs from its object is checked each time, and so is
every file outside a checkout. A failed task publishes nothing. The built-in linter
keeps its stamp in `.work/lint.key`. An entry there is the path and the whole text
of an input, 3.7 MB in this repository.

A task compares all of an entry. A digest of ours would not do, since anybody can write
[two sources with one](../../tests/cli/twins/README.md), and then a finding in the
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

`bash .x/join.sh lyren/lint/lint.lyr` joins the linter and its imports,
including the [line scan for L3](bars.lyr). Compile the result with C0 and pass
one source on stdin. An empty output means no warnings. Diagnostics use L followed
by a rule number, an at sign, a one-based line and a one-based byte column.

L1 counts parentheses around the current expression. Only a token at the start
of a line can open a block. The [block reader](../compiler/steps.lyr) counts
spaces back to LF or the start of the source. A tab or a bare CR breaks that
indentation. A comma inside a line can still end a block and restore the depth
of the surrounding expression.

L3 uses the first token of the line to recognize a leading case bar,
including at the start of a file or after a bare CR. Spaces and tabs
can separate a bar from the preceding token. An arrow on the next line
cannot turn a trailing operator into a case. A comment ends the scan
even inside a group. A closing parenthesis inside a comment cannot
make a clause that continues on the next line count as a single-line
function.

For several bars on a line, L3 continues from the last bar it checked. Each open
parenthesis saves one byte to tell a case from a value. A group restores the
surrounding expression only if its closing parenthesis leaves at least one byte
before the bar. The next source starts with an empty stack.

L4 looks for the previous declaration before grouping imports. It skips
lines that start with a space or a closing parenthesis and saves the
search position and the start it found. Each of the two declarations
also remembers the end of a scope and two path ends. A plain path can
occur inside an unfinished scope, so it needs its own end. All eight
words are cleared before the next source.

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
parentheses, takes most of it. With explicit files, `lyr lint FILE...` uses the
same limit in argument order, without a cache. A larger file runs alone. If a
file cannot be opened or read in full, the reports for earlier files come first.

| Rule | Meaning |
| --- | --- |
| L1 | Fourth nested parenthesis in an expression |
| L2 | Fourth nested match at increasing indentation |
| L3 | Inline match arm or sum constructor. A clause alone in its parentheses, such as `(| x -> x + 1)`, is a function as a value and may stay on its line. So may a line of types as in `path {| i -> a i} x y`, and the operator of `high << 8 \| low`. A line that begins with a bar has no other bar for an operator |
| L4 | Missing blank line between top-level declarations, except between two imports, with or without a scope |
| L5 | Source larger than 65535 bytes |
| L6 | Code past byte column 88 (opt in per file) |

The token scanner skips quoted text and line comments. A separate `raw`
before a quote allows spaces and tabs between the word and the quote.
A backslash in that text cannot escape the closing quote. The checks for
bars and width resume at the following byte. In a multiline string,
a run of the opening length followed by a word still belongs to the
text. After any indentation the closing run must end at whitespace,
expression-ending punctuation or the end of the file. A bare CR there is text,
so no run behind it closes the string.

A let that opens a sequence
begins a fresh expression context, in parentheses or in a
[block](../compiler/README.md#steps-of-a-block). Behind the sequence the
expression around it goes on. Match alignment uses the indentation of the source.
This is a style check independent of C0.
A repository adds its own checks as [lint rules](#repository-lint-rules).

### File length in this repository

The built-in linter sets no line limit. In this repository
[`lint_file_length`](../../.x/lint/core/lines.lyr) counts each LF as the end
of one line, including in CRLF. Blank lines, comments and a final nonempty
suffix without LF count. An empty file has zero lines.

Classify by the complete, case-sensitive
final path component. Exempt `README.md` at any depth, file lists and data
with suffix `.files`, `.txt`, `.json`, `.jsonl`, `.csv` or `.tsv`, and the
existing archive by exact path. Other Markdown and source files follow
the table. A directory name, prefix or embedded suffix cannot exempt a
file. In particular, `table.json.lyr` and `README.md.lyr` count as source.

| Lines | One L7 finding at most per file | Effect of L7 alone |
| --- | --- | --- |
| 0–666 | None | Pass |
| 667–1,000 | Warning at 667, column 1 | Pass |
| 1,001 or more | Error at 1,001, column 1 | Fail |

The [rule tests](../../.x/lint/core/check_rules.lyr) cover both thresholds,
CRLF, an unterminated last line and exact name matching. The
[built-in lint tests](../../tests/compiler/tooling/lines.lyr) check that
other rules still report findings past the line limit. The
[task tests](../build/tests/rules.lyr) check the warning on a repeated run
and the effect of a blocking finding before or after a warning.

### File order in this repository

A file [reads from top to bottom](../../.github/CONTRIBUTING.md#read-a-file-from-top-to-bottom).
The `lint_file_order` task runs the [order rule](../../.x/lint/core/order.lyr), which
reports L9 for each function that stands above all its callers in the file. It
says nothing of a function with the scope `{pub}`, of one that the `env.test`
block calls, of a macro template, of one whose result is a type, and of the first
of functions that call each other. It takes a name in a comment, in a text, behind
a dot or before a colon for no call. It skips ordinary strings as a whole,
including any nested strings in their holes. In a multiline string the
[reader](../../.x/lint/core/literals.lyr) keeps calls in interpolation holes
visible. Escaped dollars and raw text introduce no holes. The
[order fixture](../../tests/tooling/order.input) exercises both forms.

The [declaration pass](../../.x/lint/core/tokens.lyr) reads the source
and writes the row table in one arena. It recognizes `let`, `env`, `pub`
and `type` by their complete spelling, without allocating keywords per
file. A short row and a missing name slot return different operations to
the adapter. The [edge reader](../../.x/lint/core/edges.lyr) walks the
resulting calls and checks for cycles. Run
`lyr exec .x/lint/core/check_declarations.lyr` for both
failures, the positions of the rows and reuse of the same storage.

The rule holds for every source. The [prefix table](../../.x/lint/core/paths.lyr)
names the places that differ. The longest matching prefix decides.
Keep the prefixes in byte order and run [check_places](../../.x/lint/core/check_places.lyr)
after an edit. Some have an order of their own,
such as fixtures whose places a test pins and the
[bits of a word](../bootstrap/int/bits.lyr), whose widths the generator has to read
from the innermost one. Others wait for their turn, since the tree moves to this
order one directory at a time. A change that converts one takes its row out, so in
the end only the first kind is left.

Do not convert the programs that a suite compiles as its cases, such as those of
[execution](../../tests/compiler/execution/) and
[placement](../../tests/compiler/placement/). They are short, and tests pin
places in many of them. The [lessons](../compiler/examples/README.md) of the
dependent dialect and the [models](../.x/spec/core.lyr) of the specification
stay as well: each explains a name before it uses it.

The [rule tests](../../.x/lint/core/check_rules.lyr) run the rule on
[one file](../../tests/tooling/order.input) with each of these cases.

### Conditions and numbers in this repository

Run `./x lint_style` alone or as part of `./x check`. For each `.lyr` file up to
the L5 size limit, the rule reports excess constant matches followed by the first
unnamed number. It uses the [order rule's reader](#file-order-in-this-repository)
for comments, quoted text and interpolation. Locations count bytes from one,
with each LF starting a line.

**L10** prohibits branching on constant `true`. Put ordered conditions on
[function clauses](../.x/spec/06-guards.md) or match the value being inspected.
For a local Boolean condition, match its result and handle both values. In S0,
keep each read after the check that permits it. See the
[directive and multiline scans](lint.lyr). The rule checks the complete
`match true with` token sequence, allowing comments, line breaks and nested
parentheses around the subject. A longer Boolean expression is distinct.

The [L10 limits](../../.x/lint/core/limits.lyr) give a maximum per file. An
unlisted path has a limit of zero, including a new file in a directory still
being converted. Unused allowances never transfer between paths. The rule
runs under `precheck` and `check` without reading Git history.

A row holds the exact repository path, the count and a short signature for
each first arm in source order. Only the count determines success. If a file
grows, the rule uses the signatures to locate insertions even before old code.
Identical arms can be indistinguishable. In that case the later copy is
reported. The diagnostic includes a rewrite example.

Lower the limits in the same change as a removal. From the root in Bash,
run the following command and review the changed rows. The
[reducer](../../.x/lint/core/reduce_style.lyr) uses the rule's own reader.
It drops zero rows and refuses a count above the saved limit. Only copy
the new tables after all five runs succeed.

~~~bash
set -euo pipefail
lyr=$(cat .work/boot-path)
work=$(mktemp -d .work/limits.XXXXXXXX)
"$lyr" build .x/lint/core/reduce_style.lyr --out "$work/lower"
for file in .x/lint/core/limit_*.lyr; do
  {
    head -n 4 "$file"
    while read -r path count rest; do
      [[ $path == *.lyr ]] || continue
      [[ -f $path && ! -L $path ]] || continue
      printf '%s\0' "$path"
      cat "$path"
      printf '\0'
    done <"$file" | "$work/lower"
    echo '  """'
  } >"$work/${file##*/}"
done
cp "$work"/limit_*.lyr .x/lint/core/
~~~

**L11** reports unnamed numeric literals in patterns, bounds, offsets and call
arguments. It blocks them in `lyren/ci/`, `lyren/docs/`, `lyren/editors/`,
`lyren/goals/` and `lyren/test/` and warns elsewhere.
Move a directory to `names_required` once it passes both rules.

Give the value a name that explains its purpose.
Use a sum when the numbers distinguish cases. For example, `let capacity := 64`
names the value, while the coefficient of `let bytes := 64 * rows` still needs
a name. The check works on tokens and cannot infer intent from a type.

- Plain `0` and `1`, digits in names and tuple projections are exempt.
  The upper end of `0..32` is a number. A fraction starts at its integral part.
- A literal directly after `:=` and followed by a line end, comment, comma,
  semicolon, closing parenthesis or end of source is a named value or field.
- Test expectations and exact inputs keep their bytes. L11 skips a `tests/`
  component, `spec.lyr`, `*_spec.lyr`, `.x/` test programs named `check_*.lyr`,
  `qy/error/cases/` and `site/guide/examples/`. L10 still checks these sources.

Run `lyr exec .x/lint/core/check_conditions.lyr` to replay
[token and path boundaries](../../.x/lint/core/check_conditions.lyr).
Inspect one file through the same rule with its repository path.

~~~console
{ printf 'lyren/lint/lint.lyr\0'; cat lyren/lint/lint.lyr; printf '\0'; } |
  lyr exec --native .x/lint/core/style.lyr
~~~

### Width feedback

This repository enables [code width](../../.x/lint/core/code_width.lyr) with
the `lint_code_width` task in [the workspace](../../.config.lyr). It reports
L8 without per-file settings, in every `.lyr` file and in the blocks of
Markdown whose fence names `lyr`. Run `./x lint_code_width` or `./x check`.

For standalone L6 feedback, put `// lint: width=88` exactly on the first line of a source file to enable
L6. Use the usual `lyr lint FILE` command. The directive is an ordinary comment
to the compiler. Leaving it out keeps L1 through L5 unchanged.

L6 points to the first code byte beyond column 88 on each line. A name
crossing the boundary gets a warning at 89, even when that byte is inside
a UTF-8 character. If whitespace or a quoted literal crosses it, the next
code token gets the warning. Comments, quoted text and trailing whitespace
alone never trigger L6. Columns are one-based byte positions, including
one byte per tab. They do not measure
Unicode display cells. CRLF counts as one line break. A leading UTF-8 byte
order mark may precede the directive or the first declaration. It counts
as three bytes in diagnostic columns and contributes no indentation.

Try moving long arguments onto aligned lines. For a repeated group of
arguments, give the group a type or extract a helper with a clear purpose.

```lyren full
let env.core.(bool.(bool, false, true), num.(u32))

let choose : (bool, u32, u32) -> u32 :=
  | (enabled, when_enabled, when_disabled) -> match enabled with
    | true  -> when_enabled
    | false -> when_disabled
```

The lint pass emits diagnostics only. Layout does not reflow long lines
or split literals. See the [native fixtures](../../tests/tooling/README.md)
for boundary cases and the rendered L6 warning.
