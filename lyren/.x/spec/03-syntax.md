# Source profile 1

[02 · Source, binding and evaluation](02-language.md) · [Contents](README.md) · [04 · Typed clauses and uniform definitions](04-typed-clauses.md)

Pin [Unicode 17.0.0](https://www.unicode.org/versions/Unicode17.0.0/)
including its UCD, NFC, XID properties and default extended grapheme
boundaries. Store the profile in the edition and parser cache key.
Do not use the host locale. Updating Unicode requires a new profile and
a report of changed token boundaries, collisions and resolved names.

## Tokens and source spans

Scan UTF-8. Preserve bytes and half-open byte offsets in the exact file
revision. Accept a leading BOM as trivia. Consume one invalid byte per
error token. Never silently repair invalid input in a compiled module.
Map line and UTF-16 editor positions at the boundary. CRLF counts as
one source line break. Reject edits splitting a scalar or surrogate pair.
A grapheme can span multiple scalars.

Normalize identifiers to NFC for identity. Require XID_Start or underscore
then zero or more XID_Continue or underscore. Reject default ignorables
and bidi controls in identifiers before normalization. A lone underscore
is the wildcard. No case folding in identifier lookup. Keep raw spellings.
A duplicate normalized declaration is an error. Do not normalize strings.
Reserve these symbols outside literals and comments. Each one and its
ASCII input spelling are the same token and lead to the same term.

| Symbol | ASCII input | Formatter prints |
| --- | --- | --- |
| ∀ | forall | ∀ |
| ∃ | exist | ∃ |
| ≤ | <= | ≤ |
| ≥ | >= | ≥ |
| ∧ | && | ∧ |
| ∨ | &#124;&#124; | ∨ |
| ¬ | ! | ¬ |
| → | -> | the spelling in the source |

Equality is the single equals sign and has no other spelling. The
[next dialect](10-elaboration.md#binding-update-and-equality) has no `==`.
Report one with a message that names `=`. Other mathematical symbols need
an explicit operator introduction. Recognize reserved compound tokens
before single ones. Follow [bar boundaries](05-bars.md) before scoped precedence.

## Literals

One double quote opens an ordinary string. Two adjacent quotes alone
denote empty text. A maximal run of n >= 3 double quotes followed by
a newline opens a multiline string. Close with exactly n on its own
line after optional horizontal indentation, followed by whitespace,
punctuation ending the expression or EOF. Shorter runs inside are data.
Remove the opening and final framing line breaks and the closing
indentation prefix from every nonblank content line. Reject insufficient
indentation. Blank whitespace-only lines become empty. Preserve interior
line endings. A raw prefix disables interpolation and escape decoding.
For an embedded raw quote use a longer multiline delimiter.

Ordinary escapes are backslash, either quote, dollar, n, r, t, 0 and
u{H} with one to six hex digits naming a scalar. In bytes also permit
xHH for one octet. Encode scalar escapes in bytes as UTF-8. A character
literal contains one decoded scalar. For interpolation push expression
mode at `${`, track brace nesting, comments and embedded literals, then
resume the enclosing literal after the matching brace. An unmatched
delimiter creates an error node. Never synthesize a valid expansion from
a recovered expression.

In the next dialect `\xHH` is exclusive to byte literals. Reject it in
ordinary `str`, `string` and character literals for every octet, even
`\x00` and `\x41`. Use `\0` or `\u{0}` for a text NUL. A raw literal
preserves the backslash. Check [runtime UTF-8](14-data.md) separately
from [literal conformance](../../../tests/README.md#which-dialect-to-use).

## Layout of sequences

This rule is planned. No compiler reads it yet: line breaks separate nothing
today, and a [sequence](02-language.md#grouping-and-evaluation) needs its
parentheses and semicolons.

A sequence that stands on lines of its own will drop both. The columns then
say what the signs say now, and nothing else. A block is another spelling of
the explicit form, with the same tree, types and machine code.

```text
let count :=
  | (n : u32) : () ->
    match n with
      | 0 -> ()
      | _ -> count (n - 1)
    line (48 + n) 10
```

is the same as

```text
let count :=
  | (n : u32) : () -> (
    match n with
      | 0 -> ()
      | _ -> count (n - 1);
    line (48 + n) 10
  )
```

1. The `->` in front of a body and the `:=` in front of a value open a block
   when they are the last token of their line. The arrow of a type opens
   none. The number of spaces before the next token is the column of the
   block. A token inside a line never sets a column. If the next token is a
   bar, no block opens: clauses and arms are not steps.
2. Compare the first token of each later line with the innermost block. At its
   column the next step begins, as after a semicolon. Further right the line
   continues the step. Further left the block ends, and the line has to stand
   at the column of a block around it.
3. A line that starts with `|`, `|>` or a closing sign always continues. A bar
   goes to the list that [chapter 5](05-bars.md#parsing) gives it to, at any
   column, and ends the blocks that opened in the arm before it. So an inner
   match keeps its parentheses when an arm of an outer match follows.
4. Inside parentheses, brackets and braces, do not compare lines with the
   blocks around them. A comma, a semicolon and the closing sign end the
   blocks that opened inside.
5. A block stands further right than the block around it, and further right
   than column 0, where declarations stand. Otherwise the body is missing.
6. Only spaces indent the lines of a block. A tab in front of their first
   token is an error. Blank lines and comments have no column.
7. A block of one step is that step, without parentheses. So the explicit
   sources of today keep their meaning.
8. No block ends because the next token would be a syntax error. The places
   above are the only ones.

The explicit form stays, for one line as in `(line a b; line 33 10)` and for
generated code. A semicolon belongs to the innermost parentheses. In a block
without them it is an error.

A step can hold a block, continue on deeper lines and end in a pipe:

```text
let main :=
  | (_ : u32) ->
    greet ()
    let total :=
      40
        + 9
    total
      |> line 58
    match total with
      | 49 ->
        line 79 75
        line 33 10
      | _ -> (line 78 79; line 33 10)
    write 46
```

These are errors:

```text
let main :=
  | (_ : u32) ->
    line 65
    66
```

`line 65` still needs an input. Its argument belongs further right.

```text
    40
    + 9
```

A step cannot start with `+`. An operator belongs further right too.

```text
      line 65 66
    write 67
```

The second line ends the block and stands at the column of no other one.

```text
let limit :=
let main :=
```

The body of `limit` is missing. The error is there and not in `main`.

```text
    line 65 66;
    write 67
```

This semicolon has no parentheses around it. The line break is enough.

```text
    let total := 49
```

A block ends with its value, so its last step is no `let`.

### Order of work

1. S0 reads `()` and `a; b`. Functions and builtins that only act return `()`.
2. The next dialect and C0 read blocks. Each example above is a test beside
   its explicit form, and both give the same tree or the same image. The
   [editor contract](05-bars.md#editor-contract) puts each token on a line of
   its own at column 0, where no block opens.
3. The formatter prints a group of several lines behind `->` or `:=` as a
   block and leaves groups on one line alone. It converts the tree.

Arms are not part of this. Two questions are open:

- Whether a value may be dropped without a sign. `line 65` above is an error
  in S0, where the left side of a semicolon has type `()`. In the next dialect
  a sequence drops [any value](02-language.md#grouping-and-evaluation), so a
  line at a wrong column could change a program in silence. One rule for both
  dialects would ask for `()` and take `let _ :=` for the rest.
- Whether a line that starts with `|>` or a bar may stand further left than
  the arm it continues. The formatter never prints one. An error now would
  keep that place free for a rule about arms later.

## Scoped extension

Parse imports and declarations with the base grammar. Only an explicit
syntax projection activates a grammar for subsequent forms in its scope.
Resolve operator groups by the declared partial order. Reject cycles,
unrelated mixed groups and competing complete parses. An extension cannot
replace built-in delimiters or consume the next declaration. Cache negative
lookups as well as selected grammar identities. Hygiene uses fresh scopes
per expansion. Each generated span records its call, definition and
originating input spans. Report the nearest user span first.

Use the same checked evaluator as comptime with syntax input and tracked
dependencies only. No ambient reads or process access. Profile 1 allows
64 nested expansions, 1,000,000 evaluator reductions and 65,536 emitted
tokens per top-level invocation including descendants. Charge a reduction
per core contraction and per scalar processed by primitive scans. Charge
before execution and on cache hits by recorded logical cost. Limit
exhaustion yields an incomplete expansion and no interface. For an edit,
restart at an unchanged lexical state and reuse a suffix only after
matching its full mode stack, grammar identity and remaining input.
Require equivalent trees, names and spans to a clean parse.
