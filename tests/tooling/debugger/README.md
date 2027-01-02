# Sessions with the debugger

Each text here is a whole session with [`lyr dap`](../../../lyren/cli/dap.md), which
normally starts in this directory. The native session uses a scratch directory
with two binary headers written by the runner. [debugger.lyr](../../../lyren/build/tests/debugger.lyr) holds
all of them again in `./x cli_tests`.

| Line | Meaning |
| --- | --- |
| `> JSON` | A request. It goes out behind a header with its length. |
| `! TEXT` | A header on its own, for a client that breaks the protocol. |
| `// TEXT` | A note |
| `[N]` | The exit status, after what the adapter wrote to stderr |
| Any other line | A message of the adapter, with `DIR` for this directory |

The adapter answers a request before it reads the next one, so the messages below a
request belong to it.

| Session | What it shows |
| --- | --- |
| [steps](steps.txt) | Breakpoints, each kind of step, the stack, the locals and a call in last position |
| [evaluate](evaluate.txt) | `evaluate` of a local, and what it refuses |
| [children](children.txt) | Nested fields, array elements, an empty array and references across two stops |
| [entry](entry.txt) | `stopOnEntry`, a client that counts from 0 and `terminate` |
| [hits](hits.txt) | A breakpoint that waits for its second hit, and a `hitCondition` that is no number |
| [conditions](conditions.txt) | Guards in recursive frames, rejected expressions and one copy of the output |
| [imports](imports.txt) | An imported module, a recorded host, two steps on a line and UTF-16 columns |
| [effects](effects.txt) | A place, a vec, a function, a task and a delayed cleanup |
| [stages](stages.txt) | A function that runs at build time, where nothing stops |
| [native](native.txt) | ELF and Mach-O input, unverified breakpoints and no stack after a refused launch |
| [failures](failures.txt) | Programs that do not start, and one that fails |
| [refusals](refusals.txt) | Requests out of turn, unknown ones and `noDebug` |
| [broken](broken.txt) | A header without a length |
| [wrong_length](wrong_length.txt) | A bad digit after 65536 is still checked |
| [oversized](oversized.txt) | After 65537 the size error takes precedence |

To change one, edit its requests, run the test and compare the session that it prints.
