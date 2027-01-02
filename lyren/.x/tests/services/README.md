# Service programs

These programs run the traversal and transfer rows of
[services.jsonl](../services.jsonl) through the
[traversal library](../../../bootstrap/traversal/) and the
[exact transfers](../../../bootstrap/io/io.lyr). Each one is joined after
[operations.lyr](../../../std/num/shifts/operations.lyr), the library and
[io.lyr](io.lyr), compiled with C0 and run natively. Its output must match the
`.out` file of the same name. The
[CLI suite](../../../build/tests/executable.lyr) builds every program
below as a release product on each workspace replay and requires exit
status 0, an empty stderr and exactly that output.

| Program | Row | Observed |
| --- | --- | --- |
| [span.lyr](span.lyr) | services_span | `collected 4,16,36` after 6 pulls |
| [sink.lyr](sink.lyr) | services_sink | `sunk 56` after 6 pulls |
| [bounded.lyr](bounded.lyr) | services_bounded | `filled 4,16`, residual `36`, 3 + 3 pulls |
| [zero.lyr](zero.lyr) | services_zero | `filled 0`, no pulls |
| [arena.lyr](arena.lyr) | services_arena, run-time part only | `collected 4,16,36` in three caller words |
| [differential.lyr](differential.lyr) | all of the above | 864 trials agree with a direct scan |
| [space.lyr](space.lyr) | none | 92,683 pulls in C0's arena |
| [long.lyr](long.lyr) | none: iter.collect, iter.collect_in | `collected 20000 words, first 0, last 19999` in constant call depth |
| [read.lyr](read.lyr) | services_read | `premature end after 3` after reads of 2, 1 and 0 at offsets 0, 2 and 3 |
| [write.lyr](write.lyr) | services_write | `write stalled after 2`, the writer holding `wx` |
| [bad_count.lyr](bad_count.lyr) | services_bad_count | `count 6 rejected after 0` for a five-byte region |
| [counter.lyr](counter.lyr) | services_counter | `ffffff ff00000000` for reads of 3 and 5 bytes from seed `ffffffff` |
| [stdio.lyr](stdio.lyr) | services_read and services_write over the process's streams | `premature end after 2` for a read of 5 at the end of [stdio.in](stdio.in) |
| [read_once.lyr](read_once.lyr) | none: io.read | `up to 3` for a reader that reports 3 for a region of 5, `up to 4` and then `up to 0` from [read_once.in](read_once.in) |
| [flush.lyr](flush.lyr) | none: io.flush | `hold e: full`, then `wrote 4 at 0, complete, held 0` for a writer over four bytes holding `abcd` |
| [entropy.lyr](entropy.lyr) | crypto_short and crypto_entropy of [crypto.jsonl](../crypto.jsonl), run-time parts | `incomplete, premature end after 5, no bytes` for 5 of 8 bytes; `refused` without a service |
| [sample.lyr](sample.lyr) | none: random.distribution.sample | `5,6,1,2,3,4` for a die `uniform (1, 7)` from seed 0, which rejects the words 0 to 3 |

The first line of a row program names its row and repeats its scenario.
Each program also runs adjacent cases: empty and reversed spans, a
filter that rejects everything, a product sink, overflow of an item and
of a sink, a fill that drains its source and one that fails after one
word. A counted stage sits outermost, so the pulls it reports are every
pull the consumer made.

[differential.lyr](differential.lyr) compares `collect`, the sum sink and
`fill_into` at capacities 0 to 5 against a scan that uses no traversal,
for spans [0..7, 0..11), divisors 1 to 3 and three transforms. It checks
the items, the totals, the pulls of each consumer and that a fill and a
collection of its residual pull exactly as often as one collection.
Mutating the library to pull once more when its slots are full gives
4,446 disagreements, and letting a span emit its end gives 7,158.
[space.lyr](space.lyr) traps, without output, once each pull allocates
twelve bytes. [long.lyr](long.lyr) collects 400, 1000 and 20000 words
into growing regions, the 20000 even words of [0, 40000), 90000 words
into a fixed region of the caller, and fails with `region full after
100` for 101 words in 100 slots. Before the collection looped in one
function, the call through a second one per item trapped without output
at 400 words.

The transfer programs also join the
[exact transfers](../../../bootstrap/io/io.lyr) and
[transfer_io.lyr](transfer_io.lyr) after io.lyr. Each case drives one
transfer with a scripted provider: `moves n` copies up to n bytes
between the offered range and the provider's buffer and reports n,
which may exceed the offer, and `fails c` reports failure code c. A line
lists each call with the offset it was offered, the outcome, and the
region a reader filled or the bytes a writer kept, with a dot for a zero
byte. The expected lines were derived by hand from the rules in io.lyr
before the first run. Controls: treating zero progress as completion
prints `complete` for the services_read row; dropping the count check
leaves four bad_count cases at `script ended`; offering offset zero to
every read leaves `[cb...]` in the row's region.

