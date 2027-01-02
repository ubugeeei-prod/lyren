# Repository lint rules

See the [workspace protocol](../../lyren/lint/README.md) for the input/output of `L7`, `L8` and `L9`. Run all replays from the repository root in Bash using this shared setup:

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
l7_warn0() { printf '?L7@667:1 File exceeds 666 physical lines\tSplit the file by responsibility. Blank lines and comments count.\n\0'; }
l8_warn()  { printf 'L8@%s Code exceeds 88 columns\tBreak the expression at an argument boundary.\n' "$1"; }
l8_warn0() { l8_warn "$1"; printf '\0'; }
l9_warn()  { printf 'L9@%s:1 Function above its first caller\tMove it below %s, which calls it first.\n' "$1" "$2"; }
l9_warn0() { l9_warn "$1" "$2"; printf '\0'; }
```

The [build request tests](../../lyren/build/tests/rules.lyr) run the
[raw protocol checks](core/check_rules.lyr) against the three workspace rules.
Each rule receives one batch. The checks compare every reply byte, including
the NUL delimiters, and require an empty error stream and a successful exit.

```bash
"$lyr" --ai exec --native .x/lint/core/check_rules.lyr -- "$lyr"
```

## Standalone line rule (`L7`)

The [workspace rule](core/lines.lyr) reads up to 65,536 bytes at once
and keeps the end of the file name, the archive match and the
unfinished line count across reads. Copy the [path matcher](core/length.lyr)
and [configuration](core/.config.lyr) beside it. The batch covers 57 files.
The [compiler tests](../../tests/compiler/tooling/lines.lyr) check built-in
lint separately. Run the path matcher checks in both modes.

```bash
"$lyr" exec --interpret .x/lint/core/check_length.lyr
"$lyr" exec --native .x/lint/core/check_length.lyr
```

[The rule](core/lines.lyr) compares the exempt archive name on the fly (previously stopped after 28,792 files) and shares message literals (previously stopped after 7,251 reports). The exact archive path, README.md and the [listed extensions](../../lyren/lint/README.md#file-length-in-this-repository) are exempt. At 667 lines the rule emits `?L7` and at 1,001 it emits only `!L7`.

```bash
book=lyren/.x/book/language-design.html
printf -v breaks '\n%.0s' {1..666}
{ printf 'x\0\0%.0s' {1..140000}
  for path in "${book}5" "$book" "${book%l}" "$book"; do printf '%s\0%sx\0' "$path" "$breaks"; done
} | "$lyr" exec --native .x/lint/core/lines.lyr | cmp - <(printf '\0%.0s' {1..140000}; l7_warn0; printf '\0'; l7_warn0; printf '\0')

for i in {1..12000}; do printf 'x\0%sx\0' "$breaks"; done | "$lyr" exec --native .x/lint/core/lines.lyr \
  | cmp - <(for i in {1..12000}; do l7_warn0; done)
```

## Code width rule (`L8`)

The workspace runs the [width rule](core/code_width.lyr). It reads paths and
bodies through [rule_io](core/rule_io.lyr) in 64 KiB chunks, keeping the
lookahead across reads. Copy the configuration, coordinates, paths,
rule_io and width modules from [core](core/) with the entry.
The [eight raw cases](core/check_rules.lyr) include the source, symbol and
Markdown fixtures, padded fences, long paths and a skipped file. The
[build requests](../../lyren/build/tests/requests.lyr) also test the
width task with a Markdown fence beyond the first read.

### Raw prefix after a run of code bytes

The scanner can advance through ordinary ASCII up to the width limit or
the end of the input buffer. It needs the last byte of that run even if
the next read starts with `raw`. After a name byte the backslash escapes
the quote. After a space the quote closes the raw string and the following
code crosses column 88.

```bash
for last in a ' '; do
  { printf 'x.lyr\0%65449s\n' ''
    printf 'a%.0s' {1..79}
    printf '%s%s' "$last" 'raw "\"'
    printf 'x%.0s' {1..95}
    printf '\n\0'
  } | "$lyr" exec --native .x/lint/core/code_width.lyr | cmp - <(
    if [ "$last" = a ]; then printf '\0'; else l8_warn0 2:89; fi
  )
