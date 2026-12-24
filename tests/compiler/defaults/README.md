# Construction scenario replay

Suite 39 checks the [construction scenarios](../../../lyren/.x/tests/defaults.jsonl)
with the [next-dialect checker](../../../lyren/elaborate/) and runs them
in the [reference evaluator](../../../lyren/interpret/), in the shape of
the [guard replay](../guards/README.md). [replay.lyr](replay.lyr) builds the
parse filter, the checker's two filters and the evaluator's two. All
but the first load the parse filter's tree image instead of parsing. For every
[scenario program](../../../lyren/.x/tests/defaults/) and every
[adjacent program](cases/) it writes the image with request `I` and runs
the checker on it with request `C`. For each accepted scenario program,
request `E` of the settling filter then writes the resolutions of its `default`
calls, and the evaluator runs the image with them with request `L`. A
separate comparator,
the parser with the shared row reading of [rows.lyr](../guards/rows.lyr)
and [check.lyr](check.lyr), reads those verdicts and runs, the rows, the
adjacent [cases.jsonl](cases.jsonl) and the programs. Its listing must
match [rows.txt](rows.txt). The [pinned programs](#pinned-cases) are
listed the same way and must match [pins.txt](pins.txt).

The replay never chooses a program or an answer by id. For each row it
reads `expect`, finds the program whose first line names that id and
lists the verdict.

- The verdict's word must equal the status. A recovered tree, a missing
  feature and an exhausted limit never pass as a rejection.
- An accepted scenario row must also complete its run. The listing shows
  the run whole, as in `direct accepted entries 0 body - drops end value
  retry_count 3`: `main` returned a `retry_count` that holds 3, and it was
  dropped once after `main` ended. A run that logged lists its entries
  after `logs`, as row order's `logs a,c,b,d`.
- A scenario row states its observation in words, which the replay does
  not parse. The listing keeps the rule of each verdict and each run, so
  rows.txt pins them, and each rejected row has an accepted neighbor below
  that differs in one place.
- An adjacent case names the rule of its rejection in `rule` and the
  missing feature of an unsupported program in `feature`. Adjacent cases
  are only checked.
- A row without a program is listed as pending, and a program without
  a row fails the replay.

## Adjacent cases

| Case | Next to | Shows |
| --- | --- | --- |
| [config_value](cases/config_value.lyr) | order | Forward a bound record by position. |
| [config_inline](cases/config_inline.lyr) | order | Pass the same constructor directly. |
| [ordered](cases/ordered.lyr) | order | Same-name fields require explicit labels. |
| [reversed](cases/reversed.lyr) | order | Swapping two u32 fields fails. |
| [bare_names](cases/bare_names.lyr) | order | Positional names cannot fill labeled fields. |
| [compact](cases/compact.lyr) | direct | Both constructor clauses work on one line. |
| [edge](cases/edge.lyr) | range | 255 still fits the u8 constructor. |
| [byte](cases/byte.lyr) | scalar | `u8 256` is rejected as a type. |
| [kept](cases/kept.lyr) | apply_scalar | The u8 value itself can be used. |
| [representation](cases/representation.lyr) | plain | A plain `new u8` still takes a u8. |
| [unit_entry](cases/unit_entry.lyr) | bypass | A unit-only type still takes `()`. |
| [distinct](cases/distinct.lyr) | duplicate | A unit entry and a bool entry coexist. |
| [identity](cases/identity.lyr) | alias | Another `new u8` with the same clauses is another type. |
| [twin](cases/twin.lyr) | literal | A bare numeral cannot choose between u8 and u32 inputs. |
| [marked](cases/marked.lyr) | literal | `u8 7` names its type and selects the u8 input. |
| [body](cases/body.lyr) | direct | A constructor body of 300 does not fit u8. |
| [widen](cases/widen.lyr) | scalar | The u8 that `u8 3` gives is not returned as a u32. |
| [unimported](cases/unimported.lyr) | generic | Without its import `default` is an unknown name. |
| [no_entry](cases/no_entry.lyr) | generic | A plain `new u8` has no unit entry, so no default. |
| [no_zero](cases/no_zero.lyr) | unknown | `u32` has no implicit zero. |
| [optional](cases/optional.lyr) | generic | `some (default ())` at `option retry_count` resolves after the call. |
| [through_alias](cases/through_alias.lyr) | generic | An alias leads `default ()` to the same unit entry. |
| [argument](cases/argument.lyr) | generic | `default 5` is rejected, since default takes unit. |
| [generalized](cases/generalized.lyr) | unknown | A function that leaves the target open needs generalization: unsupported. |
| [logged_entry](cases/logged_entry.lyr) | effects | A result annotation fixes the target before the body, so the call resolves where it stands and the entry's log falls within `main`'s `/ log`. |
| [logged_signature](cases/logged_signature.lyr) | effects | The signature of `main` fixes the target before the body too, and its `/ log` admits the entry's log. |
| [logged_later](cases/logged_later.lyr) | effects | A logging entry whose target only a later argument fixes, after the call: unsupported. |
| [other_path](cases/other_path.lyr) | generic | The unit has no module `env.std.random`: an unsupported import. |
| [awaited](cases/awaited.lyr) | generic | A value read with `.await` is checked, not imported: a top-level await is an effect. |
| [calm](cases/calm.lyr) | guard | A pure unit entry may run in a guard. |
| [reused](cases/reused.lyr) | owned | One default value passed twice is a second use of a moved value. |
| [logged_argument](cases/logged_argument.lyr) | effects | An argument fixes the target at the call, so the entry's log belongs to `main`. |
| [silent_bound](cases/silent_bound.lyr) | effects | A bound without `log` rejects that log. |
| [filled](cases/filled.lyr) | missing | `coord ()` with an initializer for every field. |
| [supplied](cases/supplied.lyr) | missing | Giving the required field explicitly. |
| [earlier](cases/earlier.lyr) | cycle | An initializer reads the field before it. |
| [unknown_label](cases/unknown_label.lyr) | missing | A label the record does not declare. |
| [twice_given](cases/twice_given.lyr) | missing | One field given twice. |
| [wrong_field](cases/wrong_field.lyr) | missing | A `bool` for a `u32` field. |
| [self_read](cases/self_read.lyr) | cycle | An initializer that reads its own field. |
| [untyped_field](cases/untyped_field.lyr) | cycle | Fields whose initializers give their types. |
| [moved_field](cases/moved_field.lyr) | cycle | An initializer that moves an earlier `handle` field away. |
| [suppressed](cases/suppressed.lyr) | override | An explicit field skips its logging initializer under `/ fail`. |
| [initialized](cases/initialized.lyr) | override | An omitted field runs it, so `/ fail` rejects the log. |
| [rolled](cases/rolled.lyr) | override | An omitted seed runs the random initializer, outside `/ log`. |
| [record_required](cases/record_required.lyr) | derive | A record with a required field has no default. |
| [record_logged](cases/record_logged.lyr) | derive | A default record's logging initializer runs at the call, outside `/ fail`. |
| [record_target](cases/record_target.lyr) | derive | A record whose fields all have initializers is a default target. |

## Pinned cases

cases.jsonl takes no new rows, since new test data stays out of JSONL.
A pinned program in [pins/](pins/) has no expect field. Its line in
pins.txt states the whole observation instead: the checker's verdict
with its offset and, once the checker accepts the program, the
evaluator's run, as a scenario row shows it.

| Pin | Next to | Shows |
| --- | --- | --- |
| [concealed](pins/concealed.lyr) | effects | A signature without `log` cannot hide the log of a constructor clause that the body runs, an effect error at the signature. |
| [admitted](pins/admitted.lyr) | effects | The same body under `/ log` is accepted, and the run logs `made` once. |
| [widened](pins/widened.lyr) | effects | A signature may name `log` over a pure body, and nothing logs. |
| [self_looped](pins/self_looped.lyr) | self | A function that comes before the type takes the default of an entry that calls it, a circular derivation: unsupported, never accepted. |
| [diverged](pins/diverged.lyr) | self | An entry that runs a recursion whose check has ended still gives a default, which runs. |
| [self_other](pins/self_other.lyr) | self | The same program with the alias of another type. |
| [self_direct](pins/self_direct.lyr) | self | The entry takes its own default without an alias or a function between. |
| [self_optional](pins/self_optional.lyr) | self | Only an `option` around the call fixes its target. |
| [self_guard](pins/self_guard.lyr) | self | The guard of the entry takes it. |
| [self_named](pins/self_named.lyr) | self | A function that the entry uses can name the type. |
| [self_clause](pins/self_clause.lyr) | self | Another clause takes the default: unsupported, never rejected. |
| [self_built](pins/self_built.lyr) | self | The entry constructs its own type: unsupported. |
| [self_mutual](pins/self_mutual.lyr) | self | Two entries take each other's default: unsupported. |
| [self_mention](pins/self_mention.lyr) | self | The entry only names a type whose own entry takes the default: unsupported, never rejected. |
| [self_field](pins/self_field.lyr) | self | The default stands in an initializer that the entry leaves out: unsupported, never rejected. |

## Controls

Each of these changes made the comparison fail.

- Expecting `rejected` for case edge: `verdict: differs from the status`.
- Expecting rule `ownership` for case byte: `verdict: names another rule`.
- The checker from before constructor clauses: row direct is
  `unsupported type`, rows scalar and plain are `rejected scope` at
  `u8`, and row range is `unsupported type`.
- A run of row direct that stops at `unsupported 4@0`: `run: did not
  complete`.
- The evaluator from before constructor clauses: row direct reports
  `value other` and row scalar `unsupported 1@63`.
- The checker from before the generic default: rows generic and unknown
  are `unsupported expression` at the import, `verdict: differs from the
  status`.
- Row generic run without its resolutions stops at `unsupported 1@238`,
  the name `default`: `run: did not complete`.
- Expecting feature `import` for case generalized: `verdict: names
  another rule`.
- The checker that resolves every default call at the end of its
  declaration: row guard is `unsupported effects`, `verdict: differs from
  the status`.
- The checker from before records: rows missing and cycle are
  `unsupported expression` at the record, `verdict: differs from the
  status`.
- The evaluator from before records: row depend stops at
  `unsupported 1@73`, `run: did not complete`. Row order run with
  request `R` lacks `logs a,c,b,d` and differs from rows.txt.
- The checker whose default needs a unit entry: row derive is
  `rejected type`, `verdict: differs from the status`.
- The checker whose selected constructor clause adds no effects to the
  call: every row and case still passes, while pin concealed is accepted
  and its run logs `made`, so the listing differs from pins.txt.
- The checker without the recursion test of a default call: pin
  self_looped is `accepted`, and its run stops at `limit 7@305`.
- The one that leaves every default unsupported whose entry may diverge,
  and the one that never lowers the count of recursive uses when a check
  ends: pin diverged is `unsupported recursion@479`.
- The checker that never rejects a default taken while the clauses of its
  type are checked: row self and pins self_direct, self_optional and
  self_guard are `unsupported recursion`.
- The checker that resolves such a call only at the end of the type's
  declaration: pin self_optional is accepted.
- The one that always rejects it: pins self_clause, self_mutual,
  self_mention and self_field are `rejected type`. Keeping the clause
  while a record's initializers are checked rejects self_field alone.

## Run on Apple silicon

Take the parse filter, the checker and the evaluator from the
[last boot](../../../lyren/elaborate/README.md#run-the-filters-by-hand) and
build the comparator below like any C0 unit after trimming it. Write each
program's image with request `I` of the parse filter, run the checker's
filters on it with request `C` and prefix each verdict with the program's
id. For an accepted scenario program, write its resolutions with request
`E` of the settling filter, run the evaluator's run filter on request
`L`, the same image and the resolutions, and put the line that its
observer prints of the run after `accepted`.
The comparator reads those lines, `defaults.jsonl`, `cases.jsonl` and
the programs, in the order of `default_rows` and `default_cases` in
replay.lyr. List the pinned programs of `default_pins` the same way, each
accepted one with its run, and compare those lines with pins.txt.

```text
cat lyren/syntax/{arena,tokens,lexer,names,blocks,kinds}.lyr \
  lyren/syntax/{expressions,groups,clauses}.lyr \
  lyren/elaborate/{words,print}.lyr tests/compiler/guards/rows.lyr \
  tests/compiler/defaults/check.lyr > compare.lyr
```

The trimmed comparator takes about 69,000 bytes.