[stdio.lyr](stdio.lyr) uses `stdio_transfer`, the standard input and
output provider of io.lyr, and reads its input: the CLI suite gives it [stdio.in](stdio.in), the seven bytes `abcdefg` without a
newline. Reads of 3 and 2 bytes complete, a read of 5 ends as
`premature end after 2` holding `fg`, an empty region reads nothing, a
read after the end ends after 0 bytes, and a write_all of `xyz` to
standard output completes with its bytes in the line. A provider that
reports the offered count at the end of input turns both premature ends
into `complete`.

[read_once.lyr](read_once.lyr) makes the one call of io.read with the
same scripted readers and then with standard input, which the CLI suite
gives [read_once.in](read_once.in), the seven bytes `abcdefg`. A count
of 3 for a region of 5 ends the read at index 3, a count of 5 fills it,
and 0 for an empty input is the end. A count of 6 for 5 bytes is
rejected even though the reader wrote all five, a failure code is the
reader's, and an empty region reads up to 0 or rejects a count of 1.
From standard input, reads of 3 and 5 end at 3 and 4, and the next read
of 2 ends at 0 because the input has ended. Controls: trusting the count
turns both rejections into `up to 6` and `up to 1`, and reporting the
offered count from standard input gives `up to 5` and `up to 2`.

[flush.lyr](flush.lyr) holds bytes in a writer over four bytes and
flushes them through the same scripted writers, printing each call, the
flush's outcome and what the writer still holds. `ab` and `cd` fit, `e`
does not until a flush to a writer that takes four bytes empties it. A
writer that takes 3 and then 0 stalls the flush after 3, and the next
flush offers only byte 3; one that takes 2 and then fails with 7 leaves
2 held, and the next flush offers bytes 2 and 3. An empty writer
flushes without a call, and five bytes never fit in four. A count of 5
for 4 bytes is rejected after 0, so the next flush offers all four again
and this writer, which kept them, ends with `abcdabcd`: a rejected count
says only that none of the call's bytes count. Last, `xy` and `z` flush
to standard output inside the line. Controls: restarting a stopped flush
at byte 0, or offering every flush from byte 0, changes the stalled and
failing lines.

[entropy.lyr](entropy.lyr) joins [requests.lyr](requests.lyr)
after the transfer library and drives each request with a scripted
service that holds the bytes a1 b2 c3 d4 e5 f6 07 18 29. For
crypto_short, a service that gives 5 of 8 bytes and then 0 ends the
request incomplete after 5 and hands out no bytes. For crypto_entropy, a
target without a service refuses the request without a read. One read
and two reads of 3 and 5 hand out a1b2c3d4e5f60718; a failure with code 9
after 4 bytes and a count of 9 for 8 hand out nothing; an empty request
is complete without a read; a caller that stops after 3 bytes gets an
incomplete result. Controls: reading although no service is declared
turns the crypto_entropy line into secure bytes, and handing out the
region of a stopped read gives `secure bytes a1b2c3d4e5000000` for
crypto_short, the predictable padding the row forbids.

