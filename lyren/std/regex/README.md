# Searches with an expression

[regex.lyr](regex.lyr) · [backtrack.lyr](backtrack.lyr) · [together.lyr](together.lyr) ·
[Standard library](../README.md)

`env.std.regex` finds in a text what an expression describes, takes the parts of it out and
puts something else in their place. `find` and `matches` of a [text](../text.md) are faster
where they can say it.

```text
$ cat dates.lyr
let env.core.effect.(fail, log)
let env.core.failure.(oom)
let env.core.mem.(alloc, arena, mut)
let env.core.option.(none, some)
let env.core.text.(str, string)
let env.std.(regex, regex.(hit, regex), text.builder)

let r := arena 1000000

let main :=
  | () -> (
    let date := mut (regex.parse_in r raw "(\d{4})-(?<month>\d\d)-(\d\d)");
    let text := "from 2026-12-24 to 2027-01-06";
    let days := regex.fold (told text) "" text date;
    log "days:${days}";
    match regex.first text date with
      | none   -> log "no day"
      | some x -> (
        let groups := regex.groups_of x text date;
        match regex.group 2 groups with
          | some at -> log "the first one is in month ${regex.part at text}"
          | none    -> ()
      );
    let page := mut (builder.empty_in r);
    regex.replace "$3.$<month>.$1" text date page;
    log (builder.view page)
  )

let told : str -> string -> hit -> string / alloc, fail oom :=
  | text line x -> "${line} ${regex.part x text}"
$ lyr run dates.lyr
days: 2026-12-24 2027-01-06
the first one is in month 12
from 24.12.2026 to 06.01.2027
value ()
```

