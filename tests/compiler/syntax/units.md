# Syntax test units

Each program of the [syntax tests](README.md) is one C0 unit. The
[document runner](../document/runner.lr) concatenates the ten library
sources of [lyren/syntax](../../../lyren/syntax/README.md) in their
documented order, leaving out the layout or the observation where a row
below says so, then [checks.lr](checks.lr), the sources listed here and
the program itself. C0 once read at most 81,919 bytes after trimming, so a
unit carries only what its program uses. Layouts, settled, broken, drawn
and corpora take more tokens than the 21,998 that C0 once read, so the runner
builds them with the [wide compiler](../../../lyren/bootstrap/c0/core/README.md#units-with-more-tokens).
aligned, with 44,880 instructions, fits only the ordinary one.

| Program | Additional sources | Standard input |
| --- | --- | --- |
| Replay | [rewrite.lr](rewrite.lr), [breaks.lr](breaks.lr), [rename.lr](rename.lr), [rows.lr](rows.lr), [bars.lr](bars.lr), without the layout | [bars.jsonl](../../../lyren/.x/tests/bars.jsonl) |
| Layouts | [format.lr](format.lr), [kept.lr](kept.lr), [reparsed.lr](reparsed.lr), [levels.lr](levels.lr), [laid.lr](laid.lr), [rewrite.lr](rewrite.lr), [rows.lr](rows.lr), [layouts.lr](layouts.lr), without the observation | [bars.jsonl](../../../lyren/.x/tests/bars.jsonl) |
| Relaid | [format.lr](format.lr), [kept.lr](kept.lr), [reparsed.lr](reparsed.lr), [rewrite.lr](rewrite.lr), [rows.lr](rows.lr), [breaks.lr](breaks.lr), [relaid.lr](relaid.lr), without the observation | [bars.jsonl](../../../lyren/.x/tests/bars.jsonl) |
| Handlers | [rewrite.lr](rewrite.lr), [trees.lr](trees.lr), [rows.lr](rows.lr), [breaks.lr](breaks.lr), [steady.lr](steady.lr), [handlers.lr](handlers.lr), without the layout | [handlers.jsonl](../../../lyren/.x/tests/placement/handlers.jsonl) |
| Settled | [format.lr](format.lr), [kept.lr](kept.lr), [reparsed.lr](reparsed.lr), [levels.lr](levels.lr), [laid.lr](laid.lr), [rewrite.lr](rewrite.lr), [rows.lr](rows.lr), [settled.lr](settled.lr), without the observation | [handlers.jsonl](../../../lyren/.x/tests/placement/handlers.jsonl) |
| Scopes | [rewrite.lr](rewrite.lr), [trees.lr](trees.lr), [rows.lr](rows.lr), [breaks.lr](breaks.lr), [steady.lr](steady.lr), [scopes.lr](scopes.lr), without the layout | None |
| Broken | [format.lr](format.lr), [kept.lr](kept.lr), [reparsed.lr](reparsed.lr), [levels.lr](levels.lr), [laid.lr](laid.lr), [broken.lr](broken.lr), without the observation | None |
| Limits | [limits.lr](limits.lr) | One byte per run, `n`, `s`, `t` or `h` |
| Drawn | [kept.lr](kept.lr), [levels.lr](levels.lr), [drawn.lr](drawn.lr), without the observation | One byte per run, `e` or `u` |
| Sources | [trees.lr](trees.lr), [format.lr](format.lr), [settle.lr](settle.lr), [sources.lr](sources.lr) | None |
| Aligned | [format.lr](format.lr), [kept.lr](kept.lr), [reparsed.lr](reparsed.lr), [levels.lr](levels.lr), [laid.lr](laid.lr), [aligned.lr](aligned.lr), without the observation | None |
| Fixtures | [rewrite.lr](rewrite.lr), [trees.lr](trees.lr), [format.lr](format.lr), [settle.lr](settle.lr), [fixtures.lr](fixtures.lr) | The [dependent fixtures](../../dependent/), each followed by NUL |
| Tokens | [tokens.lr](tokens.lr), without the layout or the observation | One byte per run, `c` or `s` |
| Contents | [text.lr](../../../lyren/syntax/text.lr), [contents.lr](contents.lr), without the layout or the observation | None |
| Fragments | [text.lr](../../../lyren/syntax/text.lr), [lyren/syntax/fragments.lr](../../../lyren/syntax/fragments.lr), [fragments.lr](fragments.lr), without the layout or the observation | None |
| Bits | [rewrite.lr](rewrite.lr), [rows.lr](rows.lr), [integers.lr](../../../lyren/syntax/integers.lr), [numerals.lr](../../../lyren/syntax/numerals.lr), [bits.lr](bits.lr), after the arena, its tokens, the lexer and the output buffer alone | [bits.jsonl](../../../lyren/.x/tests/bits.jsonl) |
| Agreement | [integers.lr](../../../lyren/syntax/integers.lr), [numerals.lr](../../../lyren/syntax/numerals.lr), [agree.lr](agree.lr), after the arena, its tokens, the lexer and the output buffer alone | None |
| Decimals | [integers.lr](../../../lyren/syntax/integers.lr), [numerals.lr](../../../lyren/syntax/numerals.lr), [decimal.lr](../../../lyren/syntax/decimal.lr), [decimals.lr](decimals.lr), after the arena, its tokens, the lexer and the output buffer alone | None |
| Lexical | [trees.lr](trees.lr), [format.lr](format.lr), [settle.lr](settle.lr), [lexical.lr](lexical.lr) | None |
| Lines | [trees.lr](trees.lr), [format.lr](format.lr), [settle.lr](settle.lr), [lines.lr](lines.lr) | None |
| Brackets | [trees.lr](trees.lr), [format.lr](format.lr), [settle.lr](settle.lr), [brackets.lr](brackets.lr) | None |
| Operators | [trees.lr](trees.lr), [format.lr](format.lr), [settle.lr](settle.lr), [operators.lr](operators.lr) | None |
| Holes | [trees.lr](trees.lr), [format.lr](format.lr), [settle.lr](settle.lr), [holes.lr](holes.lr) | None |
| Edits | [rewrite.lr](rewrite.lr), [trees.lr](trees.lr), [rows.lr](rows.lr), [edits.lr](edits.lr), without the layout | None |
| Constructors | [trees.lr](trees.lr), [format.lr](format.lr), [settle.lr](settle.lr), [constructors.lr](constructors.lr) | None |
| Effects | [rewrite.lr](rewrite.lr), [trees.lr](trees.lr), [rows.lr](rows.lr), [effects.lr](effects.lr), without the layout | None |
| Corpora | [format.lr](format.lr), [kept.lr](kept.lr), [reparsed.lr](reparsed.lr), [levels.lr](levels.lr), [laid.lr](laid.lr), [rewrite.lr](rewrite.lr), [rows.lr](rows.lr), [corpora.lr](corpora.lr), without the observation | The requests of the [usage](../../../lyren/.x/tests/types/usage/), [erasure](../../../lyren/.x/tests/types/erasure/), [rank](../../../lyren/.x/tests/inference/rank/), [runtime index](../../../lyren/.x/tests/types/indices/), [binding](../../../lyren/.x/tests/syntax/bindings/), [relation](../../../lyren/.x/tests/evidence/relations/), [name](../../../lyren/.x/tests/inference/names/), [term](../../../lyren/.x/tests/types/terms/), [identity](../../../lyren/.x/tests/types/identity/), [usage inference](../../../lyren/.x/tests/inference/usage/) or [view](../../../lyren/.x/tests/inference/views/) shards, per run |

## Room

The two halves ran in one program until the library grew: the replay,
the layouts and the helpers they share reached 81,526 of C0's 81,919
input bytes after trimming. Each program now carries only what it uses.
The replay compares trees, so it leaves out the layout and
[format.lr](format.lr), and only it takes [rename.lr](rename.lr), the
renaming that the other rewrites in [rewrite.lr](rewrite.lr) do not
need: 69,766 bytes. format.lr needs nothing from rewrite.lr, so lexical
and brackets, which rewrite no source, take 72,077 and 75,585, and the
tokens program, without the layout, 65,424.

The library kept growing, and by 8762ccca the handlers program took
81,996 bytes and equality 81,907. The rewrites that move line breaks
now live in [breaks.lr](breaks.lr), which only the replay, the layout
rewrites and the handler programs take, and the twelve handler neighbors run in a
process of their own. At that revision handlers takes 78,978, scopes
75,715, equality 79,106, sources 78,822, corpora 75,730 and layouts
79,581. By a54764dd the layouts program had grown to 81,665 again, so
its rewrites moved to relaid.lr: layouts takes 79,389 and relaid 79,574.

By 6ec12647 the lexer had grown and drawn took 81,789, equality 81,568,
handlers 81,440 and sources 81,284. The output buffer now lives in
output.lr, so drawn, which prints no tree, leaves out observe.lr. The
equality and handler rows compare trees without the layout, from
[trees.lr](trees.lr), and [settled.lr](settled.lr) lays their rows out in
a process of its own. sources.lr keeps its trees, and its layouts and
whole sources moved to [aligned.lr](aligned.lr). Then drawn takes 74,651,
equality 68,380, handlers 68,253, settled 78,427, sources 78,243, aligned
77,635, scopes 78,229, layouts 79,773 and relaid 79,958. Reading holes
then added 1,650 bytes to every unit with the parser: at 82ce7a08 drawn
takes 76,148, settled 80,093, holes 80,215, scopes 79,895, brackets
81,144, layouts 81,439 and relaid 81,624, so layouts, relaid and
brackets come next.

The layouts and relaid programs then stopped printing trees. A layout
keeps its tree when the non-blank bytes of the source come back in order
and its parse gives the same nodes, apart from their spans, which
[kept.lr](kept.lr) checks as the drawn sources always did. So their units
leave out observe.lr and [trees.lr](trees.lr). The checks that print,
format_tree and settles, moved from format.lr to [settle.lr](settle.lr),
and format_copy to checks.lr. At 3be8d773 layouts takes 74,948 instead of
81,410 and relaid 74,987 instead of 81,595. A copy of the layout that
dropped every comment fails relaid's comment rewrite with `layout changed
more than whitespace`. brackets, at 81,121, was then the tightest unit,
so its seven written layouts moved to aligned.lr: at cba43614 brackets
takes 79,881 and aligned 80,258. Constructor results then added 625
bytes to the library: at 7d1ede63 aligned takes 80,621, holes 80,555,
settled 80,433, brackets 80,244, scopes 80,235 and corpora 80,204, and
constructors takes 80,956. Hexadecimal numerals added 473 more, which
left constructors at 81,429, so the repair limit of unnamed constructors
moved to limits.lr: at d3e14335 constructors takes 80,409, limits
78,971, aligned 81,094 and holes 81,028. The step budget and the token
limit of holes then moved to a fourth limits process, `h`: at b508421c
holes takes 79,557 and limits 79,788. The whole fixture files then left
aligned.lr for [fixtures.lr](fixtures.lr), and aligned, which no longer
reads input, dropped rewrite.lr: at 2b5b5184 aligned takes 78,824 and
fixtures 78,235. By bdc3caa7 settled took 80,906, brackets 80,717,
scopes 80,708 and corpora 80,677. Settled and corpora only check that a
row settles or recovers, so they now compare trees with
[laid.lr](laid.lr), as layouts.lr does, and leave out observe.lr: at
db74fc7c settled takes 74,585, corpora 74,512 and layouts 75,910.
Rows of effects then added 978 bytes to the parser and 91 to the
observation: on 74ef0c1e brackets takes 81,786, scopes 81,777,
constructors 81,478, effects 81,033, sources 80,971, limits 80,857,
holes 80,626 and aligned, with two layouts of rows, 80,327, so brackets
and scopes come next. scopes.lr then left the layout of its six complete
cases to aligned.lr, which writes them out, and aligned.lr compares each
layout's tree with [laid.lr](laid.lr) and leaves out observe.lr: on
4dd6f890 scopes takes 70,157 and aligned 77,531 with 24 layouts. The
postfix `?`, the shifts, the chains and `**` then left brackets.lr for
[operators.lr](operators.lr): brackets takes 80,798 and operators 78,602.
The three written layouts of constructors.lr then moved to aligned.lr,
as those of brackets did: on 815adc02 constructors takes 80,528 instead
of 81,478 and aligned 78,248. effects.lr then left the layouts of its
nine complete cases to aligned.lr as well and runs without the layout:
on 42d7f92c effects takes 70,595 instead of 81,033 and aligned 79,261.
The postfix with cases and the callback bindings then left sources.lr
for scopes.lr, and aligned.lr writes their layouts: on 59518187 sources
takes 80,275 instead of 80,971, scopes 70,855 and aligned 79,545. The
book's read_text with a body then added a declaration across lines to
effects and its layout to aligned: effects takes 71,378, aligned 80,007.
The trim then began to drop the spaces between tokens, so C0's token
limit, 21,999 at that revision and past which it reports E5, bound before
its byte limit. On
30e1d194 drawn took 21,750 tokens, though it never calls kept_tree, so
kept_tree moved to laid.lr beside the comparison of string bytes: drawn
takes 21,642 tokens, aligned 21,768 and relaid, now the tightest, 21,845.
The pipeline layouts of 9e0f7362 then left relaid at 21,966 tokens, though
it compares rewrites and never reads levels or settles a layout. The level
checks moved from kept.lr to [levels.lr](levels.lr), and kept_tree with
the string comparison from laid.lr to [reparsed.lr](reparsed.lr), so
laid.lr keeps only laid_settles. On 26f734fe relaid takes 20,771 tokens
instead of 21,966 and drawn keeps its 21,763. Both compile to the images
they had, and the settling programs keep their tokens. The open holes of
0454a2ad and 0dc8affa then took aligned past the limit, and after
7ea0181e it took 21,964 tokens, though it writes its layouts and reads
no rows. The settling list now ends before rewrite.lr and rows.lr, which
the programs that read rows on standard input add after it: on a553f48c
aligned takes 21,015 tokens and compiles to the image it had, while
layouts, settled, corpora and relaid keep their tokens and bytes.
lexical, which prints trees, then took 81,689 of the 81,919 bytes, the
next limit a library change would reach. Its layouts of the lines that
comments, groups, callbacks and pipes start moved to
[lines.lr](lines.lr), a process of its own: on 23ed76cd lexical takes
77,550 bytes and 21,085 tokens, and lines 76,939 bytes and 20,872 tokens.
Measure the trimmed bytes and the tokens of each program before the
library grows.

## Run on Apple silicon

Build each program like any C0 unit. Every program is over C0's 81,919
source bytes, so trim it with
[bind_input.lr](../../../lyren/build/native/bind_input.lr) first, as the
runner's `trim` step does:

```text
cat lyren/syntax/{arena,tokens,lexer,expressions,groups,clauses}.lr \
  lyren/syntax/{output,observe}.lr \
  tests/compiler/syntax/{checks,rewrite,breaks,rename,rows,bars}.lr > bars.lr
trim < bars.lr > trimmed.lr
c0 < trimmed.lr > bars.b0
lower < bars.b0 > bars.o
ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o bars bars.o
./bars < lyren/.x/tests/bars.jsonl
```

It prints `bars: 21 rows, 5 rewrites each`. The other programs take the
sources the table at the top lists, in that order. C0 rejects a trimmed
unit over its limit with `E1@81919`, so measure the trimmed size of each
program before adding to the library or the shared helpers. A native
build of the line or width lint reads one file on standard input, as in
`lint < tests/compiler/syntax/drawn.lr`. It ignores a path argument, so a
silent run with a path but empty input proves nothing.
On Apple silicon the replay took 0.15 s, the equality replay 0.23 s and
the handlers replay 0.07 s.
The limit modes took 0.02 s, 0.07 s and 0.58 s, the last about half of
the native instruction budget.
