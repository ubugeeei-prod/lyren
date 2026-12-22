# Inspection replay

Suite 42 runs the [inspection scenarios](../../../lyren/.x/tests/inspection.jsonl)
through the [inspection tools](../../../lyren/compiler/inspect/).
[replay.lr](replay.lr) builds `origins`, `lookup` and a checksum probe
with the suite's C0, then compiles the fixtures with the same C0. Each
case runs a tool on a prepared input, checks the exit status, an empty
stderr and the answer's shape, and adds the case's name, standard output
and status to a listing.

| Fixture | Program |
| --- | --- |
| [scale.lr](scale.lr) | `double` called twice, `unused` never; prints `@` |
| [scale_edit.lr](scale_edit.lr) | One constant changed: the same image length, other bytes |
| [kept.lr](kept.lr) | `main` calls `unused`, which therefore stays |
| [overload.lr](overload.lr) | Two clause groups of `width`; C0 drops the first |

The cases cover these observations.

- **Checksum.** [adler_main.lr](adler_main.lr) must print the Adler-32
  values of no input, `abc` and the published example `Wikipedia`, and
  the closed form of 5,000 bytes of 255.
- **Without metadata.** The scale and kept images run as programs without
  any sidecar. A lookup on an image without a sidecar answers
  `unavailable`.
- **Ranges.** `double` and `main` keep their records. `unused` answers
  `removed` and no range, although C0's relocation entry for it points at
  the first record of `main`. In the kept build `unused` has a range.
  When C0 drops the first clause group of `width` and keeps the second,
  the kept range still precedes the removed row, as the format requires.
- **Identity.** The scale sidecar with the edited image and with the kept
  image, which is longer, is refused with `rejected identity`.
- **Refusals.** A name that is not declared, a malformed query, six
  edits of the scale sidecar, a missing end line, a partial or missing
  image and one byte past the largest image each give one line and exit 1.
- **Names.** A 255-byte function name goes through `origins` and back out
  of the lookup. `origins` refuses a 256-byte name, which no reader would
  take, before it writes a sidecar byte.

A row is realized when a case of the same name ran. The others are listed
as pending. The whole listing must match [rows.txt](rows.txt), so every
range and offset there comes from the tools.

On Darwin, build the runner as CI does, with the binder and the Darwin
process linker, and replace `build` in a private copy of
`tests/compiler/native/run.lr` so that it lowers to a Mach-O object and
calls `/usr/bin/ld`. Put `c3` and `lower3` in the directory you pass as
the second argument.
