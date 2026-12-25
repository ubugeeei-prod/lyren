# The profile for all of Lyren

[← 42-order](42-order.md) · [Contents](README.md)

[Coda Wire alpha](contracts.md#extension-proposal) · Here “Wire v1” means the upstream JSON format · Part 1 of 1

Status: proposed. This chapter says what Coda needs so that all of Lyren can be
compiled through it. It selects from the other chapters and puts the selection
on [upstream Wire v1][graph]. For a module that comes from Lyren it wins over
chapters 00 to 36. The reasons are in ADR-069 to
[ADR-077](35-decisions-10.md). Upstream facts are those of `1a84ed0f6`.

“Lyren” means the language of its [specification][spec], not the dialect that
C0 compiles today.

## 1. Rules

1. Upstream Wire v1 is the base. Its rules for values, blocks, words, flat
   memory, charges and traps hold as they are.
2. Additions are forms of the same JSON: a type, an instruction, an ending or a
   module field. A reader that does not know a form refuses it.
3. Each instruction has one result or one trap for every input. Nothing is
   undefined, and nothing is promised without a check.
4. A failure of a Lyren operation is an edge and a value, never a trap.
5. What the checker of Lyren has decided is either checked again by the verifier
   or not used. No proof term of Lyren enters a module.
6. A form is added only if words, calls and branches cannot say the same without
   loss for the machine or the optimizer.

## 2. What agrees now

| Subject | Rule | Lyren | Record |
| --- | --- | --- | --- |
| Signed minimum by −1 | The minimum, remainder zero | [Chapter 16][l16] | ADR-070 |
| Shift by the width or more | Count modulo the width. Lyren compares first and fails | [Chapter 30][l30] | ADR-070 |
| Traps | One outcome. The code is a diagnostic | [Chapter 30][l30] | ADR-071 |
| Tail calls | Always reuse the frame inside Coda | [R044][l38] | ADR-072 |
| Stack | Checked before growth, reported as a failure | [Chapter 31][l31] | ADR-073 |
| Budget | Only if the program asks | – | ADR-073 |
| Uninitialized reads, stale pointers, second frees | Refused before the run | [Chapters 22][l22] and [23][l23] | ADR-074 |
| NaN results | One pattern | [Chapter 15][l15] | ADR-076 |

The upstream text already has the first two rows and the tail calls. It leaves
the reason of a trap open as Q4, and the stack in part as Q6. These records are
the answers that this proposal suggests.

## 3. The features sorted

The 30 features of the [registry](36-registry-04.md#15-versioning-and-feature-flags)
fall into four classes. Their chapters describe each one in full.

| Class | Features | What it means |
| --- | --- | --- |
| Needed | `core`, `memory`, `sync`, `atomics`, `fnptr` | The forms of sections 7 and 8. They are a condition for Coda as the main backend |
| Lowered before Coda | `cert`, `wideint`, `f128`, `fin`, `threads`, `tls`, `channels`, `async`, `handlers`, `effect_rows`, `fail`, `state_regions`, `arena`, `collections`, `niche`, `mutable_views`, `feature_dispatch` | The front end writes them with the needed forms, as section 4 says |
| Later | `simd`, `fastmath`, `debug`, `board`, `component`, `dynamic` | Speed, tools and further targets. Programs are correct without them |
| Not used | `gc`, `exceptions` | Lyren has neither a mandatory tracing collector nor an unwinding runtime |

`f32` and `f64` belong to `core`. Upstream has neither yet. Volatile and device
access belong to `memory`.

## 4. How Lyren reaches words, calls and branches

| Lyren | In Coda |
| --- | --- |
| Fixed width up to 64 bits | One `i32` or `i64`. The lowering keeps unused high bits in the form that it chose, and restores it after an operation that can leave it |
| Wider integers, `nat`, `int`, rationals | Several words with calls or inline sequences. A flat result list returns them |
| `fin n` and ranges | A word. The checks of its conversions are comparisons |
| binary16 and binary128 | Calls to library code over words |
| Products and tuples | One value for each field. In memory, a layout with fixed offsets |
| Sums, `option`, `result` | A tag and the words of the largest alternative, or the compact code of the [layout](03-types-03.md). A match is a `switch` |
| `fail e` and `with attempt` | A result list that starts with a tag. The caller branches on it. Several failure types are cases of one tag |
| Slices and strings | A pointer and a length |
| Closures | A function reference and the captured values. A closure that is known at the call needs neither |
| Dictionaries and type parameters | Specialized. What stays open is a record of function references |
| Handlers | A direct call where the handler is known. Otherwise a function reference, or a state machine when the rest of the computation is captured |
| `async` and futures | A state machine whose storage the caller owns |
| Threads, channels, locks, `tls` | Calls at the platform boundary, with atomic operations and shared storage inside |
| Loans, regions, proofs, usage | Nothing at run time. Loans and owners become the tokens of section 7 |
| Destructors | Calls on every path that leaves the scope, in the order of [chapter 26][l26] |

Two properties have to survive. Evaluation order stays that of the source, and
the first failure wins. An allocation request stays where the source has it,
since [providers can observe it](42-order.md#4-questions) (Q9).

A failing operation shows the pattern. This function shifts left. It returns a
tag and a value, and tag 1 stands for `fail invalid_shift`.

```json
{"version":1,"exports":["shift"],"functions":[
  {"name":"shift","results":["i32","i32"],"blocks":[
    {"args":["i32","i32"],"body":[["const","i32",32],["lt_u",1,2]],"end":["switch",3,[[0,2]],[1]]},
    {"args":[],"body":[["const","i32",0],["shl",0,1]],"end":["return",4,5]},
    {"args":[],"body":[["const","i32",1],["const","i32",0]],"end":["return",6,7]}
  ]}
]}
```

Upstream accepts it. `shift 1 31` returns `0 -2147483648`, and `shift 1 32`
returns `1 0`. With evidence that the count is below 32 the lowering writes only
the `shl`.

## 5. Stack capacity

[Chapter 31][l31] accepts a bound or a check that decides before growth. A bound
needs nothing in the module. The check uses the upstream actions. The module
says how much room its frames have, and a call that could be one too many asks
first.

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

The 4,096 bytes admit 64 nested calls of 64 bytes. The upstream interpreter
returns `0 2080` for 64. For 65 the first word is 1, the failure, and the second
word means nothing.

- **The image makes the count true.** The lowering knows the real frame of every
  function. For each charge it takes the deepest stack that can grow before the
  next charge, with the largest frame that tail calls can reach. It reserves room
  times the largest ratio of that depth to its charge, and adds what stands above
  the first charge, foreign calls and permitted interrupts. If the target cannot
  give that much, or a cycle of calls has no charge and no bound, the build fails.
- **The producer chooses the charge.** The number belongs to the program, so a
  pass cannot change which call fails. Charges join only by the
  [upstream rules][charges].
- **Enough is kept for the way out.** What the failure path calls, destructors
  included, is part of the comparison and not a second request.
- **Not every call pays.** Only a cycle of calls that no bound covers needs the
  comparison. One comparison may cover a whole tree of calls below it.
- **Tail calls charge nothing.** They reuse the frame.

`enter` traps if too little is left. After the comparison that cannot happen.

## 6. Budgets

`spend` takes units from a budget of the run. A Lyren program has none, so its
lowering writes no `spend`. A program or a compiler that wants a deterministic
limit, such as evaluation at compile time, writes it. Its end is *exhausted*,
which is neither a trap nor a result. The fuel of an interpreter stays outside
of the program.

## 7. Owned memory

Flat memory is what upstream has: bytes from address 0 on, each with a value
from the start, and a trap outside. It can hold every Lyren program, and a first
lowering should use it. It loses who owns what, so a pass cannot move a load
past a store to another object, and every access is checked.

Owned memory adds that knowledge. It is a separate space. An owned pointer is no
flat address, and a flat access cannot reach an owned object. [Chapter 09](09-memory.md)
is the model, [chapter 11](11-state.md) the rules for tokens.

### 7.1 Types

| Type | Value | Rule |
| --- | --- | --- |
| `ptr` | An address and the object that it came from. 64 bits on a 64-bit target | Can be copied. Gives no permission by itself |
| `state` | A set of grants. Nothing at run time | Linear: every path uses it exactly once |
| `own` | The duty to end one object. Nothing at run time | Linear, never stored in flat memory |

A grant says for a range of one object whether it may be read or written and
which bytes are initialized. This splits what chapter 09 puts into the pointer
that `alloc` returned: here the duty to free is a value of its own. So a second
free, or a forgotten one, is a linear value used twice or never, and does not
verify.

### 7.2 Forms

None of these exists upstream. The names avoid those of the flat actions.

| Form | Result | Meaning |
| --- | --- | --- |
| `["alloc",size,align,s,[ok,a...],[none,a...]]`, an ending | | Requests an object. The first edge adds `ptr`, `own` and `state` behind its values, the second only `state` |
| `["slot",size,align,s]` | `ptr`, `own`, `state` | An object in the frame. Its size is constant and part of the frame |
| `["free",o,s]` | `state` | Ends the object of `o`. The state has to hold all of its grants |
| `["offset",p,n]` | `ptr` | The address plus the `i64` n modulo 2^64, same object |
| `["address",p]` | `i64` | The address. No instruction goes back |
| `["load_at",type,align,p,s]` | A word, `state` | Reads an initialized value |
| `["store_at",type,align,p,v,s]` | `state` | Writes it and makes the bytes initialized |
| `["copy_at",to,from,n,s]` | `state` | Copies n bytes as if through a buffer, so an overlap is harmless |
| `["fill_at",p,byte,n,s]` | `state` | Writes n bytes |
| `["split",s,p,n]` | `state`, `state` | The grants for the n bytes from p on, and all others |
| `["merge",s,t]` | `state` | The union of two parts |

A type in an access is `i8`, `i16`, `i32`, `i64`, `f32`, `f64` or `ptr`. Reading
`i8` or `i16` gives an `i32` with zeros above. The alignment is a power of two
that the verifier can derive for the address. An unaligned access says 1.

`split` needs no certificate. The first part is defined as the interval, so the
two are disjoint whatever p and n are. It replaces `cert_disjoint` and
`state_split` for these modules.

`with_address p a` of [chapter 23][l23] is `offset p (a - address p)` behind a
comparison with the bounds. The pointer keeps its object, and no number turns
into a pointer.

```json
{"version":1,"exports":["cell"],"functions":[
  {"name":"cell","results":["i32","i32","state"],"blocks":[
    {"args":["i32","state"],"body":[["const","i64",8,0]],"end":["alloc",2,8,1,[1],[2]]},
    {"args":["ptr","own","state"],"body":[["const","i32",0],["store_at","i32",4,3,0,5],["load_at","i32",4,3,7],["free",4,9]],"end":["return",6,8,10]},
    {"args":["state"],"body":[["const","i32",1],["const","i32",0]],"end":["return",12,13,11]}
  ]}
]}
```

Today upstream answers `P8@93`, an unknown type. The function stores its input in
a new object, reads it back and frees it, or returns 1 as `fail oom`.

### 7.3 What the verifier proves

For each access it follows the state to a grant and shows four things.

| Claim | Proof |
| --- | --- |
| The object lives | Its `own` has not been used on this path |
| The range is granted | A constant offset in a constant size, or a comparison on a dominating edge |
| It is initialized, for a read | The grant says so after the stores on every path |
| The address is aligned | Alignment of the object, and of the offset |

At a join the grants of all edges must agree. A block input of type `state` says
what it holds when the edges differ in their names. If one claim is missing the
module is refused. There is no run-time table and no bitmap, unlike the
[checked representation](22-elf64-02.md) of the ELF64 chapter.

A comparison for a bound is what [chapter 30][l30] asks of `xs[i]` anyway, and
its other edge is `fail bounds`. Where Lyren has a proof that the verifier cannot
repeat, the comparison stays and its other edge ends in `["trap"]`. That is no
lowered failure: the edge is proved impossible, and only Coda does not know.
[Certificates](42-order.md#5-decisions-that-are-needed) remove it later.

### 7.4 What a token says at a boundary

A function that takes a `state` must say what it expects, or its callers cannot
be checked alone. A `state` in a list of inputs or results therefore lists grants
over its neighbours.

```json
["state",[0,1,"rw"]]
```

This token grants the object of value 0 for as many bytes as value 1 says. The
modes are `r` to read, `rw` to read and write, both initialized, and `w` to write
bytes that have no value yet. The place counts within the same list. A plain
`"state"` grants nothing and still orders effects.

### 7.5 Open: pointers in memory

A list or a tree keeps the pointer to a node inside another node. After
`load_at "ptr"` the verifier knows the address and no grant. The duty to free it
must have been somewhere in between. This proposal has no rule for that yet.
Three are possible.

| Way | Cost |
| --- | --- |
| A module declares shapes, records whose fields may own an object of a shape. Storing moves the token into the field, and loading takes it out | A second, small type system in the verifier |
| Certificates of the producer | A checker that does not exist (Q8) |
| Such data stays in flat memory | No facts about aliasing inside of trees |

The third needs no decision and is the start. The first is the recommendation,
because Lyren's data declarations have the same form. It needs an experiment
with a tree and with a list that is reversed in place before anyone fixes the
encoding.

Flat memory has a limit of its own: 255 pages with addresses of 32 bits. Lyren
needs more for large programs. A module field for 64-bit addresses is an open
question for upstream.

## 8. The other needed forms

**Function references.** `["ref","f"]` gives a value of the type
`["fn",[inputs],[results]]`. The instruction `["call_ref",r,a...]` and the ending
`["tail_ref",r,a...]` use it. The type is checked, so no call has a wrong
signature. There is no conversion from a word. A whole program can use a
`switch` over the known functions until these exist.

**Floats.** The types are `f32` and `f64`. A constant is its bits, for `f64` as
two halves like `i64`.

| Form | Result |
| --- | --- |
| `fadd`, `fsub`, `fmul`, `fdiv`, `fsqrt`, `fma` | Rounded once, ties to even, with one NaN pattern |
| `feq`, `flt`, `fle` | 1 or 0 as an `i32`. 0 if one side is a NaN |
| `bits`, `from_bits` | The same bits as a word or a float |
| `from_s`, `from_u`, `widen`, `narrow` | The nearest float |
| `to_s`, `to_u` | Toward zero. Traps for a NaN and outside the range, so the comparison stands in front, as for a division |

Sign operations are word operations on the bits. Other rounding modes, binary16
and binary128 are library code. A `fast` scope may use a separate
`["fmuladd",a,b,c]`, which rounds once or twice. No flag on another instruction
changes its results.

**Atomics.** `atomic_load`, `atomic_store`, `atomic_rmw`, `atomic_cas` and
`fence` take a type, an order, a pointer and a state. The orders and their pairs
are those of [chapter 22][l22], for 8, 16, 32 and 64 bits. The grant is a shared
one, and it allows atomic access and nothing else. `share` turns an exclusive
grant into a shared one, and `unshare` returns it once all parts have been
merged. A plain access to a shared range does not verify, so no valid module has
a data race inside of owned memory. A lock hands out the exclusive grant of what
it protects. That is a statement about its code, and it belongs to the
declared [protocols](12-effects.md) with their own review.

**Volatile and device access.** `volatile_load` and `volatile_store` take a
pointer into a device mapping, which a declaration of the module introduces with
its address, size and permitted widths. They are observable, keep their order,
and are never joined or dropped. They order nothing between threads.

**Foreign functions.** A module needs a list of imports with a symbol, a
signature and a convention, and exports with the same. What the call may touch
is written as the grants of its `state`. Classification of arguments is the work
of the [target](19-abi.md) and follows [chapter 35][l35].

## 9. Order of work

Three tracks can start now and do not wait for each other. Later steps need what
stands above them in the same track.

| Track | Step | Done when |
| --- | --- | --- |
| **Producer** | P1. Lower checked terms of the next dialect to Wire v1 as it is: words, sums, failures as tags, flat memory, `room` | The programs of the generator suite give the same output through Coda |
| | P2. Function references | Closures and open dictionaries run without a `switch` over all candidates |
| | P3. Owners and loans as tokens | The same programs, with owned memory wherever section 7.3 has a proof |
| **Machine** | M1. Linux x86-64 on the shared register choice and witness | Whole programs agree with the interpreter and with arm64 |
| | M2. Stack from charges, as in section 5 | A recursion to the last admitted frame does not touch the guard page |
| | M3. Floats, then atomics and volatile, on both processors | Results agree bit by bit. Forbidden outcomes are absent in the model |
| | M4. Wasm with memory and actions | The compiler no longer answers `unsupported instruction` |
| **Format** | F1. `f32` and `f64` in reader, verifier and interpreter | The numeric cases of Lyren |
| | F2. `slot`, `alloc`, accesses, `split`, `merge` with verifier and interpreter | Each claim of 7.3 has a module that is refused without it. The interpreter tracks objects and never contradicts the verifier |
| | F3. Atomics, `share`, volatile | The scenarios of the [memory model][l22] |
| | F4. Shapes for pointers in memory, if the experiment succeeds | A tree and a reversed list verify |
| **After these** | Passes that use tokens, certificates, vectors, further targets | The [plan](42-order.md#2-order-of-work) and its measurements |

P1 comes first where hands are short. Nothing else shows whether the forms are
right, and it needs no new form at all.

### 9.1 Condition for the main backend

Coda replaces the B0 path for ordinary programs when P1, P2, M1 and M2 are done,
F1 and M3 cover the operations that the released language has, and

1. the compiler builds itself through Coda and the second generation is equal to
   the first,
2. output, exit status and failure agree with the present path on all suites,
3. no safe program can reach a trap or run out of stack without a report, and
4. build time and run time on the pinned workloads are not worse than today.

Owned memory is no condition. It makes programs faster and the compiler safer.
[Section 4.2](26-lyren-03.md#42-gate-conditions-before-the-default-changes) has
the same list with the duties of the bootstrap.

## 10. Questions for the review

| Question | Suggestion here |
| --- | --- |
| Do the new forms need another version number? | An old reader refuses them already. Upstream decides |
| May a trap report its reason? (Q4) | Yes, as a diagnostic that no program can read |
| Are the lengths in a grant values, constants or both? | Both. A slice needs the value |
| Shapes, certificates or flat memory for trees? | Flat memory now, shapes after an experiment |
| Where do 64-bit flat addresses go? | A module field beside `memory` |
| Who names the platform calls for threads? | The import list, reviewed like foreign code |

[graph]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/graph/README.md
[charges]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/.x/spec/semantics.md#charges
[spec]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/README.md
[l15]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/15-numeric.md#floating-semantics
[l16]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/16-division.md#arithmetic
[l22]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/22-memory.md#operations
[l23]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/23-provenance.md#one-derivation-rule
[l26]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/26-destruction.md#exit-paths
[l30]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/30-execution.md#operation-preconditions
[l31]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/31-cost.md#stack-capacity
[l35]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/35-abi.md#native
[l38]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/38-rules.md
