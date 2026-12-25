# Next-dialect syntax tests

These programs test the [syntax library](../../../lyren/syntax/) against
the [clause boundary rules](../../../lyren/.x/spec/05-bars.md). The
[document runner](../document/runner.lyr) builds and runs them in the
Linux bootstrap job. Each program starts with the fourteen library sources
in their documented order, then [checks.lyr](checks.lyr).

[units.md](units.md) lists the sources and standard input of every
program, how its unit stays within C0's input limit and how to build and
run it on Apple silicon.

The runner also builds the [filter](../../../lyren/syntax/main.lyr) from
the library. Through it, it checks a tree, a layout, a recovered expression
that comes back unchanged and a depth failure.

## Replay

The replay decodes the id, source and status of each row. It looks up a
tree written from the rules before the parser ran, and the parser never
sees an id. A parse row needs a complete tree. A recover row needs a
recovered tree whose missing nodes sit at the expected offsets, as in
`(missing body@6)` after `| x ->`.

Each source is then rewritten five ways outside its literals and
comments. Every tree must stay the same apart from those offsets.

1. A line break before every token, using the token table of the parse.
2. Every space becomes LF.
3. Every space becomes CRLF.
4. Every space becomes a line comment `// | x -> y` on its own line.
5. Every name gains `_renamed`, compared by shape with names as `#`.

All 21 rows must appear exactly once.

## Layout

[layouts.lyr](layouts.lyr) formats each row in a process of its own. A
recover row that is an expression must not be laid out. The `next` row is
a unit, so its complete `g` is laid out and its broken `f` keeps its
bytes. It and each of the 16 parse rows must match a layout written from
the layout rules, as in the `resume` row:

```text
match a with
  | x -> (
    match b with
      | y -> 0
  )
  | z -> 1
```

The layout must parse to the tree of the row's source, which the replay
pins, and format to itself, as [laid.lyr](laid.lyr) checks. It prints
`layouts: 21 bars rows, 17 at a fixed point`.

[relaid.lyr](relaid.lyr) rewrites each complete row in another process.
The line break and LF rewrites must give the same bytes, and the CRLF
rewrite the same layout with CRLF. The comment rewrite must keep the tree
and reach a fixed point after one pass. It prints
`relaid: 16 bars layouts under four rewrites`. A copy whose layout
ignores CRLF fails on the `plain` row. [blocks.md](blocks.md) describes the
sources that spell a sequence by its columns.

## Broken declarations

[broken.lyr](broken.lyr) lays out 14 units around the declarations that did
not parse: a group left open, junk, an arm without a body, a broken first
declaration after a byte order mark, comments before, after and at the
end, CRLF, two broken ones in a row, an open hole in a multiline string
and quotes that a line break would turn into one. Each layout is written
out, keeps its source's nodes and formats to itself. A complete unit loses
the spacing that a broken declaration keeps, and four broken expressions
are never laid out. A copy without `layout_apart` fails the `quotes` row.

## Equality