done
```

### Empty stream and single file with 14,000 findings

Confirm 140,000 empty files still select both scanners (previously allocated two suffix literals per path), and 14,000 findings in one file emit every report plus the terminator (previously stopped after 13,596):

```bash
{ printf 'x\0\0%.0s' {1..140000}
  printf 'a.lyr\0%89s\n\0a.md\0~~~lyren\n%89s\n~~~\n\0' x x
} | "$lyr" exec --native .x/lint/core/code_width.lyr | cmp - <(printf '\0%.0s' {1..140000}; l8_warn0 1:89; l8_warn0 2:89)

printf -v row '%89s' x
{ printf 'app.lyr\0'; for i in {1..14000}; do printf '%s\n' "$row"; done; printf '\0'; } \
  | "$lyr" exec --native .x/lint/core/code_width.lyr | cmp - <(for i in {1..14000}; do l8_warn "$i:89"; done; printf '\0')
```

### Long source prefixes, dense lines, quotes and comments

- **Prefixes:** 100 files of 65,535 spaces, tabs or CRs (previously stopped at 45 for space/tab, 70 for CR) followed by two bare CRs, CRLF, LF and 88 mixed-indent columns.
- **Dense code & punctuation:** [core/width.lyr](core/width.lyr) pairs safe code/punctuation/whitespace bytes (quotes and `/` stay pending; punctuation previously stopped at 237 files), preserving column 89 / 91 after trailing comments.
- **Quoted lines:** Pairs bytes inside literals past column 88 (handling escapes, raw strings and nested interpolations; previously stopped at 298 files).
- **Comments:** Skips pairs after `//` while preserving CR/CRLF lookahead and NUL delimiters across 1,000 files of 125 CRLF comments + overlong CR line + EOF comment.

```bash
for byte in ' ' $'\t' $'\r'; do
  printf -v prefix "$byte%.0s" {1..65535}
  { for i in {1..100}; do printf 'x.lyr\0%s\0' "$prefix"; done
    printf 'after.lyr\0\r\r\r\n\n%87s\tx\0' ''
  } | "$lyr" exec --native .x/lint/core/code_width.lyr | cmp - <(printf '\0%.0s' {1..100}; l8_warn0 5:89)
done

printf -v line 'let input := readonly_key item 800\n%.0s' {1..285}
{ for i in {1..420}; do printf 'a.lyr\0%s\0' "$line"; done
  printf 'end.lyr\0%86sxy//ok\n%86sxy/\0' '' ''
} | "$lyr" exec --native .x/lint/core/code_width.lyr | cmp - <(printf '\0%.0s' {1..420}; l8_warn0 2:89)

printf -v marks '(),+-.*%.0s' {1..11}; printf -v rows "$marks\n%.0s" {1..129}
{ for i in {1..450}; do printf 'a.lyr\0%s\0' "$rows"; done
  printf 'end.lyr\0%86sx.//ok\r\n%86sx.\t x\0' '' ''
} | "$lyr" exec --native .x/lint/core/code_width.lyr | cmp - <(printf '\0%.0s' {1..450}; l8_warn0 2:91)

printf -v quoted '"%77s"\n' {1..125}
{ for i in {1..450}; do printf 'a.lyr\0%s\0' "$quoted"; done
  printf 'end.lyr\0"%86s"//ok\r\n"%86s"x\0' '' ''
} | "$lyr" exec --native .x/lint/core/code_width.lyr | cmp - <(printf '\0%.0s' {1..450}; l8_warn0 2:89)

printf -v comments '//%77s\r\n' {1..125}
for i in {1..1000}; do printf 'app.lyr\0%s%89s\r//last\0' "$comments" x; done \
  | "$lyr" exec --native .x/lint/core/code_width.lyr | cmp - <(for i in {1..1000}; do l8_warn0 126:89; done)
```

