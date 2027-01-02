# History of the workspace tool limits

The [size checker](tool_sizes.lyr) holds the current limits in KiB.
The notes below record why earlier limits changed.

Comparing S0 library bodies in lyren/build/body_keys.lyr brings lyr to
970 KiB on x86-64 Linux. The body_key filter checks wide units like check.

Every executable of the package has a row, in the order of the bytes of the
names. The number is its limit in KiB, a quarter or more above its size of
2026-12-25. check and lyr-check are one file. The statement forms of fuzz_program,
see lyren/fuzz/program/forms.lyr, take a third more than it had below 64 KiB.
What lsp_check tells of a verdict, see
lyren/elaborate/refusals.lyr, takes a few KiB, and the words for it 40 KiB of
lsp_syntax. Those for a private part of a public name take 2 KiB more, which its
earlier limit of 128 KiB did not hold. The tasks on other workers, see
lyren/generate/away.lyr, take 14 KiB of next_generate. next_run grew by 35 KiB
in the night after it and filled its earlier limit of 512 KiB but for 151 bytes.
Loop state transfer and resumption in lyren/interpret/guards.lyr and pauses.lyr
bring next_run to 674493 bytes on x86-64 Linux, above 656 KiB.
Resuming nested scopes and racing submitted tasks in lyren/generate/queues.lyr
bring next_generate from 1447154 to 1467570 bytes on x86-64 Linux.
Finding an arm that lacks its parentheses, see lyren/lsp/cut_arms.lyr, takes 20 KiB of
lsp_syntax, which had room for 14 below 176.
What lyr says to an editor of a unit in the full dialect takes 6 KiB, and its earlier
limit of 736 KiB had room for 4. Finding the files of a large unit without a copy of
each list and of files for other modules, see lyren/cli/links.lyr, takes 8 KiB of it,
where 4 were free below 928.
next_collect came within 2 KiB of its limit of
160 KiB, and the search for functions that hand an input on, see
lyren/generate/fillers.lyr, takes 5. What plan says to a person instead of a number,
see lyren/build/plan/reports.lyr, takes 7. lsp_parse came within 6 KiB of its limit
of 224 KiB, and finding steps and constructors that lack their parentheses, see
lyren/syntax/ungrouped.md, takes 9. compile_wasi came within 5 KiB of its limit of
128 KiB, and imports, see coda/graph/imports.md, take 17.
The types and calls of references, see coda/graph/references.md, took 13 more. They
take 20 of optimize, which had room for 17 below 320.
x64_linux had room for 8 below 256, and reading and checking them, beside the system
calls of coda/system/README.md, takes 13. Programs that call functions of C, see the same
page, take 15 more, and its limit of 288 had room for 11.
The pass thread also takes the edges of a switch, see coda/graph/thread.md. That costs
optimize 9 KiB, where 7 were free.
embed counts the calls of a function, see coda/graph/embed.md, so Coda writes more code
in place of calls. The tools take up to 12 % fewer instructions for it. That costs link
10 KiB, lsp_parse 20 and next_arms 28, where 9, 11 and 15 were free.
The passes frames and once, see coda/graph/frames.md, cost optimize 45 KiB, where 21
were free.
The tables of 384 declarations, see lyren/generate/arena.lyr, take 6 of next_collect.
embed goes round a third time, once the other passes have made the functions lighter, see
coda/graph/README.md. The tools take up to 4 % fewer instructions for it. That costs
x64_linux 16 KiB, where 7 were free, and leaves lsp_syntax and next_collect one.
Moving values along glued types, see lyren/compiler/dependent/glue.lyr, takes 11 KiB of
lsp_render, which holds the checker and had room for 9 below 352.
compile_component is new, see coda/component/README.md. It has the verifier and the
compiler of compile_wasi, the pass uncalled and the world, and takes 67 KiB more.
The precedence graph, mixfix grouping and typed expansion bring lsp_parse
within 8 KiB of its earlier limit of 272 on x86-64 Linux. On 2026-12-27 it had 956 bytes
more than the 288 KiB behind it, after changes to the tree and to the passes of Coda.
lsp_names is new, see lyren/lsp/occurrences.lyr. It has the walk over names of
next_groups and so about its size.
The layout of chapter 24, frames and the graph of calls, see lyren/coda/frames.lyr, take
203 KiB of next_coda, which had 499 of its 544.
The blocks of Markdown pages, see lyren/fmt/markdown.md, and the known roots of
lyren/build/dialect.lyr take 17 KiB of lyr, which came within a few of 928.
The instances of generic declarations and the worklist, see lyren/coda/instances.lyr,
take 80 KiB more.
The clock and the division of words of 64 bits, see coda/lift/shapes.lyr, take 10 KiB of
lift, which had 9.
Each function begins at a multiple of 32, see coda/arch/x64/README.md#places-of-code. That
makes the tools 2 to 3 % larger: lsp_check by 30 KiB and specialize by 8, where 21 and
7 were free.
The drafts of functions, see lyren/generate/drafts.lyr, take 9 KiB of next_generate,
which had 12.
Specializing the cleanup of returned owners, Boolean arms and
reserved record fields brings lsp_parse to 309 KiB on x64 Linux.
Vectors, see coda/graph/vectors.md, take 34 KiB of compile_wasi, which had room for 32
below 192.
The texts of the functions on floating numbers, see coda/lift/reals.lyr, take 13 KiB of
lift, which had none left.
Planning cleanup for array and vec elements brings lsp_parse to
323 KiB on x64 Linux. Each push needs both a refusal and an exit path.
embed takes the calls that fit a function and not all or none, and a function with a
single call always moves, see coda/graph/embed.md. That brings lsp_parse to 344824 bytes
on x86-64 Linux, 760 above 336 KiB. next_coda and next_generate lose 140 KiB and more.
Every tool that reads a module also takes Wire v2, see coda/graph/wire.md. Its reader and
the checks of its tables take 64 to 67 KiB of compile_component, compile_wasi,
x64_linux and optimize.
Writing the imports that a file lacks, see lyren/cli/import_lines.lyr, takes 29 KiB of
lyr, which had 21.
Keeping small records in memory, see lyren/build/native/README.md#records, and comparing
the files of a unit with its key, see lyren/build/body_keys.lyr, take 24 KiB of lyr,
which had 12.
Floats and vectors in registers of their own, see coda/arch/x64/README.md#floats-and-vectors,
take 87 KiB of x64_linux.
The bodies of 21 more imports of a process, see coda/lift/bodies.lyr, take 28 KiB of
lift, which had 13.
The heap of boxes and vecs and the drops of their owners, see lyren/coda/drops.lyr,
take 261 KiB of next_coda more.
The operations on atomic cells, see lyren/generate/atomics.lyr, take 9 KiB of
next_generate, which had 158 bytes.
The kernel counts the uses of an input, see lyren/compiler/dependent/kernel_uses.lyr.
That takes 6 KiB of lsp_render, which holds the kernel and had room for 1 below 368.
The ends of a path have uses too, see lyren/compiler/dependent/kernel_ends.lyr. That takes
5 KiB of specialize, which holds the kernel as well and had room for 1 below 368.
Delaying calls and replaying each argument in lyren/compiler/dependent/calls.lyr
brings specialize to 395648 bytes on x86-64 Linux, 2432 above 384 KiB.
Checking bindings and visits in lyren/compiler/dependent/kernel_uses.lyr brings
specialize to 411144 bytes on x86-64 Linux, 1544 above its 400 KiB limit.
The forms of AVX2 and two vectors in one register, see coda/arch/x64/README.md#avx2,
take 40 KiB of x64_linux, which had room for 23.
Features of the processor, see lyren/coda/features.lyr, take 10 KiB of next_coda, which
had room for 7.
The time and random bytes of a program for a processor, see lyren/coda/native_figures.lyr,
bring next_coda from 1,074,927 bytes on x86-64 Linux to 1,204,287, of which their own code
is a few KiB. The size jumps by 123 KiB once the function that holds the parts passes some
size, wherever in it they stand. It had room for 8 KiB after that.
Packing small squares, see lyren/compiler/dependent/products.lyr, brings
lsp_render to 394564 bytes on x86-64 Linux, 1348 above its 384 KiB limit.
Reading and printing index roles, see lyren/elaborate/index_arguments.lyr,
brings lsp_settle to 629800 bytes on x86-64 Linux, 7208 above 608 KiB.
The layout of a sum of names, see lyren/elaborate/layouts.lyr, takes 1 KiB more, and
254 bytes were free below 624.
With Wire v2 alone, lift takes 263934 bytes on x86-64 Linux including the calls
that start other programs on macOS, see coda/lift/README.md#other-programs-on-macos.
That leaves 80130 bytes below 336 KiB.
Reading groups of inputs without a sign, see lyren/compiler/dependent/pairs.lyr, brings
lsp_render to 410348 bytes on x86-64 Linux, 748 above its 400 KiB limit.
Choosing which constants of a function share a local, see coda/graph/locals.lyr, takes 10
KiB of compile_component, which had room for 12 below 368.
Owned memory in the text of a module, see coda/graph/owned.md, takes 25 KiB
of compile_wasi and 39 of optimize, which had 24 and 22. The rules for it are in verify
alone.
Values on the stack of WebAssembly, see coda/graph/webassembly.md, take 35 KiB of
compile_wasi and 36 of compile_component, which had 29 and 48.
The calls of macOS for slices, closes and the clock, see
coda/lift/README.md#on-macos, take 11 KiB of lift, which had 7.
The programs in raw texts, see lyren/fmt/texts.lyr, take 19 KiB of lyr, which had 23. A
build with Nix keeps longer paths and came 3 bytes above 1,088 KiB.
Writing the components of a spread out, see lyren/elaborate/spreads.lyr, takes 17 KiB
of lsp_parse, and chains and extractors take 9 more. They bring it to 375420 bytes on
x86-64 Linux, which leaves 1412 below 368 KiB.
Naming the rule of operators that a unit breaks, see lyren/lsp/notations.lyr, takes 5 KiB
of lsp_syntax, which had room for 1.7 below 240.
Laying out many sources in one run, see lyren/fmt/next.lyr, brings fmt_next to 230733
bytes on x86-64 Linux, 1357 above its 224 KiB limit.
The bodies of the imports that start other programs, see coda/lift/starts.lyr, take 44
KiB of lift, which had room for 11 below 224. The four programs that call the system go
through Coda with them. That takes 361 KiB from lyr, 113 from editor, 72 from lyr-tools
and 54 from lsp, whose limits were 1,152, 320, 192 and 160.
Finding loops that can run in lanes and writing them, see coda/graph/vectors.md, takes
76 KB of optimize, which had 14 below 704 KiB. The limit leaves it 36 again.
Writing owned memory in both formats, see coda/graph/owned.md, brings optimize to 656534
bytes on x86-64 Linux, 1174 above its 640 KiB limit. It has the writer of each format.
The bodies of the imports that wait or use a socket bring lift to 307303 bytes on x86-64
Linux, which leaves 20377 below its limit of 320 KiB.
The text of f64_root, see coda/lift/reals.lyr, brings lift to 327799 bytes on x86-64
Linux, 119 above that limit.
Reading the signatures of stored functions once the sums have a layout, see
lyren/generate/signatures.lyr, brings next_collect to about its 192 KiB limit on x86-64
Linux. A longer version of that had 199183 bytes.
Naming the input that needs `@ 0` in E49, see blame in lyren/compiler/dependent/uses.lyr,
takes 5 KiB of lsp_render, which had room for less than 1 below 416.
Boxes of types, see maps_back in lyren/compiler/dependent/glue.lyr, take about 11 KiB of
each tool with the checker. That is all the room that specialize had below 416.
The sentences about the clauses of handlers, see lyren/lsp/clauses.lyr, bring lsp_syntax
from 260895 to 278055 bytes on x86-64 Linux, 7719 above its 264 KiB limit.
Reading bytes side by side as one word, see coda/graph/gather.lyr, brings optimize to
696270 bytes on x86-64 Linux, 8142 above its 672 KiB limit.
Asking in front of a loop whether its addresses are inside, see coda/graph/assured.md,
brings optimize to 822238 bytes on x86-64 Linux, 3038 above its 800 KiB limit.
Passing a word of 64 bits whole over calls, see coda/graph/wholes.md, takes 24608 bytes
of optimize on x86-64 Linux.
With one pure operation lifted from a branch, see coda/graph/hoist.lyr,
optimize takes 852838 bytes on x86-64 Linux, 870 above its 832 KiB limit.
Rows of function types, see lyren/compiler/dependent/rows.lyr and written_rows.lyr,
take 9.7 KiB of lsp_render, which holds the checker and its printer and had room for
6.8 below 432.
Reading the block of a handler, see lyren/syntax/scopes.lyr, brings lsp_parse to 395949
bytes on x86-64 Linux, 2733 above its 384 KiB limit.
The reason of two regions that do not meet, see lyren/elaborate/apart.lyr, takes 2 KiB
of lsp_settle. It brings it to about 651374 bytes on x86-64 Linux, which would have
left less than 4 KiB below 640 KiB.
Following what a cell gives back and the earlier writes of a place, see
lyren/elaborate/regions.md, brings lsp_check to 1246413 bytes on x86-64 Linux, 1229
above its 1,216 KiB limit.
Gathering the imports of a group into lists, see lyren/fmt/gather.lyr, takes 14 KiB of
fmt_next, which had room for 14.6 below 240 KiB.
The sentences about locks, copies and lost loans, see lyren/lsp/barred.lyr, and those
of lyren/lsp/later.lyr need more than the 6 KiB that lsp_syntax had left below 288.
Writing out templates, see lyren/elaborate/templates.lyr, takes 17 KiB of lsp_parse,
which had room for 13 below 400.
Finding the names that one unit spells in several ways, see lyren/elaborate/names.md,
takes 18 KiB of lsp_parse with the letters and marks of Unicode.
The types char, rational and expr with what a refusal says of them, see
lyren/elaborate/characters.md and quotes.md, take 8.1 KiB of lsp_settle and 3 of
lsp_syntax, which had room for 7.4 below 664 and 2.6 below 312. Writing out quotations
brings lsp_parse above its limit of 448 KiB. The text of all expansions for lyr expand,
see lyren/elaborate/expansions.md, takes 15 KiB of it, which had room for 12 below 480.
Facts from the arms of a match (lyren/prove/session.lyr) and checks that may
stop a program (lyren/elaborate/leaving.lyr) add about 27 KiB to lsp_settle.
With write tracking in lyren/elaborate/observations.lyr the tool measures
715264 bytes on x86-64 Linux, 18944 above the 680 KiB limit.
That leaves 59 bytes below 704 KiB on 28 December. Keeping types of a higher level out
of the place of {b : type 0}, see lyren/elaborate/universes.lyr, takes 72.
Writing calls and functions with dictionaries in braces as ordinary ones, see
lyren/elaborate/implicits.lyr, takes about 10 KiB more.
Reading lists of imports, env.package and the scopes {super} and {package}, see
lyren/compiler/dependent/modules.lyr, brings specialize to 447546 bytes on x86-64 Linux,
5178 above its 432 KiB limit.
Numbers with a name, see lyren/elaborate/indices.md, take 2 KiB of the module of
lsp_check before the passes. They let the first embed copy the calls of one more weight, see
coda/graph/embed.md#a-small-change-can-move-a-whole-weight. That brings it from 1273196 to
1361410 bytes on x86-64 Linux.
Calls that may overlap, see lyren/elaborate/alone.lyr, take 5 KiB of the module of
lsp_check and bring it to 1388572 bytes, which leaves less than 4 KiB below 1360.
An input in braces that waits for the argument that tells it, see
lyren/compiler/dependent/implicits.lyr, brings lsp_render to 459798 bytes on x86-64 Linux,
1046 above its 448 KiB limit. lsp_parse had 687 bytes left and fmt_next 1388.
Writing out values with their types, see lyren/elaborate/ascriptions.lyr, takes 4 KiB
of lsp_parse, which had 3 left below 560.
Taking the results of earlier runs from a log, see coda/graph/memo.md, brings optimize to
869365 bytes on x86-64 Linux, 9205 above its 840 KiB limit.
Declared sums in the payloads of others, see lyren/compiler/dependent/nested.lyr, take
43 KiB of lsp_render and of specialize, which hold the checker and had room for 31 and
22.
Pointwise and componentwise proofs in lyren/compiler/dependent/implicits.lyr add
11304 bytes to lsp_render and 11272 to specialize on x86-64 Linux. They had room
for 10178 and 1254 bytes respectively.
The greatest numbers of the parts of an address, see coda/machine/uppers.lyr, take
10.8 KiB of x64_linux, which had room for 8.9 below 672.
Squares in lyren/compiler/dependent/higher.lyr and their faces bring lsp_render
to 529934 bytes and specialize to 522506 on x86-64 Linux, above 512 and 496 KiB.
What makes a module for WebAssembly short, see coda/graph/webassembly.md, takes compile_wasi
to 578222 bytes and compile_component to 621831 on x86-64 Linux: locals for several values,
tables of branches, the room as an input and values that are 0 or 1. The passes spare,
unread and rank bring optimize to 882967 bytes, which leaves only 1769 of 864 KiB.
The WASI compiler also selects a cheaper analysis for large inputs to stay within fuel.
absorb copies more calls in a small module, see coda/graph/embed.md#small-modules. That
brings lsp to 112573 bytes on x86-64 Linux and lsp_hover to 72337, which had 74207 and
57207.
Reading an ordinary string again whose hole the end of its line leaves open, see
lyren/lsp/error_tokens.lyr, adds 4455 bytes to the B0 image of lsp_syntax, which had
3307 bytes left below 320 KiB on x86-64 Linux.
The shared poll import diagnostic in lyren/generate/report.lyr brings
next_collect from 229305 to 229409 bytes on x86-64 Linux, 33 above 224 KiB.
Emitting Promise signatures and calls, see lyren/generate/promises.lyr,
brings next_generate from 1472910 to 1477846 bytes, 3286 above 1440 KiB.
Submitting tasks from arms, attempts and providers, see lyren/generate/queues.lyr, brings
next_generate from 1490734 to 1491406 bytes on x86-64 Linux, 462 above 1456 KiB.
The wait of a command, see coda/component/figures.lyr, brings compile_component to 656105
bytes on x86-64 Linux, 745 above its 640 KiB limit.
The connections of a command, see coda/component/sockets.lyr, bring compile_component to
695089 bytes on x86-64 Linux, 6961 above its 672 KiB limit.
Preview 2 TCP, name lookup and shared polling in coda/component/sync_net.lyr
bring compile_component to 753661 bytes on x86-64 Linux, 32765 above 704 KiB.
Fixed storage and tail guards in lyren/generate/vec_storage.lyr bring next_generate
from 1503918 to 1511563 bytes on x86-64 Linux at 0e54c12d3e, 4235 above 1472 KiB.
The core Wasm writer (coda/graph/compile_main.lyr) takes 449118 bytes
on x86-64 Linux. The CLI uses it for libraries without a command entry.
Stopping a run for a debugger, see lyren/interpret/watch.lyr, brings next_run from 687475
to 694285 bytes on x86-64 Linux, 6157 above its 672 KiB limit.
lyr dap, see lyren/cli/dap.md, brings lyr from 926288 to 974472 bytes on x86-64 Linux,
24200 above its 928 KiB limit.
B0 handoff, tracing and leased workers bring lyr on x86-64 Linux from
975848 bytes at f7e9a7a5d0 to 1052367 with the same tools, above 1024 KiB.
Tracking task-scope providers across spawn, match, join, race, await and failures,
see lyren/elaborate/regions.md, brings lsp_check from 1439736 bytes at 063117b6ac
to 1443056 bytes on x86-64 Linux, 1264 above its 1408 KiB limit.
The hints for mut before a call, see lyren/lsp/verdicts.lyr, and for the parentheses
around the constructor of a new type, see lyren/lsp/uneven.lyr, each bring lsp_syntax
above its 328 KiB limit on x86-64 Linux, to 335941 and 335917 bytes.
Minimal terms-and-claims export, see lyren/compiler/dependent/export.lyr and
lyren/cli/proofs.lyr, brings specialize to 565838 bytes (above 528 KiB) and lyr to
1065316 bytes (above 1040 KiB) on x86-64 Linux.
Saying why a let of a call keeps the type of its first use, see
lyren/elaborate/reasons.lyr, brings lsp_syntax to 341160 bytes on x86-64 Linux, 1192
above its 332 KiB limit.
Following a number from one write to the next, see lyren/elaborate/written.md, took
11880 bytes of lsp_settle on x86-64 Linux when it was measured first. Without it the
tool has 749314 bytes at bab34ab82d, 4350 below 736 KiB.
Keeping rax and rdx for products on x86-64, see coda/machine/spots.lyr, brings
lsp_settle to 771876 bytes at 0de42c6d04, 1828 above 752 KiB.
Separate compilation of large full-dialect units, see lyren/cli/separate.lyr, adds
coda_link (65508 bytes on x86-64 Linux), next_split (70242 bytes), brings lyr to
1078571 bytes (2773 below 1056 KiB), and brings next_coda to 1568441 bytes
(61113 above 1472 KiB, including native host.variable).
Carrying the facts of a pure test across a call, see lyren/elaborate/predicates.lyr,
brings lsp_settle to 777172 bytes on x86-64 Linux, 3028 above 756 KiB.
coda_finish takes the runtime helpers and the writer out of next_coda, see
lyren/coda/README.md. They have 510978 and 1175929 bytes on x86-64 Linux, where
next_coda had 1493049. With what lyren/coda/closing.lyr makes, too, coda_finish has
978392 bytes and next_coda 1201902. coda_lower takes the functions of the source out of
next_coda, which leaves 318842 bytes there and gives 1134246 to coda_lower.
Starting programs and waiting for them on Linux (lyren/coda/programs_rt.lyr)
brings coda_finish to 1060129 bytes on x86-64 Linux, 11553 above 1024 KiB.
The functions of lyren/coda/later.lyr bring it to 1055247 there, 10 KiB below that limit,
and coda_lower from 1508282 bytes to 1185382 together with the line --called.
next_finish takes the entry and the helpers out of next_generate, see
lyren/generate/finish.lyr. It has 364386 bytes there and leaves 1250370.
Naming the callee input for an argument with extra effects, see lyren/lsp/effects.lyr,
brings lsp_syntax to 346087 bytes on x86-64 Linux after the scope changes in names.lyr,
2023 above its 336 KiB limit.
The sentence and the repairs for a handler that answers part of a host effect, see
lyren/lsp/effects.lyr, bring lsp_syntax above its 334 KiB limit on x86-64 Linux.
Before the handler change, suggesting only names in scope (lyren/lsp/names.lyr) brought
lsp_syntax to 342829 bytes on x86-64 Linux, 813 above its 334 KiB limit.
Treating the clauses behind a loop like the arms behind a match, see
lyren/lsp/outer_arms.lyr, brings lsp_syntax to 349823 bytes on x86-64 Linux, 1663
above its 340 KiB limit.
Squares in nested sums, see lyren/compiler/dependent/nested_squares.lyr,
bring lsp_render to 562619 bytes on x86-64 Linux, 5563 above 544 KiB.
Reading 19-bit source offsets while preserving 14-bit name numbers in
lyren/syntax/arena.lyr brings lsp_syntax to 355793 bytes on x86-64 Linux,
3537 above its 344 KiB limit.
The sentence for an async function whose state holds itself, see lyren/lsp/verdicts.lyr,
brings lsp_syntax from 360333 to 360733 bytes there, 285 above 352 KiB.
Planning the payloads of a bare fail brings next_coda to 360551 bytes,
103 above 352 KiB. Specializing declarations for polymorphic inputs
adds 24456 bytes. With checked field moves and shared input places,
next_coda takes 401431 bytes on x86-64 Linux at 88ddf29d09.
After the array sizing changes it takes 409831 at 99b173991c.
Replaying disjoint field captures before loading moves brings it to 411159.
On x86-64 Linux, specialize takes 590561 bytes at 59a8eaf190. Opening
checked call prefixes once brings it to 589977, 153 above 576 KiB.
Moving entry selection to coda_lower in 78967d9035 leaves room for recursive
constants in next_coda. On x86-64 Linux it takes 397595 bytes at 61ba65a50b
and 400675 at f5ff3ca578, still below 404 KiB.
optimize_origins is optimize with coda/graph/origins.kept.lyr and without the crew, and
x64_linux_origins is x64_linux with coda/arch/x64/trail.kept.lyr.
Cancelling the tasks of a group that never began (lyren/coda/lost_groups.lyr) and
cleanup failures of several words (lyren/coda/lost_works.lyr) bring coda_finish from
1177359 to 1185135 bytes on x86-64 Linux, 5487 above 1152 KiB.
The functions of scopes and of requests to links (lyren/coda/later.lyr) leave coda_lower,
which had more functions than coda/lift takes, and bring coda_finish to 1242679 bytes.
Pointers to whole values and to the places behind names and calls
(lyren/coda/pointed_wholes.lyr, place_loans.lyr) bring next_coda from 412778 to 422394
bytes there, 8698 above 404 KiB.
Holding a loan of a record by the addresses of its places (lyren/coda/lent_views.lyr)
adds 13 functions to coda_finish and brings it from 1219367 to 1328023 bytes on x86-64
Linux at a8cae8a64d, 66455 above 1232 KiB. With functions at all types behind other
names (lyren/coda/other_names.lyr) next_coda has 427242 there, 1258 above 416 KiB.
Calls that give a provider run in place (lyren/coda/given_providers.lyr), and blocks
that lend end later (lyren/coda/kept_blocks.lyr): 438778 bytes, 4602 above 424 KiB.
coda_close takes all but the runtime helpers and the writer out of coda_finish. They
have 816743 and 813016 bytes on x86-64 Linux, where coda_finish had 1219367.
Following the helpers that spawn into the scope of a caller, see
lyren/elaborate/submissions.lyr, brings lsp_check from 1281056 to 1513620 bytes there.
Most of that, and of what lent_views.lyr took, came from the size of a state that was
no number for Coda any more. Since coda/graph/answers.lyr adds such sizes, lsp_check
has 1289829 bytes, coda_lower 1129409, coda_finish 797012 and compile_wasi 401195.
Following a loan to its place through arms, tuples and functions, see
lyren/coda/place_sources.lyr and place_callees.lyr, brings next_coda from 442986 to
451610 bytes there, 1050 above 440 KiB.
Inferring switches from cascades of tests (coda/graph/cases.lyr) brings optimize to
922662 bytes there, 21542 above 880 KiB.
Deduplicating identical internal functions in coda/graph/merge.lyr brings optimize
above 912 KiB on x86-64 Linux.
Deleting provably terminating pure dead loops (coda/graph/prune.lyr) adds ~17 KiB
more to optimize on x86-64 Linux.
The changes to lyren/elaborate from 6e0d968745 to 8f7b47db52, among them orders in
decide_bool, reserve for a field and records without values, bring lsp_check from
1293359 bytes at a108d41afb to 1401611 on x86-64 Linux, 41739 above 1328 KiB.
Saying that a type lacks its level leaves less than 1 KiB below 578 KiB for
specialize on x86-64 Linux, so it gets 8 more.
Choosing which small helpers go into the loops of a large module, see
coda/graph/guest_marks.lyr, brings optimize to 984987 bytes on x86-64 Linux, 1947
above 960 KiB.
The sentence for a type that lacks its level, see lyren/lsp/render.lyr, brings lsp_render
to 573641 bytes on x86-64 Linux, 201 above 560 KiB.
Out-of-line cold diamond arms (coda/machine/rare.lyr) and x86-64 conditional moves
(coda/arch/x64/selects.lyr) add ~1.8 KiB to lsp_render (above 560 KiB), ~1.5 KiB
to specialize (above 578 KiB), and ~7.3 KiB to lsp_check, from long branches to
moved cold blocks.
Clauses without a bar and function types at values (lyren/syntax) bring lsp_parse from
570581 to 599219 bytes on x86-64 Linux. Owners without a name that end behind a call
(lyren/interpret/frames.lyr) bring next_run from 696153 to 705602, 1090 above 688 KiB.
Asking in front of a loop whether its stores miss what it loads, see
coda/graph/apart.md, brings optimize from 971824 to 993472 bytes there, 10432 above
960 KiB. The new limit has 70 KiB for the other passes on loops that #10108 lists.
Loans that a place takes on and a slice of a whole array bring next_run from 705602 to
722330 bytes on x86-64 Linux, 1434 above 704 KiB.
What a guard says of a float, the zeros of an array that a loop fills, words that were cut
at any bit and frames on the short way, see coda/optimizations/order.md, bring optimize
to 1068602 bytes there, 3642 above 1040 KiB. The new limit has 90 KiB for the passes that
order.md still lists.
Putting the code of a splice in its place (lyren/coda/splices/README.md) brings next_coda
from 465850 bytes to about 505000 there, above 456 KiB.
Advising transparent huge pages in x86-64 Linux startup (coda/arch/x64/linux.lyr) adds
22 bytes per standalone tool, bringing lsp_names to 196913 bytes, 305 above 192 KiB.
The last round over calls (coda/graph/late_round.md) once put functions of the tools in
place too. Without that, filter has 80644 bytes on x86-64 Linux again, lsp_parse 598398,
lyr 1136666, next_load 68522 and plan 48752. lsp_syntax has 365793 and had 2 KiB left
below 360.
The lists, results and functions of a world (lyren/coda/world.lyr) bring coda_lower to
1214891 bytes there, 18859 above 1168 KiB. The new limit has 46 KiB to spare.
Operators of a block and precedence aliases (lyren/syntax/fixity.lyr) bring lsp_parse to
624494 bytes there, 18286 above 592 KiB.
Joining channels to world streams at cede5d782a brings compile_component from
753528 to 783152 bytes on x86-64 Linux (coda/component/pipes.lyr) and next_coda
from 517138 to 538306 (lyren/coda/world_pipes.lyr and world_converts.lyr).
Overlapping calls (lyren/coda/world_tasks.lyr) bring compile_component to 787096 bytes
there, 664 above 768 KiB. The new limit has 15 KiB to spare.
Programs built apart as they are built joined (lyren/coda/split/README.md) and tasks
that log on other threads bring next_coda to 540914 bytes there, 242 above 528 KiB. The
new limit has 31 KiB to spare.
lsp_check has 1406769 bytes there while Coda knows the address of its arena. Without it,
each call passes the address on, which took 105 KiB more twice. So the limit is 1456 KiB,
82 KiB above that size and below what such a loss makes of it.
The rules added until 43d9ccfacf, as those for owners that go into generic calls and for
arguments that tell their types early, brought it to 1491010, 66 bytes above
1456 KiB. Sharing the payload check in lyren/elaborate/sums.lyr takes it
from 1490882 to 1490498, back under that limit.
What a call may store, see lyren/elaborate/loans.md#what-a-call-stores, takes 16 KiB and
brings it to 1506093 bytes. So it gets 32 KiB more.
The hints for rows, payloads and mutable places (lyren/lsp/meant_forms.lyr)
bring lsp_syntax from 374561 to 380161 bytes on x86-64 Linux, 3329 above
368 KiB. Extracting the payload printer leaves the size unchanged.
The analysis of function references (lyren/coda/ref_plan.lyr) is in next_coda again,
since coda_lower had no instructions left. It brings next_coda from 557526 to 575939
bytes there, 2499 above 560 KiB. The new limit has 13 KiB to spare.
After library pruning, wider --memory options and native coverage (88bd66a36a),
lyr has 1166074 bytes on x86-64 Linux. Sharing the option reader and the
fallback brings it to 1163570, 8498 above 1128 KiB. The new limit leaves 7886 bytes.
Whether the result of a call can hold the loan of an owner without a name, see
lyren/elaborate/lent_types.lyr, brings lsp_parse to 653461 bytes on x86-64 Linux, 6293
above 632 KiB. The new limit leaves 18283 bytes.
Explaining hidden numeral arguments in lyren/compiler/dependent/display.lyr
brings specialize from 600044 to 600836 bytes on x86-64 Linux, 772 above
586 KiB. One more KiB leaves 252 bytes.
Retrying natural indices after other inputs become known (dependent/solutions.lyr)
brings specialize from 600836 to 603556 bytes on x86-64 Linux, 2468 above 587 KiB.
At 592 KiB there are 2652 bytes left.
Combining natural indices across a call (dependent/indices.lyr) brings
lsp_render from 589606 to 590782 bytes on x86-64 Linux, 958 above
576 KiB. At 580 KiB there are 3138 bytes left.
Leaving out the results that a step of an induction drops (dependent/drops.lyr)
brings specialize from 603774 to 606238 bytes on x86-64 Linux, 30 above 592 KiB.
At 596 KiB there are 4066 bytes left.
The searches for proofs by omega and simp, see lyren/compiler/dependent/search.md, bring
lsp_render from 592068 to 645276 bytes and specialize from 608350 to 660086 on x86-64
Linux. Both hold the checker. The new limits leave them 18 and 19 KiB.
Threads, scopes and slices across the modules of a program (lyren/coda/separate.lyr) and
records for C on Apple silicon (c_records.lyr) bring next_coda to 589856 bytes there, 32
above 576 KiB, and the newer choices of the x86-64 lowerer bring x64_windows to 705740,
1228 above 688 KiB. Sharing world mode in frame_scan.lyr brings next_coda to 589632.
Measuring the import tables once and using --called for the Windows lowerer brings
it to 704414. All three x86-64 lowerers fit the same 688 KiB again.
Taking two rows of a matrix through the inner loop at once (coda/graph/rows.lyr and
beside.lyr) brings optimize from 1162948 to 1178632 bytes on x86-64 Linux, 15368 above
1136 KiB, and optimize_origins to 1176921. Before it 316 bytes were left. The two files
are 860 lines, and merge.lyr already joins what they have in common with others. The new
limits leave 48 and 50 KiB for the loop passes that coda/optimizations/loops.md still
lists.
The same sources of next_coda grow from 589632 to 600608 bytes with the optimizer and the
lowerer behind 9f76bcc4eb, which write faster scans and tests. The sets of registers that
a callee leaves alone (coda/arch/x64/leaving.lyr) bring it to 597959, still 8135 above
576 KiB, and x64_linux from 697006 to 687108 and x64_windows from 709622 to 690996.
Clauses with patterns, match and recursion in proofs, see
lyren/compiler/dependent/matches.md, bring lsp_render from 656611 to 728443 bytes, 64891
above 648 KiB, and specialize from 668934 to 739294, 59358 above 664 KiB, on x86-64
Linux. Both hold the checker. The new limits leave them 8 and 14 KiB.
Reading the header and the symbols of an object, linking the objects of libraries and
the errors for them, see lyren/build/objects.md, bring lyr from 1137615 to 1210318 bytes
on x86-64 Linux, 38862 above 1144 KiB. The new limit leaves 10290 bytes. A Mac built
both programs for Linux and did not run them.
On x86-64 Linux the direct WASI filter coda_command includes DNS retries and
cancellation of task groups. At 1305120 bytes it exceeds the 1232 KiB budget of
coda_lower by 43552. Its own limit leaves 13792 bytes. Planning arenas and
function references in the selected lowerer keeps next_coda at 615818 bytes.
The search for proofs by grind, see lyren/compiler/dependent/search.md, brings
lsp_render to 802564 bytes, 65284 above 720 KiB, and specialize to 812947, 59283 above
736 KiB, on x86-64 Linux. Both hold the checker, so that an editor accepts the same
proofs as a build. The new limits of 800 and 808 KiB leave them 16 and 14 KiB.
Normal forms of commutative rings in grind (ring_laws.lyr, ring_sums.lyr and rings.lyr in
lyren/compiler/dependent) bring lsp_render from 802564 to 848692 bytes, 29492 above 800
KiB, and specialize from 812947 to 858471, 31079 above 808 KiB, on x86-64 Linux. Both
hold the checker. The new limits of 840 and 848 KiB leave them 11 and 9 KiB.
What a function promises of a place at its return, families whose constructors state an
index, a field that gives the length of a later one, owners that a cancelled clause has
used up and the limit of the tasks in a scope, see lyren/elaborate/promises.lyr,
index_terms.lyr, own_lengths.lyr, spent_owners.lyr and slots.lyr, bring lsp_check from
1510409 to 1559292 bytes on x86-64 Linux, 35580 above 1488 KiB. The new limit of 1536 KiB
leaves it 13 KiB.
Families with an index and arrays whose length is a field, see
lyren/syntax/erased_indices.lyr and lyren/generate/own_lengths.lyr, bring next_load from
69554 to 74566 bytes on x86-64 Linux, 838 above 72 KiB.
