# Recorded runs

A program that asks the [host](../elaborate/host.md) for a file or the time would
give another result on every machine. So the evaluator asks nobody. It reads what
the host answered from a recorded run, and a run on the same record gives the same
result everywhere:

```text
argument 0 = some "a.txt"
pour_file "a.txt" = ok (bytes "one\n")
give_bytes 1 (bytes "one\n") = ok ()
argument 1 = none
```

`lyr run --host cat.run FILE...` runs a unit on the record in `cat.run`.

Each line is a request of the run and its answer, in the order of the run. A
request is the operation as a program calls it, and a value is spelled as the
[observer](README.md#outcomes) prints it. A literal may use the escapes of the
language for a line break, a return, a tab, a zero octet, a quote, a backslash and
a dollar sign, and `\xHH` for any octet in bytes. Any other character of a text
stands as it is. There is no comment and no empty line. `take_facts` answers
as in `take_facts 0 "a" = ok (33188, 0, 12, 0, 1766600000, 0)`.

## A request without an answer

The run ends where it asks for something else than the next line says: another
operation, another input, or anything behind the last line. It ends as
unsupported, detail 6, at the declaration of the operation:

```text
$ lyr run --host short.run cat.lyr
cat.lyr:1:5  warning[N35] Not evaluated yet: unsupported operation of the host
  | let pour_file : ref string -> mut (vec u8) -> result u32 u32 / alloc, fs.read, state
  |     ^
  = help: Run it natively or on a recorded run, with --native or --host RECORD.
```

It ends in the same way at `main` when the program is done and lines are left. An
answer of another form than the operation gives counts as none too. An entry of
`log` is no request, so the record does not have it.

## A line that is alive

An answer `line` to `pair_peers` gives no numbers. The run then has a real line of
[env.std.channel](../std/channel.md), and its sends and receives ask the record for
nothing more:

```text
pair_peers () = line, cut receive
```

Scripted answers could not show what a cancelled transfer leaves behind, since each
of them would say so itself. Behind `line` may stand where one operation stops:

| Cut | What it holds |
| --- | --- |
| `cut receive` | The first receive that has read the length of a text, before it takes a byte of it |
| `cut send 60000` | The first send of a text that is longer than the queue and than 60,000 bytes, once exactly so many are on their way |

The operation stays there until its task gives it up, as the loser of a race does.
Until the cut is reached, `give_turn` lasts, so a race against
`give_turn (); "quick"` ends at the cut and not before it. A run that ends before its
cut has no value. It is unsupported at `main`, and a compiled test says
`fault: the run ended before its cut`.

Only such a line is alive. `pair_peers () = ok (4, 5)` still answers each operation
from the record, as [cleanup.run](../../tests/stdlib/channel/cleanup.run) does.

The evaluator has a model of the line in [lines.lyr](lines.lyr). A compiled test runs
the queue of every native program, [program_lines.lyr](../generate/program_lines.lyr)
and [program_messages.lyr](../generate/program_messages.lyr), behind
[test_lines.lyr](../generate/test_lines.lyr), with more
[room](../generate/runtime.md) for texts than other tests have. Both have one worker.

## Who reads it

[record.lyr](record.lyr) reads the record octet by octet while the program runs,
so its length has no limit. It is joined twice:

- The run filter takes the record behind the solved image and the letter `H`.
  [host.lyr](host.lyr) compares a request with it and makes the value that it
  answers. Texts and bytes go to the evaluator's [texts](texts.md).
- A compiled test reads the record from its standard input with
  [test_host.lyr](../generate/test_host.lyr). There a request without an answer is
  a fault, as in `fault: no answer for pour_file`.

A case of the [test corpus](../.x/tests/README.md#authoring) holds its record in
`host`, and both of them must give the value that it claims.
