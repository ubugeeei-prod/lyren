# Recorded runs

A program that asks the [host](../elaborate/host.md) for a file or the time would
give another result on every machine. So the evaluator asks nobody. It reads what
the host answered from a recorded run, and a run on the same record gives the same
result everywhere:

```text
argument 0 = some "a.txt"
take_file "a.txt" = ok (bytes "one\n")
give_bytes 1 (bytes "one\n") = ok ()
argument 1 = none
```

`lyren exec --next --host cat.run FILE...` runs a unit on the record in `cat.run`.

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
$ lyren exec --next --host short.run cat.lyr
cat.lyr:1:5  warning[N35] Not evaluated yet: unsupported operation of the host
  | let take_file : string -> result bytes u32 / fs.read
  |     ^
  = help: Run it natively or on a recorded run, with --native or --host RECORD.
```

It ends in the same way at `main` when the program is done and lines are left. An
answer of another form than the operation gives counts as none too. An entry of
`log` is no request, so the record does not have it.

## Who reads it

[record.lyr](record.lyr) reads the record octet by octet while the program runs,
so its length has no limit. It is joined twice:

- The run filter takes the record behind the solved image and the letter `H`.
  [host.lyr](host.lyr) compares a request with it and makes the value that it
  answers. Texts and bytes go to the evaluator's [texts](texts.md).
- A compiled test reads the record from its standard input with
  [test_host.lyr](../generate/test_host.lyr). There a request without an answer is
  a fault, as in `fault: no answer for take_file`.

A case of the [test corpus](../.x/tests/README.md#authoring) holds its record in
`host`, and both of them must give the value that it claims.
