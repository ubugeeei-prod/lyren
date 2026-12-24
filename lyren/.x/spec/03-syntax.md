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
