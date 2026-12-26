# Source correspondence for generated code

[Inspection](../../.x/spec/45-inspection.md) asks the toolchain to say
which emitted instructions came from a piece of source, to report a
range that was removed instead of moving to the next statement, and to
refuse a debug sidecar that belongs to another build. These tools do that
for the images C0 emits, one declared function at a time.

| Tool | Standard input | Standard output |
| --- | --- | --- |
| [origins.lyr](origins.lyr) | an S0 unit | the sidecar of the image C0 emits for it |
| [inline.lyr](inline.lyr) | a request, a sidecar and its image | the inlined image or its sidecar |
| [lookup.lyr](lookup.lyr) | a query, a sidecar and an image | one subject's records, or one refusal |
| [sizes.lyr](sizes.lyr) | roots, a sidecar and an image | the ranges each root retains, counted once |
| [profile.lyr](profile.lyr) | a request, a sidecar and its image | the image with entry traces or its sidecar |
| [report.lyr](report.lyr) | a request, that sidecar, its image and a run's output | each subject's entries out of all, or the program's own output |
| [arms.lyr](arms.lyr) | a request and an S0 unit | the unit with a probe in each case of a match and each clause, the table of these arms, a list of changes, or the unit with a switch for each of some changes |
| [cover.lyr](cover.lyr) | a request, then an image with probes or a run's output | the image that writes each arm it takes, those arms, the program's own output, or the image that has a place for its switches |
| [next_arms.lyr](next_arms.lyr) | a request and a unit in the full dialect, with the marks of the [evaluator](../../interpret/README.md) or without | the table of its arms with those that ran, or a list of changes |
| [coverage.lyr](coverage.lyr) | a request and a record for each run | the report of [`lyr test --coverage`](../../test/coverage.md) or its facts in the format of lcov |
| [mutation.lyr](mutation.lyr) | a request, results so far and the record of a run with a list of changes | the changes that need a run, or the report of [`lyr test --mutate`](../../test/mutation.md) |
| [session.lyr](session.lyr) | the program's input; arguments name the tools, a source and an output file | the profile of one run and its exit status |

The image itself comes from C0 or the pass, and the sidecar never
changes it. A stripped image runs as before. Its sidecar can be kept,
shipped or dropped separately.

## Example

C0 compiles [scale.lyr](../../../tests/compiler/inspection/scale.lyr) to a
1,399-byte image. `double` is called twice from `main` and `unused`
never. `origins` writes this sidecar for the same unit.

```text
lyren-inspect 1
target b0
image 1399 605493901
runtime 0 246
subject 137 double
span 133 175
body 246 258
subject 181 unused
span 177 223
removed
subject 229 main
span 225 333
body 258 279
end
```

`double` is declared in source bytes 133 up to 175, and records 246 up
to 258 hold its code. The runtime holds the first 246 records. C0's
reachability pass removed `unused`. That pass leaves a relocation entry
for every record and sends a removed record to the next survivor, here
the first record of `main`. Reading that entry would bind `unused` to
code it never had, so `origins` asks the pass's own live byte and writes
`removed`.

A lookup gives a byte position in the source, such as the first byte of
the line that holds a breakpoint, then the sidecar and the image.

```text
$ { printf '181\n'; cat scale.sidecar scale.b0; } | lookup
image 1399 605493901
subject 181 unused
span 177 223
removed
```

## Sidecar revision 1

A sidecar is ASCII text in LF-terminated lines. Numbers are decimal
without a leading zero and at most 4294967295. Ranges are half-open
record indices of the B0 image.

| Line | Meaning |
| --- | --- |
| `lyren-inspect 1` | Revision 1 of this format. |
| `target b0` | Ranges count records of a B0 image. |
| `image BYTES CHECKSUM` | The identity of the image, below. |
| `runtime 0 STOP` | Code before the first function, which no declaration owns. |
| `subject OFFSET NAME` | A declared function: its name's byte offset and spelling. |
| `span START STOP` | Its declaration, from `let` to the end of its last token. |
| `body START STOP` | Records of one clause group of the subject. |
| `inlined START STOP CALLER` | A copy of a group inside a function of the subject at CALLER. |
| `removed` | A clause group of the subject with no body of its own. |
| `end` | The last line. |

