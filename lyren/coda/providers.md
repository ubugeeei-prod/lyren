# Choosing a provider in Coda modules

`with (alloc p) (e)` runs `p` once under the surrounding provider. Then `p` serves the
requests of `e`, as in [`lyr run --interpret`](../interpret/storage.md), also those of the
functions that `e` calls. [providers.lyr](providers.lyr) lowers it.

## Bodies that ask nothing

With `alloc r`, `(cons (5, rest))` needs no slot when `rest` is an existing `box list`,
since the [placement rule](../.x/spec/25-placement.md#finite-representation-and-costs)
puts `cons` in line. Even an empty arena suffices, and the list can outlive it. See
[RUN.UNIT.277 and .278](../.x/tests/evaluation/units/boxed_sums.lyr) and [`boxed_scope`
in suite 75](../../tests/compiler/coda/next/memory_programs.txt).

[properties.lyr](properties.lyr) checks the whole body, including each payload. It
accepts numbers, truth values, `none`, locals it can pass on directly, tuples, nullary
constructors and inline sum constructors built from those forms. Such a scope evaluates
`r` and then the body, in every mode.

## The word of the provider in place

Any other body is for Program mode. A word of the request header, behind the free lists,
holds the address of the counter of the provider in place. It is 0 for the heap, as the
memory is at the start.

- A scope saves the word, writes the address that `p` gives and lowers the body without
  tail calls. Behind the body it writes the saved word back. So a function that calls
  itself from there is a recursion that is no tail call, which the program may refuse as
  `unsupported memory`.
- A failure that leaves the body writes it back too. The saved word is an entry among
  the [owners](drops.lyr), so each exit that drops what the body holds restores it, in
  the reverse order of the scopes, and an `attempt` inside of the body leaves it alone.
- A `box`, a `string.copy` or a text with holes asks the provider that the word names when
  it runs. So a function or a closure asks where it runs, regardless of where it was made.
- `main` starts with a word of 0. If no name in the program stands for it, nothing calls it
  below a scope, so its code outside of each scope has no provider. `scope_can_stand` tells
  the [output of a command](command.md), which then makes no text of what it writes.

## A request

| Step | Rule |
| --- | --- |
| No provider | Take a block from the heap |
| A counter at 0 | No block, and the request is `fail oom` |
| Otherwise | Take a block and count it. A heap without one keeps the slot |

`box e` runs `e` first, so a refused request drops the value. `box.init e` asks first
and skips `e`. The slot stays spent when `e` then fails, and a drop gives no slot back,
as [chapter 25](../.x/spec/25-placement.md) lets an arena do.

[`string.copy`](joined_texts.lyr) reads the source span first. It asks for one
slot and a block for the four-byte length and the bytes. A full provider or heap
raises `oom`. The copy can outlive the source, and the [drop](joined_texts.lyr)
returns the block as for a text with holes. See
[prov_copy](../../tests/compiler/coda/next/provider_programs.txt).

A text with holes evaluates them once from left to right and then makes the same request
for its whole length. A refusal writes no byte, and nothing evaluates a hole again. An
empty copy or text takes a block but no slot, as
[chapter 14](../.x/spec/14-data.md#literal-ownership) asks. See
[prov_joined and prov_grown](../../tests/compiler/coda/next/provider_programs.txt).

`vec.empty ()` saves the word in the vec header. `vec.empty_in p ()` saves
the address of the counter of `p`. On growth, [both](vecs.lyr) read the
saved address. Zero skips the slot check and debit. A nonzero counter
pays only after a successful extension or replacement of the buffer.
See [captured_provider](../../tests/compiler/coda/next/vec_programs.txt).

A request may be lowered before the scope that serves it. So
[`fr_find_scopes`](providers.lyr) goes through the node records first, and only in a
program with such a scope does a request read the word. In a program whose modules are
[built apart](split/README.md) the scope can be in another object, so each object reads it.
Other modules are as before.

## An arena with pages of its own

An arena counts requests, and its blocks come from the heap of the program. They go back to it
one by one, when the drop of their owner walks over them. For
[`storage`](../../.x/bench/awfy/storage.lyr), which makes a tree of 5,461 nodes in an arena,
that was a third of the time. So a function whose blocks all end with it opens the heap at its
start and closes it at its end, and no value that owns only memory is dropped there
([arena_pages.lyr](arena_pages.lyr), [arena_ends.lyr](arena_ends.lyr),
[arena_pages_rt.lyr](arena_pages_rt.lyr),
[#10083](https://github.com/lyren-lang/lyren/issues/10083)).

### Which functions

The types tell that nothing leaves. A function opens the heap if all of this holds:

| Condition | What it keeps out |
| --- | --- |
| Each input is plain words, a loan of them or a provider | A block from before the start that is freed or grown inside, and a place or a cell of the caller that could take a block |
| The result and each payload of a failure is plain words, or none as `oom` | A block that leaves |
| The effects are at most `alloc`, `fail`, `state` and `diverge`, without a letter for more | A request to a handler or the host, which could keep a block or never come back, and a destructor that writes a line |
| The program has one thread, no function that gives turns and no handler that holds boxes | Two functions that are open in turn and not one in the other |
| No constant shares a block that its first use makes | A block that outlives the function |
| The function writes `arena n` and names a value whose drop goes from block to block | A function that would gain nothing |
| No call in the last place, but one that takes a loan of an owner and comes back anyway | A recursion that would need a frame for each turn, as the heap closes behind the call |

Plain words are numbers, `bool` and tuples, records, options and results of them. It does not
matter which provider served a request, since all of them take the blocks of one heap. So the
rule asks for no proof that a tree lies in one arena alone: a node from the heap of the
program ends with the function as well. Anything else goes the old way, and so do a library, a
command, a world and the objects of a [separate build](../build/commands.md#modules-and-files).

### Open and close

`rt_arena_open` copies the heads of the free lists and the place of the next small block into
the frame and leaves the lists empty. So the function gets only blocks that are new, and what
it frees serves only itself. `rt_arena_close` writes the words back. All small blocks since then
are free again with that, and the next one goes where the first of them was. One function can
open the heap inside another one, as their frames do.

Runs of [units](pages.lyr) have to go back one by one. In a program that opens the heap, those
in use are a list through the first rows of their table. `rt_arena_open` starts an empty one,
and `rt_arena_close` gives back what it finds there. That is one step for each large buffer and
for each MiB of small blocks, not one for each node. A run that is freed, grown or cut before
the end leaves the list or changes its length there.

If less than 4 KiB are left for small blocks, `rt_arena_open` takes the next MiB before it
copies the words. Otherwise a loop over a small arena would take and give back a run in each
turn.

### The end of a function

Each way out of the function closes the heap: its result and a failure that leaves it. What
leaves is words by then. In front of that come the drops, in the order as ever. `coda_lower`
gives them a function of their own for each type, and `coda_close` leaves its body empty if it
would do nothing but give memory back, so `optimize` takes the call out. A destructor, a lock,
a function that owns something and a handle of `rc` still get theirs. Inside of the function
nothing changes: a value that ends earlier is dropped there, and its blocks are free for the
next ones.

`next_coda` decides all of this from the types and the body of one function at a time and marks
its clause. `coda_lower` has no [room](README.md#room-for-next_coda) for more than the mark.

The counter of an arena does not change at the end, as a drop gives no slot back either. A
heap that is nearly full can refuse a little earlier than before, since the blocks that were
free in front of the function wait until it is over.

### What it costs

On 2 January 2027, medians of 9 to 15 runs in turn on an Apple M2 Max with other builds
running, in millions of cycles:

| Program | Walk | Close |
| --- | --- | --- |
| `storage`, 1,000 trees of 5,461 nodes | 310 | 219 |
| 1,000,000 trees of 63 nodes | 935 | 853 |
| 60,000 times three trees around two inner arenas | 156 | 149 |
| 20,000,000 trees of 3 nodes | 932 | 1,013 |

The bound for `storage` was 239, from a copy of its module whose blocks came from one run of
addresses by hand. The two calls take 120 instructions more than the drop of a tree of 3
nodes, which is 4 cycles for each arena.

The rows of [arena_programs.txt](../../tests/compiler/coda/next/arena_programs.txt) compare such
functions with the evaluator, [arenas_in_turn](../../tests/compiler/coda/next/stress/arenas_in_turn.txt)
and [arena_units](../../tests/compiler/coda/next/stress/arena_units.txt) open the heap many
times in a small one, and the attacks `closed_arena_` on
[ownership](../../tests/soundness/ownership) try to get a block out.

The size class of a block still takes a search ([request_classes.lyr](request_classes.lyr)).
The leaves of `storage` have one to ten words in any order, so a chain of comparisons went
another way each time. On aarch64 `rt_req_class` is the plain loop that doubles, which
[the lowerer](../../coda/machine/doubling.lyr) turns into a count of zeros. For any other
target it adds three comparisons without a branch up to 64 bytes. That form in front of the
loop hid it on aarch64: `json_lines` takes 200 instead of 210 million cycles without it, and
`storage` 222 instead of 225.

## What is refused

Such a body in a library or a world, whose recursive sums lie in the bump heap and would
charge nobody. Without one a library or world makes the text of `string.copy` as it makes a
text with holes: in that heap, which ends with the call unless the text leaves it.

## Where a counter lies

A provider is the address of its counter. The counter of `arena n` is a slot in the
frame of the function that makes it, and only the first `arena` of a constant of type
`provider` has a slot of its own. So a function that makes a counter in its frame, and
whose result or failure can hold a provider or a function, is refused as
`unsupported memory` at the `arena`, in every mode and with or without a scope. That
takes in a constant with a second `arena` and one that holds providers in an array.

Such a constant has its counter in the request header of the program. In a
[separate build](../build/commands.md#modules-and-files) the object of its module holds the
counter instead, in front of its texts, for at most 16 of them. No text is looked up
there, since the program writes the counter. An object whose code reaches the arena of
another module is refused as `unsupported memory`, and a 17th arena stops at
`limit bindings`.

What a function gives from an input or a constant is still there. Only the types are
asked, though, so a function that makes a counter for itself and passes on a `cell`, a
`ref`, a `mut`, a slice or a vec of providers is refused as well. A sum that names
itself holds what its constructors hold, so a list of numbers holds no provider. The
walk goes 12 types deep, counting the fields of a record or the components of a product
as one, and takes what lies deeper to hold a provider. Small groups of sums that name
one another meet that limit too, since each `option`, `box` or product on the way is a
level. A chain of five through `option (box …)` is one case of many. A result and
failures with more than 256 declared types between them are refused too.

The checker refuses the other ways out: a vec that leaves its arena, a returned
closure that names a local one, and a write of `arena n` into a place of the caller, as
in `slot := arena n`, `mem.replace slot (some (arena n))`, `cell.set c (some (arena n))`
and `vec.push (arena n) xs`. Only the checker stops these writes, since no result or
failure shows them, and it calls three of the four `unsupported` rather than rejected.
Once it takes one of them, the lowering has to refuse it too. The `arena_*_caller`
attacks on [ownership](../../tests/soundness/ownership) fail on that day.

## Functions that give a provider

In a program a call of such a function runs in its own place ([given_providers.lyr](given_providers.lyr)): `make 2` with `| n -> arena n` becomes `(let n := 2; arena n)`. The counter then lies in the frame of the caller, and no function gives it. This also holds for a provider in a tuple, a record or a sum, for a handler as `alloc p`, and for a function that a `let` names, which goes once all of its uses are calls. The call stays as it is, and the rules above refuse it, for:

- a function at all types and a function value;
- a future that is not awaited where the call is, or whose maker takes an owner;
- an input that is a loan, since a `let` has no place for it;
- more than 64 such calls in a program, copies included.

A maker whose body is a future gives the provider where the call is awaited: with `| n -> future (arena n)`, `(make 2).await` becomes `(let n := 2; arena n)` too. The work of such a future runs in the turn of the caller, so a `give_turn` in it works as before.
