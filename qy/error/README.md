# Quality of compile errors

Agents score what `lyr check` says about 30 programs with one mistake each. Nine of the
mistakes come from recorded sessions, where agents wrote programs and had to repair them.
The scores say which messages to improve first. They are only worth something if the
[rubric](rubric.md) is, so each round also measures the rubric, and the report says what
to change in it. [history.md](history.md) records what each round changed and why.

| File | What it is |
| --- | --- |
| [rubric.md](rubric.md) | The criteria. Each heading of the third level is one, with the scores 0, 1 and 2 |
| [prompts/judge.md](prompts/judge.md) | The task of a judge, who scores messages with the rubric |
| [prompts/repair.md](prompts/repair.md) | The task of a repairer, who mends programs with nothing but the messages |
| [prompts/write.md](prompts/write.md) | The task of a writer, whose mistakes may become cases |
| [cases](cases/) | The programs, their repairs and two written messages for each |
| [repairs](repairs/) | Every repair that was tried and how it ended, with a digest of its program and message. Each round has a file, and the first one, `4.tsv`, holds rounds 1 to 4 |
| [collect.lyr](collect.lyr), [replay.lyr](replay.lyr), [score.lyr](score.lyr) | The tools of a round. [spec.lyr](spec.lyr) tests what they compute |

## How a round tells whether the rubric is good

Nobody can say what the right score of a message is, but three things can be observed:

1. **Two judges agree.** Each message has two judges who do not know of each other. Where
   they differ, the words of the rubric leave something open.
2. **Known messages come out in order.** Each case has a message that is *clear* and one
   that is *wrong*: it is as long and as sure of itself, but its cause is false. They look
   like messages of the compiler. A rubric that likes the wrong one rewards the form.
3. **Better messages lead to better repairs.** A repairer gets the program and one
   message, or none, and one attempt. The compiler decides whether it worked: the program
   has to print what the repair of the case prints. If it does and changes at least two
   lines more than that repair, it is a *detour*: it works because it goes around the
   mistake. Of two messages about one program, the one with the better repair should have
   the higher total.

A judge sees each case once, so nobody compares two messages about one program. The
cases have two sets. The report quotes where judges differ on the *tune* cases only.
The *held* cases show whether a change of the rubric also helps where nobody looked.

## Run a round

You need Linux on x86-64, a [boot](../../.x/setup.md) and an agent that can start other
agents. Run the commands from the root of the repository in Bash. Build the tools once:

```bash
work=$(dirname "$(cat .work/boot-path)") bin=.work/error-quality/tools
mkdir -p "$bin"
for tool in collect replay score; do
  bash .x/join.sh qy/error/$tool.lyr | "$work/bind" | "$work/link" > "$bin/$tool"
  chmod 700 "$bin/$tool"
done
```

Each judge and each repairer reads one packet and took about 100,000 tokens and one to
three minutes.

1. Name the round and make its packets. It stops if the compiler accepts one of the broken
   programs by now, or if a repair no longer runs.

   ```bash
   .work/error-quality/tools/collect r1
   ```

2. Start six judges at the same time, each in a context of its own, with this task for
   N from 1 to 6. A small or a middle model is enough, and all six should be the same one.

   ```text
   Read .work/error-quality/r1/judge-N.md in full and do what it says. It needs nothing
   else: open no other file and do not run the compiler. Write your scores to
   .work/error-quality/r1/judge-N.tsv, with TAB characters between the cells.
   ```

3. If a message or a case is new, start four repairers in the same way, for N from 1 to 4.
   Take the smallest model that you have, since a strong one repairs most programs without
   any message. A change of the rubric alone needs no repairs, because the old ones count
   as long as their digest fits.

   ```text
   Read .work/error-quality/r1/repair-N.md in full and do what it says. It needs nothing
   else: open no other file and do not run the compiler. Write the program of item K to
   .work/error-quality/r1/repair-N/K.lyr, for every item.
   ```

   Then let the compiler decide, and keep the results in a file with the number of the
   round, up to 99. Replay one round after the other, since two at the same time write to
   the same files:

   ```bash
   .work/error-quality/tools/replay r1 >> qy/error/repairs/1.tsv
   ```

4. Write the report:

   ```bash
   .work/error-quality/tools/score r1 > .work/error-quality/r1/report.md
   ```

   It stops at the first score that is missing or is not 0, 1 or 2. Ask that judge again
   for the missing lines and do not fill them in yourself.

## Read the report

