# Compiler boundaries

## Current compiler

The [C0 core](../bootstrap/c0/core/) implements a subset of
[S0 revision 7](../.x/spec/s0/).
Its library (`//bootstrap:core`) and self-build entry (`//bootstrap:compiler`)
stay in [bootstrap](../bootstrap/). The [compiler package](.config.lyr)
defines the following tools. From the repository root, `lyr build //compiler:lower`
builds the Linux emitter as a B0 program. To compile the example straight
to ELF, use `lyr build //compiler:example --profile release`.

| Target | Input and output |
| --- | --- |
| `//compiler:example` | [Example program](examples/example.lyr) that writes A and LF |
| `//compiler:check` | [Check declarations](check_entry.lyr) without requiring `main` |
| `//compiler:lib` | [Compile exports](library_entry.lyr) to entry indices and B0 |
| `//compiler:dependent` | [Check dependent terms and universe levels](dependent/) |
| `//compiler:specialize` | [Specialize a dependent program](dependent/specialize.md) to S0 |
| `//compiler:types` | [Report checked occurrences](types.lyr) in a source fragment |
| `//compiler:cost` | [Report effects and arena bounds](#effects-and-arena-cost) of each function |
| `//compiler:fold` | [Fold constant expressions](opt/fold.lyr) in B0 |
| `//compiler:lower` | [Lower B0][lower] to static Linux x86-64 ELF |
| `//compiler:native` | [Compile source][native] to the same ELF format |
| `//compiler:darwin_object` | [Lower B0][darwin] to Mach-O for the macOS linker |
| `//compiler:wasm1` | [Lower B0](backends/wasm/) to a core module |
| `//compiler:wasi` | [Lower B0](backends/wasm/) to a WASI Preview 1 command |

[lower]: backends/native/lower_entry.lyr
[native]: backends/native/compile_entry.lyr
[darwin]: backends/native/darwin_arm64.md

No target writes LLVM IR. [One did](https://github.com/lyren-lang/lyren/issues/3094)
until December 2026, but no build needed it. [Coda](../../coda/README.md) makes the
programs without LLVM, and LLVM IR says less about traps and memory than a module of
Coda does.

The [native replay](backends/native/#native-bootstrap-check) compares successive
compiler and backend generations. The [standalone build](standalone/) first
compiles the Linux backend from source, then runs the resulting B0 image
on itself to produce a native backend. The [saved image](../../tests/bootstrap/lower.b0)
serves as a comparison fixture. The compiler tests use
[native suites](../../tests/compiler/suites.lyr). `--all N` runs those without
a browser [N at a time](../../tests/compiler/schedule.lyr) in the order their
needs allow. The [workspace driver](../build/#run-lyr)
runs native filters.

## Checked S0 occurrences

`types.lyr` reuses C0's fragment analysis. Run `lyr types FILE` to inspect a
single file without requiring a `main` function or running any user code.
Analysis must succeed for the whole fragment before any facts are emitted.

Each LF-terminated row contains three tab-separated fields in source order.
The first is the zero-based byte offset in the exact input, followed by the
identifier spelling and its checked type. For example, the fragment
`let same : u32 -> u32 := | x -> x` produces

```text
4	same	u32 -> u32
27	x	u32
32	x	u32
```

Bindings and uses have separate rows. Local annotations, inference and
product patterns all use the resolved type at that occurrence. Functions
and payload constructors include the input and result types. A nullary
constructor has its parent type. Type names, keywords and wildcards do
not have rows of their own.

A local can have the name of a declaration. Then its row ends in an empty column and a
`0`, which say that it has no declaration and no clause.

A file can [import](../build/packages.md#one-file) from others. The rows are
those of the file alone, with the offsets in it.

The [LSP](../lsp/) queries the same unit for the open snapshot and
converts byte offsets to UTF-16 positions. The packaged filter accepts at most
2,883,583 bytes of non-NUL ASCII source and resolves only what it reads.

## Steps of a block

A [block](../.x/spec/s0/blocks.md) holds the steps of a sequence without
parentheses and semicolons. Only their columns tell where one starts and where the
sequence ends. [steps.lyr](steps.lyr) finds the signs that C0 draws there, for a
tool that finds the tokens on its own. The [formatter](../fmt/README.md#s0), the
[choice of a grammar](dependent/README.md#selecting-a-grammar) and the lexer of the
[dependent checker](dependent/README.md#grammar) import it.

A tool finds the tokens itself, since each one skips texts and comments in its own
way. It calls `advance` at each token, with the state that `follow` gave for the
last one. Then `blocks` and `groups` tell how many of them are open there. The
number that `advance` returns stands for the signs that C0 draws before the token.
`closed` counts the parentheses in it, and `role_of` tells whether a block opens or
its next step starts. A lexer that knows the column of its token calls `signs` and
`regroup`, of which `advance` consists.

The open blocks stand in a `reading`. `fresh` allocates one for a number of blocks.
A tool with an arena of its own can also give `restart` a place there with `room`
for them. A full reading opens no other block.

## Effects and arena cost

[cost.lyr](cost.lyr) also follows C0's analysis, then reads the B0 code
C0 emitted for each function. It prints nothing unless the whole
fragment checks. Each LF-terminated row has five tab-separated fields in
declaration order: the byte offset of the declared name, the name, the
effects of one call, and upper bounds on its allocation requests and on
the arena bytes they reserve. A clause name gets one row per overload.

```text
382	child	{alloc}	1	48
429	scenario	{alloc}	2	80
548	main	{alloc, read, write}	3	unknown
```

The effects list alloc, read and write in that order, each at most once
however often a call requests it. Requests and bytes include callees, also
those that the function jumps to in tail position.
Sequential code adds them, and a choice takes the larger count and the
larger size separately. C0 never frees the arena during a run, so the
bytes are also the most a call can add to the arena's peak. Its frames
are not counted.

A bound is unknown when an allocation size is not a constant right
before the allocator call, when a function with any allocation also
loops, or when an allocating call recurses. A size passed as an argument
is therefore unknown even when every caller supplies a constant.
Effects do not list traps. At most 512 functions fit.

On Linux x86-64, `lyr build //compiler:cost --profile release` at the
root writes `.work/release/compiler/cost`, which reads one source on
stdin. On Apple silicon, join the [files of C0](../bootstrap/c0/core.files)
and `cost.lyr` with [join.sh](../../.x/join.sh), compile them with the native
C0, then lower and link the image with the [Darwin backend][darwin].

## Optional constant folding

The [native folder](opt/fold/main.lyr) reads a [B0](../bootstrap/b0/) image
and writes another with the same memory. Build it from the repository root
after boot. The input and output files must be distinct.

```bash
lyr=$(cat .work/boot-path)
"$lyr" build lyren/compiler/opt/fold/main.lyr --out .work/fold
.work/fold < program.b0 > folded.b0
```

The [division suite](../build/tests/division.lyr) builds this tool and
runs the resulting images. The [bootstrap folder](opt/fold.lyr) remains
the source of `//compiler:fold` and of the C0 and Wasm replays. See the
[route checks](../build/retirement.md#b0-constant-folding).

Both tools validate every record before emitting an image. Invalid images
exit 1 with no output. An input longer than 65,536 instructions instead
writes the line `image limit` to stdout and exits 1.

The pass tracks known words at the top of the stack through Const,
Dup and Drop. Combining two known operands writes the result at the first
push, replaces the second push with Dup and replaces the operator with Drop.

For an unknown word `x`, the pass can combine a chain of additions and
subtractions or a chain of multiplications. For example, `(x - 48) + 65`
becomes `x - 4294967279` in wrapping 32-bit arithmetic. Keeping the first
operator preserves underflow if `x` is missing. The second constant stays
in place and Drop consumes it.

Both rewrites preserve PCs, fuel and the stack depth at every instruction.
Tracking stops at control transfers, their targets, side effects, untracked
stack operations and division or remainder by zero. The
[scalar cases](../../tests/compiler/folding/cases.lyr) specify exact images,
input, exit status and output. The [Wasm replay](../../tests/compiler/wasm/)
checks the same cases before and after folding on both Wasm targets.

### Measurement

The [native fold suite](../../tests/compiler/fold/) runs under the
[native replay](../../.github/workflows/check.yml). It checks the
65,536-record limit and compares the output, four memory bytes and unread
input at every fuel budget from 0 through 14 using a test-only lowerer.

The [measurement](../../tests/compiler/fold/measure.lyr) alternates 21
process pairs and checks each output. It includes process launch and file
I/O. Pass time covers folding and image transfer. It excludes compiling the
optimizer and lowering the two programs. To repeat it, run the
[native runner](../../tests/compiler/native/README.md#build) with
`--only "4 8 21" 2`. Suite 8 prints the times in microseconds. Suites 4 and
21 check the portable and native executions of the scalar cases.

One [Linux x86-64 run][baseline] on a shared worker at `3e516b549` gave
these results. Folding keeps the B0 image length fixed.

[baseline]: https://github.com/lyren-lang/lyren/actions/runs/52246502861/job/161567676908

| Input | Folds | Image bytes | Median before | Median after | Pass |
| --- | ---: | ---: | ---: | ---: | ---: |
| 8,192 division and remainder trees | 16,384 | 245,769 | 888 | 912 | 3,475 |
| 20,000 countdown steps | 2 | 1,429 | 488 | 494 | 173 |
| C0 compiling digit.lyr and decimal.lyr | 1,028 | 183,714 | 6,076 | 6,031 | 1,955 |

The median changes are small relative to the cost of the pass. Keep folding
opt-in. Shared-worker measurements set no performance thresholds.

The emitted program can grow or shrink. At the same revision, passing
[compiler.b0](../bootstrap/c0/core/compiler.b0) directly and then through
`fold` to the packaged `wasm` gave 498,032 and 492,512 bytes. With the
Linux x86-64 emitter `lower` the ELF grew from 264,515 to 266,819 bytes.

## Native layouts

[layout/](layout/) computes native profile 1 sizes, alignments and niches
of fin, option, pair, box and scalar representations and checks declared
representation witnesses. Its reader validates foreign bytes of fin,
boolean, integer, float and option values before they become typed values
and plans the drops of the active alternative. It is a plain S0 library without a front end yet.
[Suite 36](../../tests/compiler/layout/) probes it on the layout
scenarios and against the finite codec model.

## Longer-term compiler boundary

The full compiler remains unimplemented. Its intended responsibilities include

- Consume versioned syntax and resolve names, scoped grammars and overloads.
- Elaborate into explicit terms. Track effects, borrows, linear use and
  outstanding proof obligations.
- Recheck generated evidence in a small kernel. Exclude unfinished terms
  from executable output.
- Erase only information proved irrelevant at runtime. Compute layouts and
  lower to [Coda](../../coda/) through one translation layer.
- Publish interface summaries separately from private bodies. Preserve
  original source locations for tooling.

Coda must remain usable without any compiler, editor or Lyren standard
library import. See the [architecture notes](../.x/spec/00-design.md).