A program reads an expression once with `parse_in` and searches many texts with it. `x` is
that expression. It is on loan with `mut`, since it [keeps what it learns](#how-it-searches).
A `hit` has the offset `from` at which a match starts and the offset `to` behind it.

| Function | Answer |
| --- | --- |
| `parse_in r form` | The expression, whose storage comes from the provider `r`. It fails with a `problem` if the text is none |
| `message why` | What is wrong and at which offset, in a few words |
| `first text x` | `some` hit for the first match, or `none` |
| `next at text x` | The first match starting at or after `at`. Earlier text still counts for `^` and `\b` |
| `check_hit i j text x` | `err` at a bad slice offset, `ok none` if `here i` misses or selects a different end, `ok (some hit)` otherwise |
| `after hit text x` | The next one behind a hit |
| `here at text x` | The match starting exactly at `at`, or `none` |
| `occurs text x` | Whether there is a match |
| `whole text x` | Whether the whole text can be a match |
| `fold step start text x` | `start` with each hit taken in by `step`, from the first one on |
| `split step start text x` | The same with the parts of the text between the matches |
| `part hit text` | What a match or a group has found |
| `captured text x` | What the groups of the first match have found, as a list of texts, or `none` without a match. A group that took no part gives `""` |
| `groups_of hit text x` | A borrowed `slice capture_slot` for `group` |
| `group n groups` | `some` hit for the group with this number, or `none` if it took no part. Group 0 is the match |
| `count x`, `number_of name x` | How many groups there are, and which one has a name |
| `replace form text x page` | Adds the text to a [builder](../builder.md) with `form` in place of each match. `$1` stands for what group 1 has found, `$<name>` for the group with this name and `$$` for a dollar |
| `escape text page` | Adds the expression that matches this text alone |

- **The first match.** Of all matches the one counts that starts first. Of those that start
  there it is the one that comes from trying one way after another: in `a|ab` the first way
  wins, and `a*?` takes as little as it can. `whole` alone also takes a later way.
- **Empty matches.** `after` goes on one character behind an empty match, and an empty one
  right at the end of the match before does not count. So `x*` finds three places in `axb`:
  the start, the `x` and the end. `split` cuts nothing at an empty match at the start or the
  end of the text. All other `n` matches make `n + 1` parts. `replace` substitutes
  at every selected match, including empty ones at either edge.
- **Groups cost more than the match.** So they are a question of their own. The answer is a
  loan of `x`, and no other search goes on [while it is in
  use](../../../tests/stdlib/regex/kept.lyr). A copied group hit is independent of
  that loan. A group that matches the empty text gives `some` with equal offsets.
  A missing group or one that took no part gives `none`.
  Both engines keep the [slots](slots.lyr) in pairs, start then end. Use
  `offset` on a single slot to get an `option u32`. A start or end of zero
  gives `some 0`. For an existing table of raw offsets, use
  [`regex.hits.group`](hits.lyr) directly.
- **Characters.** A text is UTF-8, and `.` and a class take a whole character. Offsets are
  bytes. With the empty expression on `"éx"`, `here 1` gives `none` and `next 1`
  gives [2,2). Both give `none` past the end.
- **Raw offsets.** Pass the whole hit with its original text and expression to
  `after` and `groups_of`. An invalid slice gives `none` for the next hit and
  every group. `part` gives `""` for an invalid slice and for a valid empty hit.
  Use `check_hit` on external offsets. It validates both boundaries and
  repeats the choice with the entire text in view. For `a|ab` on `"ab"`,
  [0,1) succeeds and [0,2) gives `ok none`. The current pair of offsets
  cannot enforce later use with that same expression and input. The
  [full profile](../../.x/spec/50-regex.md) requires this evidence for resumption.
- **Refused storage.** Each search may need some, and fails with `oom` where the provider
  refuses. The expression [still answers](../../../tests/stdlib/regex/storage.lyr) what needs
  no more than it has.

## What an expression can say

| Form | Matches |
| --- | --- |
| `abc`, `.` | These characters, any character but a line feed |
| `[a-z_]`, `[^a-z]`, `[[:alpha:]]` | A character of a class, or any other one |
| `\d`, `\w`, `\s`, `\D`, `\W`, `\S` | A digit, a letter or digit or `_`, a space, and any other one. All below 128 |
| `x*`, `x+`, `x?`, `x{2}`, `x{2,}`, `x{2,5}` | `x` as often as it can come. A `?` behind it prefers to take less. A count goes up to 1000 |
| `xy`, `x\|y` | `x` and then `y`, `x` or else `y` |
| `(x)`, `(?<name>x)`, `(?:x)` | A group with a number, one with a name too, one without both |
| `^`, `$`, `\A`, `\z` | The start and the end of the text |
| `\b`, `\B` | The edge of a word, any other place |
| `(?i)`, `(?m)`, `(?s)` | From here on letters below 128 match in both cases, `^` and `$` match at each line, `.` matches a line feed. `(?-i)` ends it, and `(?i:x)` holds for the group |
| `\n`, `\t`, `\x41`, `\x{1f600}`, `\.` | One character |

A `\` in front of any other character below 128 but a letter or digit stands for that
character, as in `\ ` and `\_`.

An omitted upper count leaves the repetition unbounded. On `aaab`, `a{0,}b` matches
the whole text and `a{0,0}b` matches only the final `b`. In the syntax tree,
`repetition` takes `none` for an omitted upper count and `some 0` for zero.

These are forms of the package `regexp` of Go with the same answers, also for the groups.
Go reads some more, which are a `problem` here: numbers of base 8, `\p{Greek}`,
`[[:^alpha:]]`, `[[:word:]]`, `(?U)` and `\Q` to `\E`, for which there is `escape`. The
`(?i)` of Go also knows the two cases of `é`, and this one does not.

Looks and references, such as `(?=x)` and `\1`, are a `problem` too, since they take more than one pass, and
[another engine](#looks-and-references) has them. Groups lie at most 64 deep in one
another, because each takes room on the [stack](../../build/commands.md) of calls. An
expression has at most 65,536 steps: one for each byte of a character that it takes, each
edge and each choice, where `x{3}` has those of `x` three times.

## Looks and references

`env.std.regex.backtrack` tries one way after the other and goes back where a way ends. It
takes all the forms above and these:

| Form | Matches |
| --- | --- |
| `(?=x)`, `(?!x)` | The place in front of an `x`, any other place |
| `(?<=x)`, `(?<!x)` | The place behind an `x`, any other place. `x` can have any length |
| `\1`, `\k<name>` | What this group has found, once more. The group has to end in front of it. If it took no part, nothing matches |

The time has no bound that a program could rely on: `(a|a)*b` takes twice as long for
each `a` more. So a program says how many steps a search may take. If they do not do,
the search fails with `out_of_steps`, which never means that there is no match. No
function of `env.std.regex` goes over to this engine by itself. Who wants it writes its
name.

```text
$ cat twice.lyr
let env.core.(
  effect.(attempt, log),
  mem.(arena, mut),
  result.(err, ok),
)
let env.std.(
  io.(println),
  regex.backtrack,
  regex.backtrack.(out_of_steps),
  text.builder,
)

let r := arena 1000000

let main :=
  | () -> (
    let twice := mut (backtrack.parse_in r raw "\b(\w+) \1\b");
    let page  := mut (builder.empty_in r);
    let text  := "it was the the best of of times";
    let made  := with (attempt out_of_steps) (
      backtrack.replace 100000 "$1" text twice page
    );
    match made with
      | ok _  -> println (builder.view page)
      | err _ -> println "this takes too long"
  )
$ lyr run twice.lyr
it was the best of times
value ()
```

The functions have the names of those above and take the steps first: `first steps text x`,
`next steps at text x`, `after steps hit text x`, `whole steps text x`, `occurs steps text
x`, and `fold`, `split` and `replace`, whose searches share the steps. `groups x` gives the
groups of the last match, and nothing is searched again for them. Read this table with
`group` or `offset`. The saved positions of abandoned alternatives are private to the
engine. On the forms that both engines take they find the same matches and groups.

A step is one of the expression, or a byte that a reference compares. A search keeps what it
has to come back to, which is sixteen bytes for a step at most and as a rule far less. These
rules say what else could differ from one library to the next:

- A look finds its body once. The search does not come back into it for another match.
- The groups in `(?=x)` and `(?<=x)` keep what they have found. Those in `(?!x)` and
  `(?<!x)` never take part, as in Node.
- `(?<=x)` tries the nearest start first. That decides what its groups find, and Perl and
  Node can find something else there.
- A way that comes to the same step again without a byte ends. That is how `(a*)*` stops.

## Two expressions together

`env.std.regex.together` makes an expression that no text can say:

| Function | Answer |
| --- | --- |
| `both_in r x y` | An expression for the texts that `x` and `y` both match |
| `other_than_in r x` | An expression for the texts that `x` does not match |

```text
$ cat names.lyr
let env.core.(
  effect.(diverge, fail, log, state),
  failure.(oom),
  mem.(alloc, arena, mut),
  text.(str, string),
)
let env.std.(io.(println), regex, regex.(hit), regex.together)

let r := arena 1000000

let main :=
  | () -> (
    let word    := mut (regex.parse_in r raw "\b[a-z]\w*\b");
    let keyword := mut (regex.parse_in r "let|match|with");
    let other   := mut (keyword |> together.other_than_in r);
    let name    := mut (other |> together.both_in r word);
    let line    := "let total := match lettuce with";
    let names   := regex.fold (listed line) "" line name;
    println "names:${names}"
  )

let listed : str -> string -> hit -> string / alloc, fail oom :=
  | line names x -> "${names} ${regex.part x line}"
$ lyr run names.lyr
names: total lettuce
value ()
```

What they give is a `regex` like any other, and each search takes the same time. It has no
groups. Of the matches that start first the longest one wins, whatever way the two
expressions would take.

- **They speak of the text of a match.** Without the `\b` above, `other_than_in` of a
  keyword still finds `le` in `let`, which is another text than `let`.
- **Edges see what stands around.** `^`, `$` and `\b` hold or fail in the new expression at
  the places where they do in the old ones.
- **Some pairs are too large.** Both functions go through all states that the two machines
  can be in together, before there is any text. If these are more than 1,000, or have more
  than 65,536 cells with one for each class of bytes, they fail with `too_large`. An
  expression such as `(a|b)*a(a|b){12}` has too many, since it remembers twelve letters.

## How it searches

[tree.lyr](tree.lyr) and [syntax.lyr](syntax.lyr) make a tree of the
expression, [flow.lyr](flow.lyr) steps over bytes and [code.lyr](code.lyr) a
class for each byte, so that bytes which no step tells apart are one.
[states.lyr](states.lyr) has two machines. One goes forward from where the search
starts and finds the end of the match. The other one goes backward from there and finds its
start. So a search reads each byte at most twice, whatever the expression is: `(a|a)*b`
takes no longer than `a*b`.

A search can read far behind the end of its match, and the next one would read the same
bytes again: `.*a|b` looks for an `a` behind each `b`. So `fold`, `split` and `replace`
count what their searches have read in vain. Once that is more than four times the text,
[sweep.lyr](sweep.lyr) finds the rest of the matches in one pass, with all ways side by
side. The time of a loop over all matches therefore grows with the text and never with its
square. The sweep keeps its packed links private. `stage_of` tells the caller whether to
keep searching, read the next match at a known end, or stop. An end of zero is a valid
position even when the input is empty.

What a machine can still do at a place is a state. It makes a state when a text first leads
there and keeps the way to it in a table. After that a byte costs two loads. When the table
has 65,536 entries it starts anew, so an expression that has more states than that takes
longer and no more memory. The rows are private. When combining two machines,
[pairs.lyr](pairs.lyr) checks each table generation so it can discard row numbers
that no longer identify the same states.

[pairs.lyr](pairs.lyr) lets two machines go through the same text for
`env.std.regex.together`. A pair of their states is a state of the new expression, and its
ways become the steps of new [code](code.lyr).

[groups.lyr](groups.lyr) goes through the match once more. At a choice the next byte
often fits one of the two ways alone, as in `(\w+) (\w+)`. Where it fits both, or more
choices follow, the backward machine comes from the end of the
match and leaves a word for each byte that says which steps lead to the end. With that the
walk takes the first way of all and never turns back.

## How it is tested

The suites of the package have what Go finds for one example after another, and the programs
in [tests/stdlib/regex](../../../tests/stdlib/regex/transcript.txt) draw theirs or go through
what is hard to say in a row:

| Test | What it asks |
| --- | --- |
| [spec](spec.lyr) | Each function of the module, and how often a loop over all matches reads the text |
| [forms_spec](forms_spec.lyr), [ways_spec](ways_spec.lyr) | 232 expressions with all matches of a text and all groups: what a form stands for, and which way wins |
| [wrong_spec](wrong_spec.lyr) | What is wrong with a text that is no expression, and where |
| [draws](../../../tests/stdlib/regex/draws.lyr), [draws_back](../../../tests/stdlib/regex/draws_back.lyr) | 1,200 drawn expressions with three texts each. Both engines find what Go finds, with groups, parts and replacements |
| [looks](../../../tests/stdlib/regex/looks.lyr) | Looks and references, with the answers of Perl |
| [both](../../../tests/stdlib/regex/both.lyr), [draws_both](../../../tests/stdlib/regex/draws_both.lyr) | Two expressions together, for examples and for all pieces of drawn texts |
| [laws](../../../tests/stdlib/regex/laws.lyr) | What [chapter 46](../../.x/spec/46-library-laws.md#searches-with-an-expression) says |
| [strays](../../../tests/stdlib/regex/strays.lyr) | Offsets, hits and names that fit nothing |
| [tables](../../../tests/stdlib/regex/tables.lyr), [storage](../../../tests/stdlib/regex/storage.lyr) | Texts that fill a table, and a provider that refuses |

## What it costs

In 7 million bytes of a log the program
[`finds`](../../../.x/bench/std/README.md) takes 100,000 dates apart, finds words and
addresses, looks for what is not there and writes every date in another order. It takes
200 ms, one in MoonBit 198 and one in Go 1,604. The
[report](../../../.x/bench/performance.md#searches-with-an-expression--2026-12-27) has more.
