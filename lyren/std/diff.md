# What changes between two texts

[Standard library modules](modules.md)

`env.std.text.diff` tells which lines go away and which ones come from one text to
another, and never more of them than necessary. `internal/diff` of Go and `difflib` of
Python do the same.

```text
$ cat page.lyr
// The changes from one file of settings to another.
let env.std.list.(cons, list, nil)
let env.std.text.diff

let main :=
  | () ->
    shown (
      diff.changes
        "name = demo\nport = 80\nlog = no\n"
        "name = demo\nport = 8080\nlog = no\nuser = web\n"
    )

let shown : list diff.change -> () / log :=
  | nil -> ()
  | cons (it, rest) -> (
    log "${it.before.line}+${it.before.count} -> ${it.after.line}+${it.after.count}";
    shown rest
  )
$ lyr exec page.lyr
1+1 -> 1+1
3+0 -> 3+1
value ()
```

## The changes

`changes : str -> str -> list change / alloc, fail oom, diverge` gives the changes in
their order.

| Type | Fields |
| --- | --- |
| `change` | `before`, the span of lines of the first text that go, and `after`, the span of lines of the second text that come |
| `span` | `line`, the number of its first line from 0 on, and `count` |

- A span without lines stands in front of its line. One of the two spans of a change
  can be without lines, but not both.
- Between two changes is at least one line that stays. Equal texts have no change.
- A line holds its break, so `b` at the end of a text and `b\n` are two lines.
- Two texts can have several shortest ways from one to the other. This is one of them,
  not always the one that `diff` takes.

`line_changes : slice str -> slice str -> list change / alloc, fail oom, diverge`
does the same for lines that a program already holds apart. The spans count items of
the slices. An item can hold any text, also breaks.

## The format of diff -u

`unified : u32 -> (str, str) -> (str, str) -> string / alloc, fail oom, diverge` writes
the changes as `diff -u` and `git diff` do. The number says how many lines that stay
come around each change. Each text comes with a name for the head.

```text
diff.unified 3 ("a.txt", "x\ny") ("b.txt", "x\ny\n")

--- a.txt
+++ b.txt
@@ -1,2 +1,2 @@
 x
-y
\ No newline at end of file
+y
```

- Equal texts give an empty text, without a head.
- Two changes share a hunk if the lines around them touch, so with 3 lines if at most
  6 lines stay between them.
- A hunk names its lines from 1 on. A span of one line has no count. A span without
  lines has the number of the line in front of it and the count 0.
- A last line without a break has the remark of `diff` behind it.
- A name stands in one line of the head, so it must not hold a break. The function
  writes a name as it is.

## Applying a unified diff

Use `env.std.text.patch` to apply the output to one text. Both operations
take the diff first. For example, with the diff above as `delta`,
`patch.apply delta "x\ny"` gives `"x\ny\n"` and
`patch.revert delta "x\ny\n"` gives `"x\ny"`. An empty diff returns a
copy of the input. The [settings test](examples/setting_spec.lyr)
checks both directions against the complete files.

The reader takes one pair of file labels and one or more hunks in the
format above. It ignores the names and never opens a file. It expects LF
on the labels, range lines and body records. A CR in the body belongs to
the data. A line marked `\ No newline at end of file` must be the last
line on the side or sides that include it. Git metadata, binary diffs,
multiple files and function names after the final `@@` are outside
this format.

A hunk must fit at the stated line. Gaps on the two sides must be equal,
and every context line and every removed line must match the input,
including its line break. Unmentioned lines pass through unchanged. A
diff with zero context cannot check the lines around an insertion.

Catch `patch.problem` for a failed application. Its `at` counts bytes from
zero in the diff, in either direction. Use `patch.explain why.what` to
describe a malformed header, a missing or overflowing range, an inconsistent
position, an invalid body or final line, or a mismatch with the input.
Allocation may also fail with `oom`. The result appears only after all
hunks have been checked.

The [replay](../../tests/stdlib/text/patch/transcript.txt) checks hand-written
examples and a 40,000-line hunk. The [gap tests](../../tests/stdlib/text/patch/apply.lyr)
put a multibyte character across a 64-byte boundary. The reader counts LF
bytes in complete blocks, then locates the exact final LF of the gap.
For a marked final line, matching a prefix of the input is insufficient.
See [the reader](text/patch.lyr) and [#3829](https://github.com/lyren-lang/lyren/issues/3829).

The [pair test](../../tests/stdlib/text/patch/pairs.lyr)
checks all ordered pairs of 128 small texts in both directions, with zero,
one and the maximum number of lines of context.

## How it searches

The search of Myers goes from both ends of a box of lines, one change more in each
round, until the two ways meet. The point where they meet lies on a shortest way, and
the search goes on in the two parts of the box. Lines that are the same at the start
and at the end of a box cost one comparison each.

- Before building its tables, `changes` skips matching whole lines at the start
  and then at the end. It compares up to 32 bytes at once and counts line feeds
  in the common prefix to keep the original line numbers. A shared part of a
  line stays in the search, even when the common bytes end inside a character.
  `unified` keeps all the lines for context.
- The space for the search grows with the number of lines in both texts. Each
  operation uses one arena for the line starts, marks and diagonals. The vectors
  can have spare capacity. To write the hunks, `unified` reads the same two tables
  of line starts that the search used.
- Its time grows with the lines times the changes among them. Two texts of 120,000
  lines with five lines that differ take a [moment](../../tests/stdlib/text/diff/long.lyr).
- Two lines are compared by their lengths first, and by their bytes if those are equal.
  The library in S0 gives each line a number first. This module does not, so a text of
  many equal long lines that change a lot costs more here.

## Cases

The [cases](../../tests/stdlib/text/diff/cases.lyr) are those of the
[library in S0](../bootstrap/text/README.md#differences), with the example of the paper by
Myers, and 30 pairs of drawn texts. A program in Python checked for each pair that the
changes lead from the first text to the second and that no way has fewer lines, by a
table of the longest common subsequence.

The [cases of the format](../../tests/stdlib/text/diff/hunks.lyr) check the output of
`diff -U` with 0, 1, 3 and 4 lines around a change. They include repeated lines at
different byte offsets on the two sides. The
[transcript](../../tests/stdlib/text/diff/transcript.txt) runs these cases with the
evaluator and as a native program. A
[native test](../../tests/stdlib/text/diff/rooms.lyr) leaves one local provider for
the search and the writer together.
