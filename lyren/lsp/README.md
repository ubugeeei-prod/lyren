# lyr lsp

Launch the server with `lyr lsp` using standard input and output. It
accepts LSP Content-Length framing with CRLF headers and UTF-8 JSON.
Positions use zero-based lines and UTF-16 character offsets. Some editors
start every server with `--stdio`, which changes nothing here. Any other
argument is an error.

The server keeps unsaved buffers by URI. Full replacements and incremental
ranges are accepted. Ranges within a notification apply in sequence. A
character past the end of a line means the end of that line. A stale document
version discards the entire notification, and so does a malformed range, a line
that the document does not have or a character inside a surrogate pair.
Closing a document releases the buffer and clears published diagnostics.
An invalid Lyren program remains editable.

Type `\` and select a math completion to replace the mnemonic at the
cursor. For example, `\neg` inserts ¬, `\forall` inserts ∀ and `\lambda`
inserts λ. The server offers 29 symbols without running the checker.
This input aid does not change which tokens the compiler accepts.

The server lints each snapshot with the built-in linter. It checks a file
named `.config.lyr` as `lyr check` does: the front end for
[configuration modules](../compiler/build/) checks it after the packaged
prelude without running it, so a rejection such as C12 for a module without
a root sits in the module. Ordinary source uses the
[same grammar selection as the CLI](../compiler/dependent/#selecting-a-grammar).
Standalone S0 env.test files are linted only. The server never executes
tasks, tests, user programs or [repository lint rules](../lint/README.md).
Whole-document formatting returns edits without writing files. A source in the
[full dialect](#sources-in-the-full-dialect) has tools of its own.

The server decides for each document as [`lyr check`](../build/next.md#dialects)
does: the first `.config.lyr` around the file that names a dialect counts, a workspace
that names none has S0 sources, and a file outside of every workspace is in the full
dialect. It never infers the dialect from a text. A document without a file, such as
`untitled:1`, counts as one in the directory in which the editor started the server.
The server asks [the driver](../cli/editor.lyr) when a document opens and keeps the
answer. When the client saves a `.config.lyr`, the next request of each document asks
again. If a configuration is wrong, the document shows that error alone, at its first
`let`. A client that sets `dialect` to `"full"` or `"s0"` in its
`initializationOptions` chooses for all of its documents, as `--dialect` does on the
command line, and any other value leaves the session uninitialized with InvalidParams.

`textDocument/hover` runs the [type query](../compiler/) on the latest
accepted snapshot for the requested URI. Clients that list Markdown first
in the hover formats get the signature as a fenced Lyren block. Other
clients receive plaintext. Both responses contain
`name : type` and a UTF-16 range covering that occurrence, excluding its
end. Moving off an identifier, splitting a surrogate pair, or hovering
outside the buffer returns `null`. Malformed positions and requests for
closed documents return InvalidParams. If the fragment fails analysis,
including for incomplete or non-ASCII input, hover returns `null` and
does not reuse facts from earlier versions.

For dependent source the checker also reports the name that introduces
each occurrence: the declaration it declares or uses, or the binder of
a parameter, even where that parameter hides a declaration with the same
spelling. Hover shows the `///` block that [lyr docs](../build/docs.md)
reads above a declaration, so the comment of `pick` below appears at its
declaration and at every call. Binders have no documentation.

```lyren
let word : type 0 := u32

/// Pick a word.
let pick :=
  | (x : word) (y : word) -> x
  | (x : word) (b : bool) -> 0

let main : u32 -> u32 := pick 4294967295
```

Markdown lists the two signatures of `pick` on separate lines at its
declaration. At the call it shows the first signature and *clause 1 of 2*
below it. Plain text keeps the single line of `lyr types` and the comment.

In S0 a name spelled like a top-level declaration always uses it,
because C0 rejects a local that reuses a top-level name (E17) and a
second declaration of one (E15). S0 binds locals only inside
parentheses, so the router takes the `let` in column one outside them,
skipping comments and quoted bytes. A comment above a local `let` is
never shown.

