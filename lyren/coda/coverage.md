# What the direct compiler covers of the language

[Direct compiler](README.md) · [Storage, failures and instances](programs.md) ·
[Futures, handlers and workers](suspension.md) · [Machine addresses, C and targets](hosts.md)

Do these designs meet the whole specification? No. Each chapter that asks for something at
run time has a row in section 1, but some programs that the language permits are still
refused. Section 2 lists implementation work and links it to the
[decisions](#decided-awaiting-implementation) that specify the missing
behavior. A design alone does not establish support.

| Mark | Means |
| --- | --- |
| Now | [Lowered today](README.md#supported-fragment), at least in part |
| Step | Nothing has to be decided. The [list of steps](#what-can-be-built-now) says what is missing and in which layer |
| Pending | A [decision](#decided-awaiting-implementation) fixes the behavior. Lowering or checking is still missing |

## 1. By chapter

| Chapter | Subject | State |
| --- | --- | --- |
| 02, 04, 06, 07, 16 | Products, clauses, patterns, sums, order of evaluation, calls of `default` | Now. A clause of a constructor can fail |
| [08](../.x/spec/08-recursion.md) | Recursion, delayed fields | Now for recursion. A delayed field is a function without an input. Productivity is the checker's work |
| [27](../.x/spec/27-transport.md) | Transport of owned values | The [checker of programs](../elaborate/propositions.md#not-supported-yet) takes no `transport`, `ua` or `glue`. [`cast h t`](../elaborate/propositions.md#moving-a-value-along-a-proof) leaves `t` alone here. See [reindexing](../.x/spec/27-transport.md#reindexing-a-value). Behind it a map that computes is a call |
| [09](../.x/spec/09-types.md) | `comptime`, constants | Now for the [values](staged.lyr) of `comptime`, and for constants that a program or a library with one thread [fills once](#constants). [Step](#what-can-be-built-now) for a library that several threads call |
| [10](../.x/spec/10-elaboration.md) | Instances, erasure, use at other types | Now for [reachable instances](programs.md#6-instances) and for a function that [works at many types](links.md#functions-that-work-at-many-types) where a call names it. [Type descriptions](programs.md#types-without-an-instance-of-their-own) wait for a program that needs them: none that ends does |
| | A size that is known only at run time | Now for an array in a pair with its size: [a place for the longest one](programs.md#places-of-a-size-that-is-an-input). [Step](#what-can-be-built-now) for an [array of a computed length](../.x/spec/10-elaboration.md#runtime-indices), which the checker does not take |
| [11](../.x/spec/11-levels.md), [13](../.x/spec/13-solver.md), [41](../.x/spec/41-semantics.md), [42](../.x/spec/42-inference.md) | Levels, solver, judgments, inference | Nothing at run time. What they leave are types, evidence and checks that are gone |
| [12](../.x/spec/12-kernel.md) | Paths and transport | Now for proofs, which leave [no words](#erasure-and-evidence). Transport is the row of chapter 27 |
| [20](../.x/spec/20-std-crosswalk.md), [46](../.x/spec/46-library-laws.md) | The library | Library code. It asks for no form of its own. Its laws are tests |
| [40](../.x/spec/40-reflection.md) | Reflection, generated terms | Nothing at run time. They are expanded before |
| [14](../.x/spec/14-data.md) | Texts | Now in part, then [below](#texts). The checker asks for `alloc, fail oom` at a text with holes, and a program can [catch](providers.md#a-request) that `oom` ([#3566](https://github.com/lyren-lang/lyren/issues/3566)) |
| [15](../.x/spec/15-numeric.md) | Integers up to 64 bits | Now |
| | Refined numbers and tuples | Now in a program as the [value below](bare_types.lyr). A library refuses them with `unsupported type`, since a host could give a value that breaks the condition |
| | Floats, wide integers, `nat` and `int` | Now for the four formats of chapter 15, also as `fast` ones, `fma`, integers up to 65,535 bits, and `nat` and `int` in a program: [below](#numbers) |
| | `rational`, `decimal`, rounding | Now for `rational` in a program and for [conversions of floats](float_casts.lyr) in the directions of `T.trunc`, `floor`, `ceil` and `nearest`. Pending for [`decimal`](https://github.com/lyren-lang/lyren/issues/9354) and [other rounding modes](https://github.com/lyren-lang/lyren/issues/9353) |
| [17](../.x/spec/17-library.md), [18](../.x/spec/18-interfaces.md) | Evidence, `dyn` | Now for implicit dictionaries, passed as records of functions, with [direct calls](#erasure-and-evidence) where a call gives a constant. Pending for `dyn` dispatch, [#9318](https://github.com/lyren-lang/lyren/issues/9318) |
| [19](../.x/spec/19-services.md) | Operations of the host | Now in a program for [output, input and files](host.md), and for [times](suspension.md#waits-for-a-time). On Linux also [connections](suspension.md#waits-for-a-connection), [names of hosts](host.md#the-addresses-of-a-name) and [programs](suspension.md#waits-for-a-program). [Step](#what-can-be-built-now) for these three on macOS |
| [21](../.x/spec/21-resources.md) | Ownership, cells, `defer`, counted owners | Now for frame storage, owners, [counted owners](programs.md#counted-owners) in one thread and [`with defer`](../elaborate/cleanups.lyr), whose work may log, give turns and fail in a task. [Child attempts](suspension.md#states-on-one-worker) handle `bool` and `u32` cleanup failures during cancellation. [`mutex` and `rw_lock`](suspension.md#locks) and [typed channels](channels.md) also between threads |
| | `linear` | Now in a program, where a value is what it holds. The checker has seen to its end |
| | `lazy` | Now as a [function](programs.md#6-instances) without an input that runs at most once. An unforced one [drops](programs.md#functions-that-own) what it took |
| | `mem.uninit` | Now for a `mut` local, its fields and its drops, an array and a cell without owners. See [empty_places.lyr](empty_places.lyr) |
| | Bit fields | Now for [reads and writes](#places-without-a-value-bit-fields-and-ref_cell). A local with `mut` may hold a record with a layout |
| | `ref_cell` | Pending for [guard checks](#places-without-a-value-bit-fields-and-ref_cell) |
| | Pinned places, `mem.reserve` | Pending for [raw blocks](programs.md#operations-on-raw-blocks) |
| [22](../.x/spec/22-memory.md) | Atomic access | Now for [atomic operations](../../coda/graph/atomics.md). A cell lies where a `cell` does |
| [23](../.x/spec/23-provenance.md) | Pointers into the own memory | Now for places in flat memory: [an address with the bounds of its origin](pointers.lyr), compared as the chapter says. Records, arrays, options and sums of such parts are read and written [as a whole](pointed_wholes.lyr), and a loan that a call or another name gives [leads to its place](place_loans.lyr), and so does one that an arm of a `match` or a part of a tuple names. [Step](#what-can-be-built-now) for a tuple with a name |
| | Pointers of C | [Step](#what-can-be-built-now): [by copies](hosts.md#3-pointers-of-the-program-and-of-c), so not without a copy |
| | Devices | Pending for [mapped transactions](hosts.md#devices) |
| [24](../.x/spec/24-layout.md) | Sizes, niches, explicit layouts | Now for [layout](programs.md#layout). [Step](#what-can-be-built-now) for [native addresses of 8 bytes](hosts.md#2-addresses-in-memory) |
| [25](../.x/spec/25-placement.md) | Providers, construction in place | Now for [provider scopes](providers.md), boxes and vecs. The [provider protocol](../.x/spec/25-placement.md#providers-in-a-program) still needs [lowering](programs.md#other-providers) |
| [26](../.x/spec/26-destruction.md) | Destructors, partial moves, every exit | Now for drops, also of [cycles](programs.md#drops-without-recursion), and failure unwind, and for the [destructor](programs.md#destructors) of a type that `new` makes, inside of any owner and [in the cycle of a type](programs.md#drops-without-recursion). The destructor of an owner with a name may have other effects than `log` and `alloc`. So may that of one without a name, but not with effects that a handler or the host answers, and not where a function or a future captured the owner |
| [28](../.x/spec/28-computation.md) | Functions, packages, handlers, futures | Now for closures, also ones [that own](programs.md#functions-that-own) what they capture, `attempt`, provider scopes, [handlers](links.md), and futures [without a state](suspension.md#futures-without-a-state) and [with one](suspension.md#states-on-one-worker). A future with a name on the stack of who waits only lends what its body does not use up. A call can also [make a child](suspension.md#states-on-one-worker). Pending for storage in packages, [#9428](https://github.com/lyren-lang/lyren/issues/9428) |
| [29](../.x/spec/29-concurrency.md) | Scopes on one worker | Now for [`join` and `race`](suspension.md#states-on-one-worker), `give_turn`, [scopes](suspension.md#tasks-of-a-scope) and [times](suspension.md#waits-for-a-time) on Linux and macOS, [connections](suspension.md#waits-for-a-connection) and [programs](suspension.md#waits-for-a-program) on Linux, and [replays](suspension.md#replays). Repetition and history are [programs](../../tests/compiler/coda/next/time_programs.txt) |
| | Workers | Now for tasks that compute, stop and wait for a time or a lock, in [programs](suspension.md#6-workers) for Linux x86-64. Pending for ordered output and host requests ([#9277](https://github.com/lyren-lang/lyren/issues/9277)). [Step](#what-can-be-built-now) for [handlers and providers across threads](suspension.md#what-still-stays-with-the-parent) and for other targets |
| [30](../.x/spec/30-execution.md) | Failures, `main` | Now for [printable failures and exit status](README.md). [`stack_full`](recursion.md#what-is-left) awaits [profile 1](../.x/spec/31-cost.md#logical-stack-charges) checks. [Step](#what-can-be-built-now) for `net` beyond [local lines](lines.md) on macOS |
| [31](../.x/spec/31-cost.md) | Bounds that a source states | Pending for [declared bounds](#bounds). Now for the bound of the stack on Linux and macOS |
| [35](../.x/spec/35-abi.md), [36](../.x/spec/36-freestanding.md) | C, WebAssembly, processor features, boards | Now for [World mode](README.md#world-mode), [AVX2 detection](hosts.md#features-of-the-processor), also for a feature that a value names, and [functions of C](c_imports.lyr) with numbers, slices, and [records](c_records.lyr) with the layout of C (results on Apple silicon: at most 16 bytes, or up to four floats of one type). Pending for [callbacks](hosts.md#callbacks) and interrupts ([#10016](https://github.com/lyren-lang/lyren/issues/10016)). [Step](#what-can-be-built-now) for the rest of both chapters |
| [43](../.x/spec/43-operations.md) | Vecs | Now for [buffer requests](programs.md#4-requests), the [tail guard](vec_tails.lyr) of `spare`, which drops what it wrote unless `finish` comes, and `fixed`, whose slots lie in a frame and move along when the vec leaves that frame. A guard runs the destructors of its items too |
| | Elements of size 0 | Now: a buffer of zero bytes with its capacity at the largest index |
| | Iterators | Now for the [stages](programs.md#functions-that-a-call-makes) of `env.std.iter.pull` in a program, also of those [that fail](programs.md#values-that-can-fail). The calls between stages are [direct](#iterators), apart from a test of one word where two functions share a type |
| | Lanes | Now for [groups of 128 bits](hosts.md#lanes) and scalar accesses at the end of a short buffer |
| [45](../.x/spec/45-inspection.md) | From code back to the source, reports | Now for the range of each instruction [in the module](origins.md) before the passes, and beside a program of `lyr build` behind them, on x86-64 Linux with the bytes of its code. [Step](#what-can-be-built-now) for the [rest](#from-code-back-to-the-source) |
| | Measurement | A tool over the finished program. It needs the build identity from the same list and nothing from the lowering |

## 2. What is missing

### What can be built now

Nothing has to be decided for these. Each row is a piece of work with a program that shows
when it is done. Until then such a unit is refused with a name. The rows of the corpus
are in `lyren/.x/tests`.

In the checker, `lsp_check`. Coda follows once the program gets through:

| Step | Shown by |
| --- | --- |
| Take an [array of a computed length](../.x/spec/10-elaboration.md#runtime-indices). Charge its [logical size](../.x/spec/31-cost.md#logical-stack-charges) | None yet |

In Coda, its lowerers and tools:

| Step | Shown by |
| --- | --- |
| `wait` and `wake` in the lowerer for [macOS](../../coda/graph/threads.md), threads in the one for Linux on aarch64 | The worker tests there |
| [Records of C](hosts.md#records-by-value) on Apple silicon that go in registers and do not find all of them, and results above 16 bytes but for up to four floats of one type; records in the exports for C | [`record_without_registers`, `result_in_memory`](../../tests/compiler/coda/next/c_macos_refusals.txt) |
| [Further features](../../coda/graph/features.md#what-is-not-there) of processors, with their tests | None yet |
| For a board: a copy of `data` at the start, the base of flat memory, a status for a failure, and the bound of the stack, which the lowerer only checks at run time | None yet |
| Object files for C with a memory, and a tool that reads [exports with a signature](../../coda/.x/spec/host.md#32-exports-with-a-signature) | None yet |
| The bytes of each [place](#from-code-back-to-the-source) on other targets than `x64_linux`, and a list of the variables, then DWARF, source maps and the views of chapter 45 | None yet |

In `next_coda` and `coda_lower`:

| Step | Shown by |
| --- | --- |
| Constants of a library that several threads of a host call: the word goes to *busy* by `atomic_cas` | None yet |
| A pointer from a loan in a tuple or an option whose name has several uses or which comes from a call, from what one of several functions gives, and from what a function gives that is a value for an input elsewhere | [`ptr_from_tuple_name`, `ptr_from_two_functions`, `ptr_from_kept_function`](../../tests/compiler/coda/next/program_refusals.txt) |
| Pointers that C gives, and accesses through them [by copies](hosts.md#3-pointers-of-the-program-and-of-c), since a pointer has an offset of flat memory so far. Pointers to an array of a foreign function, which the checker does not know yet, and calls that name [`!memory`](../../coda/graph/imports.md#what-a-module-promises) | [`pointer_of_c`](../../tests/compiler/coda/next/c_refusals.txt) |
| [Addresses of 8 bytes](hosts.md#2-addresses-in-memory) in a unit that can see them | None yet |
| Sockets, names and programs, and files with `async`, on macOS | `net_on_macos`, `reads_and_runs_macos` |
| Tasks under a handler or a provider of their scope on [other workers](suspension.md#what-still-stays-with-the-parent) | None yet |
| A header in front of a block with a provider of the program, kept outside of the request ([#3598](https://github.com/lyren-lang/lyren/issues/3598)), for [program providers](../.x/spec/25-placement.md#providers-in-a-program) | None yet |

The single forms that are not built stand [at the end](#what-a-program-is-still-refused-for).

[Partial moves](programs.md#9-order-of-work) use the tree and the marks
in `M`. There is no separate ownership input from `lsp_settle`.
[Loop bounds](#bounds) travel with the contract that uses them
([#8665](https://github.com/lyren-lang/lyren/issues/8665)).

### Decided, awaiting implementation

See the [decision and case index](../.x/spec/39-open.md#implementation-questions).

| Subject | Next step | Issue |
| --- | --- | --- |
| Device registers | Implement [mapped loads and stores](hosts.md#devices) and check the [transaction cases](../../coda/.x/tests/extensions.md) | [#3537](https://github.com/lyren-lang/lyren/issues/3537) |
| Bounds that a source states, chapter 31 | Validate the declared resource bound | [#9355](https://github.com/lyren-lang/lyren/issues/9355) |
| `transport`, `ua` and `glue` in a program | Keep computing maps explicit. Checked integer reindexing already leaves no code | [#10255](https://github.com/lyren-lang/lyren/issues/10255) |
| Conversions to `float 16` and to `float 128` | Handle destination widths symmetrically | [#9352](https://github.com/lyren-lang/lyren/issues/9352) |
| Rounding with a mode that the source names | Lower each rounding mode and flags | [#9353](https://github.com/lyren-lang/lyren/issues/9353) |
| `decimal p s` | Keep arithmetic exact until an explicit rounding operation | [#9354](https://github.com/lyren-lang/lyren/issues/9354) |
| `mem.reserve`, pinned places | Check layouts and carry the original release duty | [#9317](https://github.com/lyren-lang/lyren/issues/9317) |
| `ref_cell` | Check guard lifetimes and report conflicts | [#9316](https://github.com/lyren-lang/lyren/issues/9316) |
| `dyn` | Lower dictionary calls on handles | [#9318](https://github.com/lyren-lang/lyren/issues/9318) |
| Packages with their storage | Keep the chosen storage on packaging | [#9428](https://github.com/lyren-lang/lyren/issues/9428) |
| Owners that a handler wants back from a cancelled clause | Restore only a whole owner | [#9674](https://github.com/lyren-lang/lyren/issues/9674) |
| The rest of [channels](channels.md) | Implement the typed channel operations | [#9541](https://github.com/lyren-lang/lyren/issues/9541) |
| Tasks on workers that log or ask the host | Publish ordered output and terminal reports | [#9277](https://github.com/lyren-lang/lyren/issues/9277) |
| Providers of a program | Dispatch the original provider dictionary on release | [#10015](https://github.com/lyren-lang/lyren/issues/10015) |
| A recursion without a bound, memory for work behind `k`, a place of run-time size | Carry logical charges and catchable refusal through lowering | [#10014](https://github.com/lyren-lang/lyren/issues/10014) |
| A callback from C, handlers of interrupts | Add [`addr_of`](../../coda/.x/spec/host.md#32-exports-with-a-signature) to Coda and let the lowerers take `"all"` | [#10016](https://github.com/lyren-lang/lyren/issues/10016) |
| Two libraries in one memory. Until then each has its own, and they meet at exports | Let `coda_link` join the exports of several roots of [one build](../.x/spec/32-toolchain.md#linking-several-roots) | [#10256](https://github.com/lyren-lang/lyren/issues/10256) |
| A raw pointer that C gives | Read [`extent`](../.x/spec/35-abi.md#raw-pointer-results) and check each derivation by it | [#10270](https://github.com/lyren-lang/lyren/issues/10270) |
| Live tasks through calls | Infer the two counts of [task slots](../.x/spec/29-concurrency.md#task-slots) and compare them at each call | [#10249](https://github.com/lyren-lang/lyren/issues/10249) |

### Memory above 4 GiB

A program has one flat memory, and the memory that its build states decides the width of
an address. Up to 4 GiB (`--memory 4096`) a pointer has four bytes, as today. Above that
it has eight, and the module gets [wide addresses](../../coda/.x/spec/host.md#11a-wide-addresses).
There is no second option to choose, and no second kind of memory.

- **The source is the same.** `vec`, `string`, `slice`, `box`, `ref`, `mut` and types of
  a program work in both. An index and a length stay `u32`, and the distance in bytes is
  computed in 64 bits. So one vec holds up to 4,294,967,295 elements of any size, and
  the total has no such limit. A longer file is read in pieces or lines, and a text that
  would pass the limit is `oom`.
- **The layout differs in pointers alone.** `layout` of a type with a pointer depends on
  the build, like its alignment on a target, and a proof about its size has to name it.
- **Small programs keep what they have.** Four-byte pointers and accesses without a check
  stay the default. A build without wide addresses must not change by one byte.
- **The module has the memory that was asked for**, also if it uses less. The pages decide
  the width for the verifier, so a program without a heap cannot state fewer.
- **Records of the run time** have words as wide as an address: those of tasks and scopes
  ([scopes.lyr](scopes.lyr)), of handlers ([links.lyr](links.lyr)), and the header of the
  heap. Each offset doubles, see `wide_word` in [wide.lyr](wide.lyr). Frames lie below
  4 GiB, as [`room`](../../coda/.x/spec/host.md) is an i32. So the tables of
  [net_waits.lyr](net_waits.lyr) keep four bytes for their addresses.
- **Refused:** a component, a WASI command and a target with 32 bits that state more than
  4 GiB. The build says so before it compiles, with the limit in the message. Two parts of
  a program are refused at their place with `unsupported memory`: `find_host`, whose
  [search](names_code.lyr) has words of 32 bits, and a function with a
  [place](place_inputs.lyr) for an input where its type wants the value.

Built across all stages ([#10572](https://github.com/lyren-lang/lyren/issues/10572)):
Coda text, Wire v2, verifier, interpreter, optimizer, x86-64 and aarch64 native lowerers,
`next_coda` 8-byte pointers, CLI `--memory` up to 65,536 MiB, and WebAssembly core module
`memory64`. On Linux x86-64, AWFY `--memory 8192` wide vs default narrow measured +1.3%
on `json`, +12.9% on `cd`, and +13.5% on `havlak` (0% RSS overhead; narrow builds remain
bit-identical), while a single 4.8 GiB `vec u64` ran in 1.69 s under `--memory 16384`.

Room for text is decided and built: `oom` for a full text space on both paths
([#3566](https://github.com/lyren-lang/lyren/issues/3566)). A text from the host and the
digits that `debug` prints still end the program with status 3 ([data.md](data.md)).

These are refused by the designs themselves:

| Program | Why | What does it instead |
| --- | --- | --- |
| An [escaping closure][own] that holds its own kind | No fixed size | [Package][pkg] |
| A place in a state whose size is [found while it runs](programs.md#places-of-a-size-that-is-an-input) | The state would grow after somebody has its address | A vec |
| A cleanup whose need of room does not follow from its value | It could be refused in the middle | A bound in the type |
| A pointer that is [computed without a known origin](hosts.md#3-pointers-of-the-program-and-of-c) | Its bounds are not known | A loan or a mapping as the origin |

These proposed lowerings have a cost that later work could reduce:

| Subject | Proposed lowering | What would be better |
| --- | --- | --- |
| Memory of C | A system call or a copy for each access | `ptr` in owned memory (F2) |
| An index that was proved | A comparison whose other edge is `trap` | Certificates (gap 4) |
| A program with more than 4 GiB | A request that does not fit is `oom` | [Wide addresses](#memory-above-4-gib) |
| A function out of many | A `switch` | References in memory (gap 2) |

Owned memory (step P3) is therefore a matter of speed and of checks by the verifier, and
no condition for the language. It can take over one type after the other, by the type
alone.

## 3. Subjects without a text of their own

### Numbers

| Type | Lowering |
| --- | --- |
| `f32`, `f64` | The [floats of Coda](../../coda/graph/floats.md), one operation for one. A [conversion to an integer](float_casts.lyr) is compared first and is a failure outside of the range |
| `f16` | [Now](half_floats.lyr) for the operators, comparisons and places that the checker takes. Computed in `f32` and rounded to 16 bits after each `+`, `-`, `*`, `/` and square root. 24 bits are enough for that to be the same as rounding once. Not so for `fma`, and not for a conversion from `f64` or a wide integer, which works on the bits directly |
| `f128`, `fma` | [Now](quads.lyr) for operators, comparisons and [conversions](quad_casts.lyr) from `f128`. Its [texts](float_text.lyr) take a workspace of 34,800 bytes in the frame. A value is two words. [One function](quad_rt.lyr) computes `x * y + z` for every format, with a product of 256 bits, and rounds once. Sums and products of `f128` are cases of it. A division takes one bit of the quotient in each of 128 turns |
| Integers of 65 to 65,535 bits | [Now](README.md#supported-fragment). Words of 64 bits, the lowest first. Up to 16 words are values, and more are a place in the frame. Products use halves, since Coda has no high half for 64 bits |
| `nat`, `int` | [Now in a program](README.md#supported-fragment), also for [`div`, `mod`, `quot` and `rem`](exact_divide.lyr). One word for a small number, else the address of a block with length and digits. The digits never change |

A use of a `nat` that reads borrows the digits, and the last use takes them. A second
owner, as for both parts of `(x, x)`, needs checked bounds that give each copy a fixed
inline form, see [chapter 15](../.x/spec/15-numeric.md#ownership-of-digits), decided in
[#3597](https://github.com/lyren-lang/lyren/issues/3597). Without them the value
moves. So the lowering counts no owners of digits. Only `nat.copy`, `int.copy` and a
second owner of more than 60 bits [copy them](exact_convert.lyr). The first two ask the
provider in place. A number of a known range has no request, so its block comes from the
heap and charges [no provider](exact_ints.lyr) (`exact_no_request`).

| Type or operation | Lowering |
| --- | --- |
| `rational` | [Now in a program](README.md#supported-fragment). Two exact integers without a common divisor, the lower one positive, computed as `int` with its requests |
| `decimal p s` | An integer that holds p digits. The scale is in the type. A product is computed at double width and rounded once |
| A rounding that the source names | Library code on the bits of the exact result. Coda rounds to the nearest only |
| An operation that reports flags | The same code compares the exact and the rounded result. No register of the processor is read |
| Contraction in the fast profile | Now: none is done, which the profile permits. A `fast` type of every format has the words and the operations of the strict one, and the list of decisions is empty |

### Erasure and evidence

- What is used 0 times is no input, no capture and no field. Its argument is still
  evaluated if it has effects.
- Now: a proof that a call gives, as `{h := refl}`, a witness or a [lemma](../elaborate/propositions.md#lemmas),
  is gone. `decide p` is the `bool` of `p`, and the arms `yes h` and `no k` switch on it.
- Evidence that is known at the use is part of the key, and its methods are direct calls.
  Now for a constant that is a record of functions without captures and of values that
  take no work, see [evidence.lyr](evidence.lyr). The function names the constant itself,
  and `optimize` drops the input. This also holds where a function hands its own input on,
  for a field of such a record, and for a record that the function of the call makes, if
  its functions name no local and no letter from outside. A record that captures, that a
  lambda takes along or that a branch chooses is an input as before. So is each one that
  is new behind 256 instances.
- With typed function references, a saturated call to a single-clause function
  can also fix a named, pure, monomorphic callback. Its declaration identifies
  the instance even through forwarding and recursion, under the same limit as
  dictionaries. An overload, closure or run-time choice keeps the ordinary
  calling convention. See [the recursive example](../../tests/compiler/coda/next/callback_programs.txt).
- Evidence that comes as a value is a record of functions, in the tagged form.
- Coda does not yet lower [`dyn` packages](programs.md#6-instances). A call costs
  [one load and one indirect call](../.x/spec/56-dynamic-dispatch.md#cost) unless
  the compiler knows the type and calls directly.

### Constants

A constant is evaluated [once, before whoever uses it](../.x/spec/18-interfaces.md#loading-and-coherence).
A constant is pure and ends, so a program cannot see when that happens, only what it costs.
Now the first loan of a constant in memory [keeps what it made](constants.lyr), an array
as well as a record or a tuple that has one, and so does that of a joined text in a program.
The first use of a number, or of an option, result, tuple or record of numbers, whose value
[takes a recursion](costly_constants.lyr) keeps it too. In a program this also holds between
[threads](shared_places.lyr). Any other use evaluates the constant again, which takes no
recursion.

Only values without an identity can be constants: numbers, texts, arrays, functions, and records, tuples and options of those, such as
a dictionary. So can `bytes "…"`, alone or as a part, if the constant has only literals and
constructors. The bytes that a call hands out could lie in the frame of the constant. A function that captures, as `adds 2`, is
[made where it is named](programs.md#functions-that-a-call-makes).

A constant for every type, as `let empty : option a := none`, has an
[instance](selected.lyr) for each type that a use gives it, without inputs. Such an instance
has no place in memory, so a loan of one that does not fit into words is refused.

- If the build can evaluate it, as it does for `comptime`, its bytes are `data` or a literal.
  An address in it that has 8 bytes [gets the base](hosts.md#2-addresses-in-memory) at the start.
- Any other has a place in flat memory, which its first use fills. So one that nobody
  comes to costs nothing, and one that needs another fills that first. Nothing drops them
  at the end, as in the [evaluator](../interpret/ownership.md).
- Now a library does the same on one thread. Its calls [must not
  overlap](hosts.md#exports), since they share their frames, so none meets a place that
  another one still fills. Once several threads of a host may call, the word has to go from
  *empty* to *busy* by `atomic_cas` and then to *full*, as it does between the workers of a
  program, and a second caller waits. That is a [step](#what-can-be-built-now).

### Texts

- A literal is `data` and is never given back. `str` and `bytes` are an address and a
  length, as a slice is, so a part of a text is one too.
- A `string` is a vec of bytes, and `string.view` lends what it holds.

### Iterators

Today the state of a stage and the function that it captures lie in the frame that
[calls its maker](programs.md#functions-that-a-call-makes), so a pipeline asks for no block
and `fold` over it is one loop. Each pull goes through the dispatcher of its function type.
Each stage has a type of its own, so its dispatcher has one arm unless two sources share
the type, and `optimize` leaves direct calls. Small stages end up in the body of the loop.

`from`, `map` and `fold` over 100 million numbers became one loop without a call on x86-64
Linux. With a function of another type in each place it took 0.10 s, as the loop written by
hand did. With `x * 3` and `x ^ 5` in two stages of `u32 -> u32` it took 0.20 s. There a
function is a word that tells which of the two it is, and each turn loads and tests it.
A callee that [can fail](known_callees.lyr) is part of the key of an instance and has no
such word, but it passes its environment alone, so other functions need that form first.

The state of a stage has three times the type of the one before it, but only a few more
records. A walk over a type keeps [what it found out](type_facts.lyr) with each record, so
a stage costs coda_lower a few milliseconds and about 500 bytes of code.
[`longest_chain`](../../tests/compiler/coda/next/iterator_programs.txt) has 24 stages. The
checker takes one more and then gives `limit depth`.

An `iter a` is a state with a function that pulls. The design makes each known function
part of the key, also where two share a type, and keeps the state as a product in the
frame. One whose stages are not known is a tagged sum, or a package
if the source supplies the storage.

### Operations of the host

An operation without `async` is an import: a [system call](../../coda/.x/spec/host.md#3-imports-and-exports)
on Linux, a function of `libSystem` on macOS, one of WASI there. The number of an error is
turned into the answer that [the library](../elaborate/host.md) promises, so nothing traps.
Arguments come from the services of the start code. If a [link](suspension.md#links)
answers the operation, that is called instead.

### Places without a value, bit fields and `ref_cell`

- `let slot : t := mut mem.uninit` is a place in the frame, and every field of it is in the
  state *moved out*. The first write makes an [entry](programs.md#who-owns) and drops
  nothing. Where two paths meet and only one wrote, a word says so. An exit drops the
  fields that are live, and no destructor of the whole runs before all are there. The
  drops go from the last field to the first, while the place ends its fields in the
  reverse of the order in which they came. So where more than one of them reaches a
  destructor, they have to come in the order of the record, and only the field that
  completes it may come later. Any other order is refused with `unsupported memory`.
- A match, a block or an unsafe scope that lends a place gives its address: each end is
  lowered as a place, and the ends join in one word ([lent_ends.lyr](lent_ends.lyr)).
- A pattern over an element or a field behind a loan that owns something leaves the part
  there. Each name gets a copy with its own arrays ([lent_elements.lyr](lent_elements.lyr)).
  That goes for an array behind a box and in a case, too. A name for an owner or a cell
  is refused with `unsupported memory`.
- A name such as `(x : mut t)` in a pattern stands for its place in the subject, also
  behind a `box`. The subject is a loan by name, or `mut` of a name or of a field on a
  path from one, as in `match mut o.a with`.
- A letter for `mut t` stands for `ref (mut t)`, the loan as a value of one word
  ([lent_letters.lyr](lent_letters.lyr)). A function with `mut t` in its own type takes and
  gives the same word, so it can go to such a letter.
- An exclusive loan of an array or a vec can be a part of a tuple or an option. One of a
  word, and a part that names the array and no loan of it, does not pass the checker yet.
- A bit field has a word that holds it, a shift and a width. A read is a shift and a mask.
  A write reads the word, puts the bits in and stores it, so the neighbors keep theirs. It
  has no address, and a loan of it is refused. In a register of a device the declared
  contract says whether such a write may read.
- `ref_cell a` is a word and the contents. The word counts shared guards, or is −1 for an
  exclusive one. A borrow that conflicts is an answer and no trap, and so is a count that
  would not fit. A guard is a value with a destructor that sets the word back.

### Bounds

[Chapter 31](../.x/spec/31-cost.md#composition) counts even failed attempts
and hidden calls. Check the source contract at specialization, then inspect
all paths from `main` and every export before `optimize`, including cleanup.
Inlining can hide a call to the allocator. Validate the physical bounds again
[after lowering and linking](../.x/spec/31-cost.md#validation-and-display).
A pass must preserve the guarantee even when it changes the calls.
The checker passes the bound of a loop on together with the contract that
needs it. Without a contract `next_coda` asks for no count.

| Quantity | How it is counted |
| --- | --- |
| Allocation attempts | Count each provider request, including arena suballocation, and every internal dynamic reservation without a provider. Record successes separately |
| [`no_alloc`](../.x/spec/36-freestanding.md#capability-ladder) | Reject any reachable dynamic reservation or unknown requirement. Fixed local and static storage are allowed. A provider count of zero is insufficient |
| Bytes asked for | Include the layout, header and rounding of each request or internal reservation |
| Live bytes | Two numbers for each function, as chapter 31 composes them: the high water, and what is left at each exit. A block that a result hands out counts for the caller |
| What is left at an exit | The entries that go out with the result or into a longer lived place. Counted owners in a cycle make it unknown |
| Work, stops | The longest way in units of Coda, and the number of points. One poll counts its own stack, and the state counts for whoever holds it |
| Peak of the stack | On Linux the lowerer knows its [bound](../../coda/machine/README.md#the-bound-of-the-stack) and has to report it. The room, and the region for places of run-time size, are added. For a board the machine stack and the frames of `main` and of each priority are added, with what the processor saves itself and one fault |
| Bytes of the program | The finished file, by parts and by the root that needs them |

- A [handler](suspension.md#two-checks-for-resumption) whose clause ends with
  `k` can use a fixed frame link. A reachable `LATER` that saves work in
  a fresh block defeats `no_alloc`, even if the provider count stays zero.
  Count the block until the work runs or the handler discards it.
- A bound can be a formula over the inputs, as `requests <= n`. The sum is then a formula
  too, and is compared for all values, as an index is.
- The state of a loop is passed by value, owners and loans included. A state with a cell, an
  array or a vec has a room around the loop, and [each turn moves its own](iterations.lyr)
  into it. A function that a turn makes for the next one has its captures in a place around
  the loop, which each turn writes again. One that holds the function of the state before it
  would grow with each turn and is unsupported.
- The number of turns of a loop is not visible here. [Step 0](programs.md#9-order-of-work)
  hands over those that the proof used. A loop without one makes the quantity unknown.
- An import counts as unknown for each quantity that its reviewed contract does not name.
  `malloc` is thus no way around `no_alloc`.
- Unknown never meets a bound. The build ends then, with the place of the contract.

The filter writes these numbers into a list beside the module, with what it assumed. The
[cost views](../.x/spec/31-cost.md#validation-and-display) and `^?` read that list.

### From code back to the source

A list beside the module has the ranges of source text for each *place*: a function, a block,
and in it an instruction or the ending. A store, a `check`, a call without a result and a
jump have no value, but `cell := x` still needs its range. The list is no part of the
module, so the code is the same with and without it. [origins.md](origins.md) has what
`coda_finish` writes now.

- One place can have several ranges: the macro or the function that has its text, and each
  use that led there. An instance still has to name its types. A segment of a
  [state](suspension.md#3-the-state-of-a-computation) names its function and its point, so
  a debugger can show the chain of awaits apart from the stack.
- A second list has the variables: from which place to which one a value or a place in the
  frame holds one, or which part of it. Where nothing holds it, it is not available.
- A pass of `optimize` moves and removes places. Each one has to give a list from old to new
  ones, and the lists are applied one after the other. A place that is gone has no
  range, and is reported as such. [An optimizer](../../coda/graph/origins.md) writes such a
  list for each request, and `lyr build --origins` [applies them](origins.md#beside-a-program).
- The lowerer adds which bytes of the code belong to which place. That for `x64_linux`
  [does so](../../coda/targets/origins.md), and the others not yet. It already
  [prints](../../coda/machine/README.md#print-the-spots) where a value lives.
- From these lists a tool writes DWARF, a source map, or the views of
  [chapter 45](../.x/spec/45-inspection.md). Each list names the build by a hash of the
  finished file. The addresses are relative to its start, and for WebAssembly to its code.

| View | From |
| --- | --- |
| `size` | The finished file, and which root reaches a function |
| `layout` | The [layouts](programs.md#layout) that the filter used, with the form of addresses |
| `cost` | The list of [bounds](#bounds) |
| `asm`, `ir` | The bytes, the module before and behind each pass, and the lists above |
| `optimization` | Map the existing [pass reports](../../coda/graph/README.md#optimize-a-module) and refusals back to source ranges |
| `build` | The keys of instances and lowered functions that were used again |

### What a program is still refused for

These programs pass the checker and get a refusal here. The first table has what should
stay refused as long as the chapter reads as it does.

| Refused on purpose | Chapter |
| --- | --- |
| A `main` with an input, or one that gives a function, a cell or a provider, also inside of another value (`cell_entry`, `name_passed`, `stored_shown`, `feature_default`), and a file whose `main` is a type or that has none. The host has nothing to give it and no way to show it | [30](../.x/spec/30-execution.md) |
| A second use of a `nat` or an `int` without checked bounds. The first one took the digits ([#3597](https://github.com/lyren-lang/lyren/issues/3597)) | [15](../.x/spec/15-numeric.md#ownership-of-digits) |
| A pointer to a place that has ended, and one to a register (`ptr_child_moved`, `ptr_register`) | [23](../.x/spec/23-provenance.md), [36](../.x/spec/36-freestanding.md) |
| A write of a function through a pointer. What it captured may end before the place | [23](../.x/spec/23-provenance.md) |
| More than a table holds: 512 instances of a function (`generic_many`), a type that triples at each call (`partial_grown_twin`), 65 nested boxes (`box_levels`), the steps of a text or a record (`text_full`, `text_count`, `record_many_parts_twin`), the depth of nested records (`depth_records`), a layout above 2^30 bytes (`layout_option_overflow`) | None. The limits are ours |

The second table has what is only not built. No chapter speaks against it.

| Not built | Example |
| --- | --- |
| A function that leaves the frame of its maker, [with a function in its environment](programs.md#functions-that-a-call-makes), with more than 512 bytes or with a loan of a place in that frame | [`left_inside`, `left_too_large`, `left_with_a_loan`](../../tests/compiler/coda/next/program_refusals.txt) |
| A function value that goes through a generic `same : a -> a` in the recursion that makes it. Without the recursion, or with the type written out, it runs | `closure_same` |
| An `async` function that calls itself in a future with a name, so its state would hold itself ([#10069](https://github.com/lyren-lang/lyren/issues/10069)). The checker rejects the call without a name | [`task_recursion`](../../tests/compiler/coda/next/program_refusals.txt) |
| A letter that hides a failure of a function behind another letter. A value of the letter's type is called without a column for that failure, so it would be lost. To take it, the lowering has to show that each function that reaches the letter has the same failures in its row, and that each call of it, also in another instance, asks for exactly these | `letter_hides_failure_composed_twin`, `letter_input_hides_failure_twin` |
| A function as a value whose input is a function at all types. An instance knows one type of each input, and the maker of the value does not know which types its body asks for | `type_above_its_place_twin` |
| A `spawn` in a turn of a loop whose task gets a name, if the turn may leave it behind. Each turn that goes on has to await it first, and not in an arm or behind a handler of its own. The next turn uses its place again | [`scope_task_kept_by_turn`, `scope_task_kept_by_arm`, `scope_task_kept_by_failure`, `scope_task_of_inner_turn`](../../tests/compiler/coda/next/program_refusals.txt) |
| A vec whose elements have one value only but a word each. The evaluator does not run it either | `vec_sole` |
| A cleanup of a cancelled child that fails with an owner of more than 64 bytes, or with one that has other parts than `bool` and `u32` | None yet |
| An owner with a destructor and without a name, if its loan goes on and something runs before it that is no name, literal, [call with a known result](../elaborate/owned_paths.md#an-owner-that-a-call-borrows) or sum of these, as in `same 5 + look (view (file 3))` for a `same : a -> a`. So is one whose loan goes into a named region or a type of the program. The checker has no plan for its end | None yet |
| A `join` or a `race` with tasks that a function or a value gets. One that has a name or a `match` around it [runs](suspension.md#tasks-of-a-scope) if each use awaits it, or each one is a child of a group | None yet |
| A closure that composes functions with functions as inputs, as the function value it gives [holds another one](moved_envs.lyr) | `MEM.OWN.053`, [`composed_over_functions`](../../tests/compiler/coda/next/program_refusals.txt) |
| A function at all types that gives a provider, one that takes a loan beside it, and one that gives it as a future and takes an owner. Any other call [runs in its own place](providers.md#functions-that-give-a-provider) | [`provider_of_a_future_beside_an_owner`](../../tests/compiler/coda/next/program_refusals.txt) |
| Returning a [whole owner][cc] beyond [one box][box] | [`EFF.HANDLE.950`][owners] |
| A place that starts at a multiple of 2^30, which no frame has | [`layout_frame_offset_wrap`](../../tests/compiler/coda/next/refusals.txt) |
| `bytes` in a constant that a call gives, and a loan of a constant for every type that does not fit into words | [`constant_cut`, `open_constant_lent`](../../tests/compiler/coda/next/program_refusals.txt) |
| A `spawn` in a turn that may go on without its result. The scope needs [room for each turn](suspension.md#9-what-stays-open) ([#3582](https://github.com/lyren-lang/lyren/issues/3582)). In an arm without `next` it runs | `MEM.BORROW.427`, `scope_repeated_spawn`, [`scope_spawn_around_last_turn`, `scope_spawn_before_next`](../../tests/compiler/coda/next/program_refusals.txt) |
| A function at all types in a tuple, in another function without a name, or as a local name that calls take at two types | `INF.RANK.018`, `INF.RANK.042`, `INF.NAME.040` |
| A generic function that gives a partial call behind a failure, such as `f (g x)` where `f x y` takes two inputs and `g` can fail | [`fail_before_kept_call`](../../tests/compiler/coda/next/program_refusals.txt) |
| A call of a generic function that gives one with a letter in its row, such as `let h := same again`, in a program whose function values can fail | None yet |
| An operation of the host that the program declares itself, and `oom` as the name of a declared function | `EFF.HOST.014` to `029`, `EFF.JOIN.058` |
| The name of a scalar as an input, clauses that a pipe fills, a decimal constant without a type at `float 16` and `float 128` | `TYP.ARITH.066`, `TYP.CLAUSE.351`, `RUN.NUM.684` |
| A pair whose array has a length `m * n` of two unknown numbers or needs a count inside a box made earlier | `sized_boxed_before` |
| For `next_coda` without the word that lets a [recursion run](depth.md) unchecked, which the driver adds on a second try: a recursion whose measure goes both ways, stays in a frame or is another input, or whose frames take more than 1 MiB, and a record that lends a slice of a local array to a last call | `depth_both_ways`, `depth_kept_measure`, `depth_other_number`, `depth_too_wide`, `record_lends_a_local` |
| A function that outlives a block whose values it lends, in a program with a destructor, a guard or a channel. Without one the values [last longer](programs.md#functions-that-outlive-a-block) | None yet |
| A sum of decimals with a name that is used at another format | `ratio_named_sum` |
| [Type descriptions](programs.md#types-without-an-instance-of-their-own) for a recursion whose types grow at each turn. No program that ends needs them | `ends_at_larger_type`, which `lyr check` rejects, and `lacking_end`, a sum whose constructor holds it at a larger type |
| Pointers to boxes and sums that hold themselves. The evaluator does not run these either, so nothing says yet what they give | `ptr_box`, `lent_written` |

## 4. How this list was made

Six readers compared the original designs with the chapters. Two reviewed
a revision and found 29 further problems. The author reported models of
[drops without recursion](programs.md#drops-without-recursion) and both ends
of the region for [places of run-time size](programs.md#places-of-a-size-that-is-an-input).
Those models are outside this checkout.

Hand-written modules exercised [frames](programs.md#calls), the lower end of
the region, the [argument swap](programs.md#replaying-the-swap) and [machine
addresses and records of C](hosts.md). The [resumption examples](suspension.md#two-checks-for-resumption)
check the evaluator's values. The proposed lowering and its resource checks
still need tests as each step lands.

[own]: programs.md#functions-as-values
[pkg]: ../.x/spec/56-dynamic-dispatch.md#functions
[cc]: ../.x/spec/28-computation.md#cancelled-clauses
[box]: links.md#requests-that-wait
[owners]: ../.x/tests/effects/handlers/cancelled_owners.lyr
