# How long the optimizer takes

Measurements of `optimize` itself, the tool with the
[passes of Coda](../../coda/graph/README.md#optimize-a-module). What the passes bring for
programs stands in [optimizer.md](optimizer.md).

## Results of the last build · 2026-12-28

After a small edit, `lyr build` ran every pass over every function again. Now it gives
`optimize` a [log of earlier runs](../../coda/graph/memo.md), and the passes that look at one
function at a time only run for functions that are not in there. Each program has the same
bytes as the one of a clean build.

x86-64 with 4 processors, tools of `ff08a2a66` without and with the log. The steps follow
each other in one directory, both ways take turns, and each number is a median of 15:

| `lyr build` of | Before | After | The log then |
| --- | ---: | ---: | ---: |
| [owner](../../tests/stdlib/channel/owner.lyr) in an empty directory, median of 60 | 153.9 ms | 156.4 ms | 2.64 MB |
| owner with another text in it | 146.3 ms | 88.6 ms | 46 KB more |
| owner with another number in it | 147.1 ms | 89.3 ms | 73 KB more |
| owner with one more function and a call of it | 146.8 ms | 93.6 ms | 196 KB more |
| [crew](../../tests/stdlib/tcp/crew.lyr), another program with the same runtime | 133.0 ms | 101.9 ms | 760 KB more |

- **The first build pays.** It makes a key for each function and writes the log, which costs
  2 or 3 ms.
- **What still runs.** Passes that look at several functions, such as `inline` and `uncalled`,
  run each time. So do reading, checking and writing the module.
- **Large modules gain little.** The results of a tool such as `next_generate` do not fit
  into 5 MB. With all of them that fit, `optimize` is 5 to 8 percent faster, so the boot and
  the targets of a workspace go without a log.

Every comparison with the `optimize` of `ff08a2a66` gave the same module: 57 tools of the boot
in four modes, 59,135 drawn requests with one log for many modules, and 75,597 requests with
a log that was damaged on purpose. The 597 modules of the native programs in the transcripts
of `tests/cli` also went one after another through eight logs, in three orders, with
`all lanes` and with `bare lanes`, which is the request on Apple silicon.

## The lowerer in one run · 2026-12-28

`x64_linux` had the same limit as [`optimize`](#all-passes-in-one-request--2026-12-28). A run
pays for its work in front, 72 million was all that it had, and the largest tools took two or
three runs. Now the boot gives every lowerer 4,096 pages, and the module goes to it with a
[wide turn](../../coda/machine/README.md#a-wide-turn). That alone brings a tool of one run
nothing, so the walks through a module became shorter as well. The program is the same, byte
for byte, for all 60 modules here and for each of the other seven targets.

x86-64 with 4 processors, tools of `8464e70e0`, both ways in turn, 9 runs each. The modules
are those that `optimize` made at `1c9a9fa5c`. The time and the instructions are those of all
runs for one:

| | Runs | Median before | Median after | Instructions |
| --- | ---: | ---: | ---: | ---: |
| [owner](../../tests/stdlib/channel/owner.lyr) | 1 | 18.6 ms | 14.7 ms | 128, then 94 million |
| [crew](../../tests/stdlib/tcp/crew.lyr) | 1 | 16.8 ms | 13.1 ms | 112, then 83 million |
| `lsp_settle` | 1 | 87.4 ms | 66.1 ms | 662, then 485 million |
| `next_coda` | 2, then 1 | 136.5 ms | 86.4 ms | 1,062, then 651 million |
| `next_generate` | 3, then 1 | 239.6 ms | 129.9 ms | 1,839, then 970 million |
| All 57 tools of the boot and 3 programs, least of 4 | 68, then 60 | 1,910 ms | 1,287 ms | |

| | Before | After |
| --- | ---: | ---: |
| `./x boot` without an earlier install, median of 3 | 11.8 s | 11.3 s |
| Its user time | 22.8 s | 22.3 s |
| `lyr build` of owner, median of 15 | 160 ms | 146 ms |
| `lyr build` of crew, median of 15 | 135 ms | 125 ms |

What made the walks shorter:

- **Prices.** They are added up from a table by operation, once for each part of the work.
  Before, each part asked for the form of every instruction again.
- **Values across a call.** `wishes.cross` goes through a block once, behind its first call.
- **Debts and room on x86-64.** A group of functions that end in each other is looked at once,
  and a function whose ways all take the same room needs no full plan.

What went wrong on the way: with fewer walks two of the wrong lowerers in the
[lists of mistakes](../../tests/compiler/coda/linux/README.md#mistakes) had nothing left to
replace, and two more did nothing wrong any more. Each has a mistake again that its test
notices. One of them needed a
[module of its own](../../tests/compiler/coda/graph/modules/tilted.coda), whose two ways take
100 and 300 bytes.

## All passes in one request · 2026-12-28

A request has a price, and 72 million was the most. The price is that of the worst module,
and a usual one takes a small part of it. So a program of the full dialect went through
`optimize` in two or three requests, and a large tool in up to 63. Each of them reads, checks
and prints the whole module again, and splits the literals that `share` has put together.

The word [`wide`](../../coda/graph/groups.md#a-wide-request) in front of the line allows 16
times the price. The boot now gives `optimize` 4,096 pages, and with them the budget for it.

x86-64 with 4 processors, tools of `f3eafa2e8`, both ways in turn. The time and the
instructions are those of all requests for a module:

| | Requests | Median before | Median after | Instructions |
| --- | ---: | ---: | ---: | ---: |
| [owner](../../tests/stdlib/channel/owner.lyr), 41 runs | 3, then 1 | 118.7 ms | 102.4 ms | 873, then 760 million |
| [crew](../../tests/stdlib/tcp/crew.lyr), 41 runs | 3, then 1 | 103.7 ms | 88.8 ms | 734, then 636 million |
| `optimize` itself, 8 runs | 35, then 2 | 1,721 ms | 648 ms | |

| | Before | After |
| --- | ---: | ---: |
| `./x boot` without an earlier install, median of 3 | 16.3 s | 10.6 s |
| Its user time | 33.2 s | 21.8 s |
| `lyr build` of owner, median of 15 | 188 ms | 153 ms |
| `lyr build` of crew, median of 15 | 161 ms | 139 ms |

The boot no longer [leaves a pass out](../../lyren/build/native_darwin.md#a-pass-that-is-too-much).
Before, `frames` was too much for `lsp_check`, `next_coda` and `next_generate`, and `given`
for the last one. For the same input the first now takes 12 percent fewer instructions, the
last one 11 percent and `next_coda` 3 percent. The others take as many as before, within 0.1
percent. All tools together have 0.5 percent fewer bytes, `optimize` 0.2 percent more.

What did not help:

- **Fewer passes.** Without one of the 76 words `optimize` takes at most 3.1 percent less for a
  small program, and without most of them less than 1. The one that saves most is `frames`,
  and without it `optimize` itself takes 12 percent more. The search ran two programs, and the
  order serves many others, so it stays.
- **A profile by function.** No function takes more than 7 percent. The writer, the verifier
  and the tables of values share the time, and nearly every new function is a real change.

What went wrong on the way: a tool that Coda has not made has only 75 billion units. The first
version gave up on Coda when they were spent, so after `LYREN_BOOT_DIRECT=1 ./x boot` a program
of 145 KB came out with 759 KB. Now `lyr build` goes on with the usual requests.

## Coda makes itself in three rounds · 2026-12-28

A boot from nothing spent much of its time on `optimize` for the tools of Coda. The linker
of the boot had made that `optimize`, so it had the code of a stack machine, and it ran all
passes on `optimize`, the lowerer, `lift` and `c0_wide`. Now the slow tools only lift and
lower, and an `optimize` [without the passes](../../coda/arch/x64/README.md#the-tools-of-a-boot)
does the rest. Nobody makes a slow `optimize` any more.

An Apple M5 Max with macOS 27.2, retired instructions in millions with the tools of
`f7453e661`. The first request for the module of `optimize` itself, the largest of the four:

| `optimize` | Instructions |
| --- | ---: |
| Made by the linker of the boot | 4,695 |
| Lifted and lowered without a pass | 1,394 |
| With all passes, as it ships | 577 |

All three give the same answer. With the last one all requests for the four modules take
29,400 million. The slow lifter and the slow lowerer take 17,200 million to make the plain
tools.

`LYREN_BOOT_REBUILD=1 ./x boot` at `5130b48bd`, both ways in turn on a machine with a load of
90 to 190, so only the time on a processor says something:

| | Before | After |
| --- | ---: | ---: |
| User time, first pair | 47.5 s | 32.1 s |
| User time, second pair | 48.0 s | 37.5 s |

The programs of Coda, all tools of the package, `bind` and `link` are the same bytes in both
installs.

## What a pass before has found · 2026-12-27

The machine is the one of [the other measurements](optimizer.md), and the compiler before is
the one of `756502b7`. The usual
order runs 61 passes over each function, and most of them find nothing. `optimize` had found
the blocks of a function again for each group of passes, and what each value is for every
pass. Now it [keeps both](../../coda/graph/files.md) until the function
has other code:

- A pass that found nothing leaves the tables for the next one. If it looks at nothing but
  the function, it does not run again before the code is another.
- The blocks and which of them dominate others go on a [shelf](../../coda/graph/shelf.lyr)
  between two groups.
- The rest is in the walks. A function whose blocks and instructions all stay where they are
  is [copied with new numbers](../../coda/graph/plain.lyr) in one loop. The verifier asks for
  the block and the type of an operand at once, and the reader takes a comma and the number
  behind it as one.

| | Before | After |
| --- | ---: | ---: |
| Instructions of `optimize`, map | 206.8 million | 161.8 million |
| Instructions of `optimize`, splits text | 79.1 million | 62.1 million |
| Shortest of 60 runs, map | 27.1 ms | 21.3 ms |
| Shortest of 60 runs, splits text | 12.4 ms | 9.9 ms |
| Shortest of 21 runs for the three requests of `next_generate` | 155.4 ms | 132.2 ms |
| All tools of a build, median of 41, map | 64.9 ms | 58.3 ms |
| All tools of a build, median of 41, splits text | 30.2 ms | 26.8 ms |

A large module gains less. Only a few passes fit into one request there, so to read and to
print it takes about half of the instructions. `optimize` has 387,059 bytes in place of
375,517.

The answers are the same, also the passes that a request leaves for the next one: 3,430
requests from programs and the modules of the tests, 16,000 modules with random mistakes in
their text, and 36,000 requests with limits so low that functions got their old code back or
few passes fitted. [Suite 52](../../tests/compiler/coda/graph/README.md#passes) has two of
those now. No test had passes behind a group that was undone.

One idea did not pay. The front of a function up to its first change could be copied as it
is, but only a fifth of the code stands there.

## Fewer passes, and several at once · 2026-12-27

The machine is the same, and the compiler before is the one of `2baa67884`. The usual order
ran 61 passes. Each one that found something wrote the function again, and the verifier
looked at all of it. Three changes:

- **The walks.** `share`, `fold`, `dead`, the [copy](../../coda/graph/plain.lyr) with new
  numbers and the [verifier](../../coda/graph/usual.lyr) go past the instructions that most
  code consists of in one loop without a call. Tables say how long an instruction is and how
  many values it gives.
- **What nobody has written yet.** `ranges`, `share` and `dead` go on
  [with what the pass before found](../../coda/graph/groups.md), and one new function has
  the changes of all.
- **The order.** 51 passes are left. A search left out one pass at a time, or let two
  neighbours change places, and kept what cost no program more than 0.3 percent.

| | Before | After |
| --- | ---: | ---: |
| Instructions of `optimize`, map | 161.7 million | 131.9 million |
| Instructions of `optimize`, splits text | 65.0 million | 51.1 million |
| Instructions of `optimize`, queue | 58.0 million | 44.6 million |
| Shortest of 61 runs, map | 20.7 ms | 16.9 ms |
| Shortest of 61 runs, splits text | 9.5 ms | 6.7 ms |
| Shortest of 61 runs, queue | 8.3 ms | 7.1 ms |
| Median of 61 runs, map | 25.8 ms | 21.9 ms |
| Median of 61 runs, splits text | 12.9 ms | 10.6 ms |
| Median of 61 runs, queue | 11.2 ms | 9.3 ms |
| All requests for the module of `next_generate`, shortest of 11 | 2,154 ms | 1,881 ms |
| All requests for the module of `lsp_check`, shortest of 11 | 1,909 ms | 1,599 ms |
| All tools of a build, median of 31, map | 69.8 ms | 64.2 ms |
| All tools of a build, median of 31, splits text | 30.8 ms | 28.5 ms |
| All tools of a build, median of 31, queue | 31.0 ms | 29.5 ms |

About a third of the instructions that went are those of the walks. The tool has 531,670
bytes in place of 519,806. A request takes more passes at once, so the module of
`next_generate` needs 36 requests in place of 40.

The other order gives other code. 27 programs of [std](std/README.md) and
[awfy](awfy/README.md) take 0.3 percent less work, from 2.7 percent less for `search` to 0.3
percent more for `documents`, and are 0.2 percent larger. The work of an instruction is an
estimate of its cycles. Eight tools of the compiler take as many instructions as before, from
0.1 percent fewer to 0.2 percent more.

How this was checked:

- With the old order and no pass that goes on, the new walks gave the same bytes for 3,430
  requests, and the same refusals for 9,000 modules with random mistakes in the graph.
- 30,000 runs of random modules behind random orders of passes ended as before them.
- 4,860 generated programs ran the same with the modules of both tools. 3,559 of them have
  the same machine code.
- 12,000 requests had two to six passes each. In 32 functions more instructions stay than
  from passes that each write their code, at most five, and in 5 functions fewer. At first
  half as many requests gave 145 such functions. Five mistakes of this kind are cases of
  [suite 52](../../tests/compiler/coda/graph/README.md#passes) now.

What went wrong on the way:

- **A long way to a number.** The region of the tool has a size that is a sum of constants,
  and each constant is a function that adds to another one. With two more of them in a row,
  `inline` left one call between the start of `main` and `alloc`. Then `given` did not see
  that every function gets the same region, all of them kept an input for it, and the tool
  took 30 percent more instructions. Now such a sum has [few steps](../../coda/graph/graft.lyr).
- **Two results.** `cas` gives two values, and the new walk of `share` counted one. The
  comparison of the bytes found it.

## One look at an instruction · 2026-12-28

The compiler before is the one of `60dfddf86`. The answers are the same, byte for byte. The table
has the instructions that callgrind counts for `optimize` as code for x86-64 Linux, in
millions. The first three rows are what `lyr build` sent for [havlak](awfy/havlak.lyr) and
for the [physics engine](../../lyren/examples/realworld/physics/README.md), and the others
are requests for tools of the compiler, counted from 0.

| Request | Before | After | |
| --- | ---: | ---: | ---: |
| havlak, 58,797 bytes, all passes | 322.5 | 308.2 | -4.4 % |
| havlak, 44,371 bytes, from `frames` on | 143.6 | 139.2 | -3.1 % |
| physics, 51,233 bytes, all passes | 284.4 | 276.5 | -2.8 % |
| `lsp_check`, request 20 | 366.6 | 359.0 | -2.1 % |
| `next_generate`, request 8 | 544.1 | 530.9 | -2.4 % |
| `next_generate`, request 30 | 374.9 | 367.0 | -2.1 % |

The verifier, the copy with new numbers, `fold`, `dead`, `ranges` and `thread` read the cell
of an instruction once and go past the usual kinds first. The copy asks for space once for a
row of instructions. `cells.copy` does four loads and then four stores, which need two checks
of bounds in place of eight. Each part that stayed saves at least 0.2 % of the first row.

## Several processes for one module · 2026-12-28

After an edit of the checker a boot makes one large tool, and its passes took half of the
time on one of four processors. Now [several processes](../../coda/graph/crew.md) can go
through the same module, each with a part of its functions. That page has the times for
five tools. With four processes `lsp_check` takes 440 ms in place of 704, and
`next_generate` 488 in place of 807.

How this was checked:

- 63 modules of a boot with two, three and four processes gave the bytes of a single one.
- A helper that was killed at five different times left no output and no process, and the
  status was not 0.
- [coda_tools](../../lyren/build/tests/README.md) compares the answers for two modules in CI.

What limits the gain:

- **What each process repeats.** Reading, checking and the passes for the whole module take
  about 150 ms of `lsp_check`, and no processor takes them from the others.
- **The rest of the boot.** The queue looks at all other tools meanwhile. Four processes
  gained little next to it, as it started about 1,300 programs, a third of them only to
  compare or link a file. Now the packer does that by itself, and the early tools get one
  processor fewer than there are.

## The first reason is enough · 2026-12-28

`dead` leaves out a call that does nothing, so it has to know which functions do something.
[summary.lyr](../../coda/graph/summary.lyr) went over every block and every call for that, and
kept three answers for each function. The passes only ask one question, and most functions do
something in their first block. So the look at a function now ends with the first reason, and
its blocks are only surveyed if the first one has none. `dead` also no longer starts again on
a function in which it found nothing, unless a function that this one calls has turned out to
do nothing since.

Instructions of `optimize` as code for x86-64 Linux, in millions, for all passes over a tool
of the boot. Before is `44ce34907`:

| Tool | Module | Before | After | |
| --- | ---: | ---: | ---: | ---: |
| `next_generate` | 1,030,660 bytes | 7,335 | 6,864 | -6.4 % |
| `lsp_check` | 986,684 bytes | 6,174 | 5,717 | -7.4 % |
| `next_coda` | 578,964 bytes | 6,587 | 6,251 | -5.1 % |
| `next_run` | 478,224 bytes | 4,722 | 4,491 | -4.9 % |
| `next_collect` | 165,708 bytes | 1,635 | 1,555 | -4.9 % |
| `next_groups` | 137,412 bytes | 1,311 | 1,254 | -4.3 % |

A boot in which every tool is new gains less, because it also has other work. The times are
medians in seconds on four processors, and both revisions take turns:

| Boot | Runs | Before | After |
| --- | ---: | ---: | ---: |
| After an edit of `coda/graph/inline.lyr` | 7 | 5.59 | 5.34 |
| After an edit of `coda/arch/x64/distances.lyr` | 5 | 6.17 | 5.97 |
| `LYREN_BOOT_REBUILD=1` | 4 | 11.6 | 10.9 |

Two other orders of the queue brought nothing on top of that: several processes for the
optimizer that makes all others, and the small tools first while Coda is still slow. What
they save in one place they lose in another, since all processors are busy already.

How this was checked: 65 modules of the boot, 1,607 random lists of passes over these and
20,221 over the modules of the tests gave the same bytes as before. Two and four processes
gave those of a single one for each of the 65.

## Who names whom · 2026-12-28

Seven passes look at the whole module before any function changes, and most functions stay as
they are. Each of these passes went through all code to find the calls, and then visited every
function to find that nothing in it changes. Now [outgoing.lyr](../../coda/graph/outgoing.lyr)
keeps the functions that each function names until its code changes. It also knows which
functions lose inputs or results.

- `given`, `unread`, `answers` and `wholes` leave out a function if neither it nor one
  that it calls has other inputs or results. The verifier leaves out the same ones after
  such a pass, but it reads the calls again from the code that is there then.
- `unread` looks again at a function only if one that it calls has a result that got a reader
  since. It went over all code up to four times before.
- `answers` gives no turn to a function without results, or with nothing but results that can
  be anything. The search gets further with the same allowance for that.

Instructions of `optimize` as code for x86-64 Linux, in millions, for all passes over a tool
of the boot. Before is `87b2f93cd`:

| Tool | Module | Before | After | |
| --- | ---: | ---: | ---: | ---: |
| `next_generate` | 1,033,296 bytes | 6,915 | 6,214 | -10.1 % |
| `lsp_check` | 987,908 bytes | 5,740 | 5,066 | -11.7 % |
| `next_coda` | 579,816 bytes | 6,289 | 5,913 | -6.0 % |
| `next_run` | 478,224 bytes | 4,520 | 4,219 | -6.7 % |
| `next_collect` | 165,736 bytes | 1,568 | 1,477 | -5.8 % |
| `next_groups` | 137,412 bytes | 1,261 | 1,197 | -5.1 % |

The boots are medians of five in seconds on four processors, and both revisions take turns:

| Boot | Before | After |
| --- | ---: | ---: |
| After an edit of `coda/graph/inline.lyr` | 5.58 | 5.19 |
| `LYREN_BOOT_REBUILD=1` | 10.95 | 10.29 |

How this was checked: 65 modules of the boot gave the same bytes as before. So did 6,293 of
6,294 random lists of passes over these. In the other one, `answers` on `lyr` had used up its
allowance before and found nothing, and now it is done and finds numbers. Two, three and four
processes gave the bytes of a single one for each of the 65.

`uncalled` still goes through the code, since
[components](../../coda/component/README.md) use it without the tables of the optimizer.
With the lists it would save 0.7 percent more.

`lift` takes at most 4,080 functions of a program, and `optimize` has about 4,070. Whoever adds some
should first look for helpers that already exist elsewhere.

## The same edges as before · 2027-01-01

The verifier looks at a function again after each pass that changed it, and looked for its
blocks' dominators each time. For the map of the tests, `thorough` in
[flow.lyr](../../coda/graph/flow.lyr) alone took 9.0 percent of the instructions of `optimize`
with its calls. But 136 of the 303 rewrites there left every edge with the target it had, as a
pass on loads or on shared values does. Now `survey_again` compares the targets of the new code
with those of the old code, which is still there. If all are equal, the numbers and dominators
in the tables stay. If not, the search runs as before.

`clear` in [cells.lyr](../../coda/graph/cells.lyr) writes 64 bytes in one step in place of 16.
It took 4.2 percent for a small program, mostly for tables of a kilobyte or more.

Instructions of `optimize` as code for x86-64 Linux, in millions. Before is `69806f3a`. The
programs are requests of `lyr build` with a log, and the tools ask for `wide all lanes x64`:

| Module | Before | After | |
| --- | ---: | ---: | ---: |
| `tests/cli/hello.lyr` | 52.4 | 51.4 | -1.9 % |
| `tests/stdlib/map/few.lyr` | 388.8 | 376.8 | -3.1 % |
| `tests/stdlib/channel/owner.lyr` | 597.6 | 587.8 | -1.6 % |
| `tests/stdlib/encoding/json/numbers.lyr` | 949.6 | 931.0 | -2.0 % |
| `json_rows` | 243.0 | 237.2 | -2.4 % |
| `next_coda` | 5,454.9 | 5,366.4 | -1.6 % |
| `next_run` | 8,041.2 | 7,907.3 | -1.7 % |

The median of 301 runs went from 37.7 to 36.9 ms for the map and from 70.0 to 69.7 ms for
the channel. That is too little to show in the time of a whole `lyr build`.

How this was checked: 10,755 sources gave the same programs, messages and status as before,
and 78 modules of the boot the same bytes, with and without `core`. The tool for the sources
also ran the search when the targets were equal, and would have stopped if one number had been
another. When `has_targets` says yes to other targets, suite 52 fails.

## The quick search for more blocks · 2027-01-01

[flow.lyr](../../coda/graph/flow.lyr) has a quick search for dominators and a general one. The
quick one took functions with fewer than 64 blocks. The general one ran 155 times for the map
of the tests and took 6.2 percent of the instructions with its calls. Most functions there have
fewer than 256 blocks, and the quick search now takes these too: a byte still holds all that it
counts. The room for edges is what it was. A graph with more of them goes to the general search,
and so does a loop with more than one entry, as before.

[credit.lyr](../../coda/graph/credit.lyr) keeps its limit of 64 blocks for what a request gets
back, so each request runs the same passes as before.

Instructions in millions, as [above](#the-same-edges-as-before--2027-01-01). Before is `c344f6ff`:

| Module | Before | After | |
| --- | ---: | ---: | ---: |
| `tests/cli/hello.lyr` | 53.5 | 53.1 | -0.8 % |
| `tests/stdlib/map/few.lyr` | 382.1 | 368.7 | -3.5 % |
| `tests/stdlib/channel/owner.lyr` | 598.4 | 590.7 | -1.3 % |
| `tests/stdlib/encoding/json/numbers.lyr` | 947.3 | 934.5 | -1.4 % |
| `json_rows` | 241.4 | 237.5 | -1.6 % |
| `next_coda` | 5,457.6 | 5,426.7 | -0.6 % |
| `next_run` | 8,046.1 | 7,988.1 | -0.7 % |

The median of 201 runs went from 36.9 to 36.0 ms for the map and from 70.0 to 69.2 ms for the
channel. A whole `lyr build` took 67.6 and then 65.9 ms for the map, as medians of 21.

How this was checked: 10,755 sources gave the same programs, messages and status, and 78
modules of the boot the same bytes, with and without `core`. The tool for the sources also ran
the general search behind each quick one, and would have stopped at a different number.
[paths.lyr](../../tests/compiler/coda/graph/paths.lyr) compares both for 200 drawn graphs of 32
to 271 blocks, and for one with more edges than fit.
