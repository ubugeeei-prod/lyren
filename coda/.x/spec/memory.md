# Memory

[Contents](README.md) · [Instructions](instructions.md) · [Types](types.md) ·
[Verification](verification.md) · [Targets](machine.md)

Status: proposed. This page has the rules for memory, its order between threads, the
stack and budgets. It replaces chapters 09, 11 and 12, and sections 5 to 8 of chapter 43
where they are about memory.

Flat memory, `enter`, `leave`, `room` and `spend` exist in [upstream Wire v1][graph]
today. Sections 2 to 9 are only proposed: no tool reads their forms. F1 to F4, M2 and M3
are steps of the [order of work](overview.md). What each form does stands in the
[instruction tables](instructions.md#6-owned-memory).

## 1. Two memories

| | Flat memory | Owned memory |
| --- | --- | --- |
| Exists | main | Proposed, step F2 |
| Contents | One row of bytes from address 0 on | Separate objects |
| Address | An `i32` word | A `ptr`. No instruction makes one from a word |
| At the start | Every byte is 0 | The bytes of an object have no value |
| Wrong access | Traps | The module is refused |
| Who may access | Every function | Whoever holds a grant |
| Cost of an access | A bounds check | Nothing beyond comparisons that the module itself has |

The two are different spaces. An owned pointer is no flat address, and a flat access
cannot reach an owned object. The number that `address` gives is of no use to `load32`.

A first lowering should use flat memory. With the forms of step F0 and F3 it can hold
all data of a Lyren program, also what [threads and C code](host.md) share. The
[gaps](overview.md#10-what-is-missing-for-all-of-lyren) name the exceptions. Flat memory
does not say who owns which bytes. So a pass cannot move a load past a store to other
data, and every access is checked. Owned memory adds that knowledge.

Data for which a proof is missing stays in flat memory
([ADR-074](decisions.md#adr-074)). Nothing is checked at run time in its place: there is
no table of objects, no bitmap of initialized bytes and no tag in a pointer.

## 2. Objects

An object is a range of bytes with a size, an alignment and a lifetime. A new object is
different from every other one, also from an earlier one at the same address. A pointer
to the earlier one does not become valid again.

| Storage | How | It ends |
| --- | --- | --- |
| Heap | `alloc`. If the provider has no room, the second edge is taken | With `free` |
| Frame | `slot`. The size is constant and part of the frame | With `free`, before the function leaves its frame |
| Arena | Library code that divides one large object with `split` | A reset needs all parts merged again. `free` ends the whole |
| Constants and globals | Flat memory, with [start data](host.md#12-data). Owned objects have [no form yet](instructions.md#12-open-points) | |
| Storage of one thread | Foreign calls | As the foreign function says |
| Device registers | A [mapping](#8-volatile-and-device-access) that the module declares | |

A scope that is shorter than its function ends its slots with `free` where the scope
ends. No function has to be split for this.

### Pointers

| Rule | Reason |
| --- | --- |
| A `ptr` is an address and the object that it came from. It can be copied | |
| It gives no permission by itself. The permission is in the `state` | Two copies of a pointer would be two permissions |
| `offset` keeps the object and never checks. The address can lie outside of it. Only an access needs a proof | The end of an array is a useful pointer, and a bound is checked once |
| There is no null pointer | `alloc` has a second edge, and `option` has a tag |
| Pointers are compared by `address`. Equal numbers do not mean the same object | An address is used again after `free` |
| `address` gives a word, and no instruction goes back | A word has no object, so nobody could check its use |

`with_address p a` of [Lyren][l23] picks an address in the object of p. It is
`offset p (a - address p)` behind a comparison of a with the bounds. If a foreign
function returns such an address, the producer uses the pointer that it passed in as p.
`map_address p f` is the same with `a = f (address p)`. The call of f happens once and
keeps its effects, also when the comparison fails afterwards.

## 3. Grants, states and owners

A **grant** says what may be done with one range of bytes of one object. A `state` is a
set of grants. An `own` is the duty to end one object. Neither has a representation at
run time.

| Mode | Bytes | Allows |
| --- | --- | --- |
| `w` | Have no value yet | Writing |
| `rw` | Have values | Reading and writing |
| `r` | Have values | Reading |
| shared | Have values | [Atomic access](#7-sharing-and-atomic-access) and nothing else |

`alloc` and `slot` give a `w` grant for the whole object. A write turns its bytes into
`rw`. This holds for exactly the bytes that were written.

The ranges in all states together never overlap. `alloc` and `slot` give new bytes,
`split` divides and `merge` refuses an overlap. So two grants are also the proof that
two pointers do not reach the same bytes. No certificate is needed. The one exception
is `r` in the inputs of a [call](#6-lending-to-a-call), where nobody can write.

### Linear values

`state` and `own` are [linear](types.md#51-linear-values): each path uses such a value
exactly once. Each edge of a branch passes the same `state` on, since only one runs. No
instruction ends a `state`. It goes to the caller with `return`, or to the callee of a
tail call. An `own` ends with
`free`, or it is passed on, also to a foreign function that releases the object.

A second `free` uses an `own` twice, and a forgotten one never uses it. So both are
refused, and a leak is an error too. `free` also needs the grants for all bytes of the
object. Therefore no part can still be in the hands of someone else.

`free` takes the pointer besides, since an `own` is nothing at run time. In a list of
types an `own` names its pointer, its size and [what ends it](types.md#31-grants-in-a-type).
`free` ends only objects of `alloc` and `slot`. The `own` of a `slot` never leaves its
function, but its bytes can be lent.

Instructions on one chain of states run in the order of the chain. A function without a
`state` input cannot touch owned memory.

```json
{"version":1,"exports":["cell"],"functions":[
  {"name":"cell","results":["i32","i32","state"],"blocks":[
    {"args":["i32","state"],"body":[["const","i64",8,0]],"end":["alloc",2,8,1,[1],[2]]},
    {"args":[["ptr",8],"own","state"],"body":[["const","i32",0],["store_at","i32",4,3,0,5],["load_at","i32",4,3,7],["free",3,4,9]],"end":["return",6,8,10]},
    {"args":["state"],"body":[["const","i32",1],["const","i32",0]],"end":["return",12,13,11]}
  ]}
]}
```

The function stores its input in a new object of 8 bytes, reads it back and ends the
object. It returns the tag 0 and the word, or the tag 1 for `fail oom`. Upstream answers
`P8@93` today, an unknown type.

## 4. What the verifier proves

For each access the verifier follows the `state` to a grant. If one claim has no proof,
the module is refused.

| Claim | Proof |
| --- | --- |
| The object lives | Its `own` has not been used by `free` on this path |
| The range is inside of the object and granted | The [rules below](#how-a-bound-is-shown) |
| The bytes have values, for a read | The mode says so after the writes on every path |
| The address is aligned | The alignment of the object and that of the offset. An access that may be unaligned says 1 |

- A range of 0 bytes may begin at the end of an object. The object still has to live
  (and `0 <= offset <= size` when the size is known); an `alloc(0)` or `slot(0)` keeps
  a live-object marker in `state` until `free`.
- `copy_at` needs values in all bytes that it reads, also in the padding between fields.
  A producer writes the padding first or copies the fields.
- Every pattern of bits is a value of each scalar word or float access type. A tag or a
  `bool` with an impossible number is a matter of the `switch` that reads it. Reading a
  `ptr` from memory requires pointer provenance tracking (step F4 shapes); raw integer
  bits never become a `ptr`.

### How a bound is shown

These rules are all that the verifier has. They need no search, so two tools give the
same answer.

| Step | Rule |
| --- | --- |
| Sums | It writes a word as c + k₁·v₁ + k₂·v₂ and so on, with literals c and k. `const`, `add`, `sub`, `extend_u`, and `mul` and `shl` by a constant give such a sum, but only if it can show that the exact number fits the width. Every other word is an unknown v of its own. A pointer is an object and a sum |
| Facts | They have the form x ≤ y + c, for two unknowns or one and 0. A relation between k·x and k·y (for k > 0) is divided by k, rounded to the safe side |
| Where facts come from | The width of an `i32`. An edge of a `switch` on `lt_u`, `eq`, or `ne` (`ne == 0` gives `x == y`; `ne == 1` against 0 gives `1 <= x`). A grant that the function, the block or a call received: `from` ≤ `to` ≤ 2^63 − 1. The first edge of `alloc`: the size is at most 2^63 − 1 |
| Chains | x ≤ y + a and y ≤ z + b give x ≤ z + a + b, computed with exact/checked integer arithmetic (no wrap); negative cycles (contradictory facts on an unreachable edge) stop propagation cleanly |
| A question A ≤ B | It writes B − A in canonical order by value ID, greedily pairs the first positive and first negative terms of equal k (deterministic across verifiers), and puts the best fact in place of each pair. What is left is compared with 0 |
| Ranges | Two ranges of one mode that touch become one; an empty range carries no bytes but does not erase object liveness. An access, a `split` or a call may reach over several ranges that touch, if the mode of each is enough |
| Alignment | The greatest common divisor of the alignment of the pointer and all numbers in the sum |

At a block with several edges the facts are those at the end of the block that dominates
it, and what its listed grants say. No bound is found by watching a loop. The producer
writes the range that holds at the loop head into the block input.

An example: i < n gives i ≤ n − 1. An element of 8 bytes at i · 8 ends at 8i + 8, and
8n − (8i + 8) is at least 0. So one comparison is enough for elements of every size. The
product cannot wrap, because the grant says that 8n is at most 2^63 − 1.

Lyren asks for the comparison at `xs[i]` anyway, and its other edge is `fail bounds`.
Lyren can have a proof that the verifier cannot repeat. Then the comparison stays, and
its other edge ends in `["trap"]`. That is no lowered failure, because the edge is
proved impossible and only Coda does not know it.

The interpreter keeps track of objects, grants and values of bytes and reports a
violation. If it finds one in a module that the verifier accepts, the verifier is wrong.

## 5. Splitting, merging and joins

| Place | What happens to the grants |
| --- | --- |
| `split s p n` | The first state gets the bytes from p to p + n, the second all others. The range has to be granted |
| `merge s t` | The union. The states do not have to come from one `split` |
| Several edges to one block | All edges have to bring what the block lists. If it lists nothing, all bring the same, and it speaks only of values that are visible in the block |

The two states of a `split` have no order between them and may be used in turn.
Observable events keep their order also then. Passing a `state` to another thread waits
for [gap #5](overview.md#10-what-is-missing-for-all-of-lyren).

A `slot` instruction lowers to a fixed stack offset in its function's frame. To prevent
a loop from aliasing two live instances of the same `slot`, the verifier refuses any
module where a `slot` instruction `S` is reachable along a path on which an `own`
produced by `S` is still live (every loop edge back to `S` must have freed `S`'s `own`
first).

`split` needs no proof that its parts are disjoint. The first one is defined as an
interval and the second as the rest.

A join adds nothing and drops nothing. It is refused if one edge has freed an object or
written bytes and the other has not. A producer does the same on both edges, for
instance with `fill_at`. The rule is strict because a dropped grant could never come
back, and then nobody could end the object.

A loop lists the grants of its head. This function fills an array with zeros. At the head
the first i elements have values and the others do not.

```json
{"version":1,"exports":["zeros"],"functions":[
  {"name":"zeros","results":[["state",[["in",0],0,["at",["in",1],8],"rw"]]],"blocks":[
    {"args":[["ptr",8],"i64",["state",[0,0,["at",1,8],"w"]]],"body":[["const","i64",0,0]],"end":["jump",[1,3,2]]},
    {"args":["i64",["state",[["val",0],0,["at",0,8],"rw"],[["val",0],["at",0,8],["at",["val",1],8],"w"]]],"body":[["lt_u",4,1]],"end":["switch",6,[[0,3]],[2]]},
    {"args":[],"body":[["const","i64",8,0],["mul",4,7],["offset",0,8],["store_at","i64",8,9,3,5],["const","i64",1,0],["add",4,11]],"end":["jump",[1,12,10]]},
    {"args":[],"body":[],"end":["return",5]}
  ]}
]}
```

## 6. Lending to a call

A function is checked without its callers. So the `state` in its inputs lists what the
function needs, and the one in its results lists what it gives back. The
[notation](types.md#31-grants-in-a-type) names pointers and lengths by their places.

The caller may pass a `state` that holds more. The rest stays with the caller, and the
callee cannot reach it. State result k brings the rest of state input k back, together
with the listed grants (for a function with outcomes, every outcome maps its `state`
results by position to the same input `state` indices; if an outcome has no matching
`state` result, that input's rest must be empty). If there is no such result, nothing
may be left.

| The function lists | The caller needs | After the call the caller has |
| --- | --- | --- |
| `rw` | `rw` | What the results list |
| `w` | `w` or `rw` | What the results list |
| `r` that comes back whole | `r` or `rw` | What it had before, so `rw` stays `rw` |
| `r` that does not come back, or only in part | `r` or `rw` | What the results list, as `r` |

- Two `r` ranges in one list may overlap. So one text can be both inputs of a
  comparison. Then both have to come back. An `rw` or `w` range overlaps no other one.
- A tail call is checked like a call with a return behind it. So it cannot lose the grants
  of a `slot`, and what is left over goes to the caller of the function.
- A function returns exactly the grants of its results. It cannot keep one for itself.
- `alloc` stays where the source has it, since the provider of the storage can observe a
  request.

This program puts an `i64` into a box, reads it through a loan and ends the box.

```json
{"version":1,"exports":["use"],"functions":[
  {"name":"box","results":["or",[["ptr",8],["own",0,8,"alloc"],["state",[0,0,8,"rw"]]],["state"]],"blocks":[
    {"args":["i64","state"],"body":[["const","i64",8,0]],"end":["alloc",2,8,1,[1],[2]]},
    {"args":[["ptr",8],"own","state"],"body":[["store_at","i64",8,3,0,5]],"end":["return_as",0,3,4,6]},
    {"args":["state"],"body":[],"end":["return_as",1,7]}
  ]},
  {"name":"get","results":["i64",["state",[["in",0],0,8,"r"]]],"blocks":[
    {"args":[["ptr",8],["state",[0,0,8,"r"]]],"body":[["load_at","i64",8,0,1]],"end":["return",2,3]}
  ]},
  {"name":"use","results":["i64","state"],"blocks":[
    {"args":["state"],"body":[["const","i64",7,0]],"end":["invoke","box",[1,0],[1],[2]]},
    {"args":[["ptr",8],"own","state"],"body":[["call","get",2,4],["free",2,3,6]],"end":["return",5,7]},
    {"args":["state"],"body":[["const","i64",0,0]],"end":["return",9,8]}
  ]}
]}
```

`box` has two [outcomes](instructions.md#outcomes), and only the first one has an object.
`get` asks for `r`, and `use` still has `rw` afterwards. So `free` finds the whole
object.

### A loan as a result

A function that returns a part of its input returns two numbers, not a new pointer. Its
grants cut the input at these numbers. Here are the results of a function that finds a
word in a text of `["in",1]` bytes:

```json
["i64","i64",["state",
  [["in",0],0,["at",0,1],"r"],
  [["in",0],["at",0,1],["at",1,1],"r"],
  [["in",0],["at",1,1],["at",["in",1],1],"r"]]]
```

The caller learns from the list that start ≤ end ≤ length. The three ranges together are
the whole input, so the caller has its old right back. It can read at `offset p start` as
soon as it has compared start with end.

A function that picks one of two inputs returns them as two outcomes.

### Facts for passes

| A pass may | Condition |
| --- | --- |
| Exchange two accesses | Both read, or their ranges have no common byte. Neither is atomic, a fence or volatile |
| Use an earlier load again | The same bytes and type, and no write to them between the two on the chain |
| Drop a `load_at` that nobody reads | Always. It cannot trap |
| Drop a store | The bytes are written again or their object ends before anything reads them |
| Move an access past a call | The call does not list its bytes, or lists them as `r`, gives them back, and the access reads |
| Keep a loaded word over a call | The same. No byte changes that the call does not list as `rw` or `w` |
| Widen a store to neighbouring bytes | Never without a grant for them |
| Drop an atomic or volatile access or a fence | Never because its result is unused |

The new module is verified again. General duties are in [Execution](semantics.md) and
[Verification](verification.md).

## 7. Sharing and atomic access

The [memory model of Lyren][l22] says what the orders mean, when one event happens
before another and what a data race is. Coda uses it without a change. There is one
model for all modules, and no field selects another. The forms and the permitted orders
are in the [instruction table](instructions.md#7-atomic-volatile-and-device-access).

The form [`thread`](host.md#4-threads) starts a thread, and the library joins it. A form
that also hands a `state` to the new thread and takes it back is missing.

| Rule | |
| --- | --- |
| Exclusive | `r`, `w` and `rw` grants are held by one state. Another thread cannot touch these bytes |
| `share` | The bytes need values first. Plain access to them ends |
| `unshare` | Makes the grants exclusive again. All parts have to be merged before |
| Same bytes | Two atomic accesses to one place use the same width at the same address |
| Waiting, time, volatile access | They order nothing between threads |

So a valid module has no data race inside of owned memory. For flat memory
[Host](host.md#4-threads) says what a race gives.

| Subject | Rule |
| --- | --- |
| `atomic_rmw_at` | Arithmetic is modulo the width of `W` |
| `ptr` | `xchg`, load and cas give the old pointer with its object, but no grant for it |
| `compare_exchange_weak` of Lyren | May become `atomic_cas_at` or `atomic_cas`, which has only runs that Lyren permits. A recorded run with a failure for equal words cannot be repeated with it |
| Target without a lock-free form | The build says unsupported. It never puts a lock there silently |
| Critical section as a replacement | It is selected separately, never by default. It has to exclude all cores and interrupts, undo itself on every exit and order the compiler and the devices. It is not lock-free |
| Loops that try again | They promise no bound on the time |
| Foreign code on the same bytes | Layout, width, alignment, lifetime, orders and the set of threads have to match. A C declaration proves none of them. An access function is better |

### Protocols

An acquire order alone gives no grant. A lock has to hand out the exclusive grant of
what it protects, and the verifier cannot derive that from atomic operations. It is a
statement about the code of the lock, a **protocol**, and somebody has to review it.

| Part of a protocol | Values |
| --- | --- |
| Name | Unique in the module |
| Kind | `mutex`, `rwlock`, `semaphore`, `atomic`, `external` |
| Order | One of the five orders |
| Scope | `thread`, `process`, `device`. The target has to support it |
| Grants | What a function of the protocol takes and gives, as in section 6 |

| Who | Does what |
| --- | --- |
| Verifier | Checks the declaration and every use of the grants. It does not check that the code keeps the promise |
| Reviewer | Checks that code. A test or an interpreter run is no proof |
| Interpreter | Runs a simple model of a kind and reports a violation. For a protocol without a model the run is inconclusive |
| Cache | A changed declaration makes all results that used it invalid |

If a protocol is wrong, the guarantees end there. That gives the optimizer no
permission to assume anything else.

## 8. Volatile and device access

A module declares a mapping with its address, its size and the permitted widths. Only
`volatile_load` and `volatile_store` reach it.

| Rule | |
| --- | --- |
| Each access runs once, at its width | It is never dropped, joined, divided, repeated or moved past another observable event, also if nobody reads the result |
| No permission from a number | An owned pointer with the same address does not replace the mapping |
| No atomic access | A register is never treated as an atomic object |
| No plain access | `load_at` and `store_at` on a mapping are refused |
| Order | Volatile accesses keep their order. They order nothing between threads |
| Fault of the device | A trap |
| Direct access of a device to memory (DMA) | Needs a contract that says who holds the bytes when, and who cleans the cache |

The contract of the device also fixes the direction of each register, its order and the
care for the cache. Coda trusts it like a foreign declaration.

## 9. Pointers in memory

A list or a tree keeps the pointer to a node inside another node. `store_at "ptr"`
writes it. After `load_at "ptr"` the verifier knows the address but no grant. The duty
to free the node must have been somewhere in between, and an `own` cannot be in memory.
There is no rule for that yet. Three are possible.

| Way | How | Cost |
| --- | --- | --- |
| Shapes | The module declares records whose fields may own an object of a shape. A store moves the token into the field, and a load takes it out | A second, small type system in the verifier |
| Certificates | The producer sends a proof | A checker that does not exist |
| Flat memory | Such data stays there | No facts about aliasing inside of trees |

Flat memory needs no decision and is the start. Shapes are the recommendation, because
the data declarations of Lyren have the same form. They are step F4. An experiment comes
first, with a tree and with a list that is reversed in place. Nobody fixes the encoding
before.

The first two ways have to keep these rules:

- A pointer is read only from a place where `store_at "ptr"` wrote it, or where one
  `copy_at` put all bytes of it. A pointer that was written in parts, filled or stored
  as a word is not one. Otherwise memory would turn a word into a pointer.
- A copy of the bytes copies the pointer and never the duty to free.

A pointer that is not the owner, such as the link to a parent, gives an address and
nothing more. Its access needs a grant from elsewhere.

## 10. Stack capacity

[Lyren][l31] accepts a bound of the stack, or a check that decides before the stack
grows. A bound needs nothing in the module. The check uses the
[actions of main][actions]. The module says in `room` how many bytes its frames have,
and a call that could be one too many asks first ([ADR-073](decisions.md#adr-073)).

```json
{"version":1,"room":4096,"exports":["sum"],"functions":[
  {"name":"sum","results":["i32","i32"],"blocks":[
    {"args":["i32"],"body":[],"end":["switch",0,[[0,1]],[2]]},
    {"args":[],"body":[["const","i32",0],["const","i32",0]],"end":["return",1,2]},
    {"args":[],"body":[["room"],["const","i32",64],["lt_u",3,4]],"end":["switch",5,[[0,3]],[4]]},
    {"args":[],"body":[["enter",64],["const","i32",1],["sub",0,6],["call","sum",7],["leave",64],["add",0,9]],"end":["return",8,10]},
    {"args":[],"body":[["const","i32",1],["const","i32",0]],"end":["return",11,12]}
  ]}
]}
```

The room admits 64 nested calls of 64 bytes. The interpreter returns `0 2080` for 64.
For 65 the first word is 1, the failure, and the second one means nothing.

| Rule | |
| --- | --- |
| Who pays | Only a cycle of calls that no bound covers. One comparison may cover a whole tree of calls below it |
| Who chooses the number | The producer. No pass changes it, or the optimizer would decide which call fails. Charges join only by the [rules of main][charges] |
| Way out | What the failure path calls is part of the comparison, destructors included. It is no second request |
| Tail calls | Charge nothing. They reuse the frame |
| `enter` without enough room | Traps. After the comparison it cannot happen |
| `slot` | Its bytes belong to the real frame |

The image makes the count true. The lowering knows the real frame of every function.

1. For each charge it takes the deepest stack that can grow before the next charge, with
   the largest frame that tail calls can reach.
2. It divides that depth by the charge. The largest ratio times `room` is the reserve.
3. It adds what stands above the first charge, foreign calls (using a fixed build-time
   allowance or a per-import stack bound, since opaque C symbols carry none), and
   permitted interrupts.
4. If the target cannot give that much, the build fails. It also fails if a cycle of
   calls has no charge and no bound.

## 11. Budgets

`spend` takes units from the budget of a run. A Lyren program has none, so its lowering
writes no `spend`. A program or compiler that wants a deterministic limit writes it, for
instance for evaluation at compile time. The end is *exhausted*, which is no trap and no
result. The fuel of an interpreter stays outside of the program.

Bounds on work, allocations or bytes are no part of a module. A build can
[check them beside it](types.md#7-resource-bounds).

## 12. Open points

| Question | State |
| --- | --- |
| Two threads that read the same bytes | A call can lend them twice, but `thread` passes one word and no `state`. The same gap as for [shared grants](instructions.md#12-open-points) |
| Bounds that these rules do not show | A product of two unknowns, such as row · width + column, and an index behind `rem_u` or `and`. The comparison stays, or a [certificate](optimization.md#7-decisions-that-are-needed) replaces it |
| Order of inputs that point into one object | The callee takes two pointers for two objects. It cannot join neighbouring ranges of them. The caller can |
| Protocols and mappings | They have no JSON form. It is also open where the direction, the order and the care for the cache of a device are written |

[graph]: ../../graph/README.md
[actions]: semantics.md#actions
[charges]: semantics.md#charges
[l22]: ../../../lyren/.x/spec/22-memory.md
[l23]: ../../../lyren/.x/spec/23-provenance.md#one-derivation-rule
[l31]: ../../../lyren/.x/spec/31-cost.md#stack-capacity
