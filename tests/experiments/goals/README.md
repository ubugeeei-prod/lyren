# Goals for agents

The experiment of [#8200](https://github.com/lyren-lang/lyren/issues/8200). An agent
writes proofs and hears what a check says. Does it prove more laws, or need fewer
checks, if it also sees the goal at an open place and at an error?

No difference was found. [plan.md](plan.md) was fixed before the runs,
[reports/8200.txt](../reports/8200.txt) has all tables, and the result with its
discussion is [in the issue](https://github.com/lyren-lang/lyren/issues/8200).

## Setup

- **Tasks.** Each of the 20 directories in [tasks](tasks) has fixed definitions and
  laws. The agent writes `proofs.lyr` behind the imports. The `proofs.lyr` here is a
  solution by hand, which no agent sees. The setup was tuned on the odd tasks, and the
  runs use the even ones.
- **Agent.** One small model at low effort without tools. Each attempt has a fresh
  context with [language.txt](language.txt), and groups that see goals also have
  [open_goals.txt](open_goals.txt).
- **Groups.** All hear `lyr check` and how far each law is.

| Group | Goal and inputs at `?name` and at errors | Names of the source in types | First answer |
| --- | --- | --- | --- |
| A | no | no | free |
| B | yes, as the editor has them | no | free |
| C | yes | yes | free |
| D | no | in errors | free |
| E | yes | yes | must have an open goal |

- **Part 1.** 5 attempts for each task and group with 6 checks, 250 in total.
- **Part 2.** The 48 different failed first answers of part 1, each continued 3 times in
  A to D with 5 checks, 576 in total. The given answer takes the first check.

The compiler has no `?name`. [probe.lyr](probe.lyr) gives a declaration with an open
goal an input that has every type, and [shown.lyr](shown.lyr) and [folds.lyr](folds.lyr)
put names back into types that the checker prints unfolded. The types come from
[goals_main.lyr](../../../lyren/compiler/dependent/goals_main.lyr), which serves the
editor.

## Result

| Group | Part 1: proved | Checks | Part 2: proved | Checks |
| --- | ---: | ---: | ---: | ---: |
| A | 49 of 50 | 1.44 | 137 of 144 | 2.67 |
| B | 50 of 50 | 1.46 | 136 of 144 | 2.73 |
| C | 49 of 50 | 1.68 | 138 of 144 | 2.68 |
| D | 50 of 50 | 1.36 | 139 of 144 | 2.57 |
| E | 49 of 50 | 2.50 | | |

A failed attempt counts as one check more than it had. Only E differs from A by the rule
of the plan: 1.06 checks more (p = 0.002), which is the check that it spends on goals.

### Limits

- One model, and tasks that it mostly solves at the first check. This says nothing about
  harder tasks, other models or people in an editor.
- The 48 starts of part 2 come from 8 tasks, so they are not independent.
- Of 128 failed checks in B, 28 showed a goal. 48 had a syntax error, 42 named a place
  without a known type, 8 had an open goal, and 2 showed nothing.
- C, D and E ask a reporter that does not shorten long types. It gave no reply at 40 of
  276 failed checks in C, 33 in D and 7 in E, counted with the given answers. The agent
  then saw what A sees.
- In part 2, C wrote fewer tokens than B (p = 0.016). The plan does not count that
  without a difference in proofs or checks, and it is one of 27 comparisons.
- The runs used Python scripts. These programs replace them. With the compiler of the
  runs they give the same text at all 1,926 recorded checks.
- The definitions and laws are those of the runs, except for a line break in
  [05_map](tasks/05_map/laws.lyr), which only the tuning used. They are part of the
  prompts, so `lyr fmt` leaves this directory alone.

## Records

- [attempts.txt](attempts.txt) has a line for each attempt. [table.lyr](table.lyr)
  explains the columns.
- `log.jsonl.xz` has all answers and what the agent heard, one JSON object for each
  attempt: `part`, `task`, `group`, `repeat`, `start` (group and repeat of the given
  answer), `outcome`, `checks`, `tokens`, `milliseconds`, and `log` with `answer`,
  `said`, `goals` (open goals in the answer) and `flags` for each check. Flags name an
  `axiom`, a law or definition declared again (`redeclares`), and a check that passes
  without all laws (`missing`).

## Run it

Run `./x boot` and then this from the root, on Linux x86-64 or Apple silicon. It builds
the reporters and the programs in `.work/goals`:

```sh
"$(cat .work/boot-path)" exec --native tests/experiments/goals/prepare.lyr
```

`-- 8200` for the [runner of all experiments](../README.md) does this too. It then
checks the 20 solutions and the display of a goal, and compares the tables. CI calls no
model.

### Do the recorded checks again

```sh
xz -dc tests/experiments/goals/log.jsonl.xz > .work/goals/log.jsonl
.work/goals/table .work/goals/log.jsonl .work/goals/attempts.txt
cmp .work/goals/attempts.txt tests/experiments/goals/attempts.txt
.work/goals/replay .work/goals/log.jsonl 8
```

`replay` names the checks where an agent would hear another text now. Lines such as
`whole: Out of fuel` are the missing replies from the limits above. With the compiler at
`f85ac1e6` 7 of 1,926 checks differ. At 6 the message of `E39` has other words, and an
answer in D that passed then runs out of capacity now.

### Ask another agent

An agent is a command for Bash. It reads a prompt, finds the text about the language in
the file `$SYSTEM`, and writes `{"result": "...", "usage": {"output_tokens": 812}}`. It
runs in an empty directory with the environment of `run`. It has up to three calls for a
reply, and 10 minutes for all of them. For example:

```sh
agent='claude -p --model MODEL --effort low --tools "" --setting-sources "" \
  --strict-mcp-config --no-session-persistence --output-format json \
  --system-prompt "$(cat "$SYSTEM")"'
tasks="02_length 04_mirror 06_distribute 08_times_comm 10_sum_flatten"
tasks="$tasks 12_compiler 14_most 16_sort_sorted 18_binary 20_times_cancel"
.work/goals/starts first .work/goals/part1 6 5 ABCDE "$tasks"
.work/goals/run .work/goals/part1 8 "$agent"
.work/goals/record .work/goals/part1 .work/goals/part1.jsonl
.work/goals/starts repair .work/goals/part2 5 3 ABCD .work/goals/part1.jsonl
.work/goals/run .work/goals/part2 8 "$agent"
.work/goals/record .work/goals/part2 .work/goals/part2.jsonl
cat .work/goals/part1.jsonl .work/goals/part2.jsonl > .work/goals/both.jsonl
.work/goals/table .work/goals/both.jsonl .work/goals/both.txt
.work/goals/report .work/goals/both.txt
```

The numbers behind the directory are the checks and the repeats, and `8` is how many
attempts run at once. An attempt whose agent never replies has the outcome `silent`.
Write a plan before a run, and take tasks that the setup was not tuned on.