A blank `///` line parts paragraphs. Leading blanks and CRs are dropped,
tabs become spaces and other control bytes become U+FFFD. Hover shows at
most 4,096 bytes of documentation, then an ellipsis. Markdown escapes
every ASCII punctuation byte of the comment, so it shows literally and
cannot form links, images, code or HTML. Place the block directly
above `let {pub} name` just as for a private binding.

`textDocument/definition` finds the same name as hover and returns its
range in the same document. In the example above, a definition request
on `pick` in `main` gives line 3, characters 4–8. A dependent parameter
goes to its binder. An S0 local, or a name without a checked
declaration, gives `null`. Positions and closed documents fail as for
hover.

`textDocument/references` lists every occurrence introduced by that same
name, in source order, and leaves the name itself out unless the request
includes the declaration. `textDocument/documentHighlight` returns the
same occurrences as text highlights. In S0 they cover top-level names
only. A reply lists at most 4,096 occurrences. Each one continues the
line and column count of the previous one, so a reply costs one pass
over the source.

Inlay hints are opt-in. A client that sets `inlayHints` to `true` in its
`initializationOptions` gets `inlayHintProvider`, and
`textDocument/inlayHint` then shows the type of each name that a `let`
declares without one. The hint sits right after the name and reads as
the annotation would, so `let answer := id u32 42` shows `: u32` after
`answer`. It has kind Type and padding on its left. Clauses spell their
own types, and patterns, typed lets and parameters get no hint. A reply
covers the requested lines, shows at most 4,096 hints and cuts a type
after 40 bytes with an ellipsis. The rows are those of hover, so a
rejected snapshot has no hints. Without the option the method is not
found.

The current server handles one request at a time. It has no indexing,
identifier completion or rename. Frames are limited
to 8 MiB and headers to 8 KiB. The individual Lyren tools have smaller
source limits. The server publishes up to 200 lint findings per snapshot.

For the standalone Linux host, see the [native build and stdio tests](native/).
It uses the workspace's prebuilt tools and starts directly on standard input.
To connect an editor, run `lyr editor setup` as described in
[Editor setup](../editors/).

## Imports