### Markdown non-closing marks and long batches

As in [markdown.lyr](../../lyren/fmt/markdown.lyr) and [the padded fence check](core/check_rules.lyr), trailing text after fence marks + spaces preserves the original column (89 spaces then `~x` reports at column 90). [code_width.lyr](core/code_width.lyr) also avoids per-byte/per-tag allocation across long runs of spaces, fence marks (previously stopped at 58 files), 32,500-blank-line prose/code runs, 200 × 65,535-LF files + EOF-terminated final file (previously stopped at 131 files), and 39 files × 5,041 foreign `~~~other` blocks (previously stopped at 38 files):

```bash
printf -v marks '~%.0s' {1..89}; printf -v close '`%.0s' {1..89}
{ printf 'in.md\0```lyren\n%87s~~\n%s//ok\r\n%89s~x\r%sx\n%s\n%s\n\0' '' "$marks" '' "$marks" "$close" "$marks"
  printf 'other.md\0```sh\n%s\n%s\n\0last.md\0~~~lyren\n%87s~~\0' "$marks" "$close" ''
} | "$lyr" exec --native .x/lint/core/code_width.lyr \
  | cmp - <(for at in 2:89 3:89 4:90 5:89; do l8_warn "$at"; done; printf '\0\0'; l8_warn0 2:89)

printf -v spaces '%79s\n' {1..125}; printf -v tags '~~~lyren\n~~~\n%.0s' {1..750}
printf -v limit '%65535s' ''; printf -v ticks '`%.0s' {1..65535}; printf -v tildes '~%.0s' {1..65535}
for text in "$spaces" "$tags" "$limit" "$ticks" "$tildes"; do
  for i in {1..100}; do printf 'notes.md\0%s\0' "$text"; done \
    | "$lyr" exec --native .x/lint/core/code_width.lyr | cmp - <(printf '\0%.0s' {1..100})
done

printf -v blanks '\n%.0s' {1..32500}
for i in {1..100}; do printf 'notes.md\0%s  ~~~lyren\n%s%89s\n~~~\n\0' "$blanks" "$blanks" x; done \
  | "$lyr" exec --native .x/lint/core/code_width.lyr | cmp - <(for i in {1..100}; do l8_warn0 65002:89; done)

printf -v blanks '\n%.0s' {1..65535}
{ for i in {1..200}; do printf 'x.md\0%s\0' "$blanks"; done; printf 'last.md\0~~~lyren\n%87s~~' ''; } \
  | "$lyr" exec --native .x/lint/core/code_width.lyr | cmp - <(printf '\0%.0s' {1..200}; l8_warn0 2:89)

printf -v blocks '~~~other\n~~~\n%.0s' {1..5041}
for i in {1..39}; do printf 'notes.md\0%s\0' "$blocks"; done \
  | "$lyr" exec --native .x/lint/core/code_width.lyr | cmp - <(printf '\0%.0s' {1..39})
```

### Core unit checks

Run these separately to fit the default checker budget (covers `u32` streaming coordinates, width/padding transitions, [core/literals.lyr](core/literals.lyr) interpolations for [order.input](../../tests/tooling/order.input), and [core/order.lyr](core/order.lyr) token/head/row/edge/path/policy tables):

```bash
for t in coordinates width padding literals tokens heads rows edges paths policy places; do
  "$lyr" exec ".x/lint/core/check_${t}.lyr"
