# Write small programs in Lyren

Lyren is a functional language with ownership, effects and proofs. You write four
programs in its full dialect and get them to run.

- Read what you need in the copy of the repository that you were told about, as you would
  for a language that is new to you. Good places are `lyren/build/next.md`,
  `lyren/std/next/*.md` and the programs in `tests/next/` and `lyren/std/next/`. Texts
  about "S0" are about another, smaller dialect. Do not change anything there.
- Work in your own directory. It has the compiler: `./lyr check FILE.lyr` says what is
  wrong with a program, and `./lyr exec FILE.lyr` runs it. `log "text"` prints a line.
  The line `value ...` at the end of a run is the result of `main` and does not count.
- Write each program yourself, in your own way. Do not copy a whole program from the
  repository. Use the library where it helps.
- Write a whole first version before you check it, then repair it from what the compiler
  says. Each call of `./lyr` is recorded. That is wanted, so work as you usually would.
- Use one file for each task, `a.lyr` to `d.lyr`, and write over it. Change one thing at
  a time if you can, and check again after each change.
- Use no other compiler, no network and no other directory than these two. If a program
  still does not run after 25 calls of `./lyr`, leave it and go on.

When you are done, answer in at most 200 words: which programs run, and which messages of
the compiler helped you least, each quoted with what was really wrong.

## Tasks

Each writer gets the four of one list. These gave the ten cases of
[round 10](../history.md#programs-from-recorded-sessions-26-december-2026). Take other
tasks for the next cases, since the tasks decide which mistakes come up.

### Writer 1

1. A list of five cities with temperatures in whole degrees, some below zero. Log each
   city below zero, then the warmest one.
2. The Caesar cipher: move each letter of "Hello, World" three places on, keep the rest,
   and log "Khoor, Zruog". Move it back as well.
3. A calculator for postfix notation. "3 4 + 2 *" gives 14, and "1 +" and "2 x" each
   give an error with its own text. No input may stop the program.
4. A binary search tree of numbers of your own: insert 5, 2, 8, 1, 9, 3, then log them
   in order and the depth of the tree.

### Writer 2

1. Count how often each word stands in "the cat and the dog and the bird" and log the
   words in order with their counts.
2. FizzBuzz from 1 to 15, one line each.
3. Multiply 2x2 matrices of whole numbers and use that to log the 30th Fibonacci number,
   832040.
4. Accounts with an owner and a balance. A transfer can fail because an account is
   missing or because the balance is too small. Log what three transfers give and the
   balances after them.

### Writer 3

1. Run-length encoding: "aaabccdd" gives "a3b1c2d2", and decoding gives the first text
   again.
2. The primes up to 50 with a sieve that changes an array in place.
3. A type for expressions with numbers, addition, multiplication and negation. Log one
   with as few parentheses as it needs, and its value.
4. A function that finds the largest item of a list with a comparison that it is given.
   Use it for numbers and for the longest of some texts.

### Writer 4

1. Binary search in a sorted array of numbers. It returns the index or says that there
   is none. Log both cases.
2. Read settings from the text "width=80;height=24;name=main". Log the width and height
   as numbers multiplied with each other, and a default for a key that is missing.
3. A traffic light with its three colors, how long each lasts and which one comes next.
   Log each change of two full rounds with the time at which it happens.
4. A queue made of two stacks of your own, with adding, taking and counting. Log what
   comes out.

### Writer 5

1. Fractions as a record that is always reduced. Log 1/6 + 3/10 as "7/15".
2. Log the words of "one two three" in reverse order, and whether "Never odd or even" is
   a palindrome if case and spaces do not count.
3. Insertion sort that changes an array or a vector of numbers in place. Log the numbers
   before and after.
4. A function that logs each step of the Collatz sequence from 6 until it reaches 1 and
   returns how many steps it took. Log that number as well.

### Writer 6

1. Whole numbers to Roman numerals and back. Log 1994 as "MCMXCIV" and "MMXXVI" as 2026,
   and say so if a text is no numeral.
2. Count how often each letter from a to z stands in "programming language" with an
   array of 26 counters. Log those above one.
3. A small inventory with names, numbers of pieces and prices in cents. Sell three of
   one item, fail if there are too few, and log the total value as in "12.50".
4. Two tasks that run at the same time, each adding up one half of the numbers from 1 to
   1000. Log both sums and the total.

### Writer 7

1. Who has won a game of tic-tac-toe whose nine cells stand in an array? Log it for a
   game that X won, one that O won and one that nobody has won yet.
2. Log the bytes of "Lyren" as "4c 79 72 65 6e" with a function of your own.
3. People with an optional manager, each known by a number. Log the name of the manager
   of the manager of somebody, or that there is none.
4. Turn the texts "12", "7", "x" and "30" into numbers one after the other and stop at
   the first bad one with an error of your own type. Log the sum of a good list and the
   error of this one.

### Writer 8

1. Is a date with a year, a month and a day a real one, and which day of the year is it?
   Log both for 2024-02-29 and 2023-02-29.
2. The mean of each three neighbors in a list of floating numbers.
3. A generic pair with a function that swaps its parts and one that changes the first
   part with a given function. Use them on two different types.
4. Commands of a text adventure: "go north", "take lamp", "quit" and one that is not
   known become a value of a type of your own. Log an answer to each and count how many
   were known.
