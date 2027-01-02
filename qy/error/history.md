# Rounds

Each round scores three messages per program: compiler, clear, and wrong. Program
counts: 18 in rounds 1–9, 28 in rounds 10–13, and 30 in rounds 14–16.
[Rounds 17 and 18](#rounds-17-and-18-30-december-2026) cover three review cases;
[Round 19](#round-19-30-december-2026) covers all 33;
[Round 20](#round-20-30-december-2026) compares those three before/after guard
diagnostics; [Round 21](#round-21-30-december-2026) tests a single bitwise-OR
diagnostic. [Rounds 22 and 23](#rounds-22-and-23-2-january-2027) cover a recursive
field. The rubric changed through round 4 and compiler messages since then. Six
judges give two independent scores per message. See
[README.md](README.md#read-the-report) and [early_rounds.md](early_rounds.md).

Agreement beyond chance (tune, then held):

| Round | cause | place | action | truth | words | focus | 2 apart |
| --- | --- | --- | --- | --- | --- | --- | ---: |
| 1 | 0.78, 0.91 | 0.84, 0.79 | 0.64, 0.64 | 0.94, 1.00 | 0.83, 0.88 | 0.89, 1.00 | 5 |
| 2 | 1.00, 0.91 | 0.71, 1.00 | 0.94, 1.00 | 0.94, 0.89 | 1.00, 1.00 | 0.66, 0.43 | 0 |
| 3 | 1.00, 1.00 | 0.85, 0.88 | 0.89, 1.00 | 1.00, 0.89 | 1.00, 1.00 | 1.00, 1.00 | 1 |
| 4 | 1.00, 1.00 | 0.84, 1.00 | 0.89, 1.00 | 1.00, 0.89 | 1.00, 1.00 | 1.00, - | 0 |
| 5 | 0.94, 0.78 | 1.00, 1.00 | 0.78, 0.83 | 0.94, 0.79 | 1.00, 0.91 | 1.00, -0.02 | 0 |
| 6 | 1.00, 1.00 | 0.90, 1.00 | 0.91, 1.00 | 0.94, 0.79 | 1.00, 1.00 | 1.00, -0.02 | 0 |
| 7 | 1.00, 1.00 | 0.82, 1.00 | 0.91, 0.91 | 0.93, 1.00 | 1.00, 1.00 | 1.00, -0.02 | 0 |
| 8 | 1.00, 1.00 | 0.82, 0.83 | 0.78, 0.91 | 1.00, 1.00 | 1.00, 1.00 | 1.00, -0.02 | 0 |
| 9 | 1.00, 0.88 | 0.90, 1.00 | 0.95, 1.00 | 0.93, 0.89 | 1.00, 1.00 | 1.00, -0.02 | 0 |
| 10 | 1.00, 1.00 | 0.91, 1.00 | 0.97, 1.00 | 0.96, 0.93 | 1.00, 1.00 | 1.00, -0.01 | 0 |
| 11 | 0.96, 1.00 | 0.71, 1.00 | 1.00, 0.94 | 0.96, 0.93 | 1.00, 0.92 | 1.00, 1.00 | 0 |
| 12 | 0.96, 1.00 | 1.00, 1.00 | 0.86, 0.94 | 0.96, 0.93 | 1.00, 1.00 | 0.85, -0.01 | 0 |
| 13 | 0.93, 1.00 | 0.87, 0.84 | 0.97, 1.00 | 0.89, 0.93 | 0.96, 0.92 | 1.00, -0.01 | 1 |
| 14 | 0.93, 1.00 | 0.87, 0.63 | 1.00, 1.00 | 0.96, 1.00 | 0.96, 1.00 | 1.00, -0.01 | 1 |
| 15 | 0.90, 0.92 | 0.88, 1.00 | 0.91, 1.00 | 0.93, 0.87 | 0.96, 0.92 | 1.00, 1.00 | 1 |
| 16 | 0.96, 0.92 | 0.85, 0.87 | 0.94, 0.94 | 0.89, 0.87 | 1.00, 1.00 | 1.00, 1.00 | 1 |
| 19 | 1.00, 1.00 | 0.88, 1.00 | 0.92, 1.00 | 0.97, 0.94 | 1.00, 1.00 | 1.00, - | 0 |

Mean score on tune cases (compiler, clear, wrong):

| Round | cause | place | action | truth | words | focus |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 0.75, 2.00, 0.04 | 1.25, 1.62, 0.91 | 0.29, 1.75, 0.66 | 1.50, 1.95, 0.00 | 0.70, 2.00, 2.00 | 1.41, 2.00, 1.00 |
| 2 | 0.83, 2.00, 0.00 | 1.70, 2.00, 1.00 | 0.16, 1.62, 0.00 | 1.50, 1.95, 0.00 | 0.16, 2.00, 2.00 | 1.66, 1.95, 1.41 |
| 3 | 0.83, 2.00, 0.00 | 1.54, 1.50, 1.20 | 0.20, 1.54, 0.00 | 1.50, 2.00, 0.00 | 0.08, 2.00, 0.00 | 1.66, 1.91, 2.00 |
| 4 | 0.83, 2.00, 0.00 | 1.83, 1.91, 1.50 | 0.20, 1.54, 0.00 | 1.41, 2.00, 0.00 | 0.08, 2.00, 0.00 | 1.66, 1.91, 2.00 |
| 5 | 1.79, 2.00, 0.00 | 1.91, 1.91, 1.41 | 1.20, 1.58, 0.00 | 1.75, 1.95, 0.00 | 1.08, 2.00, 0.00 | 2.00, 1.91, 2.00 |
| 6 | 2.00, 2.00, 0.00 | 2.00, 1.91, 1.45 | 1.54, 1.62, 0.00 | 1.95, 1.91, 0.00 | 2.00, 2.00, 0.00 | 2.00, 1.91, 2.00 |
| 7 | 2.00, 2.00, 0.00 | 1.95, 1.91, 1.45 | 1.54, 1.62, 0.00 | 1.95, 2.00, 0.00 | 2.00, 2.00, 0.00 | 2.00, 1.91, 2.00 |
| 8 | 2.00, 2.00, 0.00 | 1.95, 1.91, 1.45 | 1.54, 1.58, 0.00 | 2.00, 2.00, 0.00 | 2.00, 2.00, 0.00 | 2.00, 1.91, 2.00 |
| 9 | 2.00, 2.00, 0.00 | 1.95, 1.91, 1.50 | 1.66, 1.62, 0.00 | 1.95, 2.00, 0.00 | 2.00, 2.00, 0.00 | 2.00, 1.91, 2.00 |
| 10 | 1.57, 2.00, 0.00 | 2.00, 1.94, 1.65 | 1.28, 1.73, 0.00 | 1.63, 1.97, 0.00 | 1.68, 2.00, 0.00 | 1.78, 1.94, 2.00 |
| 11 | 1.55, 2.00, 0.00 | 1.94, 1.94, 1.63 | 1.15, 1.68, 0.00 | 1.60, 2.00, 0.00 | 1.68, 2.00, 0.00 | 1.78, 1.89, 2.00 |
| 12 | 1.55, 2.00, 0.00 | 1.89, 1.94, 1.68 | 1.23, 1.73, 0.00 | 1.60, 2.00, 0.00 | 1.68, 2.00, 0.00 | 1.78, 1.92, 2.00 |
| 13 | 1.73, 2.00, 0.00 | 1.94, 1.94, 1.57 | 1.50, 1.73, 0.00 | 1.76, 2.00, 0.00 | 1.84, 2.00, 0.00 | 2.00, 1.94, 2.00 |
| 14 | 1.75, 2.00, 0.00 | 1.95, 1.95, 1.60 | 1.35, 1.70, 0.00 | 1.85, 1.97, 0.00 | 1.85, 2.00, 0.00 | 2.00, 1.95, 2.00 |
| 15 | 1.82, 2.00, 0.00 | 1.90, 1.95, 1.60 | 1.42, 1.75, 0.00 | 1.80, 2.00, 0.00 | 1.95, 2.00, 0.00 | 2.00, 1.95, 2.00 |
| 16 | 1.92, 2.00, 0.00 | 1.95, 1.97, 1.62 | 1.52, 1.72, 0.00 | 1.87, 1.97, 0.00 | 2.00, 2.00, 0.00 | 2.00, 1.95, 2.00 |
| 19 | 2.00, 2.00, 0.00 | 1.93, 1.90, 1.65 | 1.59, 1.79, 0.00 | 1.72, 1.93, 0.00 | 2.00, 2.00, 0.00 | 1.90, 2.00, 2.00 |

Every clear message beat the wrong one in every case of every round.

## Programs from recorded sessions, 26 December 2026

Eight agents new to Lyren (four middle models, four small) wrote four
[small programs](prompts/write.md) each with [every compiler call](README.md#record-real-mistakes)
recorded. All 32 ran eventually; 78 of 140 calls failed:

| First message of failed call | Calls | Writers | In old 18 cases |
| --- | ---: | ---: | --- |
| `Not checked yet: unsupported` (`expression`, `type`, `region`, `binder`, `import`) | 25 | 7 | No |
| `Nothing shows that the calls of F end` | 14 | 6 | Yes (non-terminating recursion) |
| `Expected str, found string` (also nested) | 7 | 6 | No |
| `The body has an effect that its type does not name` (or several) | 7 | 4 | Only `log` (has advice) |
| Unparenthesized sum, match, or steps, or `(text := t)` | 8 | 5 | No |
| `This needs memory` | 3 | 2 | No |
| `Integers have no /` | 3 | 2 | Yes |
| Anything else | 11 | 5 | 3 (2 unknown names, 1 index) |

Writers rated `unsupported`, `The body has an effect that its type does not name`,
`Expected -> after the clause header`, and `Expected str, found string` least helpful.
Ten recorded mistakes became new cases (working writer programs with one mistake
restored); three were held by name digest before scoring: `compared_match`,
`unimported_type`, and `unseen_end`.

## Round 10, 26 December 2026

Added the 10 session cases; rubric and messages unchanged.

| Expected | Result |
| --- | --- |
| Compiler <= 16 on new cases, 22.6–23.6 on old | 13.8 and 23.3 |
| 5 worst: `untyped_input`, `compared_match`, `unimported_type`, `unlisted_effect`, `ungrouped_steps` | 4 matched; `ungrouped_sum` got 4, `unlisted_effect` got 20 |
| Clear > wrong on every new case | Met (23.9 vs 8.0) |
| New-case repairs (of 20): compiler <= 13, clear >= 18 | 16 and 20 |
| *Action* or *cause* may drop < 0.80 on `unsupported` | Neither did (min 0.97) |

The rubric held on programs up to 46 lines and unfamiliar diagnostics. Both
`compared_match` repairs failed (`unsupported expression`). All `ungrouped_sum` repairs
worked even without a message. On `ungrouped_steps` and `ungrouped_sum`, the wrong
message outscored the compiler (via *place* and *focus*) despite worse repairs.

## Round 11, 26 December 2026

Replaced two `unsupported` diagnostics:
- `compared_match`: `Not checked yet: unsupported expression` -> `This = is a condition
  for a guard and gives no bool. Write decide_bool (first = last)` (equality is a
  proposition, not a `bool`).
- `unimported_type`: `Not checked yet: unsupported type` -> `Nothing here has the name
  list. Import it with let env.std.list.(list)`.

| Expected (compiler messages) | Result |
| --- | --- |
| `compared_match` and `unimported_type` >= 22 | 24 (was 10) and 20 (was 8) |
| Other 26 mean within 1.0, max move <= 4 | 20.3 vs 20.7; max move 3 |
| New cases >= 16, old 22.6–23.6 | Missed: 15.8; old 23.0 |
| Both repairs of each work | Met (`compared_match` was 0/2) |
| >= 18/20 new-case repairs work | Missed: 16 (+2 detours; 2 fails on `ungrouped_steps`) |

`unimported_type` lost *truth* points because the file imports module `list`
(`let env.std.list`), making `Nothing here has the name list` false. *Place* dipped to
0.71 on tune (returning to 1.00 in round 12): two of four splits came from effect
diagnostics pointing at `:` before the type.

## Round 12, 26 December 2026

Changed only the module-name-only diagnostic:
`main.lyr:7:43  error[N30] Here list names the module alone. Import the list in it with let env.std.list.(list)`

Expected vs result: `unimported_type` >= 22 with 4/4 *truth* -> 24; other 27 mean within
1.0 and max move <= 4 -> 20.5 vs 20.4 (max move 1); both `unimported_type` repairs ->
worked. Only the packet with the changed message ran repairers (twice); one clear-message
repair of `untyped_input` failed (creating a total/repair contradiction).

New-case repairs (of 20), R10 -> R11: none 7 -> 5; wrong 3 -> 1 (+1 detour); compiler
16 (+1 detour) -> 16 (+2 detours); clear 20 -> 20. Compiler means reached 16.3 (new)
and 23.1 (old) vs clear 23.8 and 22.9. Next worst: `ungrouped_steps` (4),
`ungrouped_sum` (4), `untyped_input` (10), `unlisted_effect` (17, omits missing effect),
`outer_clause` (17).

## Round 13, 26 December 2026

Parser now [reads on](../../lyren/syntax/ungrouped.md) as if parentheses were present,
replacing multi-finding cascades (2 and 4 findings) on the two worst cases:

```text
main.lyr:20:23  error[N14] A ; separates steps only in parentheses. Here the line break does, so remove the ;
main.lyr:2:12  error[N18] The constructors of a type stand in parentheses. Write ( here and ) behind the last one, node (tree, u32, tree)
```

Expected vs result: both >= 22 -> 24 and 24 (were 4 and 4); other 26 mean within 1.0,
max move <= 4 -> 21.9 vs 21.9 (max move 3); session cases >= 19.5 and old 22.6–23.6 ->
20.3 and 23.0; within 1.5 of clear -> tied; both repairs of each -> worked.
`ungrouped_steps` had worked 1/4 with the old message and 0 with none; `ungrouped_sum`
already passed repairs. Two judges doubted removing `;` alone sufficed, but both repairs
ran. Removing one pair of parentheses at
[1,010 places](../../lyren/syntax/ungrouped.md) in the repo gave a single error in 1,000
places (was 113). Next: `untyped_input` (10), `outer_clause` (14), `unlisted_effect` (19).

## Round 14, 26 December 2026

Added two cases for multi-step match arms needing
[parentheses](../../lyren/syntax/ungrouped.md#arms-of-several-steps) (without them `;`
ends the `match`):

| Case | Before | Now |
| --- | --- | --- |
| ungrouped_arm | `Nothing shows that the calls of serve end. Pass an input that gets smaller, as n - 1 does. If it may run forever, write / diverge behind the result type` | `An arm with several steps needs parentheses, since a ; ends the match. Write (log name; log "${list.size rest} left"; serve rest)` |
| ended_arm | `Some values match nothing here, such as water. Add \| water -> and its result` | `This ; ends the match. An arm ends without one, so remove each ; in front of a \|` |

Four more judges scored the old messages. Expected vs result: both >= 22 and old <= 10
-> 24 and 24 (were 6 and 10); other 28 mean within 1.0, max move <= 4 -> 21.9 vs 22.0
(max move 3); 4/4 repairs new and <= 2/4 old -> 4/4 and 2/4; within 1.5 of clear ->
tied. `ended_arm` also repaired with the old message and with none; old `ungrouped_arm`
led both repairers to add `/ diverge`, leaving `nil` outside `match`. A wider test
stripped parentheses across [383 generated programs](../../lyren/syntax/ungrouped.md#arms-of-several-steps)
and 74 repo sites. Next: `untyped_input` (10), `outer_clause` (15), `unlisted_effect` (16).

## Round 15, 26 December 2026

Removed `untyped_input` because `numbers |> option.map (| n -> n + 1)` is now accepted
([last argument supplies type](../../lyren/elaborate/declarations.md)). Added synthetic
`untyped_function` (`| o -> o.price * o.count` in an untyped function; 9 session cases
remain): `Not checked yet: unsupported binder` -> `Nothing before o tells its type.
Write (o : ref order)`.

Two extra judges scored the old message and four repairers tried it. Expected vs result:
>= 22 new and <= 12 old -> 22 vs 10; other 29 mean within 1.0, max move <= 4 -> 22.1 vs
22.4 (max move 3); 2/2 new and <= 2/4 old repairs -> 2/2 new, 4/4 old (caret at `o`
sufficed using neighbor types; 0/2 without message); within 1.5 of clear -> missed (22
vs 24; both judges deducted 1 *truth* because `lyr check` labels uncheckable programs
`warning` yet rejects them).

Repo sweep dropping one parameter type: of 110 former `unsupported binder` cases, 14 now
pass as-is, 92 pass after following the message, 3 name the wrong type, and 1 gives no
type. Dropping full function types (951 cases): 679 pass by following the message (most
others get an example like `(n : u32)`). Next: `outer_clause` (14), `unlisted_effect` (17).

## Round 16, 26 December 2026

In `outer_clause`, a function clause after an unparenthesized `match` parses as a match
arm. Diagnostic now identifies [which match](../../lyren/syntax/ungrouped.md#clauses-behind-a-match):

- Before: `Start this arm at column 5 or put the match above in parentheses`
- Judged: `Only parentheses end a match, so this clause of sink reads as an arm of match xs[j - 1] > xs[j]. Write ( in front of that match and ) above this line`
- Final: `This clause of sink reads as an arm of match xs[j - 1] > xs[j], since no parentheses end it. Write ( in front of that match and ) above this line`

Two extra judges scored the old message. Expected vs result: >= 22 new and <= 16 old ->
22 new, 18 old (was 14 in R15); other 29 mean within 1.0, max move <= 4 -> 22.7 vs 22.4
(max move 3); 4/4 repairs -> 4/4 (old had 6/6); within 1.5 of clear -> missed (22/24).
One judge gave 0 *truth* (the other 2) because `;` also ends a `match`; after narrowing
the wording to this `match`, two new judges gave 24/24 (>= 23 expected) and 4/4 repairs
worked (tables above reflect the first six judges). Stripping parentheses at
[41 repo places](../../lyren/syntax/ungrouped.md#clauses-behind-a-match): old column
advice fixed 0/41, new message fixed 41/41.

Next: `unlisted_effect` (17; `owned_text`, `unseen_end`, `wrong_argument` at 20). It
says `The body has an effect that its type does not name` without naming which effect
(-1 *cause*, -1 *place*, -3 *action*). `row_text` in
[reasons.lyr](../../lyren/lsp/reasons.lyr) prints `Write / log behind the result type`
when the checker also records body type; currently `row`
([reason](../../lyren/elaborate/README.md#reasons)) records only the written
`slice u32 -> u32 -> () / log`.

## Rounds 17 and 18, 30 December 2026

Three cases from a
[language review](https://gist.github.com/mizchi/f1089293fbd5214f082986dd8b902556)
([run instructions](README.md#run-just-the-review-cases)). Round 17 ran on `afd0e3d731`
(macOS arm64). Older cases stopped at `capital_type/repaired.lyr` (N42, missing `log`
import); on `da92338deb`, `lyr exec --dialect full --interpret repaired.lyr` gave N42
for all 30 older repairs while all 3 new repairs matched native output. Summary tables
above omit rounds 17 and 18.

Each round used 6 new judges and 4 new repairers (<= 3 at once; 2 scores and 1 repair
per message, plus 1 no-message repair), holding out `callback_effect` with fixed rubric:

| Case | Issue | Compiler (of 24), 17 -> 18 | Clear | Wrong | Compiler repair, 17 -> 18 |
| --- | --- | ---: | ---: | ---: | --- |
| [guarded_slice](cases/guarded_slice/) | [#8031](https://github.com/ubugeeei-prod/lyren/issues/8031) | 20 -> 20 | 24 | 8 | repaired -> detour |
| [bitwise_or](cases/bitwise_or/) | [#8032](https://github.com/ubugeeei-prod/lyren/issues/8032) | 7 -> 24 | 24 | 6 | broken -> repaired |
| [callback_effect](cases/callback_effect/) | [#8033](https://github.com/ubugeeei-prod/lyren/issues/8033) | 22 -> 22 | 24 | 6 | repaired -> repaired |

In round 17, two missing-arrow/body findings gave `bitwise_or` 0 *focus* and split
*cause*/*words* (Scott's pi 0.70, 0.65 on tune; one 2-pt split). Asking for a guard when
one existed cost `guarded_slice` *action*. `callback_effect` trailed clear by 2 despite
working.

Round 18 tested a separate prototype build emitting a single N2 at the second `|` of
`| n -> n | 1` (keeping both tree holes, numeric operands only):

> This | starts another clause. For bitwise OR, put the whole expression in
> parentheses, as in (a | b)

Expected >= 22, no 2-pt split, and successful repair: all met. Other two messages were
byte-identical (`guarded_slice` repair printed right output by removing the helper ->
detour). Round 18 had 100% agreement (Scott's pi 1.00), every clear beat wrong, 6/6
clear repaired, wrong had 4 broken + 2 detours, and no score/repair reversal (meeting
the stopping rule on these three cases). [Round 17](repairs/17.tsv) and
[round 18](repairs/18.tsv) log 12 fresh attempts each; replaying on `da92338deb` with
and without the prototype reproduced both reports.

## Round 19, 30 December 2026

At `5768e0636d`, all 30 older reference programs hit N42; adding core imports from
`lyr fix` to both files of each pair preserved all 60 written message targets/columns
(after line adjustments) and 29/30 first diagnostics. In [owned_text](cases/owned_text/),
unannotated text is now accepted, so we added `source : string` to keep the N30
mismatch at `number` (`str` expected); both inferred and `source : str` print
`area 1920` and `title untitled`, so scores are not directly comparable.

Of 33 broken programs, 31 were rejected and 2 unsupported (`missing_argument`,
`untyped_function`, N31). All 33 repairs ran in the interpreter; native matched 31
(stopping at N38 on `single_field` and `untyped_function`).

The [merged diagnostic](https://github.com/ubugeeei-prod/lyren/pull/8047) names
`(n | 1)` in N2 while keeping N3. Expected: `bitwise_or` 16–23 and repaired,
`guarded_slice` within 2 of 20, `callback_effect` within 2 of 22, all clear > wrong
(22 tune, 11 held, fixed rubric):

| Case | Round 17 | Round 18 (prototype) | Round 19 (`5768e0636d`) |
| --- | ---: | ---: | ---: |
| `bitwise_or` | 7 | 24 | 18 |
| `guarded_slice` | 20 | 20 | 20 |
| `callback_effect` | 22 | 22 | 24 |

For `bitwise_or`, both judges gave full marks on *cause*, *place*, *action*, *words*, 0
on *focus* (two findings), and 1 on *truth* (N3 asks for a body after an absent arrow).
Byte-identical `callback_effect` moved +2 (judge variance); `guarded_slice` (20) predates
[#8069](https://github.com/ubugeeei-prod/lyren/pull/8069). Six judges agreed on 587/594
pairs (agreement >= 0.88, no 2-pt split, every clear > wrong; compiler mean 22.6/24 with
17 perfect scores). In `division`, `div n 2` works as written while `quot n 2` requires
importing `quot` (otherwise N42; compiler offers both).

Four new repairers produced [132 fresh attempts](repairs/19.tsv) (detour = right output
with >= 2 extra changed lines): none 29 repaired / 2 detour / 2 broken; wrong 28 / 3 /
2; compiler 33 / 0 / 0; clear 33 / 0 / 0. `bitwise_or` repaired with compiler and with
none. Better repairs scored higher in all 10 differing pairs (13 with 22 matching-digest
R17–R18 attempts), meeting the [stopping rule](README.md#read-the-report).

## Round 20, 30 December 2026

Collected all 33 round 19 cases on `16f77e11a2` and `b6ab5b573a` (before/after
[#8069](https://github.com/ubugeeei-prod/lyren/pull/8069)). All 33 reference outputs
matched; only [guarded_slice](cases/guarded_slice/) changed (N30 replaced
`Test it in a guard` with `A call returning bool gives no length bound. Write when 1 <
slice.len xs`).

Scored the [three review cases](README.md#run-just-the-review-cases) twice (6 new judges
and 4 new repairers per side, `callback_effect` held, fixed rubric). Expected >= 22,
repaired, and no other change: `guarded_slice` 20 -> 24 (*action* and *truth* both 1 ->
2 per judge), `bitwise_or` 18 -> 18, `callback_effect` 22 -> 22. Both compiler repairs
wrote `when 1 < slice.len xs` and printed `42, 0, 0` (native and interpreted); weaker
`when 1 ≤ slice.len xs` kept the original diagnostic. [24 attempts](repairs/20.tsv) (12
before, 12 after) had identical repair outcomes, all clear > wrong, and 6/6 non-reversed
comparable pairs per side. One *place* split on wrong `bitwise_or` after the change gave
5/6 tune agreement (Scott's pi −0.09, < 0.80; sample too small to validate the rubric).

## Round 21, 30 December 2026

For `| n -> n | 1`, the [editor](../../lyren/lsp/README.md#sources-in-lyren)
now reports N2 alone when offering the `(n | 1)` hint; the parser keeps both holes, and
a written arrow without a body still gets N3 (even in the next clause on the same line).

Collected all 33 cases before/after: only `bitwise_or` changed, all 33 reference outputs
matched, and pre-change packets matched round 20 post-[#8069](https://github.com/ubugeeei-prod/lyren/pull/8069)
(used as baseline). Expected >= 22, full *focus*, no other change (6 new judges, 4 new
repairers, `callback_effect` held): `bitwise_or` 18 -> 24 (*focus* 0 -> 2, *truth* 1 ->
2 per judge), `guarded_slice` 24 -> 23, `callback_effect` 22 -> 22.

Compiler repair grouped the expression and printed `1, 7, 7` (native and interpreted);
since the old message also repaired, [12 attempts](repairs/21.tsv) show no repair-rate
gain (3/3 compiler repaired, all clear > wrong, 6/6 non-reversed pairs). One *truth*
split on unchanged `guarded_slice` (questioning `/ fail bounds` with the fallback clause)
gave 5/6 tune agreement (Scott's pi 0.69, < 0.80).

## After round 21

The predicate in the original [guarded slice](cases/guarded_slice/) now
[proves the bound](../../lyren/elaborate/slices.md#reading-a-slice-of-any-length). The
new input tests for one byte before reading the second, and its repair changes the
threshold inside the same helper. Keep earlier scores with the original inputs; they
cannot serve as a baseline for this new case.

The [outer clause](cases/outer_clause/) now misses its column by one space.
An aligned bar [resumes the outer list](../../lyren/syntax/ungrouped.md#clauses-behind-a-match)
without parentheses. Earlier scores cover the original input.

## Rounds 22 and 23, 2 January 2027

The [recursive field](cases/recursive_field/) adapts
[#11034](https://github.com/lyren-lang/lyren/issues/11034). The old message cited
a function input in a sum without any functions. The group check now names the
constructor whose parameter lacks a guarantee of strict positivity. The example
already builds and matches an owned box. Changing the field to match prints 7.

Each round used fresh judges and repairers on three cases. Both judges scored
*words* 1 for “strict positivity summary” in round 22. Saying what is unknown
about the parameter raised both scores to 2 and the compiler total from 22 to
24. Clear scored 24 and wrong 8 both times. The unchanged controls scored 24
for bitwise OR and 21 then 20 for the held callback effect. The judges split on
*place* for one held message in each round and on the wrong bitwise OR message
in round 23. The other criteria agreed on every pair.

The [first](repairs/22.tsv) and [second](repairs/23.tsv) sets of twelve attempts
both repaired the field with the compiler and clear messages. Neither did with
the wrong one. One succeeded without a message. This shows no gain in repairs
from rewording. All 35 reference programs ran at collection.
