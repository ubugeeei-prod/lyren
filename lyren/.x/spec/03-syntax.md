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

Refuse a character that reorders the text around it wherever it stands: in a
comment, any literal, a name, a label or between tokens. These are the twelve
with the property Bidi_Control: U+061C, U+200E, U+200F, U+202A to U+202E and
U+2066 to U+2069. An editor obeys them and shows a line in another order than
the compiler reads it, so a reviewer approves code that is not there. A literal
writes such a character with its escape, as `\u{202E}`, and a raw one cannot
hold it. The error names the character and the escape. The formatter refuses
the source, too. Letters that run from right to left are no such characters and
stay text. The rule holds for every source of the toolchain: S0, `.config.lyr`
and the dependent checker allow only ASCII there anyway.

Normalize identifiers to NFC for identity. Require XID_Start or underscore
then zero or more XID_Continue or underscore. Reject default ignorables
in identifiers before normalization. A lone underscore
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

A [sequence](02-language.md#grouping-and-evaluation) that stands on lines of
its own needs no parentheses and no semicolons. The columns then say what the
signs say, and nothing else. A block is another spelling of the explicit form,
with the same tree, types and machine code. The
[next dialect](../../syntax/README.md#blocks) and [S0](s0/blocks.md) both read
blocks.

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
   at the column of a block around it or, for the `let` of the next
   declaration, at column 0.
3. A line that starts with `|`, `|>` or a closing sign always continues. A bar
   goes to the list that [chapter 5](05-bars.md#parsing) gives it to and ends
   the blocks that opened in the arm before it. So an inner match keeps its
   parentheses when an arm of an outer match follows. A bar inside a line ends
   no block.
4. A bar, `|>` and the body of an arm start no line further left than what they
   continue, also where no block is open. The first bar of a list that starts a
   line sets the column of the list, and its later bars stand there or further
   right. A list, `|>` and a bar that is an operator stand at the column of
   their step or further right. In an arm they stand further right than the list
   of that arm, also in its guard, and so does its body. A line that does not is
   an error, which names the column to use. A list at column 0 asks for nothing,
   so each token can stand on a line of its own.
5. Inside parentheses, brackets and braces, do not compare lines with the
   blocks and lists around them. A comma, a semicolon and the closing sign end
   the blocks that opened inside.
6. A block stands further right than the block around it, and further right
   than column 0, where declarations stand. Otherwise the body is missing.
7. Only spaces indent a line of a block. A tab in front of its first token is
   an error. Blank lines and comments have no column. The formatter keeps a
   comment behind the last step in the block if it starts a line at the column
   of the block or further right.
8. A block of one step is that step, without parentheses. So the explicit
   sources of today keep their meaning.
9. No block ends because the next token would be a syntax error. The places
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
      | _  -> (line 78 79; line 33 10)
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

```text
    match total with
      | 0 -> match rest with
        | 0 -> 1
        | _ -> 2
      | _ -> 3
```

By chapter 5 the last arm belongs to the inner match, although it looks like
one of the outer match. It stands further left than the inner list, which is an
error. Parentheses around the inner match give the arm to the outer one.

```text
    match total with
      | 0 -> 1
      | _ -> 2
    |> line 58
```

The pipe continues the last arm and not the match, so it is an error too.
Parentheses around the match let it continue the whole.

```text
    match total with
      | n when n < 50
      | _ -> 2
```

The first arm has no arrow, so the second bar is an operator in its guard. It
stands at the column of the list, which is an error as well.

### Order of work

1. S0 reads `()`, `a; b` and blocks. The examples above are
   [tests of the next dialect](../../../tests/compiler/syntax/blocks.md)
   beside their explicit forms. In S0 both forms of a
   [program](../../../tests/compiler/semantics/programs/blocks.lyr) give the
   same image. The [editor contract](05-bars.md#editor-contract) puts each
   token on a line of its own at column 0, where no block opens.
2. Functions and builtins of S0 that only act return `()`.
3. The formatter prints a group of several lines behind `->` or `:=` as a
   block and leaves groups on one line alone. It converts the tree. Today it
   does so for S0, and only behind [`--blocks`](../../fmt/blocks.md).

Arms are not part of this. A line at a wrong column cannot change a program in
silence: each step but the last has [type `()`](02-language.md#grouping-and-evaluation),
so `line 65` above is an error in S0. The checker of the next dialect still has
to ask for it.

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
