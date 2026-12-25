# Optimization

[Contents](README.md) · [Instructions](instructions.md) · [Memory](memory.md) ·
[Verification](verification.md) · [Decisions](decisions.md)

Status: proposed. The [optimization plan of main][plan] is the base, and this page says
only what the proposal adds to it. It replaces chapters 34 and 37 to 42.

Main has the [rule][rule] for every pass, the [facts F1 to F15][facts], 136 rows with
IDs such as S1 or M6, and an [order of work][order]. The IDs here are the same. What a
row does, where it was found and its state today stand only there. The proposal has no
implementation and claims no speed.

## 1. Rules that the proposal adds

1. A pass may use what the module shows, what a grant says, and a fact that the verifier
   checks again. Knowledge that Lyren had and the module does not show is lost.
2. A failure of Lyren is a value and an edge. It is no trap. It never joins with a trap
   or with another failure, and the first failure stays the first.
3. Traps may change places or become one if no observable event and no call or loop that
   may run forever stands between them, since a trap is one outcome
   ([ADR-071](decisions.md#adr-071)). This needs an answer to main's question Q4. Until
   then a pass keeps their order. *Exhausted* is no trap.
4. Charges join only by the [rules of main][charges]. A pass never changes how many
   nested calls a program admits ([ADR-073](decisions.md#adr-073)).
5. Instructions on [owned memory](instructions.md#6-owned-memory) cannot trap. The state
   token orders them. A pass that moves or drops one connects the token again, and the
   verifier checks liveness, range, bytes with values and alignment again.
6. That check finds a lost permission. It does not find a wrong value: a module that
   reads the wrong place can be valid. Each rewrite needs its
   [validation](verification.md) besides.
7. Volatile access and fences are never joined, dropped or moved past each other. No
   word is forwarded from an atomic access or across one. No pass starts a thread.
8. A measurement or a profile is no input of a pass. Budgets count work, not time
   ([ADR-043](decisions.md#adr-043)).

## 2. How facts reach a pass

Main names [five forms of facts][forms]. The module of this proposal has them as
follows.

| Form | Here |
| --- | --- |
| Type | Words have no range in their type. `fin n` arrives as a plain word. The types that say more are `["fn",...]`, `ptr`, `own` and `state` |
| Branch | A comparison on a dominating edge. The verifier uses it for the range of an access, `ranges` of main for words |
| Token | The grants of a `state`. `split` makes two disjoint parts without a certificate |
| Summary | Not in the module. It is computed from the body and the functions it calls. For a foreign function the grants in its signature are the limit of what it touches |
| Certificate | No format and no checker yet, see [decision C](#7-decisions-that-are-needed) |

Where Lyren has a proof that the module cannot show, the comparison stays and its other
edge ends in `["trap"]`. That is the check that a certificate removes later.

A fact ends where a write, a call, a suspension or a synchronization can change a place
that it reads. A join keeps only the facts that hold on all of its edges. A copied block
keeps its facts. An instruction that moves above the block of a fact loses it.

### 2.1 The facts of Lyren

"Before Coda" means that the front end has used the fact and nothing of it arrives.

| Fact | Arrives as | What is still missing |
| --- | --- | --- |
| F1 Reuse of owned storage | `own` and the whole grant of an object that was not freed. New fields are written with `store_at`, so reuse has no form of its own | A pass that turns `free` and `alloc` into reuse waits for Q9 and Q13. The producer can write reuse itself, under the same two questions |
| F2 Independent memory | Grants. A loan to a call is a grant in its signature. A loan inside of a function becomes a `split`, its end a `merge` | Pointers that were loaded from memory have no grant ([open](memory.md)). Data in flat memory has no such fact |
| F3 Erased evidence | Before Coda | The front end shows that erasing kept the meaning ([ADR-063](decisions.md#adr-063)) |
| F4 Index in range | A comparison of index and length on a dominating edge | Certificates for `i < n` |
| F5 Range of a number | Constants, comparisons and masks | Ranges of inputs, results, loops and `i64`. Lemmas for products |
| F6 Effects of a call | A summary, and the `state` in the signature | The record of section 3. No effect row enters a module |
| F7 Parallel calls | Nothing | Q1 and Q2 |
| F8 Small layouts | Before Coda. A tag and payload words in registers, fixed offsets in memory | – |
| F9 Known dictionaries | Before Coda, as direct calls. An open one is a record of references | – |
| F10 Fused traversals | Before Coda. Inlining (I1), decided tests (C4) and fusion (L9) finish the work | – |
| F11 Proven equations | Laws of the instructions belong to the passes. A law of a user function is applied before Coda | Q12 |
| F12 Regions and stack | `slot` for a frame. A region is one large object with `split` and `offset` | Q9 for removed requests |
| F13 Calls that end | Nothing | A summary or certificate that says that the call ends |
| F14 Known handlers | Direct calls. A failure is a tag and a `switch` | Jump threading (C5) removes the tag after inlining |
| F15 Exhaustive matches | A `switch` whose last edge is always there | [Open point](#9-open-points) |

## 3. Summaries

A summary is computed again when it is used. A stored one may claim more effects than
the body has and never fewer. The build layer keeps these fields
([ADR-059](decisions.md#adr-059)).

| Field | Used for |
| --- | --- |
| Inputs and results, with grants | I3, I4, I5 |
| Which actions the function can reach, and whether it can trap | S5, S4 for calls, L2 |
| Whether it always ends | S5, L8, I16 |
| Room and budget that it can take | S5, I1, Q7 |
| Target features and exported roots | I7, I11 |
| Size and other inputs of the cost model | I1 |
| Hashes of the body and of the summary | Reuse between builds |

The profile of a build says which bodies of other units a pass may read. It selects
passes and lowers limits. It never changes what a pass means, and it is part of the key.

| Profile | Bodies of other units | Aim |
| --- | --- | --- |
| `dev` | None, only signatures | Short builds |
| `release` | Those that summary and budget select | Speed, with a fixed growth for each package |
| `size` | The same | Fewer bytes |
| `full` | All that can be reached. Only on request | Whole program |

A use of a summary is recorded apart from a use of the body, so a change of the body
that keeps the summary does not rebuild the caller.

| Change to a call | Needs |
| --- | --- |
| Remove it, results unused | No action, no trap, always ends, no linear value in inputs or results |
| Use an equal earlier call | No action, equal inputs. No linear value in inputs or results |
| Move it across an action | No action, no trap, always ends |

Charges are actions. A failure of the called function does not matter here, since it is
one of the results.

## 4. Passes and rows

Every row of main has one place. Names in the first part are passes of main today, and
its [table][passes] says what each one does. The names in the second part are working
names. A new pass needs [decision A](#7-decisions-that-are-needed).

| Pass | Rows |
| --- | --- |
| `fold` | S1, S2, S8, S9, S10, S11, S15, S16 |
| `share`, `pure` (with `summary`) | S3, S4 (including pure calls) |
| `dead` | S5, S6 |
| `ranges` | S7, S12, C4, K1, K7 |
| `inputs`, `line` | C3; C1, C2 |
| `charges` | K5 |
| `loads` | M6 (intra-block flat memory) |
| `hoist` | L2 (pure loop-invariant code motion) |
| `inline`, `embed`, `given`, `loop`, `halt`, `uncalled` | I1; I2/I3; C9, C10; C2; I7 |
| **New** | |
| `switch-and-cfg` | S13, C5, C6, C7, C8 |
| `load-elimination` | M6 (inter-block / owned), M19, M20 |
| `store-and-copy-opt` | S14, M7, M8, M9, M21 |
| `sroa-and-slot-reuse` | M1, M2, M3, M10, M11, M12, J11 |
| `loop-opt` | L1, L3 to L14 (and memory/call extensions of L2), K2, K3, M16, M18 |
| `vectorize` | V1 to V6 |
| `interprocedural-opt` | I4, I5, I8, I9, I10, I20 |
| `profile-specialize` | I12, I13, I14, J3, J4, J5 |
| **No pass on modules** | |
| Lowering to a target | G1 to G19, C11, K6, S17, I15, J2 |
| Front end | M13, I17, I18, I19, J10, J12 |
| Build layer | I6, I11, I22, I23, J1 |
| Waits for a question or a need | M4 and M5 (Q9), M17 (Q11), V7 (Q1), I16 for whole calls (Q14), J13 |
| Nothing to act on | S18, K4, M14, M15, V8, V9, V10, I21, J6, J7, J8, J9 |

Scheduling (G6, G7, G17 to G19) follows the choice of instructions in the lowering.

## 5. What a row needs here

A row that is missing in these tables needs nothing beyond the plan of main. "Verifier"
in the last column means that the verifier refuses the module if the condition does not
hold. All other checks belong to the validation of the rewrite.

### 5.1 Words, floats and branches

| Rows | Made possible by | Condition | Check |
| --- | --- | --- | --- |
| S1 | Every instruction has one result or one trap | A division by a literal 0 stays or becomes `trap`. Floats fold with the one NaN pattern | The definition in the interpreter |
| S2, S8 | Words modulo the width | Regroup words only. No float is regrouped, and `x + 0.0` is not `x` for −0 | All 8-bit inputs, then a proof for 32 and 64 |
| S4 | Operations without a trap | An equal operation dominates. Two divisions may share, two loads only by M6 | Operands and dominance |
| S7, S12, C4, K1 | Comparisons on edges, the [overflow recipes](instructions.md#recipes) | The edge dominates the use | The bounds computed again |
| S10 | – | `i32` multiplies as `i64`. For `i64` no instruction gives the high half, so that is work of the lowering | All 8-bit inputs, then a proof for each divisor rule |
| S13 | Total operations | Both sides have no trap, no action and no call. There is no `select`, so the module keeps the `switch` and nothing changes there. The lowering picks a conditional move (G18), which the [x86-64 tables](machine.md#4-instructions) do not have yet | Operations of both sides |
| S15 | Shift counts modulo the width | The recipes for rotate and byte swap match without a condition. Counting bits has no instruction | The recipe |
| S16 | `fmuladd` | Only a `fast` scope writes it. A pass never makes `fma` or `fmuladd` from `fmul` and `fadd`, since the rounding differs | No such rewrite |
| S17 | One NaN pattern ([ADR-076](decisions.md#adr-076)) | The lowering may leave out its correction where nothing reads the bits | Uses of the value |
| C5 | The tag of a failure is a literal on each edge | The block that is skipped has no trap, call or action, or the edge gets a copy of the whole block. Values of the block that are used further down become block inputs | Edge values |
| C6 | `switch` | A table needs a comparison with its size, unless `ranges` proves the word | The last edge |
| C9 | `tail` always reuses the frame ([ADR-072](decisions.md#adr-072)) | A call becomes `tail` only if no live `slot`, no cleanup and no `leave` stands behind it | Verifier for tokens |
| C10 | `add`, `mul`, `and`, `or`, `xor` can be regrouped | Not for a function that charges `enter` for the recursion: a pass may not take less room than the producer asked for | Charges on each path |
| K2, K3 | Two loops, one with and one without the check | The complete checked loop stays and runs if the wide comparison fails | Both loops against the old one |
| K5 | Rule 4 | Neighbours in one block. A flat access between them needs a proof that it cannot trap | Sums and the actions between |
| K7 | Certificates | Its proof | Replay |

### 5.2 Memory

The forms of owned memory are step F2 in the [order of work](overview.md). Flat memory
exists in main today, and its rows can start now with weaker conditions.

| Rows | In owned memory | In flat memory |
| --- | --- | --- |
| M1, M2 | A `slot` whose address does not leave the function becomes values, one for each field. A `slot` cannot fail, so only [decision B](#7-decisions-that-are-needed) is missing | – |
| M3 | An `alloc` that is freed in the function becomes values or a `slot`. Its failure edge disappears with it, so it also needs Q9 | – |
| M6, L2 | Two `load_at` with the same pointer, offset and type, and no write to these bytes on the token between them. After a `store_at` of the same type the stored word takes the place of the load, for `i8` and `i16` only its low bits | Two equal loads with no store and no call between them. The first one did not trap, so the second cannot. A load leaves a loop only if the loop has no store and no call, and the load runs in the first turn before any other trap or action |
| M7, M21 | Bytes that are written again or freed before a read. The grants at a join and in the results have to stay the same | Every path reaches a second store to the same bytes. Between the two stands no other action, call or trap and no loop that may run forever |
| M8, S14 | The wide access covers exactly the bytes of its parts, all with values, and its alignment is proved | Exactly the same bytes. `load32` needs no alignment |
| M9 | A `copy_at` goes if nobody uses the address of the copy, and neither the source nor the copy is written or freed while the other one is still read | The same for `copy`, if its two ranges are proved to be inside |
| M6, M7, M9 across a call | The bytes are not in the list of the call, or as `r`. Then a call counts like a load of its `r` ranges | – |
| M10 | The caller passes `ptr` and a grant of mode `w` | – |
| M11 | Two slots of one frame whose lives do not overlap. Also F1, inside one provider (Q13) | – |
| M12 | A destructor or a `free` that a program can see keeps its place | – |
| M16 | As M6, with the word as a block input | As M6 |
| M19 | Tokens from one `split`, or two objects | Constant addresses, or one base with constant offsets, if the ranges are apart modulo 2^32 |
| M20 | The `align` of the access may grow to what the verifier can derive | – |

In flat memory a call of an import with `reach` `"all"` counts as a store to every byte,
and one with `"args"` as a store to its `rw` ranges. A plain load is not repeated and no
store is added, because [another thread](host.md#4-threads) may see it. An acquire ends
what is known about flat memory. L13 makes `copy` and `fill` from loops.

A pass may forward a load across a `split` or `merge` that keeps the bytes in the grant
it follows. The old contract stopped at both, which would make F2 useless.

This example reads p twice, with a write to q between. Values 0 to 3 are p, q, a word
and a state that grants four bytes at each pointer.

```json
[["const","i64",4,0],
 ["split",3,0,4],
 ["load_at","i32",4,0,5],
 ["store_at","i32",4,1,2,6],
 ["load_at","i32",4,0,8],
 ["merge",11,9]]
```

`split` gives state 5 for the bytes of p and state 6 for the rest. The store uses 6, so
it cannot change what 5 grants. `load-elimination` puts 7 in the place of 10 and state 8
in the place of 11. If q pointed into the bytes of p, the store would have no grant and
the module would be refused.

### 5.3 Loops and vectors

| Rows | Made possible by | Condition |
| --- | --- | --- |
| L1 | A counter with a known step and an end | The counter does not wrap, by `ranges` or a comparison |
| L2 | Rule 5 | A word operation moves if it cannot trap. A division moves with a divisor that is proved not 0. A `load_at` needs the object and its values before the loop |
| L4 | `offset` cannot fail | The new counter gives the same addresses in the same order |
| L7 | – | The comparison is total, so it may run early |
| L8 | The loop ends: a certificate, a summary, or a counter with a bound that is computed again (L1) | No action, no trap, no call that may do either or run forever, no used result. Without the evidence the loop stays, because running forever is a behaviour |
| L9, L10, L11 | Grants of the loop | No dependence is turned around. L11 also proves that n · m does not wrap |
| L13 | `copy_at`, `fill_at` | The same bytes, and no trap or action in the loop. `copy_at` acts as through a buffer, so a loop over overlapping ranges is no copy |
| L14 | Two loops behind a comparison of the ranges | The fast loop gets the split state |
| M18 | – | No instruction for it |
| V1 to V6 | Grants instead of an overlap test | [Vector forms](vectors.md). No access past the last element. Floats keep their order. Padding between fields is not written. V5 needs the exact result of the scalar function |

### 5.4 Whole program

| Rows | Made possible by | Condition |
| --- | --- | --- |
| I1 | – | The body keeps its `enter` and `leave`. Growth and depth have limits that are part of the build key. A body that makes the frame of a charged function larger is refused if the reserve would grow past the limit, since the [reserve](memory.md#10-stack-capacity) is the largest frame times the depth. The same holds for M3 |
| I3 | Summaries | A copy for the constant. The other calls keep the old function |
| I4, I5 | Summaries | The function is not exported and no `ref` names it. Every call changes with it |
| I7 | – | Exports, functions named by `ref`, and those registered with foreign code stay |
| I8 | A reference cannot be compared or turned into a word | Equal bodies and types. Exports and functions that foreign code receives stay apart |
| I1 for `invoke` | – | Each `return_as` k of the body becomes a jump to edge k. The object that both sides share never crosses a join |
| I10 | `call_ref` on the result of `ref` | On every path the reference is a `ref` to the same function. The type is always right, so the direct call is equal |
| I16 | The interpreter | Literal inputs, no action, a fixed amount of fuel that is part of the build key. If it ends in a trap or without an answer, the call stays (Q14) |
| I15 | – | Constant data has no form yet |
| I2, I12 to I14, J3 to J5 | A `switch` on the guess, if it is a word. A reference cannot be compared, so guessing a callee needs a form first | The edge for a wrong guess leads to the complete ordinary code. The choice of the guess waits for decision D |

### 5.5 Lowering to a target

The [target](machine.md) and the [verification](verification.md) have the rules. These
points concern the plan.

| Rows | Condition |
| --- | --- |
| G1 to G5 | A pattern reads no byte that the source did not read. A folded address wraps as before |
| K1, S7 inside an instruction | A flat access and a division have their test inside. The module has no form without it, so the lowering leaves out the part whose trap is impossible. It computes the bound again from dominating comparisons and constants and takes no mark from a pass |
| G4 | Always for words. For floats only from `fma` or `fmuladd` |
| G6, G7, G17 | Tokens, actions, calls and traps keep their order by section 1. A load of a later turn needs proof that the turn happens |
| G8 to G12 | The method is free. A witness places every live value at every boundary. Tokens have no place, since they are nothing at run time |
| G13 | The frame that is really used feeds the size of the stack ([ADR-073](decisions.md#adr-073)) |
| G14 | Functions that are neither exported nor known to foreign code |
| J1, J2 | A development build leaves out optimizations and no check |

## 6. Order of work and measurements

The [steps of main][steps] and their conditions hold. The table says what they wait for
in this proposal. Steps P, M and F are those of the [order of work](overview.md).

| Step of main | Waits here for |
| --- | --- |
| 1 to 3. Driver, clean-up, control flow | Nothing for K6. Decision A for C5, S13 and K5 |
| 4. Summaries | The record of section 3 |
| 5. A real producer | Step P1. I10 also step P2 |
| 6. Machine path | Step M1 for x86-64, step M2 for the stack |
| 7. More types | Step F1 for floats. Sums, products and ranges need no type here, since they arrive as words |
| 8. Memory | Step F2 and decision B. Allocations also Q9 |
| 9. Loops | `loop-opt`. L8 also evidence that a loop ends |
| 10. Certificates | Decision C |
| 11. Better machine code | Step 6 |
| 12. Profiles | Decision D |
| 13. Whole program | The build layer for summaries |
| 14. Vectors | Step F5, steps 8 and 9 |
| 15. Large single items | A design for each |

The programs of step P1 have failures as tags and all data in flat memory. For them this
order gives the most:

1. The registers of x86-64, with more [results in registers](machine.md#7-open-points).
2. `inline` for bodies of several blocks.
3. C5, then the clean-up again. This removes the tags of failures after inlining.
4. `ranges` for `i64` and for two values that both vary. Today it works on `i32` and
   compares with literals. The lowering then leaves out tests.
5. `load-elimination` in flat memory.

After step F2 come the [rules for bounds](memory.md#12-open-points), then
`sroa-and-slot-reuse` with decision B, then `loop-opt`. Without those rules the verifier
refuses what K2, K3, L4, L5, L11 and V1 to V6 write for owned memory.

Main has the [numbers and the rule][measure] that decides whether a pass stays. This
proposal adds what to count in the output, because each number shows a fact that was
lost:

| Count | Shows |
| --- | --- |
| Comparisons whose other edge is `trap` | Proofs of Lyren that Coda cannot see. The need for decision C |
| Accesses in flat memory and in owned memory | How much data has a proof. The need for shapes |
| `alloc` and `free` that run | What Q9 costs |
| `call_ref` that are left | What F9 did not reach |
| Charges that run | What K5 leaves. Main measured up to 47 % for [programs from B0][cost]. Those pay for every call, a Lyren module only for unbounded cycles |

Compare owned memory with a build of the same program in flat memory. The difference is
what the tokens give.

## 7. Decisions that are needed

| Decision | Opens | Changes | Without it |
| --- | --- | --- | --- |
| **A.** The new passes of section 4, one at a time. Each brings its contract, its obligations and wrong rewrites that must be refused | The rows of these passes | The list of passes. [ADR-044](decisions.md#adr-044) already admits a pass on these terms | No pass for loops, vectors or slots |
| **B.** An object that nobody can observe may disappear or be made of values | M1, M2, M3, M10, M11, M12, F1, F12 | The matching of objects before and after a pass in [verification](verification.md) | Each object of the source needs its image, so a `slot` never becomes a value |
| **C.** A format for certificates and its checker (Q8) | F4, F10, F11, K7, L8, the rest of F5 | A module field beside `results` and `blocks`. It names the claim, its block or edge, the values and places it reads, the evidence and the version of the checker | The comparison with `trap` stays |
| **D.** A profile is a build input (Q3) | I2, I12 to I14, J3 to J5 | [ADR-043](decisions.md#adr-043), the build key | The source or the front end states each guess |

Recommended order: A for one pass at a time, then B, then C. D can wait.

## 8. Questions

The questions are those of [main][questions]. They concern the language, so the project
owner answers them. The last column says what the proposal does or suggests.

| # | Question | State here |
| --- | --- | --- |
| Q1 | May the compiler start parallel tasks on its own? | No. Lanes and scheduling inside one thread only |
| Q2 | May it keep results of pure calls? | Open. Sharing inside one function only |
| Q3 | Is a profile a build input? | No, until ADR-043 changes |
| Q4 | Can a user tell two traps apart? | Suggested: no. The reason is a diagnostic (ADR-071) |
| Q5 | Is fuel part of a program? | Suggested: only if the program writes `spend` (ADR-073) |
| Q6 | What if a call finds no room? Are tail calls guaranteed? | Suggested: the program compares `room` and fails (ADR-073). A tail call always reuses the frame (ADR-072) |
| Q7 | May a call without effects disappear if it would run out of stack or memory? | Open. It goes only without a charge, as section 3 says |
| Q8 | Who defines certificates, and who checks them? | Open, decision C. No proof term of Lyren enters a module ([ADR-051](decisions.md#adr-051)) |
| Q9 | Is an allocation request observable? | Open. Treated as observable: an `alloc` stays, with its failure edge and its place, except where Lyren promises [direct construction][placement] |
| Q10 | May a pass use the contract of an `unsafe` block? | No. Such a contract has no form in the module |
| Q11 | Who chooses the order of fields? | Declared order ([ADR-032](decisions.md#adr-032)) |
| Q12 | How does a law reach the optimizer? | Open. Laws of instructions only |
| Q13 | May storage of one provider serve a request to another? | Open. Reuse inside one provider |
| Q14 | May the optimizer run a call without `comptime`? | Open. Single operations only |

Main lists the texts behind each question and four places where the texts disagree.

## 9. Open points

| Point | State |
| --- | --- |
| Last edge of an exhaustive match (F15) | It leads to a `trap` block today, which costs a comparison. A producer could give the edge to the last variant instead. Then a wrong tag takes that variant and no trap shows the mistake |
| Names of passes | Main has nine short words, the old text eleven other names and nine candidates. Section 4 uses main's where they exist |
| When a pass is worth it | No text has a formula or a threshold for the benefit of inlining, unrolling, a table or a larger slot. [Verification](verification.md#6-duties-of-each-pass) has only upper limits. Each contract under decision A has to bring one |
| Fields of a summary | Ranges and constants of inputs and results, "this result is that input" and whether a pointer escapes are missing in section 3. Without them checks return in every callee |
| Calls with a `state` | Section 3 lets no such call go or be shared. If its list has only `r` and all of it comes back, an equal earlier call would do. That needs a rule for the `state` that goes past it |
| Tail construction | Lyren's rule [R045][l38] asks for lists built without extra allocations. The hole that is filled later needs a pointer in memory, so it works in flat memory only |
| `room` behind `enter` | `room` after `enter n` is the earlier `room` less n. No rule says so, so an inlined callee compares again |
| Workloads | Names, inputs, commands, the spread and a limit for growth are not fixed, and none is written in the next dialect |
| Charges and removed calls | Main lets a pass drop an action only if no run can tell. A call with `enter` can tell. Whether `enter` and `leave` around nothing may go is not said |

## 10. What other representations gave

One row for each one. "Left" names what the proposal does not take and the reason.

| Representation | Taken | Left, and why |
| --- | --- | --- |
| [LLVM IR][llvm] | Values with one definition, dominance, a verifier before and after passes, the words for volatile and atomic access | `undef`, `poison`, `freeze`, `nsw`, `nuw`, `inbounds`, `noalias`: [promises][ub] whose breach is undefined. A verifier that checks only the form. φ-nodes, since block inputs say the same |
| [Cranelift CLIF][clif] | Block inputs, traps as defined results, effects in signatures, one verifier for graph, types and effects | [Memory flags][flags] such as `notrap`, and alias regions: the producer promises them and nobody checks. Grants and `split` take their place. Operations with an overflow flag: a comparison says the same |
| [MLIR][mlir] | Verification in layers, declared effects, lowering in steps, high-level work before the low-level form | Open dialects and operations that a reader does not know: one small verifier has to know every form. Effects that an operation declares and nobody compares with it |
| [QBE][qbe] | A small set of types and forms that one person can read, a clear border to the C ABI | Trust in the front end. Pointers as plain integers and raw memory without a contract: a wrong access has no defined result |
| [WebAssembly][wasm] | Validation before the run, traps with a defined place, flat memory with bounds, imports as the only way out | The operand stack and nested control as the inner form: passes want a graph. Linear memory as the only memory: it does not know objects, so a freed one can still be read. Free choice of [NaN bits][nan]. Its validation says nothing about a correct translation |

[plan]: https://github.com/ubugeeei-prod/lyren/blob/ba91ef2f3/coda/optimizations.md
[rule]: https://github.com/ubugeeei-prod/lyren/blob/ba91ef2f3/coda/optimizations/rule.md
[forms]: https://github.com/ubugeeei-prod/lyren/blob/ba91ef2f3/coda/optimizations/rule.md#facts
[facts]: https://github.com/ubugeeei-prod/lyren/blob/ba91ef2f3/coda/optimizations/facts.md
[order]: https://github.com/ubugeeei-prod/lyren/blob/ba91ef2f3/coda/optimizations/order.md
[steps]: https://github.com/ubugeeei-prod/lyren/blob/ba91ef2f3/coda/optimizations/order.md#steps
[measure]: https://github.com/ubugeeei-prod/lyren/blob/ba91ef2f3/coda/optimizations/order.md#measurements
[questions]: https://github.com/ubugeeei-prod/lyren/blob/ba91ef2f3/coda/optimizations/order.md#questions
[passes]: https://github.com/ubugeeei-prod/lyren/blob/ba91ef2f3/coda/graph/README.md#optimize-a-module
[charges]: https://github.com/ubugeeei-prod/lyren/blob/ba91ef2f3/coda/.x/spec/semantics.md#charges
[cost]: https://github.com/ubugeeei-prod/lyren/blob/ba91ef2f3/coda/arch/aarch64/README.md#what-the-charges-cost
[placement]: https://github.com/ubugeeei-prod/lyren/blob/ba91ef2f3/lyren/.x/spec/25-placement.md#destination-passing
[l38]: https://github.com/ubugeeei-prod/lyren/blob/ba91ef2f3/lyren/.x/spec/38-rules.md
[llvm]: https://llvm.org/docs/LangRef.html
[ub]: https://llvm.org/docs/UndefinedBehavior.html
[clif]: https://github.com/bytecodealliance/wasmtime/blob/main/cranelift/docs/ir.md
[flags]: https://github.com/bytecodealliance/wasmtime/blob/main/cranelift/docs/ir.md#memory-operation-flags
[mlir]: https://mlir.llvm.org/docs/LangRef/
[qbe]: https://c9x.me/compile/doc/il.html
[wasm]: https://webassembly.github.io/spec/core/
[nan]: https://webassembly.github.io/spec/core/exec/numerics.html
