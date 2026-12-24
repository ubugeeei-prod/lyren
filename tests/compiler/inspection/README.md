# Inspection replay

Suite 42 runs the [inspection scenarios](../../../lyren/.x/tests/inspection.jsonl)
through the [inspection tools](../../../lyren/compiler/inspect/).
[main.lyr](main.lyr) builds every tool of `lyren/compiler/inspect` and a
checksum probe with the suite's C0, which also compiles the fixtures. Each case
runs a tool on a prepared input, checks the exit status, an empty stderr
and the answer's shape, and adds the case's name, standard output and
status to a listing. Seven groups of cases each run in a process forked
from the small starting arena: the checksum, the C0 builds
([replay.lyr](replay.lyr)), the inlining pass ([inline.lyr](inline.lyr)), C0
inlined by the pass, the bounded trace ([trace.lyr](trace.lyr)), the size
view ([sizes.lyr](sizes.lyr)) and the entry trace ([profile.lyr](profile.lyr)).
The entry trace helpers in [entries.lyr](entries.lyr) are shared with
suite 50.

| Fixture | Program |
| --- | --- |
| [scale.lyr](scale.lyr) | `double` called twice, `unused` never; prints `@` |
| [scale_edit.lyr](scale_edit.lyr) | One constant changed: the same image length, other bytes |
| [scale_steps.lyr](scale_steps.lyr) | The bodies of `scale.lyr` in blocks: the same image |
| [kept.lyr](kept.lyr) | `main` calls `unused`, which therefore stays |
| [high.lyr](high.lyr) | A program with 4 MiB, which its inlined image keeps |
| [overload.lyr](overload.lyr) | Two clause groups of `width`; C0 drops the first |
| [clamp.lyr](clamp.lyr) | A branching function called twice; prints `94` |
| [trace_fill.lyr](trace_fill.lyr) | Fills bounded traces past, exactly to and without capacity |
| [trace_grow.lyr](trace_grow.lyr) | Recorders that allocate or write when full |
| [shared.lyr](shared.lyr) | `left` and `right` both call `step`; prints `A!` |
| [escape.lyr](escape.lyr) | Writes 127, 128, 200, 255 and LF through `emit` |
| [fib.lyr](fib.lyr) | `fib 10`, 177 calls, and a tail-recursive loop; prints `55` |
| [trap.lyr](trap.lyr) | Writes `A`, then traps dividing by zero |

The cases cover these observations.

- **Checksum.** [adler_main.lyr](adler_main.lyr) must print the Adler-32
  values of no input, `abc` and the published example `Wikipedia`, and
  the closed form of 5,000 bytes of 255.
- **Without metadata.** Every C0 image and every inlined image runs as a
  program without any sidecar, and each inlined program prints what its
  C0 build prints. A lookup on an image without a sidecar answers
  `unavailable`.
- **Ranges.** `double` and `main` keep their records. `unused` answers
  `removed` and no range, although C0's relocation entry for it points at
  the first record of `main`. In the kept build `unused` has a range. A
  breakpoint at `double`'s clause line gets the same answer as its name.
  When C0 drops the first clause group of `width` and keeps the second,
  the kept range still precedes the removed row, as the format requires.
- **Blocks.** `scale.lyr` with its bodies in blocks has the same image.
  The last byte of each block names its declaration. The byte behind it,
  a line break or the blank in front of a comment, names none.
- **Inlining.** After the pass, `double` answers two inlined rows and
  removed. Both copies lie in `main`'s body, name `main` as their caller,
  and hold exactly the records of `double` before its Return in the C0
  image. The two copies of `clamp` keep their branches inside themselves.
  `unused` stays removed and the inlined sidecar refuses the C0 image.
- **Self-hosting.** C0 inlined by the pass compiles its own source to the
  checked-in `compiler.b0`. The listing keeps the inlined compiler's
  identity and its count of copies.
- **Loss.** Ten events into room for four keep the first four and count
  six lost, each line with its denominator. A full trace loses nothing
  more than the extra events, a trace without room loses all, and a loss
  count at its top stays there. The cost report built from
  `lyren/compiler/cost.lyr` lists `trace.record` with no effect and no
  allocation, while it lists the recorders of `trace_grow.lyr` with
  `{alloc}` and `{write}`.
- **Sharing.** With `left` and `right` as roots, `step` lists both roots
  and the union counts it once. The suite computes the expected union and
  shared bytes from the sidecar's own runtime and body rows. `left` alone
  shares nothing. After the inlining pass only the runtime is shared.
- **Identity.** The scale sidecar with the edited image and with the kept
  image, which is longer, is refused with `rejected identity`. So is the
  image with entry traces, which has a sidecar of its own: `double`'s
  body there starts where it did and is two records longer.
- **Entry traces.** The instrumented scale and clamp programs write their
  own bytes unchanged. Their entry codes, split apart from the report,
  count `main` once and the callee twice, and clamp's branches still land
  inside it. The report of the scale run gives `double` 2 and `main` 1 of
  3 entries, `unused` removed, not zero, and both again as hotspots. It
  refuses the C0 build, which has no entries, a cut image, an unknown
  request and a code that names no function. Suite 50 in
  [../profile](../profile/) covers escaped output, recursion, C0 itself
  and the run limit.
- **Refusals.** A position in the leading comment or on the blank line
  after `double`, a malformed query, eight edits of the scale sidecar, a
  missing end line, a partial or missing image and one byte past the
  largest image each give one line and exit 1. One of the edits is a row
  that starts at 4294967295, where the next number would be 0.
  The pass refuses an unknown request, a foreign image, its own output and
  an invalid opcode whose sidecar identity was made to match. The size
  view refuses a padded, repeated or seventeenth root, a root that is no
  declared name and a foreign image. The profiling pass refuses an
  unknown request, a foreign image and a sidecar of an inlined image.
- **Names.** A 255-byte function name goes through `origins` and back out
  of the lookup. `origins` refuses a 256-byte name, which no reader would
  take, before it writes a sidecar byte.

A row is realized when a case of the same name ran. The others are listed
as pending. The whole listing must match [rows.txt](rows.txt), so every
range and offset there comes from the tools.

On Darwin, build the runner as CI does, with the binder and the Darwin
process linker, and replace `build` in a private copy of
`tests/compiler/native/run.lyr` so that it lowers to a Mach-O object and
calls `/usr/bin/ld`. Put `c3` and `lower3` in the directory you pass as
the second argument.
