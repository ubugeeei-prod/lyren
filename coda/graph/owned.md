# Owned memory in the graph

[Coda graphs](README.md) · [Wire v2](wire.md#owned-memory) ·
[Suite 82](../../tests/compiler/coda/ownership/README.md)

`verify` reads the [types](../.x/spec/types.md#31-grants-in-a-type) and the
[instructions and endings](../.x/spec/instructions.md) of the profile F2, and
those of F3 for [shared grants](#shared-grants). [Trees and nullable pointers](roots.md)
have a page of their own.
It holds them to the rules of the [graph](README.md#refusals), to those below and to the
[rules of ownership](../.x/spec/memory.md). A fault gets its `D`, `G` or `F` code.
[`coda_dis`](dis.md#owned-memory) and [`coda_asm`](asm.md#owned-memory) print and read the
text of such a module. [`evaluate`](#in-the-interpreter) runs one, and
[`lower`](../ownership/README.md#lowered-to-flat-memory) makes one without owned memory of it.
Every other tool still answers `unsupported profile` at the end of a module with F2. That is no verdict.

## Rules of the graph

| Rule | Code |
| --- | --- |
| Two types agree if both are pointers, owners or states. Their parts belong to the rules of ownership. In the signature of a reference the parts have to be the same | G2 |
| A place in the inputs of a block names an input of the function, an input of the same block or an earlier value. It is a pointer where a grant or an owner begins and a word in an amount | G1 or G2 |
| `return_as` names an outcome of its function, which `return` and `call` do not have. An `invoke` has an edge for each outcome of what it calls | G3 |
| An edge of `alloc` or `invoke` gives its own values and then those that the ending makes | G2 or G3 |
| `copy_in` and `copy_out` need the field `memory` | G7 |

## Rules of ownership

These come behind the ones of the graph, function by function. A block is examined behind
the one that dominates it, and one that nobody reaches is held to its own types.

| Code | Reason |
| --- | --- |
| `F3` | Linear `state` or `own` used twice on a path (stale state, duplicate edge arg, double free, outer linear value consumed in loop) |
| `F4` | Linear `state` or `own` never consumed on a path |
| `F6` | Grant mismatch: overlapping `merge`, [two names](../.x/spec/memory.md#two-names-for-the-same-bytes) for the same bytes where a list may not have them, invalid range order (`from > to` or `> 2^63-1`), or join/return losing a grant or initialization fact |
| `F8` | Alignment literal is not a power of two, or pointer alignment is weaker than required |
| `F10` | Read of uninitialized or moved-out (`w`) bytes |
| `F11` | Access or split range not proved inside the object bounds (or offset arithmetic may wrap) |
| `F12` | Access, split or call range not granted by the current `state` (wrong object, missing bytes, suspended parent grant, or writing through `r`) |
| `F13` | Object not proved live (use after `free` or stale generation pointer) |
| `F15` | Invalid `free` (no grants to write for the whole object, surviving split grant, wrong/non-zero pointer, cross-object bytes, or foreign/import object), an `own` that is not what a type says about it, or an import that gets an `own` without the whole object |
| `F16` | Local `slot` escapes its function, crosses `tail` frame destruction, or is re-entered while live |
| `F17` | The second one of a [pair of modules](../ownership/README.md#pairs-of-modules) does something else as seen from outside. No single module gets this |

The [specification](../.x/spec/memory.md#5-splitting-merging-and-joins) says that all edges
to a block bring the same. For a block with several edges this means:

| Input | What the block knows | Otherwise |
| --- | --- | --- |
| Pointer | The object, if each edge brings the same value or the input itself. If not, it is a new object, of which only the lists of the block say something | |
| `own` with a list | What the list says. Each edge has to bring an owner of that object with that size and end | F15 |
| `own` | The object begins at the same pointer input for each edge, and has the same size and end | F6 |
| `state` with a list | What the list says. Each edge has to bring exactly that | F6 |
| `state` | The same grants from each edge, of objects and with bounds that the block sees | F6 |

- Two ranges of one list have no byte in common, and if that is not known, the answer is
  F6. Only the inputs of a call may name bytes twice, both to read, and then each has to
  come back whole [under its own name](../.x/spec/memory.md#two-names-for-the-same-bytes).
- All that the states of a call are asked for is shown before anything counts that its
  results say.
- `free` needs grants to write for the whole object. Otherwise the answer is F15.
- A `split` and a write need to know on which side of the range each other one lies. If
  that is open, the answer is F12.
- A tail call is a call with a return behind it, so the results of both are compared.
- What a `state` result has that belongs to no `state` input is what its list says.
- A freed object that the block behind a join does not see is forgotten there.
- `spawn` of a function that takes an owner or a state is `unsupported profile`.
- `invoke_ref`, and `tail_ref` to a function with outcomes, are `unsupported profile` too,
  until [types.md](../.x/spec/types.md) has a rule for such references. Both are held to the
  rules of the graph above.

The rows of [rules.txt](../../tests/compiler/coda/ownership/rules.txt) show what would go
wrong without each rule: a program could read or free what is not there.

## Shared grants

`share` and `unshare` turn all grants of a state, and an [atomic form](atomics.md) with a
state reaches bytes through a shared one. The
[specification](../.x/spec/memory.md#7-sharing-and-atomic-access) has the rules and codes.
Where it leaves something open, the graph does this:

| Question | Answer |
| --- | --- |
| A grant has the wrong mode and its bytes have no value | F12, as for each other access. So an atomic access through `w` is F12, and so is `unshare` of it |
| Several grants, one of which is shared and one `w` | `share` is F12 too |
| A state without a grant | `share` and `unshare` give one back |
| A function lists `shared.r` and gets `shared.rw` | The caller has what the results say, so `shared.r` from then on. A list for [exclusive grants](../.x/spec/memory.md#6-lending-to-a-call) gives the caller its own mode back, and there is no such row for shared ones |

The access has the width of its type, and the pointer has to be known to be aligned for it
(F8). An order that the form does not permit is G11, before any rule of ownership.

A thread that takes a state is `unsupported profile`, so a valid module has one thread for each
shared grant. [Volatile access](wire.md#device-mappings) takes no grant.

## Imports

An [import](imports.md#owned-memory) has no body that its types could be held to, and a
function can pass on what one says. So every call believes its results only as far as
[nothing that the caller knows](../.x/spec/memory.md#what-the-caller-knows) speaks against
them. The last two rules are for imports alone:

| Rule | Code |
| --- | --- |
| An import can end each object whose owner it gets, and a function each one that it does not give back. So one of the states has the whole object to write, as for `free`. For a function that can be `shared.rw` | F15 |
| The results have no grant for an object that the call can have ended, under any name. It ends none whose owner it gives back | F15 |
| They have no grant for bytes that the caller still has, in this state or in another one, also in one that an edge hands on. They name none twice, unless two names went along to read them | F6 |
| Bytes that went along as `r` or `shared.r` come back as one of these | F6 |
| A grant or an owner comes back under the name by which it went along | F6 or F15 |
| An owner that comes back begins at the object, has its size, and is the only one for it: not one more that the caller has, or that the results name | F15 |
| If the caller knows how large an object is, no range of the results goes on behind it, unless the same range went along under this name | F11 |
| A size or a range that the inputs alone say is in order and at most 2^63 - 1. With two outcomes the import can fail for an input that is too large, so then only a literal has to be right | F6 |
| An alignment is a power of two, else the answer is `F8@imports.NAME` | F8 |

A range without a byte only has to lie inside of its object, since nobody can read or write
with it. The order of the grants in a type never decides whether a module is valid.

The [specification](../.x/spec/host.md#6-checks) refuses an import that ends objects if its
types do not take all of one. A call shows that here, and an import that nothing calls is
not examined for it.

## Limits

A look at a grant, a fact, a freed object or an instruction is one more unit of the
[work](README.md#refusals) for a module. A question about a bound looks at all facts that
hold there, at least twice. A function has at most 32,768 sums, 65,536 facts and 8,192
objects, and a state 256 ranges. More than that is `unsupported size`. The tables stand
behind those of all other tools, so `verify` takes 32 MiB.

An export can take and give the types of F2. Each module that
[suite 82](../../tests/compiler/coda/ownership/README.md) draws and `verify` accepts has to
run without a trap.

## In the interpreter

`evaluate` refuses a module as `verify` does. Then it runs it and looks at each access once
more, in a table of all objects. A program without a fault never sees that. In suite 82 the
same tool without the rules of ownership shows what they would have let through:

| What happens | Answer |
| --- | --- |
| An access through a pointer whose object has ended, also if a new one has its place | `trap` |
| An access outside of its object, or with an address that the object or the offset does not align | `trap` |
| A read of bytes without a value | `trap` |
| `free` with another owner, another offset than 0, or of a `slot` of another frame | `trap` |

- An access to 0 bytes touches nothing, so it is none of these.
- `100@3 main` lets `alloc` succeed three times. Without that it fails when there is no room.
- A pointer, an owner or a state takes no number in the request and none in the answer. The
  export gets an object of its own for each pointer, as large as its lists say. Bytes that
  these grant with a value are zeros.
- An outcome of a function with several ones is `return_as K A...`.
- `share` and `unshare` do nothing, and an atomic access is a plain one, since no other thread
  can have the state.
- All objects of a run have 4,096 rows and 512 KiB. An object of `alloc` that has ended
  leaves its row to the next one, and its bytes too if that fits. A `slot` leaves neither. Without room `alloc` fails,
  and a `slot` or an input gives `inconclusive room`.
- Each instruction is one step, and those that copy or fill take one more for every 8 bytes.
  A new object takes one more for every 64.

## Files

| File | Contents |
| --- | --- |
| [owned_types.lyr](owned_types.lyr), [owned_code.lyr](owned_code.lyr) | The cells of the types, and of the instructions and endings |
| [owned_text.lyr](owned_text.lyr) | The number of a type, which stands once in the graph. Every tool has this |
| [owned_check.lyr](owned_check.lyr) | The rules of the graph for them. This file and those below are only in the tools that check these rules |
| [owned_rules.lyr](owned_rules.lyr) | The rules of ownership for each instruction and ending of a function |
| [owned_paths.lyr](owned_paths.lyr), [owned_phis.lyr](owned_phis.lyr) | What holds where a block begins, and which inputs are always the same value |
| [owned_debts.lyr](owned_debts.lyr) | What has to be used from a place on |
| [owned_loans.lyr](owned_loans.lyr), [owned_foreign.lyr](owned_foreign.lyr), [owned_names.lyr](owned_names.lyr) | What a call takes and gives back, what the caller holds that to, and under which names it comes |
| [owned_lists.lyr](owned_lists.lyr) | What the list in a type says, and whether its alignments are powers of two |
| [owned_grants.lyr](owned_grants.lyr), [owned_sets.lyr](owned_sets.lyr) | Accesses, `split`, `merge` and `free` in a set of grants, and the sets, objects, pointers and owners |
| [owned_facts.lyr](owned_facts.lyr), [owned_sums.lyr](owned_sums.lyr), [owned_num.lyr](owned_num.lyr) | The [bounds](../.x/spec/memory.md#how-a-bound-is-shown): what is known about words, their sums, and signed numbers of 64 bits |
| [owned_space.lyr](owned_space.lyr) | Where all tables stand |
| [wire_terms.lyr](wire_terms.lyr), [asm_terms.lyr](asm_terms.lyr) | The width, orders and operation of an atomic form, as they are read from Wire v2 and the text. [sink_terms.lyr](sink_terms.lyr) and [dis_terms.lyr](dis_terms.lyr) write them. The [flat forms](atomics.md) use these too |
| [owned_run.lyr](owned_run.lyr), [owned_heap.lyr](owned_heap.lyr), [owned_entry.lyr](owned_entry.lyr) | What an instruction or ending does in a run, the objects of a run, and those of the export's inputs |
| [wire_grants.lyr](wire_grants.lyr), [wire_deeds.lyr](wire_deeds.lyr) | The types, and the instructions and endings, in Wire v2 |
