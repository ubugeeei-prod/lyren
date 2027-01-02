# Modules built apart

[lyr check](../../build/commands.md) uses `next_split` to give each module the
interfaces of its imports, even for a small target with a single entry file.
Native builds can join the modules or [build them apart](../../cli/separate.lyr).
The linker `coda_link` puts the objects together. Both ways
[have to agree](../../.x/spec/32-toolchain.md#modules-built-apart).

## What another module gets

| A declaration | In an interface |
| --- | --- |
| A function with a written type that has one instance | A stub, which is a call of the object that has the function |
| A function whose type holds a function or an operation of the program | Its text |
| A function whose type holds an array with a length that only a value tells | Its text |
| A function with several arguments whose signature names both `slice` and `mut` | Its text |
| A function that gives a lambda | Its text |
| A function with a bare `fail` in its row | Its text |
| A function that observes addresses or uses `ptr.from_ref` directly or through a local helper | Its text |
| A function that can wait, and one that opens a scope or spawns, itself or through others of its module | Its text |
| A destructor or a function that takes or returns an owner with a cleanup plan | Its text |
| A function whose module does not tell how many inputs its clauses have | Its text |
| An operation, a type, a value, a generic function | Its text |

The standard library is no exception. `env.std.sqlite.queries` and what it uses fill a tree,
so a cut that had its bodies left a program room for about 50 small functions. A check
takes the modules of the library as they are and looks only at the program. A build needs an
object of each of them that has a stub, and checks it then. The cache keeps these objects.

[apart.lyr](apart.lyr) examines the signature and clauses to decide when callers
need the body. A clause alone may leave the number of arguments unclear. In
`| integer n ->`, for example, `integer` could be an imported constructor.
Then `integer n` matches a single argument. A type with one arrow resolves this.
Each module that receives a body compiles it as a local declaration. Here is why
the caller may need it:

- Coda chooses for each object whether a function value is the address of its code and of
  what it captures, or a number of a closure in that object
  ([ref_plan.lyr](../ref_plan.lyr)). A generic call or a function that fails can change
  that choice. So no object may read a function value of another one. Until the splitter
  knew this, such a program stopped in `coda_link` or gave a wrong value.
- What a lambda captures ends with the frame that makes it, so the function that gives it
  is [lowered at the call](../inlined.lyr).
- The handler of an operation is that of a caller, and the numbers of handlers hold for
  one object. See [handlers in an object](../links.md#handlers-in-an-object).
- A function that waits is changed together with its callers, and one scheduler runs the
  whole program. The object with `main` has both, see [Tasks](#tasks).
- An array of `size` elements in `(size : nat, array u32 size)` gets
  [room for the longest one](../sized_arrays.lyr), which Coda finds by looking at all
  calls. Each object would find another length.
- A stub cannot say which loans a mutable destination can keep. For
  [slice copies](../../std/linalg/spans.lyr) the checker needs to see
  that a read of the source ends before the call returns. A caller
  [still cannot lend the same range twice](../../build/tests/separate_frames.lyr)
  when one argument writes to it.

Everything else that a caller and its callee agree on is a word at a fixed place or
follows from the type alone. The [provider in place](../providers.md#the-word-of-the-provider-in-place)
is such a word: an object always reads it, since the scope can be in another one. A refined
or linear type becomes [the type below it](../bare_types.lyr) in every object of a program,
also in one without `main`.

A canonical dictionary has a second lookup key, the head of its type.
A client of `max` asks for `ord` through the signature. This also selects
the dictionaries, including `ord_u32`, even when the client names none.
The checker still chooses the one for the argument type.

For checking, request `D` selects the same declarations in the same order
as `B`. Before each prefix it writes a byte length and a pair of little-endian
words per provider, giving the module ID and the end of its text. The
previous end, initially zero, gives the start. This lets the driver attach
[checked types](../../elaborate/images.md#checked-imports) to the right
module even if two providers declare the same name. Package headers after
the last provider and the client's own source have no imported types.
When a batch does not fit, request `J` gives the same ranges for a single
cut. A `comptime` call takes its checked arrow from the same table as
any other call. Its body remains available to evaluate the expression.

## Addresses of inputs

A pointer made from a borrowed input must point to the place lent by
the caller. Passing a copy of the word would let a read succeed while
changing the address. The splitter keeps the body with the callers so
[loan placement](../links.md#inputs-that-a-pointer-reads) runs over
the whole call chain before Coda chooses how to pass the input.

The `address_observation` effect makes this visible even through a
forwarder in another module. A read through `ptr.from_ref` can lack
that effect, so the splitter also follows calls within a module.
The provider omits the corresponding entry points. Independent
functions still get ordinary object symbols.

[lent](../../build/tests/apart/lent.lyr) compares both addresses with
the original, reads through a private helper and logs one deferred
cleanup. [unlent](../../build/tests/apart/unlent.lyr) rejects a loan
of a local that would be dropped on return.

## Tasks

Nobody calls a function of the object with `main`. So its functions change with all their
callers as those of a joined program do (`links_asked` of [links.lyr](../links.lyr)), and it
has each function that waits. What only computes stays in the other objects, where a task
calls it like any other function.

Linux on x86-64 runs tasks on [other threads](../suspension.md#6-workers) as in a joined
program. A thread has its number in the room for its frames, its own header of the heap, and
shares one cursor with the others. Each object reaches these by numbers that stand in its
code, so all of them have to know of the threads, also one that knows of no task. The driver
looks for a [`with scope`](../../cli/scopes.lyr) that allows two workers and tells every
object. Three things differ from a joined program:

- There is room for seven other threads, whatever the scopes say. A scope still starts no
  more than its own count.
- Tasks that log stay with the parent, since no object knows what the others ask of the host.
- If an object cannot have threads, as one with a provider among its constants, the driver
  compiles all of them again without.

**Held boxes.** A handler whose clauses give turns can [hold a box](../ask_holds.lyr) that must
not go back to the heap yet, whoever drops it. Only the object with `main` has such a handler.
If it finds one and the others do not know, the driver compiles all of them once more, and then
each one gives its blocks back through `rt_req_free`, which asks for that.

**Waits.** A function that opens or closes a line can stay in its own
object. A task that waits on it runs in the object with `main`. All
objects need the same line slots, including objects that only close an
end. They also agree on the clock and the tables that the scheduler
uses to poll connections, files and child processes.

The high five bits of byte 6 in request `O` carry the wait descriptor.
Its low two bits select the generation words and byte transfers. The
next bit requests the clock. The remaining bits select no polling
table, the general table or the table for files only. The general
table covers files too. [Each object](../clocks.lyr) starts with this
descriptor and scans its declarations. When the set grows, the driver
restarts with the new descriptor in every object's cache key. This
gives the same layout in either order. The line table precedes any
[shared constants](#shared-constants) between the texts and the headers.

**Agreement.** Each object has a function
`agrees_MODULE_tTHREADS_kHOLDS_bHEADERS_hHEAP_ePAGES_wWAITS` that
nobody calls. `coda_link` refuses objects that do not say the same there, or say nothing, and
the driver names the file: `module 3 has another number of threads than module 0`. The linked
program does not have these functions. Even if all objects predate
the wait field, the linker refuses them. The [line test](../../build/tests/apart/lines.lyr)
checks the generation after cancellation, links the same objects in
reverse order and checks refusals for differing or missing descriptors.

A function that opens a scope without `async` in its type is refused if only another module
shows that. An interface is made from one tree, so its callers have a stub.

## Shared constants

A loan of a constant aggregate must keep its address wherever it is
read. A program can return the loan from one module and compare it
with a loan of the same declaration from another. The name alone
cannot identify it. Each cut reports the source offset of the declaration
and its spelling. The [driver](../../cli/places.lyr) uses the provider
ranges of `D` (or `J` for an individual cut) to recover the defining
module. A declaration past the prefix belongs to the target itself.

When a cut needs a place, [the lowerer](../object_places.lyr) replies
with `places@`, the bytes reserved for local arena counters, then one
row per loaned constant in declaration order. Each row gives the source
offset, the length and bytes of the name, and the size of the place.
A high bit on the size means that the known bytes of a table follow.

- For a [table](../tables.lyr) the first consumer emits the bytes
  behind its own arena counters and before its texts. Later consumers
  address that same data segment. The order in which the linker reads
  the objects has no bearing on the address.
- For a [computed value](../shared_places.lyr) all consumers share
  one slot including its initialization word. The first loan fills it
  using the same protocol as a joined program, also with workers.

The driver retries with the same total reservation in every request
`O`. After the tree it appends `C`, the room for computed places rounded
up to 64 bytes, and pairs of declaration and storage offsets for this
object. All numbers here are little-endian words. These bytes are part
of the object cache key. The lowerer checks the offsets before use.

[The comparison](../../build/tests/separate_agrees.lyr) runs
[tables](../../build/tests/apart/tables.lyr) joined, apart, with the
same objects linked in reverse order, and after edits of the same
length. Two private declarations with the same spelling have distinct
values.

## Ownership

[The extractor](ownership.lyr) gives a destructor a second lookup key,
the spelling of its receiver in the type declaration. The private function
stays in its own module. Selecting the type now brings in the destructor
and its helpers even when the client names only a factory. A stub for
the factory would lose the caller's duty to drop its result.

An owner inside an option can still cross a stub. The [object
lowerer](../received.lyr) reads the checked argument types of exports
and the checked result and failure types of imports. It queues the
destructors of their owned parts before closing the object, including
instances for concrete record arguments. A loan carries no such obligation.
The ordinary move and drop flags determine which parts are live on each
exit. A missing destructor instance still refuses the object. Only a
joined program can infer that no constructor ever ran.

When a record has [published moves](../../elaborate/owned_paths.md#published-field-moves),
its text includes the checked product and selection. Walk the marked
fields in declaration order to write the paths. The cut checks this
promise again. An unselected product supplies no permission. Compare
the [interfaces of two list orders](../../build/tests/separate_names.lyr).

If all providers supply text alone, the last cut has the complete program.
With the default stack budget the driver sends that cut to the ordinary
program compiler. It can then plan both arms of a suspended
[race](../../build/tests/grants/app/paused.lyr) together. A program with
another object or an explicit stack budget still takes the object path.

## Stubs

In a cut, a function of another module is `foreign (unit := "p0_1_name",)` with its type.
It is a function of Lyren and none of C. So it can fail, a tail call reaches it, and a loop
through two modules needs no stack. Ask `sep_unit_extern` in
[separate.lyr](../separate.lyr) before you treat what is `foreign` as an import. A function
that needs a feature of the processor has [a second body](../features.lyr) for callers that
have the feature. A stub has none and leads to the one that asks first.

The linker keeps the [requirements](../../../coda/graph/features.md) of each live
function. It reads the whole ordered list, shares the names across objects and
writes their final indices in the same order. A repeated name in one list is
invalid. Two functions can need the same feature without imposing it on their
callers. A stub and its definition, or two copies of a runtime helper, must
agree on the list by name. The linker cannot export a guarded `main`.

The first byte of the [object request](../../cli/separate.lyr) selects the
target. It belongs to the [shared cache key](../../cli/improved.lyr) even when
the same source is built for two processors. A test for a known feature of a
different processor gives zero. An unknown feature is unsupported.

The [features program](../../build/tests/apart/features.lyr) asks for both
kinds of evidence and takes one twice. The [driver test](../../build/tests/separate_agrees.lyr)
builds it joined and apart and expects `value 23` on every path. The
[object tests](../../build/tests/separate_objects.lyr) check malformed lists
and the guard on the entry point.

The names of types in the same module are looked up. An interface is made from one tree,
so a name from another module tells nothing. `sep_stays_apart` in
[separate.lyr](../separate.lyr) knows all types. It gives a public function that no other
object can call a private name, and it refuses a stub with such a type. So what the
splitter misses is refused and never read wrongly.

## Failure payloads

When the signature is inferred, the caller checks the body and learns the failure
type. In [payload](../../build/tests/apart/payload/right.lyr) it can catch a pair
or pass it on through a written `fail (u32, u32)`. That signature tells both objects
the layout of the result. A [different row](../../build/tests/apart/mismatch/right.lyr)
that allows only `fail u32` is rejected at the declared type.

A bare `fail` admits every payload. A stub would leave each object guessing which
columns to return. [The splitter](apart.lyr) sends the body to the caller, and
[the producer](../separate.lyr) keeps that function private. The object with
`main` can then [collect the payloads](../bare_failures.lyr) before lowering.
In [untold](../../build/tests/apart/untold/right.lyr) the two modules raise a
pair and a number. The pair reaches the entry intact. A typed `attempt` still
requires a known failure row.

## Returned closures

A module can return a closure to a caller in another module. The cut
includes the maker's body in the caller's object. [Lowering at the
call](../inlined.lyr) gives the environment storage in the caller's
frame. A closure tag or an address in a dead frame cannot cross the
object boundary.

In [returned](../../build/tests/apart/returned/right.lyr), the maker
copies a number and moves a strong handle into each closure. The caller
invokes one and leaves the other unused. A clone of the second handle
must still work after the unused closure drops. Once the clone goes
away, neither weak handle may upgrade. The joined and separate programs
both return `(43, 0, 0)`.

A loan of the maker's [local box](../../build/tests/apart/escape/left.lyr)
would expire before the call. Both builds reject the closure at the
borrowed capture. [The comparison](../../build/tests/separate_agrees.lyr)
checks the diagnostic and the program output on the two paths.

## The room for frames

All objects share one room of 8 MiB, and none sees what a function of another one takes.
So a caller counts 4,096 bytes for each call of a stub. A public function that takes more
with the calls below it, or that can come back to itself, starts with the
[question](../recursion.md#the-question) for what it needs. A full stack ends the program as
in a joined one then, as [`wide`](../../build/tests/apart/wide.lyr) shows. A function that
takes less has no question, and the small ones cost nothing.

- An object that takes more than 8 MiB without a recursion is refused, see
  [`large`](../../build/tests/apart/large.lyr).
- A joined program has 8 MiB for its recursions and what all other calls take besides. So a
  recursion that ends close to the limit there can be too deep apart.

## Code that runs early

`comptime` runs while a cut is built, and the evaluator can call no stub. So if a module
has such code, the driver asks for the interfaces once
more with `F`. There each stub brings the text that it stands for. [early.lyr](early.lyr)
follows the names from such code through all modules, and a cut takes the texts of what it
meets. Everything else in the cut stays a stub, so a program without `comptime` has the
cuts that it had before. If the longer table has no room, the driver keeps that of `X`.
Then early code that calls a function of another module is refused.

When the evaluator or a WASI build needs one tree, request `T` carries
the same bodies as `F` and starts the search at every declaration in
the last module. A provider still uses its ordinary compile-time roots.
For the entry point, a call to a provider now pulls in the function
and its private dependencies. The driver checks that tree with ordinary
settlement, so a remaining object stub cannot run. The interface table
must fit the [driver budget](../../cli/coda_steps.lyr) and each cut still
has the parser and checker limits.

## Calls across modules

A stub hides the calls of its function. [The cycle walk](cycle.lyr)
follows its body references and the ordinary references of functions
sent as text, including generic functions. A function with `diverge`
ends that walk.

For a cycle through a generic function, names alone cannot tell whether
an argument gets smaller. The batch asks for individual cuts. The high
bit of the prefix length in `C` tells [the driver](../../cli/stages.lyr)
to use `T` to collect the bodies reachable from this module. The driver
puts the original module first and asks `next_groups` for the same
termination check as in a joined unit. A refusal keeps the position of
the call and stops the build before linking. Only the ordinary cuts
produce objects.

## The flags

Each declaration in an interface starts with one byte:

| Flag | Meaning |
| --- | --- |
| 1 | It is public |
| 2 | It has one form that its type tells, so others can have a stub |
| 4 | Its row has `diverge` |
| 8 | Its value has code that runs early. `F` and `T` set it |
| 16 | Behind the stub and its names stands the whole text, with its length in front. `F` and `T` set it |
| 32 | A public function without a single form or `diverge` carries its calls in its text |

The byte of a module has 64 if the module has such code. This is a format between tools of one build, and no file keeps it.

## What is refused only here

The [specification](../../.x/spec/32-toolchain.md#modules-built-apart) has the list with
the reasons. Most entries need a pass that `link_prepare` in [links.lyr](../links.lyr) runs
only for a whole program, where `links_asked` holds. Their verdict is `unsupported
expression`, `memory`, `type`, `generic` or `effects` with the place. The others are

| Program | Verdict |
| --- | --- |
| A cycle through stubs alone without `diverge` | `cross-module non-diverge cycle` from `next_split` |
| A function or an operation in the type of a public function behind a name of another module, as `change -> u32` for an imported `change : type := u32 -> u32` | `unsupported import`, or `unresolved external symbol` from `coda_link` |
| A function that opens a scope only through a function of another module, without `async` in its type | `unsupported expression` |
| A module that gives `spawn` to others under its own name | `a module passes spawn on` from `next_split` |

`lyr check` takes all but the first of these. To get such a program built, write the type
out, put `diverge` on the cycle, or make the modules short enough to be joined.

## Check a change

[separate_agrees.lyr](../../build/tests/separate_agrees.lyr) builds each program of
[apart/](../../build/tests/apart/) in both ways and compares the verdicts, what the
program prints and its status. It is part of `./x cli_tests`. To add a program, write
`NAME.lyr`, `NAME/left.lyr` and `NAME/right.lyr`, and give the expected output in the
test. The test makes both modules too long to be joined by adding a list that nobody uses.
Wrap a second copy of a generic helper around a function value, as `values.lyr` does, so
that the two objects choose differently.

The programs of [suite 75](../../../tests/compiler/coda/next/README.md) are a larger source.
Put the declarations of one into a module in front of `main`, make each public, and add the
unused list. Do the same with only the first half of them. Of about 1,600 programs that
build joined, 28 gave another result apart before the rules above, and none does now.
