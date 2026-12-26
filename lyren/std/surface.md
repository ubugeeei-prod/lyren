# Plan of the standard library

This page lists what the standard library will provide, what exists today
and in which order to build it. It covers what the C library and Go's
standard library cover, except cryptography, which stays
[an interface](#cryptography). It is a plan. The
[specification](../.x/spec/19-services.md) decides what an operation means,
and [issue #74](https://github.com/ubugeeei-prod/lyren/issues/74) tracks
the work.

- [Inventory](#inventory): one table per area, one row per module.
- [Out of scope](#out-of-scope) and [replaced shapes](#replaced-shapes).
- [Order of work](#order-of-work): the steps and what each one waits for.
- [Open questions](#open-questions) for the owner.
- [Functional library](functional.md): the design of the modules that come
  from Haskell, Agda and Scala.
- [Index](surface_index.md): every C and POSIX header and every Go package
  with the module that takes it over.
- [What a core library needs](core.md): the modules that programs reach for first, their
  order and their speed against Go, Rust and MoonBit.
- [Helpers that the tools repeat](helpers.md): the copies in this repository
  that a module replaces.

The two lists come from these sources, read on 2026-12-24.

| Source | Count | Edition |
| --- | --- | --- |
| [ISO C23, draft N3220](https://www.open-std.org/jtc1/sc22/wg14/www/docs/n3220.pdf), clause 7.1.2 | 31 headers | the early C2y draft that [WG14 lists](https://www.open-std.org/jtc1/sc22/wg14/www/projects) for C23 |
| [POSIX.1-2024](https://pubs.opengroup.org/onlinepubs/9799919799/idx/head.html), header index | 57 more headers | Issue 8 |
| [Go standard library](https://pkg.go.dev/std@go1.27.5) | 185 packages | go1.27.5, without `internal` packages |

## Where we stand

A next-dialect program can import the [modules](../elaborate/modules.md) that
are joined with it in one source. [lyren/std/next](next/README.md) holds the
library modules written in that dialect, and its first table names them. The
other libraries in [lyren/std](README.md) are written in S0. They hold words
and bytes only, because S0 has no type parameters. They show the contracts and
their tests, and each has to be written again as a generic module. Many are
[modules](README.md#modules) that an S0 program can import, and the tools of
this repository [move to them](helpers.md).

## How to read the tables

- **Module** is the path under `env.std`, so `text` is `env.std.text`. Only
  some paths are named by a chapter, see [question 1](#open-questions).
- **Takes over** lists the C and POSIX headers and the Go packages.
- **Today** starts with one of four words, and *Next dialect* names a module
  of [lyren/std/next](next/README.md). *Library* is an S0 library in
  `lyren/std`. *Tool* is S0 code inside a tool of this repository, which no
  program can import. *Prelude* is a name that the next-dialect checker
  knows. *None* means that nothing exists.
- **Needs** names [missing language features](#missing-language-features).
  Every module also needs `base`, so the tables do not repeat it.
- **Effect** is what a call can request. *Caller's* means the effects of the
  functions, reader or writer that the caller passes.
- **Size**: small is one change, medium is several files with new tests,
  large has to be split before work starts.

### Missing language features

A verdict such as `unsupported type` in the third column is the answer to a
small program on 2026-12-25. It comes from the checker, or from the
evaluator where it says *eval* and the code generator where it says *gen*.

| Name | What is missing | Observed | Issue |
| --- | --- | --- | --- |
| `base` | Generic functions of several clauses without a pattern. In generated code also options and sums of anything but a `u32`, and a type parameter that no input shows. | `unsupported generic`, gen `unsupported instance` | [#239](https://github.com/ubugeeei-prod/lyren/issues/239) |
| `parameters` | Records with type parameters in generated code. Sums with two or more, as `map k v`, run. | gen `unsupported expression` | [#10](https://github.com/ubugeeei-prod/lyren/issues/10) |
| `closures` | Functions that hold an owner or a loan, and a place that two functions reach, in generated code | checker and eval run them, gen `unsupported input` and `unsupported expression` | [#232](https://github.com/ubugeeei-prod/lyren/issues/232) |
| `dictionaries` | Generic records whose fields are operations, as an order or an equality for `a` | `unsupported binder` | [#72](https://github.com/ubugeeei-prod/lyren/issues/72) |
| `failure` | Failures of several types in one computation, as `fail oom, fail closed`. Results, `fail` and `?` in generated code. | `unsupported effects`, gen `unsupported name` | [#11](https://github.com/ubugeeei-prod/lyren/issues/11) |
| `integers` | A division by a computed number or by one that only a guard keeps from zero, and shifts by a count that is no numeral. In generated code every width but 8, 16, 32 and 64. | `div a (b + 1)` and `a << n` are `unsupported expression`, gen `unsupported name` for `u128` | [#64](https://github.com/ubugeeei-prod/lyren/issues/64), [#16](https://github.com/ubugeeei-prod/lyren/issues/16) |
| `storage` | An index of an array that only a guard or a check keeps in bounds, and any way to make a slice. [Arrays](../elaborate/arrays.md), byte literals and [vectors](../elaborate/vectors.md) in generated code. | `xs[i]` with a `u32` is `unsupported expression`, gen `unsupported name` at `array` and at `bytes` | [#70](https://github.com/ubugeeei-prod/lyren/issues/70) |
| `views` | A result that keeps the loan of its input, as a slice of a text does | [22 cases](../.x/tests/inference/views/) pending | [#10](https://github.com/ubugeeei-prod/lyren/issues/10) |
| `destructors` | Values that release or close something, and values that must be closed | listed as [not yet](../elaborate/README.md#not-yet) | [#70](https://github.com/ubugeeei-prod/lyren/issues/70) |
| `floats` | Conversions between floating numbers and integers, and a floating number in a text hole. In generated code, which runs the [operators and orders](../generate/lowering.md) of `f32` and `f64`, also `float 16` and a floating number in an option or a field. | `"${x}"` is `unsupported expression`, gen `unsupported input` at `float 16` | [#71](https://github.com/ubugeeei-prod/lyren/issues/71) |
| `exact` | `rational`, a difference of two `nat`, and in generated code `nat` and `int` too. The [checker](../elaborate/rules.md) and the evaluator run `+`, `*` and the orders of both and `-` of `int`. | `rational` is `unsupported type`, `x - y` at `nat` `unsupported expression`, gen `unsupported name` at `nat` | [#71](https://github.com/ubugeeei-prod/lyren/issues/71) |
| `services` | Effects for the host, as `fs.read`, and providers that a target supplies | a program asks its host by [operations](../elaborate/host.md) with the effects `io`, `fs.read`, `fs.write`, `process`, `clock` and `random`, but no program handles one itself, and `io.write_all` is `rejected scope`, see [question 19](#open-questions) | [#74](https://github.com/ubugeeei-prod/lyren/issues/74) |
| `foreign` | Calls to system libraries from the next dialect | S0 only, [C boundary](../../tests/compiler/abi/README.md) | [#75](https://github.com/ubugeeei-prod/lyren/issues/75) |
| `tasks` | A task in an option, a record or a function, a function that forks for its caller, written future types, and the `send` and `sync` obligations | `future`, `.await`, `join`, `race`, `with scope` and `fork` run in eval, `future` and `.await` in gen, which gives `unsupported name` at `join` and `race` and `unsupported handler` at `with scope` | [#73](https://github.com/ubugeeei-prod/lyren/issues/73) |
| `pointers` | Raw pointers in eval and gen, and [atomic cells](../elaborate/atomics.md) in gen | gen `unsupported name` | [#75](https://github.com/ubugeeei-prod/lyren/issues/75) |
| `comptime` | Code made from the [description of a type](../.x/spec/40-reflection.md) | nothing runs it | [#336](https://github.com/ubugeeei-prod/lyren/issues/336) |
| `lanes` | SIMD lane types | `simd t n`, `simd.splat`, lane-wise operators, masks and `select_lanes` ([lanes](../elaborate/lanes.md)). No load, store, sum or shuffle, and the generator refuses them | none |

## Inventory

### Values and functions

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `option` | null pointers, Go's `v, ok` | Next dialect: [`map`, `and_then`, `fold` and four more](next/README.md#optional-values). Prelude: [`option`, `some`, `none`](../elaborate/README.md#fragment) | `closures`, `views` for an option of a loan | caller's | small |
| `result` | `errno.h` | Next dialect: [`map`, `and_then`, `fold` and eight more](next/README.md#results). Prelude: [`result`, `ok`, `err`](../elaborate/results.md) | `closures`, `failure` | caller's | small |
| `error` | `errno.h` (messages), Go `errors` | None | `parameters`, `dictionaries` | none | medium |
| `function` | none, [chapter 2](../.x/spec/02-language.md) names it | Next dialect: [`compose`, `flip`, `tap` and five more](next/README.md#functions) | `closures` | caller's | small |
| `cmp` | Go `cmp` | Next dialect: [orders of values, by a key, reversed and one after another](next/README.md#orders). S0: [order of words and texts](cmp/README.md) | `dictionaries`, `integers` | none | small |
| `default` | `calloc` and Go zero values | Prelude: [`default`](../elaborate/README.md#fragment) | `dictionaries` | caller's | small |

### Text

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `text` | `string.h`, `strings.h`, Go `strings` | Next dialect: [finding, cutting and changing](next/text.md). Library: [checked views and slices](text/README.md#borrowed-text), [copies, places and parts](text/README.md#modules) | `views`, `storage` | none | medium |
| `text.builder` | `open_memstream` of `stdio.h`, `strcat` of `string.h`, Go `strings.Builder` | None | `storage`, `destructors`, `failure` | alloc | medium |
| `bytes` | `memchr`, `memcmp` and `memmem` of `string.h`, Go `bytes` | Library: [the text modules](text/README.md#modules), which take any bytes | `storage`, `views` | none | small |
| `text.ascii` | `ctype.h` | Next dialect: [classes, case and comparison](next/text.md#ascii). Library: [classes](text/README.md#modules) | `integers` | none | small |
| `text.utf8` | `uchar.h`, `wchar.h`, Go `unicode/utf8` | Next dialect: [reading, counting and cutting by characters](next/text.md#characters). Library: [longest valid prefix](README.md), [scalars](iter/README.md) and [the bytes of one](text/README.md#modules) | `views`, `storage` | none | small |
| `text.utf16` | `uchar.h`, Go `unicode/utf16` | Library: [units](text/README.md#modules). Tool: [editor positions](../document/README.md) | `integers`, `storage` | none | small |
| `text.unicode` | `wctype.h`, Go `unicode`, plus the clusters and NFC of [chapter 14](../.x/spec/14-data.md#text-operations) | Library: [classes, clusters, case, NFC and NFD](text/unicode/README.md) | `views`, `storage` | alloc for NFC | large |
| `text.scan` | `strtok` of `string.h`, `getdelim` of `stdio.h`, Go `text/scanner`, `bufio.Scanner` | Library: [ends of runs](text/README.md#modules). Tool: [next-dialect lexer](../syntax/README.md) | `views`, `closures` | caller's | medium |
| `text.lines` | `Position` of Go `text/scanner` and `go/token` | Next dialect: [line, column and mark of an offset](next/text.md#places). Library: [lines and the places in them](text/README.md#modules). Tool: [table of line starts](../document/README.md) | `views` | none | small |
| `text.pattern` | `fnmatch.h`, Go `path.Match` | Next dialect: [`*` alone, as `text.matches`](next/text.md). Library: [patterns for texts and paths](text/README.md#patterns) | `views` | none | small |
| `text.diff` | `internal/diff` of Go, `difflib` of Python | Library: [the shortest way from one text to another by lines](text/README.md#differences) | `views`, `text.scan` module | caller's | medium |
| `text.table` | Go `text/tabwriter` | Library: [tables for a terminal and for Markdown](text/README.md#tables). Tool: [table alignment of the formatter](../fmt/README.md) | `storage` | caller's | small |
| `text.template` | Go `text/template`, `text/template/parse` | Library: [holes with sorts and rows](text/README.md#templates) | `dictionaries`, `comptime` | caller's | large |
| `text.suffix` | Go `index/suffixarray` | None | `storage`, `integers` | alloc | medium |
| `regex` | `regex.h`, Go `regexp`, `regexp/syntax` | Library: [search, groups, replacement](regex/README.md), without Unicode classes | `views`, `storage` | alloc | large |
| `fmt` | `printf` family of `stdio.h`, `wchar.h`, `inttypes.h`, `fmtmsg.h`, Go `fmt` | Next dialect: [bases, groups, signs and columns](next/fmt.md) of integers. Prelude: [text holes](../interpret/README.md#text) for words and texts | `dictionaries`, `closures`, `floats` for floats | caller's | large |
| `parse` | `strtol` and `strtod` of `stdlib.h`, `scanf` of `stdio.h`, `inttypes.h`, Go `strconv` | Next dialect: [integers between bounds and the numbers of each type](next/parse.md), also `f64`. Library: [numerals of a word](num/README.md#numerals), [texts in quotes](encoding/README.md#texts-inside-of-other-texts). Tool: [numerals to exact bits](../../tests/compiler/syntax/numerals.md) | `parameters`, `integers`, `views` | none | medium |

### Numbers

A function on a type of numbers belongs into the module of that type, as
[chapter 15](../.x/spec/15-numeric.md#one-module-for-each-type) has it.

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `num` | `limits.h`, `stdint.h`, `inttypes.h`, `stdckdint.h`, `div` of `stdlib.h` | Library: [checked arithmetic](README.md), [division](num/README.md#integer-division). Next dialect: [ends, divisors, powers, roots and distances](next/README.md#numbers) of the eight integer types. The prelude has `checked.add`, `overflowing.add`, `saturating.add` and the same forms of `sub` and `mul`. | `integers` | none, or fail | medium |
| Bits of `num.u8` to `num.u64` | `stdbit.h`, `ffs` of `strings.h`, Go `math/bits` | Library: [bits of a word, sets of numbers below 32](num/README.md#bits-of-a-word). Next dialect: [counts, turns and reversals](next/README.md#bits-of-a-word) of a `u8`, `u16`, `u32` and `u64` | `integers` | none | small |
| `num.f64` | `float.h`, `fenv.h`, classification in `math.h` | Tool: [rounding modes and flags of numerals](../../tests/compiler/syntax/numerals.md#bits). Next dialect: [classes, digits, neighbors and conversions](next/README.md#floating-numbers) of an `f64` | `floats` | none | medium |
| `num.decimal` | the decimal types of `float.h` and `math.h` | Tool: [fixed decimal numerals](../../tests/compiler/syntax/numerals.md#decimals). Next dialect: [amounts of up to 18 places with named roundings](next/exact.md#decimals) | `integers` | none, or fail | medium |
| `num.big` | Go `math/big` | Next dialect: [ratios](next/exact.md) with parts of 64 bits | `exact`, `storage` | alloc | large |
| `num.complex` | `complex.h`, Go `math/cmplx` | Next dialect: [steps, roots, logarithms and polar form](next/math.md#complex-numbers), no angles of complex numbers | `floats`, `dictionaries` | none | medium |
| `math` | `math.h`, `tgmath.h`, Go `math` | Next dialect: [roots, powers, logarithms, hyperbolic functions and angles](next/math.md) of an `f64` | `floats` | none | large |
| `random` | `rand` and `drand48` of `stdlib.h`, Go `math/rand`, `math/rand/v2` | Library: [one test generator](random/README.md#deterministic-generators). Next dialect: [three generators, draws and a choice from a list](next/random.md) | `integers`, `storage`, `dictionaries` | none for a seeded state | medium |
| `random.entropy` | `getentropy` of `unistd.h`, Go `crypto/rand` | Library: [the protocol, no live source](random/README.md#secure-entropy) | `services`, `storage` | random | small |
| `uuid` | Go `uuid` | None | `services`, `storage` | random, clock | small |

### Collections, iteration and sorting

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `iter` | Go `iter` | Library: [traversals of words](iter/README.md) | `parameters`, `dictionaries`, `closures`, `storage` | caller's | large |
| `slice` | `bsearch` of `stdlib.h`, `lfind` of `search.h`, Go `slices` | Library: [word slices](collections/README.md#fixed-storage) | `storage`, `views`, `closures` | none | medium |
| `slice.sort` | `qsort` of `stdlib.h`, Go `sort`, `slices` | Next dialect: [`sort` and `sort_unstable`](next/vector.md) of a vector. Library: [sorted words](collections/README.md#words-in-order) | `storage`, `dictionaries` | caller's | medium |
| `vector` | `realloc` of `stdlib.h`, Go `append` | Next dialect: [`search`, `sort`, `retain`, `remove` and eighteen more](next/vector.md). Library: [fixed word vector](collections/README.md#fixed-storage) | `parameters`, `storage`, `views`. Growth also needs `destructors`, `failure`. | alloc for growth | large |
| `deque` | Go `container/ring` | Library: [word ring](collections/README.md#fixed-storage) | `storage`, `views` | alloc for growth | medium |
| `heap` | Go `container/heap` | None | `storage`, `dictionaries` | alloc for growth | small |
| `list` | `insque` of `search.h`, Go `container/list` | Next dialect: [`build`, `fold`, `look`, `map`, `sort` and fourteen more](next/list.md) | `storage`, `destructors` | alloc | medium |
| `tree` | `tsearch` of `search.h`, C++ `std::set` and `std::map` | Next dialect: [`insert`, `remove`, `find`, `pop` and eight more](next/tree.md) | `storage`, `destructors` | alloc | medium |
| `non_empty` | Haskell `Data.List.NonEmpty` | Next dialect: [`group`, `least`, `merge` and five more](next/non_empty.md) | `storage`, `destructors` | alloc | small |
| `queue` | `STAILQ` of BSD `sys/queue.h`, Haskell `Data.Sequence` | Next dialect: [`push`, `pop`, `peek` and five more](next/queue.md) | `storage`, `destructors` | alloc | small |
| `map` | `hsearch` and `tsearch` of `search.h`, Go `maps` | Next dialect: [`insert`, `remove`, `get` and four more](next/map.md), in the order of the keys. Library: [sorted and hashed word maps](collections/README.md#ordered-maps-and-sets) | `parameters`, `dictionaries`, `storage`, `views` | alloc for growth | large |
| `set` | none, Go uses maps | Next dialect: [`insert`, `remove`, `contains` and three more](next/map.md). Library: [sorted word set](collections/README.md#ordered-maps-and-sets) | as `map` | alloc for growth | small |
| `hash` | Go `hash`, `hash/fnv`, `hash/maphash` | Library: [a word hash](collections/README.md#ordered-maps-and-sets), [FNV-1a](checksum/README.md). Next dialect: [texts, numbers and parts](next/hash.md) | `integers`, `dictionaries`, `storage` | none | medium |
| `intern` | Go `unique` | None | `storage`, `views` | alloc, state | small |

### Memory

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `mem` | `malloc` family of `stdlib.h`, `memcpy` family of `string.h`, `stddef.h`, `stdalign.h`, Go `structs` | Prelude: [`box`, `arena`, `alloc`](../elaborate/README.md#fragment), [sizes, alignments and offsets](../elaborate/layouts.md#layout-queries), [explicit layouts](../elaborate/layouts.md#explicit-layouts) | `storage`, `destructors`, `failure` | alloc, fail oom | large |
| `mem.map` | `sys/mman.h` | None | `services`, `pointers`, `destructors` | fs, unsafe | medium |
| `ptr` | Go `unsafe` | Library: [addresses and origins](ptr/README.md). The prelude has `ptr`, `ptr_mut`. | `pointers` | unsafe to access | medium |
| `rc` | Go `weak` | Library: [counted words](mem/README.md#counted-sharing) | `storage`, `destructors`, `tasks` for `arc` | alloc | medium |
| `simd` | Go `simd`, `simd/archsimd` | None | `lanes`, `storage` | none | large |

### Input, output, files and paths

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `io` | streams of `stdio.h`, `read` and `write` of `unistd.h`, `sys/uio.h`, Go `io`, `io/ioutil`, `bufio` | Library: [exact transfers, one buffered writer](io/README.md#exact-transfers), [printing and reading](io/README.md#printing-and-reading) | `parameters`, `dictionaries`, `storage`, `views`, `failure` | caller's | large |
| `fs` | `fcntl.h`, `sys/stat.h`, `sys/statvfs.h`, `dirent.h`, `ftw.h`, file functions of `unistd.h`, `stdio.h` and `stdlib.h`, Go `os`, `io/fs` | Next dialect: [whole files, directories, links and what the system knows about them](next/fs.md). Tool: [open, read, write, seek](../build/native_darwin.md#process-boundary) | `destructors` for open files, `io` module | fs | large |
| `fs.path` | `libgen.h`, `realpath` of `stdlib.h`, Go `path`, `path/filepath` | Next dialect: [the parts of a path, joining and cleaning](next/path.md). Library: [paths as text](fs/README.md). Tool: [path resolution of the build driver](../build/native/) | `views`, `storage` | none | small |
| `fs.glob` | `glob.h` | None | `services`, `text.pattern` module | fs | small |
| `fs.lock` | `lockf` of `unistd.h`, `fcntl.h` | None | `services`, `destructors` | fs | small |
| `fs.embed` | Go `embed` | None | `comptime`, `storage` | none | small |
| `terminal` | `termios.h`, `isatty` of `unistd.h`, terminals of `stdlib.h` | None | `services`, `destructors` | host | medium |

### Processes and the system

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `process` | `getenv`, `exit` of `stdlib.h`, process ids of `unistd.h`, Go `os` | Tool: [arguments and exit](../build/native_darwin.md#process-boundary) | `services`, `views` | process | medium |
| `process.command` | `spawn.h`, `sys/wait.h`, `fork` and `exec` of `unistd.h`, `system` of `stdlib.h`, `popen` of `stdio.h`, Go `os/exec` | Tool: [pipe, start, wait](../build/native_darwin.md#process-boundary) | `services`, `destructors`, `tasks` | process | medium |
| `process.signal` | `signal.h`, Go `os/signal` | None | `services`, `tasks` | process | medium |
| `process.usage` | `sys/resource.h`, `sys/times.h` | None | `services` | process | small |
| `flags` | `getopt` of `unistd.h`, `getsubopt` of `stdlib.h`, Go `flag` | Library: [switches and settings](flags/README.md). Tool: [options of the command line](../build/) | `parameters`, `views`, `parse` module | none | small |
| `os` | `sys/utsname.h`, `sysconf` of `unistd.h`, `sys/types.h`, Go `runtime`, `syscall` | Tool: [Linux and macOS calls](../build/native/tools/README.md) | `services`, `foreign` for raw system calls | host | medium |
| `os.user` | `pwd.h`, `grp.h`, user ids of `unistd.h`, Go `os/user` | None | `services` | host | small |
| `ffi` | `devctl.h`, Go `runtime/cgo` | Tool: [C boundary](../../tests/compiler/abi/README.md) | `foreign`, `pointers` | unsafe | large |
| `ffi.library` | `dlfcn.h`, Go `plugin` | None | `foreign`, [question 12](#open-questions) | unsafe | medium |

### Time

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `time` | clocks and sleep of `time.h`, `sys/time.h`, Go `time` | Tool: [monotonic clock](../build/native_darwin.md#process-boundary). Next dialect: [instants, durations and RFC 3339](next/time.md#instants) | `services`, `integers` | clock | medium |
| `time.calendar` | dates, `strftime` and `strptime` of `time.h`, Go `time` | Library: [dates of days](time/README.md). Next dialect: [dates, weeks, ages and spans](next/time.md) | `integers`, `fmt` and `parse` modules | none | medium |
| `time.zone` | `tzset` of `time.h`, Go `time/tzdata` | None | `services`, `storage` | fs, or none with bundled data | medium |

### Concurrency

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `task` | `aio.h`, `poll.h`, `sys/select.h`, Go `context` | Prelude: [`future`, `.await`](../elaborate/README.md#fragment) | `tasks`, `parameters` | async | large |
| `thread` | `threads.h`, `pthread.h`, `sched.h` | Library: [jobs on workers](thread/README.md) | `tasks`, `services`, `closures` | thread | large |
| `sync` | locks of `threads.h` and `pthread.h`, `semaphore.h`, Go `sync` | Library: [word channel](sync/README.md#word-channels) | `tasks`, `pointers`, `destructors` | sync | large |
| `sync.atomic` | `stdatomic.h`, Go `sync/atomic` | Library: [order rules, dependent checker](sync/README.md#atomic-orders). Prelude: [`atomic`](../elaborate/atomics.md) in the checker and eval | `pointers`, `integers` | sync | medium |

### Networking

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `net` | `sys/socket.h`, `sys/un.h`, `netinet/in.h`, `netinet/tcp.h`, `net/if.h`, Go `net` | Next dialect: [TCP over IPv4](next/tcp.md) | `services`, `destructors`, `tasks`, `io` module | net | large |
| `net.address` | `arpa/inet.h`, `netinet/in.h`, Go `net/netip` | Library: [addresses and blocks](net/README.md#addresses), without zones | `integers`, `views` | none | small |
| `net.resolve` | `netdb.h`, Go `net` | None | `services` | net | medium |
| `net.url` | Go `net/url` | Library: [parts, links and queries](net/README.md#urls) | `views`, `text.builder` module | none | small |
| `net.http` | Go `net/http`, `net/http/httptrace`, `net/http/httputil` | Library: [messages as values](net/http/README.md), without connections | `net`, `task` modules, `net.tls` for HTTPS | net | large |
| `net.http.cookie` | Go `net/http/cookiejar` | Library: [the fields and the rules for hosts and paths](net/http/README.md#cookies), without a store | `map`, `time` modules | none | small |
| `net.http.gateway` | Go `net/http/cgi`, `net/http/fcgi` | None | `net.http`, `process` modules | net, process | small |
| `net.line` | Go `net/textproto` | None | `io` module | caller's | small |
| `net.smtp` | Go `net/smtp` | None | `net.line`, `net.tls` | net | small |
| `net.rpc` | Go `net/rpc`, `net/rpc/jsonrpc` | Tool: [JSON-RPC of the language server](../lsp/README.md) | `dictionaries`, `encoding.json` module | caller's | medium |

### Encodings

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `encoding` | Go `encoding` | None | `dictionaries`, `parameters` | caller's | small |
| `encoding.binary` | `endian.h`, `htonl` of `arpa/inet.h`, `swab` of `unistd.h`, Go `encoding/binary` | Library: [words in bytes](encoding/README.md#words) | `integers`, `storage` | none | small |
| `encoding.hex` | Go `encoding/hex` | Next dialect: [bytes as digits and back](next/encoding.md#hexadecimal-digits). Library: [the same](encoding/README.md#texts) | `integers`, `storage` | none | small |
| `encoding.base64` | `a64l` of `stdlib.h`, Go `encoding/base64`, `encoding/base32`, `encoding/ascii85` | Library: [RFC 4648](encoding/README.md#texts), without Base32 and Ascii85 | `integers`, `storage` | none | small |
| `encoding.json` | Go `encoding/json`, `encoding/json/jsontext`, `encoding/json/v2` | Library: [values and strings of a text](encoding/README.md#json) | `views`, `storage`. Typed values also need `comptime`. | alloc | large |
| `encoding.csv` | Go `encoding/csv` | Library: [tables of RFC 4180](encoding/README.md#tables) | `views`, `text.scan` module | none | small |
| `encoding.xml` | Go `encoding/xml` | Library: [documents as trees](encoding/README.md#xml), without declarations of their own | `views`, `storage` | alloc | large |
| `encoding.html` | Go `html` | Library: [entities](encoding/README.md#texts-inside-of-other-texts), written only, and [escaped static pages](doc/README.md) | `storage` | none | small |
| `encoding.html.template` | Go `html/template` | None | `text.template` module | caller's | large |
| `encoding.mime` | Go `mime`, `mime/multipart`, `mime/quotedprintable`, `net/mail` | Library: [fields, media types, quoted-printable and parts](encoding/mime/README.md), without addresses and encoded words | `views`, `net.line` module | none | medium |
| `encoding.pem` | Go `encoding/pem` | None | `encoding.base64` module | none | small |
| `encoding.asn1` | Go `encoding/asn1` | None | `integers`, `storage` | none | medium |
| `encoding.charset` | `iconv.h`, multibyte part of `wchar.h` and `stdlib.h` | None | `storage`, `views` | alloc | large |

### Checksums, compression and archives

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `checksum` | Go `hash/crc32`, `hash/crc64`, `hash/adler32` | Library: [CRC-32 and Adler-32](checksum/README.md) | `integers`, `storage` | none | small |
| `compress.deflate` | Go `compress/flate`, `compress/gzip`, `compress/zlib` | Library: [unpacking](compress/README.md) | `integers`, `storage`, `io` module | caller's | large |
| `compress.lzw` | Go `compress/lzw` | None | as above | caller's | small |
| `compress.bzip2` | Go `compress/bzip2`, reading only | None | as above | caller's | medium |
| `archive.tar` | `tar.h`, `cpio.h`, Go `archive/tar` | None | `io`, `parse` modules | caller's | medium |
| `archive.zip` | Go `archive/zip` | Tool: [stored entries only](../goals/README.md#package-a-vsix) | `checksum`, `compress.deflate` modules | caller's | medium |

### Images and databases

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `image` | Go `image`, `image/color`, `image/color/palette`, `image/draw` | None | `integers`, `storage`, `dictionaries` | alloc | medium |
| `image.png` | Go `image/png` | None | `compress.deflate`, `checksum` modules | caller's | medium |
| `image.gif` | Go `image/gif` | None | `compress.lzw` module | caller's | medium |
| `image.jpeg` | Go `image/jpeg` | None | `image` module | caller's | large |
| `database` | Go `database/sql`, `database/sql/driver` | None | `dictionaries`, `parameters`, `tasks`, `destructors` | provider's | medium |

The database module is the interface only. Drivers are packages.

### Testing, logging and tools

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `testing` | `assert.h`, Go `testing`, `testing/quick`, `testing/synctest` | Next dialect: [cases, expectations and a report](next/testing.md). Tool: [test runner](../test/README.md), [fuzzer](../fuzz/README.md) | `closures`, `dictionaries` | log | large |
| `testing.fake` | Go `testing/fstest`, `testing/iotest`, `testing/slogtest`, `net/http/httptest` | None | `services`, `io`, `fs`, `net.http` modules | none | medium |
| `log` | `syslog.h`, Go `log`, `log/slog`, `log/syslog` | Prelude: [`log`](../elaborate/README.md#fragment) | `dictionaries`, `services` for the system log | log | medium |
| `metrics` | Go `expvar`, `runtime/metrics` | None | `pointers`, `fmt` module | sync | small |
| `inspect` | Go `runtime/pprof`, `runtime/trace`, `runtime/coverage`, `runtime/debug`, `net/http/pprof`, `debug/buildinfo` | Tool: [origins, sizes and entry traces](../compiler/inspect/README.md) | `services` | host | large |
| `debug.object` | Go `debug/elf`, `debug/macho`, `debug/pe`, `debug/dwarf` | Tool: [ELF](../compiler/backends/native/README.md) and [Mach-O](../compiler/backends/native/darwin_arm64.md) writers | `encoding.binary` module, `views` | none | medium |
| `reflect` | Go `reflect` | None | `comptime` | none | large |
| `syntax` | Go `go/ast`, `go/build/constraint`, `go/constant`, `go/doc/comment`, `go/format`, `go/importer`, `go/parser`, `go/printer`, `go/scanner`, `go/token`, `go/types` | Tool: [parser](../syntax/README.md), [checker](../elaborate/README.md), [formatter](../fmt/README.md) | [question 14](#open-questions) | none | large |
| `build` | Go `go/build` | Library: [typed build files](build/README.md) | `services` for a live build | none | medium |
| `doc` | Go `go/doc` | Library: [static pages](doc/README.md) | `views`, `storage` | caller's | medium |
| `web` | Go `syscall/js` | Library: [Web IDL bindings](web/idl.md) | `foreign`, `closures` | host | large |

### Functional library

These modules come from Haskell, Agda and Scala, not from C or Go. The
[design](functional.md) explains them, and its
[table](functional.md#modules-and-order-of-work) lists the four features that
only they need: `proofs`, `effects`, `eta` and `quotients`.

| Module | Holds | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `path` | Proofs of equality and how to join them | Library: [for the dependent checker](proof/README.md#proofs-about-paths) | `proofs` | none | small |
| `algebra` | Laws, monoids and groups as values | Next dialect: [monoids of numbers, bools, orders and pairs, and `gather`](next/algebra.md). Library: [laws for the dependent checker](algebra/README.md#operations-with-laws) | `dictionaries`, `proofs` | none | medium |
| `fold` | Summaries that share one pass | None | `dictionaries`, `closures` | caller's | small |
| `state`, `reader`, `writer` | A value to replace, a value to ask for and a list of notes, as requests | Next dialect: [three operations and their handlers](next/handlers.md) | `effects` | caller's, alloc for `collect` | small |
| `focus` | Paths to the parts of nested data | None | `effects`, `closures` | caller's | medium |
| `parser` | Parsers for text and bytes | Tool: [next-dialect parser](../syntax/README.md) | `failure`, `views`, `closures` | caller's | medium |
| `testing.sample` | Tests that draw values and shrink failures | Tool: [fuzzer](../fuzz/README.md) | `proofs`, `random` module | none | medium |
| `text.layout` | Text that adapts to a width | Tool: [formatter](../fmt/README.md) | `storage`, `dictionaries` | caller's | medium |
| `bag` | Collections without an order, by type | None | `quotients`, `proofs` | none | medium |

The orders that sorting and sorted maps need belong to `cmp`.

## Out of scope

### Cryptography

The library contains no cipher, signature, key exchange, password hash or
TLS of its own. A mistake in such code is invisible in tests and hurts
people who never chose to trust it. Each module below is a typed interface.
The program passes it an audited implementation, such as the one of the
system. This follows
[cryptographic services](../.x/spec/19-services.md#cryptographic-services)
and [cryptographic providers](../.x/spec/32-toolchain.md#cryptographic-providers).

| Module | In place of | Operations of the interface |
| --- | --- | --- |
| `crypto` | Go `crypto`, `crypto/subtle`, `crypto/fips140`, `runtime/secret`, `testing/cryptotest` | list what a provider supports, compare secrets, erase a key |
| `crypto.digest` | Go `crypto/md5`, `crypto/sha1`, `crypto/sha256`, `crypto/sha3`, `crypto/sha512`, `crypto/hmac` | start, update, finish, with an optional key |
| `crypto.seal` | Go `crypto/aes`, `crypto/cipher`, `crypto/des`, `crypto/rc4`, `setkey` of `stdlib.h`, `encrypt` of `unistd.h` | seal and open a message with a key and a nonce |
| `crypto.sign` | Go `crypto/dsa`, `crypto/ecdsa`, `crypto/ed25519`, `crypto/elliptic`, `crypto/mldsa`, `crypto/rsa` | sign, verify |
| `crypto.agree` | Go `crypto/ecdh`, `crypto/hpke`, `crypto/mlkem`, `crypto/mlkem/mlkemtest` | make a key pair, agree on a shared key |
| `crypto.derive` | Go `crypto/hkdf`, `crypto/pbkdf2`, `crypt` of `unistd.h` | derive a key, hash and verify a password |
| `net.tls` | Go `crypto/tls`, `crypto/x509`, `crypto/x509/pkix` | turn a connected stream into a protected stream, report the verified peer |

Rules for all of them:

- The provider is an explicit argument. A missing algorithm is a typed
  failure. Nothing switches the algorithm or the provider silently.
- A key is an opaque value of the provider. It has no printed form and no
  bytes to read.
- Old algorithms such as DES, RC4, DSA and MD5 exist only if the chosen
  provider offers them. The interface never recommends one.
- The interface needs `services`, `foreign`, `destructors` and `dictionaries`.
- The tests run the vectors of the provider's authors against it. A scripted
  source for tests is never accepted as entropy.

These parts are in scope: [entropy from the system](#numbers),
[checksums](#checksums-compression-and-archives), [hash functions for
maps](#collections-iteration-and-sorting), and the encodings PEM and ASN.1,
which only read and write a format.

### Other areas

| Left out | Why | Use instead |
| --- | --- | --- |
| `ndbm.h` | One fixed file format that few programs still read | a package |
| `utmpx.h` | A login database of the system administrator | a package |
| `wordexp.h` | It expands text as a shell does, which can run commands | `text.scan`, `fs.glob` |
| `sys/ipc.h`, `sys/msg.h`, `sys/sem.h`, `sys/shm.h`, `mqueue.h` | Names shared by the whole machine that no owner releases | `net` local sockets, `process.command` pipes, `mem.map` |
| Go `encoding/gob` | The format describes Go's own types | `encoding.json`, `encoding.binary` |
| Go `runtime/race` | Safe code [has no data race](../.x/spec/30-execution.md#no-implicit-permission-for-undefined-behavior) by its types | the checker |
| Go `debug/gosym`, `debug/plan9obj`, `go/version` | Formats of the Go toolchain and Plan 9 | none |
| Database drivers, image formats beyond the three | They change faster than a language does | packages |

## Replaced shapes

The library keeps what these do and changes how. Nothing with the shape on
the left is added, also not as an unsafe variant.

| Shape | Problem | In Lyren |
| --- | --- | --- |
| `gets`, `strcpy`, `strcat`, `sprintf` | They write past the end | An owned `string`, or a writer that reports a full buffer |
| Text that ends at a zero byte | The length is a guess, a zero byte cuts the text | `str` carries its length. A C string exists only [at the C boundary](../.x/spec/36-freestanding.md#one-foreign-contract). |
| `errno`, `-1`, `NULL`, `EOF` as an answer | Easy to ignore, and `errno` changes under your feet | `result` and `option`, passed on with `?` |
| `malloc`, `realloc`, `free` | Leaks, double frees, use after free | Owned values, and an [explicit provider](../.x/spec/43-operations.md#one-interface-explicit-storage) of storage |
| `setjmp.h`, Go `panic` and `recover` | They skip cleanup | [Typed failure](../.x/spec/21-resources.md#typed-failure-composition), which runs the cleanup |
| `atexit`, finalizers | They run at an unknown time or never | Destructors and `defer` at the end of a scope |
| `setlocale`, `localeconv` of `locale.h` | One hidden setting changes every number and text | The format is an argument. The default never depends on the host. |
| Rounding mode and flags of `fenv.h` | Hidden state of the thread | The [mode is an argument](../.x/spec/15-numeric.md#floating-semantics), the flags are part of the result |
| `rand`, `srand`, Go's default source | Hidden shared state, unclear quality | A [named generator](../.x/spec/19-services.md#required-operation-contracts) with an explicit seed and state |
| `strtok`, `asctime`, `localtime`, `getpwnam` | They answer in one shared buffer | They return a value |
| `printf` formats, `stdarg.h` | The format and the arguments can disagree | Typed holes in a text, lists, records with labels |
| `qsort` with `void *` | The compiler checks nothing | A sort for any type with an order that you pass |
| `fork`, `pthread_atfork` | It copies owners, so a file could close twice | `process.command` starts a new program |
| `system`, `popen` | A shell reads the text | A program and a list of arguments |
| Signal handlers | Almost nothing may run in one | A signal is an event that a task awaits |
| `setenv`, `putenv` | They change the process under other threads | Read the environment once, pass a new one to a child |
| `select`, `poll`, `aio.h` | You keep the tables | Await the operation in a scope |
| Detached threads, forgotten goroutines | Nobody sees their failure | [Scopes](../.x/spec/29-concurrency.md#scope-arbitration) that wait for their children |
| Mutex apart from its data | You can forget to lock | The lock owns the data |
| `tmpnam` | Another process can take the name first | Create and open the file in one step |
| File descriptors as numbers | Closed twice, or used after a close | An owned handle |
| `time_t`, `struct tm` | One type for instants, durations and dates | Three types |
| Runtime type inspection, Go `any` | Errors appear when the program runs | Dictionaries, and [descriptions at compile time](../.x/spec/40-reflection.md) |
| Garbage collector controls of Go `runtime` | Lyren has no collector | none |
| `iso646.h`, `stdbool.h`, `stdnoreturn.h`, Go `builtin` | Words of the language | `∧`, `∨` and `¬`, `bool`, the type `never`, the prelude |

## Order of work

Each step uses only features that exist by then. A step starts when the
features in bold have landed. `base` is in progress.

| Step | Modules | Waits for | First result to show |
| --- | --- | --- | --- |
| 1 | `option` without callbacks, the order of `u32` in `cmp` | **`base`** | A program imports `option` and prints a value, compiled to native code |
| 2 | `result`, `error` for one type | **`parameters`**, then **`failure`** for `?` | A function returns `result u32 u8` and its caller passes the error on |
| 3 | `map` and `and_then` of `option` and `result`, `function` | **`closures`** | `option.map` runs natively and calls its function once |
| 4 | `slice`, fixed `vector`, then growing `vector` with the reserve and release of `mem` | **`storage`**, **`views`**, **`integers`**, then **`destructors`** | The two examples of [chapter 43](../.x/spec/43-operations.md#collection-storage) run |
| 5 | `bytes`, `text`, `text.utf8`, `text.ascii`, `text.builder` | nothing new | The byte length and the slices of the example in [chapter 14](../.x/spec/14-data.md#text-operations) |
| 6 | `iter`, `cmp`, `default`, `hash`, all of `error`, then `fold`, `focus`, `algebra`, `path` | **`dictionaries`**, then **`effects`** for `focus` and **`proofs`** for the laws | A pipeline as in [chapter 43](../.x/spec/43-operations.md#one-traversal-protocol) collects eight names |
| 7 | `slice.sort`, `deque`, `heap`, `list`, `map`, `set`, `intern`, `rc` | nothing new | The S0 cases of each container pass for two item types |
| 8 | `num`, `num.u8` to `num.i64`, `num.decimal`, `parse`, `fmt` for integers and texts, `text.scan`, `text.lines`, `parser`, `random` | nothing new | A program reads numbers from a text and prints their sum |
| 9 | `io`, `testing`, `testing.sample`, `text.layout`, `checksum`, `encoding`, `encoding.binary`, `encoding.hex`, `encoding.base64`, `encoding.pem`, `encoding.csv`, `encoding.html`, `encoding.json` for untyped values, `net.address`, `net.url`, `text.pattern`, `text.table`, `text.utf16`, `flags` | nothing new | The library tests itself with `testing` |
| 10 | `process`, `fs`, `fs.path`, `fs.glob`, `fs.lock`, `time`, `time.calendar`, `time.zone`, `random.entropy`, `uuid`, `log`, `terminal`, `os`, `os.user`, `process.usage`, `testing.fake` for files and streams | **`services`** | A file copy that reports every failure, and the same program refused for a target without files |
| 11 | `regex`, `text.unicode`, `text.suffix`, `encoding.xml`, `encoding.asn1`, `encoding.charset`, `net.line`, `encoding.mime`, `compress`, `archive`, `image`, `debug.object`, `doc`, `build` | nothing new | A ZIP file made by another tool is read, and the other way round |
| 12 | `num.f64`, `math`, `num.complex`, `num.big`, floats in `fmt` and `parse` | **`floats`**, **`exact`** | The [literal vectors](../.x/tests/bits.jsonl) agree at compile time and at run time |
| 13 | `task`, `thread`, `sync`, `sync.atomic`, `arc` of `rc`, `process.command`, `process.signal`, `metrics`, `ptr`, `mem.map` | **`tasks`**, **`pointers`** | Two tasks run, one fails, and the other is cancelled and cleaned up |
| 14 | `net`, `net.resolve`, `net.http`, `net.http.cookie`, `net.http.gateway`, `net.rpc`, `database`, the HTTP part of `testing.fake` | nothing new | A server answers a request from another HTTP client |
| 15 | `ffi`, raw calls of `os`, `web`, the crypto interfaces, `net.tls`, then HTTPS and `net.smtp` | **`foreign`** | One system provider passes its published digest vectors |
| 16 | `reflect`, typed `encoding.json`, `text.template`, `encoding.html.template`, `fs.embed` | **`comptime`** | A record is written as JSON without hand-written code |
| 17 | `simd`, `inspect`, `syntax`, `ffi.library` | **`lanes`** for `simd`, an answer to questions 12 and 14 | A sum over lanes equals the sum over items |

- **What the three `base` features do not cover.** `option` can start with
  them. `result` also needs `failure`, and `vector`, `text` and `iter`
  need `storage`, `views` and `dictionaries`. So the features of steps 2 to
  6 are the critical path of the library.
- Steps 7, 8, 9 and 11 are many small modules that do not touch each other,
  so several people can work on them at once.
- Steps 12 and 16 need nothing from steps 10 to 15. They can move forward
  as soon as their feature lands.

### When a module is done

Follow the [library workflow](../../.agents/skills/lyren-stdlib/SKILL.md).

1. Its operations have a signature in the
   [specification](../.x/spec/43-operations.md#publishing-an-operation).
2. It is a next-dialect module that its users import by name.
3. Its tests have a case that works and a case that must be refused, for
   two item types if it is generic. An S0 library of the same name keeps
   its cases as the comparison until then.
4. The checker, the evaluator and native code give the same answer.
5. Its row here says so in the column *Today*.

## Open questions

This page decides none of these. The last column says what the tables
assume until there is an answer.

| # | Question | Where it shows | Assumed here |
| --- | --- | --- | --- |
| 1 | Which paths are final? Chapters name `default`, `function`, `iter`, `io`, `random`, `slice`, `vector`, `deque`, `map`, `set`, `text`, `mem`, `net`, `sync`, `simd`, `math`, `proof`, `option`, `result`, `num`, `ptr`, `reflect`, `syntax`, and the index of chapter 20 adds `cmp`, `error`, `fmt`, `hash`, `process`, `os`, `task`. None names the others. | [17](../.x/spec/17-library.md#discovery-and-scope), [20](../.x/spec/20-std-crosswalk.md), [43](../.x/spec/43-operations.md) | the names in the tables |
| 2 | What is the module for file paths? `path` is already the type of equality proofs in `env.core`, and `env.std` re-exports it. | [17](../.x/spec/17-library.md#discovery-and-scope) | `fs.path` |
| 3 | Is text one module or two? Chapters 14 and 43 say `text`, the index says `str` and `string`. | [14](../.x/spec/14-data.md#text-operations), [20](../.x/spec/20-std-crosswalk.md) | `text` |
| 4 | Is the growing array `vector` or `vec`? Chapters 19 and 43 and the checker write `vector`, the design book writes `vec`. | [19](../.x/spec/19-services.md#required-operation-contracts), [43](../.x/spec/43-operations.md#collection-storage), [checker](../elaborate/README.md#fragment), [design book](../.x/book/language-design.html) | `vector` |
| 5 | Is `map` hashed or sorted, or do both exist under two names? How does a hashed map resist chosen keys when entropy is never implicit? | [43](../.x/spec/43-operations.md#storage-text-and-services) | one `map` with an explicit policy |
| 6 | Do tests import `env.test` or a module of `env.std`? The runner has `env.test` for S0, chapter 19 makes `env.std` the root. | [tests](../test/README.md), [19](../.x/spec/19-services.md) | [`env.std.testing`](next/testing.md) in the full dialect |
| 7 | What are the names of the host effects? The checker knows `io`, `fs.read`, `fs.write`, `process`, `clock`, `random` and `sync`. Nothing names network, environment or thread. | [21](../.x/spec/21-resources.md#effects-and-handlers) | `fs`, `net`, `clock`, `process`, `thread`, `host` |
| 8 | Does reading have one operation or two, one that blocks and one that suspends? `io.read` and `net.accept` have no `async` in their schemas. | [19](../.x/spec/19-services.md#required-operation-contracts), [28](../.x/spec/28-computation.md#suspension) | one, with the effects of the reader |
| 9 | Do digests such as SHA-256 count as cryptography here? The rule of chapter 32 says yes, with one exception for the build tools. The owner's decision names ciphers, signatures, key exchange, password hashing and TLS. | [32](../.x/spec/32-toolchain.md#cryptographic-providers) | yes, interface only |
| 10 | Which audited implementation serves Linux? macOS has one in the system. Linux guarantees none, and our tools link no C library. | [32](../.x/spec/32-toolchain.md#cryptographic-providers) | none chosen |
| 11 | What are the types of time? No chapter names an instant, a duration, a date or a leap second rule, or says whether the time zone data ships with the library. | [19](../.x/spec/19-services.md#capability-checks) | three types, data from the system |
| 12 | May a program load code while it runs? Nobody checked the effects of that code. Chapter 36 rules it out for freestanding targets only. | [36](../.x/spec/36-freestanding.md#capability-ladder) | last step |
| 13 | How does a signal reach a program? No chapter mentions signals. | [28](../.x/spec/28-computation.md#suspension), [29](../.x/spec/29-concurrency.md) | an awaited event |
| 14 | Does the library publish the parser and the checker of Lyren? Go does so for Go. Chapter 40 gives `syntax` a smaller meaning, trees for generated code. | [40](../.x/spec/40-reflection.md) | last step |
| 15 | Are translated messages part of the library (`libintl.h`, `nl_types.h`, `langinfo.h`, `monetary.h`)? Chapter 14 rules out the host locale and is silent about explicit catalogs. | [14](../.x/spec/14-data.md#text-operations) | no module |
| 16 | Which generators does `random` ship? Chapter 19 forbids a default and names only a test fixture. | [19](../.x/spec/19-services.md#required-operation-contracts) | open |
| 17 | What is the contract of `log`? The checker has `log : string -> () / log`, no chapter describes it, and levels and fields have no place in it. | [checker](../elaborate/README.md#fragment) | `log` handles that effect |
| 18 | Where do the signatures of these modules live? The index of chapter 20 covers Rust traits only. | [20](../.x/spec/20-std-crosswalk.md), [43](../.x/spec/43-operations.md#publishing-an-operation) | chapter 43, one family at a time |
| 19 | Decided: a program reaches its arguments and streams by [operations](../.x/spec/28-computation.md#operations) with the effect `io`, which [env.std.host](next/host.md) wraps, and a `main` that gives an `exit` [says the status](../.x/spec/30-execution.md#program-entry). A reader or a writer holds the function that moves its bytes, and [chapter 19](../.x/spec/19-services.md#streams-of-a-program) lists the errors. | [19](../.x/spec/19-services.md#streams-of-a-program), [30](../.x/spec/30-execution.md#program-entry) | as decided |
