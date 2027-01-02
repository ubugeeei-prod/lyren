# When the three systems are finished

Ownership, dependent types and effects are finished when every tick of this
page is closed. The [roadmap](../roadmap.md) says in which order that
happens. This page says what has to work, and the cases show how far it is.

A tick is closed when all its cases pass and the four counts of its line are
above zero: an accepted program, a refused one, a run of the reference
evaluator and a run of native code. So a tick with nothing but green checks is
still open while no program with it runs. No number stands on this page. One
command counts, from the root of the repository with a [built
lyr](../../../.x/setup.md):

```bash
cat lyren/.x/tests/finish.md \
    $(sed 's|^|lyren/.x/tests/|' lyren/.x/runner/shards{,_2}.txt) |
  "$(cat .work/boot-path)" exec lyren/.x/runner/finish.lyr
```

It prints one line for each tick and one for each system:

```text
own.10 2 of 32 pass: 2 accepted, 0 refused, 0 run, 0 native
own: 0 of 18 ticks closed
```

To see which claims are still pending, put a line containing only `?` before
the page. For example, prefix the list of files in the command above with
`printf '?\n' | cat -` in place of `cat`. The same totals follow lines like
`own.2 MEM.FACT.003 execute native` in the [sample](../../../tests/compiler/document/finish.txt).
Read this as a case that still needs both a reference run and a native run.
A tick with no pending claims may still lack one of the four kinds of evidence.

