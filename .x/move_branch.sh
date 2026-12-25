#!/usr/bin/env bash
# Move the checked-out branch over a rename on main: the command lyren is now
# lyr. Commit your work first, then run
#
#   git fetch origin
#   bash -c "$(git show origin/main:.x/move_branch.sh)"
#
# A clone of a fork names the remote of this repository instead:
#
#   bash -c "$(git show upstream/main:.x/move_branch.sh)" - upstream/main
#
# Each commit of the branch keeps its message, author and author date. Main's
# text of the rename is merged into every file that the branch changed. Where
# both changed a line, the line of the branch stays, with the new name in it. The
# old tip is printed first, so git reset --hard OLD_TIP takes everything back.
# Nothing is pushed.
set -euo pipefail
export GIT_PAGER=cat
main=${1:-origin/main}
cd "$(git rev-parse --show-toplevel)"

fail() {
    printf '%s\n' "$@" >&2
    exit 1
}

# git log without the settings of the user that change what it prints.
log() {
    git -c log.follow=false -c log.showSignature=false log "$@"
}

renamed=$(log -1 --format=%H --grep='^refactor!: name the command lyr$' "$main")
[[ $renamed ]] || fail "$main does not have the new name yet."
before=$(git rev-parse "$renamed^")
[[ ! -d $(git rev-parse --git-path rebase-merge) ]] || fail 'Finish the rebase first.'
git diff --quiet HEAD || fail \
    'Commit your changes first. The script moves only commits.'
if git merge-base --is-ancestor "$renamed" HEAD; then
    echo 'This branch already contains the rename. Nothing was moved.'
    exit
fi
old=$(git rev-parse HEAD)
echo "The old tip is $old."
git merge-base --is-ancestor "$before" HEAD || git rebase "$before" || fail '' \
    "This conflict is older than the rename. Resolve it, run" \
    'git rebase --continue, then this script again.'
[[ -z $(git rev-list --merges "$before..HEAD") ]] || fail \
    "The branch has a merge commit. Run git rebase $before," \
    'then this script again.'
head=$(git rev-parse HEAD)

temporary=$(mktemp -d)
trap 'rm -f "$temporary"/*; rmdir "$temporary"' EXIT
export GIT_INDEX_FILE=$temporary/index

