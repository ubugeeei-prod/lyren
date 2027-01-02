# Plan of the standard library

Roadmap and current status of the Lyren standard library covering ISO C23, POSIX.1-2024, and Go's standard library, except cryptography which remains [an interface](#cryptography). Normative semantics live in [Chapter 19](../.x/spec/19-services.md); work is tracked in [#74](https://github.com/lyren-lang/lyren/issues/74).

Related docs: [Inventory](#inventory), [Out of scope](#out-of-scope), [Replaced shapes](#replaced-shapes), [Order of work](#order-of-work), [Open questions](#open-questions), [Functional library](functional.md), [Header/package index](surface_index.md), [Core library benchmarks](core.md), [Tool helpers replaced](helpers.md).

Sources surveyed on 2026-12-24: [ISO C23 draft N3220](https://www.open-std.org/jtc1/sc22/wg14/www/docs/n3220.pdf) cl. 7.1.2 (31 headers; early C2y draft [listed by WG14](https://www.open-std.org/jtc1/sc22/wg14/www/projects) for C23), [POSIX.1-2024 Issue 8](https://pubs.opengroup.org/onlinepubs/9799919799/idx/head.html) (+57 headers), and [Go stdlib `go1.27.5`](https://pkg.go.dev/std@go1.27.5) (185 non-`internal` packages).

### Reading the tables

Lyren programs import [joined modules](../elaborate/modules.md) from
[the standard library](modules.md). Some [tools](helpers.md) still use
bootstrap libraries that operate on words and byte slices.

- **Module** gives the path under `env.std` (see [Q1](#open-questions)).
- **Today** identifies the implementation. **Lyren** marks a module for
  application code. **Library** points to an existing supporting library,
  **Tool** to an internal implementation and **Prelude** to a built-in.
  **None** means no implementation is listed.
- **Needs** lists [features](#missing-language-features) beyond `base`.
- **Effect** lists the requested effects. *Caller's* includes effects
  of a callback, reader or writer.
- **Size** estimates one change for `small`, several files and tests for
  `medium`, or work to split first for `large`.

### Missing language features

The following table records checker results from 2026-12-25, with
evaluator and generator results where marked. For the current rules on
foreign calls, see [foreign functions](../.x/spec/35-abi.md#foreign-functions)
and [macOS libraries](../.x/spec/35-abi.md#macos-libraries). The
[SDK example](../../tests/compiler/coda/linked/library.lyr) imports a
symbol from `z` and leaves another library unused.

The `failure` dependency in the inventory is available. A function can declare
[several failure types](../elaborate/effects.md) in one row, and
[`?` propagates the error](../elaborate/results.md) of a `result`.
The [failure cases](../../tests/compiler/modules/cases/failures.txt) exercise
handling one type while passing another to the caller.

| Name | Missing capability | Observed | Issue |
| --- | --- | --- | --- |
| `base` | Multi-clause generics without patterns; in gen: options/sums beyond `u32`, unmentioned type params | `unsupported generic`, gen `unsupported instance` | [#239](https://github.com/lyren-lang/lyren/issues/239) |
| `parameters` | Generic records in gen (multi-param sums like `map k v` run) | gen `unsupported expression` | [#10](https://github.com/lyren-lang/lyren/issues/10) |
| `closures` | Closures capturing owners alongside others in gen | checker/eval run; gen `unsupported expression` | [#232](https://github.com/lyren-lang/lyren/issues/232) |
| `dictionaries` | Generic records of operations (e.g. `option a`); [monomorphic ones](../elaborate/dictionaries.md) work | `unsupported binder` | [#72](https://github.com/lyren-lang/lyren/issues/72) |
| `integers` | Computed/guard-proven divisors, non-literal shifts; non-8/16/32/64 widths in gen | `div a (b + 1)`/`a << n` `unsupported expression`; gen `u128` `unsupported name` | [#64](https://github.com/lyren-lang/lyren/issues/64), [#16](https://github.com/lyren-lang/lyren/issues/16) |
| `storage` | Guard-checked array indexing, slice construction; [arrays](../elaborate/arrays.md), byte literals, [vecs](../elaborate/vecs.md) in gen | `xs[i]` `unsupported expression`; gen `array`/`bytes` `unsupported name` | [#70](https://github.com/lyren-lang/lyren/issues/70) |
| `views` | Returned values borrowing from inputs (like text slices) | [all cases](../.x/tests/inference/views/) pass | [Chapter 10](../.x/spec/10-elaboration.md#borrowed-views) |
| `destructors` | Releasing/closing resources and must-close values | [not yet](../elaborate/README.md#not-yet) | [#70](https://github.com/lyren-lang/lyren/issues/70) |
| `floats` | Conversions to `float 16` and `float 128` ([#9352](https://github.com/lyren-lang/lyren/issues/9352)); in gen (which lowers [`f32`/`f64` ops](../generate/lowering.md)): `float 16`, conversions of floats, floats in options/fields | [Direct holes](fmt.md) support every strict float; gen `unsupported input` on `float 16` | [#71](https://github.com/lyren-lang/lyren/issues/71) |
| `exact` | `rational`, `nat` subtraction; `nat`/`int` in gen ([checker](../elaborate/rules.md)+eval support `+`, `*`, orders, `int` `-`) | `rational` `unsupported type`, `nat` `-` `unsupported expression`, gen `nat` `unsupported name` | [#71](https://github.com/lyren-lang/lyren/issues/71) |
| `services` | Host effects/providers: [host ops](../elaborate/host.md) cover `io`/`fs.read`/`fs.write`/`process`/`clock`/`random`, no user handlers | `io.write_all` `rejected scope` ([Q19](#open-questions)) | [#74](https://github.com/lyren-lang/lyren/issues/74) |
| `foreign` | System library calls from Lyren | S0 only ([C boundary](../../tests/compiler/abi/README.md)) | [#75](https://github.com/lyren-lang/lyren/issues/75) |
| `tasks` | Tasks in options/records/functions, caller-scoped spawn, [written future types](../elaborate/fragment.md) with latent effects, `send`/`sync` | `future`/`.await`/`join`/`race`/`with scope`/`spawn` run in [eval](../interpret/ownership.md)+[gen](../generate/turns.md) | [#73](https://github.com/lyren-lang/lyren/issues/73) |
| `pointers` | Raw pointers in eval/gen; [atomics](../elaborate/atomics.md) in gen | gen `unsupported name` | [#75](https://github.com/lyren-lang/lyren/issues/75) |
| `comptime` | Code generation from [type descriptions](../.x/spec/40-reflection.md) | Nothing runs it | [#336](https://github.com/lyren-lang/lyren/issues/336) |
| `lanes` | Full SIMD (load/store/sum/shuffle, gen); [`simd t n`, `splat`, ops, masks, `select_lanes`](../elaborate/lanes.md) exist | Generator refuses SIMD | none |

## Inventory

### Values and functions

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `option` | null pointers, Go `v, ok` | Lyren: [`map`, `and_then`, `fold`, +4](modules.md#optional-values). Prelude: [`option`/`some`/`none`](../elaborate/fragment.md) | `closures`, `views` (for loans) | caller's | small |
| `result` | `errno.h` | Lyren: [`map`, `and_then`, `fold`, +8](modules.md#results). Prelude: [`result`/`ok`/`err`](../elaborate/results.md) | `closures`, `failure` | caller's | small |
| `error` | `errno.h` messages, Go `errors` | None | `parameters`, `dictionaries` | none | medium |
| `function` | [Ch. 2](../.x/spec/02-language.md) | Lyren: [`compose`, `flip`, `tap`, +5](modules.md#functions) | `closures` | caller's | small |
| `cmp` | Go `cmp` | Lyren: [orders and combinators](modules.md#orders), [words and byte slices](order/README.md) | `dictionaries`, `integers` | none | small |
| `default` | `calloc`, Go zero values | Prelude: [`default`](../elaborate/fragment.md) | `dictionaries` | caller's | small |

### Text

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `text` | `string.h`, `strings.h`, Go `strings` | Lyren: [find/cut/change](text.md). Library: [views/slices](../bootstrap/text/README.md#borrowed-text), [modules](../bootstrap/text/README.md#modules) | `views`, `storage` | none | medium |
| `text.builder` | `open_memstream`, `strcat`, Go `strings.Builder` | Lyren: [builder](builder.md) | `storage`, `destructors`, `failure` | alloc | medium |
| `bytes` | `memchr`/`memcmp`/`memmem`, Go `bytes` | Library: [text modules](../bootstrap/text/README.md#modules) (arbitrary bytes) | `storage`, `views` | none | small |
| `text.ascii` | `ctype.h` | Lyren: [classes/case/same](text.md#ascii). Library: [classes](../bootstrap/text/README.md#modules) | `integers` | none | small |
| `text.utf8` | `uchar.h`, `wchar.h`, Go `unicode/utf8` | Lyren: [scalars](text.md#characters). Library: [prefix](README.md), [traversal](../bootstrap/traversal/README.md), [bytes](../bootstrap/text/README.md#modules) | `views`, `storage` | none | small |
| `text.utf16` | `uchar.h`, Go `unicode/utf16` | Lyren: [units/pairs/place](text.md#units-of-utf-16). Library: [units](../bootstrap/text/README.md#modules). Tool: [doc](../document/README.md) | `integers`, `storage` | none | small |
| `text.unicode` | `wctype.h`, Go `unicode`, [Ch. 14](../.x/spec/14-data.md#text-operations) | Lyren: [NFC/canonical eq](text.md#canonical-equivalence). Library: [classes/clusters/case/NFC/NFD](../bootstrap/text/unicode/README.md) | `views`, `storage` | alloc (NFC) | large |
| `text.scan` | `strtok`, `getdelim`, Go `text/scanner`, `bufio.Scanner` | Lyren: [lines/words](scan.md). Library: [runs](../bootstrap/text/README.md#modules). Tool: [lexer](../syntax/README.md) | `views`, `closures` | caller's | medium |
| `text.lines` | Go `Position` (`text/scanner`, `go/token`) | Lyren: [places](text.md#places). Library: [lines](../bootstrap/text/README.md#modules). Tool: [line table](../document/README.md) | `views` | none | small |
| `text.pattern` | `fnmatch.h`, Go `path.Match` | Lyren: [globs](text.md#globs). Library: [patterns](../bootstrap/text/README.md#patterns) | `views`, `list` | alloc, fail oom, diverge | small |
| `text.diff` | Go `internal/diff`, Python `difflib` | Library: [shortest line diff](../bootstrap/text/README.md#differences) | `views`, `text.scan` | caller's | medium |
| `text.table` | Go `text/tabwriter` | Library: [plain/Markdown tables](../bootstrap/text/README.md#tables). Tool: [fmt alignment](../fmt/README.md) | `storage` | caller's | small |
| `text.template` | Go `text/template`, `text/template/parse` | Library: [holes/sorts/rows](../bootstrap/text/README.md#templates) | `dictionaries`, `comptime` | caller's | large |
| `text.suffix` | Go `index/suffixarray` | None | `storage`, `integers` | alloc | medium |
| `regex` | `regex.h`, Go `regexp`, `regexp/syntax` | Library: [search/groups/replace](regex/README.md), [looks/refs](regex/README.md#looks-and-references), [paired](regex/README.md#two-expressions-together) (no Unicode classes) | `views`, `storage` | alloc | large |
| `fmt` | `printf`, `wchar.h`, `inttypes.h`, `fmtmsg.h`, Go `fmt` | Lyren: [ints](fmt.md), [shortest `f64`](floats.md). Prelude: [holes](../interpret/README.md#text) | `dictionaries`, `closures`, `floats` | caller's | large |
| `parse` | `strtol`/`strtod`, `scanf`, `inttypes.h`, Go `strconv` | Lyren: [ints + `f64`](parse.md). Library: [numerals](num/README.md#numerals), [quotes](../bootstrap/codec/README.md#texts-inside-of-other-texts). Tool: [exact bits](../../tests/compiler/syntax/numerals.md) | `parameters`, `integers`, `views` | none | medium |

### Numbers

Operations live in each numeric type's module ([Ch. 15](../.x/spec/15-numeric.md#one-module-for-each-type)).

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `num` | `limits.h`, `stdint.h`, `inttypes.h`, `stdckdint.h`, `div` | Library: [checked](README.md), [div](num/README.md#integer-division). Lyren: [8 integer types](modules.md#numbers). Prelude: `checked`/`overflowing`/`saturating` `add`/`sub`/`mul` | `integers` | none / fail | medium |
| `num.u8`–`u64` bits | `stdbit.h`, `ffs`, Go `math/bits` | Library: [word bits](num/README.md#bits-of-a-word). Lyren: [`u8`–`u64` bits](bits.md) | `integers` | none | small |
| `num.f64` | `float.h`, `fenv.h`, `math.h` classes | Tool: [numeral bits](../../tests/compiler/syntax/numerals.md#bits). Lyren: [`f64`](floats.md) | `floats` | none | medium |
| `num.decimal` | decimal types of `float.h`/`math.h` | Tool: [fixed decimals](../../tests/compiler/syntax/numerals.md#decimals). Lyren: [<= 18 places](exact.md#decimals) | `integers` | none / fail | medium |
| `num.big` | Go `math/big` | Lyren: [big ints](big.md), 64-bit [ratios/intervals](exact.md) (no big rational/float) | `exact`, `storage` | alloc | large |
| `num.complex` | `complex.h`, Go `math/cmplx` | Lyren: [complex](math.md#complex-numbers) (no complex trig) | `floats`, `dictionaries` | none | medium |
| `autograd` | Reverse-mode differentiation | [Matrix operations, gradients and cross entropy](autograd/README.md) in Lyren | `floats`, `storage` | alloc, state, fail | medium |
| `linalg` | BLAS `sgemm`, tensor kernels | [Products and command lists](linalg/README.md) in Lyren, with portable, SIMD, Accelerate and Metal runners | `floats`, `storage` | alloc, state, fail | medium |
| `math` | `math.h`, `tgmath.h`, Go `math` | Lyren: [`f64` math](math.md), [matrices](math.md#matrices), [slopes](math.md#slopes), [pi](math.md#digits-of-pi) | `floats` | none | large |
| `random` | `rand`, `drand48`, Go `math/rand`, `v2` | Lyren: [3 generators, draws, choice](random/README.md) | `integers`, `storage`, `dictionaries` | none (seeded) | medium |
| `random.entropy` | `getentropy`, Go `crypto/rand` | Lyren: [`random_bytes_into`](host.md) | `services`, `storage` | random | small |
| `uuid` | Go `uuid` | None | `services`, `storage` | random, clock | small |

### Collections, iteration and sorting

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `iter` | Go `iter` | Library: [word traversals](../bootstrap/traversal/README.md) | `parameters`, `dictionaries`, `closures`, `storage` | caller's | large |
| `slice` | `bsearch`, `lfind`, Go `slices` | Lyren: [queries](slice.md), `vec` `sort`/`search` ([vec.md](vec.md)) | `storage`, `views`, `closures` | none | medium |
| `slice.sort` | `qsort`, Go `sort`, `slices` | Lyren: `vec` [`sort`/`sort_unstable`](vec.md). Library: [sorted words](collections/README.md#words-in-order) | `storage`, `dictionaries` | caller's | medium |
| `vec` | `realloc`, Go `append` | Lyren: [`search`, `sort`, `retain`, `remove`, +24](vec.md) | `parameters`, `storage`, `views`; growth + `destructors`, `failure` | alloc (growth) | large |
| `deque` | Go `container/ring` | Lyren: [ends, `at`, `rotate`, +9](deque.md) | `storage`, `views` | alloc (growth) | medium |
| `heap` | Go `container/heap` | Lyren: [`push`, `pop`, `push_pop`, `update`, +6](heap.md) | `storage`, `dictionaries` | alloc (growth) | small |
| `list` | `insque`, Go `container/list` | Lyren: [`build`, `fold`, `look`, `map`, `sort`, +14](list.md) | `storage`, `destructors` | alloc | medium |
| `tree` | `tsearch`, C++ `std::set`/`map` | Lyren: [`insert`, `remove`, `find`, `pop`, +8](tree.md) | `storage`, `destructors` | alloc | medium |
| `non_empty` | Haskell `Data.List.NonEmpty` | Lyren: [`group`, `least`, `merge`, +5](non_empty.md) | `storage`, `destructors` | alloc | small |
| `queue` | BSD `STAILQ`, Haskell `Data.Sequence` | Lyren: [`push`, `pop`, `peek`, +5](queue.md) | `storage`, `destructors` | alloc | small |
| `map` | `hsearch`, `tsearch`, Go `maps` | Lyren: [ordered `map`](map.md), in-place [`hash_map`](hash_map.md), [`sorted_map`](sorted_map.md) | `parameters`, `dictionaries`, `storage`, `views` | alloc (growth) | large |
| `set` | Go maps | Lyren: [ordered `set`](map.md), in-place [`hash_set`](hash_map.md), [`sorted_set`](sorted_map.md) | same as `map` | alloc (growth) | small |
| `hash` | Go `hash`, `hash/fnv`, `hash/maphash` | Lyren: [FNV-1a](checksum/README.md), [texts/numbers/parts](hash.md) | `integers`, `dictionaries`, `storage` | none | medium |
| `intern` | Go `unique` | None | `storage`, `views` | alloc, state | small |

### Memory

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `mem` | `malloc`/`memcpy`, `stddef.h`, `stdalign.h`, Go `structs` | Prelude: [`box`, `arena`, `alloc`](../elaborate/fragment.md), [layout queries](../elaborate/layouts.md#layout-queries), [explicit layouts](../elaborate/layouts.md#explicit-layouts) | `storage`, `destructors`, `failure` | alloc, fail oom | large |
| `mem.map` | `sys/mman.h` | None | `services`, `pointers`, `destructors` | fs, unsafe | medium |
| `ptr` | Go `unsafe` | Library: [addresses/origins](../bootstrap/provenance/README.md). Prelude: `ptr`, `ptr_mut`. Lyren: [device](device.md) (sim), [code](code.md) | `pointers` | unsafe | medium |
| `rc` | Go `weak` | Library: [counted words](mem/README.md#counted-sharing). Lyren: [pins](pin.md) over prelude `rc` | `storage`, `destructors`, `tasks` (`arc`) | alloc | medium |
| `simd` | Go `simd`, `simd/archsimd` | None | `lanes`, `storage` | none | large |

### Input, output, files and paths

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `io` | `stdio.h` streams, `read`/`write`, `sys/uio.h`, Go `io`/`ioutil`/`bufio` | Library: [exact transfers/buffered writer](../bootstrap/io/README.md#exact-transfers), [print/read](../bootstrap/io/README.md#printing-and-reading) | `parameters`, `dictionaries`, `storage`, `views`, `failure` | caller's | large |
| `fs` | `fcntl.h`, `stat.h`, `statvfs.h`, `dirent.h`, `ftw.h`, file ops, Go `os`/`io/fs` | Lyren: [files/dirs/links/stat](fs/README.md). Tool: [open/read/write/seek](../build/native_darwin.md#process-boundary) | `destructors` (open files), `io` | fs | large |
| `fs.path` | `libgen.h`, `realpath`, Go `path`, `path/filepath` | Lyren: [parts/join/clean](fs/path.md). Tool: [driver paths](../build/native/) | `views`, `storage` | none | small |
| `fs.glob` | `glob.h` | Lyren: [`*` and `**`](fs/README.md#matching-names) | `services`, `text.matches` | fs.read, alloc, fail oom | small |
| `fs.lock` | `lockf`, `fcntl.h` | None | `services`, `destructors` | fs | small |
| `fs.embed` | Go `embed` | None | `comptime`, `storage` | none | small |
| `terminal` | `termios.h`, `isatty`, `stdlib.h` terminals | Lyren: [whether a stream is a terminal, and its size](terminal.md) | `services`, `destructors` | io | medium |

### Processes and the system

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `process` | `getenv`, `exit`, PIDs, Go `os` | Tool: [args/exit](../build/native_darwin.md#process-boundary) | `services`, `views` | process | medium |
| `process.command` | `spawn.h`, `wait.h`, `fork`/`exec`/`system`/`popen`, Go `os/exec` | Lyren: [run/pipes/timeouts/errors](process.md). Tool: [pipe/start/wait](../build/native_darwin.md#process-boundary) | `services`, `destructors`, `tasks` | process | medium |
| `process.signal` | `signal.h`, Go `os/signal` | Lyren: [awaited SIGINT, SIGTERM and SIGHUP](signal.md) | `services`, `tasks` | process | medium |
| `process.usage` | `sys/resource.h`, `sys/times.h` | None | `services` | process | small |
| `flags` | `getopt`, `getsubopt`, Go `flag` | Lyren: [CLI flags](flags/README.md). Tool: [build CLI](../build/) | `parameters`, `views`, `parse` | none | small |
| `os` | `utsname.h`, `sysconf`, `types.h`, Go `runtime`/`syscall` | Tool: [Linux/macOS syscalls](../build/native/tools/README.md) | `services`, `foreign` (raw syscalls) | host | medium |
| `os.user` | `pwd.h`, `grp.h`, UIDs, Go `os/user` | None | `services` | host | small |
| `ffi` | `devctl.h`, Go `runtime/cgo` | Tool: [C boundary](../../tests/compiler/abi/README.md) | `foreign`, `pointers` | unsafe | large |
| `ffi.library` | `dlfcn.h`, Go `plugin` | Lyren: [library](library.md) (Linux x86-64) | `foreign`, [Q12](#open-questions) | unsafe | medium |

### Time

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `time` | `time.h` clocks/sleep, `sys/time.h`, Go `time` | Tool: [monotonic clock](../build/native_darwin.md#process-boundary). Lyren: [instants/durations/RFC 3339](time/README.md#instants) | `services`, `integers` | clock | medium |
| `time.calendar` | dates, `strftime`/`strptime`, Go `time` | Lyren: [dates/weeks/ages/spans](time/README.md#the-calendar) | `integers`, `fmt`, `parse` | none | medium |
| `time.zone` | `tzset`, Go `time/tzdata` | None | `services`, `storage` | fs (or none if bundled) | medium |

### Concurrency

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `task` | `aio.h`, `poll.h`, `sys/select.h`, Go `context` | Prelude: [`future`, `.await`](../elaborate/fragment.md) | `tasks`, `parameters` | async | large |
| `thread` | `threads.h`, `pthread.h`, `sched.h` | Library: [worker jobs](thread/README.md) | `tasks`, `services`, `closures` | thread | large |
| `sync` | `threads.h`/`pthread.h` locks, `semaphore.h`, Go `sync` | Library: [word channel](sync/README.md#word-channels). Lyren: [text channel](channel.md) | `tasks`, `pointers`, `destructors` | sync | large |
| `sync.atomic` | `stdatomic.h`, Go `sync/atomic` | Library: [order rules](sync/README.md#atomic-orders). Prelude: [`atomic`](../elaborate/atomics.md) (checker+eval) | `pointers`, `integers` | sync | medium |

### Networking

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `net` | `socket.h`, `un.h`, `in.h`, `tcp.h`, `if.h`, Go `net` | Lyren: [IPv4 TCP](tcp.md), [DNS](dns.md) | `services`, `destructors`, `tasks`, `io` | net | large |
| `net.address` | `arpa/inet.h`, `netinet/in.h`, Go `net/netip` | Lyren: [addresses](address.md), [blocks](address.md#blocks). Library: [S0](../bootstrap/wire/README.md#addresses) (no zones) | `integers`, `views` | none | small |
| `net.resolve` | `netdb.h`, Go `net` | None | `services` | net | medium |
| `net.url` | Go `net/url` | Lyren: [URLs](url.md), [percent](encoding.md#texts-inside-of-a-url). Library: [S0](../bootstrap/wire/README.md#urls) | `views`, `text.builder` | none | small |
| `net.http` | Go `net/http`, `httptrace`, `httputil` | Lyren: [server](http.md) (no client). Library: [messages](../bootstrap/wire/http/README.md) | `net`, `task`, `net.tls` (HTTPS) | net | large |
| `net.http.cookie` | Go `net/http/cookiejar` | Library: [fields/host/path rules](../bootstrap/wire/http/README.md#cookies) (no store) | `map`, `time` | none | small |
| `net.http.gateway` | Go `net/http/cgi`, `fcgi` | None | `net.http`, `process` | net, process | small |
| `net.line` | Go `net/textproto` | None | `io` | caller's | small |
| `net.smtp` | Go `net/smtp` | None | `net.line`, `net.tls` | net | small |
| `net.rpc` | Go `net/rpc`, `jsonrpc` | Tool: [LSP JSON-RPC](../lsp/README.md) | `dictionaries`, `encoding.json` | caller's | medium |

### Encodings

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `encoding` | Go `encoding` | None | `dictionaries`, `parameters` | caller's | small |
| `encoding.binary` | `endian.h`, `htonl`, `swab`, Go `encoding/binary` | Lyren: [16/32/64-bit](encoding.md#numbers-in-bytes). Library: [words](../bootstrap/codec/README.md#words) | `integers`, `storage` | none | small |
| `encoding.hex` | Go `encoding/hex` | Lyren: [hex](encoding.md#hexadecimal-digits). Library: [S0](../bootstrap/codec/README.md#texts) | `integers`, `storage` | none | small |
| `encoding.base32` | Go `encoding/base32` | Lyren: [Base32/Base32hex](base32.md) | `integers`, `storage` | alloc | small |
| `encoding.base64` | `a64l`, Go `encoding/base64`, `ascii85` | Lyren: [RFC 4648](encoding.md#base64). Library: [S0](../bootstrap/codec/README.md#texts) (no Ascii85) | `integers`, `storage` | none | small |
| `encoding.json` | Go `encoding/json`, `jsontext`, `v2` | Lyren: [JSON](json.md). Library: [S0](../bootstrap/codec/README.md#json) | `views`, `storage`; typed + `comptime` | alloc | large |
| `encoding.csv` | Go `encoding/csv` | [Cells one after another and whole tables](encoding/csv/README.md) | `views`, `text.scan` | none | small |
| `encoding.xml` | Go `encoding/xml` | Library: [trees](../bootstrap/codec/README.md#xml) (no custom decls) | `views`, `storage` | alloc | large |
| `encoding.html` | Go `html` | Lyren: [entities](encoding.md#texts-inside-of-html) (write only). Library: [S0](../bootstrap/codec/README.md#texts-inside-of-other-texts), [doc](doc/README.md) | `storage` | none | small |
| `encoding.html.template` | Go `html/template` | Lyren: [`env.std.html`](html.md) (context-aware escaping) | `text.template` | caller's | large |
| `encoding.mime` | Go `mime`, `multipart`, `quotedprintable`, `net/mail` | Library: [fields/media/QP/parts](../bootstrap/codec/mime/README.md) (no addresses/encoded-words) | `views`, `net.line` | none | medium |
| `encoding.pem` | Go `encoding/pem` | Lyren: [RFC 7468](encoding.md#blocks-with-a-label) (no RFC 1421 headers) | `encoding.base64` | none | small |
| `encoding.asn1` | Go `encoding/asn1` | None | `integers`, `storage` | none | medium |
| `encoding.charset` | `iconv.h`, multibyte `wchar.h`/`stdlib.h` | Lyren: [ASCII/Latin-1/UTF-8/UTF-16/MIME](charset.md) | `storage`, `views` | alloc | large |

### Checksums, compression and archives

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `checksum` | Go `hash/crc32`, `crc64`, `adler32` | Lyren: [CRC-32, Adler-32](checksum/README.md) | `integers`, `storage` | none | small |
| `compress.deflate` | Go `compress/flate`, `gzip`, `zlib` | Lyren: [decompression](compress/README.md) | `integers`, `storage`, `io` | caller's | large |
| `compress.lzw` / `bzip2` | Go `compress/lzw`, `bzip2` (read only) | None | same as above | caller's | small / medium |
| `zstd` | none | Lyren: [reading and writing](zstd/README.md) | same as above | caller's | large |
| `archive.tar` | `tar.h`, `cpio.h`, Go `archive/tar` | None | `io`, `parse` | caller's | medium |
| `archive.zip` | Go `archive/zip` | Tool: [stored entries only](../goals/README.md#package-a-vsix) | `checksum`, `compress.deflate` | caller's | medium |

### Images and databases

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `image` | Go `image`, `color`, `palette`, `draw` | None | `integers`, `storage`, `dictionaries` | alloc | medium |
| `image.png` / `gif` / `jpeg` | Go `image/png`, `gif`, `jpeg` | None | `deflate`+`checksum` / `lzw` / `image` | caller's | medium / medium / large |
| `database` | Go `database/sql`, `driver` (interface only; drivers are packages) | Library: [in-memory SQLite subset](sqlite/README.md#in-memory-engine), [SQLite export](sqlite/README.md#sqlite-files) and [typed plans for host SQLite](sqlite/README.md) | `dictionaries`, `parameters`, `tasks`, `destructors` | provider's | medium |

### Testing, logging and tools

| Module | Takes over | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `testing` | `assert.h`, Go `testing`, `synctest` | Lyren: [testing](testing.md). Tool: [runner](../test/README.md), [fuzzer](../fuzz/README.md) | `closures`, `dictionaries` | log | large |
| `testing.bench` | Go `testing.B`, `Benchmark` | Lyren: [benchmarks](bench.md) | `services` | clock | small |
| `testing.fake` | Go `fstest`, `iotest`, `slogtest`, `httptest` | None | `services`, `io`, `fs`, `net.http` | none | medium |
| `log` | `syslog.h`, Go `log`, `slog`, `syslog` | Prelude: [`log`](../elaborate/fragment.md) | `dictionaries`, `services` (syslog) | log | medium |
| `metrics` | Go `expvar`, `runtime/metrics` | None | `pointers`, `fmt` | sync | small |
| `inspect` | Go `pprof`, `trace`, `coverage`, `debug`, `buildinfo` | Tool: [inspect](../compiler/inspect/README.md) | `services` | host | large |
| `debug.object` | Go `debug/elf`, `macho`, `pe`, `dwarf` | Tool: [ELF](../compiler/backends/native/README.md), [Mach-O](../compiler/backends/native/darwin_arm64.md) writers | `encoding.binary`, `views` | none | medium |
| `reflect` | [Authorized declaration views](../.x/spec/40-reflection.md#what-can-be-inspected) | None | `comptime` | none | large |
| Tooling API | Go `go/*` (`ast`, `parser`, `types`, `format`, etc.) | Tool: [parser](../syntax/README.md), [checker](../elaborate/README.md), [fmt](../fmt/README.md) | [Revision identity](../.x/spec/40-reflection.md#observations-for-tools) | none | large |
| `build` | Go `go/build` | Library: [typed build files](build/README.md) | `services` (live build) | none | medium |
| `doc` | Go `go/doc` | Library: [static pages](doc/README.md) | `views`, `storage` | caller's | medium |
| `web` | Go `syscall/js` | Library: [Web IDL bindings](web/idl.md) | `foreign`, `closures` | host | large |

### Functional library

See [functional.md](functional.md) and its [feature table](functional.md#modules-and-order-of-work) (`proofs`, `effects`, `eta`, `quotients`). Sorting orders belong in `cmp`.

| Module | Holds | Today | Needs | Effect | Size |
| --- | --- | --- | --- | --- | --- |
| `path` | Equality proofs & chaining | Library: [dependent checker](proof/README.md#proofs-about-paths) | `proofs` | none | small |
| `algebra` | Laws, monoids, groups | Lyren: [monoids/`gather`](algebra.md). Library: [laws](algebra/README.md#operations-with-laws) | `dictionaries`, `proofs` | none | medium |
| `fold` | Single-pass summaries | None | `dictionaries`, `closures` | caller's | small |
| `state`, `reader`, `writer` | State/env/log effect requests | Lyren: [handlers](handlers.md) | `effects` | caller's; alloc (`collect`) | small |
| `focus` | Lenses/prisms/traversals | None | `effects`, `closures` | caller's | medium |
| `parser` | Text/byte parsers | Tool: [Lyren parser](../syntax/README.md) | `failure`, `views`, `closures` | caller's | medium |
| `testing.sample` | Property sampling & shrinking (Go `testing/quick`) | Lyren: [sample](sample.md). Tool: [fuzzer](../fuzz/README.md) | `proofs` (refutation) | none | medium |
| `text.layout` | Width-adaptive documents | Tool: [formatter](../fmt/README.md) | `storage`, `dictionaries` | caller's | medium |
| `bag` | Unordered quotient collections | None | `quotients`, `proofs` | none | medium |

## Out of scope

### Cryptography

The steps of SHA-256 that a processor has are [instructions](../.x/spec/35-abi.md#features-of-the-processor) of `env.std.cpu` for a provider or a program to use, and no digest. The stdlib implements no cipher, signature, key exchange, password hash, or TLS itself; each module is a typed interface passed an audited provider ([Ch. 19](../.x/spec/19-services.md#cryptographic-services), [Ch. 32](../.x/spec/32-toolchain.md#cryptographic-providers)). Needs `services`, `foreign`, `destructors`, `dictionaries`.

| Module | Replaces | Interface operations |
| --- | --- | --- |
| `crypto` | Go `crypto`, `subtle`, `fips140`, `secret`, `cryptotest` | list capabilities, constant-time compare, zeroize key |
| `crypto.digest` | Go `md5`/`sha1`/`sha256`/`sha3`/`sha512`/`hmac` | start, update, finish (optional key) |
| `crypto.seal` | Go `aes`/`cipher`/`des`/`rc4`, `setkey`, `encrypt` | AEAD seal/open with key + nonce |
| `crypto.sign` | Go `dsa`/`ecdsa`/`ed25519`/`elliptic`/`mldsa`/`rsa` | sign, verify |
| `crypto.agree` | Go `ecdh`/`hpke`/`mlkem`/`mlkemtest` | generate key pair, key agreement |
| `crypto.derive` | Go `hkdf`/`pbkdf2`, `crypt` | derive key, hash/verify password |
| `net.tls` | Go `crypto/tls`, `x509`, `pkix` | wrap stream in TLS, inspect verified peer |

Rules: explicit provider argument (missing algorithm -> typed failure, no silent fallback); opaque non-printable keys; legacy algorithms (DES, RC4, DSA, MD5) exposed only if provider offers them (never recommended); tests run upstream provider vectors (scripted fixtures never accepted as entropy). In scope elsewhere: [system entropy](#numbers), [checksums](#checksums-compression-and-archives), [map hashes](#collections-iteration-and-sorting), and PEM/ASN.1 format codecs.

### Other areas

| Left out | Reason | Alternative |
| --- | --- | --- |
| `ndbm.h`, `utmpx.h`, DB drivers, extra image formats | Legacy/niche or fast-moving formats | Packages |
| `wordexp.h` | Shell expansion can execute commands | `text.scan`, `fs.glob` |
| SysV IPC (`sys/ipc.h`, `msg`/`sem`/`shm`, `mqueue.h`) | Machine-global unowned names | `net` local sockets, `process.command` pipes, `mem.map` |
| Go `encoding/gob`, `debug/gosym`, `plan9obj`, `go/version` | Go/Plan 9 toolchain-specific formats | `encoding.json`, `encoding.binary` (or none) |
| Go `runtime/race` | Safe types [forbid data races](../.x/spec/30-execution.md#no-implicit-permission-for-undefined-behavior) | Checker |

## Replaced shapes

None of these C/Go API shapes are added, even as unsafe variants:

| Legacy shape | Problem | Lyren replacement |
| --- | --- | --- |
| `gets`, `strcpy`, `strcat`, `sprintf`; NUL-terminated strings | Buffer overruns; O(n) length/NUL truncation | Owned `string`, bounded writer, length-bearing `str` (C strings only [at C boundary](../.x/spec/36-freestanding.md#one-foreign-contract)) |
| `errno`, `-1`, `NULL`, `EOF`; `malloc`/`realloc`/`free` | Ignorable errors, clobbered `errno`, leaks/UAF | `result`/`option` + `?`; ownership + [explicit storage provider](../.x/spec/43-operations.md#one-interface-explicit-storage) |
| `setjmp.h`, Go `panic`/`recover`; `atexit`/finalizers | Skip cleanup or indeterminate timing | [Typed failure](../.x/spec/21-resources.md#typed-failure-composition), destructors, scope `defer` |
| `setlocale`/`localeconv`; `fenv.h` thread state; `rand`/`srand` | Hidden global/thread state | Explicit format/[rounding mode](../.x/spec/15-numeric.md#floating-semantics)/[seeded generator](../.x/spec/19-services.md#required-operation-contracts) |
| `strtok`, `asctime`, `localtime`, `getpwnam` | Shared static buffers | Return values |
| `printf`/`stdarg.h`; `void *` `qsort`; Go `any`/runtime reflect | Unchecked types | Typed holes, generic orders, dictionaries, [compile-time reflection](../.x/spec/40-reflection.md) |
| `fork`/`pthread_atfork`; `system`/`popen`; signal handlers | Double-close owners; shell injection; async-signal traps | `process.command` (argv list); awaited signal events |
| `setenv`/`putenv`; `select`/`poll`/`aio.h`; detached threads; raw mutex | Cross-thread races; manual tables; lost errors; unlocked data | Pass child env; await in [arbitrated scopes](../.x/spec/29-concurrency.md#scope-arbitration); lock owns data |
| `tmpnam`; raw FDs; `time_t`/`struct tm`; Go GC controls; C bool/op headers | TOCTOU; double-close; conflated time types; no GC; language keywords | Atomic create+open; owned handles; 3 time types; none; `∧`/`∨`/`¬`/`bool`/`never`/prelude |

## Order of work

Steps unlock as bold features land (`base` in progress). Critical path is steps 2–6 (`failure`, `storage`, `views`, `dictionaries`); steps 7/8/9/11 parallelize freely; steps 12 and 16 depend only on their own features.

| Step | Modules | Waits for | Milestone |
| --- | --- | --- | --- |
| 1 | `option` (no callbacks), `cmp` `u32` | **`base`** | Native program imports `option` and prints a value |
| 2 | `result`, single-type `error` | **`parameters`**, **`failure`** (`?`) | Function returns `result u32 u8`, caller propagates |
| 3 | `option`/`result` `map`/`and_then`, `function` | **`closures`** | `option.map` runs natively, invoking callback once |
| 4 | `slice`, fixed/growing `vec`, `mem` reserve/release | **`storage`**, **`views`**, **`integers`**, **`destructors`** | Both [Ch. 43 storage examples](../.x/spec/43-operations.md#collection-storage) run |
| 5 | `bytes`, `text`, `text.utf8`, `text.ascii`, `text.builder` | — | [Ch. 14 text example](../.x/spec/14-data.md#text-operations) runs |
| 6 | `iter`, `cmp`, `default`, `hash`, `error`, `fold`, `focus`, `algebra`, `path` | **`dictionaries`**, **`effects`** (`focus`), **`proofs`** | [Ch. 43 traversal pipeline](../.x/spec/43-operations.md#one-traversal-protocol) collects 8 names |
| 7 | `slice.sort`, `deque`, `heap`, `list`, `map`, `set`, `intern`, `rc` | — | S0 cases pass for two item types per container |
| 8 | `num`, `num.u8`–`i64`, `decimal`, `parse`, `fmt` (ints/texts), `scan`, `lines`, `parser`, `random` | — | Parse and sum numbers from text |
| 9 | `io`, `testing` (`sample`, `bench`), `text.layout`, `checksum`, `encoding` (`binary`/`hex`/`base64`/`pem`/`csv`/`html`/untyped `json`), `net.address`/`url`, `text.pattern`/`table`/`utf16`, `flags` | — | Stdlib tests itself via `testing` |
| 10 | `process`, `fs` (`path`/`glob`/`lock`), `time` (`calendar`/`zone`), `random.entropy`, `uuid`, `log`, `terminal`, `os` (`user`), `process.usage`, `testing.fake` (fs/io) | **`services`** | File copy reporting all errors; rejected on fileless target |
| 11 | `regex`, `text.unicode`/`suffix`, `encoding.xml`/`asn1`/`charset`/`mime`, `net.line`, `compress`, `archive`, `image`, `debug.object`, `doc`, `build` | — | Interoperable ZIP read/write with external tool |
| 12 | `num.f64`, `math`, `num.complex`, `num.big`, float `fmt`/`parse` | **`floats`**, **`exact`** | [Literal vectors](../.x/tests/syntax/literals/vectors.lyr) match at compile and run time |
| 13 | `task`, `thread`, `sync` (`atomic`), `arc`, `process.command`/`signal`, `metrics`, `ptr`, `mem.map` | **`tasks`**, **`pointers`** | Two tasks: one fails, the other cancels and cleans up |
| 14 | `net`, `net.resolve`, `net.http` (`cookie`/`gateway`), `net.rpc`, `database`, HTTP `testing.fake` | — | Server answers external HTTP client |
| 15 | `ffi`, raw `os`, `web`, `crypto.*`, `net.tls`, HTTPS, `net.smtp` | **`foreign`** | System provider passes published digest vectors |
| 16 | `reflect`, typed `encoding.json`, `text.template`, `encoding.html.template`, `fs.embed` | **`comptime`** | Auto-serialize record to JSON |
| 17 | `simd`, `inspect`, tooling API, `ffi.library` | **`lanes`**, Q12 | Lane sum equals scalar sum. A tool preserves source bytes and rejects stale node references. |

### Compiler tools in step 17

Keep [typed quotations](../.x/spec/40-reflection.md#typed-quotations) in
`env.core.syntax`. A transformer obtains declaration views through
`env.core.reflect` with the owner's authority. A running editor uses the
[tooling API](../.x/spec/40-reflection.md#observations-for-tools) to ask
about a particular revision. For example, show a missing expression after
`:=` and preserve the following declaration while the author edits it.
The editor cannot turn that preview into code or a proof.

The [CLI examples](../../tests/cli/transcript.txt) exercise recovery and
checking today. Publishing a versioned API for other tools remains work
for step 17.

### When a module is done

Follow the [standard library workflow](../../.agents/skills/lyren-stdlib/SKILL.md).

1. Publish signatures in [chapter 43](../.x/spec/43-operations.md#publishing-an-operation).
2. Ship a module Lyren programs can import.
3. Cover accepted and rejected inputs. Use two item types for a generic
   operation and keep the S0 suite for comparison until the migration is complete.
4. Verify that the checker, evaluator and native code agree.
5. Update the **Today** cell here.

## Open questions

Assumptions used in the tables until decided:

| # | Question | Spec refs | Assumed / Status |
| --- | --- | --- | --- |
| 1 | Final module paths beyond those named in Ch. 17/20/43 (`default`, `function`, `iter`, `io`, `random`, `slice`, `vec`, `deque`, `map`, `set`, `text`, `mem`, `net`, `sync`, `simd`, `math`, `proof`, `option`, `result`, `num`, `ptr`, `reflect`, `syntax`, plus Ch. 20 `cmp`, `error`, `fmt`, `hash`, `process`, `os`, `task`) | [17](../.x/spec/17-library.md#discovery-and-scope), [20](../.x/spec/20-std-crosswalk.md), [43](../.x/spec/43-operations.md) | Table names |
| 2 | File-path module name (`path` is equality path in `env.core`/`env.std`) | [17](../.x/spec/17-library.md#discovery-and-scope) | `fs.path` |
| 3 | Module owning text operations | [14](../.x/spec/14-data.md#text-operations), [43](../.x/spec/43-operations.md#storage-text-and-services) | Decided ([#4502](https://github.com/lyren-lang/lyren/issues/4502)): `env.std.str` ([remaining](../.x/tests/operations/README.md#text-operations)) |
| 4 | Growing array name (`vector` vs `vec`) | [19](../.x/spec/19-services.md#required-operation-contracts), [43](../.x/spec/43-operations.md#collection-storage), [vecs](../elaborate/vecs.md) | Decided: `vec` everywhere |
| 5 | `map`: hashed vs sorted, and HashDoS resistance without implicit entropy | [43](../.x/spec/43-operations.md#storage-text-and-services) | One `map` with explicit policy |
| 6 | Test root: `env.test` (S0 runner) vs `env.std` (Ch. 19) | [test](../test/README.md), [19](../.x/spec/19-services.md) | [`env.std.testing`](testing.md) in Lyren |
| 7 | Host effect names (checker knows `io`, `fs.read`, `fs.write`, `process`, `clock`, `random`, `sync`) | [21](../.x/spec/21-resources.md#effects-and-handlers) | `fs`, `net`, `clock`, `process`, `thread`, `host` |
| 8 | Blocking vs suspending I/O (`io.read`/`net.accept` omit `async`) | [19](../.x/spec/19-services.md#required-operation-contracts), [28](../.x/spec/28-computation.md#suspension) | One op with reader's effects |
| 9 | Are digests (SHA-256) crypto interface only (Ch. 32 yes except build tools)? | [32](../.x/spec/32-toolchain.md#cryptographic-providers) | Yes, interface only |
| 10 | Default Linux crypto provider (macOS has system; Linux tools link no libc) | [19](../.x/spec/19-services.md#choosing-a-provider), [32](../.x/spec/32-toolchain.md#cryptographic-providers) | Decided ([#11255](https://github.com/lyren-lang/lyren/issues/11255)): there is none. A program selects a provider and its package. Which implementation is reviewed first stays open |
| 11 | Time types, leap-second rules, and bundled vs system tzdata | [19](../.x/spec/19-services.md#capability-checks) | 3 types, system data |
| 12 | Dynamic code loading (`dlopen`) outside freestanding targets | [36](../.x/spec/36-freestanding.md#dynamic-linking-and-plugins) | Before step 17, by a loader in Lyren and without `dlopen` |
| 13 | Signal delivery mechanism | [28](../.x/spec/28-computation.md#suspension), [29](../.x/spec/29-concurrency.md) | Awaited event |
| 14 | Parser and checker results for external tools | [40](../.x/spec/40-reflection.md#observations-for-tools) | Decided. Version the tooling API separately in step 17. |
| 15 | Message catalogs (`libintl.h`, `nl_types.h`, `langinfo.h`, `monetary.h`) | [14](../.x/spec/14-data.md#text-operations) | No module |
| 16 | Which PRNGs `random` ships (Ch. 19 forbids default) | [19](../.x/spec/19-services.md#required-operation-contracts) | Decided ([#11247](https://github.com/lyren-lang/lyren/issues/11247)): SplitMix64, PCG32 and xoshiro256\*\*, each [by its name](random/README.md#which-generators) |
| 17 | `log` contract (checker has `log : string -> () / log`, accepts `str`, no levels/fields) | [checker](../elaborate/fragment.md) | `log` handles that effect |
| 18 | Signature index beyond Rust-trait crosswalk in Ch. 20 | [20](../.x/spec/20-std-crosswalk.md), [43](../.x/spec/43-operations.md#publishing-an-operation) | Ch. 43 incrementally |
| 19 | Program args/streams/exit | [19](../.x/spec/19-services.md#streams-of-a-program), [30](../.x/spec/30-execution.md#program-entry) | Decided: `io` [ops](../.x/spec/28-computation.md#operations) via [`env.std.host`](host.md), `main` returns `exit` |
