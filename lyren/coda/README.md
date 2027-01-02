# Checked Lyren terms in Coda

`next_coda` lowers a checked Lyren module directly to [Coda](../../coda/graph/README.md) [Wire v2](../../coda/graph/wire.md) without S0 or B0. Like [`next_module`](../modules/README.md), it reads request `M` from [`lsp_check`](../elaborate/README.md) followed by the tree image from `lsp_parse` (`I`, or `J` for [JSPI](../build/web/jspi.md#coda)), after `lsp_settle` settles type, coverage, and proof checks. For `comptime` units, the native driver passes `M` marks plus the [valued tree](../interpret/stages.md) from `next_run` request `K` (original group keeps its mark, appended value has none). [staged.lyr](staged.lyr) gives every node of the value its type and meaning before anything else reads the tree: numbers, texts, bytes, tuples, records, arrays, options, sums, functions with what they hold, and calls with inputs to come. A value with a part that it does not know refuses with `unsupported expression`.

```bash
printf I | cat - module.lyr > request && lsp_parse < request > tree
printf M | cat - tree > request && lsp_check < request > marked
printf C | cat - marked tree > request && lsp_settle < request # accepted
cat marked tree | next_coda | coda_lower | coda_close | coda_finish > module.cw
printf P | cat - marked tree | next_coda | coda_lower | coda_close | coda_finish > program.cw
printf PJ | cat - marked tree | next_coda | coda_lower | coda_command | coda_close | coda_finish > command.cw
coda_dis < module.cw
```

Four stages pass [private tables](state.lyr) down the pipe.

1. [`next_coda`](main.lyr) reads the request and plans declarations. In World mode
   it forwards the first 65,536 bytes of the trailing WIT.
2. [The lowerer](lower_main.lyr) plans arenas and analyzes function references once,
   before any retry. It selects entry points, including world roots from the WIT.
   It lowers reachable functions and builds their closure dispatchers once every
   lambda is known. Both use [the same representation](kept_functions.lyr).
   [The driver](../cli/coda_steps.lyr) runs one of two builds of this stage.
   A leading byte of 2 selects [`coda_command`](lower.commands.lyr) for WASI commands
   that wait in the caller. Byte 1 selects [`coda_lower`](lower.targets.lyr) for
   everything else, including commands that wait [in rounds](command.md#rounds).
   A shell can pipe both in that order. Each passes the other build's tag and
   payload through unchanged. Both write tag 1 after lowering.
3. [`coda_close`](close.lyr) restores the functions, cuts those that can stop and adds
   the drops and the program entry.
4. [`coda_finish`](finish.lyr) adds runtime helpers and writes the module.

A refusal passes through later filters, which also exit with 1. These pages use
`next_coda` for the whole pipe. Each build has [its own C0 limits](#room-for-next_coda).

`//coda/graph:coda_dis` disassembles Wire v2 to [text](../../coda/graph/dis.md).

The letter `X` alone gives the tree back with [the code of each splice in its
place](splices/README.md), which the driver does first.

The letter `S` in front of a request asks for the [source ranges](origins.md) of its
instructions instead of the module.

With leading `'P'` (Program mode), `next_coda` requires a root `main : () -> T`, renames user `main` internally, and exports only `"main"` (`() -> ()`):

* Printable value: writes `value <result>\n` to stdout via `write` and decimal helpers matching `lyr exec` (arrays print in a loop with caller-supplied room in results or failures).
* [Exit](../.x/spec/30-execution.md#program-entry): calls F0 `rt_exit` (`start exit`) with `0` (`success`) or `u8` status (`failure code`), without printing or requesting `"memory"`.
* Catchable failures (`zero_divisor`, `invalid_shift`, `bounds`, `out_of_range`, `oom`, printable user failures): writes `main failed with <value>\n` to stderr via `send` on stream 2 (ordered after `write`) and ends with `stop 1`.
* `io`: writes both streams and reads args ([host.md](host.md)).

Missing/non-unit entry or non-printable result/failure refuses with `unsupported entry@<offset>`; unsupported effect families, and a library with a bare `fail`, refuse with `unsupported effects@<offset>`. Frame-only cells/arrays/slices/`mut`/closures run directly via `enter`/`room`/`leave`; boxes/vecs use a free-list heap behind frames ([requests.lyr](requests.lyr)); literals without holes go in start data. After `P`, an optional target tag (`E` = Linux x86-64, `M` = [macOS](host.md#what-a-failed-write-reports), `I`/`J` = [WASI command](command.md)) and 1-byte page count (`1..64`; defaults: 4,096 for native heap, 1,023 for WASI, 1,007 for a core library before its host buffer) select host support (`E`/`M` enable [file/stdin reads](files.md#a-program-for-a-processor)). Programs drop recursive sums/boxes/vecs in [one loop](programs.md#drops-without-recursion) without stack (libraries never free them), have no bump heap: what would need one, such as a function that makes functions and calls itself ([`made_by_recursion`](../../tests/compiler/coda/next/program_refusals.txt)), is refused with `unsupported memory@<offset>`. They also refuse non-tail recursion beside frames (`unsupported recursion@<offset>`, retried with `R` after the target tag; [recursion.md](recursion.md)). Commands allow bump storage and retry only for cycles that retain frame bytes.

Native programs have one exception to the recursion refusal. When a
[proved depth bound](depth.md) fits the frame budget, the first request
reserves that space without a retry.

The flat 1 MiB bump heap traps silently after 262,143 one-word cells regardless of liveness; Program mode requires owner-end reclamation and [typed refusal](../.x/spec/25-placement.md#backing-storage), with only [host entry](../.x/spec/30-execution.md#program-entry) mapping failure to exit. Design docs: [programs.md](programs.md) (storage/failures/instances), [suspension.md](suspension.md) (futures/handlers/workers), [hosts.md](hosts.md) (addresses/C/targets), [coverage.md](coverage.md).

## Native calls

Native programs can call [infallible C functions](../.x/spec/35-abi.md#foreign-functions) taking fixed 8/16/32/64-bit integers (or `()`) and returning an integer (or `()`). Example on Apple silicon (prints `5`):

```lyren
let env.core.num.(i32)
let env.std.io.(println)

let c_abs : i32 -> i32 := foreign (
  symbol     := "abs",
  target     := "aarch64-macos",
  convention := "aapcs64",
  failure    := "infallible",
)

let main :=
  | () -> println "${c_abs (-5)}"
```

On Linux x86-64 use `x86_64-linux-none` and `sysv64` ([numbers.lyr](../../tests/elaboration/foreign/numbers.lyr), run via `lyr exec --native tests/elaboration/foreign/numbers.lyr`). macOS links system libraries automatically; Linux objects with C symbols need `cc -no-pie` and C startup files (missing symbols fail at link time; programs without C imports stay standalone ELF). [c_imports.lyr](c_imports.lyr) preserves narrow-integer signedness at the [boundary](../../coda/system/README.md#functions-of-c), takes `f32` and `f64` but no fast type, up to 128 inputs and 128 reachable imports. These imports assume (unchecked) no callbacks and `<= 32 KiB` C stack; mark external effects `unsafe`. Unused declarations need no matching arm; calls require the build environment and cannot be reached by remade values. Unsupported in evaluator, generator, separate objects, and Wasm.

[c_records.lyr](c_records.lyr) takes records with `layout c` by value, with
numbers only. A result of two words gives the import [two results](../../coda/graph/imports.md#records-of-c), and C writes a larger one to a place in the frame. See [what each convention does](hosts.md#records-by-value) with one.
Apple silicon takes [up to four floats of one type](../../tests/compiler/coda/linked/float_records.lyr)
in registers and [other large records](../../tests/compiler/coda/linked/copied_records.lyr)
as copies. It gives [such floats](../../tests/compiler/coda/linked/float_results.lyr) in
registers too, and any other result above 16 bytes is refused there.
A `ptr` or `ptr_mut` input to a number or such a record gives C the address of the place.
C may follow it to all that lies there, such as the letters of a text up to its zero, so the
import [reaches all of memory](hosts.md#what-foreign-code-may-touch). A pointer that C
returns is refused.

On Linux x86-64 a slice of integers of 8 to 64 bits or of strict floats goes as its address
and its length in elements, beside numbers and records in any order. The last register can
have the address and the stack the length. Only `mut` grants write access. An
[address of code](../std/code.md#calls) is a number for C, and the symbol `__coda_entry`
calls it. [c_programs.txt](../../tests/compiler/coda/next/c_programs.txt) has programs with
each of these, also with a [shared library](../std/library.md).

On Apple silicon a [slice adapter](c_slices.lyr) handles imports returning an
integer of 32 or 64 bits or `()` that take at least one `slice u8` or `slice f32`
(plain, `ref` or `mut`). Other inputs can be such integers or strict `f32`. Each slice
takes two of the 128 input slots. The adapter widens its length to `size_t`. The native
call checks one byte per `u8` and four per `f32`. Only `mut` grants write access.
The [mixed call](../../tests/compiler/coda/linked/slices.lyr), the
[words with signs](../../tests/compiler/coda/linked/words.lyr) and the
[calls without a result](../../tests/compiler/coda/linked/clears.lyr) run in the Mac
Coda tools suite with functions of macOS and
[a C callee](../../tests/compiler/coda/linked/callee.c).
The [declaration](../.x/spec/35-abi.md#names-of-targets) promises no callbacks,
no retained addresses and at most 1 MiB of C stack including callees.
A function in a framework of macOS says so with the
[framework field](../.x/spec/35-abi.md#macos-frameworks), and one in a library of the SDK
with the [library field](../.x/spec/35-abi.md#macos-libraries). Each import that the program
reaches brings its framework or library into the object file, and the driver names these to the linker
([display.lyr](../../tests/elaboration/foreign/display.lyr)). The
[Accelerate example](../std/autograd/README.md#apple-accelerate) has adapters in C and
still needs its linker script for these.

## GPU library mode

For [loop offload](../std/shader/teams.md#offload-an-ordinary-loop), run `printf V | cat - marked tree | next_coda | coda_lower | coda_close | coda_finish > module.gpu-input` with [env.std.gpu](../std/gpu.lyr) linked. Only root public bindings directly applying [gpu.offload](../std/gpu.md) to a named root function (possibly private; aliases resolved before [selection](gpu.lyr)) export under the descriptor's name; other modules' `offload` is ignored. Missing roots give `unsupported gpu kernel@0`; duplicate exports for one function or anonymous targets are refused. Output is `kernel name\n` lines in source order followed by Wire v2 for an [`auto` request](../../coda/spirv/teams.md#recognizing-a-loop); Program mode binds each descriptor to its 1-based index. None of these modes starts a GPU.

## Which clauses ran

A `C` in front of the image of a program, as in `printf PMC | cat - marked tree`, makes one
that writes the place of each body of a clause to stream 99 when it runs for the first
time. See [branch coverage](../test/coverage.md#how-it-works) and [covered.lyr](covered.lyr).

## Derivatives

A `D` in front of the image, as in `printf DPM | cat - marked tree`, says that the
[filters for derivatives](../../coda/grad/README.md) follow. Then a declaration of
[grad.reverse](../std/grad.md) keeps the body of its clauses and gets a name that tells
them about it: `gr_s12_loss`, or `gr_v12_loss` if it has no status in front of its results.
The number is the row of the declaration. Without the `D`, `next_coda` and `coda_lower`
refuse what the program reaches of it with `unsupported derivative@<offset>`.

A rule of `grad.rule` is lowered when something calls it, like each function. With the `D`
it is also lowered when the function that it is for is, and its name says for which one it
is: `rule_exp`, or `rule_fn_12` if Coda has no name for that function but `fn_12`. Any other
function whose own name starts with `gr_` or `rule_` gets a name with a number then. See
[gradients.lyr](gradients.lyr).

## Wire v2

Output matches [Wire v2](../../coda/graph/wire.md#the-way-back) from
`//coda/graph:optimize`. It omits optional names and does not go through `verify`.
Inline operand literals cost no runtime steps. The writer allows 4,095 functions,
512 signatures, 16,384 constants and 65,536 references to constants, types and
functions. Exceeding any of these limits gives `limit steps`. A module that fits
can still exceed the [reader's limits](../../coda/graph/wire.md#answers).

The [cycle check](wire2_code.lyr) starts at each function's entry block.
After emitting the body it reuses the function's switch rows to track
each active ancestor and its next edge. Long chains use two words per
ancestor without growing the call stack or writing into the gaps that
[the filters](state.lyr) skip. [Suite 93](../../tests/compiler/coda/next/state_gaps.lyr)
checks that these gaps stay empty.

* [wire2_code.lyr](wire2_code.lyr) emits function bodies immediately with gaps for table indices; [wire2_write.lyr](wire2_write.lyr) appends patched bodies using [output.lyr](output.lyr) word-then-byte copies (only missing bytes set overflow; final bodies must leave room for small sections; [Suite 75](../../tests/compiler/coda/next/pairs.lyr) tests 507 functions and 1,017 constants).
* [wire2.lyr](wire2.lyr) hashes constants using the high 15 bits for the initial slot, mixes the high half again for an odd increment, and probes `(slot * 5 + inc) mod 32768` (`<= 50%` load; checks both halves and type; keeps first row number).
* [wire2_tables.lyr](wire2_tables.lyr) sorts name, same-height signature, and constant row indices via natural ascending/descending run merge (`<= 13` splits for 16,384 rows; left runs copy into the free first half of the constant hash table; rows stay in place). Names sharing an initial byte key off the first as pivot (`[first_byte, rank, next_2_bytes]` with rank `n` for `<= pivot` and `255 - n` for `> pivot`, capped at `n = 125`), falling back to suffix byte comparison on ties.

## World mode

`printf W | cat - marked tree api.wit | next_coda | coda_lower | coda_close | coda_finish` emits a component's offered world followed by its Wire v2 module for [`compile_component`](../../coda/component/README.md#the-world-of-the-source) (`api.wit` is read in between; see [components](../build/commands.md#components) and [world.md](world.md)).

`WP` in place of `W` gives the module [the memory of a program](world.md#the-memory-of-a-program), for which an `R` or a page count can follow as behind `P`.

## Room for next_coda

C0 compiles each filter as one unit, for which it reads at most 585,982 tokens and emits at most [653,000 instructions](../bootstrap/c0/core/README.md#units-with-more-tokens). Past that the unit ends with `E5` or `E6@0`. An image cannot hold [many more](../bootstrap/b0/README.md#length). See what is left before you merge, on a tree that holds the newest main, since two changes that each fit can pass the limit together:

```bash
./x room
# optimize: 2777710 of 3000000 bytes of sources, 222290 free
# next_coda: 234203 of 653000 instructions, 418797 free
# next_coda: 188730 of 585982 tokens, 397252 free
# next_coda: 2609 of 8190 functions, 5581 free
# coda_lower: 568544 of 653000 instructions, 84456 free
# coda_lower: 456766 of 585982 tokens, 129216 free
# coda_lower: 4892 of 8190 functions, 3298 free
# coda_command: 571323 of 653000 instructions, 81677 free
# coda_command: 458844 of 585982 tokens, 127138 free
# coda_command: 4842 of 8190 functions, 3348 free
# optimize: 589860 of 653000 instructions, 63140 free
# optimize: 526313 of 585982 tokens, 59669 free
# optimize: 5333 of 8190 functions, 2857 free
# coda_close: 380786 of 653000 instructions, 272214 free
# coda_close: 301034 of 585982 tokens, 284948 free
# coda_close: 3802 of 8190 functions, 4388 free
# coda_finish: 333052 of 653000 instructions, 319948 free
# coda_finish: 232746 of 585982 tokens, 353236 free
# coda_finish: 2570 of 8190 functions, 5620 free
```

The first line adds up the sources of `//coda/graph:optimize` with their comments, as [`lyr build`](../build/README.md) reads at most 3,000,000 bytes for a target. It takes 256 bytes for the record of each source, which is a little more than they have.

The functions are those that [the lifter](../../coda/lift/README.md) makes of the image, some of which C0 adds. It refuses more than 8,190. Then `./x boot` only prints `Coda refuses coda_lower: lift unsupported size` and takes the larger image of C0, so `./x room` ends with 1.

To free functions, look at the constants of a layout first. The lifter only expands one that takes up to four literals with `+`, `-` and `*` behind at most one name of another constant. `lists + 2 * count` for a `count` that comes from others, or a `/`, stays a function, and so can each constant that is laid out behind it. Give the part a name of its own, or a literal in [places.lyr](../../coda/graph/places.lyr) that [suite 85](../../tests/compiler/coda/wire/places.lyr) checks.

`./x room` takes the tools of the last `./x boot` and the sources as they are, and needs less than ten seconds. It also ends with 1 if fewer than 8,000 instructions or tokens are free, and `./x check` runs it, so main still builds when it warns. Only what `main` reaches counts, since the line `--used` in [coda.files](coda.files), [lower.files](lower.files), [command.files](command.files), [close.files](close.files) and [finish.files](finish.files) lets the [join](../../.x/used.awk) leave out the rest. C0 checks nothing there, so remove what no filter uses. A unit that reads many words with `load_word` can have the line `--called` too, as `coda_lower`, [the checker](../elaborate/README.md#add-a-file) and the generator do.

A new source needs a line in [parts.files](parts.files), which all stages take. Where new code goes follows from what it needs:

| What it does | Filter | Where it starts |
| --- | --- | --- |
| Scans the whole program and leaves the answer in a table | `next_coda` | [main.lyr](main.lyr) |
| Lowers an expression of the source, or chooses entry points | `coda_lower` or `coda_command` | [node_forms.source.lyr](node_forms.source.lyr), [lower_main.lyr](lower_main.lyr) |
| Adds functions that follow from the tables: imports, dispatchers, scopes, workers, links, drops, the entry | `coda_close` | [later.lyr](later.lyr), [closing.lyr](closing.lyr) |
| Cuts a function that can stop, and counts its room | `coda_close` | `ir_add_noted` of [added.written.lyr](added.written.lyr), [stops.lyr](stops.lyr) |
| Is a runtime helper with a bit in the mask | `coda_finish` | `coda_emit_all_helpers` of [program.lyr](program.lyr) |
| Orders the tables or writes a form of the module | `coda_finish` | `w2_prepare`, [wire2_write.lyr](wire2_write.lyr), [core_abi.lyr](core_abi.lyr), [world.lyr](world.lyr) |

Of the five lowering filters, `coda_command` has the fewest instructions to
spare and `coda_lower` the fewest functions. Prefer a helper to repeating its
code at each call site. Its body belongs to `coda_finish`, which knows it by
its id. A table of the module that `coda_close` fills reaches `coda_finish` if
it lies in one of the four arenas of [state.lyr](state.lyr).

A function that follows from the tables alone, but has to stand between others, goes into [later.lyr](later.lyr): `coda_lower` keeps one number behind its last function, and `coda_close` emits all of them there. So do the wrappers and dispatchers of closures, the turns of scopes and workers and the requests to links. An import has a number of its own at its place among the functions. That holds for all that a module gets once the last function of the source is lowered. There [node_forms.names.lyr](node_forms.names.lyr) stands for [node_forms.source.lyr](node_forms.source.lyr), so nothing behind the pipe lowers an expression of the source but a name. So call a runtime helper by its id and let `coda_finish` emit its body, instead of emitting it while a function of the source is lowered.

## Refusals

Constructs outside the fragment exit with status `1` and one `unsupported <reason>@<offset>` line (empty stdout). Partial applications refuse with `unsupported memory` if they would capture a fresh `ref`/`mut`/`slice` value (`add (box 40)`), an owned resource nobody would drop, or a multi-word [constant](constants.lyr) loan whose re-fill would differ (`lyr build` falls back to S0 where supported; Library mode has no fallback). Constant arrays have [static places](#lent-constants) so `sum table` works, while `add five` refuses.

## Lent constants

A text that a constant puts together, as `"${a}${b}"`, is made at its first loan in Program mode, and a static word keeps its address. Nobody gives it back, so a result, a tail call or another constant can pass the loan on.

Constants whose bytes are [known](data.md#constants-that-are-known) live in start data via [tables.lyr](tables.lyr) (zero-cost address loan). A program has them among its texts, and a library in a [segment of their own](data.md#tables-of-a-library) behind the places. Other constant arrays and those of a [shader](gpu.lyr) initialize once into static memory guarded by a trailing flag word (non-array constants such as records containing arrays remake per loan). In a program with [workers](suspension.md#6-workers) the first thread [fills a place](shared_places.lyr) once and the others wait. In Program mode a number, or an option, result, tuple or record of numbers, whose value [takes a recursion](costly_constants.lyr) has a place too, which its first use fills. Retired instructions for 2,000,000 `table[n & k]` iterations on Apple M5 Pro (`k + 1` words):

| Words | Fill per loan | One fill |
| ---: | ---: | ---: |
| 4 | 64 M | 41 M |
| 64 | 599 M | 40 M |
| 256 | 2,139 M | 41 M |

## Supported fragment

Range-restricted integer conversions ([spec](../.x/spec/30-execution.md#operation-preconditions)) with `out_of_range` handlers [keep both halves](long_ints.lyr) of 128-bit operands until checked (signed-to-signed requires discarded bits to match the new sign; otherwise nonnegative with zero upper bits).

| Lyren | Coda lowering |
| --- | --- |
| `bool` / `()` | `i32` (`0`/`1`) / 0 words |
| `char` | `i32`, its scalar. Literals, patterns, comparisons, conversions to integers, and the result or failure of `main` |
| `u1`..`u32`, `fin n` / `i1`..`i32` | `i32` zero-extended / sign-extended |
| `u33`..`u64` / `i33`..`i64` | `i64` zero-extended / sign-extended |
| `u65`..`u128`, `i65`..`i128` | Two `i64`s (low first, zero/sign extended above width; memory takes the [bytes of the width](../elaborate/layouts.md), so 9 for a `u72`, also in a packed layout; constants hold them, also in arrays, records, tuples and options); [unsigned magnitude division](long_divide.lyr) for [4 roundings](../.x/spec/16-division.md); [checked/saturating](long_bounded.lyr) test both halves; `~` flips both; `f32.round`/`f64.round` [take all 128 bits](long_float.lyr) |
| `u129`..`u1024`, `i129`..`i1024` | An `i64` for each 64 bits, the lowest first. Sums, differences, products, bit operations, [shifts](wide_shifts.lyr), comparisons, literal patterns and [conversions](wide_convert.lyr) from and to every integer. Constants, records, arrays, vecs, cells and closures hold them as values. [Division](wide_divide.lyr) lays the operands in the frame and takes the [function of the wider ones](tall_rt.lyr). `f32.round` and `f64.round` [take all bits](wide_float.lyr). A hole of a text writes their [decimal digits](wide_decimal.lyr). [Checked, saturating and overflowing](wide_bounded.lyr) operations compute the exact result first. Memory takes the bytes of the width, also in a packed layout, which refuses only those above 1,024 bits |
| `u1025`..`u65535`, `i1025`..`i65535` | A [place in the frame](tall_ints.lyr), which the lowering treats as an `array u64 n` that knows its width and sign. Sums, differences, products, `&`, `\|`, `^`, `~`, comparisons, literal patterns, holes and the result of `main`. [Functions](tall_rt.lyr) compute with the addresses of the words. [Shifts and divisions](tall_divide.lyr), [algorithm D](tall_rt.lyr) with digits of 32 bits, and [conversions](tall_convert.lyr) from and to every integer, and [checked operations and the nearest float](tall_bounded.lyr) |
| `nat`, `int` in Program mode | An `i64`: `2 * v + 1` for a number from `-2^62` to `2^62 - 1`, else the address of a [block of digits](exact_ints.lyr) with the sign in the highest bit. Sums, differences, products, [quotients and rests](exact_divide.lyr), comparisons, literal patterns, holes, and [conversions](exact_convert.lyr) from and to every integer and to floats. `main` and `debug` show them, and integers of more than 64 bits, [through the text of a hole](program_print.lyr). The digits have one owner, which a `match` whose patterns bind nothing leaves in place. A [second use](exact_uses.lyr) copies them if the range is known |
| `rational` in Program mode | Two words of an `int`, the [reduced fraction](ratios.lyr) with a positive lower part. `+`, `-`, `*`, `/`, comparisons, numerals, and values in every place that takes a `nat`. The [greatest common divisor](ratio_rt.lyr) goes away behind each operation, in a scratch block of the provider. `main` shows `3/10` and `2`. A [hole](ratio_text.lyr) shows `0.125` where the digits end, and else `1/3` |
| `f32`, `f64` (strict `float 32`/`64`, ops, [conversions](float_casts.lyr) between them, [from `float 128`](quad_casts.lyr) and to integers of 8 to 64 bits, `ieee.equal`, `bits.*`) | [F1](../../coda/graph/floats.md) `f32`/`f64` (`bits`/`from_bits` for memory); Program mode prints finite, subnormal, `-0`, `inf`, `-inf`, `nan` matching `lyr exec`; `float 16` is an `i32` with its bits and [computes in `f32`](half_floats.lyr); `float 128` is two `i64` words, and [functions on integers](quad_rt.lyr) compute it and `fma` of every format ([rows](../../tests/compiler/coda/next/quad_programs.txt) with values from exact fractions); a `fast` type is computed as the strict one |
| `simd t n` (8-, 16-, 32-, 64- and 128-bit ints, `f32`, `f64`, masks, `simd.count_true`) | `v128` [vectors](../../coda/graph/vectors.md); see [Vectors of lanes](#vectors-of-lanes) |
| Tuples, labeled products, records, `new t` (incl. `new t with \| ...`) | Flattened words in declaration order; `new t` without clauses is zero-cost, with clauses lowers candidate groups to internal functions; supports defaults, projection, patterns |
| `option t`, `result t e`, `never`, anonymous sums `(a \| b)` | `option`: `(i32 tag, <t>)` (`0`=`none` zeroed, `1`=`some`); `result`: `(i32 tag, <t>, <e>)` (`0`=`err`, `1`=`ok`); `never`: 0 words; `(a \| b)`: `(i32 tag, <a>, <b>)` (`0`=`inl`, `1`=`inr`) |
| Inline sums (enums, tagged unions, sums recursing only via `box`/`vec`) | `(i32 tag, <ctor_0>, ...)` (monomorphic, mutual, parameterized; cycle-safe via `box`/`vec`) |
| Recursive sums (incl. mutual; `sum_handle`) | `i32`: for nullary (0 alloc) the number `tag * 2 + 1` behind `-128`, or behind `-65,536` with more than 64 constructors, 4-byte-aligned `[i32 tag, <payload>]` otherwise. Program [nodes](nodes.lyr) go back to the heap |
| `cell t`, `ref t`, `mut t` (general `mut` places, nested loans) | `cell`/`mut` live in charged frame (`enter`/`room`/`leave`, Ch. 24 layout); [a small one that only its function uses is a value](frames.md); `ref t` shares `t`, but an input of a program with more than eight words is [the address of its place](lent_records.lyr); returning `mut t` returns place address (incl. sum node fields); non-tail `match`/block/`with` yielding `mut` or values holding `mut` (`some x`) refuse with `unsupported expression@<offset>` |
| `atomic t` (`u8`..`i64` and sums without payloads; `new`/`load`/`store`/`swap`/`fetch_*`/`compare_exchange`/`fence`) | A place like that of `cell t`, with its [Flat F3](../../coda/graph/atomics.md) address (`i8`/`i16` sign-extended; `fetch_min`/`max` via `atomic_cas` with `relaxed` failure; the flag of `acas` is the tag of `ok`; `fence` needs no `"memory"`) |
| `mutex t`, `rw_lock t`, their guards and `repair` | A `cell` of a [state word](suspension.md#locks) and `t`; a guard is its `i32` address |
| `sender t`, `receiver t`, `send_error` | The `i32` address of a [ring](channels.md) that both ends share; an `i32` that is 1 for `full` |
| `box t` (`box`, `box.init`, `box p`) | `i32` address from `8 * 2^k` free-list (`align > 8` requests `size + align`, stores raw start at `aligned - 4`); `box.init` reserves first and frees on unwind; OOM drops inner and raises `fail oom` (or traps if discharged) |
| `rc t`, `arc t`, their weak handles (`new`, `clone`, `downgrade`, `upgrade`, `view`) | `i32` address of a [counted block](programs.md#counted-owners) `[strong, weak, payload]` from the same free-lists; a sum that only a handle leads back to refuses with `unsupported type@<offset>` |
| `array t n` (`[a, b]`, `stack.array`, `xs[i]`, `xs[i] := e`) | `i32` frame pointer (`n` elements, Ch. 24 stride); `stack.array` zeros via `fill`; [fixed indices](#fixed-array-indices) fold offsets; owned args copy overlap-safely across tail calls (`turn` stays in 1 frame); returned/failure arrays use destination passing |
| `layout c/packed/(align n)`, `mem.{size,align,offset}_of` | Shared Ch. 24 layout engine (`extents.lyr`, `layouts.lyr`, `layout.lyr`), incl. niche `option`. The request tells whether a query gives native bytes or those of a [WebAssembly module](../elaborate/layouts.md#layouts-of-a-webassembly-module) |
| `slice t`, `slice t n` (`xs[a..b]`, `mut xs[a..b]`, `len`/`get`/`at`) | `(i32 ptr, i32 len)`; zero-copy sub-slicing (`ptr + from * stride`, `to - from`), in a program from a vec with `ptr & 0x7fffffff`, which [changes nothing](arrays.lyr) but bounds the sums in a loop, bounds-checked `get`/`at` |
| `vec t`, `provider` (`arena n`, const `provider`, `empty_in`/`push`/`append`/`reserve`/`pop`/`truncate`/`len`/`capacity`/`view`/ranges; `spare`/`write`/`put`/`finish` (a guard is two frame words, and one that ends without `finish` drops what it wrote; a `fixed` vec has its slots in the frame and can leave it)) | `vec`: 16-byte `[buf_ptr, len, cap, prov_ptr]` in frame/owner; `provider`: 4-byte `[remaining_slots]` (8-byte `[cached_ptr, counter]` for top-level const); `alloc_error`: 0 words; doubling growth & `append` reserve via `rt_req_alloc` before deducting/freeing (`rt_req_free`), rolling back to `err (elem, oom)` on OOM; `truncate` drops last-first; 0-byte elements take 0 bytes; ranges check `len` after both bounds; frame-local provider escaping in result/failure/function refuses with `unsupported memory@<offset>` |
| Drops & move tracking (`drop x`, scope/reassign/conditional/unwind) | Non-recursive 0-frame `rt_drop_<k>` helpers (a [loop](programs.md#drops-without-recursion) for cyclic types) in reverse acquisition order; conditional moves across `match`/`attempt`/`&&`/`||` promote to 1-bit flags ([values](frames.md), not places of the frame, where there is room); tail calls drop live bindings first (or demote if an arg borrows a live drop or one has a [destructor](programs.md#destructors)); partial moves out of records/tuples/`mut` leave remaining fields owned |
| `string`, `str` (literals, raw, multiline, interpolation, `view`/`len`/`get`/`bytes`) | `str`: `(i32 ptr, i32 len)`; `string`: `i32` pointer to 4-byte-aligned `[i32 len, u8...]`; plain literals and >32-byte fragments deduplicate in F0 `"data"`; Program-mode interpolated strings are [owned blocks](data.md#texts-that-a-program-joins); `str.bytes` reuses [both words](#octets-of-a-text); [patterns with holes](data.md#text-patterns) search the subject in linear time |
| Constructors as values (`some`, `ok`, `err`, `inl`, `inr`, inline sum payload ctors) | Non-capturing wrapper per arrow type. A constructor of a recursive sum, `box` and the name of a type of its own become [lambdas](word_values.lyr) where they stand ([RUN.PROG.816–818](../.x/tests/evaluation/units/constructor_values.lyr)) |
| Closures & function values (`a -> b`, `\| x -> ...`, partial/over-app, HOF) | [P2](../../coda/graph/references.md) typed `(fn_ref, env_ptr)` pairs (`env = 0` for non-capturing; frame env if non-escaping else bump heap, where a library then also puts the cells and the `mut` places that a closure may take along; copies a captured array, but has the address of one in a loan or of one that the result lends, of each cell in a value, of a place that it writes or whose value holds a cell or a vec, and of an array of owners or cells; `cl_trap_<k>` for inactive variants; direct `call_ref`/`tail_ref`); falls back per arrow type to closed defunctionalization (`i32` odd tag `fn_tag * 2 + 1` or `[fn_tag, caps...]` + `cl_apply_<d>`) when crossing exports (P2 `G10`), entering memory, moving arrays/cells, or mixing indirect arity |
| Memory layout (`"memory"`, `"room"`) | [Core libraries](../build/web/core.md) append a page-aligned host buffer (default 1 MiB); other targets emit memory only when needed. Program/bump-free: `[0..4100)` `rt_err`, `[4160..4800)` 640-byte request/provider header (shifted up by 64-byte-aligned Program static strings at `4160` and lent-constant slots), `[4800..4800+room)` frames (`enter`/`room`/`leave`), `[round_up(4800+room, 64)..pages*65536)` `8 * 2^k` request heap. Mixed bump-heap Library/World: `[4..1 MiB)` bump heap, `[1 MiB..1049216)` request header, frames above `1049216`, request heap behind frames; static strings form one `"data"` segment from `0` with initial cursor |
| Arithmetic, bitwise, overflow, division, shifts, comparisons, logic | `+ - * & \| ^ ~` wrap to declared width (`~` flips declared bits for unsigned, full word for signed; [width tests](../../tests/compiler/coda/next/README.md)); `checked`/`overflowing`/`saturating.{add,sub,mul}` on `u1..u64`/`i1..i64`; `div`/`mod`/`quot`/`rem` (`2^k` signed `div`/`mod` -> `shr_s`/`&`; `u64 (u128 a * u128 b >> 64)` -> `mul_high_u`); dynamic `<<`/`>>` guard `lt_u count width -> trap` (literal `< width` skips; signed `>>` is `shr_s`, else `shr_u`); integer and `rt_str_cmp` comparisons; short-circuit `&&`/`\|\|` |
| Control (`match`, `loop`, calls, `fail`, conversions, `log`/`print`/`println`/`debug`) | Sorted `switch` for unguarded `bool`/`i32`/tag matches, sequential otherwise; [`loop initial with` / `next state`](iterations.lyr) for any state without a function; `log` emits direct [spelled](spelled.lyr) `write` or `rt_str_log` matching `next_observe` + `\n`; `print`/`println` write raw bytes (`rt_str_raw`); `debug` writes to [stderr](host.md#the-error-output) in Program mode (`unsupported expression` elsewhere); `call`/`tail` (preserving constant stack across matching failure rows); catchable `fail`/`with attempt`/`?` use `(i32 tag, <shared columns>)` (`0`=`ok`, `1..16` canonical failures; shared caller room for frame payloads; `check`/`trap` only for discharged proofs); conversions use `wrap`/`extend_u`/`extend_s` + `out_of_range` checks |
| [Implicit dictionaries](../elaborate/dictionaries.md) | A place reads as the name that the checker chose, so the dictionary is an ordinary input: a record of functions. The calls of a [constant](evidence.lyr) are direct, those of a local one indirect. A canonical one is made again at each use |
| Modules, `main -> exit`, generics, effects | Earlier modules become mangled internal helpers; only final module exports `{pub}`/`main` (`^[a-z][a-z_0-9]{0,95}$`, others get `fn_<index>` in [output.lyr](output.lyr); [core requests](../build/web/core.md#compiler-path) add `host_buffer`). `exit` uses F0 [`start exit`](../../coda/graph/imports.md#services-of-the-process) (Linux + WASI Preview 1 `compile_wasi`). Reachable-only monomorphization from roots specializes types, effect rows, `{n : nat}`, known fallible HOF/[partials](partials.lyr), and generic recursion whose types settle (`gi_<k>`, using `cl_apply` only, no P2 refs); exported generics, [`mut` type params](lent_letters.lyr) beside a function input, `>= 1024`-node types, non-outermost type functions, and growing polymorphic recursion (`nest a -> nest (a, a)`) refuse with `unsupported generic@<offset>`. Effects: pure, `log`, `state`/`state r`, `diverge`, `alloc`, `sync`, `<= 16` `fail E`, plus [`io`](host.md) and the [requests of the host](suspension.md#5-requests-of-the-host) in Program mode |

Fully and partially applied overloaded calls (e.g. [`vec.fill`](../std/vec/fill.lyr))
and [values with a written arrow](../../tests/compiler/coda/next/program_cases.md)
[select one clause](selected.lyr). Clauses with one input that take the same type
[become one clause with a match](clause_groups.lyr) first, guards included. So each
candidate needs a single unguarded clause and a closed arrow. A partial call must already select one clause
before it can capture its inputs. All three forms share the instance
by using the declaration's arrow in the key.

## Forms for memory

### Reusing a checked index

[Array proofs](array_proofs.lyr) keep one successful check in an open
SSA block. For local values and shared loans, the proof can cross
different bases. Reuse requires the same index value and type, and an equal
closed array length or identical slice length value. The tag separates
literal lengths from value numbers. Mutable places, vectors and wide
indices keep their checks. The first access still checks even a finite
index arriving as a raw word. Both operand expressions still run and
the proof says nothing about the contents of memory.

The builder clears the proof on block creation. A fresh `match` arm
inherits the dispatch proof. A path reached on a guard failure can
inherit only what held before the guard. At a fresh join, intersect the
proofs of all continuing arms before their terminators overwrite the
fields. A missing or different proof clears the intersection permanently
for that join. Loop headers get no assumption from their first entry.
A handled bounds failure records a proof only on the success path.
See `index_proofs` in the [programs](../../tests/compiler/coda/next/row_programs.txt)
and [fuel and failure checks](../../tests/compiler/coda/next/cases.txt).

### Copies into a fresh array

[array_proofs.lyr](array_proofs.lyr) borrows copyable local arrays directly into array-literal rows without intermediate frame slots (preserving evaluation order; owned resources keep normal move/cleanup). For fixed-array ranges, it tracks endpoints within `[0..len]` and post-check ordering while evaluating both bounds in source order ([row_programs.txt](../../tests/compiler/coda/next/row_programs.txt)).

### Fixed array indices

[arrays.lyr](arrays.lyr) shares address calculation for reads/writes (evaluating the operand first even at offset `0`), folds in-range word literals on fixed arrays to constant byte offsets, and for dynamic signed words with fixed `n <= 2^31` uses a single unsigned comparison `< n` (retaining the sign check for `n >= 2^31 + 1` where `INT_MIN` wraps; wide indices check before narrowing; [boundary cases](../../tests/compiler/coda/next/README.md#fixed-array-indices)). Slices and vecs keep runtime length checks.

### Choosing a provider

`with (alloc p) (e)` binds `p` dynamically across calls inside `e` and restores the outer provider on every exit (Program mode; [providers.md](providers.md)).

### Handlers

A handler is for a module with the memory of a program, which a [component](world.md#the-memory-of-a-program) can have too, see [links.md](links.md).

### Futures

`future e`, `x.await` and `give_turn ()` run on the stack of who waits, see [suspension.md](suspension.md#futures-without-a-state). An awaited `join` or `race` gives each child a [state](suspension.md#states-on-one-worker). So does [`with scope`](suspension.md#tasks-of-a-scope) with each `spawn` in its text. [Waits for a time](suspension.md#waits-for-a-time), [connections](suspension.md#waits-for-a-connection) and [programs](suspension.md#waits-for-a-program) are for a program too, the last two on Linux only.

### Vectors of lanes

[`simd t n`](../elaborate/lanes.md) lowers to rows of `v128` (`1` for `f32 4`, `2` for `f32 8`, `4` for `f32 16`; trailing lanes unspecified). Masks normalize to one canonical width per lane count (widest lanes fitting `n` in one `v128`, or `i8` for `n > 16`), while same-function `simd.and`/`or`/`select_lanes`/`any`/`all`/`bitmask` consume the original comparison width so `dead` eliminates the shuffle except across calls, loops, or memory.

| Lyren | Coda |
| --- | --- |
| Arithmetic, `simd.min`, `simd.sqrt`, comparisons | One op per `v128` |
| `&`, `\|`, `^` on integer vectors | `vand`, `vor`, `vxor` on each pair of words |
| `<<`, `>>` on integer vectors | `vshl`, `vshr_u` or `vshr_s` with one shared `i32`; a count that is no numeral takes the scalar `lt_u` guard first |
| `simd.shuffle` | One `shuffle` if `<= 2` source `v128`s, else several |
| `simd.lanes t v` | No instruction: a `v128` does not say how wide its lanes are |
| `simd.of_bytes_le`, `simd.bytes_le` | No instruction: lane 0 of a `v128` has the lowest octets |
| `simd.of_bytes_be`, `simd.bytes_be` | A `shuffle` that turns the octets of each lane round |
| `simd.bitmask` | Join the masked `vbits` results in lane order, low word first |
| `simd.any`, `simd.all`, `simd.count_true` comparisons | `vbits` masking unused lanes; [lanes.lyr](lanes.lyr) joins complete mask words with `vor`/`vand` before one `vbits` for `any`/`all`, and pairwise-adds counts for direct `<= 32`-bit comparisons; any other use gives a small `nat`, so only a program has it |
| `simd.load`, `simd.store` | `load128`/`store128` plus lane-by-lane tail |
| In record/cell/array/closure; `xs[at..at + 4]` | 16 bytes per `v128`; bounds check before access (dropped by optimizer when provable, e.g. `at := x & 60` on 64-element array) |

Each `i128` or `u128` lane fills one `v128`. A splat packs the low and high halves
in that order. Extraction and printing unpack both halves. Equality combines both
64-bit comparisons before forming the mask. Arithmetic, shifts and ordered
comparisons on these lanes still give `unsupported expression`.

For 32/64-bit `simd.lane` of `simd.splat` (optionally through an unshared `simd.sqrt`), [lane_ops.lyr](lane_ops.lyr) extracts the scalar directly ([lane_programs.txt](../../tests/compiler/coda/next/lane_programs.txt), `env.std.math.sqrt`). Refuses `f16`, `float 128` and `fast f32` lanes (`unsupported type`) and exported vector signatures. Targets Wasm, x86-64 (AVX2 joins `simd f32 8` into [one register](../../coda/arch/x64/README.md#avx2)), and aarch64 ([other archs lack vectors](../../coda/graph/vectors.md#the-other-tools)).

### Octets of a text

`str.bytes s` is zero-copy, reusing `str`'s `(ptr, len)` directly (NUL/multibyte safe, `""` -> len `0`, sliceable into `simd.load`). Immutability of deduplicated start data is preserved because: (1) the checker forbids non-`mut` slice writes (including `simd.store`) and `mut` of `str.bytes s`, (2) helpers never mutate filled records, and (3) start data persists while World/eligible [core exports](../build/web/core.md#temporary-storage-across-calls) reclaim storage only when unreachable from results. [Joined texts](data.md#texts-that-a-program-joins) count such slices as loans.

### Features of the processor

[`cpu.find avx2`](../elaborate/features.md) lowers to [`feature`](../../coda/graph/features.md) (evidence takes 0 words; `env.target.find` returns `none`). A value of type `feature` is one word, the code of its name, and `cpu.find f` for a binder asks for both features and takes the answer for `f` ([feature_programs.txt](../../tests/compiler/coda/next/feature_programs.txt), `lane_named_feature`, `two_features`). Functions taking `has avx2` or `has sha256` (including via a type variable `t -> t` instantiated to it) emit two functions: `fn_has_<name>` (`!need(x64.avx2)`, `!need(x64.sha)` or `!need(aarch64.sha2)`, or both) for the body, and `<name>` which re-tests and tail-calls `fn_has_<name>` (trapping on `no`). Callers holding the same features, or all of them, call `fn_has_<name>` directly; `embed` + optimization hoist checks out of loops.

`cpu.sha256_rounds` is `sha256_abcd` and `sha256_efgh` for aarch64. For x86-64 it is two `sha256_two` between shuffles to and from the order that they want, and `fold` drops those shuffles between rounds. `cpu.sha256_words` is `sha256_mix` and `sha256_next`. See the [steps](../../coda/graph/vectors.md#steps-of-sha-256).

### Flat memory

64/16/8-bit flat-memory accesses use `load64`/`store64` (split by
[narrow](../../coda/graph/halves.md) on 32-bit), `load16`/`store16`, and
`load8`/`store8`. Arrays, strings above 32 bytes and static interpolation
fragments above 32 bytes use `copy`. For dynamic strings in WASI commands,
[joined_texts.lyr](joined_texts.lyr) uses `memory.copy` for the entire
fragment, including [short copies](../../tests/compiler/wasm/command/text_copies.lyr).
Other targets keep the short loop to avoid a store-forwarding penalty
of about 100 ns on x86-64. For `vec` growth, `copy` gained at most 10%
on x86-64 alone and enlarged modules, so it is omitted.
`fill` clears `stack.array` unless each read follows a write to the same item
in [an earlier step](unread_zeros.lyr). [Start data](../../coda/graph/data.md) (`"data"`)
holds deduplicated literals and fragments above 32 bytes (0 with a cursor
in Library/World, 4160 without one in Program).
[Boards](../../coda/system/README.md#a-board) refuse with `unsupported data`.

## Files

[sources.md](sources.md) follows [parts.files](parts.files) in binding order. [properties.lyr](properties.lyr) precedes the builder and centralizes per-form semantic allowlists (copyability, zero-size elements, static constants) so unknown forms refuse cleanly. `lower_expr` consults `coda_hands_on`: only loans use `lower_lent` (passing `ref`/`mut` addresses directly without a second owner), while moves (including [parts](parts.lyr)) allocate destination storage via `lower_own_room`. An array or a record with one is copied where it is taken, unless it is the only use of a `let` name ([used_once.lyr](used_once.lyr)). For [cells](../.x/spec/21-resources.md), [lower_cell_write](heap.lyr) saves an array returned by `cell.replace` into a fresh frame slot before storing, whereas `cell.get` points into the cell and copies when taken ([cell_snapshot](../../tests/compiler/coda/next/union_programs.txt): seven 37,449-word arrays fill all 1,048,572 slot bytes; [+1 word/array](../../tests/compiler/coda/next/refusals.txt) fails at the last read; [cell_snapshot_order](../../tests/compiler/coda/next/entry_array_programs.txt) tests pipe write ordering).

[Suite 75](../../tests/compiler/coda/next/replay.lyr) verifies lowered modules (`//coda/graph:verify`), evaluates (`//coda/graph:evaluate`), cross-checks the reference evaluator, compiles to Wasm and Linux x86-64, optimizes, and checks the `semantics_shift` negative control.
