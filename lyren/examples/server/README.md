# A poll over HTTP

[poll.lyr](poll.lyr) is a whole server: a function from a request to a reply, and one
line that puts it behind a port. [env.std.http](../../std/http.md) does the rest.

```text
$ lyr build lyren/examples/server/poll.lyr --out .work/poll
$ .work/poll
http://127.0.0.1:8080/
```

Ask it from a second terminal, and stop it with Ctrl-C:

```text
$ curl http://127.0.0.1:8080/score
tea 0, coffee 0
$ curl -L -d tea http://127.0.0.1:8080/vote
tea 1, coffee 0
$ curl -d milk http://127.0.0.1:8080/vote
no milk here
```

Only programs on this computer reach the port. The votes are gone when the server ends.

[script.lyr](script.lyr) has the same functions and asks them without a port, so it runs
in the evaluator too: `lyr run --interpret lyren/examples/server/script.lyr`. The
[transcript](transcript.txt) has its answers, and a
[test](../../build/tests/transcript.lyr) replays them. The
[guide](../../../site/guide/ex-server.en.md) walks through the program.
