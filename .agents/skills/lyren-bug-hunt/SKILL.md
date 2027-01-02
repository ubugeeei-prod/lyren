---
name: lyren-bug-hunt
description: Use to look for unknown bugs in the checker, the backends, the tools or the standard library of Lyren, and to shrink, confirm, fix or file what turns up.
---

# Hunt for unknown bugs

Start at the repository root. Follow [project instructions](../../../AGENTS.md).
A hunt looks for wrong behavior that no test and no issue names yet. For a rule
that only lacks a test, use [conformance](../lyren-conformance/SKILL.md). Keep
the programs and scripts of a hunt in a private scratch directory. They can be
in any language there. A tool that stays in the repository is in Lyren.

1. Learn what is known. Read the open and closed issues, the open pull requests
   and the limits that the README of the component names.

   ```bash
   gh api -X GET repos/lyren-lang/lyren/issues -f labels=bug -f state=all \
     -f per_page=100 --paginate --jq '.[] | "\(.number) \(.state) \(.title)"'
   ```

2. Pick one stage and what tells that its answer is wrong. Prefer a pair that
   no suite runs yet.

   | Input | It is wrong if |
   | --- | --- |
   | A program that `lyr check` accepts | the evaluator says N37, or the native program traps where its contract names no trap |
   | One program in both backends | the value, the log, the failure or the exit differs |
   | Owners whose [destructor](../../../lyren/.x/spec/26-destruction.md) logs | one is not closed exactly once, or the backends close in another order |
   | A program rewritten without a change in meaning: declarations in reverse, other names, more parentheses, a local for a part | the verdict or the value changes |
   | Two accepted programs in one file, their names kept apart | the verdict or a value is not what each has alone, as in [#6707](https://github.com/lyren-lang/lyren/issues/6707) |
   | One program whose modules are [joined and built apart](../../../lyren/coda/split/README.md) | the verdict, the value, the failure or the exit differs, or the build apart refuses it for a reason that the [specification](../../../lyren/.x/spec/32-toolchain.md#modules-built-apart) has not |
   | A program behind 0 to 200 unused declarations | the verdict depends on their number, as in [#6502](https://github.com/lyren-lang/lyren/issues/6502) |
   | A program that a rule refuses, with one place changed | it is accepted and still breaks the rule |
   | A function of the [library](../../../lyren/std/README.md) | an independent implementation or all small inputs say something else |
   | A text through `lyr fmt`, `lyr expand` or `lyr fix` | a second run changes it, or the result checks or runs otherwise |

3. Draw many inputs. [lyr fuzz](../../../lyren/fuzz/README.md) has targets for
   the filters and for native programs. Take seeds that nobody ran. For a
   generator of your own, count how many programs the checker accepts and look at
   why it refuses the others. One that is refused says nothing about a backend.
   For a library function, let one program read many cases from standard input.
   Give the comparison a wrong answer once and see that it notices.

   ```bash
   lyr=$(cat .work/boot-path)
   "$lyr" fuzz native --seed 700000 --runs 20
   "$lyr" check --dialect full "$file"
   "$lyr" exec --dialect full --interpret "$file"
   "$lyr" exec --dialect full --native "$file"
   ```

4. Shrink what differs. Keep a step only if the program still fails in the same
   way: the same code and message, or the same disagreement of two backends. It
   slips into another refusal otherwise. Then change one fact at a
   time until it goes right. Those programs are the controls, and they point at
   the cause. If the verdict depends on code that has nothing to do with it, look
   for tables that share addresses.

5. Make sure that it is a bug. Name the rule in the
   [specification](../../../lyren/.x/spec/) or the sentence in a guide that it
   breaks. N31, N35 and N38 say unsupported, and N32, N36 and N39 name a
   [limit](../../../lyren/build/commands.md). Such a report is a bug only if a guide
   promises more or the reason is wrong. Search the issues for the message, the
   function and the symptom. Fetch main, boot it and run the program again.

6. Fix it or file it, then go on with the next one.

   - Fix it if the cause is proven, the rule is clear and the change stays in one
     component. Write a regression first and see it fail. What the checker
     accepts wrongly is an
     [attack with a twin](../../../tests/soundness/README.md#an-attack). Run the
     [suites](../../../tests/compiler/native/README.md#run-chosen-suites) that read
     the files. If somebody has a pull request for it already, leave it to them.
   - Otherwise file it, one issue for each cause, with the label `bug`. A decision
     about the language is an issue, too. Follow
     [security reporting](../../../.github/SECURITY.md) for what it names, and ask
     the person you represent if the private way is closed.

   ```bash
   gh api repos/lyren-lang/lyren/issues -f title="$title" -f 'labels[]=bug' \
     -F body=@"$body" --jq .html_url
   ```

7. Report what you tried: the revision, the oracle, how many inputs ran and how
   many were accepted, the seeds, the findings, and what found nothing or was left
   out. A run that was cut short or mostly refused does not clear an area.

An issue lets a reader see the bug without asking. It has

- one sentence that says what goes wrong, and the revision and platform,
- a whole program, the commands and their exact output and exit codes,
- what it should give, with the rule that says so,
- the controls, as a table if there are several,
- the cause, if you proved it by a change. Mark a guess as one,
- what you did not try.

Stop when the budget is used or when new seeds and shapes in an area bring back
only what is known. Then change the oracle or the stage before you add seeds.
