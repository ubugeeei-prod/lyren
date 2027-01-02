# Where NBody and Bounce spend instructions

On 3 January 2027 both programs still took longer than Rust on an Apple M2 Max
with macOS 26.6.2 (Darwin 25.6.0, arm64). The gap survived amortizing process
startup. [NBody](nbody.lyr) took 1.49 times the Rust time per extra workload
and [Bounce](bounce.lyr) took 1.24 times. In both inner loops Lyren issued
more loads and stores. Neither Lyren loop accessed a spill slot.

## One process and one extra workload

Use the two rows in [programs.tsv](programs.tsv) without changing the
iteration counts. One workload advances five bodies 250,000 times or runs
1,500 rounds of 50 steps with 100 balls. The first series starts a fresh
process per workload. A separate series pairs one workload with five in a
single process each. For each pair subtract the time for one from the time
for five and divide by four. This includes recurring initialization,
verification and output. Subtract this increment from the time for one to
estimate the fixed cost.

Times are in milliseconds. Each range gives the minimum and maximum of 12
samples around the median. The fixed column gives the median intercept.

| Program | Build | Fresh | Extra | Fixed |
| --- | --- | ---: | ---: | ---: |
| NBody | Lyren | 22.171 (21.366–23.097) | 16.142 (15.949–24.474) | 6.092 |
| | Rust | 17.156 (16.661–21.429) | 10.811 (9.262–10.953) | 6.309 |
| | C++ | 20.276 (20.045–20.470) | 13.729 (13.608–14.124) | 6.403 |
| Bounce | Lyren | 21.795 (21.419–23.329) | 15.641 (15.428–16.221) | 6.640 |
| | Rust | 19.108 (18.471–19.619) | 12.592 (12.380–13.677) | 6.487 |
| | C++ | 19.865 (18.961–23.262) | 13.092 (12.854–13.611) | 6.896 |

Median increments in millions of retired instructions and cycles follow.

| Program | Lyren insns | Rust | C++ | Lyren cycles | Rust | C++ |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| NBody | 202.063 | 90.295 | 102.332 | 38.561 | 25.892 | 32.824 |
| Bounce | 200.015 | 138.941 | 152.849 | 37.515 | 29.885 | 31.180 |

