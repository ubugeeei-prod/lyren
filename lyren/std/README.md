# Standard library

A program names the modules that it uses and gives values from one to the next:

```lyren full
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  text.(string),
)
let env.std.(encoding.csv, fmt, io.(println), list, list.(cons, list))

let main :=
  | () -> csv.rows csv.comma cups |> list.each shown

let cups := """
  tea,cups
  sencha,3
  "oolong, cold",12
  """

let shown : ref (list string) -> () / log, alloc, fail oom :=
  | cons (tea, cons (count, _)) ->
    println "${fmt.left 14 "${tea}"}${fmt.right 4 "${count}"}"
  | _                           -> ()
```

`lyr exec cups.lyr` checks it, runs it and prints this:

```text
tea           cups
sencha           3
oolong, cold    12
value ()
```

The [examples](examples/README.md) do whole jobs: they answer a request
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
| `found it`, `missing` | What a search answers. `maybe.or_value other` gives the text or another one, see [texts that can be missing](../bootstrap/text/README.md#texts-that-can-be-missing). |
| `value_of name pairs`, `values_of name pairs` | The first or each value under a name, in fields, queries and cookies |

A name of a sum belongs to its module, so a program writes `json.wrong` and `url.wrong`.
Where two answers stand in one module, one of them has names of its own, as
`http.asks` and `http.answers`.

## Packages

The [standard modules](modules.md) live here. A program imports
`env.std.cmp` from [cmp.lyr](cmp.lyr) and `env.std.text.scan` from
[text/scan.lyr](text/scan.lyr). The [driver](../build/packages.md#modules)
resolves these names in a workspace and beside the installed executable.

The [configuration](.config.lyr) selects Lyren for the library. Each
[nested package](build/README.md#nested-packages) lists its build targets.
Packages that still need S0 select it locally. The compiler keeps its
[bootstrap dependencies](../bootstrap/README.md#library-dependencies)
outside the public module tree.

| Directory | Holds |
| --- | --- |
| [algebra](algebra/README.md) | Operations with laws, for the dependent checker |
| [artifact](artifact/README.md) | Compiled containers and their admission |
| [autograd](autograd/README.md) | Reverse-mode differentiation of `f32` matrices and scalar losses |
| [build](build/README.md) | The values of a `.config.lyr` |
| [checksum](checksum/README.md) | CRC-32, Adler-32 and FNV-1a |
| [cmp](cmp.lyr) | Orders and comparisons |
| [order](order/README.md) | Comparisons of words and byte slices |
| [collections](collections/README.md) | Words side by side in a region, sorted and searched |
| [compress](compress/README.md) | DEFLATE and the frames of zlib and gzip, reading and writing |
| [core](core/) | The [words of the language](../.x/spec/17-library.md#declared-words), as `u32` and `some`, each with its type and a comment |
| [doc](doc/README.md) | Document trees, Markdown, search, HTML and [markup checks](doc/markup.md) |
| [encoding](encoding.md) | Binary and text encodings |
| [examples](examples/README.md) | Programs that use several modules |
| [flags](flags/README.md) | The options of a command line |
| [fs](fs/README.md) | Files, directories and links, and [paths](fs/path.md) as texts |
| [infra](infra/README.md) | Typed resources, local plans and Cloudflare configuration |
| [io](io.md) | Reading and writing |
| [iter](iter.md) | Traversals, stages and sinks |
| [linalg](linalg/README.md) | Products of `f32` matrices and command lists for the CPU and the GPU |
| [mem](mem/README.md) | Counted sharing |
| [ml](ml/README.md) | Tensors, preprocessing, dense layers and linear training |
| [native](native/README.md) | Typed window layouts, native widgets and the desktop host |
| [Lyren modules](modules.md) | Standard modules written in the full language |
| [num](num/README.md) | Checked arithmetic, integer division, bits and numerals |
| [pkg](pkg/README.md) | Release versions, ranges and the choice of a package graph |
| [probe](probe/journeys.md) | Browser journeys, request fixtures and [pixel comparison](probe/pixels.md) |
| [proof](proof/README.md) | Laws checked by the dependent checker |
| [random](random/README.md) | Three seeded generators, ranges, tasks and choices |
| [reactive](reactive/README.md) | Signal dependencies and request lifetimes |
| [regex](regex/README.md) | Regular expressions in linear time, and another engine for looks and references |
| [sat](sat/README.md) | Whether clauses can all hold, with reasons if they cannot |
| [shader](shader/README.md) | GLSL ES stages and [Vulkan compute plans](shader/compute.md) |
| [smt](smt/README.md) | Formulas of SMT-LIB over truth values and linear integers |
| [sqlite](sqlite/README.md) | In-memory SQL, SQLite file export and typed queries |
| [sync](sync/README.md) | Word channels and atomic orders |
| [text](text.md) | UTF-8, UTF-16, normalization and search |
| [thread](thread/README.md) | Jobs on worker threads |
| [time](time/README.md) | Durations, instants and dates of the calendar |
| [web](web/README.md) | HTML components, routing, browser bindings and edge rendering |
| [zstd](zstd/README.md) | The frames of Zstandard, reading and writing, with codes that fit each block, and reading in parts |

Only the `{pub}` names of a library reach the package that depends on
it. Run `./x std_tests` to check the workspace suites. `//bootstrap:libraries` links the five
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

The suite of a package checks its [modules](../build/packages.md#modules).
[Suite 53](../../tests/compiler/std/README.md) also checks the input and output
of bootstrap programs. The libraries for these programs follow three rules.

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
| from_utf8, text_slice | Borrow a whole region as UTF-8 text or report the first invalid sequence. Slice text by a half-open byte range at scalar boundaries. See [borrowed text](../bootstrap/text/README.md#borrowed-text). |

The UTF-8 scanner accepts embedded NUL. It stops at the leading byte of a
truncated or invalid sequence. It rejects overlong encodings, surrogates,
standalone continuation bytes and values above U+10FFFF. This API does
not normalize text or count grapheme clusters.

The joined libraries share one S0 namespace after
[checked arithmetic](num/README.md#checked-arithmetic) is lowered.
C0 rejects a duplicate top-level name (E15). Check each new name against
all the joined libraries, including those outside its own tests. A local
or an input can have the name of a declaration.
