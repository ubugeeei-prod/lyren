# Completion

In a source of the full dialect `textDocument/completion` offers what the name in front
of the cursor may become. [completion.lyr](completion.lyr) lists the names in scope that
start with the letters already written: the locals from the innermost one on, then the
declarations and imports of the document, then the words of the prelude. A name that
another one hides is not in the list. Take this source, with the cursor at its end:

```text
let counter := (start : u32, step : u32)

let main := | () -> (let count := 1; coun
```

The editor offers `count` and `counter`, just as it would with a closing
parenthesis behind the cursor. A name that introduces something has no
list. A label that declares a field has none either.

A dot triggers [field completion](member_completion.lyr) on a simple name
whose annotation resolves to a record in this document.

```text
let person := (name : u32, nation : u32, age : u32)

let f := | (p : person) -> p.na
```

At `p.` the editor offers all three fields. After `na` it offers `name`
and `nation`. It skips an exact match unless the edit removes a suffix.
Each field costs a step even when its name fails the prefix test.
The receiver can also take its annotation from the input of a function
signature. A shadowing local without an annotation, an imported type or a
chain of selections gives no fields.

For a missing member just behind a dot the host tries a temporary name
past the cursor. It never enters the replacement range or the document.
Other requests still see the syntax error until the client supplies a name.

When the parser reports only missing closing delimiters at the end of the
name under the cursor, the host asks `lsp_names` for a trial source with X.
The request has the same packet as C. The filter takes up to 64 groups
or arrays, inserts their closing signs from innermost to outermost and
preserves the remaining source. This also works before a line comment.
The host passes the new parse to C for that request alone. A parse that
still needs repairs gives no candidates. The editor receives no edits for
the closing signs. Diagnostics and navigation keep using the original tree.

Inside a name, only the letters before the cursor select the candidates. Each
item has a `textEdit` replacing the whole name, with both columns in UTF-16
units. For example, choosing `counter` after `coun` in `count` replaces the
final `t` too. At the end of a name the editor gets the label and kind alone.

Two clauses can bind the same name with different spellings. For instance, one
can write `é` as a single scalar and the other as `e` followed by a combining
accent. References use [NFC identity](../.x/spec/03-syntax.md) within each clause.
Completion matches the prefix in bytes against the spelling in that clause and
offers that spelling.

An answer looks at 1,024 names at most. If there are more, it has `isIncomplete`, so an
editor asks again behind the next letter. An answer that lacks names changes nothing else:
the checker, the formatter and a build do not read it.

For a file that parses, `lyr complete [--steps N] LINE COLUMN FILE` prints the
same list, with N in place of 1,024. Close the group in the example first.
LINE and COLUMN count from 1, as in an error message. The column counts Unicode
scalar values, so a supplementary character counts once. The CLI converts that
column to the byte offset used by the completion filter. LSP requests keep their
zero-based UTF-16 positions. The column gives the first byte behind the name.

```console
$ lyr complete 3 42 FILE
count local
counter type
```

A line has a name and what it is: `local`, `function`, `constructor`, `type`, `value`,
`import`, `field` or `word`. A note on stderr says if the steps ran out. The command
still exits successfully.

## Candidate traversal

[The name filter](completion.lyr) captures the locals during its scope walk.
[The traversal](candidates/choices.lyr) keeps the prefix and the kind of edit
in a query. Its progress counts visits, tracks the skipped names for shadowing
and remembers whether a candidate reached the list. A skipped name still
costs one step. Entering a prelude row skips the module name for free.

Spending the last step on the last field finishes a field search. For
prelude words the filter needs a step left to look past a nonempty row.
Run `lyr exec lyren/lsp/candidates/spec.lyr` to check both boundaries,
the order of candidates, exact field matches and prefix filtering.

## S0 declarations

While editing S0, type part of a name to complete a top-level declaration
in the current file. For example, at `coun` below the server offers
`counter` and `count` even before the use checks.

```text
let {pub} counter := 0

let main := | _ -> coun

let count : u32 := 1
```

[Completion](s0_completion.lyr) uses the same column-one `let` and
parenthesis rules as definition lookup. It looks for the colon of a type
or of `:=` on the declaration line. It skips dotted imports, comments,
quoted text and local bindings. The items give spellings in source order.
They make no claim about which binding a shadowed name will reach.

The prefix before the cursor chooses candidates. Each edit replaces the
whole word, including a suffix after the cursor. Each spelling appears
once. More than 1,024 matches set `isIncomplete` on the first 1,024.
Configurations and dependent sources get no S0 candidates.

## Math symbols

In either dialect, a backslash followed by lowercase ASCII letters asks for
[math symbols](README.md). The letters before the cursor select the list. If
the whole word is a mnemonic or the start of one, the edit replaces it along
with the backslash. With the cursor after `n` in `\neg`, both `¬` and `∉`
replace all four characters.

A backslash alone replaces only itself. When the following letters cannot
continue the mnemonic, they stay in the document. Choosing `π` just after
`\pi` in `\pivalue` leaves `πvalue`.