The fixed term includes launching the timer and can be noisy. The slowest
Lyren NBody increment even gave a negative intercept (−1.481 ms). All
samples remain in the table. Compare builds within a row group. Here
`/usr/bin/g++` was Apple Clang 21.0.0, unlike the
[earlier GCC run](README.md#results-on-2-january-2027).

## Count the hot instructions

Count executed instructions from the disassembly, including both paths
according to their frequency. A paired access or vector operation counts
once. Branches include unconditional transfers, calls and returns. These
are path counts, with no estimate of branch misses or latency.

| Unit | Build | Instructions | Loads | Stores | Branches |
| --- | --- | ---: | ---: | ---: | ---: |
| NBody step | Lyren | 808 | 170 | 75 | 45 |
| | Rust | 361 | 29 | 23 | 1 |
| | C++ | 409 | 85 | 44 | 13 |
| Bounce round after fill | Lyren | 125,333 | 20,000 | 11,426 | 16,577 |
| | Rust | 90,677 | 10,000 | 7,852 | 29,059 |
| | C++ | 99,199 | 10,000 | 7,852 | 37,014 |

### NBody

In `otool -tv` find the loop with `fsqrt` followed by `fmul` and `fdiv`.
The Lyren loop starts at offset 0xdb4 from the image base. It visits ten
pairs. Each pair takes 62 instructions from 0xdcc through 0xec0, including
14 loads and six stores. Each drift takes 20 instructions at 0xef8,
including six loads and three stores. Loop control outside these two
ranges takes 88 instructions. The 808 instructions per step account for
202 million of the measured 202.063 million. The one and five workload
builds have identical loop bytes.

Rust executes the straight stretch from 0x44dc through 0x4a7c once per
step. It has 49 stack accesses, including temporary vector saves and
reloads, yet only 52 memory instructions in all. Five `fsqrt.2d` and one
scalar `fsqrt` replace ten scalar square roots in the Lyren loop. For C++
count the call loop from 0xed24 through 0xed34 and the body of
`NBodySystem::advance`. Its four backward branches close loops running
four, three, two and one times. The body pointer addresses stack data
owned by the caller. Counting every stack address as a spill would
misclassify that traffic.

The excess memory instructions alone account for 193 of the 447 extra
instructions per Lyren step relative to Rust. Inspect reuse of body fields
across pair updates first. Any reuse has to respect aliasing and the order
of updates to each velocity.

### Bounce

Replay the generator from seed 74755 for each round. For each coordinate
add velocity, check for a value outside the closed interval 0 to 500,
clamp and reverse on a crossing. Of 5,000 moves, 3,669 stay inside and
95 cross both walls. That gives 1,331 bounces and 1,426 axis crossings.
The following counts let a reader weight the branches independently.

| Horizontal / vertical | Below | Inside | Above |
| --- | ---: | ---: | ---: |
| Below | 23 | 309 | 22 |
| Inside | 307 | 3,669 | 312 |
| Above | 29 | 308 | 21 |

Start at 0xd6c for Lyren, 0x5228 for Rust and 0x1708 for C++. End at the
exit from step 50. Lyren takes 23 instructions per move plus seven per
crossing and 351 for the outer loop. The 200 bytes from 0xd64 through
0xe28 match in both Lyren builds. The position and velocity of each axis
use separate indexed loads. The other two builds load both positions and
both velocities with two `ldp` instructions and write both positions with
`stp` before handling the walls. Their ball arrays live on the stack.
Lyren uses a vector in an arena. All three use registers for temporaries
in the loop.

The loops explain 187.9995 million instructions for Lyren and 136.0155
million for Rust, or about 85% of the difference between their increments.
Lyren executes fewer branches. Look at field addressing and data movement
before adding a branch optimization. Combining accesses would need to
preserve faults and the writes visible before each fault.

## Reproduce

The measurements used the compiler from the branch of
[PR 11627](https://github.com/lyren-lang/lyren/pull/11627) at `30d693062b`.
On main at `5232187ff4`, all four Lyren disassemblies and answers matched.
Run `./x boot --jobs 1` on that revision and use Rust 1.98.1.
Set `ports` and `original` to the absolute paths of the two clean
[checkouts](README.md#run-them). Run from the repository root in Bash.

```sh
set -eu
lyr=$(cat .work/boot-path)
work=$(mktemp -d "$PWD/.work/bodies.XXXXXXXX")
src=.x/bench/awfy
test "$(git -C "$ports" rev-parse HEAD)" = 665786a0d2bfa0afe9098bfd5f07077efd6ffd31
test "$(git -C "$original" rev-parse HEAD)" = 18be3568b637d26f84fb6b2d2aa108436cd7cfb9
rustc --edition=2021 -C opt-level=3 -o "$work/rust" "$ports/rust/src/main.rs"
(
  cd "$original/benchmarks/C++"
  /usr/bin/g++ -O3 -ffp-contract=off -std=c++17 src/harness.cpp \
    src/deltablue.cpp src/memory/object_tracker.cpp src/richards.cpp -o "$work/cpp"
)
printf '%s\n\n%s\n' 'let env.std.build.(workspace)' 'let {pub} root := workspace ()' \
  > "$work/.config.lyr"
for n in nbody bounce; do
  "$lyr" build "$src/$n.lyr" --out "$work/$n"
  awk '/^let main :=$/ {
      print $0 "\n  | () -> ("
      for (i = 1; i <= 5; ++i) print "    once ()" (i < 5 ? ";" : "")
      print "  )\n\nlet once :="
      next
    } { print }' "$src/$n.lyr" > "$work/${n}5.lyr"
  "$lyr" build "$work/${n}5.lyr" --out "$work/${n}5"
done
for f in nbody nbody5 bounce bounce5 rust cpp; do
  otool -tv "$work/$f" > "$work/$f.s"
done
for size in 1 5; do
  for f in rust cpp; do
    "$work/$f" NBody "$size" 250000 < "$src/request.json"
    "$work/$f" Bounce "$size" 1500 < "$src/request.json"
  done
done
for f in nbody nbody5 bounce bounce5; do
  "$work/$f" < "$src/request.json"
done
```

Check for `NBody 1` or `Bounce 1500` once per workload and a final
`value ()`. Check that each harness verifies the result and prints one
successful iteration per workload. Keep the input pipe the same for all
three builds.

For each series warm up each command once. Run all six permutations of
the three builds, then repeat in reverse order. In the paired series
alternate which size comes first. Launch each command under
`/usr/bin/time -l` with pipes for input, output and errors. Read a monotonic
clock just before launch and after collecting both streams. Take the
instruction and cycle counts from the timer. Check the one-minute load
before and after each process and every half second while running.
Discard the series if it reaches 20. Observed loads were 11.22 to 16.22
rounded outwards.
