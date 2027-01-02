# Goals without an end

Some aims never close, so an issue for one only grows. Each has a row here in their
place: what it wants, how to see where it stands, and what comes next. The plan of each
lives beside its code. Open an issue for one step when it needs a discussion, and change
this page with the commit that moves a goal.

| Goal | See where it stands | Plan |
| --- | --- | --- |
| [Native code is the fastest](#native-code-is-the-fastest) | [Twelve programs](../.x/bench/awfy/README.md#results-on-2-january-2027) | [Optimizations of Coda](../coda/optimizations.md) |
| [The compiler repeats less work](#the-compiler-repeats-less-work) | [Task lowering](../.x/bench/retries.md) and [dependent conversion](../.x/bench/conversion.md) | The steps below |
| [No S0 is left](#no-s0-is-left) | `git grep -l 'env\.s0\.'` | [Retiring S0](../lyren/.x/spec/32-toolchain.md#retiring-s0) |
| [Builds share verified results](#builds-share-verified-results) | [Benchmarks](../lyren/build/shared_cache.md) | [Distributed builds](../lyren/build/distributed.md) |
| [Mathematics in the dependent dialect](#mathematics-in-the-dependent-dialect) | [Library](../lyren/std/proof/README.md) | [Chapter 48](../lyren/.x/spec/48-mathematical-foundations.md) |
| [One text type](#one-text-type) | `git grep -w 'string\.view'` | [Chapter 14](../lyren/.x/spec/14-data.md#literal-ownership) |
| [Windows without WSL](#windows-without-wsl) | [Systems](../coda/system/README.md) | The steps below |

Ownership, dependent types and effects come before all of these, see the
[roadmap](../lyren/.x/roadmap.md).

## Native code is the fastest

Each program of [awfy](../.x/bench/awfy/README.md) and [std](../.x/bench/std/README.md)
shall beat C++, Rust and Blood. The target is one hundred times as fast as
`rustc -O` on the same algorithm, without slowing down compilation. No pass
may assume what is not proved, and in doubt the slower code stays.

On 31 December 2026 Lyren was ahead of both g++ and rustc in `json`, `cd`, `havlak`,
`permute`, `queens`, `storage` and `towers`, and level with them in `mandelbrot`. It was
behind the faster of the two in `nbody` (1.9 times its time), `bounce` (1.7), `sieve`
(1.6) and `list` (1.5).

On 2 January 2027 the [M2 Max run](../.x/bench/awfy/README.md#results-on-2-january-2027)
included startup for all three languages. Lyren took 1.32 times the Rust time
in `nbody` and 1.22 times in `bounce`. Start there. The ratios for `sieve`
and `list` were 0.67 and 0.88. Repeat the x86-64 run before drawing a
conclusion about those two on that target.

On 3 January 2027, [repeating the work in one process](../.x/bench/awfy/bodies.md)
put the ratios to Rust at 1.49 for `nbody` and 1.24 for `bounce` on the M2 Max.
The hot loops used 245 and 31,426 memory instructions per step and round
respectively. Rust used 52 and 17,852. Check how record fields are addressed
and reused across updates.

In [seven library workloads](../.x/bench/std/README.md#seven-library-workloads-on-2-january-2027)
on the same host, stable sorting and binary search took 6.33 and 4.98 times
the Rust time. On 3 January 2027, [matching the algorithms](../.x/bench/std/probes.md)
brought these ratios to 1.03 and 2.11 on the M2 Max. The insertion loop
compares keys directly. [Shorter copies](../.x/bench/std/probes.md#leave-each-finished-piece-in-place)
saved 4,857,510 card moves in the merge and cut sort time by a median
2.59% across 72 pairs. Keep predictable queries in the search controls.

The [order of the steps](../coda/optimizations/order.md) lists the gaps. When a float
is read only for comparison, [a covering write](../tests/compiler/coda/graph/forward.md#a-comparison-through-memory)
in the same block can remove both the first store and its NaN check,
even across a disjoint literal read. On 3 January 2027 the
[nine-function test](../.x/bench/float_stores.md) shrank by 46 Wasm
bytes, with byte-identical output on sixteen copies of the seven controls.
[Proving which loads can see a
store](../coda/optimizations/memory.md) across blocks remains open (M19). Both recursive and nonrecursive functions can now
[defer their frames](../coda/machine/framing.lyr). A loop that returns to a
block with saved registers still requires the saves on the first visit.

## The compiler repeats less work

On 2 January 2027 [frame planning](../.x/bench/README.md#planning-frames)
and [edge threading](../.x/bench/README.md#surveying-edges) began skipping
redundant scans. Their outputs matched the originals byte for byte on the
inputs listed there. The performance comparison awaits a quiet host.

On 3 January 2027 the [#6847 example](../.x/bench/retries.md#independent-matches)
went from 18 passes to two for 17 independent matches returning a `race`
with four-word captures. Three-word captures still need one pass. Both
programs emit the same bytes as a separate retry for each request.
The median generator time for four words fell by 41% with drafts and
34% without them on an Apple M2 Max.

1. Reduce repeated work when a caller appears before its callees. Keep
   the three-word case at one pass and compare with full replay.
2. At [each pause](../.x/bench/retries.md#pauses), measure the code emitted and
   the words saved across the pause. Check that cancellation still releases
   each owner exactly once.
3. For [dependent conversion](../.x/bench/conversion.md#measurements), count
   repeated comparisons and peak live records separately. Check that changing
   the last field of a nested pair still gives the same diagnostic.

## No S0 is left

S0 is the dialect that builds the compiler. It gets no new features. On 1 January 2027,
4,084 files with 939,000 lines named a module of it, and 14,101 Lyren files with 914,000
lines did not. Most of the rest is `lyren/elaborate`, `lyren/coda`, `coda/graph`,
`lyren/generate` and the tests of the compiler.

1. A workspace asks for S0 with `dialect := s0`. Done: a source is full by default.
2. A program that reads its input goes through `next_coda` and the optimizer. Done for
   Linux on x86-64 and for macOS.
3. A unit is checked against the interfaces of its modules instead of their sources.
4. Each directory moves with equal output for all of its tests: first the tools of `.x`
   and the site, then `lyren/std`, `lyren/lsp`, `lyren/build` and `lyren/cli`, then the
   compiler. Where S0 tells cases apart by a number or a flag, the port has a sum first.
   A module that the five filters of the [bridge](../lyren/modules/README.md) contain also
   needs its [S0 in the tree](../lyren/bootstrap/pinned/README.md). So do the modules of
   C0. Done for [C0](../lyren/bootstrap/c0/core/README.md),
   [scalars.lyr](../lyren/syntax/scalars/scalars.lyr) and
   [characters.lyr](../lyren/syntax/scalars/characters.lyr). Next come the contents of
   strings and the numerals in `lyren/syntax`, and then the lexer.
5. The compiler of the full dialect builds itself, and its image takes the place of C0.
   C0 is written in full Lyren and reproduces its image, but it still compiles S0 alone,
   and the five filters that write this S0 are S0 themselves.

`lyren/std/collections/words.lyr` stays until `lyren/build` moves.

## Builds share verified results

A build with a cache gives the bytes or the failure of a clean build of the same inputs,
asks others only for what it lacks, and never needs them. Sharing stays off until a
project asks for it. The lookups, the batches, the workers that hash keys and the
admission rule exist, with [proofs](../tests/dependent/shared_cache.lyr) of the model.

1. One snapshot of all inputs gives both the key and the build, also for the tools and
   for files that were looked for and not there.
2. A trust policy for restored results, and generations checked at each reuse.
3. A reader and a stale writer during an eviction, and a publication cut off halfway.
4. Measurements between two hosts over HTTPS. All numbers so far are from one machine.
5. Workers on other hosts, with the same admission rule. A late, lost or doubled reply
   may not change a result.

Steps 1 to 3 come before any claim about a cache of more than one user.

## Mathematics in the dependent dialect

[Chapter 48](../lyren/.x/spec/48-mathematical-foundations.md) has the direction:
predicative cubical type theory, resizing and classical axioms only where somebody names
them. Axioms with a [ledger](../lyren/compiler/dependent/modules.md), evidence that the
elaborator [finds](../lyren/compiler/dependent/implicits.md#registered-evidence), nested
sums, quotients, resizing with fixed points, and choice exist. So do
[rational](../lyren/std/proof/rational/README.md) and
[real](../lyren/std/proof/real/README.md) numbers, and a
[proof](../lyren/std/proof/linear/README.md) about the loops of the matrix product.

1. A statement of the [kernel rules](../lyren/compiler/dependent/judgments.md) beyond
   functions, pairs, booleans and based path induction. Next come dimension and face
   rules, composition, glued types, higher sums and usages. A second checker needs
   these rules before it can establish soundness.
2. [Nested sums](../lyren/compiler/dependent/sums.md#nested-types) through older sums
   with paths or with nested types of their own.
3. The inverse of a real number that stays away from zero, and then continuous functions.
4. A model of the SIMD product next to the one of the portable loops.

## One text type

[Chapter 14](../lyren/.x/spec/14-data.md#literal-ownership) has one name for a text:
`str` owns its bytes, `ref str` is the loan of a text or of a part, an address and a
length, and `mut str` is the loan that may grow. The tools still read `string` for the
owner and `str` for the loan, and `string.view` leads from one to the other. Cases in the
new spelling are pending.

1. The checker, the evaluator and `next_coda` read `ref string` and `str` as one type, and
   an owner is lent where a loan is expected, as [an array is as a
   slice](../lyren/.x/spec/10-elaboration.md#borrowed-views). No source changes yet.
2. One commit renames all sources by a program: `str` to `ref str`, then `string` to
   `str`, `string.view x` to `x`, and the modules `string` and `str` become one. It has to
   land while nobody else has open work, since it touches most files.
3. `ref (vec a)` and `slice a` become one type in the same way.

## Windows without WSL

`lyr.exe` shall need neither WSL nor a compiler, linker or SDK of others.

1. Done: `lyr build --target x64_windows` writes a PE program that reads, prints and ends
   with a status, and [CI runs it](../tests/compiler/coda/windows/README.md) on Windows.
2. Files, folders, arguments, the clock, random bytes and processes, as further rows of
   [the lifter](../coda/lift/README.md). Paths and arguments are UTF-16 there, and a text
   that is none is reported. [units.txt](../tests/compiler/coda/windows/units.txt) lists
   what each unit lacks first.
3. One operation that starts a program with its arguments, variables, folder and three
   streams takes the place of `fork`, `dup` and `exec` in the driver on every system.
   Then `lyr.exe` checks, formats, runs and builds a workspace.
4. `x.ps1` runs it without WSL.
5. `aarch64_windows` with the same system layer.

Lyren writes the whole file with its import table, names functions of the system as those
of C, and links no C runtime.