CI runs [the program](../runner/finish.lyr) after the
[replay](README.md#reproduce) of all cases and shows its lines in the log, so a
case that says `pass` has passed. The last column names cases as `MEM.PROJ` for
a family, as `TYP.MATCH.196` for one or as `RUN.PROG.021-022` for all from the
first to the last. A name that no case has is an error. A case may stand behind
several ticks. A tick with `none` still needs its cases, for both sides. Add
them as `pending` before the work starts, and add their names here.

## Ownership

| Tick | What has to work | Cases |
| --- | --- | --- |
| own.1 | No accepted program uses, frees or drops a value twice or too late. [Drawn programs](../../../tests/compiler/ownership/README.md) with a model of their own look for one in CI | `MEM.OWN`, `MEM.BORROW`, `RUN.UNIT.036-038`, `RUN.UNIT.041-053` |
| own.2 | A number, or any value that copies, is read through its loan: `n + 1` for `n : ref u32` | `INF.OP.046-054`, `RUN.PROG.101-103` |
| own.3 | [Patterns look through](../spec/26-destruction.md#patterns-through-a-loan) `ref` and `mut`, as in `sum : ref list -> u32`. `(box x)` opens a box | `RUN.PROG.035-036`, `RUN.PROG.104-109`, `RUN.UNIT.315-317` |
| own.4 | `cell.get` and `cell.replace` stand beside `cell.set` | `RUN.PROG.037`, `RUN.PROG.110-114`, `TYP.ARRAY.253`, `EFF.STATE.050-052` |
| own.5 | A value copies when all its parts copy. A `new` type and a recursive sum never do | `TYP.MATCH.196`, `RUN.UNIT.050-051`, `RUN.UNIT.085-095`, `TYP.IDENT.017`, `RUN.PROG.115-120` |
| own.6 | `let (a, b) := e` and `let (x := a, y := b) := e` take a value apart | `RUN.PROG.021-022`, `RUN.PROG.121-124`, `RUN.UNIT.160-168` |
| own.7 | `ref e` and `mut e` are expressions | `RUN.PROG.125-126`, `RUN.PROG.730-732` |
| own.8 | Places are written: `let mut`, `p.x := v` and `xs[i] := v`, also through a `mut` input | `SYN.BIND.015-018`, `SYN.BIND.023-067`, `SYN.BIND.118-125`, `TYP.ARRAY.080-095`, `TYP.ARRAY.101-105`, `RUN.PROG.127-131`, `MEM.OWN.139-185`, `MEM.OWN.193-209`, `MEM.OWN.211-213`, `MEM.OWN.227-267` |
| own.9 | One field moves or is lent while its sibling stays in use | `INF.PROJ.013-027`, `RUN.PROG.132-134` |
| own.10 | A function gives back a loan of a part of its input | `MEM.PROJ`, `RUN.PROG.135-136` |
| own.11 | Slices: their length, the bytes of a text, parts, `slice.get`, `slice.at` and `slice.split_at` | `TYP.SLICE`, `TYP.STR`, `INF.VIEW`, `RUN.UNIT.102-105`, `RUN.PROG.137-139` |
| own.12 | Arrays and vecs own their elements | `MEM.ALLOC.101-145`, `MEM.ALLOC.148-160`, `MEM.ALLOC.171-181`, `MEM.ALLOC.189-208`, `MEM.ALLOC.267-278`, `MEM.ALLOC.296-303`, `MEM.ALLOC.305-306`, `MEM.ALLOC.311-323`, `RUN.STORE.015-040`, `RUN.STORE.051-084`, `RUN.STORE.092-099`, `INF.VEC`, `RUN.PROG.140-141`, `RUN.UNIT.343-357`, `MEM.ALLOC.913-914` |
| own.13 | `drop x`, a destructor of a type, `linear` and `defer` | `MEM.OWN.080-093`, `MEM.OWN.358-366`, `INF.USE.007-012`, `RUN.PROG.142-147`, `RUN.PROG.375-415`, `RUN.UNIT.331-357` |
| own.14 | Only what [may cross a task](../spec/21-resources.md#sharing-and-asynchronous-work) crosses it | `EFF.TASK.024-039`, `MEM.BORROW.181`, `MEM.BORROW.190` |
| own.15 | [`mutex`, `rw_lock`, `arc` and `rc`](../spec/21-resources.md#counted-owners-and-synchronization) | `MEM.SHARE.001-007`, `MEM.SHARE.011-279`, `MEM.SHARE.601-612` |
| own.16 | Atomics, raw pointers and layout values | `MEM.ATOMIC`, `MEM.RAW`, `RUN.PTR`, `TYP.LAYOUT` |
| own.17 | A fact survives a write that cannot touch it | `MEM.FACT` |
| own.18 | An owner moves along a proof of equality | `RUN.PROG.148-153` |

## Dependent types

| Tick | What has to work | Cases |
| --- | --- | --- |
| dep.1 | An index, a divisor, a shift and a conversion are proved from guards, failed guards, lets, constants, lengths and arithmetic | `TYP.ARRAY.033-037`, `TYP.ARRAY.052-053`, `TYP.ARRAY.110-119`, `TYP.ARRAY.299-302`, `RUN.NUM.700-724`, `RUN.NUM.787-794`, `RUN.NUM.800-824`, `RUN.NUM.849-854`, `RUN.NUM.860-889`, `RUN.NUM.959-965`, `RUN.PROG.201-204`, `RUN.PROG.907-908` |
| dep.2 | What stays open is checked when the program runs, and `fail bounds` stands in the row. What is refuted is an [error](../spec/30-execution.md#indexing) | `TYP.ARRAY.038-039`, `TYP.ARRAY.055`, `TYP.ARRAY.120`, `RUN.NUM.795`, `RUN.NUM.855`, `RUN.NUM.966`, `MEM.ALLOC.124-130`, `MEM.ALLOC.156-160`, `RUN.PROG.205-206`, `RUN.PROG.240-249` |
| dep.3 | Recursion on numbers ends by the table of [chapter 8](../spec/08-recursion.md#recursion-on-numbers) | `RUN.PROG.001-007`, `INF.NAME.027`, `TYP.CLAUSE.014`, `RUN.PROG.739`, `RUN.PROG.903-906` |
| dep.4 | Other measures end too, as `hi - lo` of a binary search | `RUN.PROG.207-208`, `RUN.PROG.250-254` |
| dep.5 | Lengths are inputs: `{n : nat} (xs : ref (array u8 n))` and `fin n`, with named and computed lengths | `INF.INDEX`, `TYP.INDEX`, `SYN.LIT.393-407`, `RUN.PROG.209-212`, `RUN.PROG.911-912` |
| dep.6 | `@ 0` erases an input, and `@ 1` uses it once | `TYP.ERASE`, `TYP.USAGE`, `INF.USE`, `RUN.PROG.213-216` |
| dep.7 | Propositions are inputs and results: `{h @ 0 : i < n}`, `refl`, `decide` and `cast` | `PRF.REL.001-010`, `PRF.REL.020-032`, `PRF.REL.040-049`, `RUN.PROG.217-221`, `RUN.PROG.340-354`, `RUN.PROG.460-473`, `INF.PIPE.097-098`, `RUN.PROG.909-910` |
| dep.8 | A guard turns a number into a `fin n`, and a value carries its own length | `RUN.PROG.222-225`, `RUN.PROG.230-236`, `RUN.PROG.560-576`, `RUN.PROG.580-590`, `RUN.PROG.913-961` |
| dep.9 | A lemma is a function. The kernel checks it, and `opaque` closes it | `PRF.OPAQUE`, `RUN.PROG.226-227`, `RUN.PROG.440-453` |
| dep.10 | CI replays in the kernel each proof that a tool uses | `PRF.NUMBER` |
| dep.11 | Inputs with type parameters, higher kinds and levels | `INF.KIND`, `INF.RANK` |
| dep.12 | Families with an index, as `vec a n` as a sum | `RUN.PROG.228-229`, `RUN.PROG.500-511`, `RUN.PROG.520-531`, `RUN.PROG.540-545` |

Glue and univalence, higher inductive types, reflection and the metatheory of
the whole have a track of their own. No tool needs them.

## Effects

| Tick | What has to work | Cases |
| --- | --- | --- |
| eff.1 | A row is a list: several failures, several letters, parentheses and a name for a row | `EFF.ROW`, `EFF.STATE`, `EFF.FAIL.009-024`, `EFF.FAIL.049-056`, `EFF.FAIL.220-223` |
| eff.2 | A failure carries any value, and `?` and `attempt` work | `EFF.FAIL.041-048`, `EFF.FAIL.057-166`, `EFF.FAIL.180-219`, `EFF.FAIL.281-284`, `EFF.FAIL.292-314`, `EFF.FAIL.353-367` |
| eff.3 | `attempt e` picks one failure of several | `EFF.FAIL.025-032`, `EFF.FAIL.240-249`, `EFF.FAIL.258-276`, `EFF.FAIL.285-291`, `RUN.PROG.301-303` |
| eff.4 | `oom`, `zero_divisor`, `bounds`, `invalid_shift` and `out_of_range` are names | `EFF.FAIL.224-229`, `RUN.PROG.304-307`, `RUN.PROG.310`, `RUN.PROG.363-374` |
| eff.5 | A function that builds a tree says `/ alloc, fail oom` | `RUN.PROG.308-309`, `EFF.FAIL.250-257` |
| eff.6 | Host operations have rows: arguments, streams, files, processes, clock, random numbers and the exit status | `EFF.HOST.001-009`, `EFF.HOST.013-024` |
| eff.7 | The evaluator runs them on recorded answers | `EFF.HOST.001`, `EFF.HOST.003`, `EFF.HOST.016`, `EFF.HOST.025-031`, `EFF.HOST.040-042`, `EFF.HOST.060-068` |
| eff.8 | A program declares an operation and handles it: reader, state, writer, exceptions | `EFF.HANDLE`, `EFF.HOST.010` |
| eff.9 | `let _ := with h;` handles the rest of a sequence | `EFF.HANDLE.021`, `EFF.HANDLE.055-059`, `RUN.PROG.311-312`, `EFF.FAIL.349-352` |
| eff.10 | `defer` and a destructor have effects and run on each way out | `RUN.PROG.313-315`, `RUN.PROG.377-379`, `RUN.PROG.384`, `RUN.PROG.387`, `RUN.PROG.389-397`, `EFF.FAIL.368-382`, `EFF.FAIL.388-391`, `RUN.UNIT.331-342` |
| eff.11 | `scope`, `spawn`, `join`, `race` and `unsafe` | `EFF.TASK`, `EFF.BATCH.251-289`, `RUN.UNIT.054-084`, `RUN.PROG.041` |
| eff.12 | Handlers that wait, `lazy`, `retry` and `timeout` | `RUN.PROG.316-317` |
| eff.13 | A rule says which effects may leave `main` | `EFF.HOST.011-012` |
| eff.14 | The kernel knows rows | `EFF.KERNEL` |

## Use in this repository

No case can show these ticks, so the command leaves them out.

- use.1: Each module of the [standard library](../../std/) is written in
  Lyren, and its S0 file is gone.
- use.2: So is each tool: the source trimmer, `lint`, `docs`, `fmt`,
  `document`, `fuzz`, `cli`, `build`, `lsp` and Coda.
- use.3: So are the filters of the compiler and [Tono](../../../tono/), with
  their written S0 text as a seed.
- use.4: No index stands without a proof or `fail bounds` in the row.
- use.5: No number stands for "nothing" in an exported type.
- use.6: Each function that reaches the host says so in its row.
- use.7: Each file, pipe, child process and lock has a destructor or is linear.
- use.8: A tool carries a proof of its own: the source trimmer never writes
  behind its buffer.
