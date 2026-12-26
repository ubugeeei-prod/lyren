# Standard library evidence and derived operations

[Contents](README.md) · [Inventory](20-std-crosswalk.md) · [Services](19-services.md)

## Evidence for every export

The full dialect requires a checked contract for every public operation
under env.core, env.alloc and env.std, including generated overloads,
derived operations and unsafe entries. Apply the same rule to public
constants, constructors and protocol implementations. A re-export refers
to its origin and its evidence. An adapter that changes a precondition,
effect, representation or ordering needs its own refinement proof.

For each implementation publish the following through its existing
interface. The names below describe obligations, not new source syntax.

| Obligation | What must be checked |
| --- | --- |
| Meaning | For all admitted inputs and environments, every result and failure satisfies the declared relation. Prove coverage and termination or specify divergence or productivity. |
| Resources | Refine the input ownership ledger to the output ledger on each exit, including failure, suspension and cancellation. Account for outstanding loans, initialization, drop order and allocation failure. |
| Effects | Project the implementation trace to allowed observations. Preserve order, multiplicity, short circuiting and error values. State what the environment may do. |
| Cost | Prove promised bounds in the [cost model](31-cost.md), including scratch space. Account for callbacks separately. Prove any advertised absence of allocation or dynamic dispatch. |
| Laws | Quantify over the exact operations and relations selected. Prove every law used by callers, optimizations or further derivations. |

Use ordinary dependent functions and paths. Generalize over an abstract
implementation and its hypotheses to prove a derivation once. Instantiate
that proof at each selected dictionary. Check evidence with the kernel
before erasure. A specialized body must preserve the proved observations.
An external primitive has a named assumption, target and scope. Publish
its transitive use in all dependent claims. A wrapper may prove a theorem
conditional on that contract. A syscall returning the requested bytes,
eventual scheduling and successful allocation are never implicit axioms.

Cache the statement, body, selected methods, normalized hypotheses,
assumptions, kernel profile and dependency fingerprints together. Recheck
on any semantic change. Show each claim as pending, checked with its
assumption set, or rejected. An unavailable checker leaves it pending.
A stable profile may publish only checked claims within its declared
trust boundary. A pre-alpha run, a finite model and a written argument
are separate evidence. No existing inventory row gains proof status
from this policy. No new runtime proof object or implicit heap is needed.

## Selecting operators and helpers

