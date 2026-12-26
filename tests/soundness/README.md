# Attacks on the soundness of Lyren

Each program here tries to get something wrong past a checker, mostly in a way that
once worked in another language. Suite 70 runs all of them in the job `native`.

## The promise

1. What the [dependent checker](../../lyren/compiler/dependent/README.md) or
   [Tono](../../tono/README.md) accepts is a proof. No closed term has the empty type,
   under the assumptions of the
   [trusted base](../../lyren/compiler/dependent/trusted.md).
2. A program that the [next-dialect checker](../../lyren/elaborate/README.md) accepts
   never gets stuck. It uses no value after its move, frees nothing twice, leaks no
   owner, reads nothing outside of its storage, divides by zero only with a declared
   failure, keeps its refinements and has no effect that its type does not name.
3. The [evaluator](../../lyren/interpret/README.md), the
   [generator](../../lyren/generate/README.md) and Coda give one answer.
4. A function of [lyren/std](../../lyren/std/README.md) keeps its contract for every
   input, also for one that somebody made to break it.

In doubt a stage says `unsupported`. It never says `accepted`.

## An attack

One program is one file, `AREA/NAME.lyr`. The areas are `kernel`, `types`, `ownership`,
`effects`, `numbers`, `code` and `library`. The first comments say what it is about:

```lyren
// attack: an owner that is given away twice
// source: rust-lang/rust#25860
// expect: rejected ownership
let one := new u32
```

| Key | Value |
| --- | --- |
| `attack` | The mechanism in one line |
| `source` | The bugs of other systems that it comes from, or `own` |
| `expect` | What has to become of the program, see below |
| `with` | For a program that imports modules: their files, from the root of the repository, in the order in which `lyr exec` takes them. There can be several such lines |

Other comments can stand between and behind them.

| Expectation | The program passes if |
| --- | --- |
| `refused` | a checker rejects it or does not support it |
| `rejected RULE`, `unsupported FEATURE`, `limit NAME` | the verdict has these words, as in `rejected ownership`. For the dependent checker the rule is its code, as in `rejected E58` |
| `value V` | it is accepted, the evaluator gives V, and if the generator takes it, the native program gives V, too |
| `failed V` | the same for a run that ends with the failure V, as `failed zero_divisor` |
| `accepted` | the dependent checker accepts it. Only the area `kernel` has this one |

The programs `reorders_*` hold characters that turn a line around. An editor may show
them in another order than their bytes have, and `lyr fmt` refuses them.

Next to each attack stands its twin, a program as near to it as possible that has to
work. It shows that the refusal comes from the rule and not from a feature that is
missing. If one file has the name `moved_twice`, call the other one `moved_once` and
say in its first line whose twin it is.

`refused` does not take every refusal. A text that does not parse, a name that nothing
declares and a limit say nothing about an attack: `unsupported tree`, `rejected scope`,
`limit`, and E30, E31, E32, E39 and E65 of the dependent checker. If one of them is
meant, write it out, as `rejected scope`.

The area `kernel` goes to the dependent checker. All others go through the filters
`groups` and `check` of the next dialect. An attack on a library of S0 is a case for the
suite of its package instead.

## Run them

One attack, with the message that a user sees:

```text
$ lyr check tests/soundness/ownership/moved_twice.lyr
$ lyr exec tests/soundness/ownership/moved_once.lyr
$ lyr exec --native tests/soundness/ownership/moved_once.lyr
$ lyr check --dependent tests/soundness/kernel/universe_in_itself.lyr
```

The [suite](../compiler/soundness/replay.lyr) looks for the files itself, so a new one
needs no entry in a list. A file at any other place below this directory fails, except
for a `README.md` and the pages of `sources/`. Run it as the other
[native suites](../compiler/native/README.md), with `--only 70`.

## Read a failure

The suite goes through all programs and then names each one that is wrong:

```text
tests/soundness/types/variance.lyr: HOLE: it is accepted. The evaluator says ...
```

| Message | Meaning |
| --- | --- |
| `HOLE: it is accepted` | An attack came through. The promise is broken. Never change the expectation to make this go away |
| `the checker says ...` | A twin is refused, or an attack for another rule than the one in its head. A stricter checker can do this. Look whether it is right, then change the head or the program |
| `it is refused, but not for the attack` | The program has a slip, so it shows nothing |
| `the evaluator says ...`, `the native program says ...` | The run has another end. `invalid N@I` means that a rule was broken at run time, and so does a `fault` |
| `C0 refuses the generated program` | The generator wrote a program that does not compile |

Then come the counts:

```text
ownership: 1 refused by a rule, 0 as unsupported, 2 run natively, ...
only unsupported: tests/soundness/...
not native yet: tests/soundness/...
```

An attack that is only `unsupported` waits for a feature. When the feature comes, it
has to be refused by a rule, and this is the first place to look. A twin that is not
native yet has no program from the generator, so only the evaluator has run it.

