# Verification

[Contents](README.md) · [Instructions](instructions.md) · [Memory](memory.md) ·
[Optimization](optimization.md) · [Decisions](decisions.md)

Status: proposed. This page says what a run means, what the verifier checks, and what
a pass has to show. It replaces chapters 13 to 16 and section 10 of chapter 36.

The base is main at `1a84ed0f6`: its [execution rules][exec], its
[refusals][refusals] and its [pass obligations][duties]. They hold as they are. This
page adds what the [new forms](instructions.md) need, and says where main has no check
yet.

## 1. Runs

1. A module is verified as a whole before it runs. A refused module has no run, no
   output and no trap.
2. A run is a sequence of transitions. Each one executes one instruction or one
   ending, and all of them have one total order on a thread.
3. Whatever can trap is tested before the instruction changes anything. A `copy_at`
   or `store32` never leaves half of its bytes behind.
4. A new object is another object, even at an address that was used before.
5. `state` and `own` have no value at run time. An interpreter may keep one to
   test the verifier.

### 1.1 How a run ends

| End | Meaning | Is it an answer? |
| --- | --- | --- |
| Return | The outermost function returned its results | Yes |
| Trap | One outcome. Its reason is a diagnostic ([ADR-071](decisions.md#adr-071)) | Yes |
| *Exhausted* | `spend` found too few units ([ADR-073](decisions.md#adr-073)) | Yes |
| Endless | The run has no end. No tool can report this | Yes, but only an argument shows it |
| Inconclusive | An interpreter gave up: no fuel, no room for its own frames, a missing model | No |
| Refused, unsupported | The verifier or the tool did not start the run | No |

An inconclusive run is no evidence of an endless one, and it never counts as a
passed test. A failure of a Lyren program is a returned value, not an end of its own.

### 1.2 What comes from outside

One module gives the same behavior for the same answers from outside. These are the
answers:

- the export, its inputs, the bytes of the input, the arguments and the budget,
- for each `alloc`, whether it succeeds and at which address,
- the results of foreign functions and what they write,
- the values of volatile loads, and faults of a device,
- the order in which threads take turns, within the memory model,
- one or two roundings for each `fmuladd`.

Time, host addresses, locale and random numbers are no such answers. A program sees
them only through a foreign function.

### 1.3 The reference interpreter

The [interpreter of main][run] defines what each instruction does. For new forms it
has these duties. None of them is implemented.

| Subject | Duty |
| --- | --- |
| Objects | It knows for each object the size, whether it lives, which bytes have values, and the grants. If a verified module breaks a rule of owned memory, the verifier is wrong. The tool reports its own failure and no trap |
| Addresses | It never uses an address twice, so a stale pointer cannot hit a new object |
| Answers | The request contains them, or a rule fixes them. The same request always gives the same answer |
| Threads | The order is part of the request. Without one, threads that can run take turns by ascending number. It promises no fairness |
| Foreign functions | It calls a model that was chosen for the run, never the host. Without a model the run is inconclusive |
| Fuel | One unit for each transition, also for a form that copies or fills. What long copies cost the tool itself is counted in [steps][run] |

## 2. What can be observed

A pass or a lowering has to keep everything in this table.

| Observation | What counts |
| --- | --- |
| End | Return, trap, *exhausted* or endless. A trap stays a trap, also with another reason |
| Results | Every bit, the bits of a NaN included |
| Output | All bytes in their order, also those before a trap |
| Units | How many the run has spent. An *exhausted* run may differ by the [joined charges][charges] |
| Room | Each comparison with `room` has the same answer, so the same call fails |
| Foreign calls | Which function, inputs, results, order, and the bytes that it is allowed to read |
| Requests | Size, alignment, answer and order of each `alloc`, and each `free`. Whether they have to stay is [Q9](optimization.md) of upstream. Until then they do |
| Volatile access | Address, width, value and order |
| Shared objects | What another thread can read by the [memory model][l22] |
| Objects that live at the end | Their bytes with values. A byte without a value is not compared |
| Interface | Name, inputs, results, convention and visible layout of an export |

These things are not observable: the reason of a trap, fuel, time, the number of
instructions, blocks that no path reaches, and values that nobody uses.

## 3. When one module may replace another

Module B may replace module A if both have the same exports and, for the same answers
from outside, every behavior of B is a behavior of A. Three consequences:

- If the answers leave A one behavior, B has the same one.
- `fmuladd` may be narrowed to one of its roundings. With threads, B may show fewer
  orders than A. It may not show a new one, and what A always reaches B reaches too.
- An endless run stays endless, and a run that ends does not become endless.

### 3.1 The relation

The proof is a relation between positions in A and positions in B, together with a map
from the objects of A to those of B. A checker shows these points:

| Point | Rule |
| --- | --- |
| Start | The entries of each export are related, with equal inputs |
| Step of A | B answers with zero or more steps to related positions, and with the same observation |
| Step of B | A answers in the same way |
| No standstill | Where one side does not move, a natural number gets smaller. So neither side can run forever while the other waits |
| End | Both end in the same way with equal results |
| Objects | The map takes different objects to different objects. An object and its image have the same size, start and end at related steps, and have equal grants and equal bytes with values |

The map compares objects and offsets, not addresses. It has one entry for each object
of A and no object of B without a partner. So a pass cannot remove an object, and that
is stricter than some optimizations need. See the [open points](#10-open-points).

This is the relation between two modules and also between a module and its machine
code. Machine code has more state, such as registers and slots, and the witness of
[section 6](#6-duties-of-each-pass) relates that to values.

### 3.2 An example

```json
{"version":1,"exports":["keep"],"functions":[
  {"name":"keep","results":["i32"],"blocks":[
    {"args":["i32","i32"],"body":[["div_u",0,1],["add",0,1],["add",0,0]],"end":["return",4]}
  ]}
]}
```

Nobody uses values 2 and 3. A pass may drop the `add`, since it cannot trap. It may
not drop the division: `keep 5 0` traps, and without the division it would return 10.

## 4. The verifier

### 4.1 What acceptance means

| Shown for every run | Not shown |
| --- | --- |
| Each operand is computed before its use and has the right type | That the run ends |
| Each edge, call and return passes the right values | That no trap happens |
| Each `state` and `own` is used exactly once on every path | That the front end lowered its program correctly |
| Each access to owned memory is safe ([memory](memory.md)) | What foreign code and devices do. That is a declared assumption |
| No limit is exceeded | That the code is fast, or fits a target |

- The verifier decides from the module alone. It believes no mark of a front end,
  no record of a pass and no run that went well.
- What it cannot prove about owned memory it **refuses**
  ([ADR-074](decisions.md#adr-074)). It may refuse a safe module. It never accepts
  an access without a proof.
- What depends on a value at run time is no reason for a refusal in flat memory or
  in arithmetic. There the instruction has a trap.
- A module that a target cannot run is still valid. The lowering says
  *unsupported*, as in [section 9.3](#93-decided-by-the-lowering).

### 4.2 Answer

A tool is silent for a valid module. Else it prints one line and stops at the
first fault, as [main][refusals] defines it: `P3@131` counts bytes of the text, and
`G2@sum.3.1` names function, block and instruction. A new reason uses the second form.
The same module always gives the same line. A failure of the tool itself must not look
like a refusal.

### 4.3 Order

The order decides which fault is reported if there are several. Steps 1 to 3 are those
of main. Steps 4 and 5 and the literals of step 3 are a proposal, and nothing of
them exists.

| Step | Checks | Scope |
| --- | --- | --- |
| 1 | Text, words, numbers, lists and limits (P1 to P4, P6 to P9), names used twice (P5) | In the order of the text |
| 2 | Names without a function (P5) | At the end of the text |
| 3 | Targets of all edges (G4). Then for each instruction: number of inputs, missing `memory` or `room`, operands from left to right with value and type, cases of a `switch`. Then its literals: order, width, alignment | Function after function, blocks and instructions in order |
| 4 | Each `state` and `own` exactly once | Once for each function, when all its instructions have types |
| 5 | Claims about owned memory, in the order of [section 4.4](#44-claims-about-owned-memory) | The same function, blocks and instructions in order |

A block that no path reaches is checked like all others. It sees only its own values,
and steps 4 and 5 hold there too.

### 4.4 Claims about owned memory

What a grant contains and how it changes is the subject of [memory](memory.md). For
one instruction the verifier asks in this order:

1. Does the object live?
2. Is the range inside of it?
3. Is the address aligned?
4. Does the state grant the access, in the right mode?
5. Do the bytes have values, if it reads?
6. The rule of the form itself: the whole object for `free`, no overlap for
   `merge`, a declared mapping and width for volatile access.

At a call, an edge or a return it takes the list of types from left to right. For each
grant it asks for the order of `from` and `to` first and then for the bytes.

The facts and the way to a bound are in [memory](memory.md#how-a-bound-is-shown). What
they do not show counts as missing.

The analysis goes through blocks and instructions in a fixed order, with a fixed
bound on its work. Where the bound ends it, the claim is missing. It never depends on a
time limit.

## 5. What a pass has to show

### 5.1 Contract

A pass is a function from a valid module to a module. Nobody trusts it. For each pass
these things are written down before it is used:

| Part | Contents |
| --- | --- |
| Name and revision | Both are part of each report and each record |
| Rules | Each rewrite with its conditions. A condition is something that the verifier can decide or the checker can compute |
| Facts | What it reads besides the module: target, facts, summaries. Each of them is checked again |
| Evidence | Which layer of [section 5.2](#52-layers) shows that it is right |
| Limits | How much work and growth it may cause, as whole numbers |
| Order | Which candidate comes first |
| On refusal | *Optional* or *required*, see [section 7](#7-when-a-check-fails) |
| Controls | Wrong rewrites that the checker has to refuse |

A pass without controls is not accepted. A checker that has never refused anything
shows nothing.

### 5.2 Layers

| Layer | Shows | Needed for | In main |
| --- | --- | --- | --- |
| Verifier | The output is a valid module | Every pass, every time | Yes, for each function |
| Proof of a rule | A rewrite is right for all inputs and widths | Rules on values | No |
| All 8-bit inputs | The same for small numbers | A new rule, before its proof | A [sweep][sweep] over literals |
| Comparison of two bodies | B may replace A | Passes that change blocks, loops, calls or memory | No |
| Witness | Each value is where the code reads it | Registers, moves, order of machine code | Yes, for [arm64][witness] |
| Compared runs | Equal answers for chosen inputs | Every pass in CI. This finds errors and proves nothing | Yes |

The verifier alone is not enough. A pass can turn a valid module into another valid
module that computes something else.

### 5.3 Record

If a rewrite is checked by proof or comparison, a record says what was checked
([ADR-042](decisions.md#adr-042)). It stands beside the program and never inside it. It
has no time, host path, worker or random number.

| Field | Contents |
| --- | --- |
| Input, output | Digests of both modules, function name, signature and digest of each body |
| Pass, rule | Name, revision and parameters |
| Conditions | Each condition of the rule, also a trivial one, with its evidence |
| Relation | The pairs of positions, the map of objects and the decreasing number |
| Coverage | What was changed, and which parts are the same |
| Assumptions | Target, facts, summaries, foreign declarations |
| Limits | The bounds of the function before and after, and what the pass used |
| Checker | Name and revision |
| Verdict | *Accepted*, *refused*, *out of budget* or *inconclusive* |

### 5.4 Checker

- It shares no rewriting code with the pass, so one error cannot hide in both.
- It reads both bodies and computes each condition again. The verdict in a record and
  the claims of the pass are no evidence.
- It refuses a record with an unknown rule, a missing condition, a missing part of the
  coverage or another revision than its own.
- Its work has a bound. If it cannot finish, the verdict is *inconclusive*, and that
  is no acceptance.
- If an input, a fact, the target or the checker changes, the record is void. The same
  holds for a name that was looked up and not found.
- It runs from a pinned build outside of the compiler that is being tested.

## 6. Duties of each pass

These hold for all of them:

- Every use of a replaced value sees the same value, and the types stay.
- In no run is a trap, action, call or failure edge added, dropped or moved past another
  one, except where [main][order] and [ADR-071](decisions.md#adr-071) permit it. A
  failure edge never merges with a trap or with another failure.
- Each `state` and `own` is still used once on every path, and no grant grows.
- Clean-up of a source program runs exactly once on each path, as before.
- Charges change only by the [rules of main][charges]. Room for a call is never less
  than the producer asked for.
- Volatile and atomic accesses keep their order, and are not joined, split or dropped.
- Positions in the source go with the instructions, if the module has them. They never
  influence a decision.

The column **Main** names the words of the [optimizer][optimize]. Its own limits and
conditions stand there and win for these passes. The limits here are defaults for one
function, and a profile may only lower them.

| Old name | Main | May act if | Limits |
| --- | --- | --- | --- |
| `verify` | Before and after each pass | It never changes the module | Those of the format |
| `fold-constants` | `fold` | All operands are literals, and the operation cannot trap for them. The result is computed in the width of the type | 4,096 results, 8 rounds |
| `simplify-arithmetic` | `fold` | Both sides are equal for every input of the width. A trap on one side is on the other too, or is impossible | 8,192 rewrites, 16 rounds |
| `dce` | `dead` | Nobody uses the results. It is no action and no call, and it cannot trap. An owned load hands its state on | 65,536 instructions, 8 rounds |
| `load-elimination` | – | An earlier access gives the same bytes of the same object with the same width, and dominates. Between them stands no write that may overlap, no `free`, and no atomic access or call that may change them. The trap of a flat load is impossible or came earlier | 8,192 loads, 256 instructions back |
| `block-fusion` | `line` | The first block has one edge, it leads to the second, and no other edge does. The operands of the edge take the place of the inputs, all at once | 4,096 blocks |
| `inline` | `inline` | The callee is in the module. Inputs, results, traps, endless runs and its charges stay. One call becomes one copy of the body | 1,024 calls, 65,536 bytes of growth, depth 8 |
| `reachability` | All passes for blocks, `uncalled` for functions | No path from block 0 leads to the block. No export, call or `ref` leads to the function from a function that stays | 65,536 blocks or functions |
| `instruction-selection` | [arm64][machine] | The relation of section 3 holds for each instruction. No access is added. Orders of atomics and the NaN pattern stay. What the target cannot do is *unsupported*, never something similar | 1,000,000 matches, 8 instructions for one |
| `register-allocation` | [Spots][machine] | The witness accepts it | 65,536 slots, 32 rounds |
| `layout-optimization` | – | Each branch reaches its block. Exports, visible layout and alignment stay | 1,024 candidates, 100,000 steps |

`share`, `ranges`, `inputs` and `loop` of main have no old name. The common duties hold
for them. A further pass joins only with a contract, a check and
controls ([ADR-044](decisions.md#adr-044)). Which ones come next is a
[decision](optimization.md#7-decisions-that-are-needed).

The witness of register choice checks, for each place in a function:

- An operand is in its register or in a slot that was written. Slots count as empty
  before that.
- Two values that live at once do not share a place, and a call empties what it may
  change.
- Moves of an edge or a call happen as if at once.
- The frame has room for all slots, keeps the alignment of the stack, and restores
  the registers that belong to the caller.
- `state` and `own` have no place at all.

Main does the first three with its codes [W1 to W5][witness]. W3 checks that the frame
knows each register that has to be restored. A refusal by the witness is an error of
the lowerer and never one of the module.

## 7. When a check fails

| Case | Optional pass | Required pass |
| --- | --- | --- |
| The rewrite is refused | The last checked body stays, and the pass goes on or stops. The report names rule and condition | The build stops with pass, rule and condition |
| The check is *inconclusive*, unsupported or ended with an error | The same as a refusal | The build stops |
| The pass reaches a limit | The last checked body stays. The report names the limit | The build stops |
| The output is no valid module | The function stays as it was, as in main | The build stops |
| The record or its check is missing | The rewrite does not count | The build stops |

`verify`, `instruction-selection` and `register-allocation` are required. The others are
optional, unless a profile makes them required. No profile makes `verify` optional,
and leaving out a required pass is an error.

A result is published only if the module is valid, all required checks have passed, each
optional rewrite in it was accepted, the interface is unchanged and the [bounds beside
it](types.md#7-resource-bounds) hold for the final machine code. Nothing is published in
part. A failed build leaves the last published result, its counters and its cache as
they were. A cached result needs a check by the present checker, like a new one. Its key
and its storage are described in [later](later.md).

## 8. Same input, same output

1. The output depends on the module, the target, the options, the limits, the order of
   passes and the revisions, and on nothing else. Time, addresses, hash order,
   environment, file order and the number of workers do not count.
2. Functions, blocks, instructions and operands are visited in their order. Equal
   candidates are decided by position, then by rule.
3. Work in parallel is joined in that same order.
4. A cached result has the same bytes as a new one. So has the report.
5. A time limit may end a build. It never selects another result.
6. A measurement or a profile is no input of a pass
   ([ADR-043](decisions.md#adr-043)). People use measurements to choose defaults.

A pass that compares costs says how it knows each number: *exact*, *proved bound*,
*estimate*, *measurement* or *unknown*. An estimate never takes the place of a bound,
and nothing follows from *unknown*.

| Quantity | How it adds up |
| --- | --- |
| Bytes of code and data | Sum. A shared helper counts once |
| Work, copied bytes, requests | Sum along a path, maximum of alternatives, sum of threads that are joined |
| Stack | The deepest point for each thread. Frames of nested calls add up |
| Live heap | The highest point. For a then b: max(high of a, change by a + high of b) |
| Latency | Sum along a path, maximum of parallel parts |
| Estimated cycles | Only to decide between candidates that are equal otherwise |

A call counts with the summary of its callee. A foreign function or an open reference
without a summary makes the sum *unknown*. All sums use numbers that cannot overflow.

### 8.1 What is trusted

| Trusted | Not trusted |
| --- | --- |
| Verifier, checker and witness at a pinned revision | Passes and their claims |
| The description of the target | Marks and hints of a producer |
| Declarations of foreign functions and devices, as assumptions with a name | A cached result or a record without a new check |
| The hardware that runs the checker | Samples, a fixed point, or two equal builds as a proof |

A digest says that bytes are equal. It says nothing about whether they are right. The
checks here cover passes and machine code. That a front end lowered its program
correctly needs [evidence of its own](overview.md#6-evidence)
([ADR-063](decisions.md#adr-063)).

## 9. The old codes

The old registry had the codes V100 to V819. None of them is used any more. Each one
stands in one of the tables below. Ranges have no gaps. P and G are the answers
of main. Those for forms that main does not have are what its rules suggest.

### 9.1 Covered by a code of main

| Old codes | Subject | Now |
| --- | --- | --- |
| V100, V107, V108 | No module, text that ends early or goes on | P1 |
| V400, V403, V404, V418, V501 | No block, no ending or two, no last edge, another number of operands in a form of fixed length | P1 |
| V301, V305 | Malformed type | P1, or P8 for an unknown word |
| V109, V200, V201 | Bytes, characters or length of a name | P2 |
| V505 | A literal outside its type | P3 |
| V813 | A number too large | P3. P7 for the number of a value or block |
| V101, V102 | Another version | P4 |
| V814 | Unknown extension | P4 for a field, P8 for a form |
| V202, V203, V205, V207, V208, V211, V213, V511, V519 | A name used twice, without a declaration or of the wrong kind | P5 |
| V807 to V809 | Too many inputs or results | P6 |
| V116, V300, V314, V315, V500, V504, V507 | Unknown feature, type, convention, instruction, attribute or predicate | P8 |
| V212 | Malformed import | P1 or P8, once imports exist |
| V310, V609, V629 | `state`, `own` or another type that memory cannot hold | P8, since `W` does not list it |
| V506, V617 | Conversion that does not exist | P8 for an unknown form, G2 for a wrong operand |
| V117, V801, V803 to V805, V817 | Too large | P9 |
| V806 | Too many instructions | P9 for cells, G9 for values |
| V407, V409 to V411 | Operand without a visible definition | G1 |
| V413, V415, V416, V502, V508, V509, V513, V515, V602 | Wrong type | G2 |
| V412, V512 | Wrong number at an edge or a call, also of outcomes | G3 |
| V419 | Wrong return | G3 for the number, G2 for a type |
| V600, V601 | A missing `state`, or one too many | P1 in a form of fixed length, else G3 |
| V402, V406 | Edge to block 0 or to no block | G4 |
| V417 | Case used twice | G5 |
| V514 | Tail call with other results | G6 |

### 9.2 New reasons

These are the reasons of [instructions](instructions.md#9-what-is-refused). They get
codes from upstream.

| Old codes | Reason |
| --- | --- |
| V603 to V605, V614 | A linear value is used twice, or on some path never. A second `free` is such a case |
| V606 | States overlap at a `merge` or in the list of a call, an edge or a return brings other grants, or a range has no order |
| V308, V608 | Not proved to be aligned, or the alignment is no power of two |
| V610 | Not proved to read bytes with values |
| V611 | Not proved to be inside of the object |
| V612 | Not granted by the state |
| V613 | Not proved that the object lives |
| V615 | `free` without the whole object, with another pointer, or for an object of an import |
| V618 | Volatile access outside of a mapping, or of another width |
| V317, V619 to V621 | An order, type or operation that atomics do not have |
| V643, V725, V732 | A function that [needs a feature](vectors.md#4-processor-features) is named without its test, or exported |
| V645 | A lane or a byte number of a [vector](vectors.md) is too large |

### 9.3 Decided by the lowering

A module names no target. These cases are answers of a lowering that cannot do its
work, or of the check of a target description. They are no verdict about the module.
The rules are in [machine](machine.md) and [Wasm](wasm.md).

| Old codes | Subject |
| --- | --- |
| V115, V319, V700 to V703, V708, V712 to V716, V719 | Description of the target |
| V704, V705, V717, V718, V735 | Convention, symbol names and ABI record |
| V706, V711, V818 | Operation or feature that the target does not have |
| V709, V710 | Linkage, and what a program without a system may use |

### 9.4 Nothing left to refuse

| Old codes | Subject | Why |
| --- | --- | --- |
| V103 to V106, V110 to V114, V118, V119 | Header, sections, flags and binary numbers | The old container is [on hold](decisions.md#adr-069) |
| V204, V218, V219, V800 | Names for types | Types are written out |
| V206, V209, V210, V518, V802, V816 | Globals, their linkage and constant data | No form. Data lives in flat memory |
| V214, V215, V302 to V304, V309, V313, V516, V517, V810 to V812 | Structs, enums and arrays | One value for each field. The [layout](types.md) belongs to the lowering |
| V306, V307, V607, V707 | Address spaces | One kind of pointer |
| V311, V312, V318, V401, V405, V408, V414, V503, V510 | `multi`, `unit`, `never`, trap codes, entry marks, labels, names of values, second list of inputs, result types, `select` | The JSON cannot express the fault, or the form is gone |
| V616 | Size of a request overflows | A request that is too large takes the second edge of `alloc` |
| V622 | Certificate for a split | `split` needs none |
| V316, V624 to V626, V628 | Declared effects, memory profile, `trace` | No effect list. Signature, grants and the [summary](optimization.md) of a function say what it does |
| V216, V217, V623 | Declared protocol for shared state | No [form](memory.md#protocols) yet |
| V627, V815 | Resource contract of a function | `room` and `spend`. Other bounds stand [beside the module](types.md#7-resource-bounds) |
| V819 | Reserved | It was never reported |

### 9.5 Gone with a feature

[Later](later.md) keeps what was decided about these features. If one of them returns,
it brings its own reasons.

| Old codes | Feature |
| --- | --- |
| V630 to V632 | `effect_rows` |
| V633, V634 | `handlers` |
| V635 | `fail` |
| V636, V720, V727 | `threads` |
| V637 | `channels` |
| V638 | `async` |
| V639, V724, V726, V729 | `exceptions` |
| V640, V723, V728 | `gc` |
| V641 | `state_regions` |
| V642, V721, V722, V733, V739 | `dynamic` |
| V644, V731, V736 | `debug` |
| V646 | `wideint` |
| V647 | `f128` |
| V648 | `fin` |
| V649 | `collections`, `mutable_views` |
| V650 | `niche` |
| V651 | `fastmath` |
| V730, V738 | `component` |
| V734, V737 | `board` |

## 10. Open points

| Question | State |
| --- | --- |
| May a pass remove an object that nobody observes? | The old rules say no, so a `slot` never becomes a value. The relation needs an entry for objects without a partner |
| Is an address part of a result? | The old rules let a pass change addresses, but `address` turns one into a word that a program can return. Either the address is an answer from outside, as in section 1.2, or such a program has several behaviors |
| Must the first block of a loop write down its grants? | If it does, one walk is enough. If not, the analysis has to repeat until nothing changes |

[exec]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/.x/spec/semantics.md#execution
[order]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/.x/spec/semantics.md#traps-and-order
[charges]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/.x/spec/semantics.md#charges
[duties]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/.x/spec/semantics.md#pass-obligations
[refusals]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/graph/README.md#refusals
[run]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/graph/README.md#run-a-module
[optimize]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/graph/README.md#optimize-a-module
[machine]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/machine/README.md#where-values-live
[witness]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/machine/README.md#witness
[sweep]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/tests/compiler/coda/graph/README.md#passes
[l22]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/22-memory.md#operations
