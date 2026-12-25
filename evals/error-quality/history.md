# Rounds

Each round scores the same 54 messages: 18 programs, each with the message of the
compiler, a clear one and a wrong one. Six judges give two independent scores to each.
[README.md](README.md#read-the-report) explains the numbers.

Agreement beyond chance, on the tune cases and then on the held cases:

| Round | cause | place | action | truth | words | focus | 2 apart |
| --- | --- | --- | --- | --- | --- | --- | ---: |
| 1 | 0.78, 0.91 | 0.84, 0.79 | 0.64, 0.64 | 0.94, 1.00 | 0.83, 0.88 | 0.89, 1.00 | 5 |
| 2 | 1.00, 0.91 | 0.71, 1.00 | 0.94, 1.00 | 0.94, 0.89 | 1.00, 1.00 | 0.66, 0.43 | 0 |
| 3 | 1.00, 1.00 | 0.85, 0.88 | 0.89, 1.00 | 1.00, 0.89 | 1.00, 1.00 | 1.00, 1.00 | 1 |
| 4 | 1.00, 1.00 | 0.84, 1.00 | 0.89, 1.00 | 1.00, 0.89 | 1.00, 1.00 | 1.00, - | 0 |

Mean score of the messages on the tune cases, in the order compiler, clear and wrong:

| Round | cause | place | action | truth | words | focus |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 0.75, 2.00, 0.04 | 1.25, 1.62, 0.91 | 0.29, 1.75, 0.66 | 1.50, 1.95, 0.00 | 0.70, 2.00, 2.00 | 1.41, 2.00, 1.00 |
| 2 | 0.83, 2.00, 0.00 | 1.70, 2.00, 1.00 | 0.16, 1.62, 0.00 | 1.50, 1.95, 0.00 | 0.16, 2.00, 2.00 | 1.66, 1.95, 1.41 |
| 3 | 0.83, 2.00, 0.00 | 1.54, 1.50, 1.20 | 0.20, 1.54, 0.00 | 1.50, 2.00, 0.00 | 0.08, 2.00, 0.00 | 1.66, 1.91, 2.00 |
| 4 | 0.83, 2.00, 0.00 | 1.83, 1.91, 1.50 | 0.20, 1.54, 0.00 | 1.41, 2.00, 0.00 | 0.08, 2.00, 0.00 | 1.66, 1.91, 2.00 |

The clear message had more than the wrong one in every case of every round.

## Round 1, 25 December 2026

At `9232266`, with the first rubric. The judges were middle models and the repairers
small ones.

- *Action* rewarded concrete advice also if it was false, and three pairs of judges were
  2 apart on it.
- Many messages of the compiler say `Rejected by the type check` and no more. The
  judges could not tell whether this names a kind of mistake (*cause*) and whether it is
  a word that the reader knows (*words*).
- A message can point at the text that breaks the rule or at the text that has to change.
  *Place* did not say which one counts.
- The first form of [replay](replay.lyr) only knew repaired and broken. Some programs
  printed the right text because the repairer had taken the faulty step out. They count as
  a *detour* since then, and the results of this round were computed again.
- Wrong messages are worse than none: 7 of 18 programs were repaired with one and 12
  without any. The compiler reached 14 and the clear messages 18.

## Round 2, 25 December 2026

Expected: *action* gives the wrong messages about 0 with no pair 2 apart, and *cause* and
*words* have fewer splits. The changes: *action* asks what happens if the reader does what
the message says to the letter. The name of a check counts as a kind of mistake but not as
known words. *Place* takes both places. *Focus* counts findings and lines that help.

All of this happened. But *focus* and *place* fell below 0.80:

- "Every line of it helps" made half of the judges ask whether a wrong help helps, which
  belongs to *action* and *truth*.
- "Another part of the same step, clause or type" left open how large a step is.
- *Words* had perfect agreement and gave every wrong message full marks. It asked only
  how a message sounds.

## Round 3, 25 December 2026

Expected: *place* and *focus* reach 0.80, and *words* gives the wrong messages 0. The
changes: *words* gives 0 if the *cause* is 0. *Focus* counts findings and repeated lines
and nothing else. *Place* names the caret, the smallest expression around the text and
what counts if something is missing.

All of this happened, and each criterion has at least 0.85 on both sets. But the new *place*
had lost "the text that breaks the rule". So it took points from clear messages, 1.50
after 2.00, and one pair of judges was 2 apart over it.

## Round 4, 25 December 2026

At `9ff8383`. Expected: *place* gives the clear messages at least 1.90 again, stays above
0.80 and has no pair 2 apart. The only change of the rubric: *place* counts the text that
breaks the rule again, next to the text that has to change.

All of this happened. The rubric is good enough by the rule of the guide, so the loop
over the rubric stops here. What is left:

- Main had moved, and the compiler now says `Rejected by the effect check` about
  `unproved_index` instead of `Not checked yet`. So four new repairers ran, and all other
  messages have two attempts since then. Together: 24 of 36 without a message, 15 with a
  wrong one, 29 of 35 with the one of the compiler and 36 with the clear one.
- The totals contradict the repairs in one pair. On `missing_semicolon` the compiler has
  less than the wrong message, but one of its two repairs was a detour and all others of
  the pair were broken. Its three findings are all misleading, so the low total is right,
  and a single detour is no reason to change the rubric.
- The judges still differ on whether "to the letter" allows to fill in x and y in
  `write div x y`, and whether naming a similar name asks for the change.
- *Focus* no longer tells good messages from wrong ones. It finds the messages with
  several findings for one mistake, which on these cases only the compiler has.
- The comment in `unproved_index` can be read as if the last place were 2. No repair failed
  for that. Reword it when the case changes anyway, since that voids its repairs.

The worst messages of the compiler, of 24 points:

| Case | Total | What the compiler says |
| --- | ---: | --- |
| missing_semicolon | 3 | `Expected ) to close the group` a line too early and two findings after it |
| missing_argument | 8 | `Not checked yet: unsupported expression`, as if the checker were to blame |
| unproved_index | 8 | `Rejected by the effect check` at the index, with no word about a bound |

In 13 of the 18 cases the compiler says `Rejected by the ... check` and no more. Eleven of
them still get 14, since the place is right, nothing is false and it is one finding. None
of the 18 messages has a line of help. So more than one message at a time can win from
words that name the mistake: what each check already knows when it refuses.
