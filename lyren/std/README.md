# Standard library

A program names the modules that it uses and gives values from one to the next:

```lyren
let env.std.encoding.csv

let env.std.io.print

let env.std.text.table

let cups := "tea,cups\nsencha,3\n\"oolong, cold\",12\n"

let main :=
  | (_ : u32) -> match csv.parse csv.comma cups with
    | csv.wrong (flaw := why, ..) -> csv.explain why |> print.line
    | csv.rows rows               ->
      table.markdown [table.left, table.right] rows |> print.text
```

`lyr exec cups.lyr < /dev/null` checks it, runs it and prints this:

```text
| tea          | cups |
| ------------ | ---: |
| sencha       |    3 |
| oolong, cold |   12 |
```

The program reads its input with [io](io/README.md), so `exec` without `< /dev/null` waits
for the terminal. The [examples](examples/README.md) do whole jobs: they answer a request
of HTTP, turn an RSS feed into a page, add up a CSV file and list the parts of a mail.

## Names

The same idea has the same name in each module, and the input that a pipe carries comes
last.

| Name | Holds |
| --- | --- |
| `parse text` | The value that a text stands for: `parsed it`, or `wrong (at := at, flaw := why)` with the index of the first character that does not fit. `wrong at` alone where only one thing can be wrong. |
| `explain why` | A few words for such a flaw, for a person |
| `text_of it` | The text of a value, which `parse` reads again |
| `encode it`, `decode text` | From bytes or lists to a format and back. `decode` answers `means data` or `wrong at`. |
| `written text`, `unfit why` | What writing answers if not every value has a form |
| `found it`, `missing` | What a search answers. `maybe.or_value other` gives the text or another one, see [texts that can be missing](text/README.md#texts-that-can-be-missing). |
| `value_of name pairs`, `values_of name pairs` | The first or each value under a name, in fields, queries and cookies |

A name of a sum belongs to its module, so a program writes `csv.wrong` and `url.wrong`.
Where two answers stand in one module, one of them has names of its own, as
`http.asks` and `http.answers`.

## Packages

The library is split by subject. Each directory below has its own guide. The
ones that the [configuration](.config.lyr) of `std` lists are
[nested packages](build/README.md#nested-packages), so `//std/num:division` is
a library that any package can name. The others hold sources that a program
joins before its own code.

| Directory | Holds |
| --- | --- |
| [algebra](algebra/README.md) | Operations with laws, for the dependent checker |
| [artifact](artifact/README.md) | Compiled containers and their admission |
| [build](build/README.md) | The values of a `.config.lyr` |
| [checksum](checksum/README.md) | CRC-32, Adler-32 and FNV-1a |
| [cmp](cmp/README.md) | The order of words and texts |
| [collections](collections/README.md) | Vectors, slices, deques, maps and sets of words, sorting |
| [compress](compress/README.md) | DEFLATE, reading |
| [doc](doc/README.md) | Document trees, Markdown, search, HTML and [markup checks](doc/markup.md) |
| [encoding](encoding/README.md) | Words in bytes, LEB128, Base64 and hexadecimal text, tables, JSON, and [mail and forms](encoding/mime/README.md) |
| [examples](examples/README.md) | Programs that use several modules |
| [flags](flags/README.md) | The options of a command line |
| [fs](fs/README.md) | Paths as text |
| [infra](infra/README.md) | Typed resources, local plans and Cloudflare configuration |
| [io](io/README.md) | Exact transfers, a buffered writer, printing and reading |
| [iter](iter/README.md) | Traversals, their stages and sinks |
| [mem](mem/README.md) | Counted sharing |
| [ml](ml/README.md) | Tensors, preprocessing, dense layers and linear training |
| [native](native/README.md) | Typed window layouts, native widgets and the desktop host |
| [net](net/README.md) | Addresses of the Internet, URLs and [messages and cookies of HTTP](net/http/README.md), without connections |
| [Lyren modules](next/README.md) | Standard modules written in the full language |
| [num](num/README.md) | Checked arithmetic, integer division, bits and numerals |
| [probe](probe/journeys.md) | Browser journeys, request fixtures and [pixel comparison](probe/pixels.md) |
| [proof](proof/README.md) | Laws checked by the dependent checker |
| [ptr](ptr/README.md) | Addresses, origins, loans and device mappings |
| [random](random/README.md) | Seeded generators and the entropy protocol |
| [reactive](reactive/README.md) | Signal dependencies and request lifetimes |
| [regex](regex/README.md) | Regular expressions in linear time |
| [shader](shader/README.md) | GLSL ES stage interfaces and instanced rendering |
| [sql](sql/README.md) | Typed queries and a SQLite model |
| [sync](sync/README.md) | Word channels and atomic orders |
| [text](text/README.md) | UTF-8 validation, borrowed text, copying, finding and splitting, and [Unicode](text/unicode/README.md) |
| [thread](thread/README.md) | Jobs on worker threads |
| [time](time/README.md) | Dates of the calendar |
| [web](web/README.md) | HTML components, routing, browser bindings and edge rendering |

Only the `{pub}` names of a library reach the package that depends on
it. Run `./x std_tests` to check the workspace suites. `//std:spec` links the five
libraries of the [last table](#joined-libraries) and evaluates its named cases.
The [site tests](../../site/README.md) also exercise the application libraries
on Linux x86-64 and WebAssembly.

The [plan of the standard library](surface.md) lists every module that the
library will provide, what exists today and the order of work. The
libraries on this page are the S0 stage of some of them. The
[functional library](functional.md) is the design of its algebra, folds,
optics, parsers and property tests.
[Helpers that the tools repeat](helpers.md) says which module takes over
which copies of a small function.

## Modules

The sources with short names are
[modules](../build/packages.md#modules), the next form of the whole library.
The library `//std/text:find` is the module `env.std.text.find`. A target that
depends on it can import it and write `find.first`. The suite of a package
checks its modules, and [suite 53](../../tests/compiler/std/README.md) reads and
prints with those of io. They keep three rules.

- A function has an answer for every input, or a sum names what can go
  wrong. Only an index past the end of a region stops the program, as it
  does for `get` and `put`.
- What puts something into a region takes the region first and the index
  last, and answers with the index after it. So a pipe carries the index.
- A loop over data calls itself or the next function in tail position. Only such
  a call takes no room from the [calls that can nest](../.x/spec/s0/nested-calls.md).

## Joined libraries

| Function | Contract |
| --- | --- |
| utf8_valid_prefix | Returns the byte length of the longest well-formed UTF-8 prefix. Compare with the input length to check a whole buffer. |
| checked_add, checked_sub, checked_mul | Return exact n on success or overflow when the unsigned 32-bit result is out of range. |
| checked_shl, checked_shr | Return shifted n for a count below 32 or invalid_shift for any other count. Bits moved past either end are discarded. |
| check_divisor | Returns nonzero d, the evidence for a nonzero divisor word, or zero_divisor. |
| div, mod, quot, rem | Divide a word of an `int w` or `uint w` format by checked evidence with floor or truncation. Never fail. See [integer division](num/README.md#integer-division). |
| read_container, admit, fault_name | Locate the checked interface of a Container 1.0 artifact for a target, or report a miss or the named framing fault. Admit it only with a matching digest. See [development containers](artifact/README.md#development-containers). |
| target_descriptor | Spell the canonical target descriptor whose digest is a container's target identity, or none for noncanonical fields. |
| from_utf8, text_slice | Borrow a whole region as UTF-8 text or report the first invalid sequence. Slice text by a half-open byte range at scalar boundaries. See [borrowed text](text/README.md#borrowed-text). |

The UTF-8 scanner accepts embedded NUL. It stops at the leading byte of a
truncated or invalid sequence. It rejects overlong encodings, surrogates,
standalone continuation bytes and values above U+10FFFF. This API does
not normalize text or count grapheme clusters.

The word libraries below are plain S0 that a program joins before its
own code, so their top-level names share one namespace: C0 rejects a
duplicate top-level name (E15) and a local or input named like any
top-level one (E17). Any of them must join with any other, so a new
name has to be checked against all of them, not only against the files
its own tests join. The CLI suite builds the transfer programs with
io.lyr and random.lyr joined, since a type of io.lyr once shared its name
with a local of random.lyr.
