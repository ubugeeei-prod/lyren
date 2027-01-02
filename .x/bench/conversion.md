# Dependent conversion

[These inputs](workloads/conversion.lyr) for [#6847](https://github.com/lyren-lang/lyren/issues/6847)
separate three kinds of work. The [nested pair](../../tests/compiler/evidence/usages.md#nested-pair-types)
has 128 fields of type a between a and z. The negative case changes only
the last type from a to t. Each level of the path body uses the same value
twice, as in `f v v`. Changing the last p to q preserves both endpoints
and breaks reflexivity inside the path.

These are inputs to the raw checker. For `lyr check --dependent`, prepend
`let env.core.(num.(nat), universe.(type))` to a pair or
`let env.core.(num.(nat), proof.(refl))` to a path on a line of its own.
That moves the reported byte offsets by 42 and 39 respectively.

## Measurements

Native macOS arm64, one process at a time, C0 wide without Coda.
All three builds give the same status and bytes. A successful check is silent.
Only the two P columns compare the walk control with reuse. All other
counts come from the probe with reuse. The last column gives the total
allocations and the peak number of live 20-byte records, including kernel
scratch.

| Source | Verdict | C | S | P walk | P reuse | Hits | Records / peak |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| pair | yes | 7/0 | 512/0 | 0/0 | 0/0 | 0 | 4480 / 4218 |
| pair-late | E37@2431 at v | 3/0 | 258/0 | 0/0 | 0/0 | 0 | 3033 / 2771 |
| path4 | yes | 444/257 | 1808/614 | 120/88 | 44/12 | 12 | 1621 / 1041 |
| path8 | yes | 917/607 | 3098/1128 | 2040/1976 | 92/28 | 28 | 2286 / 1376 |
| path-late | E38@357 at refl | 81/44 | 953/355 | 16/0 | 16/0 | 0 | 1052 / 1034 |
| path16 | yes | 1738/1322 | 5691/2146 | 22982/22854 | 188/60 | 60 | 3557 / 2049 |
| path16-late | E38@405 at refl | 131/76 | 1750/699 | 32/0 | 32/0 | 0 | 1550 / 1532 |

C, S and P give total requests / repeats of the same ordered records
since the last arena rewind or write to the round counter. C counts
nontrivial calls to `convertible`. S counts substitutions with a nonempty
environment. These repeats alone do not prove that a result can be reused.
P counts visits to two applications under a nonempty dimension pairing,
including hits. The pairing is part of the key. A hit skips both children.
See [the walk](../../lyren/compiler/dependent/composition.lyr) and
[probes 46–49](../../tests/compiler/evidence/mutations.md) for the limits
on reuse. Neither negative path has a hit. Counts refer to the whole
check, including any kernel replay.

At depth 16 the walk can reach its visit limit and fall back to ordinary
conversion. This changes the other counts too. The walk peaks at 2,104
records. All builds skip [demand at multiplier zero](../../lyren/compiler/dependent/uses.lyr)
after checking the scope. Before that change, opening the type of f while
counting uses of the inserted endpoints exhausted the arena at 191,555
records (`E39@312`). The depth 16 checks are new results, so compare
elapsed times only at depths where both revisions finish successfully.

## Cache keys

K counts calls to [`application_key`](../../lyren/compiler/dependent/substitution.lyr)
in the probe, including substitutions, comparisons and kernel replay.
Both K and A come from the probe with reuse. A counts misses in
`apply` for semantic applications in the wide arena. A miss requests a
record even if an earlier error prevents allocation. Counting all records
with tag 10 would include parsed applications too.
Run the script below on each revision to compare the same inputs.

| Source | K at `8dbc829141` | K at `ef4dbb4a94` | K now | A at `ef4dbb4a94` | A now |
| --- | ---: | ---: | ---: | ---: | ---: |
| pair | 2 | 2 | 2 | 1 | 1 |
| pair-late | 0 | 0 | 0 | 1 | 1 |
| path4 | 2883 | 2083 | 2036 | 290 | 258 |
| path8 | 6055 | 4309 | 4248 | 655 | 585 |
| path-late | 1477 | 958 | 923 | 272 | 258 |
| path16 | 13411 | 9661 | 8454 | 1644 | 1129 |
| path16-late | 3267 | 2142 | 1832 | 591 | 515 |

An application stores its key and result in its own record. Substitution
used to compute a key for a separate cell first, even though
[`keeps`](../../lyren/compiler/dependent/arena.lyr) excludes applications.
Applying just the change to `substitution.lyr` in `ef4dbb4a94` drops the
path16 count to 10,276. The
[kernel](../../lyren/compiler/dependent/kernel.lyr) saves the other 615
by using the value it just found for a whole application or its prefix.
The [shared application test](../../tests/compiler/evidence/rows.lyr)
uses both forms and checks that switching the first argument still changes
the result type.

The [application table](../../lyren/compiler/dependent/substitution.lyr)
shares 8,192 slots with other terms. Both addresses are multiples of
four, so the low 13 bits of their weighted sum selected only 2,048 slots.
Taking bits 2 through 14 instead leaves the table size unchanged. A hit
still requires a live application with the same head and argument.
Changing slots can also displace other terms. Measure each workload.

The [repeated paths row](../../tests/compiler/evidence/rows.lyr) checks
160 goals at depth 32 with fresh inputs. At `ef4dbb4a94` both versions
ran out of records at E39@15523. The CLI filter now accepts the first
and reports E38@17086 at the final `refl` when only the last p becomes q.

## Reproduce

Run `./x boot` first. In Bash from the repository root, build the ordinary
checker and two copies with [trace output](reports/conversion_probe.lyr). The walk
control routes applications through the original shared-record check,
which has no slot there for applications. Only the private joined source
changes. Keep traces out of timing runs.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
b=$(dirname "$lyr")
t="$b/workspace-tools"
u=$(mktemp -d .work/conversion.XXXXXXXX)
printf 'Probe directory %s\n' "$u"
"$lyr" build .x/bench/workloads/conversion.lyr --out "$u/make"
bash .x/join.sh --tools "$t" lyren/compiler/dependent/main.lyr > "$u/plain.lyr"
sed '/^let env\./d' .x/bench/reports/conversion_probe.lyr > "$u/hooks.lyr"
sed '
  /^let {super} store32 :/ {
    n
    s/put4 (b, p, n)/observed_store b p n/
    r '"$u"'/hooks.lyr
  }
  /:= store32 b 20 (p + 20);/a\
        let _ := observe 78 p kind 0;
  /^let {super} convertible :/,/^$/ {
    s/-> same_binder b 0 x 0 y/-> (let _ := arena.observe 67 0 x y; same_binder b 0 x 0 y)/
    /let depth .*:= arena.enter b;/i\
      let _ := arena.observe 67 0 x y;
  }
  /^let {super} subst :/,/^$/ {
    /let kind := tag_of b term;/i\
      let _ := arena.observe 83 env term 0;
  }
  /^let {super} application_key :/,/^$/ {
    /let prefix := arena.load32 b 52;/a\
    let _ := arena.observe 75 prefix key 0;
  }
  /^let {super} apply :/,/^$/ {
    /let _ := arena.store32 b slot p;/a\
          let _ := arena.observe 65 head arg slot;
  }
  /:= arena.store32 b (root + 4) (visits + 1);/a\
        let _ := arena.observe_match env x y kind;
  /^let match_application :/,/^$/ {
    s/| true  -> true/| true  -> (let _ := arena.observe 72 env x y; true)/
  }
' "$u/plain.lyr" > "$u/probe.lyr"

# Count the same hooks in a build that always visits both children.
sed '/when kind = 10 -> match_application b root env x y/s/-> match_application .*/-> match_shared b root env x y kind/' \
  "$u/probe.lyr" > "$u/walk.lyr"
test "$(grep -c 'when kind = 10 -> match_shared b root env x y kind' "$u/walk.lyr")" = 1
for mode in plain probe walk; do
  "$t/c0_wide" < "$u/$mode.lyr" > "$u/$mode.b0"
  case $(uname -sm) in
    "Darwin arm64")
      "$t/darwin_arm64" < "$u/$mode.b0" > "$u/$mode.o"
      xcrun ld -arch arm64 -platform_version macos 13.0 13.0 \
        -syslibroot "$(xcrun --show-sdk-path)" -lSystem -o "$u/$mode" "$u/$mode.o" ;;
    "Linux x86_64")
      "$t/lower" < "$u/$mode.b0" > "$u/$mode"
      chmod u+x "$u/$mode" ;;
    *) exit 2 ;;
  esac
