# The speed of the library

[Benchmarks](../README.md)

Each program here makes its input itself, does its work with
[env.std.vector](../../../lyren/std/next/vector.md) and prints a line that depends on every
item. The report times them, alone or beside the same programs in three other languages. It
stops if two programs of one name print different lines.

| Program | Work | Lyren | Go | Rust | MoonBit |
| --- | --- | --- | --- | --- | --- |
| `sort` | 1,000,000 numbers in no order | `sort_unstable` | `slices.SortFunc` | `sort_unstable_by` | `sort_by` |
| `stable` | 500,000 records by a key that many share | `sort` | `slices.SortStableFunc` | `sort_by` | `stable_sort_by` |
| `search` | 2,000,000 searches in 100,000 numbers | `search` | `slices.BinarySearchFunc` | `binary_search_by` | `binary_search_by` |
| `sweep` | 3,000,000 numbers: keep some, turn round, rotate, drop neighbors | `retain`, `reverse`, `rotate`, `dedup` | `slices`, three `Reverse` to rotate | `Vec` | `Array`, a loop to rotate |

All take the order or the test as a function, as programs with records do. Run the report
from the root of the repository on Linux x86-64.

```sh
work=$(mktemp -d)
tools=$(dirname "$(cat .work/boot-path)")
bash .x/join.sh lyren/build/native/records.lyr .x/native_host.lyr \
  .x/bench/std/report.lyr | "$tools/bind" | "$tools/link" > "$work/report"
chmod 700 "$work/report"
"$work/report" "$tools/lyr" "$work" 7
```

The last number is how many times each program runs. In each round every program runs
once, and the first one in the round changes. One round more comes first and does not
count. A cell has the
lowest time in milliseconds and in brackets the median, from the start of the process to
its end.

The repository takes [no more sources](../../languages/README.md#where-it-runs) in other
languages, so the programs to compare with stand elsewhere. Give their folder behind the
number, and the names of some programs behind that, as in `7 "$others" sort stable`. The
folder has `go/sort.go`, `rust/sort.rs` and `moonbit/sort/main.mbt`, and the same for the
other names. Each has the numbers of the Lyren program, the seeds and the steps of the
generator included, and uses what the table above names. A column stays empty without a
folder or without the compiler. The latest table comes from `go build` of go1.27.5,
`rustc -O` 1.100.1 and `moon build --target native --release` of moon 0.1.20261218.

[core.md](../../../lyren/std/core.md#speed) has that table.
[performance.md](../performance.md#a-vector-in-place--2026-12-26) tells what changed it.

To add a program write it here and put its name into `program_name` in
[report.lyr](report.lyr).