[counter.lyr](counter.lyr) joins the
[deterministic generators](generators.md#deterministic-generators) after io.lyr and
prints each read in hex. Besides the row it reads across several words
of a zero seed, reads a word with distinct bytes and its successor, takes
single bytes across a word boundary, makes an empty read that steps
nothing, reads one stream twice, steps through the wrap from
4294967294, and refuses seeds of 3, 5 and 0 bytes. Controls: a stream
that drops the held bytes on each call prints `ffffff 0000000001` for
the row, and one that writes the most significant byte first leaves the
row unchanged but changes five adjacent cases, starting with
`04030201 04030202`. A build configuration draws from the same generator while
it is evaluated, in the [seeded case](../build/README.md#observations).

[sample.lyr](sample.lyr) joins generators.lyr in the same way. No row covers
sampling, so it follows the uniform item of
[library profile 1](../../spec/19-services.md#required-operation-contracts):
2^32 mod 6 is 4, so a die from seed 0 rejects the words 0 to 3 and
throws 5, 6, 1, 2, 3 and 4. A budget of 4 runs out on the rejected words
and a budget of 1 then throws 5 from where they ended, and a budget of 0
draws nothing. A width of 8 divides 2^32 and rejects nothing across the
wrap, a width of 1 always gives its low end, and the ranges [5, 5) and
[7, 3) fail as empty without drawing. A width of 2^31 + 1 rejects the
2147483647 smallest words, so 1000 draws from 0 run out and the word
2147483647 is the first item; a width of 2^32 - 1 rejects only word 0,
and the range [4294967290, 4294967295) ends at the last word. 6000
throws from 0 give each face 1000 times. Every expected line was derived
by hand before the first run. Controls: sampling without rejection
throws `1,2,3,4,5,6` from seed 0, and drawing again from the same state
after a rejection makes every die sample `draws exhausted`; each changes
7 of the 14 lines.

## Services of a target

The rows services_target and services_runtime are about programs that a target
must accept or refuse before they run. The
[configuration suite](../../../../tests/compiler/build/services.lyr) checks
them with a [package](../../../../tests/compiler/build/services/.config.lyr) of
three programs. A program does its work in a child process on Linux and in
place for WASI, which has no processes. S0 has no comptime branch inside a
program. So the configuration makes the choice, in a function from a system to
the library that isolates the work. The program optional chooses while it runs.
It starts a process only for the input `c`, but it holds both arms.

| Program | Row | Observed |
| --- | --- | --- |
| wasi | services_target | Its plan names no process service, C0 compiles it alone and the emitter for WASI writes the module |
| linux | the other arm of the same function | It runs with the process linker of the host, and the emitter for WASI refuses it |
| optional | services_runtime | It runs on the host with the input `c` and with none, and the emitter refuses it like linux |

A refusal has exit status 1 and no output, so there is no module to run. The
binder writes the table of the services that a unit declares, called or not,
and the emitter takes only an image without one. Both arms of optional print
the same, so the suite does not show which one ran.

`lyr build` compiles with C0 alone, without the binder. C0 leaves a process
service as a trap, so the driver does not refuse a missing one yet.

## Replay

From the repository root on Apple silicon, set `LOWER` to the seed
lowerer and `C0` to the native compiler it makes from
[compiler.b0](../../../bootstrap/c0/core/compiler.b0), then in Bash:

```
work=$(mktemp -d)
lib="lyren/std/num/shifts/operations.lyr lyren/bootstrap/traversal/stages.lyr"
lib="$lib lyren/bootstrap/traversal/stateful.lyr lyren/bootstrap/traversal/traversal.lyr"
lib="$lib lyren/bootstrap/traversal/sinks.lyr"
lib="$lib lyren/.x/tests/services/io.lyr"
sdk=$(xcrun --sdk macosx --show-sdk-path)
for name in span sink bounded zero arena differential space; do
  bash .x/join.sh $lib "lyren/.x/tests/services/$name.lyr" > "$work/$name.lyr"
  "$C0" < "$work/$name.lyr" > "$work/$name.b0"
  "$LOWER" < "$work/$name.b0" > "$work/$name.o"
  ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" \
    -lSystem -o "$work/$name" "$work/$name.o"
  "$work/$name" < /dev/null | cmp - "lyren/.x/tests/services/$name.out"
done
```

For read, write, bad_count, stdio, read_once and flush, add `lyren/bootstrap/io/io.lyr`,
`lyren/.x/tests/services/generators.lyr` (the CLI suite joins it there too, to keep both joinable) and
`lyren/.x/tests/services/transfer_io.lyr` to the end of `lib`, and for
counter and sample add `lyren/.x/tests/services/generators.lyr`. Run stdio with
`< lyren/.x/tests/services/stdio.in` instead of `/dev/null`, and
read_once with its own `read_once.in`.
A C0 rejection appears as `E<code>@<offset>` at the start of the `.b0`
file. The differential program takes about 0.22 s and the space program
about 0.42 s of user time on an M-series Mac, within the native fuel.

## Collection in Full

[Suite 41](../../../../tests/compiler/placement/README.md#collection-restrictions)
checks services_alloc with `env.std.iter.pull.collect` and a control that
uses `collect_in`. It also checks a bounded traversal with two fixed slots
under `no_alloc`. This uses `next` and `try_push` directly. The general
`fill_into` implementation still uses a guarded dynamic push.

## Not covered

The rows services_clock and services_io have no program,
nor does crypto_comptime; crypto_entropy's static part is the E11 that the
[page of the requests](generators.md#secure-entropy) describes, not a
program, and S0 has no live host entropy service, so entropy.lyr scripts
one.
The no_alloc and no_heap parts of services_bounded and services_arena
are static capability checks. C0 performs none, and
the [generator](../../../generate/README.md) checks them only for the
Lyren programs it translates, which these are not. So these
programs show only that `fill_into` and `collect_in` stay in the
caller's region.

read.lyr, write.lyr and bad_count.lyr check the progress protocol with the
programs' own scripted providers. stdio.lyr and read_once.lyr use real
standard input and output, which never return a short count except at the end of input,
never overreport and never fail without a trap. S0 cannot hold the
region exclusively during a call, and no provider's effects are
tracked.
