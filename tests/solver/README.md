# Second solver client

This client runs the [solver scenarios](../elaboration/solver.jsonl) against the
[standalone solver](../../tono/) as a separate process. It includes no solver,
compiler, kernel or backend source. Its own formula language covers sums and
products of names and numerals compared with `<` or `<=`, at sort `nat`, `int` or
`u8_wrapping`. Comparisons of `nat` or `int` can be joined by `or`, which groups to
the left, and terms of `int` have a minus sign too. At sort `proposition` it has
names, `false`, `not`, `and`, `or` and right-associative `->`. It talks to the solver
only through the session wire format and evaluates formulas itself, so a countermodel
is checked without trusting the solver. [numbers.lyr](numbers/numbers.lyr) computes for it
modulo 2^192, because rows multiply values of u64 and i64. For a Kripke model it
computes forcing at the root of the frame shapes the wire contract documents.

The [full Lyren evaluator](forcing/forcing.lyr) carries all worlds of a
subformula together, one bit per world. Conjunction takes the intersection
and disjunction the union. For implication, remove every world that can
reach a world where only the premise holds. Negation is implication to
`false`. Only the complete formula takes the root bit. Each connective
therefore reads its operands once, even in a chain of implications.
Phase W checks the same formulas on a chain and a fork before writing
its first session.

The arithmetic uses twelve base-65,536 digits in a 48-byte slot. Each
operand must precede the result. The client marks an expression undefined
when a slot is missing or the digit budget is exceeded. It checks both
before changing the buffer. The [integer sessions](wire_integers.lyr)
exercise signed ordering, carries beyond 64 bits, products, and a buffer
one byte short of the result slot.

## Phases

Each invocation reads a phase byte, the scenarios, a NUL byte and the
solver outputs of earlier phases on stdin.

1. `A` writes two search frames per row. For a row without operation the
   second is an incremental session: it solves before the first fact
   and after each fact in a scope. For a row comparing completion
   orders it searches in reverse order. Otherwise it is empty.
2. `B` writes one frame per row that replays the certificate found in
   its first phase A frame, unchanged unless the operation mutates it.
3. `R` prints one line per row and a summary. Any FAIL exits nonzero.