# The new name in a text. The language keeps the name lyren, and so do its folder, its
# fences, what editors call it, the skills and the extension. A file that holds a zero
# byte is not text and stays as it is.
words() {
    perl -0777 -pe '
        next if /\0/;
        my $start = qr/(?:(?<![A-Za-z0-9_])|(?<=\\[ntr0])|(?<=\\x[0-9a-f]{2}))/;
        my $end = qr/(?![A-Za-z0-9_])/;
        my $keep = "\x01";
        # A pinned tool stands in tools/lyren/VERSION/bin/lyren.
        s/(tools\/|")lyren\/(?=(?:0\.\d|1\.2|other|real|absent|changed|local)$end)/$1lyr\//g;
        s/${start}lyren(?=\/)/$keep/g;
        s/((?:```|~~~)[ ]?)lyren$end/$1$keep/g;
        # The names that editors give the language, and the extension.
        s/${start}lyren(?=\.(?:lyren|vim|lua|el|tmLanguage)$end)/$keep/g;
        s/(?<=[a-z]\.|$keep\.)lyren$end/$keep/g;
        s/((?:ubugeeei-prod\/|pack\/|start\/|\.emacs\.d\/|setfiletype ))lyren$end/$1$keep/g;
        s/\x27lyren\x27/\x27$keep\x27/g;
        s/((?:name|publisher|id|language|owner|source|Publisher)(?:\\")?(?:: ?|=| = )\\")lyren(?=\\")/$1$keep/g;
        s/((?:language-servers = \[|\bend ")\\")lyren(?=\\")/$1$keep/g;
        s/${start}lyren(?=`? (?:language|filetype|client|folder)$end)/$keep/g;
        s/(?<=\$)lyren(?=`| reads)/$keep/g;
        # The marks in the files of a user, which a later setup looks for.
        s/([Ww]ritten by |(?:>>>|<<<) )lyren(?= editor setup)/$1$keep/g;
        s/${start}lyren(?= editor setup(?: |\\n"\s*")block)/$keep/g;
        # Skills, folders and formats with a hyphen. The programs of the package move.
        s/${start}lyren(?=-(?!(?:check|sys|tools|run|build|with)$end))/$keep/g;
        s/${start}lyren_(session|result|request|build)$end/lyr_$1/g;
        s/${start}(run|fuzz|native)([_-])lyren$end/$1$2lyr/g;
        s/${start}lyren$end/lyr/g;
        s/$keep/lyren/g;
    '
}

# Is the file at this path text, whose words change?
renames() {
    case $1 in
        *.b0 | *.pdf | *.static | *.wasm | *.lrp) return 1 ;;
    esac
}

# Write the text at path $2 of commit $1 with the new names to file $3.
text() {
    if renames "$2"; then
        git cat-file blob "$1:$2" | words > "$temporary/$3"
    else
        git cat-file blob "$1:$2" > "$temporary/$3"
    fi
}

put() {
    git update-index --add --replace --cacheinfo "$1,$2,$3"
}

# Merge what main did to the file at path $1 into the text in the file mine. $2 is
# its path on the branch. A plain change of names is there already.
merge() {
    text "$before" "$1" base
    git cat-file blob "$renamed:$1" > "$temporary/main"
    ! cmp -s "$temporary/base" "$temporary/main" || return 0
    if ! git merge-file -p --quiet "$temporary/mine" "$temporary/base" \
        "$temporary/main" > "$temporary/merged"; then
        both+=$2$'\n'
        git merge-file -p --ours --quiet "$temporary/mine" \
            "$temporary/base" "$temporary/main" > "$temporary/merged"
    fi
    mv "$temporary/merged" "$temporary/mine"
}

# Fill the index with the renamed tree and the changes of commit $1 to main.
# One row of git diff-tree --raw gives the modes, the objects and the paths.
translate() {
    local commit=$1 mode object state from to blob
    # Every diff starts at the old main, so the last one names all the files.
    both=
    git read-tree "$renamed"
    while IFS= read -r -d '' row; do
        read -r _ mode _ object state <<< "$row"
        IFS= read -r -d '' from
        to=$from
        [[ $state != [RC]* ]] || IFS= read -r -d '' to
        [[ $state != [DR]* ]] || git update-index --force-remove "$from"
        [[ $state != D ]] || continue
        if [[ $mode == 160000 ]]; then
            put "$mode" "$object" "$to"
            continue
        fi
        text "$commit" "$to" mine
        # The text of a symbolic link is a path, with no lines to merge.
        if [[ $mode != 120000 && $state != A ]] &&
            git cat-file -e "$renamed:$from" 2> /dev/null; then
            merge "$from" "$to"
        fi
        blob=$(git hash-object -w --no-filters "$temporary/mine")
        put "$mode" "$blob" "$to"
    done < <(git diff-tree -r -z -M --raw "$before" "$commit")
}

tip=$renamed both=
for commit in $(git rev-list --reverse "$before..$head"); do
    translate "$commit"
    tree=$(git write-tree)
    {
        read -r GIT_AUTHOR_NAME
        read -r GIT_AUTHOR_EMAIL
        read -r GIT_AUTHOR_DATE
    } < <(log -1 --format='%an%n%ae%n%ad' --date=raw "$commit")
    export GIT_AUTHOR_NAME GIT_AUTHOR_EMAIL GIT_AUTHOR_DATE
    git cat-file commit "$commit" | sed '1,/^$/d' > "$temporary/message"
    tip=$(git commit-tree "$tree" -p "$tip" < "$temporary/message")
    log -1 --format='%h %s' "$tip"
done
unset GIT_INDEX_FILE GIT_AUTHOR_NAME GIT_AUTHOR_EMAIL GIT_AUTHOR_DATE
[[ $(git rev-parse HEAD) == "$head" ]] && git reset -q --keep "$tip" || fail '' \
    'The branch or its files changed while the script ran, or a new file is in' \
    'the way. Nothing was moved. Commit your changes or put the new file' \
    'elsewhere, then run the script again.'

[[ -z $both ]] || printf '%s\n' '' \
    'Main and the branch changed the same lines here. Read these files again:' \
    "${both%$'\n'}"
cat <<END

Now run git rebase $main, build the tools again with ./x boot, and format the
source files of the branch: the shorter name can move an alignment. If the
branch is on GitHub already, replace it with git push --force-with-lease.
Do not run git pull: it brings the old commits back.
END
