# Branches that follow a training run

[Benchmarks](../README.md)

`lyr build --train` and `--trained` are [described here](../../../coda/machine/training.md).
This page compares programs with the usual guesses about rare arms and the same programs
with the counts of a run ([#10378](https://github.com/lyren-lang/lyren/issues/10378)).

**On an M2 Max three programs of 14 gain 4 to 8 %, and the others stay within 2 %.** No
program got slower by more than that. On x86-64 only the meaning of the programs was
checked, on an emulated processor, and no time.

| Program | Input of the training run | Input of the comparison | Static | Trained | Median of pairs |
| --- | --- | --- | ---: | ---: | ---: |
| [json_lines](../workloads/json_lines.lyr) | 4,000 lines, 5 % without counters | 60,000 other lines of the same kind | 48 ms | 45 ms | 0.931 |
| json_lines | the same | 900,000 lines, 95 % without counters | 92 ms | 87 ms | 0.946 |
| [branches](branches.lyr) | `5 1` | `5 2` | 182 ms | 181 ms | 0.991 |
| branches | `5 1` | `95 2` | 191 ms | 190 ms | 0.999 |
| branches | `95 1` | `95 2` | 191 ms | 192 ms | 1.000 |
| branches | `95 1` | `5 2` | 182 ms | 181 ms | 1.003 |

The programs of [Are We Fast Yet](../awfy/README.md) read no input. So they were trained by
the run that was timed, which is the best case and says nothing about other inputs:

| Program | Static | Trained | Median of pairs |
| --- | ---: | ---: | ---: |
| cd | 38 ms | 35 ms | 0.929 |
| storage | 133 ms | 125 ms | 0.925 |
| list | 27 ms | 26 ms | 0.980 |
| havlak | 51 ms | 51 ms | 0.986 |
| mandelbrot, bounce, sieve, queens, nbody, towers, permute | | | 0.987 to 1.014 |
| json | 2 ms | 2 ms | too short |

- **The guess is good.** `branches` is the program that this was made for, and its loop
  ends each arm with a test of its own. Either order takes one branch in a turn.
- **The gain is the order and not an accident of the addresses.** With the two counts of each
  site swapped, `json_lines` took 1.13 of the static time, `cd` 1.02, `storage` 1.08,
  `havlak` 1.05 and `list` 1.18.
- **The other distribution did not hurt.** The order still fits it for most branches of
  `json_lines`. This is one program, so it is no promise.

| Cost | |
| --- | --- |
| Run that counts | 1.0 to 2 times as long, 3 times for `list` and 4 times for `sieve` |
| Code that counts | 1.5 to 2.2 times as many bytes |
| Code that follows counts | within 120 bytes of 66 KB for `json_lines`, 64 fewer for `cd` |
| Build | no difference, 0.2 to 0.4 s either way |
| Counts | 48 bytes and 16 for each of 65 to 1,416 branches |

Measured on 1 January 2027 on macOS, 15 pairs in turns (11 for `branches`), as processor time
of the whole process. The smaller of all times stands in the table. Other work kept the
machine busy, so a difference below 2 % says nothing. The [paired runs](../awfy/README.md)
of Are We Fast Yet compare two revisions and have no option for a build, so a script made
these pairs. Nothing says yet why an arm moved
([#10370](https://github.com/lyren-lang/lyren/issues/10370)).

```sh
lyr build .x/bench/training/branches.lyr --out static
lyr build --train .x/bench/training/branches.lyr --out counting
./counting 5 1 2> run.counts
lyr build --trained run.counts .x/bench/training/branches.lyr --out trained
time ./static 5 2
time ./trained 5 2
```
