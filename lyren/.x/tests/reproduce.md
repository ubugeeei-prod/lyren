# Replay the cases by hand

The [conformance index](README.md) says what each line of the output claims.

The [document runner](../../../tests/compiler/document/shards.lyr) includes these
checks in the Linux bootstrap job. For focused runs on Linux x86-64
use Bash from the repository root with an executable private directory.
Use the [boot](../../elaborate/README.md#run-the-filters-by-hand) filters.
The last comparison checks the reader against an independent count of the
same shards. Keep one space before `:=` on the `id` and phase lines.
Extra padding can hide an entry from [the line counter](../runner/tally.lyr).

```bash
set -eo pipefail
work=$(mktemp -d)
seed=lyren/bootstrap/b0/native/linux0.static
"$seed" < lyren/bootstrap/c0/core/compiler.b0 > "$work/c0"
chmod 700 "$work/c0"
# Some of these units have more bytes than this C0 reads. The wide one asks for 5 MiB
# of memory and a parse for 2, which the seed refuses, so the lowerer of the tree comes
# first.
n=lyren/compiler/backends/native c=lyren/bootstrap/c0/core
cat "$n"/{linux_x64,lower_entry}.lyr | "$work/c0" | "$seed" > "$work/lower"
chmod 700 "$work/lower"
bash .x/join.sh "$c"/{layout_wide,lexer,modules,image,signatures,expressions}.lyr \
  "$c"/{variants,emit,clauses,b0_entry}.lyr |
  "$work/c0" | "$work/lower" > "$work/c0_wide"
chmod 700 "$work/c0_wide"
common=(lyren/syntax/{memory.lyr,parser.files,output.lyr,observe.lyr})
helpers=(tests/compiler/syntax/{checks,trees}.lyr)
bash .x/join.sh \
  lyren/syntax/{memory.lyr,lexer.files,output.lyr,characters.lyr,text.lyr} \
  tests/compiler/syntax/checks.lyr \
  lyren/.x/runner/{summary,ir,claims,cases,adapters,lists,environments,runs,aliases,previews,pairs}.lyr |
  "$work/c0_wide" | "$work/lower" > "$work/cases"
bash .x/join.sh \
  lyren/syntax/{memory.lyr,lexer.files,output.lyr,characters.lyr,text.lyr} \
  tests/compiler/syntax/checks.lyr lyren/.x/runner/{summary,tally}.lyr |
  "$work/c0_wide" | "$work/lower" > "$work/tally"
bash .x/join.sh "${common[@]}" "${helpers[@]}" \
  lyren/.x/runner/{ir,graphemes,operators,storage,resources}.lyr \
  lyren/syntax/{composed,fixity,fixity_modules,fixity_values}.lyr lyren/.x/runner/replay.lyr |
  "$work/c0_wide" | "$work/lower" > "$work/replay"
bash .x/join.sh "${common[@]}" "${helpers[@]}" lyren/.x/runner/matrix.lyr |
  "$work/c0_wide" | "$work/lower" > "$work/matrix"
t=$(dirname "$(cat .work/boot-path)")/workspace-tools
# The generator has more code than these lowerers take, so its filters are the ones
# of the boot. The last three work as one.
cp "$t/next_collect" "$work/collect"
cp "$t/next_load" "$work/load"
cp "$t/next_generate" "$work/lower_unit"
cp "$t/next_finish" "$work/finish"
printf '#!/bin/sh\n"%s/load" | "%s/lower_unit" | "%s/finish"\n' "$work" "$work" "$work" \
  > "$work/generate"
g=lyren/generate
# The boot already builds executable_unit, with the same inputs as the document suite.
cp "$t/specialize" "$work/dependent"
# This one reads files, so the binder and the linker of the boot make it.
bash .x/join.sh lyren/build/native/records.lyr lyren/.x/runner/unit.files |
  "$t/../bind" > "$work/unit.image"
"$t/../link" < "$work/unit.image" > "$work/library"
# The adapter of the cases with a C header.
bash .x/join.sh lyren/headers/import.files |
  "$work/c0_wide" | "$work/lower" > "$work/import"
chmod 700 "$work"/{cases,tally,replay,matrix,collect,generate,dependent,library,import}
"$work/matrix"
printf U > "$work/lists"
: > "$work/texts"
# An offset counts from the start of the unit. The pairing reads those of the source.
placed='match($0, /@[0-9]+$/) && n {
  at = substr($0, RSTART + 1)
  place = at + 0 < n + 0 ? " in the library at byte " at : "@" at - n
  $0 = substr($0, 1, RSTART - 1) place
} 1'
# The module of next_coda for a request, or the line that refuses it.
lower_coda() {
  printf '%s' "$1" | cat - "$work/marked" > "$work/module"
  for filter in next_coda coda_lower coda_close coda_finish; do
    code=0
    "$t/$filter" < "$work/module" > "$work/next" || code=$?
    mv "$work/next" "$work/module"
    test "$code" = 0 || return 1
  done
}
# What the program of next_coda does beside the evaluator, as in lowered.lyr of the
# document suite. Only a unit with comptime expressions goes there with their values.
compare_coda() {
  if test -s "$work/record" || ! grep -q '^entries ' "$work/ran"; then
    echo skipped && return
  fi
  input=$work/image status=0
  ! grep -q 'comptime$' "$work/grouped" || input=$work/staged
  printf M | cat - "$work/image" | "$t/lsp_check" | cat - "$input" > "$work/marked"
  # As lyr does, ask again with an R where calls that wait for one another have frames.
  lower_coda P || { grep -q '^unsupported recursion@' "$work/module" && lower_coda PR; } ||
    { echo refuses && return; }
  printf 'bare\n' | cat - "$work/module" > "$work/next"
  # A large module comes back with a request for the rest of its passes.
  while "$t/optimize" < "$work/next" > "$work/module"
    test "$(head -c 5 "$work/module" | tr -d '\0')" = 'some '; do
    mv "$work/module" "$work/next"
  done
  "$t/x64_linux" < "$work/module" > "$work/direct" || { echo refuses && return; }
  chmod 700 "$work/direct"
  "$work/direct" < /dev/null > "$work/seen" 2> "$work/told" || status=$?
  printf P | cat - "$work/image" "$work/solved" |
    "$t/next_run" | "$t/next_observe" > "$work/stated"
  # Behind a zero octet stands how the run ended: nothing, exit and a status, or a place
  # and the line for stderr.
  head -z -n 1 "$work/stated" | tr -d '\0' > "$work/shown"
  tail -z -n +2 "$work/stated" > "$work/end"
  : > "$work/error"
  if ! test -s "$work/end"; then
    want=0
  elif grep -q '^exit ' "$work/end"; then
    want=$(cut -d ' ' -f 2 "$work/end")
  else
    want=1
    sed '1s/^[^ ]* //' "$work/end" > "$work/error"
  fi
  if test "$status" = "$want" && cmp -s "$work/seen" "$work/shown" &&
     cmp -s "$work/told" "$work/error"; then
    echo agrees
  else
    echo differs
  fi
}
while read -r leaf <&3; do
  shard=lyren/.x/tests/$leaf
  cat "$shard" >> "$work/texts"
  printf T | cat - "$shard" | "$work/cases" | tee -a "$work/lists"
  printf R | cat - "$shard" | "$work/cases" > "$work/requests"
  "$work/replay" < "$work/requests"
  printf N | cat - "$shard" | "$work/cases" > "$work/asked"
  printf O > "$work/observed"
  for ((k = 0; ; k++)); do
    printf 'S%d\n' "$k" | cat - "$shard" | "$work/cases" > "$work/given"
    test -s "$work/given" || break
    # A zero octet stands between the source and the recorded run of a case.
    head -z -n 1 "$work/given" | tr -d '\0' > "$work/source"
    tail -z -n +2 "$work/given" > "$work/record"
    # What the source imports of the library comes in front of it.
    "$work/library" < "$work/source" > "$work/unit"
    start=$(($(wc -c < "$work/unit") - $(wc -c < "$work/source")))
    : > "$work/lines"
    printf I | cat - "$work/unit" | "$t/lsp_parse" > "$work/image"
    printf G | cat - "$work/image" | "$t/next_groups" > "$work/grouped"
    cat "$work/grouped" >> "$work/lines"
    # Only a limit of the tasks in a scope goes with its line break, see request N.
    asked=$(sed -n "$((k + 1))p" "$work/asked")
    case $asked in C) printf C ;; *) printf '%s\n' "$asked" ;; esac |
      cat - "$work/image" | "$t/lsp_check" > "$work/checked"
    # lsp_settle may answer before it reads the image, which would break a pipe.
    printf Z | cat - "$work/checked" "$work/image" > "$work/settling"
    "$t/lsp_settle" < "$work/settling" > "$work/verdict"
    cat "$work/verdict" >> "$work/lines"
    if grep -Eq '^accepted($| |, zero )' "$work/verdict"; then
      printf E | cat - "$work/checked" "$work/image" | "$t/lsp_settle" > "$work/solved"
      : > "$work/answers"
      if test -s "$work/record"; then
        printf H | cat - "$work/record" > "$work/answers"
      fi
      printf D | cat - "$work/image" "$work/solved" "$work/answers" |
        "$t/next_run" | "$t/next_observe" |
        paste -s -d ' ' - > "$work/ran"
      cat "$work/ran" >> "$work/lines"
      printf K | cat - "$work/image" "$work/solved" | "$t/next_run" > "$work/staged"
      if ! "$work/collect" < "$work/staged" > "$work/table"; then
        head -n 1 "$work/table" >> "$work/lines"
      elif printf V | cat - "$work/staged" "$work/table" "$work/solved" |
        "$work/generate" > "$work/program"; then
        runtime=("$g"/runtime{,_marks,_utf8,_integers,_quotients,_texts}.lyr)
        if head -n 1 "$work/program" | grep -q 'with floats'; then
          runtime+=($(grep -v '^//' "$g/floats.files"))
        fi
        runtime+=("$g"/runtime_{elements,vecs,repeats,turns,counts,events,trace}.lyr)
        front=("$g/runtime_rooms.lyr")
        # C0 has too little room for a long program and its runtime, see generated.lyr.
        compile=$work/c0_wide lower=$work/lower
        if head -n 1 "$work/program" | grep -q 'with host$'; then
          runtime+=(lyren/interpret/record.lyr "$g/test_host.lyr")
          # A live line needs the calls of a process, which the binder knows.
          if grep -q '^pair_peers () = line' "$work/record"; then
            front=($(grep -v '^//' "$g/test_lines.files"))
            compile=$t/../bind lower=$t/../link
          else
            front+=("$g/test_no_lines.lyr")
          fi
        fi
        cat "${front[@]}" "${runtime[@]}" "$work/program" > "$work/whole"
        if ! "$compile" < "$work/whole" > "$work/compiled"; then
          head -n 1 "$work/compiled" | sed 's/^/compile /; s/@/ at byte /' >> "$work/lines"
        else
          "$lower" < "$work/compiled" > "$work/native"
          chmod 700 "$work/native"
          "$work/native" < "$work/record" | paste -s -d ' ' - >> "$work/lines"
        fi
      else
        head -n 1 "$work/program" >> "$work/lines"
      fi
      compare_coda >> "$work/lines"
    else
      printf 'unchecked\nunchecked\nunchecked\n' >> "$work/lines"
    fi
    awk -v n="$start" "$placed" "$work/lines" >> "$work/observed"
  done
  printf '\n' | cat "$work/observed" - "$shard" | "$work/cases"
  for ((k = 0; ; k++)); do
    printf 'A%d\n' "$k" | cat - "$shard" | "$work/cases" > "$work/given"
    test -s "$work/given" || break
    # The other environments need Node.js, see tests/compiler/wasm/plans.
    test "$(head -n 1 "$work/given")" = c_header || continue
    # The importer prints a module or the reason why there is none.
    tail -n +2 "$work/given" > "$work/source"
    if "$work/import" < "$work/source" > "$work/answer"; then
      "$work/library" < "$work/answer" > "$work/unit"
      printf I | cat - "$work/unit" | "$t/lsp_parse" > "$work/image"
      printf C | cat - "$work/image" | "$t/lsp_check" > "$work/checked"
      printf Z | cat - "$work/checked" "$work/image" > "$work/settling"
      "$t/lsp_settle" < "$work/settling" | cat - "$work/answer" > "$work/reply"
    else
      cp "$work/answer" "$work/reply"
    fi
    printf 'B%d\n%d\n' "$k" "$(wc -c < "$work/reply")" |
      cat - "$work/reply" "$shard" | "$work/cases"
  done
  for ((k = 0; ; k++)); do
    printf 'W%d\n' "$k" | cat - "$shard" | "$work/cases" > "$work/source"
    test -s "$work/source" || break
    status=0
    printf X | cat - "$work/source" | "$work/dependent" > "$work/reply" || status=$?
    { printf 'D%d\n%d\n' "$k" "$status"; cat "$work/reply"; printf '\n'; } |
      cat - "$shard" | "$work/cases"
  done
done 3< <(cat lyren/.x/runner/shards{,_2}.txt)
"$work/cases" < "$work/lists" | tee "$work/decoded"
"$work/tally" < "$work/texts" > "$work/counted"
diff -u "$work/decoded" "$work/counted"
```
