# Repeat the comparison

Use a trusted checkout with a [boot](../../.x/setup.md) and Bash. Replay
also needs jq and GNU `timeout` (`gtimeout` on macOS). Start at the root.
Run the blocks in order in the same Bash session. To reproduce this round,
use the compiler and Git tree at `52e9086f9b`. Keep a copy of `qy/guide`
in that checkout. The commit predates the experiment.

On macOS arm64 with Bash 3.2 the boot stopped in `source_files` because
`find` received several paths as one. For this round we ran a private
copy of `.x/boot.sh` in Bash with `.x/{called,used}.awk` expanded to
`.x/called.awk .x/used.awk` in the array. This left the compiler sources
unchanged.

## Check the examples

```bash
set -eu
umask 077
lyr=$(cat .work/boot-path)
q=qy/guide
work=$(mktemp -d "$PWD/.work/guide.XXXXXXXX")
mkdir "$work/examples"
"$lyr" exec --native "$q/examples.lyr" -- \
  "$lyr" "$work/examples" "$q/primer.md"
```

Expect `Checked 9 examples` and exit 0. [CI](../../.github/workflows/check.yml)
runs this check with the current boot. [The checker](examples.lyr) takes
each `lyren full` fence and the `text` fence after it. It runs `check` and
`exec` in Lyren and compares the whole output, including `value ()`.
A missing pair, an empty page or a mismatch fails. Inspect the numbered file
in the scratch directory and the first diagnostic before changing an answer.

## Replay the calls

This tests the recorded sources without starting agents. [Each row](calls.jsonl)
is one call. A missing `source` repeats the previous version of that task.
Missing output streams are empty. Keep the file names relative so that
locations in diagnostics agree. Run this after the setup above.

```bash
limit=$(command -v gtimeout || command -v timeout)
mkdir "$work/replay"
count=0
while IFS= read -r row; do
  read -r packet task verb code score < <(
    jq -r '[.packet,.task,.verb,.status,.score] | @tsv' <<< "$row"
  )
  (
    cd "$work/replay"
    if jq -e 'has("source")' <<< "$row" >/dev/null; then
      jq -j .source <<< "$row" > "$task.lyr"
    fi
    status=0
    "$limit" 60 "$lyr" "$verb" "$task.lyr" \
      </dev/null >out 2>err || status=$?
    test "$status" = "$code"
    jq -j '.stdout // ""' <<< "$row" | cmp - out
    jq -j '.stderr // ""' <<< "$row" | cmp - err
  )
  if [ "$score" = exact ]; then
    sed '$ { /^value /d; }' "$work/replay/out" | cmp - "$q/$packet/$task.out"
  fi
  count=$((count + 1))
done < "$q/calls.jsonl"
test "$count" = 72
echo "$count calls matched"
```

Expect `72 calls matched`. On a difference, inspect row `$((count + 1))`,
`out` and `err` in `$work/replay`. Later compilers may give new messages.
Replaying the programs measures those changes separately from a new writer.

## Give six new writers the same budget

Follow the [plan](plan.md). To repeat this comparison, keep both task
sheets and the primer fixed. To test a revised primer, have an independent
author prepare new held tasks and answers. Freeze them before drafting.
Keep them out of the guide author's context until the new primer is frozen.