done
for name in pair pair-late path4 path8 path-late path16 path16-late; do
  "$u/make" "$name" > "$u/source"
  : > "$u/want"
  expected=0
  case $name in
    pair-late) expected=1; printf 'E37@2431\n' > "$u/want" ;;
    path-late) expected=1; printf 'E38@357\n' > "$u/want" ;;
    path16-late) expected=1; printf 'E38@405\n' > "$u/want" ;;
  esac
  for mode in plain walk probe; do
    code=0
    trace="$u/$name.$mode"
    "$u/$mode" < "$u/source" > "$trace" || code=$?
    test "$code" = "$expected"
    sed '/^#/d' "$trace" | cmp - "$u/want"
    if test "$mode" = plain; then continue; fi
    printf '%s %s ' "$name" "$mode"
    awk '
      $1=="#R" { epoch++ }
      $1=="#N" { if (!nodes) base=$2; nodes++; if (peak<$2) peak=$2 }
      $1=="#H" { hits++ }
      $1=="#K" { keys++ }
      $1=="#A" { apps++ }
      $1~/^#[CSP]$/ {
        n[$1]++
        if (seen[epoch,$0]++) repeated[$1]++
      }
      END {
        if (!nodes || !n["#C"] || !n["#S"]) exit 1
        printf "C=%d/%d S=%d/%d P=%d/%d H=%d K=%d A=%d N=%d peak=%d\n",
          n["#C"], repeated["#C"], n["#S"], repeated["#S"],
          n["#P"], repeated["#P"], hits, keys, apps, nodes, 1+(peak-base)/20
      }' "$trace"
  done
done
test "$(grep -c '^#P ' "$u/path8.probe")" -lt "$(grep -c '^#P ' "$u/path8.walk")"
grep -q '^#H ' "$u/path8.probe"
grep -q '^#K ' "$u/path8.probe"
grep -q '^#A ' "$u/path8.probe"
test "$(grep -c '^#H ' "$u/path8.walk")" = 0
```
