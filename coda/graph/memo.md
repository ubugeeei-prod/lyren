# Results of earlier runs

After a small edit nearly all functions of a program are the ones of the last build, and two
programs of the full dialect share their runtime. [optimize_main.lyr](optimize_main.lyr) can
take a log with what became of each function in earlier runs. Then it only runs its passes
over functions that nobody has seen before. The module is the same with the log, without it
and with a part of it.

```text
wide memo all lanes
MODULE LOG
```

The word `memo` goes with `all`, `small`, `bare` and `some`, on either side of
[`wide`](groups.md#a-wide-request) and `core`. The log stands behind the module, and may be empty. The
answer begins with what becomes of it:

| Line | The bytes behind it |
| --- | --- |
| `more N` | N bytes to put behind the log, also 0 |
| `anew N` | N bytes that take the place of all but its first line |

Behind them comes the usual answer: the module, or the request for the rest of the passes.
Who asks gives that one the longer log. The first line of a log belongs to whoever keeps it,
and `optimize` skips it.

## What it remembers

A [group](groups.md) of passes that look at one function at a time turns it into another
one. An entry of the log has a key for what they could see, and what they made of it. If the
key is there, [memo.lyr](memo.lyr) copies the new code into the module. A pass that looks at
several functions, such as `inline` or `uncalled`, runs each time, and so does each group
that goes over [a part of the functions](groups.md#a-pass-in-several-requests).

The key has three parts:

| Part | What it says | Who can see that |
| --- | --- | --- |
| Setting | The passes of the group | |
| | The most [threads](threads.md) and the pages of the memory | `loads`, `retest`, `checks`, `gather`, `seek`, `abreast`, `across` |
| | Whether vectors halve the [room for values](tails.md#values-kept-by-sharing) | `share`, `retest` |
| | Whether every function leaves as much [room](level.lyr) as it found | `frames`, `once` |
| | Whether non-atomic loads are guaranteed in bounds (`core`) | `dead`, `hoist` |
| Form | The code, in which the function has the name 0 and each callee the number of its first call | All |
| Context | The [room that is left](depth.lyr) when the function starts | `frames` |
| | One above the [upper bound on room](checks.md#addresses-relative-to-room) at entry, or zero if unavailable | `loads`, `retest` |
| | For each callee: the types of its results | All |
| | Whether a call of it [does nothing](summary.lyr), and what it looks at | `dead`, `hoist` |
| | Whether it can tell how much room is left | `frames` |
| | Whether it is the function itself | `jumps`, which makes a loop of a tail call |
| | Whether it can tell how much room is left, if the function calls itself | `jumps`, for [work behind that call](tails.md#work-behind-a-call-to-itself) |

The parts that only some passes see are 0 if none of them is in the group, so an edit
elsewhere changes as few keys as possible. A pass that begins to look at something else has
to add it here. [Suite 89](../../tests/compiler/coda/graph/remembered.md)
has a line for each of these, with an optimizer that leaves it out and then makes a wrong
module of two right requests.

The names of the functions and their order are no part of the key. Neither are the inputs of
a callee, since a call has its operands with it, nor the exports, the start data and the
[device mappings](wire.md#in-the-passes).

An entry has the new code in the same form, and for each callee the number that it had in the
old one. Three numbers belong to it as well: the [work](work.lyr) for the new code and what
the passes [saved](reduction.md#request-size), which decide how far the rest of the request
goes, and the most bytes that the code took on the way.

These functions have no entry:

- one with a [signature](references.md) among its results or inputs, or with a call through
  a reference, since the number of a signature is only good for one module;
- a caller in a group with `loads` or [`retest`](thread.md#a-guard-repeated-after-a-join).
  The key omits the [write ranges](imports.md#what-a-pass-may-assume)
  of its direct and transitive callees and the grants of imports they reach.
  Revisit callers even when only a callee changed.
- each function of a module in which one [needs a feature](features.md);
- one of 64 KiB or more, or one whose callees need as much for their part of the context;
- one whose new code found no room or was refused. That depends on the functions around it.

The new code of an entry was [checked](README.md#optimize-a-module) when it was made, and is
not checked again. The [lowerer](../machine/README.md) behind `optimize` verifies each function
of the module anyway.

If less room is left than the code took on the way and 4 KiB more, the passes run. They would
stop in the same place without a log. A module of less than about 2 KB so never uses one.

## The log

[memo_log.lyr](memo_log.lyr) describes the bytes. A log is a row of segments, one from each run
that found something new. Each piece of code stands there once, whoever names it.

In memory each word has four bytes. On disk a new segment packs the words of its
records if that makes it shorter. In a packed segment a word with low half below 255
and high half below 256 takes two bytes, low half first. All other words take a 255
and the four bytes of the word, least significant first. A long spelling of a short
pair is invalid.

The first place of a segment is a multiple of four. Its low bit on disk names the
packed form. The sum takes the marked place, the uncompressed byte count and the
unpacked words. All places and limits still count uncompressed bytes. Only the
`more` or `anew` line counts the bytes to write. A segment that replaces the log
after dropping unused records stays plain, and later ones may be packed again.

Each segment ends with a sum that goes on from the one in front of it. So the reader notices
a byte that has changed, a log that was cut off and a segment that some other run wrote
behind another log. Then it takes none of it, and says `anew`. The sum finds accidents. It
does not protect from somebody who wants to write a wrong log, and who can write into this
directory can also change the programs there.

The tool has 4 MB for the log. A program of the full dialect takes 2 to 3 MB at first, and an
edit of a line adds 50 to 200 KB. The index takes at most 49,152 records.
If more than three quarters of either allowance are in use, the first request
of a module throws away what it did not need. Many
[short records](../../tests/compiler/coda/graph/remembered.md#short-records)
can fill the index first. A module so large that all of its
results do not fit, such as `optimize` itself, gets only a part of them from the log and
gains 5 to 8 percent.

## Who uses it

[`lyr build`](../../lyren/build/commands.md#native-programs) of a program in the full dialect, by
[improved.lyr](../../lyren/cli/improved.lyr). Its file is `.work/next/.cache/optimize.log`, and
the first line has the digest of `optimize`. Another `optimize` starts a new one.

A request ends at the [budget](portion.lyr) of the tool, which is far smaller in a boot
without Coda. The bytes for the log go out in front of the module, so such an answer can
stop within them. lyr then drops the log and asks without one, in more and smaller requests.

The boot, targets of a workspace with `optimize := true` and components ask without a log.
So the tools never depend on what an earlier build has left.

A boot would gain little from one. It takes a tool whose text is the same
[from the install before](../../lyren/bootstrap/b0/native/README.md#reuse) and asks only for
the others, and most of these are far larger than what a log can hold. With the logs of the
boot before it, the 8 tools that
[one fix of the checker](https://github.com/lyren-lang/lyren/commit/530c9c714) changes took
2.38 s of processor time in `optimize` instead of 2.78 s, on four processors about 0.1 s of
a boot. The logs of all 58 tools have 250 MB, and a boot in which no tool had changed at all
would still take 7.0 s in `optimize` instead of 9.3 s.

A target of a workspace would gain more, since most of them are small. After an edit of one
expression `optimize` took 33 ms instead of 70 for `//formatter:fmt` and 39 instead of 87 for
`//compiler:check`, where the whole command takes about 120. A first build took 7 to 14 ms
more. Several targets can be built at once, so they would need a log for each or a lock.
