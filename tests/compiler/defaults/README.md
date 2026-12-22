# Construction scenario replay

Suite 39 checks the [construction scenarios](../../../lyren/.x/tests/defaults.jsonl)
with the [next-dialect checker](../../../lyren/elaborate/), in the shape
of the [guard replay](../guards/README.md). [replay.lr](replay.lr) builds
the parse filter and the checker's filter, which loads the parse
filter's tree image instead of parsing. For every
[scenario program](../../../lyren/.x/tests/defaults/) and every
[adjacent program](cases/) it writes the image with request `I` and
runs the checker on it with request `C`. A separate comparator, the
parser with the
shared row reading of [rows.lr](../guards/rows.lr) and
[check.lr](check.lr), reads those verdicts, the rows, the adjacent
[cases.jsonl](cases.jsonl) and the programs. Its listing must match
[rows.txt](rows.txt).

The replay never chooses a program or an answer by id. For each row it
reads `expect`, finds the program whose first line names that id and
lists the verdict.

- The verdict's word must equal the status. A recovered tree, a missing
  feature and an exhausted limit never pass as a rejection.
- A scenario row states an observation in words, which the replay does
  not compare. The listing keeps the rule of each verdict, so rows.txt
  pins it, and each rejected row has an accepted neighbor below that
  differs in one place.
- An adjacent case names the rule of its rejection in `rule`.
- A row without a program is listed as pending, and a program without
  a row fails the replay.

## Adjacent cases

| Case | Next to | Shows |
| --- | --- | --- |
| [edge](cases/edge.lr) | range | 255 still fits the u8 constructor. |
| [byte](cases/byte.lr) | scalar | `u8 256` is rejected as a type. |
| [kept](cases/kept.lr) | apply_scalar | The u8 value itself can be used. |
| [representation](cases/representation.lr) | plain | A plain `new u8` still takes a u8. |
| [unit_entry](cases/unit_entry.lr) | bypass | A unit-only type still takes `()`. |
| [distinct](cases/distinct.lr) | duplicate | A unit entry and a bool entry coexist. |
| [identity](cases/identity.lr) | alias | Another `new u8` with the same clauses is another type. |
| [twin](cases/twin.lr) | literal | A bare numeral cannot choose between u8 and u32 inputs. |
| [marked](cases/marked.lr) | literal | `u8 7` names its type and selects the u8 input. |
| [body](cases/body.lr) | direct | A constructor body of 300 does not fit u8. |

## Controls

Each of these changes made the comparison fail.

- Expecting `rejected` for case edge: `verdict: differs from the status`.
- Expecting rule `ownership` for case byte: `verdict: names another rule`.
- The checker from before constructor clauses: row direct is
  `unsupported type`, rows scalar and plain are `rejected scope` at
  `u8`, and row range is `unsupported type`.

## Run on Apple silicon

Build the units like any C0 unit after trimming them. Write each
program's image with request `I` of the parse filter, run the checker's
filter on it with request `C` and prefix each verdict with the program's
id. The comparator reads those lines, `defaults.jsonl`, `cases.jsonl`
and the programs, in the order of `default_rows` and `default_cases` in
replay.lr.

```text
cat lyren/syntax/{arena,lexer,expressions,groups,clauses}.lr \
  lyren/elaborate/parse.lr > parse.lr
cat lyren/syntax/arena.lr lyren/elaborate/{tree,words,print,arena}.lr \
  lyren/elaborate/{types,scope,effects,expressions,guards,declarations}.lr \
  lyren/elaborate/{report,main}.lr > filter.lr
cat lyren/syntax/{arena,lexer,expressions,groups,clauses}.lr \
  lyren/elaborate/{words,print}.lr tests/compiler/guards/rows.lr \
  tests/compiler/defaults/check.lr > compare.lr
```

Trim each unit with `bind_input.lr`, compile it with C0, lower it and
link it. On darwin-01 the trimmed filter takes 56,588 bytes, the parse
filter 39,555 and the comparator 49,058.