A source whose first `let` is an import is checked as
[one file](../build/packages.md#one-file), together with the files that its
imports lead to. The server starts `lyr` for that. The path in a `file:` URI
decides the workspace and the module, and a document with another URI belongs to
no package. The text is that of the buffer. The other files and the
configurations are read from the disk again after every edit, so a change of
another file counts once it is saved. A configuration is evaluated as in a build,
where it cannot read or write, and nothing else runs.

An error in the buffer has its place there. One in another file or in a
configuration stands at the first import, and its message starts with the file
and the place, as in `base/base.lyr:5:28  error[E19] Unknown identifier`. Hover,
definition and the other requests know the names that the buffer itself declares.
For an imported name they answer `null`.

A document in the full dialect is checked as [one unit](../build/next.md#units) with
the files that its imports lead to, by the same rules. The message then keeps the code
of the finding, as in
`app/greeting.lyr:3:17  error[N30] Expected string, found u32`. A module that no
file has is N31 at its import. The server runs nothing of the program, so a comptime
expression without a value is found by `lyr check` alone.

## Sources in the full dialect

The [syntax library](../syntax/) parses each snapshot. Every missing
node, unexpected token and invalid token of a recovered tree is an error
at its UTF-16 range, and the built-in linter adds its warnings as usual.
A missing node has zero width at the end of the token before it. For
`let f := | x -> x | y` and `let g := 0` on the next line, the clause
`| y` lacks its arrow and body, so N2 and N3 sit at line 0, character 21,
and `g` keeps no error.

The [next-dialect checker](../elaborate/) then checks a complete tree
without running it, and its first verdict adds one item, or one for each arm
that [lacks its parentheses](../syntax/ungrouped.md#arms-of-several-steps). It covers
the outermost node that starts at the verdict's offset, or the operator
there that the dialect does not have, `==` or `!=`. So for
`let f := | (x : u32) : u32 -> x` and `let n : bool := f 1` two lines
below, N30 covers `: bool` at line 2, characters 6 to 12. An accepted
unit adds nothing. A recovered tree keeps its syntax errors alone, since
the checker never rejects one. If the document
[imports](#imports), the checker reads the other files too.

| Code | Severity | Verdict |
| --- | --- | --- |
| N30 | Error | A rule rejects the unit, as in `Expected u32, found string`, or no candidate is chosen, as in `More than one clause fits. Write a type that chooses one` |
| N31 | Hint | The checker does not support a form yet, as in `Not checked yet: unsupported pattern`, or an input [lacks its type](#an-input-without-a-type) |
| N32 | Warning | A [checker limit](../elaborate/limits.md) stopped it, as in `Not checked: the checker's nesting limit was reached` |
| N33 | Warning | The checker gave no verdict, as after a trap, or its [two replays](../audit/README.md) of a proof disagree |

The message of N30 comes from one of three places, and the first that has words is used:

1. [verdicts.lyr](verdicts.lyr) knows an old or foreign form by its place alone, such
   as the direction `"import"`, and [operands.lyr](operands.lyr) one with an operator.
   For `n / 2` between integers it says `Integers have no /, since it would not say how
   it rounds. Write div n 2 to round down, or quot n 2 to round toward zero`.
2. [reasons.lyr](reasons.lyr) words the [reason](../elaborate/README.md#reasons) that
   the checker noted, with the types or the names that belong to it, as in
   `Nothing here has the name heigth. A similar name is height`. If a module of the unit
   gives the name, [imported.lyr](imported.lyr) writes the import instead, as in
   `Nothing here has the name cons. Import it with let env.std.list.(cons)`. Behind
   `let env.std.list` the name `list` is that of the module, so for the type it says
   `Here list names the module alone. Import the list in it with let env.std.list.(list)`.
   For `a = b` where a bool is needed it gives the decision to write, as in
   `This = is a condition for a guard and gives no bool. Write decide_bool (a = b)`. Of a type
   that lacks a field [names.lyr](names.lyr) names the similar one or all that the type
   has, as in `The type box has no field height. Its fields are width and depth. Use one
   of them or add height to the type`. Of a proof that a place lacks
   [operands.lyr](operands.lyr) says what it is about, as in
   `Nothing shows that the index n is below 4, the length of codes`.
3. The first file knows what a rule without a reason always means, as in
   `Nothing shows that the calls of count end` for the termination check.

Before all three [uneven.lyr](uneven.lyr) looks for a clause around the verdict that has
another number of inputs than the written type or the clause beside it, since what the
checker finds after that seldom names the cause. In `| cons (h, t) d` it says `This clause
takes 3 inputs, and the written type has 2. A pattern with a payload stands in parentheses:
write (cons (h, t))`. This also holds for N31, and the code of the verdict stays.

Even before that [cut_arms.lyr](cut_arms.lyr) and [last_arms.lyr](last_arms.lyr) look for an
arm whose `;` ends the `match` or the function around it, since its other steps
[need parentheses](../syntax/ungrouped.md#arms-of-several-steps). The first one knows it by
the bar of the next arm. The second one takes what the checker found, such as an arm that
gives `()` and not the value of the `match`. Each such arm has an item, so here a verdict
may add several. They name the change that fits the lines:

```text
An arm with several steps needs parentheses, since a ; ends the match. Write (log "a"; log "b")
This ; ends the match. Steps on lines of their own need none, so remove it
This ; ends the match. An arm ends without one, so remove each ; in front of a |
```

Only a message without any of them names the check, as in `Rejected by the type check`.
If the place is an input that starts its line at the column of the step around it,
[next_step.lyr](next_step.lyr) adds `If the next step starts here, write ; before it`,
since `log 1` above `log 2` in parentheses is one call. It does not in a tuple or in
brackets, where a comma would be missing.
A message says what is wrong in the words of the source and then, if there is one usual
way out, the step to take. A step that suits few programs comes last and says when. It
states only what the checker knows: when a type has no spelling, or two types read the
same, the line leaves that part out, and it shows a guard only if that one proves the
place. For a hole of a text N31 also names what the hole holds, and a function there,
which never has a text, needs no other words:

```text
Not checked yet: unsupported expression. A text shows numbers and texts, and this is a value of type bool
A text shows numbers and texts, and this is a function, u32 -> u32. An input may be missing
```

### An input without a type

Where nothing tells the type of an input, the source has to write it. So N31 names the
input and what to write in its place, from what the checker
[found out](../elaborate/awaited.md) about its uses. [awaited.lyr](awaited.lyr) words it:

```text
Nothing before x tells its type. Write (x : u32), or another type of numbers
Nothing before x tells its type. Write (x : a), where a stands for any type
Nothing before a tells its type. Write (a b : ref person)
Nothing before n tells its type. Write it there, as in (n : u32)
An input of type ref string has to write it. Write (n : ref string)
```

Inputs behind it that lack a type too stand in the same line, and those of one type share
the parentheses. What nothing tells reads `u32`, and `as in` says that this is only an
example. A type of a module that is imported as a whole keeps the name of the module, as
in `list.list u32`. Where one type is not enough, since a function calls itself, has
several clauses or takes a pattern, [signatures.lyr](signatures.lyr) gives the type of the
whole function:

```text
A pattern does not tell the type of its input. Write the type of the function, as in let code : colour -> u32 :=
```

The [transcript](../../tests/next/untyped/transcript.txt) shows each form.

### In the command

`lyr check` shows the same items with the same codes, as errors or
warnings. Only a missing `)`, `]` or `}` reads differently there, since a line of it
shows one place alone. It stands at the sign that nothing closes, as
`This ( has no ) that closes it. Since times takes 2 inputs, write (times 2 3)`.
[inputs.lyr](inputs.lyr) counts these inputs in the tree, as no checker sees a unit with
an open group. It says so only of a name that the unit declares once and binds nowhere
else, whose result cannot be a function, and only for the first 12 calls that it looks
up in a unit, since each look reads the whole tree. Every other row ends with
`Write ) where it should end`.
If the `)` stands in a string that never ends, as in `f ("a)`, only the error of the
string is shown. The command also asks the [group filter](../elaborate/README.md#recursive-groups),
whose N31 for `let {package} n := 3` is `Not checked yet: unsupported visibility`. At
the name of a public binding `of the type that this name has` follows.

A missing `)`, `]` or `}` also carries related information at the token
that opened its group, which may lie lines before the end of the group.
Each names its own closer, so `a[1` and `[2, 3` lack `]`, which
"The brackets open here" points back to. In
`let f := (1 +` and `  (2` on the next line, both closes are missing
at line 1, character 4. One points to the `(` at line 1, character 2,
and the other to the `(` at line 0, character 9. Only a client that sets
`relatedInformation` to `true` in its `publishDiagnostics` capability
gets it. Related information repeats the document URI, so the items of a
URI over 4,096 bytes have none.

| Code | Error |
| --- | --- |
| N1 to N13 | Missing clause header, arrow, body, operand, closing delimiter, `with`, arms, name, `:=`, value, quantity, comma or semicolon. A `=` in place of `:=` is N9 at the `=`. The body of a [handler scope](../syntax/README.md#grammar) is the one in parentheses after its handler |
| N14 | A token that cannot continue the expression, as the second `:=` in `let x := 1 := 2`. An update alone in an arm, as in `\| 0 -> x := 1`, is N14 at its `:=`, since only `(x := 1;)` is a sequence. If other steps of the arm follow it, the message asks for parentheses around all of them. A `;` in no parentheses is N14 too, and the message says [what makes it needless](../syntax/ungrouped.md), as `A clause ends without a ;. Remove it` |
| N15 | An invalid token: an unsupported character, or a string that the [lexer](../syntax/README.md) cannot finish, which spans from its quote or `raw` prefix. Such a string is unterminated, a run of three quotes without a line break, a multiline string with a line indented less than its closing quotes, or one without a closing line, which runs to the end of the input. A printable ASCII character names itself, as in `Unsupported character $`, and any other its code point, as in `Unsupported character U+00A0` for a no-break space. A character that reorders the text around it is invalid in a comment, a string and a name, and the message gives the escape, as `U+202E reorders the text around it. Write \u{202E} in a string` |
| N16 | A missing handler after `with`, as in `with 3 (x)` |
| N17 | A line in a [block](../.x/spec/03-syntax.md#layout-of-sequences) that starts at the column of no step, or behind a tab, at its first token. A bar, a `\|>` or a body further left than what it continues names the column to use. If the bar goes on with a list outside of the `match` above it, the message names the function and [the `match` that lacks its parentheses](../syntax/ungrouped.md#clauses-behind-a-match) |
| N18 | A missing `(` in front of the constructors of a type, or of several steps whose first one stands on the line of the `->` or the `:=`, or of an arm whose first `;` ends the `match` around it. The message says where the `)` belongs, as `The constructors of a type stand in parentheses. Write ( here and ) behind the last one, line u32` |
| N19 | A missing node of a kind the editor does not name yet |
| N20 | The parser stopped without a result |
| N21 to N28 | A [parser limit](../syntax/README.md#limits-and-cost), numbered 20 plus its reason, at the offset where the parse failed |

A limit publishes that error alone, since a failed parse has no tree. A
snapshot shows at most 200 syntax errors. Definition, references,
highlights and inlay hints answer `null` for a next-dialect source,
whose facts the editor does not read yet.

Hover over a string literal shows its contents as the
[syntax library](../syntax/README.md#literal-contents) reads them, in
plain text over the UTF-16 range of the token: the counts of bytes and
scalars, then the contents spelled as a literal. Escapes are decoded and
shown again, and so are controls and the characters that the quick fixes
below replace or delete, as `\u{H}`. So `"a\tb\u{202e}é"` shows
`Contents: 8 bytes, 5 scalars` and that literal, `raw "\n${x}"` shows 6
bytes spelled `"\\n${x}"`, and a multiline string shows its lines without
the framing line breaks and closing indentation. The counts tell apart
texts that look alike: `"e\u{301}"`, an e and a combining acute, shows
3 bytes and 2 scalars, while the precomposed `"\u{e9}"` shows 2 bytes
and 1 scalar. Both are one grapheme, which the hover does not count,
since the syntax library has no segmentation of the pinned Unicode
profile. The string after the name `bytes` reads as a byte literal,
which also takes `\xHH`, and its octets need not be UTF-8, so it counts
bytes alone and every byte outside printable ASCII shows as `\xHH`:
`bytes "a\u{e9}"` shows 3 bytes spelled `"a\xC3\xA9"`. A literal over
4,096 bytes shows its first 4,096 and an ellipsis, without counts.

Hover over a numeral shows its IEEE bits as the syntax library's
[numeral reading](../syntax/numerals.md#ieee-bits) gives them, rounded
once to nearest, ties to even, from the exact decimal value: one line for
each of binary16, binary32, binary64 and binary128, with the bits in hex
and `exact` or `inexact` and any underflow or overflow. So `0.1` shows
`binary32 3dcccccd inexact`, and `65520` shows `binary16 7c00 inexact,
overflow`. A width that numerals.lyr cannot read is left out. A numeral it
reads at no width, as one of more than 380 digits, answers `null`.

A last line names the fixed integers of 8, 16, 32 and 64 bits that hold
the value, unsigned and then signed, as the syntax library's
[integer check](../syntax/numerals.md#fixed-integers) decides it: the sign
counts before the range and nothing is truncated. So `128` shows
`Fixed integers: u8 u16 u32 u64 i16 i32 i64`, `65520` leaves out `i16`,
`2.0` fits all eight and `18446744073709551616` reads `none up to 64
bits`. A hex numeral reads the same way, so `0x1.8p+1` shows the bits of
3, as `binary32 40400000 exact`, and `0xff` leaves out `i8`. A minus
written right against the numeral belongs to it, as the
[data chapter](../.x/spec/14-data.md) reads `-128`: hovering over the
digits shows `-128`, its bits with the sign set, and `i8 i16 i32 i64`,
over both tokens. A minus a space apart is an operator, and the hover
keeps the numeral. A value with a fraction reads `none, the value has a
fraction`.

Inside a hole the literal of its expression answers, so in
`"x${1.5}y${"in"}"` the `1.5` shows its bits and `"in"` its contents,
also in a hole of a string in a hole. Hover anywhere else, or over the
rest of a literal with a hole or over one with a rejected escape,
answers `null`, since such a literal has no contents before it runs.

Formatting a next-dialect source runs the same filter as
`lyr fmt`. A source gets its [layout](../syntax/README.md#layout)
with [related lines aligned](../fmt/README.md#alignment) as one edit of the
whole text, so `let b :=` and `| x -> x` on the next line become `let b :=`
and an indented `  | x -> x`. A declaration that
did not parse keeps its bytes in that edit, and a source with no other
declaration gets none, since an uncertain region is never rewritten. A
parse limit
fails with the formatter's line, such as
`Depth limit at byte 16`. So does a source with a character that
reorders text, as the formatter never writes one.

The same tree, even a recovered one, answers `textDocument/documentSymbol`,
`textDocument/foldingRange`, `textDocument/selectionRange` and
`textDocument/codeAction`. For a source in S0 they answer `null`. Each top-level
declaration is a symbol over its whole span that selects its name, after a scope such as
`{pub}`. Its kind reads the syntax alone: clauses make a Function,
`new` a Struct, a group of constructors an Enum, a selection such as
`let env.std.default.(default)` a Module, and any other value a
Constant. A module header and an import from a module of the same source
have left the [linked tree](../elaborate/modules.md), so they are
no symbols. A declaration over several lines folds after its first line.
A reply lists at most 4,096 entries.

A selection grows from the innermost node around a position through
every larger span to the whole source, so in `let f := | x -> (x + 1)`
the `x` inside the group grows to `x + 1`, `(x + 1)`, the clause and
the declaration. A node that ends right at the position counts when no
node holds it. In `(_ - _)` a hole grows to `_ - _` and the group, but the
call of such a name with both inputs is an infix expression in the tree, so
there a position in the name selects the call first. A request names at most
64 positions, each inside the text and off a surrogate pair, or it fails with
InvalidParams. A parse limit or a configuration gives `null`.

`textDocument/codeAction` offers quick fixes.
For each missing node inside the requested range whose token has one
spelling, a fix inserts it at the node's position: `->` after a header,
the `)`, `]` or `}` of a group, `:=` after a name, the comma of a one-field
product and the semicolon after a step. A missing header, body,
operand or value needs its author, and so does `with`, since the match
subject before it may have taken a bar. A `=` that stands for `:=` is replaced.

An invalid token that is a character the eye may not see also gets a
fix over its UTF-16 range. A space replaces one that spaces text: the
no-break space U+00A0, U+1680, U+2000 to U+200A, U+202F, U+205F and the
ideographic space U+3000. A format control is deleted: the bidirectional
marks, embeddings, overrides and isolates U+061C, U+200E, U+200F, U+202A
to U+202E and U+2066 to U+2069, and the zero-width U+200B to U+200D,
U+2060 and U+FEFF. So `let a`, U+202E, `b := 1` offers `Delete U+202E`
beside the missing `:=` after `a`. A fullwidth form U+FF01 to U+FF5E, as
an input method types it, becomes the ASCII character U+0021 to U+007E
that Unicode relates to it, and a curly double quote U+201C or U+201D
becomes `"`, so `（1）` offers `Replace U+FF08 with (` and
`Replace U+FF09 with )`. Any other invalid character keeps its error
without a fix. A reply holds at most 64 fixes. Both ends of the
range must lie in the text, the start first.

## Bootstrap interface

Within a frame the B0 router accepts at most 256 KiB of JSON with 20,000
values and names in it. That is room for about 1,100 edits in one
notification. A snapshot holds at most 128 KiB of UTF-8 text. An edit
batch exceeding that bound leaves the snapshot unchanged. These limits
keep the message, the rows that [`encoding.json`](../std/encoding/README.md#json)
makes of it and the region for the edits in 1 MiB.

An edit costs the lines between it and the one before it and the text from
the start of its line to its end, but not the whole text. So the largest
batch from the top down or from the bottom up fits the instruction budget of
the process if no line is longer than 500 bytes. A hundred edits in no order,
or all in one long line, may exceed it. That also leaves the snapshot
unchanged.

The two S0 filters are modules, and [join.sh](../../.x/join.sh) makes a unit of
the files of each. They share the UTF-16 coordinates, hover ranges and snapshot
framing of `common.lyr` and `response.lyr`.

* The router is [server.lyr](server.lyr) with the modules that it imports,
  among them `encoding.json` of `std` and
  [dialect.lyr](../compiler/dependent/dialect.lyr) of the checker.
  It handles JSON-RPC, lifecycle, document versions and incremental edits.
  It also renders formatter replies and every hover from tool rows.
  `packet.lyr` reads what the host sends, `message.lyr` looks into a message
  and writes the replies that need no tool, `position.lyr` finds a line and a
  column in a text, `snapshots.lyr` applies the edits of a document and
  `next.lyr` routes the requests of a source in the full dialect. `docs.lyr` reads the
  `///` block above a declaration as text and `hints.lyr` keeps the rows of lets without a type. The older
  reader in [json.lyr](json.lyr) is for the conformance corpus and the book.
* The renderer is [render.lyr](render.lyr) over the [checker sources][checker],
  for diagnostics and the rows of dependent hover. The [CLI filter][checker] links the same
  checker with the specializer and has its own request protocol.

Next-dialect sources need five more filters, and a list beside the sources
[names the files of each](../elaborate/README.md#add-a-file). `lsp_parse` is the
[parse filter](../elaborate/parse.files). `lsp_syntax` has the files of
[syntax.files](syntax.files), so it loads the tree image that `lsp_parse` writes
and never parses. `lsp_hover` starts with the same three files and is
[hover.files](hover.files). [query.lyr](query.lyr) holds
what both share: the reply envelope, UTF-16 positions and the search for
the node at an offset. Each filter defines the result of its own
requests. `lsp_check` and `lsp_settle` are the
[checker's two filters](../elaborate/README.md) in the order of its README.

[checker]: ../compiler/dependent/README.md#checker-source-order

A packet is a little-endian u32 byte count followed by that many bytes.
A JSON-encoded ID or URI below is the source of that value in the request,
so a reply repeats what the client spelled.
The router receives a state byte, phase byte and JSON packet. Phase 0
starts a request. A reply of 5 plus a URI asks the host to replay the
request with phase 1 and an extra snapshot packet. An absent snapshot
is empty. A stored snapshot starts with the four-byte document version.
Phase 255 asks for a parse-error response.

Empty replies require no action. Replies starting with 0, 1 or 2 set
the lifecycle state and carry a response. Initialize may instead start
its reply with 16 plus the session flags: 1 for Markdown hover, 2 for
inlay hints, 8 for related information in diagnostics and 16 for a client
that chose the dialect, with 4 for the full one. The host keeps that state
across replies that start with 1 and passes it back as the state byte.
Without flag 16 it sets flag 4 itself for each replay, as the document needs it.
Operations 3 and 4 exit after
or before shutdown. Operations 6–8 carry new snapshots and select the S0,
configuration or dependent checker respectively. For operation 7 the host
joins the text to `configure.lyr` for `configure` and counts the offset of a
rejection from the module, where an offset in the prelude is 0. Operation 14
carries a standalone suite. The host keeps lint and optional template
diagnostics for suites and sends the result to the renderer as operation 6.
Only the router needs to distinguish suites from dependent declarations.
Operation 15 carries a next-dialect snapshot. The host sends request I
and the text to `lsp_parse`, then request C and its tree image to
`lsp_check`, and request C, the checked image and the tree image to
`lsp_settle`, unless the image records repairs: a recovered tree keeps
its syntax errors alone, so the checker does not run for it. It sends
`lsp_syntax` request V, a count byte, at most 32 bytes of the checker's
verdict line and the image. The count is 0 when either filter exits with a
nonzero status or did not run. After a limit failure it sends
request F, a count byte, the first 32 bytes at most of the failure and
the text instead.
`lsp_syntax` writes the diagnostic items, which the renderer copies
before the lint warnings. Bytes 2 and 3 enclose related information,
which the renderer drops for a URI over 4,096 bytes, and byte 1 inside
stands for the document URI, which it writes there as a JSON string.
Operation 18 runs like 15 for a session without flag 8, and the
renderer then drops all related information.
Operation 16 asks for an outline: a request
byte, S for symbols, R for folding ranges, P for selection ranges, A
for quick fixes or H for hover, then the JSON-encoded request ID. For P
the byte offset of each position follows the ID, and for H that of the
cursor, each after a tab. For A the offsets of both ends of the range
and the JSON-encoded URI follow, each after a tab.
The host sends `lsp_hover` for H and `lsp_syntax` for the others that
byte, the rest as a packet and the tree image if the parse succeeded,
and its output is the whole reply. The image is the one that the
snapshot's diagnostics kept, so a query parses only a snapshot without
one, as [the native host](native/README.md#resource-and-failure-behavior)
describes. The five next-dialect filters lie beside
`lsp_server`, and only the child that runs one builds its path, so the
long-lived host allocates no path per request.
Operation 9 drops the snapshot.
Operation 22 follows a saved configuration and drops what the host knows about dialects.
Operation 10 requests formatting and carries a JSON-encoded request ID.
Operation 17 does the same for a next-dialect source, which `fmt_next`
lays out, and the router replies to both alike.
Operations 12 and 13 ask about the name under the cursor in S0 and
dependent source respectively. Both carry a little-endian u32 followed by
the JSON-encoded request ID. Its low 17 bits are the zero-based cursor
byte offset. Bit 17 asks for Markdown, bits 18 to 20 give the query
(hover 0, definition 1, references 2, highlights 3, inlay hints 4) and
bit 21 includes the declaration in references. For definition and
references the ID is followed by a tab and the JSON-encoded document
URI. Inlay hints have no cursor. Their ID is followed by the first and
last requested lines in decimal, each after a tab. The router scans the
current snapshot for each request, so edits can change the grammar.

For replies, the host sends operations 10–12 to the router and 6–9, 15 and 18
to the checker image. The router distinguishes reply operations from lifecycle
states 0–2 by the first byte. Each filter receives the operation byte, the
cursor word for hover, then packets for URI or ID, snapshot and tool
output. Operations 6–8, 15 and 18 also carry a lint packet. Operation 11 reports
formatter failure.

These replies are always operation 12. For S0 the host runs `lyr types`
on the snapshot. For operation 13 it sends the checker image 13, the
cursor word and the snapshot packet. The renderer checks the snapshot and
writes the `lyr types` row of the occurrence under the cursor, if any.
Two columns follow: the byte offset of the name that introduces it, a
declaration or a binder, and the clause a use selected, or 0. A name with
two signatures then lists each one in a column. For references and
highlights the renderer instead writes the offset and spelling of every
occurrence with that origin, and for inlay hints the `lyr types` row of
every occurrence.
The facts packet is empty on analysis failure. The router reads one TSV
row at a time, with a 256 KiB limit per row including LF, and checks the
spelling against the source, also at the declaration offset. It returns
JSON bytes ready for framing.
