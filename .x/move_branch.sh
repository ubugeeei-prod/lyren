#!/usr/bin/env bash
# Move the checked-out branch over two renames on main: the extension .lr is
# now .lyr and the command lr is now lyren. Commit your work first, then run
#
#   git fetch origin
#   bash -c "$(git show origin/main:.x/move_branch.sh)"
#
# A clone of a fork names the remote of this repository instead:
#
#   bash -c "$(git show upstream/main:.x/move_branch.sh)" - upstream/main
#
# Each commit of the branch keeps its message, author and author date. Its
# files take the new names, and main's text of the rename is merged into every
# file that the branch changed. Where both changed a line, the line of the
# branch stays, with the new names in it. The old tip is printed first, so
# git reset --hard OLD_TIP takes everything back. Nothing is pushed.
set -euo pipefail
main=${1:-origin/main}
cd "$(git rev-parse --show-toplevel)"

fail() {
    printf '%s\n' "$@" >&2
    exit 1
}

# The commits of the rename, by the files that they added.
added() {
    git log --diff-filter=A --format=%H "$main" -- "$1" | tail -n 1
}
extension=$(added .config.lyr) renamed=$(added lyren/cli/main.lyr)
[[ $extension && $renamed ]] || fail "$main does not have the new names yet."
before=$(git rev-parse "$extension^")
[[ ! -d $(git rev-parse --git-path rebase-merge) ]] || fail 'Finish the rebase first.'
git diff --quiet HEAD || fail 'Commit or stash your changes first.'
if git merge-base --is-ancestor "$renamed" HEAD; then
    echo 'This branch already has the new names.'
    exit
fi
old=$(git rev-parse HEAD)
echo "The old tip is $old."
git merge-base --is-ancestor "$before" HEAD || git rebase "$before" || fail '' \
    "This conflict is older than the rename. Resolve it, run" \
    'git rebase --continue, then this script again.'
[[ -z $(git rev-list --merges "$before..HEAD") ]] || fail \
    'The branch has a merge commit. Rebase it first.'

temporary=$(mktemp -d)
trap 'rm -f "$temporary"/*; rmdir "$temporary"' EXIT
export GIT_INDEX_FILE=$temporary/index

