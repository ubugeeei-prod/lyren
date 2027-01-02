# Check the listing verifier

[Suite 39](README.md) compares the complete row listing twice. The controls
run `request --verify PATH` on the comparator's output before printing it.
The native driver independently compares the captured file. A standalone
replay can take a subset of the rows, so only `controls --suite` asks for
this full listing check.

The [filter](request.lyr) reads stdin and the reference file into separate
8192-byte buffers. A short read can arrive before EOF, especially on a
pipe. It fills each buffer until full or EOF, then compares lengths and
bytes. After two equal full chunks it reads again. Two equal short chunks
finish the comparison, including two empty chunks at an exact boundary.

## Seed inputs

The [parser](../../../lyren/syntax/arena_layout.lyr) accepts up to 524287 source
bytes after `I`. This is enough for the request filter to import both
the filesystem and process libraries. The [driver](replay.lyr) copies
the full sources in order, including comments. The modules of `std`
already close themselves. Append the module header for each package file.
The seed needs no external source joiner.

Build the request filter once with the native tools. Give the three
checker and settler requests different prefixes and keep the checked
image as `defaults-known`. Before building the observer, the driver runs
`request --verify-seed DIR/` on all five inputs. Later builds reuse
`defaults-table`, `defaults-solved` and the generator and binder files.
The [observer](observe.lyr) still accepts `--verify-seed DIR/` through
the [same implementation](pipeline.lyr). Both stop at the first failing
pipeline and preserve its exit status.

1. Run `C` with `defaults-tree` on stdin. Compare with `check-next-request`.
2. Run `C defaults-tree` with `defaults-known` on stdin. Compare with
   `settle-next-request`. The settler can accept the checked image
   without reading the tree. The comparison must reach the end.
3. Run `E defaults-tree` with the same stdin. Compare with
   `solve-next-request`. Only the first byte differs from step 2.
4. Run `P` with `defaults-tree` on stdin, then `defaults-table` and
   `defaults-solved` as file arguments. Pipe the result to `--verify`
   against `defaults-generate.in`. Compare the header byte `P`, the
   memory exponent 24, every NUL in the tree, table and solutions,
   and the exact end of input.
5. Run `--runtime defaults-runtime.lyr` on `defaults-program.lyr`.
   Pipe the result to `--verify` against `defaults-full.lyr`, the
   original input to the wide binder. The [seed join](../native/units.lyr)
   inserts one LF even if the runtime already ends in LF.

Both processes in each pipeline must exit zero with empty stderr.
The [controls](probes/probes.lyr) change the exponent and exchange
two equal-length parts after a tree containing NUL. Each mismatch
must name the reference on stderr and leave stdout empty. The runtime
control ends a 65538-byte sample in NUL and LF, then checks the
separator and all following bytes.

The [builder controls](seed.lyr) run in `groups DIR/ --destruction`
after the saved image checks. The request filter uses
`--seed-trial DIR/` to make a new `defaults-seed-N` directory under DIR
and link only `defaults-prefix` from its parent. On an occupied name
it tries the next number. The controls request two paths and require them
to differ. The test runner owns both directories. Each trial also has a
private `defaults-bind` script that echoes stdin through the local filter.

Test the request filter in the first directory and the observer in the
second. In each, truncate the checker request just before NUL.
Repair it, then truncate the settle request after the checked image.
Repair that too and give the solve request a C instead of E. At each
step the next file is absent. Require exit 1, empty stdout and exactly
the two stderr lines naming the first mismatch and its pipeline.

After these checks, `controls --pins` requests a third trial for `--bind`.
The substitute binder must echo its input and exit zero without a runtime.
Run each builder with the missing runtime and require a copy diagnostic,
empty stdout and exit 1. Then supply a runtime ending in LF. The binder
returns 37 and the builder must preserve that status and output the runtime,
one more LF and the program, including bytes past both NULs. A surplus
argument must give exit 1 with both streams empty. The same binder would
return 37 if launched. Finally truncate the runtime. Both builders must
now succeed with exactly one LF before the program and no diagnostics.

