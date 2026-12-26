---
name: lyren-error-quality
description: Use to score the compile errors of lyr check with subagents, to improve the rubric that they score with, or to choose and verify a better error message.
---

# Score and improve compile errors

Start at the repository root. Follow [project instructions](../../../AGENTS.md).
The [guide](../../../qy/error/README.md) has every command, the tasks of the
subagents and how to read a report. Its [history](../../../qy/error/history.md)
says what the last round found. Read both first.

You run the round and change files. Judges and repairers are other agents, each with a
fresh context, since whoever has read the cases, the rubric's history or this repository
is no longer a blind reader. Never score a message or mend a program yourself, and never
tell a judge which messages the compiler wrote.

1. Decide what this round is about. It changes the rubric or the messages of the compiler,
   not both, or nobody can tell which one moved the scores. New cases get a round of their
   own. They come from [recorded mistakes](../../../qy/error/README.md#record-real-mistakes).
2. Collect the packets, start all judges at once and, if a message or a case is new, the
   repairers too. Give each one only its own packet.
3. Write the report and compare it with the last row of the history.
4. For the rubric, follow [Change the rubric](../../../qy/error/README.md#change-the-rubric).
   For a message, follow [Improve a message](../../../qy/error/README.md#improve-a-message).
5. Write the round into the history, also if it made things worse and was taken back.

Stop when the guide says that the rubric is good enough, or when two rounds in a row
have not improved it. Then say what still differs and which cases show it. A rubric that
agrees with itself is no goal: with each change, look at whether the clear messages still
get more than the wrong ones and whether the totals still follow the repairs.
