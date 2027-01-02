# Fetch packages from Git repositories made here, see ../fetched_checks.lyr. $L is lyr,
# and checks.txt has what this prints. Nothing here asks a network.
umask 022
export LC_ALL=C GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null
export GIT_AUTHOR_NAME=kit GIT_AUTHOR_EMAIL=kit@example.com GIT_AUTHOR_DATE='@0 +0000'
export GIT_COMMITTER_NAME=kit GIT_COMMITTER_EMAIL=kit@example.com
export GIT_COMMITTER_DATE='@0 +0000'
here=$PWD
said() { echo "== $1"; }

# What Git itself says differs between its versions. Dates and names are fixed above, so
# the commits are not.
shown() { grep -v '^fatal: \|^error: \|^remote: ' | sed "s,$here,PLACE,g"; }
lyr() { "$L" "$@" 2>&1 | shown; }

# Three packages have a file of one name here: two stand side by side, and one is inside
# of the first. A fourth is the whole repository. The first also lists what does not count
# for those who use it, and Git would write its sources in another way or run a filter.
kits() {
  git init -q --object-format="$2" "$1"
  (
    cd "$1"
    mkdir -p pkgs/one/deep pkgs/two pkgs/none
    library() { echo "let {pub} $2 := \"$2 \"" > "$1"; }
    package() {
      printf 'let env.std.build.(lib, package)\n\nlet {pub} %s := package (' "$2"
      echo "targets := [lib (name := \"say\")])"
    } > "$1/.config.lyr"
    package . kits
    library say.lyr whole
    package pkgs/one/deep deep
    library pkgs/one/deep/say.lyr deep
    library pkgs/one/say.lyr one
    library pkgs/none/say.lyr none
    cp ../one.txt pkgs/one/.config.lyr
    cp ../two.txt pkgs/two/.config.lyr
    printf 'let env.deps.one.say.(one)\n\nlet {pub} two := one\n' > pkgs/two/say.lyr
    echo 'this is no source' | tee pkgs/one/broken.lyr > pkgs/one/checks.lyr
    ln -s ../../../../app/app.lyr pkgs/one/link.lyr
    git add -A
    git commit -qm kits
    echo '*.lyr text eol=crlf filter=ran working-tree-encoding=UTF-16' > .gitattributes
    git add .gitattributes 2> /dev/null
    git commit -qm attributes 2> /dev/null
    git tag -am named named
    git rev-parse HEAD
  )
}

# The root with these packages at one commit.
rooted() {
  sed "s,PLACE,$here,; s,COMMIT,$1,; s;PACKAGES;$2;" root.txt > .config.lyr
}
first=$(kits kits sha1)
both='near "one" "pkgs/one", near "two" "pkgs/two"'
mkdir app
cp app.txt app/.config.lyr
cp main.txt app/app.lyr
rooted "$first" "$both"

said "a list and a build say what is missing and ask nobody"
lyr pkg list
lyr build //app:app
ls .work/.packages 2> /dev/null

said "each package comes once"
lyr pkg fetch
lyr pkg fetch
ls .work/.packages
ls -A .work/.packages/*one

said "only its libraries count here, and they are in the full dialect"
lyr pkg list
lyr plan | grep -c broken
lyr run --bin app
lyr test
lyr lint

said "a build needs the repository no more, and Git changed nothing"
mv kits moved
echo >> app/app.lyr
lyr run --bin app
cmp moved/pkgs/one/say.lyr .work/.packages/*one/say.lyr
cat .work/.packages/*one/link.lyr; echo
mv moved kits

said "the lock has the commit, and an edit of a package is not its content"
lyr pkg lock
grep '^git' lyr.lock | sed "s,$here,PLACE,"
lyr pkg verify --frozen
echo >> .work/.packages/"$first"+pkgs+one/say.lyr
lyr build //app:app --frozen
rm -r .work/.packages/"$first"+pkgs+one
lyr pkg fetch
lyr pkg verify --frozen

said "a hook of Git keeps its own index and repository"
rm -rf .work/.packages
GIT_DIR=$here/kits/.git GIT_INDEX_FILE=$here/own GIT_WORK_TREE=$here lyr pkg fetch
ls own 2> /dev/null

said "another commit is another directory"
git -C kits commit -q --allow-empty -m more 2> /dev/null
next=$(git -C kits rev-parse HEAD)
rooted "$next" "$both"
lyr pkg fetch
ls -d .work/.packages/*two | wc -l | tr -d ' '
lyr build //app:app --frozen

said "these leave nothing behind"
refused() { rooted "$1" "$2"; lyr pkg fetch; ls -d .work/.packages/*+* | wc -l | tr -d ' '; }
refused "$next" 'near "gone" "pkgs/gone"'
refused "$next" 'near "none" "pkgs/none"'
refused "$next" 'near "file" "pkgs/two/say.lyr"'
refused 0123456789abcdef0123456789abcdef01234567 'near "one" "pkgs/one"'
refused "$(git -C kits rev-parse named)" 'near "one" "pkgs/one"'

said "the repository itself is a package, also one of SHA-256"
rm -rf kits
whole=$(kits kits sha256)
rooted "$whole" 'near "one" ".", near "two" "pkgs/one/deep"'
lyr --ai pkg fetch
lyr --ai pkg fetch
cat .work/.packages/"$whole"/say.lyr .work/.packages/"$whole"+*/say.lyr

said "a workspace without packages has nothing to fetch"
rooted "$next" ''
lyr pkg fetch
lyr pkg fetch again
