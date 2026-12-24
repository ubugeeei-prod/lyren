# Unicode

This package is `//std/text/unicode`. Its modules say what the Unicode Standard
says about text, for version 17.0.0 as [the profile](../../../.x/spec/03-syntax.md)
pins it. No answer depends on the machine or on a language that it is set to.

| Module | Holds |
| --- | --- |
| [text.unicode](unicode.lyr) | The category and the [classes](#classes) of a code point |
| [text.unicode.pages](pages.lyr) | The [form of the tables](#tables) |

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

A program takes what it needs from each line and skips other properties. It stops
if the input does not start with the digests of these files.
[Suite 53](../../../../tests/compiler/std/README.md) runs it on a few lines of
the files and compares the table.

## Tests

`lyren test //std/text/unicode:spec` checks samples of every category and both
sides of every class. Then it turns the answers for all 1,114,112 code points into
one number. The expected number comes from a program that shares no code with
this package and reads `DerivedGeneralCategory.txt`, `DerivedCoreProperties.txt`
and `PropList.txt`. A single wrong answer changes the number, so a changed entry
of the table fails. The suite also does this on purpose.

## Licence

The tables and the inputs of suite 53 come from data files of the Unicode
Character Database. The [Unicode License V3](tables/LICENSE.txt) covers them.
