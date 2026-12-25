# Values, control flow and checks

[← 38-facts](38-facts.md) · [Contents](README.md) · [40-loops →](40-loops.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 1 of 1

Status: informative. This chapter assigns the 36 rows of the upstream page on
[values][source] to the passes of this proposal. The page names the pass in
each project and links its source.
[Chapter 37](37-plan.md#4-how-to-read-a-row) explains the columns, and F1 to F15
are the [facts](38-facts.md). The upstream state is that of `a12ed0e2`. It says
nothing about an implementation of this proposal. A mark † names a
[candidate pass](37-plan.md#5-pipeline). Its rows wait for the
[decisions](42-order.md#5-decisions-that-are-needed) in chapter 42.


These rows work inside one function and need no memory model.

## 1. Values

| # | Optimization | Needs | Owner | Assumption and its replacement | Upstream | Size |
| --- | --- | --- | --- | --- | --- | --- |
| S1 | Constant folding and propagation: also through branches | SSA | `fold-constants` | LLVM may fold to `undef` or `poison`. In Coda each fold has one result, and a check that must fail folds to its failure edge. | Partial: `fold` of `coda/graph`, and `inputs` for literals that every edge gives, the B0 folder, off by default, and Darwin segments | S |
| S2 | Algebraic rules: `x - x`, `x * 8`, masks, double negation | SSA, types | `simplify-arithmetic` | Many LLVM rules need `nsw`, `nuw` or `exact`. Coda takes rules that hold for every input of the width, or cite a range (F5). | Partial: `fold` of `coda/graph` has the rules with one operation, the B0 folder joins chains of `+`, `-` and `*` | M |
| S3 | Keep equal forms, pick the cheapest: acyclic e-graph with a cost function | SSA, state | `simplify-arithmetic` | None. | Missing | L |
| S4 | Common subexpressions: global value numbering | SSA, state | `simplify-arithmetic` | LLVM must intersect the flags of merged instructions. Coda has no such flags. | Exists: `share` of `coda/graph`. The specializer shares equal pure calls | S |
| S5 | Dead instructions: results that nobody reads | SSA, summary | `dce` | LLVM drops an unused call only with `willreturn`, an unchecked attribute. Coda asks for a row without effects, `fail` and `diverge` (F6). | Exists: `dead` of `coda/graph` | S |
| S6 | Dead bits and narrow widths: compute only the bits that are read | SSA, types | `simplify-arithmetic` | None. | Missing | M |
| S7 | Value ranges: from branches, types and earlier checks | SSA, facts | `check-elimination`† | LLVM also reads ranges from `assume` and `nsw`. Coda reads them from `fin n`, dominating branches and checked lemmas (F4, F5). | Missing | M |
| S8 | Reassociation: constants together, balanced trees | SSA | `simplify-arithmetic` | LLVM regroups floats under the `reassoc` flag. Coda regroups integers modulo 2^w, never strict floats, and other operations by law (F11). | Missing | S |
| S9 | Straight-line strength reduction: `b + i * s` from its neighbour | SSA | `simplify-arithmetic` | LLVM keeps `inbounds` on the rewritten address. Coda keeps the checked interval of the access. | Missing | S |
| S10 | Division by a constant: multiply and shift | types, target | `simplify-arithmetic` | None. All four division rules need their own rounding. | Missing | S |
| S11 | One division for quotient and remainder: or a multiply-subtract | SSA, target | `simplify-arithmetic` | None. | Missing | S |
| S12 | Overflow checks into plain arithmetic: the check is decided by ranges | SSA, facts | `check-elimination`† | None. The check stays when the range is unknown (F5). | Missing | S |
| S13 | Selects from branches, and back: if-conversion before machine code | SSA, target | `switch-and-cfg`† | LLVM may speculate an operation that yields `poison`. Coda speculates only total operations, and a load never without proof. | Missing | M |
| S14 | Comparison chains: several fields in one compare | SSA, state | `store-and-copy-opt`† | The merged compare reads bytes that the source may skip. Both ranges must be proved live and initialized. | Missing | S |
| S15 | Bit idioms: rotate, byte swap, count of ones | SSA, target | `simplify-arithmetic` | A shift by the width or more is `poison` in LLVM and takes its count modulo the width here. In Lyren it fails, by a comparison in front. An idiom keeps that comparison or proves it. | Missing | S |
| S16 | Floating point fusion: multiply-add, sine with cosine, exact integers | types, target | `simplify-arithmetic` | Fusing changes the rounding. The `fast` profile of Lyren permits one multiply-add and nothing else. Exact integer forms need no permission. | Missing | M |
| S17 | Canonical NaN: one bit pattern per NaN result | types | adapter | None. Arithmetic gives the canonical NaN (ADR-076). A pass drops the selection behind it where nothing reads the bits. | Missing | S |
| S18 | Placement of `freeze`: stops the spread of `poison` | – | – | The problem is `poison` itself. | No subject: Coda has no undefined value | – |

## 2. Control flow

| # | Optimization | Needs | Owner | Assumption and its replacement | Upstream | Size |
| --- | --- | --- | --- | --- | --- | --- |
| C1 | Trivial blocks and jumps: merge, forward, drop | SSA | `block-fusion` | LLVM deletes a path that always meets undefined behaviour. Coda deletes a path that no edge reaches or whose condition is proved false. | Exists: `line` of `coda/graph` | S |
| C2 | Unreachable blocks: after folding | SSA | `reachability` | LLVM believes the `unreachable` instruction. Coda needs a missing edge or an empty type (F15). | Exists: every pass of `coda/graph` | S |
| C3 | Constant or equal block parameters: φ-nodes with one source | SSA | `block-fusion` | None. | Exists: `inputs` of `coda/graph` | S |
| C4 | Branch decided by an earlier branch: same or implied condition | SSA, facts | `switch-and-cfg`† | None. | Missing | S |
| C5 | Jump threading: also for state machines | SSA | `switch-and-cfg`† | LLVM freezes conditions that may be `poison`. Nothing to freeze in Coda. | Missing | M |
| C6 | Switches: from chains, then as tables, bit tests or trees | SSA, target | `switch-and-cfg`† | A jump table without a range check trusts the tag. Upstream, exhaustive sums prove the range (F15). Here the default is required, so the range check stays. `instruction-selection` lowers the table itself. A decoded tag was checked when it was decoded. | Missing: C0 tests the arms one after another | M |
| C7 | Direct threaded dispatch: one indirect jump per state | SSA, target | `switch-and-cfg`† | None. | Missing | M |
| C8 | Tails duplicated or merged: by size and heat | SSA | `switch-and-cfg`† | None. | Missing | S |
| C9 | Tail calls as jumps: self, sibling and mutual | SSA, target | `switch-and-cfg`† | LLVM has to prove that the callee leaves the caller frame alone. In Lyren a live loan of the frame forbids the jump. | Partial: `loop` of `coda/graph`, and C0, only direct self calls. See Q6 | S |
| C10 | Accumulators: a loop for `x + f rest` | SSA, facts | `switch-and-cfg`† | LLVM knows the associative operations. Coda also takes a proof for others (F11). | Missing | S |
| C11 | Structured control flow: blocks and loops for Wasm | SSA | [Wasm lowering](21-wasm.md) | None. | Exists: the compiler of `coda/graph`, except for loops with two entries | M |

## 3. Checks

| # | Optimization | Needs | Owner | Assumption and its replacement | Upstream | Size |
| --- | --- | --- | --- | --- | --- | --- |
| K1 | Repeated checks: dominated by an equal or stronger one | SSA, facts | `check-elimination`† | None. The stronger check must dominate and nothing may invalidate it. | Missing | S |
| K2 | Range checks split from a loop: first, checked, last part | loops, facts | `check-elimination`† | The bounds of the middle part come from counters that do not wrap. A counter of type `fin n` proves that. | Missing | M |
| K3 | Range checks moved out of a loop: one early, wider check | loops, facts | `check-elimination`† | These fail early because deoptimizing is always allowed. Coda keeps the checked loop and enters it when the wide test fails. | Missing | M |
| K4 | Null checks by page fault: no compare at all | – | – | The machine fault stands for the check. | No subject: a reference is never null | – |
| K5 | One charge for many limit checks: fuel, stack and interrupts | SSA | `check-elimination`† | None. A trap is one outcome (ADR-071), so checks share a charge if no event stands between them. | Exists: Darwin segments check once per segment | S |
| K6 | Conditional traps: instead of a branch to a trap block | SSA, target | `instruction-selection` | None. | Missing | S |
| K7 | Shape and contract checks: removed as a class | facts | `check-elimination`† | The MLIR pass replaces every constraint with a true witness, so the caller promises them. Coda removes one only with its proof (F4). | Missing | S |

## 4. Contract in this proposal

The [pass interface](16-passes.md#3-preconditions-and-postconditions-by-pass)
has the conditions of each pass, and
[chapter 15](15-validation.md#4-validation-obligations-by-pass) its
obligations. The candidates have neither. These requirements cover the rows.

- **Traps.** A check goes only when its trap is proved unreachable. The traps
  that remain keep their place among the observable events. The
  [order](37-plan.md#8-order-of-traps-and-effects) is that of chapter 37.
- **Shifts and division (S10, S11, S15).** `shl`, `lshr` and `ashr` have a
  result for every count, and a division stops only for a zero divisor
  (ADR-070). The upstream rules carry over as they are. An earlier form of this
  proposal trapped for a wide count and for `INT_MIN / -1`.
- **Fusion (S16).** A multiply-add rounds once, so it fails the condition of
  `simplify-arithmetic` that both sides are equal for every input. It needs a
  rule that asks for `contract`, and an obligation that permits it.
- **NaN (S17).** The canonical NaN is a rule of the instructions, as in strict
  Lyren. A lowering for x86-64 or Wasm adds a compare and a selection and leaves
  them out where nothing reads the bits.
- **Exhaustive switch (C6).** The default is always required (V418). A tag
  from outside is checked when it is decoded, before it becomes a sum.
- **Loop guards (K2, K3).** A complete checked loop stays for the case that
  the wide test fails. Chapter 16 has no predicate for this. It belongs to the
  contract of `loop-opt`†.

The examples are fragments without a module or a function around them. Their
syntax follows the [scalar](05-scalar.md) and [control](07-control.md)
instructions.

### 4.1 Overflow check removed by a range (S7, S12)

The branch on overflow remains behind the guard before the rewrite.

```text
^entry(%n: i32):
  %k = const i32 1000
  %one = const i32 1
  %c = icmp ult i32 %n, %k
  br %c, ^then(%n, %one), ^none()
^then(%m: i32, %u: i32):
  %s, %ov = uadd_with_overflow i32 %m, %u
  br %ov, ^none(), ^some(%s)
```

On the edge into `^then` the value `%n` is in [0, 999], so `%ov` is always 0.

```text
^then(%m: i32, %u: i32):
  %s = add i32 %m, %u
  jmp ^some(%s)
```

The present contract refuses this rewrite. It needs `check-elimination`† and a
rule that derives an integer range from a branch.

### 4.2 Switch for an exhaustive match (C6, F15)

```text
%tag = enum_tag enum { @closed: unit, @open: i16 } %e
switch i32 %tag, default ^impossible(), case 0 ^closed(), case 1 ^open()
```

`^impossible` ends in `unreachable` and traps T0 if it runs. So a variant that
is added later without its case does not cause undefined behavior.

[source]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/coda/optimizations/values.md
