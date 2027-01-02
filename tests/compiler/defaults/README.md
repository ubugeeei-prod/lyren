# Construction scenario replay

Suite 39 replays [defaults.jsonl](../../../lyren/.x/tests/defaults.jsonl) through the [Lyren checker](../../../lyren/elaborate/) and [reference evaluator](../../../lyren/interpret/) (modeled on [guards replay](../guards/README.md)). [replay.lyr](replay.lyr) builds the parse filter, two checker filters, and two evaluator filters (all but the first read the parse tree image). For every [scenario](../../../lyren/.x/tests/defaults/) and [adjacent](cases/) program, [request.lyr](request.lyr) prefixes `I` and copies bytes in `≤ 65536`-byte chunks to the parser; the checker reads `C`; accepted scenarios run settling `E` for `default` resolutions; [observe.lyr](observe.lyr) runs evaluator `L` and pipes its binary trace via [`process.pipe`](../../../lyren/std/process.md) to the observer. A comparator matches verdicts, runs, JSONL rows ([cases.jsonl](cases.jsonl)), and programs against [rows.txt](rows.txt), and [pinned programs](#pinned-cases) against [pins.txt](pins.txt).

## Full-Lyren pipeline and drivers

For [#4409](https://github.com/lyren-lang/lyren/issues/4409), [check.lyr](check.lyr) runs as a standalone full-Lyren program reading [standard input](../../../lyren/std/host.md) up to `196608` bytes (probing 1 byte past the limit), printing the listing incrementally (including the id before a failing verdict), and exiting `1` on mismatch. S0 builds it via [generator request P](../../../lyren/generate/program.md), host runtime, wide binder, and process linker.

- **Unit assembly (`request.lyr`)**: `--unit NAME` writes `I`, `cmp`/`list`/`host`, then program-specific modules (`check` adds [fields.lyr](fields/fields.lyr); the others use `time` and `process`; `observe`/`controls` import `plan` and [stages.lyr](stages/stages.lyr); `controls`/`groups` import [probes.lyr](probes/probes.lyr) and [seed.lyr](seed.lyr); `groups` imports [traces.lyr](traces/traces.lyr)). Each source closes with its module header; unknown names or read errors fail before partial output.
- **Generation & binding ([pipeline.lyr](pipeline.lyr))**: `request --generate DIR/ observe` builds `observe`; `observe --generate DIR/ NAME` builds `check`, `controls`, and `groups`. Both stage `defaults-settle.in` (checking writer exit status before starting settler), require exact `accepted\n`, stage `request P TABLE SOLUTIONS` (`P`, `0x18` = 16 MiB, tree, table, solutions; only `request` itself uses the seed writer in [replay.lyr](replay.lyr) and must [replay all five inputs](listings.md#seed-inputs)), and bind only on zero exit with empty stderr. `--bind DIR/` pipes `request --runtime PATH` (runtime + `\n` + source, even if runtime ends in `\n`) into the wide binder. [probes.lyr](probes/probes.lyr) verifies copy controls on a `65538`-byte tree ending in `NUL` + `LF` and missing/directory read errors.
- **Fixture observation ([groups.lyr](groups.lyr), [observe.lyr](observe.lyr))**: `observe --scenario DIR/ ID` and `--adjacent DIR/ ID` save `defaults-image` and `next-checked`, stage `C` (checked image + tree via [`env.std.fs`](../../../lyren/std/fs/README.md)) in `defaults-settle.in` (avoiding broken pipes when [settle.lyr](../../../lyren/elaborate/settle.lyr) exits early with no deferred checks; tested with exit `37` producer and exit `41` settler after [other_path](cases/other_path.lyr)), and for accepted scenarios run `E` -> `defaults-solved` and `L` -> observer. [plan.lyr](plan/plan.lyr) (`env.plan`) enforces nonempty `≤ 256`-byte verdicts ending in a single `LF` and runs only on exact `accepted\n` (rejecting `accepted!`, extended lines, or two lines). `--check` prints verdict, `--run` runs `L`, `--destroy` runs [`D`](../../../lyren/interpret/README.md), and `--trace` checks then runs `D` on exact acceptance (see [checking destruction](pins.md#checking-destruction)).
- **Batching & pins**: `compare rows|cases|pins` prints ids in replay order; `groups DIR/ --input` collects verdicts/runs, both JSONL files, and sources via `request --copy` (up to 16 paths/batch reusing one buffer; stops on unreadable path). `groups DIR/` checks `pins` (`1..65536` bytes, whitespace-separated; fails at `0` or `65537` bytes, preserving child statuses like `37` or `143` sequentially due to shared image files). [`controls --pins DIR/`](listings.md#pin-collection) stages `DIR/defaults-pins.out` and verifies against [pins.txt](pins.txt).

## Replay and comparison rules

For each row, the comparator matches `expect` against the program whose first line names that id:

- **Statuses & runs**: verdict word must equal status (recovered trees, missing features, and limits never match `rejected`). Accepted scenario runs must complete with `entries <digits>` from [observe.lyr](../../../lyren/interpret/observe.lyr) (e.g., `direct accepted entries 0 body - drops end value retry_count 3`, plus `logs a,c,b,d` when logging). Scenario text stays unparsed; [rows.txt](rows.txt) pins rule and run.
- **Rules, features & offsets**: adjacent cases supply exactly one nonempty `rule` (rejected) or `feature` (unsupported) and are check-only (`accepted` ends the line; `rejected`/`unsupported` take space + detail, rejecting `rejected@type@39` or `accepted type@39`). Scenarios without a rule still require the checker to name one (e.g., `apply_scalar` -> `rejected type`, rejecting bare `rejected` or `rejected @39`). Offsets from [report.lyr](../../../lyren/elaborate/report.lyr) (`type@0`, `type@39` + space + reason) are stripped; bare rules must end the line (rejecting `type@`, `type@x`, `type@4x`, `type 39`, `type @39`, `type scope@39`).
- **Headers, uniqueness & catalog**: `// row <id>` starts a fixture only at line start (up to `:`, space, or EOL; empty ids and `x:accepted` verdicts fail). Each fixture claims one row and one verdict (duplicates fail even if matching or separated by a pending row; prefixes stay distinct; [line spans](listings.md#indexing-the-input) ensure no stray verdicts or unclaimed programs). Pending rows have no program and consume no verdict. Under `controls --suite`, [`--catalog`](listings.md#fixture-groups) requires every nonblank row to have exactly one nonempty `scenario` or `neighbor`, and every `neighbor` must name a whole scenario id (possibly pending, e.g., `logged_entry` -> `effects`, never another adjacent id).

## Adjacent cases

| Next to | Cases and behavior |
| --- | --- |
| `order` | [config_value](cases/config_value.lyr) (forward bound record by position), [config_inline](cases/config_inline.lyr) (direct constructor), [ordered](cases/ordered.lyr) (same-name fields need explicit labels), [reversed](cases/reversed.lyr) (swapping `u32` fields fails), [bare_names](cases/bare_names.lyr) (positional names fail labeled fields). |
| `direct` / `range` / `plain` | [compact](cases/compact.lyr) (both clauses on one line), [body](cases/body.lyr) (`300` fails `u8`); [edge](cases/edge.lyr) (`255` fits `u8`); [representation](cases/representation.lyr) (plain `new u8` takes `u8`). |
| `scalar` / `apply_scalar` | [byte](cases/byte.lyr) (`u8 256` rejected as type), [widen](cases/widen.lyr) (`u8 3` not returned as `u32`); [kept](cases/kept.lyr) (`u8` value usable). |
| `bypass` / `duplicate` / `alias` | [unit_entry](cases/unit_entry.lyr) (unit-only takes `()`); [distinct](cases/distinct.lyr) (unit + `bool` entries coexist); [identity](cases/identity.lyr) (second `new u8` is distinct type). |
| `literal` / `guard` / `owned` | [twin](cases/twin.lyr) (bare numeral ambiguous between `u8`/`u32`), [marked](cases/marked.lyr) (`u8 7` selects `u8`); [calm](cases/calm.lyr) (pure unit entry allowed in guard); [reused](cases/reused.lyr) (default value moved twice). |
| `generic` / `unknown` | [unimported](cases/unimported.lyr) (unimported `default` unknown), [no_entry](cases/no_entry.lyr) (plain `new u8` has no default), [optional](cases/optional.lyr) (`some (default ())` resolves at `option retry_count`), [through_alias](cases/through_alias.lyr) (alias reaches unit entry), [argument](cases/argument.lyr) (`default 5` rejected), [other_path](cases/other_path.lyr) (`env.std.random` unsupported import), [awaited](cases/awaited.lyr) (top-level `.await` effect); [no_zero](cases/no_zero.lyr) (`u32` has no zero), [generalized](cases/generalized.lyr) (open target needs generalization: unsupported). |
| `effects` | [logged_entry](cases/logged_entry.lyr) (result annotation fixes target under `/ log`), [logged_signature](cases/logged_signature.lyr) (`main` signature fixes target), [logged_later](cases/logged_later.lyr) (later-fixed logging entry: unsupported), [logged_argument](cases/logged_argument.lyr) (argument fixes target), [silent_bound](cases/silent_bound.lyr) (bound without `log` rejects log). |
| `missing` / `cycle` | [filled](cases/filled.lyr) (`coord ()` all defaulted), [supplied](cases/supplied.lyr) (explicit required field), [unknown_label](cases/unknown_label.lyr), [twice_given](cases/twice_given.lyr), [wrong_field](cases/wrong_field.lyr) (`bool` for `u32`); [earlier](cases/earlier.lyr) (reads earlier field), [self_read](cases/self_read.lyr) (reads own field), [untyped_field](cases/untyped_field.lyr) (initializer types fields), [moved_field](cases/moved_field.lyr) (moves earlier `handle`). |
| `override` / `derive` | [suppressed](cases/suppressed.lyr) (explicit skips logging initializer under `/ fail`), [initialized](cases/initialized.lyr) (omitted runs log, rejected by `/ fail`), [rolled](cases/rolled.lyr) (omitted seed runs random outside `/ log`); [record_required](cases/record_required.lyr) (required field has no default), [record_logged](cases/record_logged.lyr) (default log runs at call outside `/ fail`), [record_target](cases/record_target.lyr) (all-defaulted record is default target). |

## Pinned cases

See [pins.md](pins.md) for per-pin behavior. [cases.jsonl](cases.jsonl) takes no new rows; pins in [pins/](pins/) omit `expect` and pin full verdicts with offsets and runs in [pins.txt](pins.txt). [Suite 70](../soundness/corpora.lyr) also compares native logs/results with the evaluator for [pins/](pins/).

## Controls

[controls.lyr](controls.lyr) runs the comparator via [`env.std.process`](../../../lyren/std/process.md), checking exit status, exact output, and empty stderr on success (standalone controls need no writable directory). Args: comparator only -> controls only; + input -> replay; + request filter -> binary checks; `--suite DIR/` runs `groups DIR/ --input` -> `DIR/defaults-input`, `groups DIR/ --controls` (`--copies` and [duplicate field controls](listings.md#duplicate-fields)), verifies `rows.txt` via [listing verifier](listings.md), runs `groups DIR/ --destruction`, and checks bind/settling/link refusals (looped to stay under [arena.lyr](../../../lyren/generate/arena.lyr)). Signal exits become `128 + sig`; host errors exit `1` naming the command; `defaults replay failed` reports failure.

- **Binary request & sample checks**: `E`/`L`/`D` without arg 2 fail with no output; empty arg 2 preserves arg 1 (incl. `NUL`); unreadable arg 2 fails after prefix; `P` with wrong arg count or `--unit request` fails before byte 0; `I`/`C` preserve inner `NUL`. Samples (`65536` bytes + `NUL` + `LF` in `DIR/defaults-sample`, plus shorter `NUL` sample) verify `--copy` batching, `--runtime` `LF` separation, paired `C`/`E`/`L`/`D`/`P` ordering, and exact stderr/prefix behavior on missing/unreadable files ([stream checks](listings.md)).
- **Comparator edge cases**: status `37` and signal `143`; pending vs. missing verdict; adjacent rule/feature swaps (`byte`, `generalized`); shared-prefix ids, duplicate headers, mid-line markers; exact `196608`-byte boundary (+1 newline fails before output); JSONL parsing (quoted `"status"` value without colon ignored; whitespace around `:`; missing/empty keys/verdicts; numbers, backslashes, or unclosed quotes fail on that row).
- **Regression controls that fail comparison**: bare id (`verdict: differs from the status`, repeating [checker.lyr](../native/checker.lyr)); `edge` expecting `rejected` (`differs from the status`); `byte` expecting `ownership` or `generalized` expecting `import` (`names another rule`); pre-constructor-clause checker (`direct`/`range` `unsupported type`, `scalar`/`plain` `rejected scope`) and evaluator (`direct` `value other`, `scalar` `unsupported 1@63`); truncated `direct` (`unsupported 4@0`, `run: did not complete`); pre-generic-default checker (`generic`/`unknown` `unsupported expression`) and unresolved `generic` (`unsupported 1@238`); end-of-declaration default resolution (`guard` `unsupported effects`); pre-record checker (`missing`/`cycle` `unsupported expression`) and evaluator (`depend` `unsupported 1@73`, `order` under `R` missing `logs a,c,b,d`); unit-entry-only default (`derive` `rejected type`); effectless constructor clauses (`concealed` accepted, logs `made`); missing default-recursion check (`self_looped` accepted -> `limit 7@305`); over-rejecting/uncleaned recursion counter (`diverged` `unsupported recursion@479`); unrejected type-clause defaults (`self`, `self_direct`, `self_optional`, `self_guard` `unsupported recursion`); end-of-type resolution (`self_optional` accepted); always-rejecting (`self_clause`, `self_mutual`, `self_mention`, `self_field` `rejected type`, or `self_field` alone during record initializers).

## Run on Apple silicon

Use the filters from the [last boot](../../../lyren/elaborate/README.md#run-the-filters-by-hand) (`I` -> `lsp_parse`, `C` -> `lsp_check`/`lsp_settle`, `E` -> `lsp_settle`, `L` -> `next_run` | `next_observe`). With `w` under `.work` holding `input` and `pins`, run from repo root:

```bash
set -eo pipefail
lyr=${LYREN:-$(cat .work/boot-path)}; d=tests/compiler/defaults; tools=$(dirname "$lyr")/workspace-tools
"$lyr" check --dialect full "$d/check.lyr"
for n in check controls observe request groups; do
  out=$n; [ "$n" = check ] && out=compare
  "$lyr" build --dialect full "$d/$n.lyr" --out "$w/$out"
done
"$w/compare" < "$w/input" > "$w/rows" && cmp "$d/rows.txt" "$w/rows" && cmp "$d/pins.txt" "$w/pins"
"$w/controls" "$w/compare"
"$w/controls" "$w/compare" "$w/input" > "$w/listing" && cmp "$d/rows.txt" "$w/listing"
"$w/controls" "$w/compare" "$w/input" "$w/request" > "$w/listing" && cmp "$d/rows.txt" "$w/listing"

# Unit assembly, runtime/P framing, and direct single-fixture observation
{ printf I; cat lyren/std/{cmp,list,host}.lyr "$d/fields/fields.lyr"; printf '\nlet env.module := env.fields\n\n'; cat "$d/check.lyr"; } > "$w/check-source"
"$w/request" --unit check | cmp - "$w/check-source"
status=0; "$w/request" --unit request > "$w/unit" 2> "$w/error" || status=$?
test "$status" = 1 && test ! -s "$w/unit" && printf 'cannot assemble unknown defaults program\n' | cmp - "$w/error"

printf 'runtime\n' > "$w/runtime"; printf 'a\000b' | "$w/request" --runtime "$w/runtime" | cmp - <(printf 'runtime\n\na\000b')
printf 't\000b' > "$w/table"; printf 's\000d' > "$w/solved"
printf 'i\000m' | "$w/request" P "$w/table" "$w/solved" | cmp - <(printf 'P\030i\000mt\000bs\000d')
status=0; printf 'i\000m' | "$w/request" P "$w/table" "$w/absent" > "$w/partial" 2> "$w/error" || status=$?
test "$status" = 1 && printf 'P\030i\000mt\000b' | cmp - "$w/partial" && printf 'cannot copy %s\n' "$w/absent" | cmp - "$w/error"

fixture=lyren/.x/tests/defaults/direct.lyr
"$w/observe" "$w/request" "$tools/lsp_parse" < "$fixture" > "$w/tree"
printf I | cat - "$fixture" | "$tools/lsp_parse" | cmp - "$w/tree"
"$w/request" C < "$w/tree" | "$tools/lsp_check" > "$w/checked"
printf C | cat - "$w/tree" | "$tools/lsp_check" | cmp - "$w/checked"
"$w/request" C "$w/tree" < "$w/checked" | "$tools/lsp_settle" | cmp - <(printf C | cat - "$w/checked" "$w/tree" | "$tools/lsp_settle")
"$w/request" E "$w/tree" < "$w/checked" | "$tools/lsp_settle" > "$w/solutions"
printf E | cat - "$w/checked" "$w/tree" | "$tools/lsp_settle" | cmp - "$w/solutions"
"$w/request" L "$w/solutions" < "$w/tree" > "$w/evaluation"
printf L | cat - "$w/tree" "$w/solutions" | cmp - "$w/evaluation"
"$w/observe" "$tools/next_run" "$tools/next_observe" < "$w/evaluation" | cmp - <("$tools/next_run" < "$w/evaluation" | "$tools/next_observe")
```

Run group, suite, pin, copy-batch, and failure-propagation checks (trailing `/` separates tool directory):

```bash
set -eo pipefail
dir=$(mktemp -d "$w/group.XXXXXXXX")
for pair in compare:compare request:prefix observe:run groups:groups; do ln -s "$(cd "$w" && pwd)/${pair%:*}" "$dir/defaults-${pair#*:}"; done
for pair in lsp_parse:parse lsp_check:check lsp_settle:settle next_run:evaluate next_observe:observe; do ln -s "$(cd "$tools" && pwd)/${pair%:*}" "$dir/defaults-${pair#*:}"; done
"$w/groups" "$dir/" --copies && "$w/groups" "$dir/" --input > "$dir/input" && cmp "$w/input" "$dir/input"
"$w/controls" --suite "$dir/" > "$dir/listing" && cmp "$dir/input" "$dir/defaults-input" && cmp "$d/rows.txt" "$dir/listing"
"$w/groups" "$dir/" > "$dir/pins" && cmp "$d/pins.txt" "$dir/pins" && "$w/controls" --pins "$dir/" && cmp "$dir/pins" "$dir/defaults-pins.out"

# Copy batch boundary (15 & 16 files + missing path stops before last file)
printf 'a\000b' > "$dir/binary"; : > "$dir/empty"
"$w/request" --copy "$dir/binary" "$dir/empty" "$dir/binary" | cmp - <(cat "$dir/binary" "$dir/binary")
( set --; : > "$dir/before"; for ((i=1; i<=16; i++)); do set -- "$@" "$dir/binary"; cat "$dir/binary" >> "$dir/before"
  ((i < 15)) && continue; status=0; "$w/request" --copy "$@" "$dir/absent" "$dir/binary" > "$dir/partial" 2> "$dir/error" || status=$?
  test "$status" = 1 && cmp "$dir/before" "$dir/partial" && printf 'cannot copy %s\n' "$dir/absent" | cmp - "$dir/error"; done )

# Failed collector (37), failed group (37), failed fixture (37), early-exit settler (37)
build=$(mktemp -d "$w/gen.XXXXXXXX"); for t in prefix parse check settle; do ln -s "$dir/defaults-$t" "$build/defaults-$t"; done
printf '%s\n' '#!/bin/sh' 'printf partial' 'exit 37' > "$build/defaults-collect"
printf '%s\n' '#!/bin/sh' 'echo reached' > "$build/defaults-generate"; chmod 700 "$build"/defaults-{collect,generate}
for p in request:observe observe:check; do status=0; "$w/${p%:*}" --generate "$build/" "${p#*:}" > "$build/out" 2> "$build/err" || status=$?
  test "$status" = 37 && printf partial | cmp - "$build/defaults-table" && test ! -s "$build/out" && test ! -s "$build/err"; done

mkdir "$dir/failed"; ln -s ../defaults-compare ../defaults-prefix "$dir/failed/"
printf '%s\n' '#!/bin/sh' 'cat "$1/../input" || exit 1' 'exit 37' > "$dir/failed/defaults-groups"; chmod 700 "$dir/failed/defaults-groups"
status=0; "$w/controls" --suite "$dir/failed/" > "$dir/out" 2> "$dir/err" || status=$?
test "$status" = 37 && cmp "$dir/input" "$dir/failed/defaults-input" && test ! -s "$dir/out" && test ! -s "$dir/err"

trial=$(mktemp -d "$w/fix.XXXXXXXX"); ln -s "$dir/defaults-groups" "$trial/defaults-groups"
printf '%s\n' '#!/bin/sh' 'echo direct literal' > "$trial/defaults-compare"
printf '%s\n' '#!/bin/sh' 'echo "$3" >> "$2/calls"' 'exit 37' > "$trial/defaults-run"; chmod 700 "$trial"/defaults-{compare,run}
status=0; "$w/controls" --suite "$trial/" > "$trial/out" 2> "$trial/err" || status=$?
test "$status" = 37 && test ! -s "$trial/out" && echo direct | cmp - "$trial/calls" && echo 'defaults fixture failed: direct' | cmp - "$trial/err"

st=$(mktemp -d "$w/settle.XXXXXXXX"); for t in prefix parse check; do ln -s "$dir/defaults-$t" "$st/defaults-$t"; done
printf '%s\n' '#!/bin/sh' 'test -f /dev/stdin || exit 38' 'exit 37' > "$st/defaults-settle"; chmod 700 "$st/defaults-settle"
status=0; "$w/observe" --adjacent "$st/" other_path < "$d/cases/other_path.lyr" > "$st/out" 2> "$st/err" || status=$?
test "$status" = 37 && test ! -s "$st/out" && echo 'defaults settle pipeline failed' | cmp - "$st/err"
{ printf C; cat "$st/next-checked" "$st/defaults-image"; } | cmp - "$st/defaults-settle.in"
```
