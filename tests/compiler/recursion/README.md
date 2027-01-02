# Recursion scenario replay

Suite 43 checks the [recursion cases](../../../lyren/.x/tests/types/recursion/)
of [recursive groups and productivity](../../../lyren/.x/spec/08-recursion.md)
as a user would. [replay.lyr](replay.lyr) builds the parse filter, the
[group filter](../../../lyren/elaborate/recursion.md), the Lyren
checker's two filters and the [reference evaluator](../../../lyren/interpret/)'s
two filters. The [wide compiler](../../../lyren/bootstrap/c0/core/)
reads each joined unit directly.
[reader.lyr](reader.lyr) then reads each shard of the family as data, in
the order of the family README.

For every case with a source, the suite writes the source to a file, its
tree image with request `I` of the parse filter, and runs the group
filter on the image with request `G`. The groups come first, as the
specification orders them: only a unit whose groups the filter accepts
goes on to the checker, with request `C`, and only a scenario that the
checker accepts runs in the evaluator, with request `R`.

- The group filter must accept exactly when the case names `groups`, and
  then name those groups, as in `inductive nat total even,odd`.
- The last verdict must be the case's. A recovered tree, a missing
  feature and an exhausted limit never pass as a rejection.
- Any verdict but accept must name the case's rule, feature or limit,
  and its offset must fall on the case's line, at the case's text.
- An accepted scenario must run and print the case's report.

The replay never chooses a source or an answer by id. It stops at the
first difference and names the case, the filter's line and what differs:

```text
TYP.REC.003 recursion_negative: rejected positivity@142: names another rule
```

It also requires each serial from TYP.REC.001 to the count once, each
legacy id once, and each neighbor to be a scenario. A pending case has
no source, so nothing runs for it. The checker reads declared sums of at
most one parameter. It reads payloads with labels and patterns for them, but no
payload of which a part names an earlier label. The [guard cases](../../../lyren/.x/tests/types/recursion/guards.lyr)
observe one head of a stream produced by a single function and by two
mutually recursive functions. Only `recursion_prefix` still needs paths
and conversion.

After the cases the suite writes a function of 511 locals, each of which
reads the input behind all the others. The group filter must accept it, and
with one local more it must end with `limit bindings`.

