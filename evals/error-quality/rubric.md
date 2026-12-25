# Rubric for error messages

A message gets 0, 1 or 2 on each criterion.

### cause

Does the message say what is wrong?

- 2: It names the rule that the program breaks and the names, types or signs of this
  program that break it.
- 1: It names the right kind of mistake and nothing of this program: a type, an effect, a
  value that is gone, a missing clause, an unknown name. The name of a check is such a
  kind, as in "Rejected by the type check".
- 0: It names no kind of mistake, or another one than the program has.

### place

Does the caret stand at the mistake? If there are several findings, the first one counts.

- 2: It stands on the text that breaks the rule or on the text that has to change. These
  can be two places, and either is right. The start of the smallest expression, clause,
  pattern or type that such a text belongs to is as good. If something is missing, it
  stands where that belongs, or anywhere in the smallest expression, list of clauses or
  type that lacks it.
- 1: It stands on another part of the same definition.
- 0: It stands in another definition.

### action

Do what the message says, to the letter, and nothing that it does not say. What happens?

- 2: The compiler accepts the program, and it does what it should.
- 1: The program is not repaired yet, but what is left to find out is small: the message
  says what kind of change is needed and where.
- 0: The message asks for nothing, or what it asks for does not lead to a repair. How
  exactly it says so does not matter.

### truth

Is everything that the message says true of this program?

- 2: All of it is true.
- 1: It is true, but it can mislead.
- 0: Some of it is false.

### words

Does the message say what is wrong in words that the reader knows?

- 2: In words of the language and names of the program alone.
- 1: In such words, with a term beside them that only the compiler uses.
- 0: It does not say what is wrong, since its cause is 0, however plain its words are. Or
  a term of the compiler stands in place of what is wrong, such as the name of a check or
  of a kind of token. The words in the name of a check do not count one by one, so "type
  check" is such a term.

### focus

Is there one message for one mistake? Count findings and lines alone. Whether they are
right or lead to a repair belongs to the other criteria.

- 2: One finding, and no line of it says again what another line says.
- 1: One finding, and one of its lines says again what another line says.
- 0: Several findings.
