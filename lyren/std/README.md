# Standard library

The library is split by subject. Each directory below has its own guide.
[artifact](artifact/README.md), [collections](collections/README.md),
[io](io/README.md), [num](num/README.md) and [text](text/README.md) are
[nested packages](build/README.md#nested-packages) of `std`, so
`//std/num:division` is a library that any package can name. The others
hold sources that a program joins before its own code.

| Directory | Holds |
| --- | --- |
| [algebra](algebra/README.md) | Operations with laws, for the dependent checker |
| [artifact](artifact/README.md) | Compiled containers and their admission |
| [build](build/README.md) | The values of a `.config.lyr` |
| [collections](collections/README.md) | Vectors, slices, deques, maps and sets of words |
| [doc](doc/README.md) | Document trees, search and HTML |
| [io](io/README.md) | Exact transfers and a buffered writer |
| [iter](iter/README.md) | Traversals, their stages and sinks |
| [mem](mem/README.md) | Counted sharing |
| [num](num/README.md) | Checked arithmetic and integer division |
| [proof](proof/README.md) | Proofs about paths, for the dependent checker |
| [ptr](ptr/README.md) | Addresses, origins, loans and device mappings |
| [random](random/README.md) | Seeded generators and the entropy protocol |
| [sync](sync/README.md) | Word channels and atomic orders |
| [text](text/README.md) | UTF-8 validation and borrowed text |
| [web](web/idl.md) | Bindings of the browser |

Only the `{public}` names of a library reach the package that depends on
it. Run `./x std_tests` to check every package. `//std:spec` links the five
libraries of the table below and evaluates its named cases, and
`//std/collections:spec` and `//std/io:spec` check those packages. The
workspace check task runs all of them.

The [plan of the standard library](surface.md) lists every module that the
library will provide, what exists today and the order of work. The
libraries on this page are the S0 stage of some of them. The
[functional library](functional.md) is the design of its algebra, folds,
optics, parsers and property tests.
[Helpers that the tools repeat](helpers.md) says which module takes over
which copies of a small function.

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