Subjects follow declaration order. Each span line comes right after its
subject, holds the subject's name and starts at or after the previous
span's stop, so spans never overlap and name offsets ascend. `origins`
finds the end of a declaration's last token in C0's token rows. C0
leaves names, keywords and numbers in place, so they are scanned again,
but it decodes a string over its own bytes, so a final string counts
only its opening quote. The parenthesis that C0 draws at the end of a
[block](../../.x/spec/s0/blocks.md) has no byte in the source, so the
span ends with the last token of the block. C0 gives each clause group
one row, a body or removed. A subject's ranges come first, ordered by
start, then its removed rows. A range can contain the next one when a
group was inlined into a sibling group of the same name.

### Image identity

The identity is the image's length in bytes and its Adler-32 checksum
from RFC 1950 over every byte, the header included. It tells an image
from another build apart. It is not an authenticator: anyone can make an
image with a chosen checksum, so only trusted sidecars belong next to an
image. `origins` shares the arena with C0 and S0 has no exclusive or,
so a sum without tables fits where CRC-32 does not. The suite checks the
implementation against the published example and a closed form first.

## Lookup

The query is one line of 1 to 5 digits: a byte position in the source.
It names the declaration whose span holds it. The byte after it tells
the parts apart: a sidecar starts with `l`, a B0 image with `L`. Every
check runs before the first byte of the answer, in this order: the query,
the sidecar's framing and bounds, the image's framing, the identity,
then the declaration.

| Answer, exit 0 | When |
| --- | --- |
| `image`, `subject`, `span` and its rows | The identity matches and a declaration holds the position. |
| `unavailable` | The input holds an image without a sidecar. |

| Refusal, one line and exit 1 | When |
| --- | --- |
| `malformed query@N` | The query is empty, padded or longer than 5 digits. |
| `malformed sidecar@N` | A sidecar line is malformed, out of order, out of range or missing. |
| `sidecar limit@N` | The sidecar exceeds a table below. |
| `rejected target` | The sidecar describes another target. |
| `malformed image` | The image is not a whole B0 image. |
| `image limit` | The image passes 327,684 bytes. |
| `rejected identity` | The image differs in length or checksum. |
| `no declaration at N` | Position N lies before, after or between declarations. |
| `missing image` | Nothing follows the query. |

Otherwise N is the input offset where the offending line starts. A
blank line or a comment between declarations holds no code, and a
refusal never picks the nearest declaration or a neighbouring range.

## Inlining