done
```

## Declaration order rule (`L9`)

The workspace runs [order](core/order.lyr). Copy the configuration,
coordinates, edges, literals, paths, rule_io and tokens modules from
[core](core/) with it. The [1,213 raw cases](core/check_rules.lyr) cover
the [path table](core/paths.lyr), row capacity, oversized sources and
1,200 consecutive findings.

The rule reserves space for the largest source and initializes
rows as needed. It reuses the storage across files. A failed row or slot
operation stops the task. An oversized source instead drains to the
next delimiter without exposing a partial declaration.

### Backward chains and cycles

[core/edges.lyr](core/edges.lyr) records only the first caller per row when calls are purely backward (previously exhausted budget at 111 of 175 findings) and restricts transitive closure to the cycle span in mixed files (previously stopped at 156 of 181 findings):

```bash
{ printf 'chain.lyr\0let f0 := | a -> a\n'
  for i in {1..175}; do printf 'let f%d := | a -> f%d a\n' "$i" "$((i - 1))"; done; printf '\0'
  for tail in '' 'let h := | a -> f a'; do
    printf 'pair.lyr\0let f := | a -> g a\nlet g := | a -> f a\n%s\n\0' "$tail"
  done
} | "$lyr" exec --native .x/lint/core/order.lyr \
  | cmp - <(for i in {1..175}; do l9_warn "$i" "f$i"; done; printf '\0\0'; l9_warn0 1 g)

chain() { printf 'let f%d := | x -> x\n' "$1"; for ((i=$1+1; i<=$1+90; i++)); do printf 'let f%d := | x -> f%d x\n' "$i" "$((i-1))"; done; }
{ printf 'mixed.lyr\0'; chain 0; printf 'let g := | x -> h x\nlet h := | x -> g x\n'; chain 91; printf 'let k := | x -> g x\n\0'; } \
  | "$lyr" exec --native .x/lint/core/order.lyr \
  | cmp - <(for i in {1..90}; do l9_warn "$i" "f$i"; done; l9_warn 92 h; for i in {92..181}; do l9_warn "$((i+2))" "f$i"; done; printf '\0')
```

### Long caller labels

Check 79-, 80- and 81-byte names, a split 2-byte `β` (becomes `?` before `...`), row reuse with `after`, and 74 files × 70 helpers sharing one 80-byte caller (5,180 findings; previously stopped in file 72):

```bash
printf -v start 'a%.0s' {1..79}
for name in "$start" "${start}x" "${start}xy" "${start}β" after; do
  printf 'a.lyr\0let f := | x -> x\nlet %s := | y -> f y\n\0' "$name"
done | "$lyr" exec --native .x/lint/core/order.lyr \
  | cmp - <(for label in "$start" "${start}x" "${start}x..." "${start}?..." after; do l9_warn0 1 "$label"; done)

printf -v caller 'm%.0s' {1..80}
printf -v helpers 'let f%d := | a -> a\n' {0..69}; printf -v calls ' f%d' {0..69}
for i in {1..74}; do printf 'lyren/document/file.lyr\0%slet %s := | a ->%s a\n\0' "$helpers" "$caller" "$calls"; done \
  | "$lyr" exec --native .x/lint/core/order.lyr \
  | cmp - <(for i in {1..74}; do for line in {1..70}; do l9_warn "$line" "$caller"; done; printf '\0'; done)
```

### Incomplete declarations, size limits, dense scans, helper-free files and imports

- **Incomplete declarations ([core/tokens.lyr](core/tokens.lyr)):** 16,384 bare `let` keywords in 65,535 bytes + 10,000 bare `let a` before a type builder + a final helper.
- **65,535-byte limit ([core/order.lyr](core/order.lyr)):** Exact fit (reserves last byte for NUL), 65,536-byte oversized file, empty file, and EOF-terminated file.
- **Dense scan:** 7 × 65,535-byte files with 32,745 `()` pairs before a helper on line 2 (previously stopped at 6 files).
- **No private helpers:** 80 files of 250 imports + `{pub} f` clear names even when skipping linking, before a final private `f`.
- **Long imports:** 1,800 ordinary, `{package}` or `{pub}` imports before a helper on line 1,801 (ordinary/`{package}` previously exhausted budget).

```bash
{ printf 'bare.lyr\0'; printf 'let\n%.0s' {1..16383}; printf 'let\0builder.lyr\0'
  printf 'let a\n%.0s' {1..10000}; printf 'let g := | x : type -> x\n\0'
  printf 'last.lyr\0let a := | x -> x\nlet use := | x -> a x\n\0'
} | "$lyr" exec --native .x/lint/core/order.lyr | cmp - <(printf '\0\0'; l9_warn0 1 use)

