# Syntax test units

Each [syntax test](README.md) is one C0 unit. The
[document runner](../document/runner.lyr) starts with memory, the
[parser](../../../lyren/syntax/parser.files) and the output buffer.
It adds the observation and [layout](../../../lyren/syntax/layout.files)
where needed, then [checks.lyr](checks.lyr), the sources listed below and
the program itself. C0 once read at most 81,919 bytes after trimming, so a
unit carries only what its program uses. Layouts, settled, broken, drawn
and corpora take more tokens than the 21,998 that C0 once read, so the runner
builds them with the [wide compiler](../../../lyren/bootstrap/c0/core/README.md#units-with-more-tokens).

| Program | Additional sources | Standard input |
| --- | --- | --- |
| Replay | [rewrite.lyr](rewrite.lyr), [breaks.lyr](breaks.lyr), [rename.lyr](rename.lyr), [rows.lyr](rows.lyr), [requests.lyr](requests.lyr), [bars.lyr](bars.lyr), without the layout | The requests of the [bars](../../../lyren/.x/tests/syntax/bars/) shards |
| Layouts | [format.lyr](format.lyr), [kept.lyr](kept.lyr), [reparsed.lyr](reparsed.lyr), [levels.lyr](levels.lyr), [laid.lyr](laid.lyr), [rewrite.lyr](rewrite.lyr), [rows.lyr](rows.lyr), [requests.lyr](requests.lyr), [layouts.lyr](layouts.lyr), without the observation | The requests of the [bars](../../../lyren/.x/tests/syntax/bars/) shards |
| Relaid | [format.lyr](format.lyr), [kept.lyr](kept.lyr), [reparsed.lyr](reparsed.lyr), [rewrite.lyr](rewrite.lyr), [rows.lyr](rows.lyr), [breaks.lyr](breaks.lyr), [requests.lyr](requests.lyr), [relaid.lyr](relaid.lyr), without the observation | The requests of the [bars](../../../lyren/.x/tests/syntax/bars/) shards |
| Handlers | [rewrite.lyr](rewrite.lyr), [trees.lyr](trees.lyr), [rows.lyr](rows.lyr), [breaks.lyr](breaks.lyr), [steady.lyr](steady.lyr), [handlers.lyr](handlers.lyr), without the layout | [handlers.jsonl](../../../lyren/.x/tests/placement/handlers.jsonl) |
| Settled | [format.lyr](format.lyr), [kept.lyr](kept.lyr), [reparsed.lyr](reparsed.lyr), [levels.lyr](levels.lyr), [laid.lyr](laid.lyr), [rewrite.lyr](rewrite.lyr), [rows.lyr](rows.lyr), [settled.lyr](settled.lyr), without the observation | [handlers.jsonl](../../../lyren/.x/tests/placement/handlers.jsonl) |
| Scopes | [rewrite.lyr](rewrite.lyr), [trees.lyr](trees.lyr), [rows.lyr](rows.lyr), [breaks.lyr](breaks.lyr), [steady.lyr](steady.lyr), [scopes.lyr](scopes.lyr), without the layout | None |
| Broken | [format.lyr](format.lyr), [kept.lyr](kept.lyr), [reparsed.lyr](reparsed.lyr), [levels.lyr](levels.lyr), [laid.lyr](laid.lyr), [broken.lyr](broken.lyr), without the observation | None |
| Limits | [limits.lyr](limits.lyr) | One byte per run, `n`, `s`, `t` or `h` |
| Drawn | [kept.lyr](kept.lyr), [levels.lyr](levels.lyr), [pieces.lyr](pieces.lyr), [drawn.lyr](drawn.lyr), without the observation | One byte per run, `e`, `l`, `u` or `b` |
| Blocks | [rewrite.lyr](rewrite.lyr), [trees.lyr](trees.lyr), [format.lyr](format.lyr), [settle.lyr](settle.lyr), [blocks.lyr](blocks.lyr) | [blocks.txt](blocks.txt) |
| Sources | [trees.lyr](trees.lyr), [format.lyr](format.lyr), [settle.lyr](settle.lyr), [sources.lyr](sources.lyr) | None |
| Aligned | [format.lyr](format.lyr), [kept.lyr](kept.lyr), [reparsed.lyr](reparsed.lyr), [levels.lyr](levels.lyr), [laid.lyr](laid.lyr), [aligned.lyr](aligned.lyr), without the observation | None |
| Fixtures | [rewrite.lyr](rewrite.lyr), [trees.lyr](trees.lyr), [format.lyr](format.lyr), [settle.lyr](settle.lyr), [fixtures.lyr](fixtures.lyr) | The [dependent fixtures](../../dependent/), each followed by NUL |
| Tokens | [tokens_random.lyr](tokens_random.lyr), [token_cases.lyr](token_cases.lyr), [tokens.lyr](tokens.lyr), without the layout or the observation | One byte per run, `c` or `s` |
| Contents | [characters.files](../../../lyren/syntax/characters.files), [text.lyr](../../../lyren/syntax/text.lyr), [contents.lyr](contents.lyr), without the layout or the observation | None |
| Fragments | [characters.files](../../../lyren/syntax/characters.files), [text.lyr](../../../lyren/syntax/text.lyr), [lyren/syntax/fragments.lyr](../../../lyren/syntax/fragments.lyr), [fragments.lyr](fragments.lyr), without the layout or the observation | None |
| Origins | [characters.files](../../../lyren/syntax/characters.files), [text.lyr](../../../lyren/syntax/text.lyr), [lyren/syntax/fragments.lyr](../../../lyren/syntax/fragments.lyr), [lyren/syntax/origins.lyr](../../../lyren/syntax/origins.lyr), [origins.lyr](origins.lyr), without the layout or the observation | None |
| Nested | [nested.lyr](nested.lyr), without the layout or the observation | None |
| Characters | [trees.lyr](trees.lyr), [format.lyr](format.lyr), [settle.lyr](settle.lyr), [characters.files](../../../lyren/syntax/characters.files), [chars.lyr](chars.lyr) | None |
| Bits | [integers.lyr](../../../lyren/syntax/integers.lyr), [numerals.lyr](../../../lyren/syntax/numerals.lyr), [bits.lyr](bits.lyr), after the arena, its tokens, the lexer and the output buffer alone | None |
| Agreement | [integers.lyr](../../../lyren/syntax/integers.lyr), [numerals.lyr](../../../lyren/syntax/numerals.lyr), [agree.lyr](agree.lyr), after the arena, its tokens, the lexer and the output buffer alone | None |
| Decimals | [integers.lyr](../../../lyren/syntax/integers.lyr), [numerals.lyr](../../../lyren/syntax/numerals.lyr), [decimal.lyr](../../../lyren/syntax/decimal.lyr), [decimals.lyr](decimals.lyr), after the arena, its tokens, the lexer and the output buffer alone | None |
| Composed | [composed.lyr](composed.lyr), then the arena, its tokens and the lexer, [characters.files](../../../lyren/syntax/characters.files) and [lyren/syntax/composed.lyr](../../../lyren/syntax/composed.lyr) alone | None |
| Lexical | [trees.lyr](trees.lyr), [format.lyr](format.lyr), [settle.lyr](settle.lyr), [lexical.lyr](lexical.lyr) | None |
| Lines | [trees.lyr](trees.lyr), [format.lyr](format.lyr), [settle.lyr](settle.lyr), [lines.lyr](lines.lyr) | None |
| Brackets | [trees.lyr](trees.lyr), [format.lyr](format.lyr), [settle.lyr](settle.lyr), [brackets.lyr](brackets.lyr) | None |
| Operators | [trees.lyr](trees.lyr), [format.lyr](format.lyr), [settle.lyr](settle.lyr), [operators.lyr](operators.lyr) | None |
| Holes | [trees.lyr](trees.lyr), [format.lyr](format.lyr), [settle.lyr](settle.lyr), [holes.lyr](holes.lyr) | None |
| Edits | [rewrite.lyr](rewrite.lyr), [trees.lyr](trees.lyr), [rows.lyr](rows.lyr), [edits.lyr](edits.lyr), without the layout | None |
| Constructors | [trees.lyr](trees.lyr), [format.lyr](format.lyr), [settle.lyr](settle.lyr), [constructors.lyr](constructors.lyr) | None |
| Effects | [rewrite.lyr](rewrite.lyr), [trees.lyr](trees.lyr), [rows.lyr](rows.lyr), [effects.lyr](effects.lyr), without the layout | None |
| Corpora | [format.lyr](format.lyr), [kept.lyr](kept.lyr), [reparsed.lyr](reparsed.lyr), [levels.lyr](levels.lyr), [laid.lyr](laid.lyr), [rewrite.lyr](rewrite.lyr), [rows.lyr](rows.lyr), [requests.lyr](requests.lyr), [corpora.lyr](corpora.lyr), without the observation | The requests of the [usage](../../../lyren/.x/tests/types/usage/), [erasure](../../../lyren/.x/tests/types/erasure/), [rank](../../../lyren/.x/tests/inference/rank/), [runtime index](../../../lyren/.x/tests/types/indices/), [binding](../../../lyren/.x/tests/syntax/bindings/), [relation](../../../lyren/.x/tests/evidence/relations/), [name](../../../lyren/.x/tests/inference/names/), [term](../../../lyren/.x/tests/types/terms/), [identity](../../../lyren/.x/tests/types/identity/), [usage inference](../../../lyren/.x/tests/inference/usage/) or [view](../../../lyren/.x/tests/inference/views/) shards, per run |

## Room

The two halves ran in one program until the library grew: the replay,
the layouts and the helpers they share reached 81,526 of C0's 81,919
input bytes after trimming. Each program now carries only what it uses.
The replay compares trees, so it leaves out the layout and
[format.lyr](format.lyr), and only it takes [rename.lyr](rename.lyr), the
renaming that the other rewrites in [rewrite.lyr](rewrite.lyr) do not
need: 69,766 bytes. format.lyr needs nothing from rewrite.lyr, so lexical
and brackets, which rewrite no source, take 72,077 and 75,585, and the
tokens program, without the layout, 65,424.

The library kept growing, and by 8762ccca the handlers program took
81,996 bytes and equality 81,907. The rewrites that move line breaks
now live in [breaks.lyr](breaks.lyr), which only the replay, the layout
rewrites and the handler programs take, and the twelve handler neighbors run in a
process of their own. At that revision handlers takes 78,978, scopes
75,715, equality 79,106, sources 78,822, corpora 75,730 and layouts
79,581. By a54764dd the layouts program had grown to 81,665 again, so
its rewrites moved to relaid.lyr: layouts takes 79,389 and relaid 79,574.

By 6ec12647 the lexer had grown and drawn took 81,789, equality 81,568,
handlers 81,440 and sources 81,284. The output buffer now lives in
output.lyr, so drawn, which prints no tree, leaves out observe.lyr. The
equality and handler rows compare trees without the layout, from
[trees.lyr](trees.lyr), and [settled.lyr](settled.lyr) lays their rows out in
a process of its own. sources.lyr keeps its trees, and its layouts and
whole sources moved to [aligned.lyr](aligned.lyr). Then drawn takes 74,651,
equality 68,380, handlers 68,253, settled 78,427, sources 78,243, aligned
77,635, scopes 78,229, layouts 79,773 and relaid 79,958. Reading holes
then added 1,650 bytes to every unit with the parser: at 82ce7a08 drawn
takes 76,148, settled 80,093, holes 80,215, scopes 79,895, brackets
81,144, layouts 81,439 and relaid 81,624, so layouts, relaid and
brackets come next.

The layouts and relaid programs then stopped printing trees. A layout
keeps its tree when the non-blank bytes of the source come back in order
and its parse gives the same nodes, apart from their spans, which
[kept.lyr](kept.lyr) checks as the drawn sources always did. So their units
leave out observe.lyr and [trees.lyr](trees.lyr). The checks that print,
format_tree and settles, moved from format.lyr to [settle.lyr](settle.lyr),
and format_copy to checks.lyr. At 3be8d773 layouts takes 74,948 instead of
81,410 and relaid 74,987 instead of 81,595. A copy of the layout that
dropped every comment fails relaid's comment rewrite with `layout changed
more than whitespace`. brackets, at 81,121, was then the tightest unit,
so its seven written layouts moved to aligned.lyr: at cba43614 brackets
takes 79,881 and aligned 80,258. Constructor results then added 625
bytes to the library: at 7d1ede63 aligned takes 80,621, holes 80,555,
settled 80,433, brackets 80,244, scopes 80,235 and corpora 80,204, and
constructors takes 80,956. Hexadecimal numerals added 473 more, which
left constructors at 81,429, so the repair limit of unnamed constructors
moved to limits.lyr: at d3e14335 constructors takes 80,409, limits
78,971, aligned 81,094 and holes 81,028. The step budget and the token
limit of holes then moved to a fourth limits process, `h`: at b508421c
holes takes 79,557 and limits 79,788. The whole fixture files then left
aligned.lyr for [fixtures.lyr](fixtures.lyr), and aligned, which no longer
reads input, dropped rewrite.lyr: at 2b5b5184 aligned takes 78,824 and
fixtures 78,235. By bdc3caa7 settled took 80,906, brackets 80,717,
scopes 80,708 and corpora 80,677. Settled and corpora only check that a
row settles or recovers, so they now compare trees with
[laid.lyr](laid.lyr), as layouts.lyr does, and leave out observe.lyr: at
db74fc7c settled takes 74,585, corpora 74,512 and layouts 75,910.
Rows of effects then added 978 bytes to the parser and 91 to the
observation: on 74ef0c1e brackets takes 81,786, scopes 81,777,
constructors 81,478, effects 81,033, sources 80,971, limits 80,857,
holes 80,626 and aligned, with two layouts of rows, 80,327, so brackets
and scopes come next. scopes.lyr then left the layout of its six complete
cases to aligned.lyr, which writes them out, and aligned.lyr compares each
layout's tree with [laid.lyr](laid.lyr) and leaves out observe.lyr: on
4dd6f890 scopes takes 70,157 and aligned 77,531 with 24 layouts. The
postfix `?`, the shifts, the chains and `**` then left brackets.lyr for
[operators.lyr](operators.lyr): brackets takes 80,798 and operators 78,602.
The three written layouts of constructors.lyr then moved to aligned.lyr,
as those of brackets did: on 815adc02 constructors takes 80,528 instead
of 81,478 and aligned 78,248. effects.lyr then left the layouts of its
nine complete cases to aligned.lyr as well and runs without the layout:
on 42d7f92c effects takes 70,595 instead of 81,033 and aligned 79,261.
The postfix with cases and the callback bindings then left sources.lyr
for scopes.lyr, and aligned.lyr writes their layouts: on 59518187 sources
takes 80,275 instead of 80,971, scopes 70,855 and aligned 79,545. The
book's read_text with a body then added a declaration across lines to
effects and its layout to aligned: effects takes 71,378, aligned 80,007.
The trim then began to drop the spaces between tokens, so C0's token
limit, 21,999 at that revision and past which it reports E5, bound before
its byte limit. On
30e1d194 drawn took 21,750 tokens, though it never calls kept_tree, so
kept_tree moved to laid.lyr beside the comparison of string bytes: drawn
takes 21,642 tokens, aligned 21,768 and relaid, now the tightest, 21,845.
The pipeline layouts of 9e0f7362 then left relaid at 21,966 tokens, though
it compares rewrites and never reads levels or settles a layout. The level
checks moved from kept.lyr to [levels.lyr](levels.lyr), and kept_tree with
the string comparison from laid.lyr to [reparsed.lyr](reparsed.lyr), so
laid.lyr keeps only laid_settles. On 26f734fe relaid takes 20,771 tokens
instead of 21,966 and drawn keeps its 21,763. Both compile to the images
they had, and the settling programs keep their tokens. The open holes of
0454a2ad and 0dc8affa then took aligned past the limit, and after
7ea0181e it took 21,964 tokens, though it writes its layouts and reads
no rows. The settling list now ends before rewrite.lyr and rows.lyr, which
the programs that read rows on standard input add after it: on a553f48c
aligned takes 21,015 tokens and compiles to the image it had, while
layouts, settled, corpora and relaid keep their tokens and bytes.
lexical, which prints trees, then took 81,689 of the 81,919 bytes, the
next limit a library change would reach. Its layouts of the lines that
comments, groups, callbacks and pipes start moved to
[lines.lyr](lines.lyr), a process of its own: on 23ed76cd lexical takes
77,550 bytes and 21,085 tokens, and lines 76,939 bytes and 20,872 tokens.
Measure the trimmed bytes and the tokens of each program before the
library grows.

## Run on Apple silicon

From the root of a trusted checkout, use Bash and the Xcode Command Line
Tools. Run [`./x boot`](../../../.x/setup.md#on-apple-silicon) first. The
[document runner](../document/runner.lyr) replays 21 cases from three shards.
Build the case reader and the replay with the
[wide compiler](../../../lyren/bootstrap/c0/core/README.md#units-with-more-tokens).
The boot's `darwin_arm64` writes a Mach-O object for the system linker.

```bash
set -eo pipefail
tools=$(dirname "$(cat .work/boot-path)")/workspace-tools
sdk=$(xcrun --sdk macosx --show-sdk-path)
work=$(mktemp -d .work/bars.XXXXXXXX)
build_unit() {
  local name=$1
  shift
  bash .x/join.sh "$@" | "$tools/c0_wide" | "$tools/darwin_arm64" > "$work/$name.o"
  /usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$sdk" -lSystem -o "$work/$name" "$work/$name.o"
}
build_unit cases \
  lyren/syntax/{memory.lyr,lexer.files,output.lyr,characters.files,text.lyr} \
  tests/compiler/syntax/checks.lyr \
  lyren/.x/runner/{summary,ir,claims,cases,adapters,lists,runs,aliases,previews,pairs}.lyr
build_unit bars lyren/syntax/{memory.lyr,parser.files,output.lyr,observe.lyr} \
  tests/compiler/syntax/{checks,rewrite,breaks,rename,rows,requests,bars}.lyr
for shard in infix clauses recovery; do
  printf R | cat - "lyren/.x/tests/syntax/bars/$shard.lyr" | "$work/cases"
done > "$work/bars.requests"
"$work/bars" < "$work/bars.requests"
```

Expect `bars: 21 cases, 5 rewrites each`. If the linker reports an unknown
file type, run `file "$work/bars.o"`. The Linux tool `lower` writes an x86-64
ELF executable. Check the tool path and rebuild both units with `darwin_arm64`.

Use the sources in the table above in order for each other program.
Check the trimmed size before adding to shared helpers. The ordinary
compiler reports `E1@122879` when a unit exceeds its input limit. A native
build of the line or width lint reads one file on standard input, as in
`lint < tests/compiler/syntax/drawn.lyr`. It ignores a path argument, so a
silent run with a path but empty input proves nothing.
On Apple silicon the replay took 0.15 s, the equality replay 0.23 s and
the handlers replay 0.07 s.
The limit modes took 0.02 s, 0.07 s and 0.58 s, the last about half of
the native instruction budget.