Use [implicit bindings](18-interfaces.md#implicit-bindings) and the
[ordinary selection algorithm](42-inference.md). Built-in infix syntax
and its parenthesized operator share the standard operation's identity.
The named path must be in scope when spelled as a name. Resolving an
operator never searches all imported modules for a method. A local value
called add cannot change the meaning of +.

For the following families, fix the protocol and input heads before
projecting the associated result, effects, usage and laws. Each row
describes the smallest sufficient evidence. Type letters are schematic.

| Origin | Required evidence | Available operations |
| --- | --- | --- |
| env.std.ops | One checked binary method on A and B with unique output C and row E | The corresponding operator, named function, higher-order form and its ordinary partial applications |
| env.std.cmp | A shared comparison consistent with the selected equivalence, with totality, transitivity, antisymmetry modulo that equivalence and reflexivity | cmp, min, max, clamp and total comparisons |
| env.std.slice | That order with a terminating, pure, non-retaining comparator | sort, is_sorted, binary_search on a sorted slice |
| env.std.iter | A checked step and its disposal contract | from, map, filter, take, fold, any, all, find, enumerate, zip |
| env.std.iter | Traversal plus a specific sink and its resource contract | collect_as, fill_into subject to capacity and sink support |
| env.std.algebra | A closed combination, a two-sided identity and associativity | gather and grouping preserving element order |

Each operator has its own key. For example add, sub, mul and bitxor
have spellings +, -, * and ^. Distinct heads can give a different
answer type, as for a point minus a point giving a displacement.
Two add implementations on the same heads cannot be distinguished
by result alone. Commutation, reassociation, a reverse direction or
an assignment method requires separate evidence. A consuming method
cannot stand in for a borrowing method. No implicit copy, integer
widening or conversion through an unrelated type is permitted.

```lyren
let env.std.iter.(exact, fold)

let parity : exact u8 3 -> u8 :=
  | xs -> xs |> fold 0 (_^_)
```

The iterator fixes the next element to u8. The expected accumulator
and the homogeneous XOR signature determine the zero and the first
operand. Solve the entire stage before defaulting literals. A blocked
dictionary waits for those constraints. A selected prefix never changes
implementation at a later use. A sequential fold needs no associativity.
For a checked addition retain overflow effects on every step unless
the bound is proved. For an empty fold return the seed without calling
the operation. This follows by eliminating the step once, then applying
the same argument to the remaining sequence after each emission.

### Ordering

min and max consume two values, compare through shared loans once
and return the first minimum or last maximum. End loans before moving
the winner and discharge the other exactly once. The three outcomes
less, equal and greater select respectively (left, right), (left, right)
and (right, left) for the two independent operations. Thus each result
is an original input and bounded by both inputs on the indicated side.
This also defines the explicit comparator versions smaller and larger.

clamp takes two bounds in either order, then the value. Compare bounds,
borrow the lower and upper, and select the lower below range, the upper
above range and the original value otherwise. The three cases plus
transitivity prove containment and identity inside the interval, even
for reversed or equal bounds. Never duplicate a bound to compute both
extrema. Drop unselected inputs in ordinary cleanup order. Numeric
[clamp](43-operations.md) agrees on the common domain.

A partial comparison alone yields no total methods. In particular, IEEE
numerical comparison cannot authorize a total sort. Supply an explicit
proved total ordering or a refined domain. Keep the explicit comparator
API for alternate orders. Passing an unproved function grants no law.

For a mutable slice, sort is a stable permutation under the selected
order. Require exclusive access, no implicit allocation and no lost
owner. A reference implementation inserts each next element after the
equal prefix by rotating its range. Initially the empty prefix is sorted.
A rotation is a permutation. The cut partitions the old prefix into
elements at most the key and those greater, preserving their internal
order. Thus the extended prefix is sorted and stable by induction.
This construction takes constant auxiliary element storage and at most
n(n-1)/2 comparisons. Charge comparison cost separately. is_sorted
checks adjacent pairs, with transitivity covering more distant pairs.
binary_search returns the first equal index or the insertion point,
maintaining a half-open interval with all earlier keys strictly smaller
and all later keys at least the query. Each midpoint shrinks the interval.
Use an overflow-safe midpoint and require sortedness evidence for the
search guarantee. No unchecked memory access follows from user evidence.

## Pairs

[Implementation](../../std/next/function.lyr) · [Examples](../../../tests/next/function_pairs.lyr)
· [Core proofs](../tests/evidence/functions/utilities.lyr)
· [Pending checks](../tests/library/derived.lyr)

| env.std.function | Inputs in order | Result |
| --- | --- | --- |
| map_first | A -> C / E, (A, B) | (C, B) / E |
| map_second | B -> D / F, (A, B) | (A, D) / F |
| bimap | A -> C / E, B -> D / F, (A, B) | (C, D) / union E F |
| swap | (A, B) | (B, A) |

For any pair eliminate its sole constructor to obtain x and y. Reduction
gives (f x, y), (x, g y), (f x, g y) and (y, x) respectively. Every
input occurs exactly once, so no copy constraint is needed. Reducing
swap twice gives (x, y). Substituting same for both callbacks gives
(x, y). Applying map_first f then map_second g gives (f x, g y) in
the same callback order as bimap. These are pointwise derivations for
total pure functions. No equality of function bodies is assumed.

For effects, evaluate f before g. If f fails, release untouched y and
do not start g. If g fails, release the completed first component.
Account for cleanup and callback effects. No helper requests storage
or loops. Each supplied callback runs once on success. Swapping effectful
callbacks requires independent evidence about their observed order.

The explicit dependent translation checks double swap, map composition
and identity for pure functions over type 0. Its negative control asks
whether a single swap preserves an arbitrary homogeneous pair. It does
not check module elaboration, effectful callbacks or generated code.
The imported equations in LIB.DERIVE remain pending until the checker
can follow the actual module definitions.

## Function proof coverage

The [utility cases](../tests/evidence/functions/utilities.lyr) are
explicit terms. Recheck each against the dependent checker.

| Case | Checked statement or control |
| --- | --- |
| PRF.UTIL.001 | swap twice returns the original pair |
| PRF.UTIL.002 | bimap agrees with successive component maps and preserves identity |
| PRF.UTIL.003 | A claimed identity after one swap fails at refl |
| PRF.UTIL.004 | compose has same as both units, associates and preserves a constant outer function |
| PRF.UTIL.005 | flip is involutive and curry and uncurry cancel pointwise |
| PRF.UTIL.006 | on projects both operands and preserves the operation at identity |
| PRF.UTIL.007 | A pure trace model of tap records the observation and returns the input |
| PRF.UTIL.008 | Both projections associate |
| PRF.UTIL.009 | Two pure mapping steps fuse in input order |
| PRF.UTIL.010 | First and last cannot be equated for arbitrary inputs |

The trace model imposes no runtime representation for a trace. Proving
that the concrete tap issues exactly one borrow and releases it on all
exits requires the effect and ownership semantics as well.

## Fold consumers

Assume a source that visits each owned input once in order and returns the
final accumulator. On normal completion, reduce_with on n items invokes join
exactly max(0, n - 1) times. The accumulator after an empty prefix is none.
The first input establishes some x. Each subsequent input y replaces some x
by some (join x y). Induction on the prefix gives left association even
for subtraction. Preserve the effect order and the source's cleanup on exit.

For mapping f step, substitute f x for the input of step. Substitution twice
gives g (f x). For filtering p step, borrow x for p once. End that borrow
before passing x to step or dropping x and keeping the accumulator. Neither
adapter needs storage proportional to input length. Preserve moves, drops
and observable effects in any fusion.

For a total preorder, ordered compares once and exchanges only a descending
pair. Its projections select the first minimum and last maximum. Applying
each selector to the prefix result and the next item preserves this
invariant, proving the tie rule of min_by and max_by. Equivalent keys alone
give no path between payloads.

The optional lift has none as both units. In any triple containing none,
both associations delete the absent operands and keep the remaining order.
For three present operands the obligation is precisely associativity of
the supplied operation. The first and last projections satisfy it by
reduction. An arbitrary supplied function still needs evidence before
regrouping. The checked terms above cover pure models. Connecting them
to the executable modules remains a separate refinement obligation.

## Items in place

These operations of `env.std.vector` change the items of a vector and never ask for
storage. `xs` is the row of items, `xs ++ ys` one row behind the other, o an order and f a
test. The items that `retain` leaves out are dropped, and every other one is still there
once.

```text
reverse (reverse xs) = xs
rotate (len xs) (xs ++ ys) = ys ++ xs
retain f (xs ++ ys) = retain f xs ++ retain f ys
retain f (retain f xs) = retain f xs
sort o xs = a permutation of xs in the order o, items that are equal in it as before
sort o (sort o xs) = sort o xs
sort_unstable o xs = a permutation of xs in the order o
search o x (sort o xs) = found i, the least i of an item that is equal to x
search o x (sort o xs) = gap i, if none is equal and x would keep the order at i
```

A place that the vector does not have changes nothing. An order that contradicts itself
gives some permutation, and the call still ends.

A [program](../../../tests/next/vectors/laws.lyr) runs these laws on each length up to 40.
None of them has a proof yet.