## The other corpora

The suites of the [evaluator](../compiler/execution/README.md), of the
[judgments](../compiler/judgments/README.md) and others know what each of their
programs has to give, but ask the evaluator alone. One of them had a constructor whose
clauses never ran natively, and nobody saw it. So the suite then goes through these
corpora, which [corpora.lyr](../compiler/soundness/corpora.lyr) lists. If the evaluator
ends with a value or a failure, the native program has to log the same and end alike.
The last line counts them:

```text
other corpora: 283 agree, 118 have no native run, 0 wrong
```

If the generator does not take a new program, name it in
[evaluated.txt](../compiler/soundness/evaluated.txt) with the reason, or the suite
fails with `the evaluator says ...; natively: unsupported ...`. Never put a program
there that runs and gives something else. `evaluated.txt is old, now: ...` fails
nothing: the generator can do more or says something else, so repair the line, or
delete it if the program runs natively now.

Suite 41 and the suite of [program](../compiler/program/README.md) run their own programs
natively. A text for which the evaluator has no room is `other` in its line. If a log is
`other`, only the ends are compared. In a value, any one piece may stand for it and the
rest has to be the same.

## Faults of the prover

An attack is worth most if a mistake in a checker lets it through. So small mistakes
went into the [prover](../../lyren/prove/README.md) and into what reads programs for
it, one at a time: two operands swapped, an arm with the answer of another one, a line
left out, a number off by one. There were 163 drawn ones and some more by hand. Ten
of them made it accept what is false, and changed the verdict of no program without
imports in `tests` and `lyren/.x/tests`:

| Mistake | Noticed by, in `numbers` |
| --- | --- |
| `a << k` is `a * a` | `index_times_power` |
| `a >> k` is `k >> k` | `index_halved` |
| `a ^ b` is `a << b` | `index_crossed` |
| `a ^ b` is at most `a + a`, or at most `b + b` | `index_crossed`, `index_crossed_high` |
| `8 % (n + 5)` is computed although only one side is known | `index_of_constant` |
| A signed number of 8 bits goes down to -256 | `refinement_wraps_below` |
| A predicate `a ∧ b` holds if `a` does | `refinement_first_half` |
| A claim `¬(a ∨ b)` holds if `¬a` does, or if `¬b` does | `claim_misses_one`, `claim_misses_other` |

If you change a rule of the prover, make it wrong on purpose once and run suite 70. If
that stays green, the attack that is missing belongs to your change.

## Refusals that no program meets

A line that refuses something is worth as much as the program that meets it. There are
886 calls of `reject_rule` and `unsupported` in `lyren/elaborate` and `lyren/prove`. If
each one gives its own number instead of the place, one run over all programs without
imports tells which of them speak. On 25 December 2026 those were 420. Most of the
others turn away a form that this stage does not know. These guard a promise, have an
attack now, and without them the checker accepts it:

| Refusal | Attack |
| --- | --- |
| `store_between` in [stores.lyr](../../lyren/elaborate/stores.lyr), where the loan is not known for certain | `result_kept_in_cell`, `result_kept_in_given_cell`, `result_kept_in_captured_cell` |
| `store_between`, with a loan and the storage of another function | `loan_kept_in_captured_cell` |
| `meet_stores`, with the call before the store | `function_stored_by_given_writer` |
| `check_written` in [updates.lyr](../../lyren/elaborate/updates.lyr) | `loan_written_behind_mut`, `option_keeps_box_of_arena` |
| `synth_linear` in [duties.lyr](../../lyren/elaborate/duties.lyr), for a box | `ticket_of_box` |
| `check_raised` in [raises.lyr](../../lyren/elaborate/raises.lyr) | `unnamed_failure_leaves_arena` |
| `handled_scope` in [effects.lyr](../../lyren/elaborate/effects.lyr), for a task | `task_left_by_attempt` |
| `raises_own` in [function_regions.lyr](../../lyren/elaborate/function_regions.lyr) | `letter_lends_dropped` and the others with `letter_lends` |
| `runs_caught` in [caught_loans.lyr](../../lyren/elaborate/caught_loans.lyr) | `error_text_of_function`, `error_text_of_future`, `error_text_of_made_function` |
| `keeps_kept` in [function_regions.lyr](../../lyren/elaborate/function_regions.lyr) | `partial_arms`, `partial_two`, `partial_field` |
| `hand_notes` in [loanless.lyr](../../lyren/elaborate/loanless.lyr), for a type that is copied, kept or sent | `copied_box`, `state_any_loan`, `own_entry_owner` and the others with these names |
| `letter_sent` in [sent.lyr](../../lyren/elaborate/sent.lyr), for a parameter whose note nobody sees | `own_entry_local`, `own_entry_polymorphic` |

A new refusal needs a program that meets it. Take the refusal out once. If no test
fails, the attack is missing.
