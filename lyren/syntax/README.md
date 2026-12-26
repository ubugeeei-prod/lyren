# Next-dialect syntax trees

This library parses next-dialect expressions and declarations into a
tree before name resolution. It follows the
[clause boundaries](../.x/spec/05-bars.md): a bare bar ends a clause body
at its own delimiter depth, and everywhere else `|` is an ordinary infix
operator. Broken input keeps zero-width missing nodes and its intact
siblings. S0, C0 and the [dependent checker](../compiler/dependent/)
keep their own parsers.

Join sources in this order with [join.sh](../../.x/join.sh). Append
[main.lyr](main.lyr) for the filter. A unit that states no memory of its own starts with
[memory.lyr](memory.lyr), since the arena of a parse takes more than one MiB. Compile a unit over 122,879 bytes with the
[wide compiler](../bootstrap/c0/core/README.md#units-with-more-tokens).

1. [arena.lyr](arena.lyr) lays out the arena and reads its source and
   node table, all that a reader of a finished tree image needs.
2. [tokens.lyr](tokens.lyr) holds the kinds of the tokens, their table, the
   failure and depth registers and the limits, which only a parse uses.
3. [reorder.lyr](reorder.lyr) lists the characters that reorder text.
4. [lexer.lyr](lexer.lyr) splits the source into tokens.
5. [names.lyr](names.lyr) reads names, the reserved glyphs and their scalars.
6. [blocks.lyr](blocks.lyr) adds the signs that [blocks](#blocks) leave out.
7. [kinds.lyr](kinds.lyr) numbers the nodes, their roles and what a repair
   found missing.
8. [expressions.lyr](expressions.lyr) reads operands, operators and selections.
9. [groups.lyr](groups.lyr) reads groups, projections and effect rows,
   and holds the node builders, the repair count and the loop budget,
   which only a parser needs.
10. [clauses.lyr](clauses.lyr) reads clause lists, matches and declarations.
11. [output.lyr](output.lyr) holds the output buffer for trees and layouts.
12. [observe.lyr](observe.lyr) prints a tree as an S-expression.
13. [layout.lyr](layout.lyr) decides where each token of a source goes.
14. [writer.lyr](writer.lyr) writes the tokens and comments there.
15. [declarations.lyr](declarations.lyr) keeps the declarations that did not parse.

A unit that prints no tree can leave out observe.lyr, about 7 KB.

[text.lyr](text.lyr) reads the [contents](#literal-contents) of a string
literal, [fragments.lyr](fragments.lyr), after text.lyr, the text between its
holes, [integers.lyr](integers.lyr) the integer that a numeral names,
[numerals.lyr](numerals.lyr), after integers.lyr, its
[IEEE bits](numerals.md#ieee-bits), and [decimal.lyr](decimal.lyr), after both, its
coefficient in a fixed decimal form. Each needs only arena.lyr, so a unit
that holds a tree image but no parser can append it too.

The filter reads a request byte, then the source, on standard input.
Request `T` prints `parsed` or `recovered`, then the tree. Request `F`
prints the [layout](#layout), or a recovered expression unchanged.

```text
$ printf 'T| x -> x |> f | y -> y' | syntax
parsed
(clauses (clause (x) (|> x f)) (clause (y) y))
$ printf 'Fmatch x with|a->0|b->1' | syntax
match x with
  | a -> 0
  | b -> 1
```

## Grammar

A source that starts with `let` is a unit of declarations. Any other
source is one standalone expression. Two choices depend on spacing: a
bracket indexes the operand it touches (rule 14), and columns separate the
steps of a [block](#blocks). No other line break or indentation selects a
parse.

```text
unit        = declaration+
declaration = "let" [scope] (name (":" operation | [":" signature] ":=" expression)
            | selection)
operation   = signature              -- rule 19, then the next let or the end
scope       = "{" name {"." name} "}"
selection   = name ("." (name | number | group))+
signature   = expression             -- rows after a slash, rule 18
expression  = clauses | arrow
clauses     = clause+
clause      = "|" atom* [":" result] ["when" slot] "->" body
slot        = infix                  -- a bar is infix, -> ends the slot
result      = infix                  -- a bare bar or -> ends it, rows too
body        = arrow                  -- a bare bar ends the body
arrow       = infix ["->" arrow]
infix       = callback (operator callback)*
row         = infix ("," infix)+     -- after a slash, each tighter than it
callback    = operand ["with" clauses]         -- with ends a slot instead
operand     = "match" slot "with" clauses | ("-" | "!") operand
            | (scope | binder+) ("?" suffix*)*
scope       = "with" handler "(" [elements] ")"
handler     = (name | group) ("." (name | number | group))*
binder      = postfix ["@" quantity]          -- @ only after a plain name
postfix     = (atom | "." name) suffix*
suffix      = "." (name | number | group) | index
index       = "[" [range | elements] "]"      -- no space or comment before [
range       = element ".." expression [("," | ";") elements]
atom        = name | number | string | group
string      = text ("${" hole "}" text)*      -- one token, read by rule 17
hole        = expression junk*               -- a standalone expression
quantity    = "0" | "1" | name | "(" quantity ")"
group       = "(" [elements] ")" | "[" [elements] "]" | "{" [elements] "}"
elements    = element ("," element)* [","] | element (";" element)* [";"]
element     = binding | sum | spread
            | expression [":" expression] [":=" expression]
spread      = ".." expression                -- a product component only
binding     = "let" atom+ [":" signature] ":=" value       -- then ";"
value       = scope | ["with"] expression    -- rule 13 picks the reading
sum         = ("|" atom* [":" result])+      -- the first ends at | or )
```

Tokenize `||` and `|>` before a bare bar. Keywords are `let`, `match`,
`with` and `when`. A name starts with a letter or an underscore and
continues with letters, digits, underscores and combining marks from
U+0300 to U+036F, except the default ignorable U+034F, and the combining
kana voicing marks U+3099 and U+309A. Besides ASCII, letters are the
Latin-1, Latin Extended and Latin Extended Additional, Greek with its
accented capitals, Cyrillic with its supplement, kana, Han, Hangul and
Deseret ranges with the kana and Han marks that XID_Start admits, so `α`,
`naïve`, `Ґа`, `ết`, `Άλ`, `ユーザー` and `人々` are names. A string ends
at the next unescaped quote on its line outside its holes. A byte
outside valid UTF-8 in a string, raw or multiline, or in a hole ends an
error token right after it, since a `str` holds only valid UTF-8, and
the [source profile](../.x/spec/03-syntax.md) consumes one such byte per
error token. The literal still reads on as if the byte were valid, and
the rest of it, up to its quote or closing line, is one more error token,
so `"a<ff>b" c` is `"a<ff>`, `b"` and the name `c`, and the closing line
of a multiline string never opens another. A backslash never takes a
byte above 127, so the scalar after it is checked whole: `"\é"` stays a
string, whose escape text.lyr rejects, and `"\<ff>"` ends an error token.
Whitespace and `//` line comments separate tokens. A comment ends before
a byte outside valid UTF-8, which is one error token, so malformed input
in a comment never parses as a complete tree, and lexing resumes there
as code. A byte order mark that starts the source is trivia too.
Anywhere else U+FEFF is one error token.

A character that reorders the text around it, such as U+202E, is refused as a
malformed byte is, but as a whole. `lex_source_end` in [names.lyr](names.lyr) is
the one place that decides what a comment or a literal may hold, and names have
no such character either.

A hole opens at `${` in a string and closes at its matching brace.
Braces inside it nest, and a quote opens an embedded string with holes of
its own, so `"a${"b${1}"}"` is one string token and its layout keeps
every byte. A line comment in a hole hides the rest of its line, closing
brace included, and a line break or the end of input before the hole
closes makes the whole literal one error token, as in `"${a"`. Each
nested hole takes one level of the nesting limit. `\$` keeps `${` as
text.

A run of three or more quotes followed by a line break opens a multiline
string. It ends on the first line that holds optional spaces and tabs,
exactly as many quotes and then a space, a tab, a line break, the end of
input or one of `) ] } , ;`. Shorter and longer runs inside are text, so
`""""` can enclose `a"""b`. Every nonblank line in between, one with more
than spaces, tabs and carriage returns, must start with the closing
line's indentation, byte for byte, or the whole literal is one error
token. Without a closing line the rest of the input is one
error token. Reading the lines after an unclosed run as code would let
every later run scan to the end again, and 10,000 lines of `a """` then
ran out of native fuel. A run of three or more on one line, as in
`"""x"""`, stays one error token.

A hole in a multiline string reads as in an ordinary one and must close
on its line, so a multiline string embedded in the hole closes itself
before the hole does, not the string around it. A hole that its line
break leaves open, also after a line comment in it or through an
ordinary string in it that the line break leaves open, stays in the
literal, which reads on to its closing line, and the parser gives the
hole `(missing close)` and the open string an error, so a declaration
after the literal keeps its tree, as in an editor while `${f "` is
typed. Any other failed hole makes the literal one error token up to
where it failed.
`\$` keeps `${` as text, and a raw multiline string has no holes. The
lines of an embedded string must carry the closing indentation of the
outer one too.

The name `raw` followed by a quote, after optional spaces and tabs on the
same line, makes that string raw, and one string token covers both, as
in `raw "\d+"`. A raw string has no escapes and no holes, so in
`raw "a\" x` the second quote ends it. A multiline string can be raw too.
`raw` before anything else, or before a quote on the next line, stays a
name, and the layout keeps that quote on a line of its own. Inside a hole
a name reads whole, so `raw` before a quote makes a raw string there too.

A number is decimal digits with an optional fraction after a point, which
needs a digit so `0..10` keeps its dots, and an optional exponent after
`e` or `E` with an optional sign, as in `1.25e-2` and `2.5E+10`. The
[data chapter](../.x/spec/14-data.md) rejects token suffixes, so name
bytes right after a number join it in one error token: `42u32` is one
error, never `u32` applied to 42, and so are `1e` without exponent digits
and `1_000`. A hex number, R189's `0x1.8p+1`, starts with `0x` and a hex
digit of either case, may have a fraction after a point that a hex digit
follows, and may end in a binary exponent after `p` or `P` with an
optional sign and decimal digits. `e` is a hex digit there, so `0x1e5` is
one number. `0X1f`, `0x` and `0x1p` join their name bytes in one error
token, never 0 applied to a name. The checker counts the exact value, so
`1e5` and `2.0` are whole numbers that a `u32` holds, and `1.5` is none.

The layout keeps every byte of a string token, so the indentation inside
a multiline string never moves.

The [source profile](../.x/spec/03-syntax.md) reserves glyphs for
canonical tokens: `→` reads as `->`, `≤` and `≥` as `<=` and `>=`, `∧`
and `∨` as `&&` and `||`, and `¬` as `!`. The words `forall` and `exist`
are the tokens of `∀` and `∃`, never names. The tree shows the ASCII
spelling and the layout [prints the glyph](../fmt/README.md#symbols), but an
arrow as it is read. So `| x → a ∨ b | y → y` has two clauses: the glyph
for `||` is never a bar. Each malformed UTF-8 byte is one error token, and
any other scalar outside these sets is one error token.

1. A clause body passes its bar stop to every operand and tests for it
   before consulting precedence. `| x -> f x + n | y -> 2` has two
   clauses.
2. A group opens a fresh context, so `(x | y)` is one infix node. A clause
   list inside the group sets its own stop, as in a callback
   `(| y -> (x | y))`.
3. A match subject, a guard and a result type are slots, and `with` or
   the arrow ends each. A bar in a subject or a guard is infix. A bare
   bar ends a result type, as it ends a body, so a union result is
   grouped, `| x : (nat | string) -> x`, and `| x : nat | string -> x`
   leaves the first clause without its arrow.
4. An ungrouped clause list owns every following bar until its expression
   ends, so `match a with | x -> match b with | y -> 0 | z -> 1` gives
   the inner match both arms. Grouping the inner match resumes the outer
   list. A semicolon ends the list and sequences outside the match.
5. A body never starts with a clause list. A bar right after the arrow
   begins a sibling and leaves the body missing.
6. A header is a flat sequence of atoms and selections, as `shapes.line`.
   Only elaboration can tell a constructor pattern `some x` from two inputs.
7. A [usage](../.x/spec/04-typed-clauses.md#usage-annotations) follows
   its own name, as in `(x @ 1 y : a)`, and binds tighter than
   application. Only `0` and `1` are quantity literals, and parentheses
   around a quantity add no arithmetic. A number takes no arguments, so
   the superseded prefix spelling `(0 x : a)` keeps `0` as an error with
   `x` after it, while `u8 3` still applies `u8`.
8. A `let` at the start of a group element is a local binding, and a
   semicolon ends it, as in `(let x := 1; x + 1)`. Elsewhere a `let`
   starts the next declaration. Unless it starts a scope (rule 13), a
   `with` right after `:=` passes the rest of the sequence as the final
   callback of the value, as in `(let _ := with alloc r; sample ())`, which
   [the language chapter](../.x/spec/02-language.md) reads as
   `alloc r (| _ -> sample ())`. The binding keeps `with` as its detail
   and its tree prints `(with (_) (app alloc r))`.
9. Leading bars in a constructor list keep the declaration grammar, which
   parenthesizes a sum. When a group element starts with a bar, the token
   after its first header and its result type decides: an arrow or a
   guard continues a clause list, and another bar or a closing delimiter
   makes the constructors of a sum, as in `( | none | some a )`. A
   constructor may state a result that refines the indices of its family,
   as [the language chapter](../.x/spec/02-language.md) writes
   `( | nil : ilist a 0 | cons (a, ilist a n) : ilist a (succ n) )`. Both
   readings share the header and the result already read, so nothing is
   scanned twice. A constructor needs a name: `( | : t )` keeps
   `(missing header)`, and a stray token in a sum leaves the next bar a
   sibling constructor.
10. The tree keeps the roles of `:=` from
    [binding, update and equality](../.x/spec/10-elaboration.md#binding-update-and-equality).
    After `let` it binds. In a group an element followed by `:=` assigns,
    and the group decides the role: a field of a product, as in
    `(x := 1,)`, an argument by name in braces, as in `id {a := nat} 42`,
    and an update in a sequence, as in `(x := 2; x)`. The parser needs no
    symbol table or mutability to choose. `(x := 1)` lacks the comma a
    singleton product needs, an update that ends a sequence lacks its
    semicolon, and a second `:=` is junk, since an update yields no
    assignable expression.
11. A dot selects a field or a member and binds tighter than application,
    so `ieee.equal x y` applies `ieee.equal`. A group after the dot
    selects several names, and an assignment there renames, as in
    `let ops.(local := answer)`, a declaration that takes no `:=` of its
    own. Digits after a dot belong to a number, so `0.0` is one literal.
    A separate [projection](../.x/spec/02-language.md#projections-and-pipelines)
    starts an input. Thus `map .name` has tree `(app map (. name))`.
    It uses a unary dot prefix, distinct from binary selection.
    A prefix `-`, `!` or `~` applies to the operand after it, as in `(-0.0)`.
12. Outside a slot, `with` after an operand passes the clause list that
    follows as one more argument, like the
    [postfix callback](../.x/spec/02-language.md#control-as-application)
    `each xs with | x -> body`. The tree is `(app each xs (clauses ...))`,
    and `new u8 with | () -> 3` gives
    [new its constructors](../.x/spec/07-defaults.md#direct-construction).
    The list owns every later bar, as the arms of a match do. In a slot,
    such as a match subject, `with` still ends the slot. The word
    [opaque](../.x/spec/12-kernel.md#opaque-definitions) takes the clauses after
    it in the same way, without `with`, but only right after the `:=` of a
    declaration.
13. A `with` that starts an operand opens a
    [handler scope](../.x/spec/28-computation.md#handler-values): a
    handler, which is a name or a group, then a parenthesized body, as in
    `with (alloc r) (leaf 42)`. The tree is `(scope (group (app alloc r))
    (group (app leaf 42)))`. The body ends the scope, so `with h (f) x`
    keeps `x` as an error. After `let x :=` the token after the handler
    selects the form, independent of line breaks and types: a
    parenthesized body makes a scope that the binding names, as in
    `let x := with local (leaf 1);`, and anything else keeps the callback
    binding of rule 8. So `let _ := with f (a);` scopes `f` around `a`,
    while `let _ := with (f (a));` passes the rest to `f (a)`. The handler
    is read once, so neither reading scans ahead.
14. Brackets hold a list of elements, as in `[7, 5, 12]` from the
    [type chapter](../.x/spec/09-types.md), and print as `(brackets ...)`,
    a kind of their own, so no consumer reads `[7]` as `(7)`. A bracket
    right after an operand, with no space or comment between, indexes it
    like a selection, tighter than application: `ref xs[0]` applies `ref`
    to `(index xs (brackets 0))`, and `m[i][j]` and `a.b[i].c` chain from
    left to right. After a space a bracket is the next argument, as in
    `visit [7] f` or `utf8.decode [195]`. The examples of the language
    chapters and the rule corpus spell both readings this way, and the
    layout keeps an index against its operand and a space before a
    bracket argument. A declaration name and a handler take no index.
    An index may hold a range, `xs[1..4]`, which prints as
    `(index xs (brackets (.. 1 4)))`. Its dots are looser than any operator,
    both bounds are written, and the layout glues the dots to them. No other
    brackets and no later element hold one.
15. A postfix `?` [takes the success payload or requests
    failure](../.x/spec/21-resources.md). It applies to a whole
    application or scope, so `request ()?` tries `request ()`, and it
    binds tighter than a prefix or infix operator: `-f x? + 1` reads as
    `(+ (- (? (app f x))) 1)`. Selections, indices and more marks may follow.
16. Two leading dots on a component of a product
    [spread a value](../.x/spec/02-language.md#labels-spread-and-assignment),
    as in `(..base, y := 2)` from rule R169, `(..p, 0)` from R171 and the
    braces of named arguments, `f {..defaults, size := 4}`. A spread takes
    no type or `:=` and prints as `(spread base)`. Like a field, a lone
    spread in parentheses lacks the comma of a singleton product. A
    sequence, a selection and brackets make no product, so there the dots
    stay junk with the operand after them, as in `(error .. a)`. The
    layout keeps the dots against the operand.
17. A hole in a string
    [holds an expression](../.x/spec/03-syntax.md#literals), read like a
    standalone source up to the brace that closes it. The string keeps its
    token and spelling, and each hole becomes a child, so R220's
    `"x=${1 + 2}"` reads `(string "x=${1 + 2}" (hole (+ 1 2)))` and
    R212's `"x=${1.5 |> fixed 2}"` puts `(|> 1.5 (app fixed 2))` in its
    hole. A string in a hole has holes of its own, as in R221's
    `"a${"b${1}"}"`, and the outer literal resumes after the inner one.
    A broken hole is never an expansion: `"x=${1 + }"` keeps
    `(missing operand@8)` in its hole, `"${}"` lacks its operand and
    `"a${)}b"` keeps `)` as an error, so each tree is recovered. A raw
    string has no holes, and `\${` stays text. The parser lexes each hole
    after the token table and drops its tokens again, so the table still
    holds the string as one token, and the layout keeps every byte of it.
18. A slash on a function's result
    [names the operations](../.x/spec/21-resources.md#effects-and-handlers)
    a call can request, and in a signature or a result type a comma after
    an effect adds the next one to the row:
    `path -> result string io_error / fs.read, alloc, fail oom` puts
    `(effects (. fs read) alloc (app fail oom))` after its slash, while one
    effect keeps its tree, `(/ u8 log)`. The signature of a declaration or
    a local binding and the result of a clause or a constructor read rows.
    Elsewhere the comma keeps its meaning: in a group it separates
    components, so the console record `(poll : unit -> event / device,
    idle : unit -> unit / device,)` has two fields and `(a -> b / x, y)` is
    a pair, a value divides, so `let v := a / b, c` keeps `, c` as an
    error, and a guard ends at the comma. Each effect binds tighter than the
    slash, so in `a -> b / x, y -> c` the arrow ends the row, and a comma
    with no effect after it keeps `(missing operand)`.
19. A `let` may end after its type if that is a function type whose last
    result has a row, as in `let read_file : string -> string / fs.read`. It
    declares an [operation](../.x/spec/28-computation.md#operations), which has
    no value, and its tree has the signature alone. A type without an arrow, as
    in `let x : u32 / io`, or without a row at its end still misses `:=` and the
    value, and so does every local binding.

Infix operators bind, from the loosest: the path former `=`, `|>`, `||`,
`&&`, the comparisons, `|`, `^`, `&`, the shifts `<<` and `>>`, `+` and
`-`, then `*`, `/` and `%`, and tightest `**`. So
`(widen xs[0] << 8) | widen xs[1]` from `frame_length` reads as written,
and `a < < b` with a space stays two comparisons, a chain whose middle
operand is missing. Exponentiation associates right, so `a ** b ** c`,
rule R232, reads `(** a (** b c))`. A prefix still applies to the
operand right after it, so `-x ** 2` reads `(** (- x) 2)`; the
specification does not yet rank `**` against a prefix. The rest
associate left, except that a path is non-associative and comparisons
[chain](../.x/spec/02-language.md#operators-and-extension-scopes):
`true = true = true` keeps its second `=` as an error, while
`0 < mark 3 < mark 5`, rule R229, reads `(chain 0 (< (app mark 3)) (<
(app mark 5)))`. Each link holds one comparison and its right operand,
so a middle operand appears once and the chain can stop at the first
false comparison. `(a < b) < c` stays one comparison of a group. The
draft places `=` just above a function arrow and the pipeline
below arithmetic. The rest follows Rust and is not yet a declared
precedence graph. A function type `a -> b -> c` associates right outside
the slots.

## Blocks

A sequence on lines of its own needs no parentheses and semicolons, by the
[layout rules](../.x/spec/03-syntax.md#layout-of-sequences). The parser does
not know about it. After each token [blocks.lyr](blocks.lyr) compares the line
of the next one with the open blocks and adds the signs that are missing as
tokens of no width, so both spellings give one tree:

```text
$ printf 'T| x ->\n  f x\n  g' | syntax
parsed
(clauses (clause (x) (group (seq (app f x) g))))
$ printf 'T| x -> (f x; g)' | syntax
parsed
(clauses (clause (x) (group (seq (app f x) g))))
```

- Only the arrow of a clause and a `:=` at the end of a line open a block. The
  pass follows the clause lists, the heads of clauses, bindings and matches and
  the groups to tell that arrow from one in a type, a bar of a list from an
  operator and a comma in a row of effects from a separator.
- A block of one step adds nothing, so its tree has no group. The parenthesis
  goes in at the second step, and at once in front of a `let`, which needs a
  step behind it.
- A sign stands right behind the token before it. The parenthesis that ends a
  block stands behind the comments that belong to the block, so a reader of
  tokens finds them inside.
- A line at the column of no step gives its first token the kind
  `token_lost`, which reads as an error node, and so does a tab in front of a
  line of a block. The editor reports it as
  [N17](../lsp/README.md#sources-in-the-full-dialect).
- A bar, a `|>` and the first token of a body that stand too far left stay what
  they are, and the body opens its block as usual. An error node holds the
  clause, the operand or the body that stands there, so nothing else of the
  tree changes. The token keeps the column to reach, counted from one, in the
  last byte before its span, and the error node in its fact. A located tree
  prints it as in `(|> a (error |> #5 b))`.
- A hole of a string stays on one line and has no blocks.
- A group that lacks its closing sign ends at a line that
  [leaves it](unclosed.md). `token_unclosed` marks the place.
- A `;` in no parentheses [ends no block](ungrouped.md). It is a `token_loose`.

`hidden` tells such a sign from a token of the source. Several tokens can start
at one offset, where `token_at` gives the last one, which is the one of the
source if there is any.

## Recovery

Recovery scans ahead for an arrow only to tell
[constructors without parentheses](ungrouped.md) from clauses and the
[bar of an arm](ungrouped.md#arms-of-several-steps) from an operator. It never consumes the
next `let`. Each missing node has zero width at the end of the last token before it.

| Input | Tree |
| --- | --- |
| `\| x -> x \| y` | the sibling keeps `(missing arrow)` and `(missing body)` |
| `match x with \| a -> n \|` | the sibling keeps `(missing header)`, arrow and body |
| `new u8 with` | the application keeps `(missing arms)` |
| `let y := opaque \| 4` | the clause keeps `(missing arrow)` and `(missing body)` |
| `\| x -> (x \| ) \| y -> 0` | `(missing operand)` stays inside the group |
| `\| x -> \| y -> 1` | the first clause keeps `(missing body)` |
| `(a` | the group keeps `(missing close)` |
| `let x := f (a (b)`, then `g x` at the column of the `let` | the group behind `f` ends [in front of `g`](unclosed.md) with `(missing close)`, and `g x` is the next step |
| `xs[i` | the index keeps its brackets with `(missing close)` |
| `(x @ : a)` | the usage keeps `(missing quantity)` |
| `(x := 1)` | the field keeps `(missing comma)` |
| `(..a; b)`, `[..xs]` | the dots stay an error with their operand, `(error .. a)` |
| `(a; x := 2)` | the update keeps `(missing semicolon)` |
| `(`, two spaces and `let x := 1`, two spaces and `let y := 2; y)` on three lines | the sequence keeps `(missing semicolon)` between the two bindings |
| `(\| x \| y -> 1)` | a sum of `x` and `y` keeps `-> 1` as an error |
| `(let x := 1)` | the binding keeps `(missing body)` |
| `(let x := with; x)` | the binding keeps `(missing value)` after `with` |
| `with (alloc r)` | the scope keeps `(missing body)` |
| `with 3 (x)` | the scope keeps `(missing handler)` and `(missing body)`, then an error |
| `let f := (a;` then `let g := 0` | the group closes before `let g`, which stays a declaration |
| `"x=${1 + }"`, `"${}"` | the hole keeps `(missing operand)` |
| `"a${)}b"`, `"${let}"` | the hole keeps a missing operand and the token as an error |
| `"""`, `a ${x` or `a ${x // c}` and `"""` on three lines | the hole keeps `x` and `(missing close)` |
| `"""`, `a ${f "b` and `"""` on three lines | the hole keeps `(app f (error "b))` and `(missing close)` |
| `"""`, `a ${"b<ff>"} c` and `"""` on three lines, then `let g := 2` | the literal is two error tokens, split after `<ff>`, and `let g` stays a declaration |
| `let f : a / x, := g` | the row keeps `(missing operand)` after its comma |
| `\| x ->`, six spaces and `a`, four spaces and `b` on three lines | the line at the column of no step keeps `(error b)` behind `a` |
| `let f :=` and `let g := 1` on two lines | the first declaration keeps `(missing value)` |
| `let f : u32 -> u32` | the declaration keeps `(missing define)` and `(missing value)` |
| `let x = 1` | `(error =)` stands for the `:=`, and the value stays |
| `\| x -> a; b` | a group [holds `(missing open)`](ungrouped.md) and both steps |
| `(match x with \| 0 -> a; b` above `\| _ -> 1 +)` with the bars at one column | the steps keep [`(missing group)`](ungrouped.md#arms-of-several-steps) between `b` and `\| _` |

A local binding that reaches the end of input or another `let` without
its semicolon was never local. The parser returns to that `let`, ends the
group there with a missing close and reads the `let` as the next
declaration. Each `let` is reread at most once, so the work stays linear.
A `let` that starts its line at the column of the step above it, but not at the first
column, is the next step instead: only the semicolon between them is missing. The same
holds for any other line there [if the step above it has an error](steps.md). So one
forgotten `;` is one error, and the rest of the function keeps its tree.

Other missing nodes name `with`, `arms`, `name`, `define` for `:=`,
`value` and `handler`. A token that cannot continue the current list becomes an
`(error ...)` node together with the operand after it. Any closing
delimiter or `let` ends a group. A recovered tree never counts as a
parse: `syntax_complete` is false whenever the tree has a missing or
error node.

## Trees

The observation prints names, numbers and strings with their source
spelling. Every other node is a parenthesized list.

| Node | Printed as |
| --- | --- |
| Infix and function type | `(\| x y)`, `(-> a b)` |
| Application | `(app f x y)` |
| Group, braces, brackets | `(group e)`, `(braces e)`, `(brackets e)`, `(group)` for `()` |
| Product, sequence | `(tuple a b)`, `(seq a b)`, with `,` or `;` if trailing |
| Typed element, result, signature | `(: x t)` |
| Clause list, clause, guard | `(clauses ...)`, `(clause (x y) (when g) body)` |
| Match | `(match subject (clauses ...))` |
| Handler scope | `(scope handler body)` |
| Usage | `(@ x 1)` |
| Path | `(= x y)` |
| Field, update, rename | `(field x 1)`, `(update x 2)`, `(rename local answer)` |
| Spread | `(spread base)` |
| Selection, index, prefix | `(. ieee equal)`, `(index xs (brackets i))`, `(- 0.0)` |
| Postfix `?` | `(? (app request (group)))` |
| Comparison chain | `(chain a (< b) (<= c))`, one link per comparison |
| String with holes | `(string "${a}/${b}" (hole a) (hole b))`, a string without holes as spelled |
| Effect row | `(/ t (effects a b))`, one node for two or more effects |
| Declaration, unit | `(let f value)`, `(unit ...)` |
| Local binding | `(let (x) value)`, its patterns in a list, or `(with (x) value)` |
| Sum | `(sum (none) (some a))`, each constructor's atoms in a list |
| Constructor result | `(sum ((nil) (: (app ilist a 0))))`, atoms and result listed |

A node record keeps its kind, a detail byte, its height and its byte
span, so the tree, the token table and the source together reproduce
every byte.

## Layout

The formatter keeps every comment and, apart from the glyphs above, every
token byte for byte. It changes only the whitespace between them, so the
result parses to the same tree. In a unit, a declaration with a missing or
error node keeps every byte, with the whitespace and comments before it and,
if it is the last, the text after it. The complete ones around it lay out,
after one space where a line break would open a multiline string, as in
`"""let g`. A recovered expression stays unchanged.

- A level is two spaces. A clause list puts each bar on its own line one level
  below the line of the token before the first bar, the `:=` of a declaration or
  the `with` of a match or callback, or at the level of a group element or the
  margin. A lone clause in parentheses or braces with nothing to break stays
  inline, as in `path {| i -> a} x y`.
- A block puts its steps one level below the line of the arrow or the `:=` in
  front of it. A comment behind its last step stays with the steps. A source
  that spells a sequence with signs keeps them, and its group breaks as below.
- A body or value that a comment moves to its own line is one step of a block,
  so what continues it behind another comment goes one level further in.
- Two or more pipes align one level below their input. See
  [stage layout](../.x/spec/02-language.md#canonical-layout). A group with such a
  chain, other clauses, a match, a sequence, a sum or a comment breaks one level
  in, aligns constructor bars and closes at its opening level.
- One space separates tokens on a line, also before an arrow or a `:=`, except
  after an opening delimiter and before a closing one, a comma or a semicolon,
  and around the dot of a selection. An index and a `?` keep against what they
  apply to. A dot or `?` keeps one space after a multiline string, whose closing
  quotes need it, and a dot after a whole number before a digit, or after `0x` a
  hex digit, which would join the number: `x.0 . 1` lays out as `x.0 .1`. A name
  keeps its space after such a dot and after one on the line below a comment, since
  `.f` alone is a projection, and a projection's dot spaces as a name does:
  `0x1 . f`, `map .name`.
- One blank line comes before each later declaration laid out. A comment that starts
  a line keeps doing so, a leading comment block stays with the
  declaration below it, and a token after a comment starts a new line.
  Before a closing delimiter on its own line a comment stays one level in
  with the elements. A blank line after a comment stays, so a `///` block
  never gains or loses the declaration it documents. Other blank lines go.
- CRLF between tokens, not in a string, keeps CRLF; a leading byte order mark stays.

For example, `(match a with | x -> f x; g y)` becomes

```text
(
  match a with
    | x -> f x;
  g y
)
```

The layout is a fixed point. Line breaks between tokens never change it,
apart from comment spacing, the lines of a block, a break before an index or
named selection,
which makes the brackets or projection an argument, and a break between
`raw` and a string, which makes the string an argument of `raw`.

## Limits and cost

Every limit fails the whole parse with a reason and its source offset.
No tree is published after a failure, and the same arena can parse the
next source. The filter prints `L<reason>@<offset>` and traps.

| Reason | Limit |
| --- | --- |
| 1 | 131,071 source bytes. The filter stops reading one byte past it. |
| 2 | 32,768 tokens, including the end token and the signs that a block adds |
| 3 | 32,760 nodes |
| 4 | 32 nested expression, operand and hole levels |
| 5 | 1,024 missing and error nodes |
| 6 | 4 loop steps per token, the tokens of every hole included, plus 64 |
| 7 | Tree height 64, so `x + x + ...` stops at 62 operators |
| 8 | 200,000 bytes of filter output, a tree or a layout |

The nesting limit bounds the native call depth of the descent: 15
nested parentheses or brackets, 10 nested callbacks, 15 nested matches
or 15 nested scopes. A hole is read as an expression in it, so holes nest
like parentheses: `"${"${...x...}"}"` stops at the 16th, where the lexer
alone admitted 32. The tokens of a hole stay in the table while the hole
is read, so they count toward the token limit, and the step budget keeps
them after the table drops them. An index adds one tree level, so `x[0][0]...` stops
at 61 indices. A handler that starts with a binding, as in
`(let x := with (let x := with (x); x); x)`, nests one level per handler,
so the height stops the 21st and the nesting limit stops deeper input
while it descends. The height limit bounds every consumer that walks the
tree. A row of effects is one node, so `let f : a / e, ..., e := g` with
16,380 effects, as many as the token limit admits, is as tall as a row of
two, and the 16,381st fails the token limit. Every parser loop takes a
step before it reads a token and advances by at least one token or ends,
so the step budget only turns a defect into a failure.

The arena takes 1,419,552 bytes. On Apple silicon a 49,801-byte unit of
600 declarations, about 15,000 tokens, took 0.29 s to read and parse,
0.41 s including the 69,614-byte observation and 0.48 s including its
layout. Formatting that layout again gave the same bytes. Dense code
reaches the token limit near 104 KB.

## Literal contents

[literals.md](literals.md) describes how [text.lyr](text.lyr) decodes the
contents of a string literal and how [fragments.lyr](fragments.lyr) decodes
the text around its holes, with the reason and offset of a failure.

## Numeral values

[numerals.md](numerals.md) describes the IEEE bits, the fixed decimals and the
fixed integers that a numeral names, how they are rounded and what each of the
three files refuses.

## Not yet

Declared precedence graphs and ranges with `..` are missing, and only
the editor's hover asks this library for IEEE bits. The evaluator
[rounds numerals itself](../interpret/floats.md). The tree keeps a string with
lines or the raw prefix as one leaf, and a string with holes as one
token with a child per hole. The editor's hover reads the contents of a
literal, and the evaluator and the generator read its fragments. The
next-dialect checker types the expression in each hole and checks the
escapes between the holes itself. The [recursion
groups](../elaborate/recursion.md) check the result that a constructor
states, which the checker reports as `unsupported type`. The checker reads a
[row of effects](../elaborate/rules.md) that names at most one variable or
region. A group element, such as a callback parameter,
holds one effect after its slash, since its comma separates components, and
the specification spells no row of several there yet. Names use the ranges
above, not the full Unicode identifier properties, and are not normalized to
NFC. The layout knows no widths, so it neither wraps long lines nor aligns
related ones. [lyr fmt](../fmt/README.md#next-dialect) does both: it
[breaks the lines](../fmt/README.md#line-width) that pass 88 columns between
`syntax_lay_out` and `syntax_write`, and [aligns](../fmt/README.md#alignment) the
text that they give.
[The editor](../lsp/README.md#sources-in-the-full-dialect) reports syntax errors from
these trees. The [next-dialect checker](../elaborate/) checks complete trees
of declarations. The checker and the evaluator read brackets and an index for
[arrays](../elaborate/arrays.md) alone, and neither a chain nor a spread. The
[generator](../generate/) reads none of these yet, nor `?`. The tree image
carries the codes of the first thirty-five kinds, up to the hole, which the
editor reads, and a row of effects travels unchecked. The specification
ranks no range operator yet, so a byte
range such as `s[i..j]` keeps its dots as an error. The `cleanup` case
[INF.USE.012](../.x/tests/inference/usage/contracts.lyr), written before the
handler rules, spells `let _ := with defer (finish x);`, which rule 13
reads as a scope around `finish x`. Its callback reading needs
`with (defer (finish x));`, and the case awaits that decision.
See [the syntax tests](../../tests/compiler/syntax/README.md).