printf -v head 'let f := | x -> x\nlet m := f\n//'
printf -v row '%s%*s' "$head" "$((65535 - ${#head}))" ''
{ printf 'fit.lyr\0%s\0over.lyr\0%s!\0empty.lyr\0\0last.lyr\0%s' "$row" "$row" "$head"; } \
  | "$lyr" exec --native .x/lint/core/order.lyr | cmp - <(l9_warn0 1 m; printf '\0\0'; l9_warn0 1 m)

printf -v prefix '()%.0s' {1..32745}
for i in {1..7}; do printf 'lyren/document/full.lyr\0%s\nlet foo := | x -> x\nlet bar := | x -> foo x\n\0' "$prefix"; done \
  | "$lyr" exec --native .x/lint/core/order.lyr | cmp - <(for i in {1..7}; do l9_warn0 2 bar; done)

printf -v imports 'let env.library.(a, b, c, d, e, f, g)\n%.0s' {1..250}
{ for i in {1..80}; do printf 'imports.lyr\0%slet {pub} f := | x -> x\n\0' "$imports"; done
  printf 'last.lyr\0let f := | x -> x\nlet env.demo.(a)\nlet m := | x -> f x\n\0'
} | "$lyr" exec --native .x/lint/core/order.lyr | cmp - <(printf '\0%.0s' {1..80}; l9_warn0 1 m)

for scope in '' '{package} ' '{pub} '; do
  { printf 'lyren/document/imports.lyr\0'; printf "let ${scope}env.x%d\n" {1..1800}
    printf 'let foo := | x -> x\nlet bar := | x -> foo x\n\0'
  } | "$lyr" exec --native .x/lint/core/order.lyr | cmp - <(l9_warn0 1801 bar)
done
```

### Grouped path overrides and short paths

[core/paths.lyr](core/paths.lyr) indexes prefix buckets once, picking the greatest-offset full match (later shorter entry still wins). Checks: 12,000 alternating paths; 100,000 short empty files (`≤6` bytes previously stopped at 42,244); 50,000 empty stdlib files (previously stopped at 25,486); and paths shorter than `.lyr` plus `replax.lyr` (same length/last byte as `replay.lyr`, keeps parent rule):

```bash
for i in {1..2000}; do
  for name in coda/a.lyr lyren/.x/tests/build/a.lyr tests/compiler/program/a.lyr \
    x.lyr lyren/.x/tests/build/cases/a.lyr tests/compiler/program/replay.lyr; do
    printf '%s\0let f := | x -> x\nlet m := | x -> f x\n\0' "$name"
  done
done | "$lyr" exec --native .x/lint/core/order.lyr | cmp - <(for i in {1..6000}; do printf '\0'; l9_warn0 1 m; done)

{ printf 'x.lyr\0\0aa.lyr\0\0%.0s' {1..50000}
  printf 'x.lyr\0let f := | x -> x\nlet m := | x -> f x\n\0'
} | "$lyr" exec --native .x/lint/core/order.lyr | cmp - <(printf '\0%.0s' {1..100000}; l9_warn0 1 m)

{ printf 'lyren/bootstrap/text/copy.lyr\0\0%.0s' {1..50000}
  printf 'tests/compiler/program/replay.lyr\0let f := | x -> x\nlet m := | x -> f x\n\0'
} | "$lyr" exec --native .x/lint/core/order.lyr | cmp - <(printf '\0%.0s' {1..50000}; l9_warn0 1 m)

dir=tests/compiler/program
for name in x ab abc "$dir/a.lyr" "$dir/replax.lyr" "$dir/replay.lyr"; do
  printf '%s\0let f := | x -> x\nlet m := | x -> f x\n\0' "$name"
done | "$lyr" exec --native .x/lint/core/order.lyr | cmp - <(printf '\0\0\0\0\0'; l9_warn0 1 m)
```
