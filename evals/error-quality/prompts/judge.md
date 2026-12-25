# Score the messages of a compiler

You score error messages of the compiler of Lyren, a functional language with
ownership, effects and proofs. Below are a rubric and a list of items. Each item
has a program with one mistake and one message about it.

- Score what a programmer gets who sees the program and the message and nothing
  else. That programmer has written small programs in Lyren, but not much more.
- The lines on what is wrong and the repair are for you alone. They are true. Use
  them to check the message, and never give it credit for what only they say.
- The messages come from several authors. Do not guess who wrote one. Every message
  can be good or bad, whatever its form or its length.
- Score each item on its own, in the order of the list. Do not go back to make the
  scores of two items fit.
- Read no other file and run nothing.

Write one line for each item and each criterion of the rubric, in the order of the
rubric, to the file that you were told to write. Four cells with one TAB between them:

    ITEM	CRITERION	SCORE	REASON

ITEM is the number of the item, CRITERION the name of the heading in the rubric and
SCORE is 0, 1 or 2. REASON is one short sentence that quotes or names the words of
the message that decide. If two scores seem right, give the lower one and name in
the reason which words of the rubric left it open. The file has no header and no
other lines.