- **Criteria.** *Same* counts the pairs of judges who gave the same score. *Beyond
  chance* is [Scott's pi](https://en.wikipedia.org/wiki/Scott%27s_pi): 1 if they always
  agree, 0 if the scores could as well be drawn. It is `-` if all scores are the same,
  since such a criterion tells no message from another. The last three columns are the
  mean scores of each kind of message, cut to two digits.
- **Totals.** Both judges and all criteria together. The last column names each case whose
  clear message does not come out first.
- **Repairs.** How the repairs with each kind of message ended, and how often the totals
  agree with them.
- **Where the judges differ.** Both reasons for each difference on the tune cases. This
  is what a change of the rubric starts from.
- **Messages of the compiler, worst first.** What to improve in the compiler, once the
  rubric is good enough.

The rubric is good enough if, on the tune cases and on the held cases,

- each criterion has at least 0.80 beyond chance or `-`, and no pair is 2 apart,
- the clear message has more than the wrong one in every case, and
- the totals contradict the repairs in no pair, or a note in the history says why.

## Change the rubric

1. Read the differences and find the words of the rubric that both judges could read
   their own way. Look at the means too: a criterion can have perfect agreement and still
   give the wrong messages more than those of the compiler.
2. Change a criterion only for a reason that the report shows, and write down what the
   change should do before the next round, such as "no pair of *action* is 2 apart".
3. Say what decides in general. A rubric that names a case, or quotes a message that only
   one case has, learns the cases by heart. Do not look at the differences on the held
   cases, not even in the answers of the judges.
4. Run the next round with six new judges.
5. Keep the change if what it should do happened and nothing got worse on the held cases.
   Otherwise take it back. Either way, add a row to the [history](history.md).

A criterion that stays below 0.80 after two changes may ask two questions at once. Split
it, or drop it if the totals follow the repairs as well without it.

## Improve a message

Take a case from the end of the report and change what the compiler says. The checker
gives a rule, a place and a [reason](../../lyren/elaborate/README.md#reasons), and
[reasons.lyr](../../lyren/lsp/reasons.lyr) turns them into words. A mistake without a
reason needs one from the checker first. Then boot, collect a new round with the same rubric and run judges and repairers.
Compare the *actual* column of that case, and check that no other case got worse.

A message has other readers. Search for its text before you change it, since
[transcripts](../../tests/next/transcript.txt) and the tests of the editor quote it.
The clear message of a case shows one good answer and is no specification.

Once the compiler accepts the broken program of a case, that case has done its work and
`collect` stops at it. Remove its directory and keep its rows below [repairs](repairs/):
a report leaves out what was tried with cases that its round lacks.

## Add a case

Make a directory below [cases](cases/) with three files:

- `main.lyr` has one mistake that people really make, and a comment that says what the
  program prints without giving the mistake away. It has to print enough to tell a repair
  from a program that only compiles.
- `repaired.lyr` is the smallest repair.
- `case.txt` has one line for each label:

  ```text
  set: tune or held
  cause: what is wrong, for the judges alone
  clear: LINE:COLUMN CODE what a good message says
  help: what to write
  wrong: LINE:COLUMN CODE a false cause, told as well as the clear one
  help: what does not repair the program
  ```

Try out both kinds of help. The clear one has to repair the program, and the wrong one
must not. Put about one case of three into the held set, and choose before you see
a score. New cases need repairers, since they have no repairs yet.

### Record real mistakes

A mistake that somebody made is worth more than one that you think of. Give each writer a
directory of its own with this file as `lyr`, which keeps every call. Set `log` to an
empty directory outside of it and `real` to the path in `.work/boot-path`:

```bash
#!/usr/bin/env bash
log=/absolute/log/w1 real=/absolute/boot/lyr
n=$(printf '%s/%03d' "$log" "$(ls "$log" | wc -l)"); mkdir "$n"
printf '%s\n' "$*" > "$n/args"
for a in "$@"; do [[ $a == *.lyr && -f $a ]] && cp "$a" "$n/"; done
timeout 60 "$real" "$@" > "$n/out" 2>&1; code=$?
echo $code > "$n/status"; cat "$n/out"; exit $code
```

Start the writers with [the task](prompts/write.md), a list of tasks each, their directory
and a copy of the repository to read. Eight of them took about 120,000 tokens and up to
four minutes each. Then count the first message of each call that failed, and look at the
frequent ones and at those that the writers name in their answers. For a case take a
program that ran in the end, put one recorded mistake back and check that the message is
the recorded one.

## Limits

- The judges and repairers are language models. They stand in for people and were not
  compared with any.
- One author, an AI, wrote 21 of the programs, all causes, both written messages and the
  rubric. The held cases limit how much a change can fit to what its author has seen, but
  they come from the same hand. The nine programs from sessions are by other agents, who
  are language models too. No case comes from a person.
- The writers read this repository, which is where they learned the language. Somebody who
  knows only another language makes other mistakes.
- Most programs have less than 20 lines, and the longest has 46. In a small program the
  place alone gives much away. Seven of ten repairs work without any message, so they
  show less of what a message is worth than those of a large program would.
- Only the full dialect is covered. S0 and the dependent checker have messages of their own.
- No CI job runs a round, because it needs a model. CI builds the tools with `./x build`
  and runs their suite with `./x check`.