# The new name of a path.
name() {
    local path=${1/#lyren\/lr\//lyren/cli/}
    [[ $path != *.lr ]] || path=${path%.lr}.lyr
    printf '%s\n' "$path"
}

# The new names in the text of the file whose path is $1.
words() {
    rename_path=$1 perl -0777 -pe '
        s/\.lr(?![A-Za-z0-9_])/.lyr/g;
        s/(\bextension\s*:?=\s*\\?")lr(\\?")/$1lyr$2/g;
        s/(<key>fileTypes<\/key><array><string>)lr(?=<)/$1lyr/g;
        s/(\bfile-types = \[\\?")lr(\\?"\])/$1lyr$2/g;
        s/((?:\t|\\t|^|")workspace(?:\t|\\t)[\w.-]+(?:\t|\\t))lr(\t|\\t)/$1lyr$2/gm;
        s/^([ \t]*(?:~~~|```))lr[ \t]*$/$1lyren/gm;
        my $start = qr/(?:(?<![A-Za-z0-9_.])|(?<=\\[ntr0])|(?<=\\x[0-9a-f]{2}))/;
        my $end = qr/(?![A-Za-z0-9_])/;
        s/\b([Aa])n((?:\s|\/\/|\\n)+[`"(]?)(?=(?:lr|LR_HOME|LR_TEST_CASE)$end)/$1$2/g;
        s/lyren\/lr\//lyren\/cli\//g;
        s/(?:(?<=\.\.\/)|(?<![\w\/.]))lr\/(\w+)\.lyr/cli\/$1.lyr/g;
        s/(?<!id=")(?<!id=\\")(?<!#)${start}lr$end/lyren/g;
        s/${start}LR_(HOME|TEST_CASE)$end/LYREN_$1/g;
        s/${start}LR$end/LYREN/g unless $ENV{rename_path} =~
            m{^lyren/(?:compiler/backends/native|\.x/tests/division)/};
    '
}

# Is the file at this path text, whose names change?
renames() {
    case $1 in
        *.b0 | *.pdf | *.static | *.wasm | *.lrp) return 1 ;;
    esac
}

# Write the text at path $2 of commit $1 with the new names to file $3.
text() {
    if renames "$2"; then
        git cat-file blob "$1:$2" | words "$2" > "$temporary/$3"
    else
        git cat-file blob "$1:$2" > "$temporary/$3"
    fi
}

put() {
    git update-index --add --cacheinfo "$1,$2,$3"
}

# Merge what main did to the file at path $2 into the text in the file mine.
# $1 is its path before the rename. A plain change of names is there already.
merge() {
    text "$before" "$1" base
    git cat-file blob "$renamed:$2" > "$temporary/main"
    ! cmp -s "$temporary/base" "$temporary/main" || return 0
    if ! git merge-file -p --quiet "$temporary/mine" "$temporary/base" \
        "$temporary/main" > "$temporary/merged"; then
        echo "$2" >> "$temporary/both"
        git merge-file -p --ours --quiet "$temporary/mine" \
            "$temporary/base" "$temporary/main" > "$temporary/merged"
    fi
    mv "$temporary/merged" "$temporary/mine"
}

# Fill the index with the renamed tree and the changes of commit $1 to main.
# One row of git diff-tree --raw gives the modes, the objects and the paths.
translate() {
    local commit=$1 mode object state from to target source blob
    git read-tree "$renamed"
    while IFS= read -r -d '' row; do
        read -r _ mode _ object state <<< "$row"
        IFS= read -r -d '' from
        to=$from
        [[ $state != [RC]* ]] || IFS= read -r -d '' to
        source=$(name "$from") target=$(name "$to")
        [[ $state != [DR]* ]] || git update-index --force-remove "$source"
        [[ $state != D ]] || continue
        if [[ $mode == 120000 || $mode == 160000 ]]; then
            put "$mode" "$object" "$target"
            continue
        fi
        text "$commit" "$to" mine
        if [[ $state != A ]] && git cat-file -e "$renamed:$source" 2> /dev/null; then
            merge "$from" "$source"
        fi
        blob=$(git hash-object -w --no-filters "$temporary/mine")
        put "$mode" "$blob" "$target"
    done < <(git diff-tree -r -z -M --raw "$before" "$commit")
}

tip=$renamed
: > "$temporary/both"
for commit in $(git rev-list --reverse "$before..HEAD"); do
    translate "$commit"
    tree=$(git write-tree)
    {
        read -r GIT_AUTHOR_NAME
        read -r GIT_AUTHOR_EMAIL
        read -r GIT_AUTHOR_DATE
    } < <(git log -1 --format='%an%n%ae%n%ad' --date=raw "$commit")
    export GIT_AUTHOR_NAME GIT_AUTHOR_EMAIL GIT_AUTHOR_DATE
    git cat-file commit "$commit" | sed '1,/^$/d' > "$temporary/message"
    tip=$(git commit-tree "$tree" -p "$tip" < "$temporary/message")
    git log -1 --format='%h %s' "$tip"
done
both=$(sort -u "$temporary/both")
unset GIT_INDEX_FILE GIT_AUTHOR_NAME GIT_AUTHOR_EMAIL GIT_AUTHOR_DATE
git reset -q --hard "$tip"

[[ -z $both ]] || printf '%s\n' '' \
    'Main and the branch changed the same lines here. Read these files again:' "$both"
old_name='(?<![A-Za-z0-9_.#])(?<!id=")lr(?![A-Za-z0-9_])|\.lr(?![A-Za-z0-9_])'
left=$(
    git diff --name-only --diff-filter=d "$renamed" HEAD | while IFS= read -r path; do
        ! renames "$path" || git grep -n -I -P "$old_name" HEAD -- "$path" || true
    done
)
[[ -z $left ]] || printf '%s\n' '' 'These lines still have the old names:' "$left"
cat <<END

Now run git rebase $main, build the tools again with ./x boot, and format the
source files of the branch: the longer names can move an alignment.
END
