# Running Coda modules

Suite 51 runs Coda modules in every way the repository has and compares
the results. Three programs from [coda](../../../coda/) take part: the
verifier, the [reference interpreter](../../../coda/native/evaluate.lyr) and
the Wasm compiler. The emitted Wasm runs in the
[engine of the Wasm suite](../wasm/README.md#execution-in-the-reference-engine),
which shares no code with Coda.

[cases.txt](cases.txt) states every answer in advance, one case per line.

```text
NAME | MODULE | REQUEST | ANSWER
```

MODULE is a file of [modules](modules/) without its extension, or a path
from the repository root. REQUEST is the
[request line](../../../coda/README.md#run-a-module) of the interpreter.
The first word of ANSWER decides what the suite checks.

| Answer | Checks |
| --- | --- |
| `return N` | The verifier accepts, the interpreter answers N and the engine returns N |
| `inconclusive ...` | The verifier accepts and the interpreter stops at that limit. The engine does not run, since a limit of one says nothing about the other. |
| `P...` | The verifier, the interpreter and the compiler all refuse with this line |
| Any other | The interpreter refuses the request, and the verifier accepts the module |

Rows of the [execution scenarios](../../../coda/.x/tests/semantics.jsonl)
use their own names. A line `NAME | pending` marks a row that nothing can
run yet. A row about a graph has its line in a table of the
[graph suite](../coda-graph/README.md), and one about registers in the
[machine suite](../coda-machine/README.md). The suite fails if a row has no
line at all.

The answers come from arithmetic modulo 2^32 and from counting transitions
by hand. `main` of the polynomial takes six: the call, the
multiplication, the return, the constant, the addition and the last
return. So five units leave it without an answer and six are enough.

As a control, [swapped.json](modules/swapped.json) exports the names of
[wrap.json](modules/wrap.json) with other bodies. The suite fails if the
engine gives one of them the stated answer.
