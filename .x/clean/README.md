# Migrating ordered S0 matches

[guards.lyr](guards.lyr) reads one well-formed S0 source of at most 256 KiB.
It expects space indentation, LF line endings, a match header ending its line
and one arm per line. Use it on implementation sources, outside literals and
fixtures. Only the input uses S0. The [filter](.config.lyr) runs in Lyren.

From the root of a booted workspace, preview a file in a private directory.

```bash
lyr=$(cat .work/boot-path)
out=$(mktemp -d .work/guards.XXXXXX)
filter() { "$lyr" exec .x/clean/guards.lyr; }
src=lyren/generate/emit.lyr
{ printf '?'; cat "$src"; } | filter > "$out/report"
{ printf '+'; cat "$src"; } | filter > "$out/source.lyr"
cat "$out/report"
diff -u "$src" "$out/source.lyr"
```

Each report row gives a one-based input line and a decision. For batch work
retain the path with every row. Compare with the original list of headers
and include unmatched lines in manual review. A comment, a quoted prefix
or a header that wraps may keep a line out of the report entirely.

- `number` matches the left side of the first equality against its decimal
  literal. It evaluates the expression once, then tries later guards in order.
- `boolean` moves a two-way test to the subject. S0 requires both literal
  arms once the first is a Boolean literal. See
  [ordered scalar matches](../../lyren/.x/spec/s0/README.md).
- `subject` exposes a simple scalar used in the first comparison. Confirm
  that it is a local value. The guards still run in their original order.
- Other decisions leave the source intact. In particular, do not lift a
  read out of a later guard that depends on a bounds check.

For the generator only, `!` reports and `#` rewrites literal byte arguments
of the form `emit_byte g N`. Check each spelling against the alphabet in
[emit.lyr](../../lyren/generate/emit.lyr). Review the role of a letter
in each new context before applying it.

Check both reports, the two Boolean forms and the byte boundary before a batch.

```bash
cat > "$out/input" <<'LYR'
match true with
  | _ when ready b -> first
  | _ -> second
match true with
  | _ when ready b -> first
  | _ when later b -> second
  | _ -> third
LYR
{ printf '+'; cat "$out/input"; } | filter > "$out/result"
cat > "$out/want" <<'LYR'
match ready b with
  | true  -> first
  | false -> second
match true with
  | _ when ready b -> first
  | _ when later b -> second
  | _ -> third
LYR
cmp "$out/want" "$out/result"
{ printf '?'; cat "$out/input"; } | filter > "$out/report"
printf '1 boolean\n4 ordered-calls\n' | cmp - "$out/report"
{ printf '+'; cat "$out/result"; } | filter | cmp - "$out/result"
printf '#emit_byte g 32;\nemit_byte g 321\n' | filter > "$out/bytes"
printf 'emit_byte g s0_space;\nemit_byte g 321\n' | cmp - "$out/bytes"
printf '!emit_byte g 32;\nemit_byte g 321\n' | filter > "$out/report"
printf '1 s0_space\n2 byte-role\n' | cmp - "$out/report"
```

The 256 KiB limit excludes the command. An unknown command or an extra
byte must stop the filter before it writes any source. For JSON diagnostics,
pass `-- --ai` to the program.

```bash
printf '%262144s' '' > "$out/limit"
{ printf '+'; cat "$out/limit"; } | filter | cmp - "$out/limit"
for command in '+' '?'; do
  status=0
  { printf '%s' "$command"; cat "$out/limit"; printf '\n'; } |
    filter > "$out/result" 2> "$out/error" || status=$?
  test "$status" = 1
  test ! -s "$out/result"
  printf 'lyr: The program stopped early.\n' | cmp - "$out/error"
done
```

Review the diff, format changed files and rebuild. Compare the directory's
test outputs and exit codes with the original tools, including refusals.
Run [precheck](../ci/README.md) before pushing.