Four more functions each bind 255 pairs of locals, `v09973` and `v37200`,
whose values read the input `v00096`. All three names share a
[bucket](../../../lyren/elaborate/limits.md#local-names). A nested block
shadows the input with a boolean at binding 512. The match reads the
boolean and its arms need the three integers back. Both the group filter
and the checker must accept the unit. A caller before `run0` keeps its
input below the scope floor on first use. Without a [second
reading](../../../lyren/elaborate/limits.md#a-second-reading) this gave
`limit bindings@13375` at the inner binding of `v00096`.

When `f` first calls `g`, the checker still has the input `p1210` of `f`
on the stack. The input of `g`, `p8434`, shares its bucket.
The reference to `p1210` in `g` must give `rejected scope@81`.

The dense unit has 256 callers, each using the same 32 leaves. The next
reference, number 8,193, is a call from `last` to itself. With `/ diverge`
the filter must name the group `diverge last` and the checker must accept.
Without that row the filter must report `rejected termination@74150`.
This checks that the [reference table](../../../lyren/elaborate/recursion.md)
keeps the edge beyond the old limit.

Two functions calling one another with the same input give a loop in each
direction. The first loop starts at the second call. The group filter
must print `rejected termination@86`.

The suite then writes 32 rings of ten functions and a last ring of eleven.
Each function calls the next with its one input unchanged. The ones of the
last ring ask to be total and all others have `diverge`. Each ten-member
ring fits the [closure budget](../../../lyren/elaborate/recursion.md)
with 100 graphs and 57,471 steps including the first idempotent loop check.
Only the last ring exceeds the budget, at `f320`. The filter must print
`limit calls@18984`. It accepts the same unit where the last ring has
`diverge` as well, since that ring asks for nothing.

Three further units check graph composition, each with such a twin.

- With two inputs passed unchanged, 96 rings of ten fit. Each ring has
  100 graphs and 5,050 meetings. Only 1,010 ordered compositions
  have matching endpoints, including both orders for each self-call.
  The last ring of eleven reaches `limit calls@75624` at `f960`.
- With three inputs passed unchanged a ring of nine fits. A ring of ten
  starting at `f9` must reach `limit calls@850` since each composition
  costs nine entries, even with just three known relations.
- Forty rings of eight pass `y z w x` for `x y z w`. Eight rotations
  restore the inputs, so each pair of functions has one graph. A last
  ring of nine keeps a rotation after one lap and its powers give several
  graphs for each pair. The filter must reach `limit calls@37224` at
  `f320`.

In a separate function of four inputs one call
shrinks the fourth and the other loops forever on zero. Their graphs
differ only in the fourth row. Rejection must point at the second call.

## Controls

Each of these changes made the replay fail.

- Checking no domain in a function type: row negative is accepted.
- Giving `ref` a summary: case covariant is accepted.
- Taking `future` out of the prelude heads that keep their parameter:
  case future_held is `rejected positivity at tree`.
- Reading a binary sum, or the effects after a result, as an opaque
  type: case either_positive, or effect_codomain, is `rejected
  positivity at tree`.
- Counting an implicit input as an argument: case implicit_input becomes
  `accepted inductive nat diverge drain`.
- Each of these fails exactly one case, which every other fixture
  survives: giving a name in parentheses no size
  (parenthesized_argument), reading the result one arrow before the
  saturated one (two_input_diverge), keeping a result's effects when
  asking whether it is a stream (logged_stream), accepting an alias that
  unfolds into itself (endless_alias) and forgetting that `mut` names a
  type (alias_mut).
- Checking every parameter of a summary at the first one's position:
  case second_parameter becomes `accepted inductive tree`.
- Declaring a constructor without the check for a name already declared:
  case shared_constructor becomes `accepted inductive tree inductive
  bush`.
- Giving the inputs of every clause list a size, a local function's
  among them: case lambda_input becomes `accepted inductive nat total
  f`, though it never ends.
- Checking the payloads of a family over a value as if its parameter
  were a type: case value_family becomes `accepted inductive nat
  inductive vec`, which names another rule.
- Reading a labeled part of a payload as no type, as the filter did:
  case labeled_payload is `rejected positivity at tree`; reading every
  labeled part as positive accepts labeled_negative.
- Asking only a group's first member whether it requests a total
  signature: case diverge_first becomes `accepted diverge g,f`, and the
  checker then rejects `f` for `effect`, which names another rule.
- Letting a summary pass a parameter under `lazy`, as the filter did:
  case lazy_summary becomes `accepted inductive tree total depth`,
  though a tree may go on forever, and lazy_list `accepted coinductive
  llist inductive rose`.
- Not unfolding a member alias: row alias is accepted.
- Counting an equal input as shrinking: row same becomes `accepted total
  same; rejected effect` and case level fails.
- Ignoring members that escape: row escape becomes `accepted total run;
  rejected effect` and case known_caller names another rule.
- Letting payloads of coinductive sums shrink: case stream_tail is
  accepted.
- Checking a summary without a level of depth: case deep_summaries is
  accepted.
- Checking no field of a record: case record_negative becomes `accepted
  inductive node`, and so do record_initializer and record_mutual.
- Checking no representation of a nominal type: case nominal_negative
  becomes `accepted inductive knot`.
- Reading no type that an initializer states, as the filter did: case
  record_stated is `rejected positivity at link`.
- Checking no initializer without a stated type: case record_lambda
  becomes `accepted inductive link`.
- Delaying every field of a coinductive constructor: case strict_field
  becomes `accepted coinductive stream productive ones`.
- Letting a constructor delay outside the place returned: case
  passed_stream becomes `accepted coinductive stream productive ones`.
- Finding constructors without the locals in scope: case shadowed_cons
  becomes `accepted coinductive stream productive ones`.
- Admitting unguarded loops that shrink, as termination does: case
  descending_skip becomes `accepted inductive nat coinductive stream
  productive count`.
- Leaving groups of values alone undecided: cases value_cycle and
  value_pair are accepted. Checking groups with stream values for
  termination: case stream_helper is `rejected termination at ones`.
- With only four rows, fifth_input was `unsupported recursion at skip`.
  With eight, ninth_rotated and ninth_mutual still need the ninth row.
  Omitting it is harmless for ninth_unchanged, which must be rejected.
- Checking the diagonal of every loop, idempotent or not: case
  swapped_descent is `rejected termination at f`, while every other
  fixture passes.
- Closing no graphs: case level fails first, and case swapped_same
  becomes `accepted inductive nat total f`.
- Giving the parts of a product subject no size, as the filter did: case
  product_subject is `rejected termination at f`.
- Giving every part of a product pattern the size of the subject's first
  part: case product_second becomes `accepted inductive nat total f`.
- Binding a `let`'s pattern without the parts of its value, as the filter
  did: case let_parts is `rejected termination at f`.
- Counting the name of a value in a delayed place as an edge: case
  cyclic_stream becomes `rejected productivity at ones`.
- Recording a use that consumes a member's stream as an unguarded edge:
  case consumed_tail is accepted, and so are matched_stream and
  consumed_value.
- Accepting any head of a stated result: case foreign_result is
  accepted.
- Not reading a stated result's arguments as references: case
  hidden_index is no group, which names another rule.
- Reading those arguments while a parameter's summary is checked: case
  grouped_result is rejected.
- Binding a clause's inputs without reading their constructors, as the
  filter did: case clause_descent is rejected.
- Reading the name of a typed input as a constructor: case shadowed_cons
  is accepted.
- Reading a family split on its indices as a function: case split_family
  becomes `accepted inductive nat diverge ilist; unsupported
  expression`, which names another rule.
- Reading an effect's name as a use, as the filter did: case effect_name
  is `rejected termination at log`, and public_effect_name `rejected
  scope at log`. Skipping what an effect carries too: case effect_payload
  is no group, and effect_payload_scope is accepted. Reading every slash
  as one before effects: cases divisor_loop and lazy_divisor_loop are no
  group.
- Leaving an effect's name to the unit after the references are read: case
  domain_effect_name is `rejected positivity at log`, and
  delayed_effect_name `rejected termination at size`. Leaving the region
  of a loan to it: case effect_region is `accepted total r`, and
  public_region `rejected scope at r`.
- Checking no type that a failure carries: cases negative_payload and
  opaque_payload are `accepted inductive knot`.
- Looking for a sum in the first clause only: case split_later becomes
  `accepted inductive nat total bad; unsupported expression`, which
  names another rule.
- Walking through all the locals for each name, as the filters did: from
  400 locals on the group filter runs out of native fuel without a
  verdict, `recursion-groups exit 1`.
- Keeping a chain of all bindings in each of 256 buckets exhausted
  native fuel on the four functions on Apple silicon. Forgetting the
  binding that a newer one hides gave `rejected scope@13402` on that
  unit, and losing the other spellings of a bucket `rejected scope@86`.
  Ignoring the scope floor or taking the first row of a bucket for every
  spelling accepted the hidden input in `g`.
- Searching all prior graphs linearly ran out of native fuel before the
  last ring on Apple silicon. Charging a full scan even for a match gave
  `limit calls@4`. Charging no comparisons let all 33 rings pass.
- Comparing only the first three rows of each graph accepts the loop on
  zero as total.
- Computing every path through the middle ran out of native fuel before
  the last ring of rotations on Apple silicon. Charging only the rows
  accepts both rings of three-input functions. Following the output row
  directly in the first graph rejects swapped_descent.
- Reversing the order on a tie moves the two-function rejection to byte
  40. Scanning both orders of every pair ran out of native fuel before
  the ring at `f960` on Apple silicon. Dropping the meeting charges lets
  the ten-member ring of three-input functions pass.

## Run one program

Run the [packed filters](../../../lyren/elaborate/README.md#run-the-filters-by-hand)
on one case. Its source is the content of `source := raw """`, without the
four spaces of indentation that the shard adds to each line, here in
`runtime.lyr`.

```bash
t=$(dirname "$(cat .work/boot-path)")/workspace-tools
printf I | cat - runtime.lyr | "$t/lsp_parse" > image
printf G | cat - image | "$t/next_groups"
printf C | cat - image | "$t/lsp_check" > checked
printf C | cat - checked image | "$t/lsp_settle"
printf R | cat - image | "$t/next_run" | "$t/next_observe"
```

The joined [group filter](../../../lyren/elaborate/recursion.md) must stay
within the 2,883,583 input bytes and 585,982 tokens of the wide compiler. After
a change to any of its files, the shared ones included, that exceeds them, the
suite stops at `recursion tools exit 1`.

On darwin-01 a replica of the suite's harness, whose `build` links
Mach-O objects with the system linker, ran the whole suite in about 12 s,
including five compilations and 211 sources at that revision, against 12 to 15 s for the
comparator that it replaced.
