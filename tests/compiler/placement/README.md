# Placement replay

Suite 41 replays the [placement scenarios](../../../lyren/.x/tests/placement.jsonl)
and the adjacent [cases.jsonl](cases.jsonl) through the
[next-dialect code generator](../../../lyren/generate/).
[replay.lr](replay.lr) joins the five parser sources and the generator,
drops indentation and whole-line comments with `bind_input.lr` and
compiles the filter.

For a row with an expression it writes a unit: the chapter's
[declarations](../../../lyren/.x/tests/placement/tree.lr), then
`let r := arena N` with the row's `capacity_r`, `let s := arena 64`, an
adjacent case's own `declarations` and the expression as `main`. Both
providers have 64 slots unless the row says otherwise. The generator turns the unit into S0, C0 compiles it
with the runtime and the program runs natively. Its output must spell
the row's expect: each event on its own line, then `heap` with the heap
grants and the outcome. A row that expects a verdict must be refused
with exactly those words, without the offset.

The replay never chooses a program or an answer by id. It reads each
row's expression and expect. A row the generator does not support is
listed with the missing feature. A rejection or a limit is never the
outcome of a row that expects events, and a program that does not print
the expected events fails the suite. A row without an expression is
listed as pending. The listing must match [rows.txt](rows.txt).

## Adjacent cases

| Case | Next to | Shows |
| --- | --- | --- |
| moved_cleanup | children | Moved locals are fields of the failed request, dropped right to left. |
| scope_end | existing | An owned local still held when its scope ends is dropped there. |
| held | first | A failure drops a held local. |
| discarded | held | A discarded local is dropped at once, and a failed call then undoes nothing more. |
| subtree | parent | A built subtree is dropped whole, its fields right to left. |
| heap | direct | Without `alloc.in` the heap serves the request and counts it. |
| restored | nested | The heap serves again once `alloc.in` restored it. |
| widest | direct | The largest `u32` payload. |
| range | widest | One past it is a type error. |
| twice | children | A moved local cannot move again. |
| unknown | direct | An undeclared provider is out of scope. |
| payload | call | A word cannot fill a tree field. |
| instance | direct | A tree in a field of the parameter is unsupported, not rejected. |

## Controls

Each of these changes made the replay fail when it was tried.

- A provider without capacity still grants: row first prints a grant.
- `alloc.in` does not restore the previous provider: row nested
  requests leaf 2 from s.
- A dropped node drops its fields left to right: case subtree prints
  `r-1` before `r-2`.

## Run on Apple silicon

Build `bind` and `link` as in [native_darwin.md](../../../lyren/build/native_darwin.md)
and a native C0 from the seed. In a private copy of
[bootstrap.lr](../native/bootstrap.lr), replace `compile` with C0, the
lowerer and `/usr/bin/ld`. Then bind the suite like the runner does.

```text
cat lyren/compiler/backends/native/{process,host_process}.lr \
  lyren/build/native/host.lr tests/compiler/core.lr \
  tests/compiler/native/{run,elf}.lr bootstrap_darwin.lr \
  tests/compiler/placement/replay.lr > suite.lr
bind < suite.lr > suite.link
link < suite.link > suite.o
ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o suite suite.o
./suite LOWER0 "$PWD/work"
```

The replay builds the generator, then 17 programs, and took 12.5 s,
most of it in the system linker and the first run of each new
executable.