To test early failure, use the [local build](README.md#run-on-apple-silicon)
and a fresh directory. Supply the complete checker request and only
the checked image after the second header. The comparison must fail
there, before looking for the missing solve request.

```bash
set -eo pipefail
trial=$(mktemp -d "$w/seed.XXXXXXXX")
ln -s "$(cd "$w" && pwd)/request" "$trial/defaults-prefix"
printf 't\0ree' > "$trial/defaults-tree"
printf 'known' > "$trial/defaults-known"
{ printf C; cat "$trial/defaults-tree"; } > "$trial/check-next-request"
printf Cknown > "$trial/settle-next-request"
status=0
"$w/observe" --verify-seed "$trial/" > "$trial/out" 2> "$trial/err" || status=$?
test "$status" = 1
test ! -s "$trial/out"
{
  echo "listing differs from $trial/settle-next-request"
  echo 'defaults settle-next-request pipeline failed'
} | cmp - "$trial/err"
```

## Boundary checks

The [request checks](probes/probes.lyr) run through `controls --suite`.
They compare a pipe with a staged file at 8192 bytes, then add NUL
and LF and compare again. They also compare the 65538-byte copy sample.
Each comparison must succeed without printing anything. The row listing
fits in one chunk. The pin listing spans more than one, so checking
the complete suite exercises the read after the first full chunk.

With the same 8192-byte prefix, the controls also end the file first,
end stdin first and change the byte after NUL from LF to `X`. All three
must exit 1, leave stdout empty and name the reference file on stderr.
The controls use `/bin/sh` to redirect those streams separately because
`process.output` inherits stderr. Paths are passed as arguments.

The empty reference matches empty stdin and differs from a single byte.
With empty stdin, a path below that regular file and the suite directory
itself must both fail with `cannot compare listing with` and the path.
This checks that neither an open error nor a read error acts as EOF or
as a byte mismatch. Both failures must leave stdout empty.

After the [local build](README.md#run-on-apple-silicon), use the same
`w` and run from the repository root. Compare the exact boundary against
one extra byte in either direction, then change just the first byte after
a full chunk. The inputs include NULs. A missing file must report an I/O
failure separately from a mismatch.

```bash
set -eo pipefail
probe=$(mktemp -d "$w/listings.XXXXXXXX")
head -c 8192 /dev/zero > "$probe/full"
for byte in a b; do
  { cat "$probe/full"; printf '%s' "$byte"; } > "$probe/$byte"
done
for name in full a b; do
  "$w/request" --verify "$probe/$name" < "$probe/$name" \
    > "$probe/out" 2> "$probe/err"
  test ! -s "$probe/out"
  test ! -s "$probe/err"
done
for pair in full:a a:full a:b a:missing; do
  expected="$probe/${pair#*:}"
  status=0
  "$w/request" --verify "$expected" < "$probe/${pair%:*}" \
    > "$probe/out" 2> "$probe/err" || status=$?
  test "$status" = 1
  test ! -s "$probe/out"
  case "$pair" in
    a:missing) echo "cannot compare listing with $expected" ;;
    *) echo "listing differs from $expected" ;;
  esac | cmp - "$probe/err"
done
```

## Pin collection

After the native row check, the driver runs `controls --pins DIR/`.
The controls run `groups DIR/` into `DIR/defaults-pins.out`. They wait
for a zero status before feeding that file to `request --verify` with
`tests/compiler/defaults/pins.txt` as the reference. The file stays
available for the independent native check. Only a matching listing
allows the [destruction checks](pins.md) to run. The controls do not print
the pin listing. The standalone group still writes it to stdout.

With the same `w`, check that even a complete listing cannot mask a
failed group. Then append one byte and let the group succeed.

```bash
set -eo pipefail
trial=$(mktemp -d "$w/pins.XXXXXXXX")
ln -s "$(cd "$w" && pwd)/request" "$trial/defaults-prefix"
cat > "$trial/defaults-groups" <<'GROUP'
#!/bin/bash
cat tests/compiler/defaults/pins.txt
if test -f "$1/extra"; then
  printf '\0'
else
  exit 47
fi
GROUP
chmod 700 "$trial/defaults-groups"
status=0
"$w/controls" --pins "$trial/" > "$trial/out" 2> "$trial/err" || status=$?
test "$status" = 47
test ! -s "$trial/out"
test ! -s "$trial/err"
cmp tests/compiler/defaults/pins.txt "$trial/defaults-pins.out"
touch "$trial/extra"
status=0
"$w/controls" --pins "$trial/" > "$trial/out" 2> "$trial/err" || status=$?
test "$status" = 1
test ! -s "$trial/out"
echo "listing differs from tests/compiler/defaults/pins.txt" | cmp - "$trial/err"
```

## Scenario diagnostics

A scenario can omit both diagnostic fields. If it supplies a nonempty
detail, a rejection takes `rule` and an unsupported result takes `feature`.
An acceptance has no diagnostic. Adjacent cases still require the
appropriate detail for a rejection or unsupported result.

For example, adding `"feature":"type"` to the rejection of `apply_scalar`
used to pass just like `"rule":"type"`. Adding `"rule":"entries"` to
`direct` matched the first word of the run. Both changes left the entire
listing unchanged. The [controls](probes/probes.lyr) keep the verdict
fixed and check the omitted, correct, swapped and combined keys.

## Row identity

The [field reader](fields/fields.lyr) takes `id`, `scenario` and
`neighbor` only on the row itself. Moving any one of them into another
object, even inside an array, used to keep the same listing. A pending
row can be a link target, so check its keys too. A key in the wrong
place fails after printing the id, before printing the verdict or
`pending`. Earlier lines stay on stdout. The same words as string
values in a description are harmless.

The [group controls](groups.lyr) run each input, status and expected
output through the same asynchronous call. Keeping these checks in a
loop leaves room under [generator limit 8](../../../lyren/generate/limits.md).
Extend the loop bound when adding a field case.

## Reading an expected result

The [field reader](fields/fields.lyr) checks the scope of the verdict
fields when a fixture has a reply. The two construction catalogs put
`status`, `rule` and `feature` directly inside one `expect` object.
A control with no `expect` can put them directly on the row. A quoted
brace or bracket is text. The reader still uses literal strings and
does not validate general JSON.

For example, moving the rule of `byte` out of `expect` used to leave
`rows.txt` unchanged. The [group controls](groups.lyr) also try a rule
in a sibling object and one under an array. A second `expect`, even
an empty object, fails. Checking for duplicate fields across the whole
row first catches a second copy outside the object. Pending scenarios
still need no verdict.

## Duplicate fields

The [reader](fields/fields.lyr) accepts at most one occurrence of each field
it uses on a row. Otherwise two readers could select different values
for the same comparison. For example, adding a second `"rule": "scope"`
after `"rule": "type"` in the row for `byte` used to leave the full listing
unchanged. Now the comparator reports `rows: duplicate field` and exits 1.

The [group controls](probes/probes.lyr) repeat each of `id`, `scenario`,
`neighbor`, `status`, `rule` and `feature` with a conflicting value, the
same value and an empty string. On either side of a field colon, skip
spaces, horizontal tabs and carriage returns. LF ends the row. This
does not change which bytes can separate words in a verdict.
The positive case uses `"id"` as a scenario description as well as a key.
Only a key introduces a field. The [controls](controls.lyr) repeat
`status` with a tab before the second colon or a carriage return before
the first. Previously both inputs could produce the original listing.
A missing closing quote still has its own diagnostic.

Run `groups DIR/ --controls` after building the comparator and the
request filter. This includes `groups DIR/ --copies`, which can also run
on its own without the comparator. Neither mode needs the observer.

## Indexing the input

The [comparator](check.lyr) keeps pairs of byte offsets into the input.
Two cuts divide this vector into nonempty verdict lines, nonempty rows and
fixture ids in source order. A lookup can skip all program bodies and
does not need to search again for line breaks. The searches for earlier
claims and duplicate verdicts still compare whole ids. Keeping repeated
spans ensures that a second verdict or an unclaimed header still counts.

At most 98304 nonempty lines fit in the 196608-byte input. Each needs
at least one byte and all but the last need LF. A separate 2 MiB arena
allows the vector to grow to 131072 pairs of 32-bit offsets. Refusal to
grow stops the comparison. The [group controls](groups.lyr) fill the input
with single-letter replies and require the unmatched reply diagnostic.
They also fill it with blank lines and require a successful empty replay.

After indexing all lines, the comparator uses the rest of the same arena
to cache the first `id` span of each row in order. Neighbor searches use
these spans. A refused push or malformed id ends the cache. Searches
read uncached fields only when they reach them.
The row itself still checks for duplicate fields. The [controls](probes/probes.lyr)
put a malformed id after a pending scenario and a neighbor. A link to the
scenario lets both rows print before the error. A link to an absent id
reaches the error before either row prints.

Keep claims separately from the optional cache. The comparator reserves
16384 zeroed 64-bit slots, each holding the start and end of a claimed
id. A linked row needs an id and a scenario or neighbor. In a standalone
subset only matched fixtures claim a slot, and each also needs a header
and a verdict. Each claim costs more than 12 input bytes, so the table
cannot fill. Compare the complete id on a collision and continue to the
next slot for a different id. The [controls](groups.lyr) distinguish
`az` from `bY` in the same slot and check duplicates of each.

The [dense row controls](groups.lyr) put 65536 extra replies before
a neighbor and its target. This grows the line vector to its largest
capacity. The forward link must still resolve. A second claim after
the target must still fail before the unmatched replies are reported.
Two pending rows with the same id must also fail at this size.

A row reaches verdict lookup only after its id matches a fixture header.
That id has no spaces, so its length gives the only possible end of the
first word on a matching verdict line. Check for a space or line end
there, then compare the bytes. A bare id reaches the status check.
A longer id with the same prefix does not claim the verdict.

For a paired measurement, build the two comparators with the same tools
and use the same [collected input](README.md#run-on-apple-silicon).
Check stdout against `rows.txt` and require zero exit and empty stderr for
every run. Warm each program once, then time `compare --suite` with the
input on stdin, alternating the order in each pair. This measures the
comparison including process startup. It excludes fixture collection,
the pin checks and the cost of building the programs.

## Fixture groups

For the collected input, `controls --suite` invokes `compare --catalog`.
The comparator checks the same links as `compare --suite`, then checks
each role against the names printed by `compare cases`. The group runner
uses this list to check adjacent programs without evaluating them.
Each listed id in the rows must have a neighbor and a fixture header.
Other rows describe scenarios. For these the comparator uses the names
printed by `compare rows`. A listed scenario needs a fixture. An unlisted
one is pending and must have no fixture.

For example, dropping both the source and the verdict for `direct`
used to make this runnable scenario look pending until the final listing
comparison. Supplying both for an unlisted scenario had the opposite
effect. The [controls](groups.lyr) pair `direct` with `directx` and
exercise both directions before checking the real listing.

For example, changing `neighbor` to `scenario` for `byte` used to print the
same rejection and skip its link to `scalar`. The [controls](groups.lyr)
require a failure before the listing starts. They keep `bytex` distinct
from `byte` and check that only the scenario can be pending.

The controls run the same pending cases with `--suite` and `--catalog`.
Both modes require a nonempty, unique id for each pending scenario.
Otherwise the listing could have a blank name or a neighbor could link
to either of two scenarios. Report a missing id before printing the name.
On a duplicate pending id, print the id and the error in place of a
second pending verdict. A repeated fixture still fails after its verdict.
The standalone subset keeps its more permissive pending rows.

For synthetic names, `compare --suite` checks the links within the input
alone. Without arguments the comparator also allows omitted targets.

## Malformed verdicts

The [controls](controls.lyr) pass a row, its fixture and the required
diagnostic to the [request checks](probes/probes.lyr). For each group,
`changed` supplies the case name and the exact verdict before the first
LF. The shared loop sends each case to a separate comparator process.
Each must exit 1 and print the entire expected diagnostic. The trailing
spaces in the empty count and missing detail cases are significant.

Keep the indices consecutive from zero through the explicit `none` for
each group. A gap fails the replay. Sharing the process calls leaves room
for further checks under the [program output limit](../../../lyren/generate/arena.lyr).

## Request arguments

The [filter](request.lyr) reads the parser input on stdin with no
arguments. For the checker, `C` takes no file. For the settler, `C`
and `E` take a tree file. Each of `L`, `D`, `--verify`, `--runtime` and
`--unit` also takes exactly one operand. The same holds for `--seed-trial`,
`--verify-seed` and `--bind`, which take a directory. For `--generate` give
the directory and the name `observe`. For `P` give a table and solutions.
Only `--copy` accepts an arbitrary list of files.

A surplus argument fails before the filter writes a header, compares
bytes or starts assembling a source. The [group controls](probes/probes.lyr)
supply an extra file after a valid operand. In particular, empty stdin
matches `/dev/null`, so a verifier ignoring that extra file would succeed.

The [request checks](probes/probes.lyr) visit `C`, `E`, `L` and `D` in
that order. For each mode, compare the complete request with a real
file, the prefix after a failed open, and the empty output after a
surplus argument. The missing and empty file controls start at `E`,
since `C` alone reads the checker input. Keep the explicit end after
`D` so a gap fails the suite. Sharing each process call across modes
leaves room for both consumers under the generator's output limit.

In a fresh [trial](seed.lyr), give the request filter a missing name,
a different valid unit name (`check`) and a surplus argument after
`--generate DIR/ observe`. Also try surplus arguments on `--bind`,
`--verify-seed` and `--seed-trial`. Each invocation must fail quietly
and leave the NUL inside the original `defaults-source` intact. An
accidental launch could still exit 1 because there is no parser in
this directory. It would overwrite that file before trying to parse.

Binary requests copy stdin before any file arguments. A single
file for `C`, `E`, `L` or `D` fails quietly on a read error. A batch
for `P` or `--copy` names the failed path on stderr, as does the runtime
file before its separator. The same reader copies each file and clears
the buffer after every write. The [generator controls](probes/probes.lyr)
use a 65538-byte tree, a three-byte table and 65538 bytes of solutions.
Both long parts end with NUL and LF. Including the header, the complete
request must contain exactly 131081 bytes in order.

## Observer arguments

The [observer](observe.lyr) accepts a directory and one name after
`--scenario`, `--adjacent` or `--generate`. Each of `--bind`, `--check`,
`--trace`, `--run`, `--destroy` and `--verify-seed` takes just the directory.
The direct pipeline takes exactly two program paths. An extra argument must
return 1 with empty stdout before any filter starts.

The [group controls](groups.lyr) try to check other sources between a
successful check of `pure_lent` and a standalone destruction run. They
also pass a surplus argument to `--verify-seed` after other builds have
reused the seed files. That command must fail quietly before comparing
unrelated inputs. The controls compare the staged C request with a copy
from before the refusals, rebuild it from the images and require the
original trace.
Running two copies of the request filter with no extra path must still
add two parser headers.
