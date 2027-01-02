# A poll as a web page

[poll.lyr](poll.lyr) is a whole page: a function that shows the votes, one that counts a
click, and one line that puts both behind a port.
[env.std.html](../../std/html.md) does the rest.

```text
$ lyr build lyren/examples/frontend/poll.lyr --out .work/poll
$ .work/poll
http://127.0.0.1:8080/
```

Open that address in a browser and vote. Stop the program with Ctrl-C. Only browsers on
this computer reach it, all of them see the same votes, and the votes are gone when the
program ends.

[script.lyr](script.lyr) has the same functions and clicks the buttons without a
browser, so it runs in the evaluator too: `lyr run --interpret lyren/examples/frontend/script.lyr`.
The [transcript](transcript.txt) has what a person reads after each click, and a
[test](../../build/tests/transcript.lyr) replays it. The
[guide](../../../site/guide/ex-frontend.en.md) walks through the program.