The other phases read no row. `F` writes the
[forged frames](#kernel-checks) for the kernel adapter. `W` writes the
sessions of the [wire checks](#wire-checks), and `C` compares what the
solver wrote for them.

From the repository root, with the client and solver built in `.work`:

```sh
(printf A; cat tests/elaboration/solver.jsonl) | .work/client > .work/a.frames
.work/solver < .work/a.frames > .work/a.out
(printf B; cat tests/elaboration/solver.jsonl; printf '\0'; cat .work/a.out) |
  .work/client > .work/b.frames
.work/solver < .work/b.frames > .work/b.out
(printf R; cat tests/elaboration/solver.jsonl; printf '\0'; cat .work/a.out .work/b.out) |
  .work/client
```

Before B and R use any answer, the [frame reader](frames/frames.lyr)
checks the exact bytes received against the [session wire format](../../tono/README.md#session-wire-format).
Each count includes its own word. A solve with status 3 has a reason
in place of a payload length. A frame ends with a rejection or the
command count. Missing bytes and extra answers fail the invocation.
The reader returns the start of the replay answers so the two groups
can advance together for each nonempty row. C compares the actual byte
count with the length of all expected wire answers.

Build the client from [main.lyr](main.lyr). Its imports bring the whole
unit, including the [full Lyren row reader](json/json.lyr). With the
packed tools and lowerer described for the solver, join the unit with
`bash .x/join.sh --tools "$tools" tests/solver/main.lyr` and use the wide C0.
Both the [native replay](../compiler/solver/) and the
[experiments](../experiments/run/shared.lyr) start at that file.

The reader locates members and array items within one row. It skips nested
objects, arrays and escaped quotes, and returns spans in the original bytes.
It leaves scalar interpretation to the client. Phase W first checks that a
nested key cannot mask a later top-level key, that an unfinished array
string has no position and that an absent value cannot be skipped to reach
a later key. These checks emit no frames.

The optional `facts` member holds an array of formula strings. An absent
member or `[]` supplies no facts. A scalar, a non-string item or a broken
array makes the problem unsupported, even if the goal alone would pass.
The reader advances from each formula to the next separator. Declaration,
one-shot search, incremental search and model checking all read the same
spans in order. Phase W checks a closed goal with empty, valid and malformed
lists before writing any sessions.

## Observations

A row with `base` reuses the problem of the named row. Its `operation`
text selects one of the procedures below. Text the client does not know
is unsupported. The answer always comes from the solver outputs and the
client's own evaluation, never from the row id.

| Operation | Sessions | Observation |
| --- | --- | --- |
| none or second client | solve, incremental session, replay in a fresh session | the one-shot result, if the last incremental answer is identical |
| pop all facts | solve in a scope, pop, solve again | the second result |
| zero steps, fresh | solve with budget zero | open when no attempt ran |
| zero steps, cached | solve, solve with zero, solve again | identical first and third, then the second |
| reversed completion | solve in two orders | identical proof and cost |
| explicit derivation | search disabled, replay the derivation | checked when search stays unknown |
| other goal, popped premise, one more constructor | replay unchanged | invalid with its reason |
| self reference, unknown rule | replay after editing one word | invalid with its reason |
| divisor zero, divisor one larger | replay after editing the weight of the negated goal | invalid with its reason |
| hypothesis of the other case | replay after exchanging the two proofs of a case node | invalid with its reason |

A proof is checked only after a separate session replays it. A model is
open only if every fact in scope holds and the goal fails under the
client's own arithmetic. No derivation within the bounded search is
open. Exhausted fuel is open only when the operation removed the fuel.
A fixture countermodel must refute its row before any other check.
The [fixture reader](assignments/assignments.lyr) accepts JSON integers. Each
name can have only one assignment. Values must fit u64 for `nat`, i64 for
`int` and a byte for `u8_wrapping`. Wrapping applies to byte operations
after the assignment. A duplicate name or a value outside its range
gives `bad-fixture`. Phase W checks the endpoints and a duplicate name
before writing the wire sessions.

For a solver reply, the [assignment checks](assignments/assignments.lyr)
derive the width from the version in the request. Arithmetic models
have one value word per slot before version 9, then two. Each slot
must be declared and occur at most once. Byte values fit in 0 through
255. A Kripke model must use a known frame and upward-closed sets of
its worlds. Only then does the client evaluate the facts and goal.

[report.txt](report.txt) is the exact report for solver.jsonl followed
by [adjacent.jsonl](adjacent.jsonl), whose valid and open neighbours this
suite owns. The third column is the logical cost of the deciding result,
or the replay or refusal reason. `classical` and `excluded_middle` are
open only because the client's own forcing check confirms the returned
Kripke model; a proposition the theory can neither refute nor prove is
unknown.

Rows of sort `nat` and `int` use signature version 9, unless the member `version` names
another one. The goal `false` is sent as `1 <= 0`, and a difference `x - y` as
`x + -1 * y`. The exact integers of `int` are sort 7 of the solver.

Rows of sort `abstract` use `path a b`, a typed proof `p : path a b`
and `a and b are definitionally equal`. A side is a name or an
application in parentheses. The member `symbols` gives names a sort, as
in `f g : key -> element`, where every name but `element` is a carrier
of its own. A path is open only when the solver returns classes in which
the client itself finds that equal applications agree, every fact holds
and the sides of the goal differ. `reflection` is open because the solver
refuses conversion goals by contract (reason 7), even with a path between
the two sides in scope. `symmetry`, `chain` and `proofs_joined` replay
path proofs in a fresh session; `uniqueness` keeps two proofs of one path
apart.

The [path model reader](algebra/algebra.lyr) checks the
[status 5 payload](../../tono/README.md) before evaluating a path.
It expects exactly four words per point after the count. A variable
uses a declared slot and a zero padding word. An application references
two points. Class labels are opaque. Repeated slots must agree, as must
applications with equal function and input classes. Phase W checks
both consistent and conflicting repeats and malformed records.

`congruence` swaps two equal inputs of one function and
`equal_functions` maps two equal keys by two equal functions. `orbit`
derives `f x = x` from the third and the fifth power of `f`, which needs
congruence of facts that congruence found. `injective` and `orbit_gap`
have models: equal results do not make inputs equal, and the third power
of `f` alone does not decide the second. `other_function` replays the
certificate of `equal_functions` against a goal that differs in one
function.

The [token reader](lexemes/lexemes.lyr) stops at the end of each formula.
A law starts with the exact UTF-8 bytes of `∀` and at least one binder
group. Symbol and binder names need a colon before the sort. Parentheses
around a sort must close, and a typed proof must end after the path.
The client reports unsupported syntax before sending a proof request.
Phase W checks these boundaries through the same declaration and emission
passes used by the scenarios.

A fact such as `∀ (m n : nat) -> path (add m (suc n)) (suc (add m n))` is a
law, and the member `constructors` names the symbols that build their
carrier. `zero_plus`, `suc_plus` and `plus_regroup` need induction over
nat, `append_regroup` over lists, `mirror_twice` over trees with two
hypotheses in one case and `swap_twice` over a sum of two names without
any. `plus_swap` uses the first two results as laws. Three goals must stay
unknown: `plus_absorbs` is false, `plus_unbounded` lists no constructors
and `plus_swap_bare` would need an induction inside another. The client
expects `unknown` there and not `open`, because no model is claimed.
`other_sum` replays the proof of `zero_plus` for the sum with its operands
exchanged and `missing_case` after one more constructor of nat, whose case
the proof leaves out.

The `bounds_` rows need two natural facts at once. `bounds_chain`
derives `i < n` from `i < j` and `j <= n`, `bounds_strict` from `i < j`
and `j < n`, `bounds_sum` derives `i + j < 2 * n` from `i < n` and
`j < n`, and `bounds_schedule` finds the chain's pair proof in reverse
completion order. `bounds_gap` replaces the second fact by `n <= j`; no
pair combines into the goal, and the client checks the returned
assignment itself.

The `chain_` rows need three or more natural facts, which the solver chains since
version 6. `chain_full` uses 15 facts and all 16 variables. `two_routes` must take the longer of two ways, because the
shorter one gives a weaker bound. `chain_gap` and `two_routes_gap` change one
bound, and the client checks the returned assignments. In `chain_beside` the
values that the chain search finds break `9 <= 2 * k`, a fact that it cannot
read, so the answer must come from the enumeration after it. The facts of
`chain_circle` contradict each other. No assignment can refute its goal, and
before version 9 no search proves `n < m` from a contradiction, so it is open
without a countermodel. `chain_gap`, `two_routes_gap`, `chain_beside` and
`chain_circle` state version 8, like `join_live` and `join_full_gap`, because the
search for bounds of version 9 would answer them first. `chain_escaped` and `chain_cold` repeat the popped premise and the
empty budget for a chain, and `chain_schedule` the reverse completion order.

The `join` and `unequal` rows have a fact with `or`, on which the proof goes by
cases. The left side of `unequal` is its goal already, and in `join_three` one
side is a disjunction again. In `join_beside` the first disjunction does not
help, so its proof has a case node for the second one only. `join_gap`,
`unequal_gap` and `join_three_gap` weaken or drop a fact, and the client checks
the returned assignments. The left side of `join_live` contradicts the second
fact, and the countermodel lies in the other case. `join_full_gap` has 34 sides.
The certificate has no room for the proofs of 33 of them, and the last one,
which is weaker, still has to be searched for its countermodel. `join_crossed`
exchanges the two proofs of the case node, so each one assumes the side of the
other. `join_schedule`, `join_escaped` and `join_cold` repeat the three checks
of the chains.

The rows from `cancel` on need the search for
[bounds](../../tono/bounds.md#search). `cancel`, `halve`, `middle`, `subslice` and
`ratio` divide. `dead_branch`, `facts_clash` and `join_dead` have facts that
contradict each other. `grid`, `chunks`, `chunk`, `quotient`, `stride` and
`subgrid` multiply facts, and `steps_times` three facts by a variable of the goal
only. `square` needs two cases, because its goal fails between zero and one.
`nested` has a sum with a factor around a product of two sums. The rows with a u32 or
u64 in their name have constants up to 2^64, and `wide_u64` one of 2^128. The
certificate of `quotient_u64` splits a weight of 2^64 into two terms. A row `x_gap`
weakens a fact or strengthens the goal of `x`, and its countermodel is checked like
any other. The one of `midpoint_gap` is a pair of fractions that search rounds up.

The rows of sort `int` are the bounds of signed indices and words. `scale_int` and
`signed_low` hold for naturals and have countermodels here. A goal of `steps_int`
needs a factor that is not negative, and `steps_int_gap` lacks that fact. The other
rows ask whether a product, a negation or an absolute value fits its type.

## Kernel checks

[kernel.txt](kernel.txt) lists, per phase B frame, what the kernel adapter
observed for its replay. It accepts (`K`) the certificate of every comparison of
naturals or of integers, of every disjunction of them and of every path in the scenarios.
The other lines are:

| Line | Rows |
| --- | --- |
| E38 and E32 | A certificate for another goal, and one whose premise has left with its scope |
| U4 | `join_crossed`, which cites the hypothesis of one case in the other |
| E37 | The two rows with a wrong divisor, whose terms do not add up |
| U2, U3 and U5 | A cyclic premise, an unknown rule and a missing case |
| U6 | Propositions and eight-bit cases, which the adapter does not state |

`chain_full` cites 15 facts about 16 variables. The costliest row, `chain_full` or one by
induction, takes 2.6 of the 20 billion fuel units of a process. If a change makes the
adapter much dearer, a row may end without a line. The input is one little-endian
frame index followed by the phase B frames.

[forged.txt](forged.txt) holds the lines for the frames of
[forged.lyr](forged.lyr), which only the adapter reads. In frame 0 the first
goal is larger than the room for a form (U8), and the certificate of the
second goal proves another path. The kernel must still see the second goal
as it was stated and refuse the proof (E38). The adapter once let the first
form run over the second goal and answered `K`. Frame 1 declares a
constructor that takes a function on its own carrier (U1). Frame 2 has five nodes of
rule 11 for the false goal `x <= y`. Two of them do not add up (E37), two have a premise
or a word that is not there (U5), and one names a variable that nobody declared (U1). Its
last goal is `x <= x` with a proof of 17 terms (K). Frame 3 is about
[integers](../../tono/kernel.md#integers-in-the-kernel). Its proofs have a negation and
squares alone, so they show `0 <= x * x`, also with the weight 2^32, and `0 <= y or
y <= x * x` (K). With them the kernel refuses five goals that are false (E37), among them
`0 <= x * y` and `0 < x * x`. A goal about a natural stands beside them (K).

[sessions.txt](sessions.txt) holds the lines for the sessions of the
[wire checks](#wire-checks). Most of them forge a certificate for one check of a replay,
and the adapter has none of these checks. It refuses the shapes that it cannot print, and
the kernel refuses each proof of a false goal. It accepts some forged ones, whose goal
holds: a term with a parameter too many proves the same, and so does one with a
conclusion that only an inner node has wrong.

## Wire checks

[wire.lyr](wire.lyr) keeps the command words of single sessions beside the
exact words that answer them. The solver process runs the sessions, so
the checks need no source of the solver:

```sh
printf W | .work/client > .work/wire.frames
.work/solver < .work/wire.frames > .work/wire.out
(printf 'C\0'; cat .work/wire.out) | .work/client
```

The cases are an ill-typed sum, an unknown opcode, a certificate with the
right and the wrong multiplier, a header without nodes, a pop without a
push, a repeated stable identity, `not (not p)` refuted for p by a
two-world chain, p entailing `not (not p)` without any countermodel,
connectives under version 1, a conversion goal refused beside a path fact,
the model that keeps two proofs of one path apart and a session of 241
commands. For congruence they replay one good certificate and refuse
forged ones: exchanged premises, a missing path between the inputs, one
premise too few, a conclusion that is no application, an application at
another sort and a form of 65 levels. For induction they replay one proof
over zero and suc and refuse its forgeries, among them a goal that follows
from itself and a node behind the proof whose words look like a variable. One
session replays an instance whose law has left with its scope.
For chains they fix every word of a proof from three facts under version 6,
stop the same search one step earlier and see that version 5 still finds no
proof. A mismatch traps after the name of the case and the words that came.

[wire_checks.lyr](wire_checks.lyr) has a session for each check of a replay that
no other session needs. Its forgeries pass all checks but one, and most of them
would prove a false goal without it:

- They bind the variable of a law to an element of another sort or to none.
- They take the variable that a law lists for an element of a sort that may be
  empty, in an induction and in an instance. The same proof passes if a fact, the
  goal or a constructor uses this variable too. Another one applies a function to an
  element of the wrong sort.
- They use an induction on a carrier without constructors or on one that may be
  empty, about a comparison or without the case of one constructor.
- They take a variable of the problem, about which there is a fact, for the input of
  a case, or they assume the claim for an input of another carrier.
- They cite a comparison of naturals in a proof by all bytes, or run such a proof
  behind a refuted one, whose last bytes are still there.
- They leave a hypothesis of node 32 open, behind proofs by cases and behind an
  induction. A replay keeps the open hypotheses from there on in a second word.

[wire_bounds.lyr](wire_bounds.lyr) replays one certificate with a product under
version 7, the bound `i * w + j < h * w` of an index into a grid. Seven others
change one thing each and must fail: a fact, the version, a weight, its high
word, the number of terms, a factor and the number of parameters. Four more
state a false goal such as `1 <= 0`, and each would pass a replay that leaves out
one check. They need a number of 256 bits, a product of three variables or the
fact `a + 1 < a`, which holds only for words that wrap. The last three are about
`2 * (x * (x + 3) + 1)`, a sum with a factor around a product of two sums. It is 2
if x is zero, so the goal that it is at least 2 passes, and the goal that it is
larger does not. The fact that it is at most 2 proves nothing false either.
Two more show that the table has room for four products inside each other.

[wire_split.lyr](wire_split.lyr) replays a proof by cases under version 8 and
eleven forgeries of it. They use the proof of one case for the other, prove
another goal in a case, split a comparison, add a parameter, drop a premise,
leave a hypothesis open or state version 7. A search whose mask lacks the rules
9 and 12 finds no proof. In wire.lyr a case node keeps the assumption of its
proofs that a carrier has an element.

Six more sessions fix what a search by cases does. A side that its proof does not use
has no case node. A fact that no case can split ends the search, but a case with too
many sides does not. The second case tries as many values as the first, and a
disjunction holds by its last side. The last session solves a problem with two
disjunctions of 62 sides thirty times, which once took more than a process has.

[wire_search.lyr](wire_search.lyr) fixes every word of two proofs that version 9
finds, one that divides and one that multiplies. One step less stops the first
search, and without rule 11 or under version 8 it finds nothing. A weight of 96 bits
ends a search without a proof. Two sessions had a wrong answer once: a product
that wraps in a word looked like a countermodel, and the constant 2^32 - 2 ended
the process.

The version 10 sessions in [wire_search.lyr](wire_search.lyr) fix the proof of
`x < 2 or 4 <= 2*x`, its cost on a cache hit and the answers with a smaller
budget, a gap, a missing rule or version 9. [wire_either.lyr](wire_either.lyr)
checks which signatures and sorts may take one weight. The adapter refuses
a premise or an extra parameter on rule 13 with U5 before printing a proof.
The two version 9 forgeries used to print the same term as the valid node.

[wire_integers.lyr](wire_integers.lyr) is about sort 7. Most of its sessions come in
pairs, a valid proof and one that differs only in what a check is about. An integer
variable is no factor, and neither it nor a product of two different ones may be left
over, while a square may. A proof about integers cites no fact about naturals, and rule
2 concludes nothing about them. The kernel takes the valid proofs and refuses the others
but the one that cites a natural, whose goal needs no fact. The other sessions fix the
words of a proof that search finds, of a natural and of an integer value of two words,
and the refusal of sort 7 under version 8.

[parts.lyr](../../tono/tests/parts.lyr) checks what no session can show.
It checks the refusal of an arena below the minimum and exercises the
[numbers](../../tono/bounds.md#numbers) on sums and products of ten samples,
exact quotients, divisors, the words of 3^150 and the refusal of 2^240.
The same arena then runs the
[graph cases](../../tono/tests/inequalities/inequalities.lyr). The module
writes sessions and reads answers. The driver calls the library and copies
each final proof into a fresh replay request. A failure prints the name of
the check to `DIR/graphs`. Success prints [the counts](graphs.txt).

[sweeps.lyr](../../tono/tests/sweeps.lyr) compares the
[sweeps](../../tono/README.md#assignments) over eight-bit values, on which rule 3
rests, with the evaluation of each value alone. It draws 6,000 pairs of comparisons
with terms of degree 0 to 9. A wrong mark traps.

[models.lyr](../../tono/tests/models.lyr) does the same for the goals about naturals
and integers that become a [polynomial](../../tono/README.md#assignments) in one
variable. It draws 6,000 of them with numbers of up to 32 bits, and each one gets four
values.

## Changed certificates

[mutants.lyr](../../tono/tests/mutants.lyr) takes the whole library of Tono in
one unit, so it calls the replay itself. Like parts.lyr it stands in the package
of the library, whose own names it uses. It reads the scenarios, a NUL byte and
the frames of client phase B. For each row with a proof of its own it replays
the certificate and then changes every node of it in twelve ways, always in the
same session. Six copies stand behind all earlier nodes of the certificate. They
get other premises and parameters, or one or two other words. The other six have
no node before them and no premise. A row with two variables of eight bits has
no copies, because each replay would try 65,536 cases.

Each copy is replayed twice, once with the table of nodes as the valid replay has
left it and once with zeros there. Both verdicts must be the same, or the program
traps. So a rule that reads a node of another certificate does not stay hidden.

[mutants.txt](mutants.txt) has a line for each row: how many copies end with the
verdicts 0 to 8, and behind the bar the same for the copies without earlier nodes
after the facts have left their scope. The numbers come from the letters of the
row's name, so a new row changes no other line. A change of the replay may move a
copy to another verdict. Look at that copy before you accept the line. A copy
counts as 0 if the change does not matter, for example another weight that still
proves the bound. Behind the bar only a row that needs no fact may have one, such as
`closed`, `nested` and `square_int`.