The trees that [binding, update and equality](../../../lyren/.x/spec/10-elaboration.md#binding-update-and-equality)
asks the lossless tree to keep are the
[SYN.BIND cases](../../../lyren/.x/tests/syntax/bindings/), which the
conformance runner compares: paths in values, signatures and results, a
product of paths, a singleton field, updates, a simultaneous update, an
argument by name and a rename in a selection. Three of them are syntax
errors in that section and must stay recovered: `true = true = true`,
`(x := 1)` and `(x := (1, 2))`. A case whose elaboration fails for another
reason, such as an update without write permission, parses completely.

The [identity cases](../../../lyren/.x/tests/types/identity/origins.lyr)
keep the other rows. The checker decides four of them. The two of the draft
dialect and the two that only state an identity stay pending. [corpora.lyr](corpora.lyr)
lays out their next-dialect sources, each of which must parse completely
and lay out at a fixed point with the same tree.
It prints no tree: [laid.lyr](laid.lyr) compares the layout's parse with the
source's as [kept.lyr](kept.lyr) does for the bars layouts, so a layout that
glues a name to the token after it fails TYP.IDENT.003 with `tree
changed`; one that writes `"a b"` for `"a  b"` fails with `a string changed`.
[levels.lyr](levels.lyr) reads levels from the text alone, outside holes, as
layout rules give them: one closing a group a level deeper fails `shared_cell`,
now TYP.TERM.008, laid out by the corpora below, and one with bars beside their
`with` fails usage `branches`.

## Handlers

[handlers.lyr](handlers.lyr) replays the
[handler targets](../../../lyren/.x/tests/placement/handlers.jsonl) of
[construction in place](../../../lyren/.x/spec/25-placement.md) against
trees written from the
[handler rules](../../../lyren/.x/spec/28-computation.md#handler-values).
The only syntax error among them is `missing_body`, `with (alloc r)`,
which must recover with `(missing body@14)`. The other nine rows must
parse completely, including `not_handler` and `escape_handler`, which a
checker rejects for their types. Each complete row must keep its tree
when every space or token boundary becomes a line break, which
[steady.lyr](steady.lyr) checks without the layout, and settled.lyr lays the
rows out: `settled: 9 rows at a fixed point, 1 recovered and never laid
out`. A row there keeps its source under `expr`. For example, `existing` reads
`(let x := with (alloc s) (leaf 42); with (alloc r) (x))` as a binding
that names a scope, then a second scope:

```text
(group (seq (let (x) (scope (group (app alloc s)) (group (app leaf 42))))
  (scope (group (app alloc r)) (group x))))
```

The runner checks the summary line, `handlers: 10 rows, 1 recovered`.

[scopes.lyr](scopes.lyr) reads 21 neighbors of the rows with the
same check, without the layout, in a process of its own, and
[aligned.lyr](aligned.lyr) pins the layouts of the complete ones: the
chapter's `let x := with f a;` and
`let x := with escape;` callbacks, `with f (a);`, which the grouped
argument turns into a scope, a selected handler, a scope as an operand,
a match subject and a clause body, then six broken scopes. Those keep a
missing handler or body, or an error for an atom after the body, and a
postfix `f with h (x)` still expects clauses. Six read a postfix `with`
and the callback bindings: `each xs with` and two clauses, the
constructors of `new u8 with | () -> 3 | (n : u8) -> n`, a match subject
that `with` still ends, `(let _ := with alloc r; sample ())`, and
`new u8 with` and `(let x := with; x)`, which keep a missing arms and a
missing value. Three read the word `opaque` after `:=`: before clauses, before a
number, and before a bar without an arrow, which is no operator there. The runner
checks `scopes: 21 handler neighbors`.

## Sources

[sources.lyr](sources.lyr) pins 13 located trees for usage annotations and
local bindings: a usage per name in a group, a usage name and a
parenthesized one, a literal other than 0 or 1, a missing quantity, `@`
after a number, one or two bindings, a product pattern and three broken
bindings. `let f := (a;` followed by `let g := 0` must close the group
before `let g` and keep `g` a declaration. Four more cases read leading
bars in a group: two sums, a callback whose first header meets an arrow
and `(| x | y -> 1)`, a sum that keeps `-> 1` as an error. Six cases read
the reserved glyphs and names beyond ASCII: `→` and `∨` in sibling
clauses, `∀` as `forall`, `¬`, `∧` and `≤` by precedence, a Greek
signature, a malformed byte and a snowman, each one error token.
[scopes.lyr](scopes.lyr) reads the postfix `with` cases. Two more read
constructor results beside
[constructors.lyr](#constructors), whose unit has little room left: the
circle of [the higher inductive types](../../../lyren/.x/spec/09-types.md)
and D53 with the path type `=` of
[binding and equality](../../../lyren/.x/spec/10-elaboration.md#binding-update-and-equality),
`( | base | loop : base = base )`, and a `cons` with an implicit
`{n : nat}` before its payload. The parser before constructor results
failed the circle. Every complete case also lays out at a fixed point.
The runner checks the summary line, `sources: 25 cases`.

[aligned.lyr](aligned.lyr) runs in a process of its own. Nine layouts pin
clauses, sums and callbacks: three typed clauses, guarded arms, a
single clause, a header broken by a comment and a header past 88
columns, which the layout leaves on its line, the `option` declaration of the
[language chapter](../../../lyren/.x/spec/02-language.md), one constructor
per line, headers with `α` and `→` kept, the
constructor clauses of a `new` declaration, one level below it, and a
block that a `with` binding scopes over. One space stands before each arrow,
since the [alignment](../../../lyren/fmt/README.md#alignment) runs after the
layout. Seven more lay out the
[brackets](#brackets) forms, one the bounds of a range, ten the
[rows of effects](#effects), nine
the complete handler neighbors of scopes.lyr, `new u8 with` among the
first nine, and three the [constructor results](#constructors). The
book's console record, a product, stays on its line, its `read_text` joins its
signature on the line of its `let`, and a callback in a hole keeps its bytes,
which levels.lyr skips. Two of the last six keep a callback of one clause on
its line, nested and in a pipeline, and four break one: two clauses, a match
in its body, a comment and braces. It prints no tree: each layout must also keep its
source's tree, as [laid.lyr](laid.lyr) checks, and a copy of the layout that
glues a name to the next token fails `table` with `tree changed`. The runner
checks `aligned: 48 layouts at a fixed point`.

[fixtures.lyr](fixtures.lyr) reads the 11 next-dialect fixtures at the top of
[tests/dependent](../../dependent/) in a third process. Each must parse
completely, lay out to the same tree and format to itself, and a broken
source appended to them fails it. The runner checks the summary line,
`fixtures: 11 files at a fixed point`.

## Tokens

[tokens.lyr](tokens.lyr) lists the token table of single sources and of long
literals, edits one source and draws 2,000 random ones.
[tokens.md](tokens.md) describes the cases.

[contents.lyr](contents.lyr) and [fragments.lyr](fragments.lyr) check the
contents of literals and the text between their holes;
[literals.md](literals.md) describes them.

[bits.lyr](bits.lyr), [agree.lyr](agree.lyr) and [decimals.lyr](decimals.lyr)
check the values of numerals; [numerals.md](numerals.md) describes them.

[lexical.lyr](lexical.lyr) lays out those lexical forms in a process of its own.
`let s := "${"a"}" // kept` must lay out to itself: a lexer that split the holes made
the layout put spaces into the literal. A multiline string keeps its indentation when
the layout joins it to its line, also in the header of a clause. A tab behind its
closing quotes becomes the space before the next word. Two take CRLF from the line
breaks between tokens alone: LF code around a raw string that holds CRLF stays LF, and
CRLF code around a string of LF lines stays CRLF. Two keep a byte order mark first,
before `let x := 1` and before a comment. Two keep `1.25e-2` and `2.5E+10` as spelled.
Eleven place a dot or `?`: after a multiline string `?` and `. n` keep the space its
closing quotes need, `x.0 . 1` lays out as `x.0 .1` and `0x1 . f` keeps both, as `.f`
is a projection, while `x.0.size`, `1.f`, `m.1.1.0`, `1e5.0` and `"a"?` close up. A
selection on the line after a comment is `. m` for the same reason, and `.(m, n)`
stays together there. Five keep a string after the name `raw` on a line of its own, an
argument as in `(app raw "x")`, also in a group and in a header, while `raw "x"` stays
raw and `raw x` joins its line. Last, e and U+0301 make 3 bytes, 2 scalars and 1
grapheme. The runner checks
`lexical: 26 layouts at a fixed point, a grapheme of 2 scalars`.

[lines.lyr](lines.lyr) lays out the lines that comments, groups, callbacks and pipes
start, in another process. Before a line-starting close five comments stay one level
in, in a sequence, a sum and brackets, and keep a bar's line or the margin at the end.
Three break a group holding a comment, a call, a pair and the groups around a nested
one, while `(y)` stays. Two give each projection element of a broken sequence or
brackets its own line, and `map .name (.a)` stays. Nine count the levels of a group,
a match or a callback's bars from a line that a comment or a string after `raw`
continued, and an element after a comment or a callback on its own line keeps its
level. Eight check a single pipe, aligned chains, projection stages, clauses, postfix
grouping, comments and CRLF. The runner checks `lines: 28 layouts at a fixed point`.

## Brackets

[brackets.lyr](brackets.lyr) pins 18 located trees written from rule 14 of
the [syntax library](../../../lyren/syntax/README.md). `xs[i]` indexes,
while `xs [i]` and `xs // c` before `[i]` apply `xs` to brackets. The
spellings come from the language chapters and the
[rule corpus](../../cases/): `ref xs[0]`, `swap (mut xs[1]) ys`,
`visit [7, 8] consume_once`, an empty `[]`, `utf8.decode [195]`, the pair
`(3, [7, 5, 12])`, `m[i][j]`, `a.b[i].c`, a group and a name indexed
under `+`, and the `xs[0]` reads of `frame_length` without its shift.
Brackets in clause headers are atoms. Four broken inputs keep a missing
close inside an index, an unclosed literal and a literal closed by `)`,
and `let xs[0] := 1` misses its `:=`, since a declaration name takes no
index. `u8 3` still applies `u8`, while the superseded `(0 x : nat)` of
[TYP.USAGE.013](../../../lyren/.x/tests/types/usage/rejections.lyr) keeps
`(error 0 x)`, since a number takes no arguments, and the whole
`frame_length` declaration of the [design notes](../../../lyren/.x/spec/00-design.md),
written with `:=`, parses completely. Eight read
spreads from rule 16: `(..base, y := 2)` from [R169](../../../lyren/.x/tests/types/products/spreads.lyr#L10),
`(..p, 0)` from [R171](../../../lyren/.x/tests/types/products/spreads.lyr#L37),
`buf (..x, data := [1, 2, 3])` from [R178](../../../lyren/.x/tests/types/products/spreads.lyr#L137) and
named arguments `f {..defaults, size := 4}` complete, while a lone
`(..a)` misses its comma, `(..a; b)` and `[..xs, 1]` keep the dots as an
error, and `(.., a)` misses the spread operand. Four read the ranges of
rule 14: `xs[1..4]`, `mut xs[i..i + k]`, a cut `xs[1..]` and `[1..4]`, which
is no index. Every complete case also lays out at a fixed point. The runner
checks `brackets: 33 cases at a fixed point`.

[operators.lyr](operators.lyr) pins 13 more in a process of its own. Three
read rule 15: `(request ()?; finish x)` from
[INF.USE.011](../../../lyren/.x/tests/inference/usage/contracts.lyr) tries `request ()`,
`-f x?? + g y? * 2` puts each `?` inside the prefix and the operators,
and a lone `?` is an error. Shifts bind between `&` and `+`, and a
spaced `a < < b` is a chain whose middle operand is missing. Four read
comparison chains: `0 < mark 3 < mark 5`
from [R229](../../../lyren/.x/tests/syntax/operators/precedence.lyr#L12) shares `mark 3` between two links, a
chain of `<`, `<=` and `==` sits under `&&`, `(a < b) < c` stays one
comparison of a group, and `a < b <` keeps a missing operand in its last
link. Three read `**`: `a ** b ** c` from [R232](../../../lyren/.x/tests/syntax/operators/precedence.lyr#L56)
nests to the right, `2 * x ** 2 + y * z` binds it tightest, and a spaced
`a * * b` stays two multiplications with a missing operand. The runner
checks `operators: 14 cases at a fixed point`.

[aligned.lyr](aligned.lyr) pins seven layouts of these forms in its own
process: `visit [7,8] f` keeps the space before its
argument, `ref xs[ 0 ]` keeps the index against `xs`, a sequence of a
literal binding and an index breaks like any sequence,
`request () ?` loses the space before its `?`, `frame_length` puts its two
clauses on lines of their own, the guard `0<x<10` spaces its chain, and
`( .. base ,y:=2 )` keeps the dots against `base`.

## Holes

[holes.lyr](holes.lyr) pins 30 located trees written from rule 17 of the
[syntax library](../../../lyren/syntax/README.md), in a process of its
own. The rule cases come from [lyren/.x/tests](../../../lyren/.x/tests/): R220 renders
`(+ 1 2)` in a hole, R212 a pipeline, R221 nests a literal with a hole of
its own, as `syntax_nested` of
[syntax.jsonl](../../../lyren/.x/tests/syntax.jsonl) asks, R224 has two
holes, R265 applies `inner` in one and R269 keeps text around it. The raw
string of R214 and a string without holes stay leaves. `\${` stays text,
and a hole can hold braces, a match with literals and holes of its own, a
clause list and a multiline string's line. Eight broken holes must
recover: a missing operand after `+`, a lone `)`, an empty hole, `let`,
junk after an application, a clause whose arrow is missing, an empty hole
in a multiline string and a hole the lexer cannot close, which stays one
error token. Four more leave a hole of a multiline string open at its
line break: `x` before the break keeps `(missing close@20)` and the
declaration after the literal keeps `(let g 2)`, an empty hole keeps a
missing operand and a missing close, junk after an application stays
before the missing close, and an open hole in the multiline string of a
closed hole recovers inside it. Two more leave an ordinary string open
at the line break in such a hole, after LF and after CRLF: the string is
an error in the hole, `(app f (error "b))` before `(missing close@23)`.
Two more hide the closing brace behind a line comment, after `x` and
right after `${`, and recover the same way with the comment as trivia.
The last puts `ff` in a string in such a hole: the literal is two error
tokens that end at its closing line, and `(let g 2)` follows.
The lexer before these rules made each literal an error token up to its
open hole or string, the comment's end or the `ff`, and its closing run
opened a string that swallowed `let g := 2`. None of them may be laid
out. Every complete case lays out at a fixed point, and two layouts keep
the bytes of a hole and keep a match in a hole from breaking the group
around it.

Copies of the library that read strings as leaves, laid out a clause list in a hole
or let a match in a hole break its group each failed one of these checks. The
runner compares the summary line with [holes.out](holes.out),
`holes: 30 cases, 2 layouts at a fixed point`. The step budget and
the token limit of holes run with the other [limits](#limits) in their own process.

[edits.lyr](edits.lyr) follows `syntax_edit` at the tree level, without the
layout. It deletes the inner closing brace of `let s := "${f {x}}"`,
which leaves the hole open, so the literal is one error token while
`let g := 2` on the next line keeps its declaration. It deletes the inner
brace of `f {a := g {b := 1}}`, whose braces keep `(missing close@27)`,
and the parenthesis of `"${f (x)}"`, which recovers inside the hole.
Restored on the same arena, each source must give the node table of its
clean parse byte for byte, spans included. A copy of tokens.lyr whose
reset kept the repair count failed the restored parse, and one that kept
the node cursor failed the parse. The runner checks
`edits: 3 inner closers deleted, recovered and restored`.

## Constructors

[constructors.lyr](constructors.lyr) pins 18 located trees written from
rules 3 and 9 of the [syntax library](../../../lyren/syntax/README.md), in
a process of its own. The indexed family of
[the language chapter](../../../lyren/.x/spec/02-language.md) and D04
states `nil : ilist a 0` and `cons (a, ilist a n) : ilist a (succ n)`:
on one line, as the whole declaration from the book with its signature,
with a result on only some constructors and split on its indices. A
union result must be grouped, a guard keeps its infix bar, an arrow ends
a result, and a match arm with a result and no arrow leaves the next bar
a sibling. Six cases must recover: a result after a bare bar, a later
one, a bare arrow, a stray arrow before another constructor, a missing
result type and a trailing bar. Every complete case lays out at a fixed
point. In [aligned.lyr](aligned.lyr) two written layouts keep each result
on the line of its constructor, and a third holds the family split on its
indices. The same file built from the parser before
this rule fails the indexed case, and a copy of clauses.lyr that counted
no repair for a missing name fails the first unnamed case.
[Limits](#limits) checks the repair limit of unnamed constructors. The
runner checks `constructors: 18 cases at a fixed point`.

## Effects

[effects.lyr](effects.lyr) pins 22 located trees from rules 18 and 19 of the
[syntax library](../../../lyren/syntax/README.md): the row of
[21-resources](../../../lyren/.x/spec/21-resources.md), one effect, rows in
a clause, a local binding, a callback and a constructor, a row ended by
an arrow, and the console record and a pair, whose commas separate
components. The book's `read_text` with a body, its row on a line of its
own, is one declaration. A value, a guard, a trailing comma, a bar, a
row without its first effect and one whose arrow lacks its type recover,
and 16,380 effects stay one node at the token limit. A `let` that ends after
a function type with a row is an operation. Without the row, without the
arrow, with a row on its input alone and in a sequence it misses its value.
The program prints
trees without the layout: [aligned.lyr](aligned.lyr) pins layouts of the
complete forms, the declaration's on several lines. Rows are parsed
only, and the checker reports them unsupported. The parser before this
rule fails `spec`, a copy that reads rows in every mode fails `console`
and one without rows in results fails `result`. The runner checks
`effects: 22 cases, 16380 effects in one row`.

## Corpora

[corpora.lyr](corpora.lyr) reads the [case reader](../../../lyren/.x/runner/cases.lyr)'s requests for the [usage](../../../lyren/.x/tests/types/usage/), [erasure](../../../lyren/.x/tests/types/erasure/),
[rank](../../../lyren/.x/tests/inference/rank/), [runtime index](../../../lyren/.x/tests/types/indices/), [binding](../../../lyren/.x/tests/syntax/bindings/), [relation](../../../lyren/.x/tests/evidence/relations/),
[name](../../../lyren/.x/tests/inference/names/), [term](../../../lyren/.x/tests/types/terms/), [identity](../../../lyren/.x/tests/types/identity/), [usage inference](../../../lyren/.x/tests/inference/usage/)
and [view](../../../lyren/.x/tests/inference/views/) shards, one run per process to stay within a native program's memory.
Their outcomes belong to elaboration, so the program claims only the
syntax. A source rejected at parse must recover, as TYP.USAGE.012 to 014
do, and a unit then keeps its tree when it is laid out. Every other one must parse completely and lay
out at a fixed point with the same tree, whatever its elaboration
outcome, including the brackets of `bound`, `once` and `many`, the `?` of
`failed` and `cleanup`, and the `α` and `→` of INF.NAME.002. Like
settled.lyr it compares trees with [laid.lyr](laid.lyr) and prints none,
and the same faulty layout fails TYP.USAGE.007, once `binder_ordinary`.
Erasure adds three client modules, the rank and runtime index shards share
an input, and so do the binding, relation, name and term shards. The program
prints one line per input, such as
`corpora: 19 next rows, 3 of them rejected at parse`. The runner counts the
lines that begin a case in the text of the shards and requires the same number
of rows, so a new case needs no change here.

## Limits

Each limit accepts its last valid input, then fails one step past it with
its own reason and no tree or text. The same arena then parses `x | y`
again, and the same buffer lays it out. Every accepted tree is printed
and laid out, so the deepest inputs exercise the recursion of both passes.

| Mode | Case | Last accepted | Reason past it |
| --- | --- | --- | --- |
| `n` | Nested parentheses | 15 | Depth |
| `n` | Nested callbacks `(\| x -> ...)` | 10 | Depth |
| `n` | Nested matches | 15 | Depth |
| `n` | All nine operator levels in parentheses | 10 | Depth |
| `n` | Function type arrows | 30 | Depth |
| `n` | Powers `x ** x ** ...`, which nest to the right | 30 | Depth |
| `n` | Nested holes `"${"${x}"}"`, each read as an expression | 15 | Depth |
| `n` | Nested holes in multiline strings | 15 | Depth |
| `n` | `x + x + ...` | 62 operators | Height |
| `n` | Nested scopes `with h (...)` | 15 | Depth |
| `n` | Nested brackets | 15 | Depth |
| `n` | Nested spreads `(..(..x,),)` | 15 | Depth |
| `n` | Indices `x[0][0]...` | 61 | Height |
| `n` | Handlers `(let x := with ...; x)` | 20 | Height, and depth at 64 |
| `s` | Source bytes | 131,071 | Source |
| `s` | `f $ $ ...` | 1,024 error tokens | Repairs |
| `s` | `( \| : t \| : t ... )` | 1,024 missing constructor names | Repairs |
| `s` | Layout of `(x; ...; yz)` in a 1,032-byte buffer | 1,024 bytes of text | Layout |
| `t` | `(x, x, ...)` | 32,768 tokens | Tokens |
| `h` | `"${(x, x, ...)}"`, whose hole's tokens count while it is read | 16,380 commas | Tokens |

In `h`, four holes of 30 additions between two names also take more steps
than the 80 that the four tokens of the main table allow, so the parse
completes only while the tokens of each hole stay in the step budget. A
copy of groups.lyr whose step left the hole tokens out of the budget
rejects that source. Each mode runs in its own process, within the roughly 1.1 s that
a native program may run: on Apple silicon `h` takes 0.54 s.

## Drawn sources

[drawn.lyr](drawn.lyr) parses 1,000 sources that no case lists. In
[pieces.lyr](pieces.lyr) a fixed ZX81 generator alternates operands with
operators, postfixes, openers, closers and separators, joins pieces with
or without a space, makes one in sixteen noise, such as `let` or a stray
`)`, and has the prefixes `|x->`, `|->` and `x//c` with its line break,
the operator `with|x->` and the opener `with(h)(`; every
twentieth round nests 12 to 19 groups around `x`. Each parse keeps:

- it ends without a step failure, and a failure is a nesting limit that
  leaves no tree, after which the same arena parses `x`;
- the repair count equals the missing and error nodes;
- a recovered expression is never laid out;
- a complete tree lays out to text that changes only whitespace, so the
  other bytes, comments among them, come back in order;
- that text parses to the same nodes in the same order, apart from their
  spans, lays out to itself and keeps the levels that levels.lyr reads.

The noise holds `//c` and `///d`, each with its line break. A multiline
string, `.0` and `raw` with its line break meet what the layout keeps
apart: a layout without those rules fails the last rule on `""".0`, `0 .0`
or `raw` before `"""`, and one spacing an index on `__ [0]`. A copy whose
missing nodes count no repair fails the second on `9<(..with(h)( "s")`,
one dropping every comment the fourth on `[! _ ]<=x//c`, one closing a
group a level deeper the last on `[ | x -> (`, and the layouts before
#1319 and #1336 the last on `x //c` before `xs && [` and on `raw` before
`"s" with`. The loop allocates nothing, since the arena fills most of the
native heap, and 1,000 rounds leave room in the native fuel: 1,500 finish.
A digit joined to a name, as `0x` or `9xs`, is one error token. The runner checks
`drawn: 1000 sources, 379 complete and laid out, 591 recovered, 30 at the depth limit`.
A second process puts 300 of the sources between `let a:=0` and
`let c:=|x->x`, where each must settle too, though a broken one is read for
no levels: `drawn: 300 units, 184 laid out around a broken declaration`.
It prints no tree, so its unit leaves out observe.lyr.
