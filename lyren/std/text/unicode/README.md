# Unicode

This package is `//std/text/unicode`. Its modules say what the Unicode Standard
says about text, for version 17.0.0 as [the profile](../../../.x/spec/03-syntax.md)
pins it. No answer depends on the machine or on a language that it is set to.

| Module | Holds |
| --- | --- |
| [text.unicode](unicode.lyr) | The category and the [classes](#classes) of a code point |
| [text.unicode.cluster](cluster.lyr) | [Clusters](#clusters), the characters that a reader sees, and the [columns](#columns) that they fill |
| [text.unicode.pages](pages.lyr) | The [form of the tables](#tables) |
| [text.unicode.codes](codes.lyr) | Texts from code points in hexadecimal, for the suites |

```lyren
let env.std.io.print

let env.std.text.unicode

// How many of the code points below 256 are letters.
let letters :=
  | (table : unicode.table) (code sum : u32) : u32 -> match code with
    | 256 -> sum
    | _   -> match unicode.letter table code with
      | true  -> letters table (code + 1) (sum + 1)
      | false -> letters table (code + 1) sum

let main :=
  | (_ : u32) : u32 -> letters (unicode.prepare 0) 0 0 |> print.decimal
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

An answer from the table takes about 45 ns and one of
[text.ascii](../ascii.lyr) about 20. So a program that reads mostly ASCII tests
`code < 128` first and asks `text.ascii` then.

## Clusters

An extended grapheme cluster is what a reader takes for one character, under the
rules of [UAX 29](https://www.unicode.org/reports/tr29/tr29-47.html#Grapheme_Cluster_Boundaries).
`after table text at` gives the index after the cluster that starts at an index.
`count table text start stop` counts the clusters of a part of a text. It takes
the part as a text of its own, also where an index stands inside a scalar.

```lyren
let env.std.io.print

let env.std.text.unicode.cluster

let family := "\xf0\x9f\x91\xa8\xe2\x80\x8d\xf0\x9f\x91\xa7"

let main :=
  | (_ : u32) : u32 -> (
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

## Tables

Each code point has a small number, and all with one number have the same
answers. For the classes there are 48 numbers. In memory a table has two steps:
an index with the page of each 256 code points, and the pages with their
numbers. The text that a program carries is shorter. It says 4,183 times how
many code points in a row have a number. [pages.lyr](pages.lyr) describes both.

These are the costs of three forms of the table of classes. Times are user time
on an Apple M5 Pro at a load of about 100.

| Form | Text in the source | Memory | Unpack | Look up a number |
| --- | --- | --- | --- | --- |
| Runs, unpacked to two steps | 7,251 bytes | 47,616 bytes | 1.5 ms | 20 ns |
| Runs, unpacked to a sorted list | 7,251 bytes | 16,732 bytes | 0.4 ms | 500 ns |
| Two steps as they are | 47,616 bytes | 47,616 bytes | none | 20 ns |

The second form saves 1.1 ms at the start and has lost them again after 2,300
code points. The third one does not fit into a program. C0 writes at most 51,136
instructions, and a text of 40,000 bytes takes 37,920 of them and 1.1 MB of
machine code. Smaller pages do not help, since the categories alone need 44,927
bytes with 64 code points for each page. The first form adds 8,500 instructions
and 228 KB of machine code to a program.

Unpacking also leaves the text and its list in memory, which no program can
free. So `prepare` takes 56 KB in total.

| Table | Numbers | Runs | Text | Memory | Unpack |
| --- | --- | --- | --- | --- | --- |
| [kinds.lyr](tables/kinds.lyr) | 48 | 4,183 | 7,251 bytes | 47,616 bytes | 1.5 ms |
| [clusters.lyr](tables/clusters.lyr) | 27 | 1,551 | 3,159 bytes | 35,584 bytes | 1 ms |

All syllables of Hangul would add 796 runs and 40 pages to the second table. But
they repeat every 28 code points, so it has only the first 28.

## Make a table again

The programs in [make](make/) read the files of
<https://www.unicode.org/Public/17.0.0/ucd/>, which are not in this repository.
Each table names its files and their SHA-256 digests at its top.

```sh
lyren build //std/text/unicode:make_kinds --profile release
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

A program takes what it needs from each line and skips other properties. It stops
if the input does not start with the digests of these files.
[Suite 53](../../../../tests/compiler/std/README.md) runs each program on a few
lines of its files and compares the table.

## Tests

`lyren test //std/text/unicode:spec` checks samples of every category and both
sides of every class. Then it turns the answers for all 1,114,112 code points into
one number. The expected number comes from a program that shares no code with
this package and reads `DerivedGeneralCategory.txt`, `DerivedCoreProperties.txt`
and `PropList.txt`. A single wrong answer changes the number, so a changed entry
of the table fails. The suite also does this on purpose.

`lyren test //std/text/unicode:cluster_spec` has every row of
[GraphemeBreakTest.txt](https://www.unicode.org/Public/17.0.0/ucd/auxiliary/GraphemeBreakTest.txt),
most of them as a square of 19 code points. It checks the table in the same way
as the first suite. Another number covers 120,393 texts, which bring every kind of
code point into every state of the rules. A change of any single rule changes that
number. All scalars go through `into` and `decode` of [text.scalar](../scalar.lyr).

## Licence

The tables, the inputs of suite 53 and the rows of the official tests come from
data files of the Unicode Character Database. The
[Unicode License V3](tables/LICENSE.txt) covers them.