After the setup and replay above, prepare one directory per writer. This
adapts the [writer wrapper](../error/README.md#record-real-mistakes).
The repository condition reads a fixed Git tree without the experiment.

```bash
base=$(git rev-parse '52e9086f9b^{commit}')
for packet in held seen; do
  for arm in none guide repo; do
    folder="$work/$packet-$arm"
    mkdir "$folder" "$folder.log" "$folder.log/tries" "$folder.log/reads"
    {
      cat "$q/writer.md"
      echo
      cat "$q/$arm.md"
      echo
      cat "$q/$packet/tasks.md"
    } > "$folder/packet.md"
    {
      echo '#!/bin/bash'
      printf 'real=%q limit=%q log=%q\n' "$lyr" "$limit" "$folder.log/tries"
      cat <<'EOF'
set -eu
call=$(printf '%s/%03d' "$log" "$(ls "$log" | wc -l)")
mkdir "$call"
printf '%s\n' "$*" > "$call/args"
cp "$2" "$call/source"
status=0
"$limit" 60 "$real" "$1" "$2" >"$call/out" 2>"$call/err" || status=$?
echo "$status" > "$call/status"
cat "$call/out"
cat "$call/err" >&2
exit "$status"
EOF
    } > "$folder/lyr"
    chmod 700 "$folder/lyr"
    if [ "$arm" = none ]; then continue; fi
    {
      echo '#!/bin/bash'
      printf 'arm=%q rev=%q root=%q log=%q\n' \
        "$arm" "$base" "$PWD" "$folder.log/reads"
      cat <<'EOF'
set -eu
call=$(printf '%s/%03d' "$log" "$(ls "$log" | wc -l)")
mkdir "$call"
printf '%s\n' "$*" > "$call/args"
if [ "$arm" = guide ]; then
  cat "$root/qy/guide/primer.md" > "$call/out"
else
  cd "$root"
  case "$1" in
    file) first=${3:-1}
          last=${4:-$((first+119))}
          git show "$rev:$2" | sed -n "${first},${last}p" ;;
    list) git ls-tree -r --name-only "$rev" -- "$2" | head -60 ;;
    find) git grep -nIF -e "$2" "$rev" -- "$3" | cut -d: -f2- | head -60 ;;
  esac | head -120 | LC_ALL=C cut -b1-160 > "$call/out"
fi
cat "$call/out"
EOF
    } > "$folder/read"
    chmod 700 "$folder/read"
  done
done
```

Use fresh contexts of the same model with the same effort. Replace `DIR`
with just that writer's absolute path in the following instruction.

> You are a fresh writer in a controlled Lyren programming session. Work only
> in DIR using Bash. Do not use previous conversation, explore any other
> locations or use outside sources, repository instructions, skills, agents
> or other tools for information. Read packet.md in full first and follow it
> exactly. Use shell/exec_command for the packet commands and writing your own
> files, preserve whole tool replies (max_output_tokens at least 10000), and
> run wrapper calls serially from this exact directory. A nonzero exit is
> normal feedback. Do all four tasks with the precise fixed number and order
> of compiler calls. Do not report to the user, commit, or modify files outside
> this workspace. End with the short answer the packet asks for.

The wrappers record calls. They rely on writers following the instructions.
Use isolated environments for untrusted writers. Inspect each log before
scoring. If a packet, order, budget or source is missing, record the failure
and repeat that session with a fresh writer and empty directories.

## Count calls and tokens

Expect 12 numbered `tries` per writer, three per letter in order. Check that
every program computes the answer. Follow the [scoring rules](plan.md).
Compare stdout with the corresponding `.out` file as in the replay, only
after exit 0 on an execution. Record the score of each call and count the
last execution once per task. Preserve the inputs and both streams.

Use Node.js and npm for the same token counter. Install it only in the
private directory from the setup. Count each file separately, preserving
trailing newlines. This block works after the preparation above. Run it again
when the writers finish.

```bash
mkdir -p "$work/counter"
npm install --prefix "$work/counter" --ignore-scripts --no-fund --no-audit \
  gpt-tokenizer@3.4.0
count_tokens() {
  node -e '
    const load = require("module").createRequire(process.argv[1])
    const { encode } = load("gpt-tokenizer/encoding/o200k_base")
    const read = path => require("fs").readFileSync(path, "utf8")
    console.log(process.argv.slice(2).reduce((n,p) => n + encode(read(p)).length, 0))
  ' "$work/counter/package.json" "$@"
}
tokens=$(count_tokens "$q/primer.md")
echo "$tokens tokens"
test "$tokens" -le 8000
shopt -s nullglob
for folder in "$work"/{held,seen}-{none,guide,repo}; do
  echo "${folder##*/}" "$(count_tokens "$folder/packet.md")" \
    "$(count_tokens "$folder.log"/reads/*/out)" \
    "$(count_tokens "$folder.log"/tries/*/{out,err})"
done
```

Expect `3728 tokens` for the primer. Each row gives the packet, reference
and compiler counts. The last two start at zero. Compare the totals with
[the observed counts](README.md#tokens-read). Reference requests are
[recorded in order](reads.tsv), with arguments joined by spaces for display.
The literal after `find ` extends to the last space before the directory.
Do not run the request column as shell commands.