C0 [copies the smallest functions](../../bootstrap/c0/core/calling-convention.md#copies-of-small-functions)
to their calls itself. No row names these copies, and a function of which only
copies are left answers `removed`. The pass takes what C0 leaves.

The pass reads a request byte, `i` for the image or `s` for its sidecar,
then the sidecar `origins` wrote and the image it describes. It inlines a
function at every call when the function

- has at most 48 records,
- calls only the runtime and branches only within itself, and
- is entered only by calls to its first record from other functions.

A Call pushes the next index on the return stack and Return pops it. A
copy of the function without its final Return, put where the Call was,
runs the same operations on the operand stack and memory and falls
through to the record after the Call. Branches move with the copy, so a
branch to the Return lands on that record. Each inlined call skips the
Call, the Return and one return stack entry. Fuel and return stack depth
shrink and nothing else changes, so a program that halts within its fuel
writes the same bytes. A call in tail position is a Jump to the function. Its copy
ends with a Jump to the Return of the caller, which costs what the two skipped
records did. A function whose calls were all inlined loses its own records.

Both requests check everything and plan every site before the first
output byte, and both write through one emitter. Request `s` runs it into
the Adler-32 sums, so its identity is that of the image `i` writes. For
`scale.lyr` the pass writes 1,439 bytes, and a breakpoint on `double`'s
one clause line answers

```text
image 1439 3316195158
subject 137 double
span 133 175
inlined 251 262 229
inlined 266 277 229
removed
```

Both copies sit in `main`, whose name is at 229, and hold the 11
records `double` had before its Return. Its own body is gone.

| Refusal | When |
| --- | --- |
| `malformed request@0` | The first byte is neither `i` nor `s`. |
| `malformed sidecar@N`, `sidecar limit@N`, `rejected target` | As for the lookup. |
| `image limit`, `rejected identity` | As for the lookup. |
| `malformed image` | Bad framing, or an invalid opcode, reserved operand or target. |
| `unexpected function layout` | The bodies do not tile the records after the runtime, each ending in its sole Return. |
| `unsupported sidecar` | The sidecar has inlined rows: the pass runs once. |
| `function limit` | The sidecar names more than 4,096 functions. |
| `inline limit` | More than 4,096 sites, or more than 65,536 records out. |

On Apple silicon the pass inlined 17 calls of 7 functions in C0's own
image, among them 4 calls of the lexer's `letter`. Request `i` took
0.33 s and wrote 80,119 bytes, request `s` 0.20 s. The inlined C0
compiled its own source to exactly the checked-in image, and in three
alternating runs took 0.31 s against 0.48 s for the original. That
compares one workload and sets no performance claim.

## Size view

The size view takes a line of 1 to 16 distinct name offsets, its roots,
then a sidecar and its image. A root retains the functions of its
subject and, record by record, every function they call or branch into.
The runtime counts as one range: its call of `main` starts the program
and retains nothing for a root. Retention follows the image, so after
inlining a copy belongs to the function that holds it.

For [shared.lyr](../../../tests/compiler/inspection/shared.lyr), `left`
and `right` both call `step`. With both as roots:

```text
image 1539 2547983891
runtime 0 246 1230: left right
range 246 261 75 step: left right
range 261 273 60 left: left
range 273 285 60 right: right
union 1425
shared 1305
unique left 60
unique right 60
```

Bytes are records times five. The union counts every retained range
once, so `step` adds 75 bytes, not 150, and lists both roots. Shared
bytes are those of ranges with two or more roots, and each root's unique
bytes those that only it retains. After the inlining pass each root
holds a copy of `step`: shared bytes drop to the runtime's 1,230 and the
union grows to 1,480. B0 images have no padding.

The checks before the first output byte are the lookup's and the
pass's layout check. A root that is no declared name is refused with
`unknown subject N`, and a malformed, padded, repeated or seventeenth
offset with `malformed roots@N`.

## Entry traces

The profiling pass takes the same input as the inlining pass and writes
through the same emitter ([emit.lyr](emit.lyr)). B0 has one output stream,
so the trace shares it with the program's own bytes. [codes.lyr](codes.lyr)
divides the byte values between them, so that any run splits into the
program's bytes and the function entries, whatever the program writes.

| Bytes of a run | Meaning |
| --- | --- |
| `b` below 128 | The program wrote `b`. |
| 255, then `y` below 128 | The program wrote `128 + y`. |
| `128 + k` up to 254 | Function `k`, one of the first 127, was entered. |
| 255, `128 + j / 128`, `j % 128` | Function `127 + j` was entered. |

The pass puts a 16-record escape routine after the runtime and turns
every `Write` of the program into a `Call` of it. A value of 256 or more
reaches the routine's plain `Write` and traps there, as the program's own
`Write` did, before any byte of it is written. Function k gains its entry
code in front of its first record, a `Const` and a `Write` for each byte.
Every call and branch to that record now reaches the code first, so each
entry writes it once and then runs the function as before.
[escape.lyr](../../../tests/compiler/inspection/escape.lyr) writes 127,
128, 200, 255 and LF through `emit`, function 0. Instrumented, it writes
`main`'s 129, then `emit`'s 128 before each of its bytes:

```text
129 128 127 128 255 0 128 255 72 128 255 127 128 10
```

An entry is a call of the function or a branch to its first record, as C0 writes
it for a call of another function in tail position. A copy that C0 made of a small
function is no entry. A call of a function to itself in tail position is a jump past
the first record, so a loop counts one entry however many steps it takes. In
[fib.lyr](../../../tests/compiler/inspection/fib.lyr), `fib 10` enters
`fib` 177 times, as `2 * fib 11 - 1` predicts, and `count_down 5` enters
`count_down` once.

The instrumented image is another artifact with its own identity. Its
sidecar moves each body behind the escape routine and the entry codes in
front of it and grows it by its own code, so `double` becomes
`body 262 276`. The routine belongs to the runtime line. The sidecar of
the uninstrumented image refuses the instrumented one with
`rejected identity`. The pass refuses what the inlining pass refuses,
`unexpected function layout` also when the runtime's last record could
fall through into the routine, and `trace limit` when the added records
would pass 65,536.

### Report

The report reads a request byte, the instrumented sidecar, exactly the
image bytes it names and then everything a run wrote. Request `p` writes
the profile and `o` the program's own bytes. Before it reads the run, it
checks the pair and that the image holds the escape routine and every
entry code, with no other `Write` and no branch into them. Every byte of
the run then belongs to one code. For `scale.lyr`:

```text
image 1499 3041140825
unit entries
entries 3
own 2
subject 137 double
span 133 175
entered 2 of 3
subject 181 unused
span 177 223
removed
subject 229 main
span 225 333
entered 1 of 3
hot 2 of 3 double
hot 1 of 3 main
```

`unit entries` names what the numbers count: function entries in one
run, exactly. No clock and no sampling are involved and nothing is
dropped, since a run either splits into codes or is refused. These are
neither durations nor a build profile, which `lyr build --profile NAME`
selects. Each count comes with its denominator. `unused` has no code to
enter, so it is `removed` rather than entered zero times. `own` counts
the program's bytes. The `hot` lines repeat the ten subjects entered most
often, more entries first and then in declaration order.

Request `o` writes the own bytes as it decodes them. Run `p` first, which
checks the whole run before its first byte, so that a refusal never
follows a partial output.

Request `t` profiles an expanded [suite](../../test/README.md#function-entries)
and makes the same checks. A suite leaves main and the names that start with
`suite_` to its runner, so their entries form a line of their own and never
rank as hotspots. A hotspot ends with the offset of its name:

```text
entries 16
runner 67
hot 15 of 16 fib @9668
hot 1 of 16 suite @9778
```

`lyr test --profile` shows the file, line and column in place of the offset.

| Refusal, one line and exit 1 | When |
| --- | --- |
| `malformed request@0` | The first byte is not `p`, `o` or `t`. |
| `malformed sidecar@N`, `sidecar limit@N`, `rejected target` | As for the lookup. |
| `malformed image`, `rejected identity` | As for the lookup, and an image shorter than its sidecar says. |
| `unsupported sidecar`, `unexpected function layout` | As for the pass. |
| `not instrumented` | The routine or an entry code is missing, or another record writes or branches into them. |
| `malformed trace@N` | The code at offset N of the run is cut off or holds a byte from 128 up where one below 128 belongs. |
| `unexpected trace@N` | The code at offset N names a function the image does not have. |
| `run limit` | The run passes 4 MiB. |

The trace carries no identity of its own, so a run of another image with
as many functions would count the same way.

### Profile C0

[Suite 50](../../../tests/compiler/profile/) profiles C0 while it
compiles `scale.lyr`. C0 has far more than 127 functions, so most of them
enter with long codes, and its output is a B0 image full of bytes from 128
up. Request `o` gives back exactly the 1,604 bytes the plain C0 writes, and
the profile counts 7,046 entries:

```text
hot 2288 of 7046 word
hot 1590 of 7046 save
hot 567 of 7046 position
hot 356 of 7046 pc
hot 339 of 7046 emit
hot 322 of 7046 patch
hot 294 of 7046 peek
hot 199 of 7046 ins
hot 198 of 7046 take
hot 164 of 7046 letter
```

Instrumentation costs fuel and output. Each entry spends 2 more records,
6 past the first 127 functions. Each write spends 6 more, 14 for a byte
from 128 up, and needs one more return stack entry and two more operand
entries. A program that ran close to a B0 limit can trap only when
instrumented.
On Apple silicon with the seed lowerer, which writes one byte per call,
C0 compiling its own source wrote a run of 1,098,138 bytes in 3.2 s
against 0.5 s without instrumentation. Request `o` gave back exactly
the checked-in [compiler.b0](../../bootstrap/c0/core/compiler.b0) in
1.9 s.

The report's fuel bounds the run limit. Short entry codes cost it the
most per byte: 2.5 MB of them ran within the native fuel of one MiB of
memory and 3 MB did not. So [memory.lyr](memory.lyr) gives the report two MiB,
which come with twice the fuel. C0 compiling its own source writes a run of
2.1 MB.

### Session

`lyr profile FILE [OUTPUT]` counts the entries of one program that reads
standard input. [Its driver module](../../cli/profile.lyr) runs the steps
below with packaged builds of `origins`, `profile` and `report`, so it
needs neither tools of your own nor a directory for them. It prints the
report of request `p` and then `run completed` or `run trapped`. OUTPUT
receives the program's own bytes.

```text
$ lyr profile tests/compiler/inspection/fib.lyr < /dev/null
image 2019 1781605083
unit entries
entries 179
own 3
...
hot 177 of 179 fib
hot 1 of 179 count_down
hot 1 of 179 main
run completed
```

A dependent program is counted after its
[specialization](../dependent/specialize.md), so its offsets are those of
the specialized source. A program that [imports](../../build/packages.md#one-file)
is counted with all its files, so its offsets are those of the joined unit.

[session.lyr](session.lyr) runs every step for one program and its input:

```text
session TOOLS FILE OUTPUT < input > profile
```

TOOLS holds native builds of `c0`, `origins`, `profile`, `report` and
`lower`, and the session keeps its intermediate files there, so give
each concurrent session its own directory. The session compiles FILE
with `c0`, writes its sidecar with `origins`, instruments the image and
lowers it. On Linux `lower` writes an executable. On Darwin it writes a
Mach-O object, which the session links with `/usr/bin/ld` against the SDK
that `xcrun` names. It runs the program on standard input, asks the
report for request `p`, which checks the whole run, then for `o`. The
program's own output goes to OUTPUT, the profile to standard output and
then the run's status:

```text
$ session tools tests/compiler/inspection/fib.lyr fib.out < /dev/null
image 2019 1781605083
unit entries
entries 179
own 3
...
hot 177 of 179 fib
hot 1 of 179 count_down
hot 1 of 179 main
exit 0
```

`fib.out` then holds `55` and LF. A program that traps is a result, not
a failure: [trap.lyr](../../../tests/compiler/inspection/trap.lyr) writes `A`
before it divides by zero, and its profile ends with `exit 1`. A step
that fails stops the session with exit 1 before OUTPUT or the profile is
written. Its standard error names the step and shows what it wrote, such
as `session: c0 failed` and `E19@29` for a source with an unknown name.
The run limit of the report applies.

Build each tool once, as the [Build](#build) table lists for the three
inspection tools. `c0` is the checked-in
[compiler.b0](../../bootstrap/c0/core/compiler.b0) lowered by the seed.
`lower` is the [native backend](../backends/native/) for the host:
`linux_x64.lyr` and `lower_entry.lyr` on Linux, `darwin_macho.lyr` and
`darwin_arm64.lyr` on Darwin. The session itself is a process program:
bind `process.lyr`, `host_process.lyr`, `lyren/build/native/host.lyr` and
`session.lyr` and link the table with the host's process linker, as the
[native replay](../../../.github/workflows/check.yml) does for its
runner. [Suite 50](../../../tests/compiler/profile/) builds all of
them this way and runs sessions on Linux, and on Apple silicon with the
Darwin process linker.

On Apple silicon one session of C0 compiling `scale.lyr` took 2.9 s,
including the first run of each new executable, and its OUTPUT matched
the plain C0's image byte for byte. A session of the
[lint filter](../../lint/lint.lyr) on this directory's `report.lyr` counted
16,088 entries, 9,255 of them in `name_part`, and wrote the same empty
OUTPUT as the plain filter.

## Arms that a run takes

An arm is a case of a `match` or a clause of a function. `arms` answers request `s` with
the unit and a call of `suite_arm N` in front of the body of arm N, and request `t` with a
table that has a line for each function and each arm. Take this unit:

~~~lyren
let clamp :=
  | (n : u32) : u32 -> match n < 9 with
    | true  -> n
    | false -> 9

let main := | (_ : u32) -> write (clamp 74)
~~~

```text
f 0 5 clamp
a 1 3 0 0
a 2 5 1 1
a 3 5 1 1
```

Function `clamp` has its name in line 0 and column 5. Arm 0 is its clause, alone in list
0 and not within an arm. The arms 1 and 2 are in list 1 within arm 0, since the last
number is one more than that of the arm around. Line and column are those of the bar.
`main` belongs to the runner of a suite and has no row. The table follows the rules by
which C0 ends a match, not the indentation.

`suite_arm` returns its argument after a multiplication by 3052874387, which no other
code of a suite has. `cover` answers request `i` with an image in which each of these
multiplications calls a routine behind the program. The routine has a byte for each arm
and writes an arm once, as an escape among the output of the program. The escapes are
those of the [entry traces](#entry-traces). Requests `h` and `o` split the output into the
lines `h N` and the program's own bytes. No other record of the image moves, and its
memory grows by a MiB. An image that has 15 MiB keeps them, and its allocations end 16 KiB
earlier.

`coverage` reads for each suite a line `map`, a line for each file, the table and the
`h` lines, as the head of [coverage.lyr](coverage.lyr) lists them, and joins the suites by
file, line and column. [tests/coverage](../../../tests/coverage/) replays all three through
`lyr test`.

## Changes of the code

`arms` answers request `m` with a line for each change that a
[mutation test](../../test/mutation.md) can make. These are all for the unit above:

```text
x 1 30 0 0 147 153 true     condition becomes true
x 1 30 0 0 147 153 false     condition becomes false
x 1 32 0 0 149 150 < 1 +     < becomes <=
x 1 34 0 0 151 152 10    9 becomes 10
x 3 16 2 0 239 240 10    9 becomes 10
```

The numbers are line, column and arm, then 1 if the change stands in the pattern or the
condition of the arm and 0 if in its body. Then come the first byte that it replaces and
the one behind the last, both counted in the answer to request `s`, and the new text. A
tab stands before the last field, which is for the report. [mutants.lyr](mutants.lyr) has
the rules.

Request `g` is followed by rows such as `x 151 152 10`, which leave out the four fields in
front of the bytes, then a line with a dot and the unit. The answer is the unit with a
switch at the place of each row. This has the last two rows above:

```text
//++
    | false -> (match suite_chosen () with | 2 -> 10 | _ -> 9)
```

The first line has a sign for each row: `+` if it has a switch and `-` if it needs a
program of its own. As the only row of a request it gets the sign `=`, and the unit has
the change without a switch. [switches.lyr](switches.lyr) has the rules, and
[switched.lyr](switched.lyr) writes the unit. The input of such a program starts with five
bytes: the number of the change, or 0 for none, and how many turns the run may take, low
byte first. A change can make a loop endless, so a function that calls itself or one above
it takes a turn when it starts. A run without a turn left writes 255 and 0 and stops. Any
other run that comes to its end writes the turns that are left as its last four bytes.

These two numbers stand in the first bytes of the arena, and S0 cannot name a place. So
the unit asks for memory of a size that nobody means, and `cover` puts the place there:
request `p` keeps every access as C0 writes it, for the
[lifter](../../../coda/lift/README.md), and request `q` gives the direct way to them, for
a lowerer that compiles record by record. [turns.lyr](turns.lyr) has its routine for a
turn.

`next_arms` does both for the full dialect, on the tree of the
[parser](../../syntax/). Request `t` is followed by what request `T` of the evaluator gives
behind the steps, and by the source. It writes the table and the `h` lines at once, since
the source has no probes. Request `m` is followed by the source, and
[next_changes.lyr](next_changes.lyr) has the rules. Types with parameters and `main` have
no rows.

`mutation` takes request `c` with the results so far, a line with a dot, the record of
the suite and its changes, and writes those that need a run. Request `r` takes all results
and writes the report. The head of [mutation.lyr](mutation.lyr) has both formats.

## Bounded traces

[trace.lyr](trace.lyr) records events into storage the caller provides,
for code that must neither allocate nor block while it records, such as
an interrupt handler. The storage holds the capacity, the stored count
and the lost count, then one word per event, so its size fixes the
capacity. `trace.record` keeps an event while there is room and returns
1. In a full trace it leaves the stored events alone, counts one more
loss and returns 0. The loss count stops at 4294967295 instead of
wrapping. A report gives the kept events with their denominator, such as
`kept 4 of 10, lost 6`.

The [cost report](../README.md#effects-and-arena-cost) of the library
lists its `record` with no effect, no allocation request and no
arena bytes: it cannot allocate, and it neither reads nor writes, the
only B0 operations that can block. S0 has no interrupts, so the suite
calls the recorder directly.

## Limits and cost

| Bound | Value |
| --- | --- |
| Line before its LF | 320 bytes |
| Name | 1 to 255 printable bytes without a space |
| Subjects, rows | 4,096 and 8,192 |
| Name bytes | 65,536 |
| Image | 4 header bytes and 1 to 65,536 records |

The lookup reads each input byte once into tables of fixed size and stops
at the first byte past a bound. It finds a subject by bisection and
computes the checksum once.

`origins` accepts every unit C0 accepts for an executable, within C0's
own limits and these: 512 functions and 4,096 bytes of names. It gives C0
16,000 bytes less of arena than C0 has, so a unit whose clause groups need
those fails here with C0's E56. The layout file of the C0 core sets the other
limits. The packaged `origins` has layout_wide.lyr, like the `c0_wide` that
compiles for `lyr profile`.
Its own failures print one line starting with `origins:` before any
sidecar byte.

On Apple silicon, `origins` read C0's own 62,603-byte source plus its
entry in 0.19 s and wrote a 6,121-byte sidecar of 156 subjects. C0 took
0.55 to 0.66 s for the same unit, mostly writing 78,679 image bytes one
at a time. The sidecar's identity matched the checked-in
[compiler.b0](../../bootstrap/c0/core/compiler.b0).

## Build

Join the modules that a tool uses and then its main file with
[join.sh](../../../.x/join.sh). Compile the result with C0 and lower it as an
ordinary program. In this table the reader stands for the modules
`words identity say meta sidecar`. The files of the
[C0 core](../../bootstrap/c0/core/) are no modules yet, so for `origins` the
files after the modules go behind `--`.

| Tool | Modules | Files after them |
| --- | --- | --- |
| `origins` | `identity` | `origins.lyr`, the C0 core |
| a traced program | `trace` | the program |
| `inline` | the reader, `functions emit inline` | `inline_main.lyr` |
| `lookup` | the reader | `lookup.lyr` |
| `size` | the reader, `functions` | `sizes.lyr` |
| `profile` | the reader, `functions emit codes` | `profile.lyr` |
| `report` | the reader, `memory functions codes` | `report.lyr` |
| `arms` | | `arms.lyr`, `mutants.lyr`, `switches.lyr`, `switched.lyr`, the C0 core |
| `cover` | `words say codes turns` | `cover.lyr` |
| `next_arms` | | the files of [next_arms.files](next_arms.files) |
| `coverage` | `words say hits lcov` | `coverage.lyr` |
| `mutation` | `words say hits` | `mutation.lyr` |
| `session` | | `process.lyr`, `host_process.lyr`, `lyren/build/native/host.lyr`, `session.lyr`, bound and linked |

[Suite 42](../../../tests/compiler/inspection/) builds all of them and
replays the [inspection scenarios](../../.x/tests/inspection.jsonl).
[Suite 50](../../../tests/compiler/profile/) runs the profiler on escaped
output, recursion and C0 itself.

## Not yet

- A breakpoint resolves to a whole declaration, so every line of a
  function maps to all of its records. C0 records no source offset for an
  instruction, so a statement or a line has no range of its own yet.
- Inlining runs once, on leaf functions. Specialization and suspension
  states do not carry the relation yet.
- Ranges count B0 records. Native lowering, load bias, DWARF 5 and
  source maps for Wasm are not connected.
- Variable locations and value reconstruction, the `lyr inspect` command
  and the editor are missing.
- Sampling, clocks and their reports are missing. The bounded trace has
  no interrupt to drive it, and an entry trace carries no identity of
  its own.
