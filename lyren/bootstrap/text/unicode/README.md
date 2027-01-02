# Unicode

This package is `//bootstrap/text/unicode`. Its modules say what the Unicode Standard
says about text, for version 17.0.0 as [the profile](../../../.x/spec/03-syntax.md)
pins it. No answer depends on the machine or on a language that it is set to.

| Module | Holds |
| --- | --- |
| [text.unicode](unicode.lyr) | The category and the [classes](#classes) of a code point |
| [text.unicode.cluster](cluster.lyr) | [Clusters](#clusters), the characters that a reader sees, and the [columns](#columns) that they fill |
| [text.unicode.case](case.lyr) | Lower, upper and title [case](#case), and case folding |
| [text.unicode.normal](normal.lyr) | The [normal forms](#normal-forms) NFC and NFD, and the combining class |
| [text.unicode.pages](pages.lyr) | The [form of the tables](#tables) |
| [text.unicode.series](series.lyr) | The [form of lists](#tables), for what no table can hold |
| [text.unicode.codes](codes.lyr) | Texts from code points in hexadecimal, for the suites |

```lyren full
let env.core.(bool.(false, true), num.(u32))
let env.deps.bootstrap.(io.print, text.unicode)

// How many of the code points below 256 are letters.
let letters : unicode.table -> u32 -> u32 -> u32 :=
  | table code sum -> match code with
    | 256 -> sum
    | _   -> match unicode.letter table code with
      | true  -> letters table (code + 1) (sum + 1)
      | false -> letters table (code + 1) sum

let main : u32 -> u32 :=
  | _ -> letters (unicode.prepare 0) 0 0 |> print.decimal
```

The program prints 117. `prepare` makes the table, and a program does that once
and hands the table to every function that asks for it.

## Classes

| Function | Holds for |
| --- | --- |
| `letter` | The categories Lu, Ll, Lt, Lm and Lo |
| `mark` | Mn, Mc and Me |
| `digit` | Nd, the digits 0 to 9 of every script |
| `number` | Nd, Nl and No |
| `punctuation` | Pc, Pd, Ps, Pe, Pi, Pf and Po |
| `symbol` | Sm, Sc, Sk and So |
| `upper`, `lower` | The properties Uppercase and Lowercase. They hold for some numbers, marks and symbols too, such as Ⓐ. |
| `xid_start`, `xid_continue` | The properties of these names in [UAX 31](https://www.unicode.org/reports/tr31/), for the first and the later characters of a name. `_` can only continue one. |
| `space` | White_Space |
| `default_ignorable` | Default_Ignorable_Code_Point |
| `bidi_control` | Bidi_Control |

`category` answers with one of the 30 general categories under their long names,
such as `decimal_number`. The last three functions need no table. A number above
10FFFF is no code point, so it is unassigned and in no class.

An answer from the table takes about 45 ns and one from
[text.rules.ascii](../../../std/text/rules/ascii.lyr) about 20. A program that
reads mostly ASCII can test `code < 128` first and use the byte rules in that case.

## Clusters

An extended grapheme cluster is what a reader takes for one character, under the
rules of [UAX 29](https://www.unicode.org/reports/tr29/tr29-47.html#Grapheme_Cluster_Boundaries).
`after table text at` gives the index after the cluster that starts at an index.
`count table text start stop` counts the clusters of a part of a text. It takes
the part as a text of its own, also where an index stands inside a scalar.

Use `after_in table text at stop` to walk that part without copying it. Start
at `start` and use each returned byte offset as the next `at` until it reaches
`stop`. Both offsets must be within the region. An empty range returns `stop`.
For example, in `か` followed by U+3099, the first cluster ends at byte 6.
With a limit of 3 it ends at 3. With a limit of 4 the cut mark leaves one
damaged byte, so the two ends are 3 and 4.

```lyren
let env.core.num.(u32)
let env.s0.mem.(size)
let env.deps.bootstrap.io.print
let env.deps.bootstrap.text.unicode.cluster

let family := "\xf0\x9f\x91\xa8\xe2\x80\x8d\xf0\x9f\x91\xa7"

let main : u32 -> u32 :=
  | _ -> (
    let table := cluster.prepare 0;
    let text  := family;
    let _     := print.decimal (size text) + print.text " bytes, ";
    let _     := cluster.count table text 0 (size text) |> print.decimal;
    let _     := print.text " cluster, ";
    let _     := cluster.columns table text 0 (size text) |> print.decimal;
    print.line " columns"
  )
```

This is a man, a joiner and a girl. The program prints
`11 bytes, 1 cluster, 2 columns`.

The rules stand as rows at the top of [cluster.lyr](cluster.lyr), one for each
state. A byte of ASCII takes 20 ns to count, against 15 for the check of
[text.utf8](../utf8.lyr), and needs no table. A code point beyond ASCII takes
about 170 ns.

A byte that is no part of a scalar counts as U+FFFD alone, here and in all other
modules. Nothing stops the program and nothing is lost.

## Columns

`columns table text start stop` says how much room a text fills in a terminal, and
`width table code` does so for one code point. No standard says this. These are the
rules here, and the first row that fits counts:

| Code points | Columns |
| --- | --- |
| U+00AD and the signs that stand before a number, such as U+0600. They are format characters that show something. | 1 |
| Nonspacing and enclosing marks, all other format characters, and the vowels and final consonants of Hangul | 0 |
| East Asian wide and fullwidth ones | 2 |
| Other default ignorables, controls, line breaks and numbers above 10FFFF | 0 |
| All others, such as spacing marks | 1 |

The code points of a cluster add up, except for emoji. What joins a pictograph,
such as a tone or another pictograph behind U+200D, shows as a part of it. It adds
only the second column that some pictographs lack, and U+FE0F adds it to all other
emoji too. So every emoji that `emoji-test.txt` calls fully qualified has two
columns, however long its sequence is.

Terminals differ where a consonant joins another one, and for characters that
East Asian Width calls ambiguous. A program has to decide itself what a tab does.

## Case

| For a text | For a code point | Answers with |
| --- | --- | --- |
| `lower` | `to_lower` | The lower case |
| `upper` | `to_upper` | The upper case |
| `title` | `to_title` | The case of a word in a title. A text is one word here: its first letter is a capital, and all others are small. |
| `fold` | `to_folded` | A form that is the same for two texts that differ only in case |

```lyren full
let env.core.num.(u32)
let env.deps.bootstrap.(io.print, text.unicode.case)

let main : u32 -> u32 :=
  | _ -> (
    let table := case.prepare 0;
    let _     := case.upper table "Stra\xc3\x9fe" |> print.line;
    let _     := case.lower table "\xce\x9f\xce\x94\xce\x9f\xce\xa3" |> print.line;
    case.fold table "STRASSE Stra\xc3\x9fe" |> print.line
  )
```

The program prints `STRASSE`, `οδος` and `strasse strasse`. A text gets the full
mappings of the standard. There ß has two capitals and Σ has a small form for the
end of a word. A code point alone has only the simple ones, which give one code
point for one, so ß stays.

If nothing in a text changes, the answer is the text itself. This takes 18 ns for a
byte of ASCII and no memory. A text of ASCII that changes takes 50 ns for a byte,
and a loop with `ascii.to_lower` takes 30. A code point beyond ASCII takes 180 ns
if it has no case, as in Japanese, and about 650 ns otherwise.

- No language has rules of its own here. A program for Turkish has to map the
  letters `i` and `I` itself.
- A word ends where section 3.13 of the standard says so: a letter stands before the
  Σ and none after it. Accents, apostrophes and other code points that are
  Case_Ignorable do not count, unless they have a case too, such as U+0345.
- `fold` does not normalize. An `é` of one code point and one of two stay
  different, unless a program gives `nfc` of the folded texts to a comparison.

## Normal forms

| Function | Answers with |
| --- | --- |
| `nfc`, `nfd` | A text in the form of [UAX 15](https://www.unicode.org/reports/tr15/): with a letter and its accents in one code point where there is one for them, or with all of them apart |
| `is_nfc`, `is_nfd` | Whether a text is in the form |
| `equal` | Whether two texts are canonically equivalent, which is what a reader cannot tell apart |
| `decompose` | The one or two code points that a code point stands for, with 0 for no second one, and the code point itself if it stands for no others |
| `compose` | The `sign` that stands for two code points, or `no_sign` |
| `combining_class` | Canonical_Combining_Class, by which the accents of a letter are in order |

```lyren
let env.core.num.(u32)
let env.s0.mem.(size)
let env.deps.bootstrap.io.print
let env.deps.bootstrap.text.unicode.normal

let main : u32 -> u32 :=
  | _ -> (
    let table := normal.prepare 0;
    let apart := normal.nfd table "\xc3\xa9t\xc3\xa9";
    let _     := size apart |> print.decimal;
    let _     := print.line " bytes";
    normal.nfc table apart |> print.line
  )
```

The program prints `7 bytes` and `été`, which takes 5 bytes in NFC.

A text that is in the form already is the answer itself. To find that out takes no
memory, and 13 ns for a byte of ASCII, as much as a loop that only reads it. It
takes 40 ns for a code point of German and 110 to 170 for one of Korean, Japanese
or Bengali. A letter that does change takes about 4 µs, since the program goes
through these parts twice, first for the size of the answer.

The standard has a quick check that sometimes answers with Maybe, for a code point
that can join the letter before it. This module looks at that letter then, so its
check always knows. Such a code point changes the text if it joins the letter
without those of its accents that have a higher class. A dot below joins `ä` that
way, since it goes in front of the two dots, and `ạ̈` comes out.

- Two texts in NFC side by side need not be in NFC, since the second one can start
  with an accent. So a program that puts texts together normalizes the whole.
- NFKC and NFKD are not here. They also replace signs such as `ﬁ` and lose
  something with it.
- A run of accents can have any length. The table has room for 30, more than any
  language needs. A longer run takes 7 bytes of memory for each accent.

## Tables

Each code point has a small number, and all with one number have the same
answers. For the classes there are 48 numbers. In memory a table has two steps:
an index with the page of each 256 code points, and the pages with their
numbers. The text that a program carries is shorter. It says how many code points
in a row have a number, and a part that repeats stands there once with a count.
[pages.lyr](pages.lyr) describes both.

These are the costs of three forms of the table of classes. Times are user time
on an Apple M5 Pro at a load of about 80.

| Form | Text in the source | Memory | Unpack | Look up a number |
| --- | --- | --- | --- | --- |
| Runs, unpacked to two steps | 6,288 bytes | 47,616 bytes | 1.7 ms | 20 ns |
| Runs, unpacked to a sorted list | 6,288 bytes | 16,768 bytes | 0.6 ms | 500 ns |
| Two steps as they are | 47,616 bytes | 47,616 bytes | none | 20 ns |

The second form saves 1.1 ms at the start and has lost them again after 2,300
code points. The third one does not fit into a program. C0 writes at most 51,136
instructions, and a text of 40,000 bytes takes 37,920 of them and 1.1 MB of
machine code. Smaller pages do not help, since the categories alone need 44,927
bytes with 64 code points for each page. The first form adds 7,500 instructions
and 200 KB of machine code to a program.

Unpacking also leaves the text in memory, which no program can free. The memory
in this table counts it too.

| Table | Numbers | Runs | Text | Memory | Unpack |
| --- | --- | --- | --- | --- | --- |
| [kinds.lyr](tables/kinds.lyr) | 48 | 3,118 | 6,288 bytes | 56 KB | 1.7 ms |
| [clusters.lyr](tables/clusters.lyr) | 27 | 1,545 | 3,157 bytes | 42 KB | 1.1 ms |
| [cases.lyr](tables/cases.lyr) | 191 | 1,560 | 5,051 bytes | 41 KB | 1.3 ms |
| [forms.lyr](tables/forms.lyr) | 68 | 1,098 | 8,600 bytes | 81 KB | 1.5 ms |

All syllables of Hangul would add 796 runs and 40 pages to the second table. But
they repeat every 28 code points, so it has only the first 28. A number of the
third table stands for two differences, to the small letter and to the capital.
Capitals and small letters take turns in many scripts, as in `ĀāĂă`. So this table
would have 2,540 runs if what repeats did not stand there once.

The full upper and title case of 102 code points stand in a list of
[series.lyr](series.lyr). It has seven numbers for each and carries the
differences between two entries. The case hint promises a matching entry,
so `series.find` always picks a candidate from a nonempty list. The full
[table reader](../../../std/text/rules/series_words.lyr) also handles keys
outside the table. Its `locate` returns the last row whose leading word
is at most the key. It gives `none` for an empty range, a key below the
first word, a zero width or a row count that does not fit the input.

Before sorting, the generators search the rows in input order. Both
`expansion_row` and `group_row` return `found_row` with a zero-based
index, `no_row` after the last requested row or `short_key` if they cannot
read a key. A [match](../../../../tests/stdlib/text/case/row_search.lyr)
before a damaged row still succeeds.

The last table has the 2,081 canonical mappings of the standard too, in 6,093 bytes
of its text. Those with the same second code point stand together, so that the text
has this one only once. Three numbers for each mapping would take 8,594 bytes. In
memory a mapping takes nine bytes, and 8,192 slots of two bytes find it by its code
point or by the two that it stands for, mostly at the first or second look. The
syllables of Hangul need no mapping, since their numbers follow a rule.

## Make a table again

The programs in [make](make/) read the files of
<https://www.unicode.org/Public/17.0.0/ucd/>, which are not in this repository.
Each table names its files and their SHA-256 digests at its top.

```sh
lyr build //bootstrap/text/unicode:make_kinds --profile release
make=$PWD/.work/release/std+text+unicode/make_kinds
cd DIRECTORY # with the files
set -- UnicodeData.txt DerivedCoreProperties.txt
{ shasum -a 256 "$@"; cat "$@"; } | "$make" > kinds.lyr
```

That program is for Linux. On a Mac lower its image as
[Coda](../../../../coda/README.md#try-it) does.

| Table | Files, in this order |
| --- | --- |
| [kinds.lyr](tables/kinds.lyr) | `UnicodeData.txt`, `DerivedCoreProperties.txt` |
| [clusters.lyr](tables/clusters.lyr) | `UnicodeData.txt`, `DerivedCoreProperties.txt`, `EastAsianWidth.txt`, `auxiliary/GraphemeBreakProperty.txt`, `emoji/emoji-data.txt` |
| [cases.lyr](tables/cases.lyr) | `UnicodeData.txt`, `DerivedCoreProperties.txt`, `SpecialCasing.txt` |
| [forms.lyr](tables/forms.lyr) | `UnicodeData.txt`, `DerivedNormalizationProps.txt` |

[make_searched](make/searched.lyr) needs no file. It writes the
[tables of env.std.text.normal](../../../std/text/normal/forms.lyr) from `forms.lyr`, sorted
for a search in place, since a function there gives a `bool` and may not ask for memory.
Run it after `make_forms`. Suite 53 compares what it prints with that file.

A program takes what it needs from each line and skips other properties. It stops
if the input does not start with the digests of these files.
[Suite 53](../../../../tests/compiler/std/README.md) runs each program on a few
lines of its files and compares the table.

## Tests

`lyr test //bootstrap/text/unicode:spec` checks samples of every category and both
sides of every class. Then it turns the answers for all 1,114,112 code points into
one number. The expected number comes from a program that shares no code with
this package and reads `DerivedGeneralCategory.txt`, `DerivedCoreProperties.txt`
and `PropList.txt`. A single wrong answer changes the number, so a changed entry
of the table fails. The suite also does this on purpose.

`lyr test //bootstrap/text/unicode:cluster_spec` has every row of
[GraphemeBreakTest.txt](https://www.unicode.org/Public/17.0.0/ucd/auxiliary/GraphemeBreakTest.txt),
most of them as a square of 19 code points. It checks the table in the same way
as the first suite. Another number covers 120,393 texts, which bring every kind of
code point into every state of the rules. A change of any single rule changes that
number. All scalars go through `into` and `decode` of [text.scalar](../scalar.lyr).

`lyr test //bootstrap/text/unicode:case_spec` maps every code point alone and every one
that can have a case as a text. The expected sums come from a program that reads
`UnicodeData.txt`, `SpecialCasing.txt` and `CaseFolding.txt`. The package makes
its case folding from the two other cases, so the last file is a check and no
source. Another sum covers the properties that decide about Σ. Texts with Σ and
with letters that become longer stand in rows.

`lyr test //bootstrap/text/unicode:normal_spec` has rows of every part of
[NormalizationTest.txt](https://www.unicode.org/Public/17.0.0/ucd/NormalizationTest.txt)
and more for what the parts leave out, such as runs of 1,998 accents and bytes that
are no part of a scalar. It turns the facts about all code points into one number,
and what they stand for into another one.

## Licence

The tables, the inputs of suite 53 and the rows of the official tests come from
data files of the Unicode Character Database. The
[Unicode License V3](tables/LICENSE.txt) covers them.
