# Placement scenario programs

[Handler targets](handlers.jsonl) use the same tree, arenas and event
conventions as the stage rows, and the placement replay runs them after
those. Matching IDs share the expected trace, including cleanup after a
failed parent request. The reuse case assumes a reusable arena handler. The
escape case returns a handler borrowing a block-local arena. Rejection
rules describe semantic observations independently of diagnostic prose.

[tree.lyr](tree.lyr) holds the declarations of
[construction in place](../../spec/25-placement.md). The
[placement replay](../../../../tests/compiler/placement/README.md) adds
the providers `r` and `s`, takes a row's `expr` from
[placement.jsonl](../placement.jsonl) as `main`, generates S0 with the
[next-dialect code generator](../../../generate/), compiles it with C0
and runs it natively. The printed events must spell the row's expect.

| Row | Expression | Observed |
| --- | --- | --- |
| direct | `alloc.in r (leaf 42)` | `r+42`, heap 0, success |
| call | `alloc.in r (sample ())` | `r+1 r+2 r+N`, heap 0, success |
| nested | `s` for leaf 1 inside `r` | `s+1 r+2 r+N`, heap 0, success |
| existing | `alloc.in r x` for x built in `s` | `s+42`, heap 0, success |
| children | a node in `r` over two leaves in `s` | `s+1 s+2 r+N`, heap 0, success |
| first | `r` has no slot | `r!1`, heap 0, fail oom |
| second | `r` has one slot | `r+1 r!2 r-1`, heap 0, fail oom |
| parent | `r` has two slots | `r+1 r+2 r!N r-2 r-1`, heap 0, fail oom |
| provider | `alloc.in r (u32 3)` without slots | no events, heap 0, success |
| block | `let _ := with alloc r;` then `sample ()` | `r+1 r+2 r+N`, heap 0, success |
| restore | [realized](../../../../tests/compiler/placement/scenarios.jsonl) with `attempt` under `with (alloc s);` | `r!1 s+7`, heap 0, success |
| strict | realized as `store r (leaf 42)` under `with (alloc s);` | `s+42 r+0 r+N`, heap 0, success |
| provider_once | realized as `with (alloc (pick ())) (sample ())` | `probe!0 r+1 r+2 r+N`, heap 0, success |
| no_heap | realized as `with (alloc r) (sample ())` under `no_heap` | `r+1 r+2 r+N`, heap 0, success |
| no_alloc | realized as `with (alloc r) (sample ())` under `no_alloc` | rejected effect |
| escape | realized with a child in a local arena | rejected region |
| rehome | realized with a leaf moved out of a local arena | rejected region |
| lifetime | realized as `build r` with a provider input | `r+1 r+2 r+N`, heap 0, success |
| reserve | realized with `box.init` in an empty r | `r!N`, heap 0, fail oom |

These rows are pending until the generator or a checker has the feature
in the second column.

| Rows | Missing |
| --- | --- |
| direct_array | Arrays in generated code, and a test program that [asks for more memory](../../spec/s0/README.md#memory) than its one MiB |
| cancel | Cancellation of a computation. Its cleanup path, fields right to left and no whole destructor, is the one rows parent and subtree observe after a failure |
| pin | Pinned payloads and an observable payload address |
| loan | A direct initializer that names its unfinished destination |
| deep_drop | A drop that walks in a loop, or a check of the frames that it needs before it starts. The drop in the program of a test [traps](../../../../tests/compiler/placement/README.md#depth-of-a-drop) after 250 cells |
