# Build programs of a package that brings C code, see ../objects_checks.lyr. $L is lyr,
# and checks.txt has what this prints on each host.
umask 022
case $(uname) in
  Darwin) here=aarch64-macos there=x86_64-linux-none ;;
  *) here=x86_64-linux-none there=aarch64-macos ;;
esac
mkdir -p home/tools/cc/1.0/bin kit app
cp cc.sh home/tools/cc/1.0/bin/cc
chmod 755 home/tools/cc/1.0/bin/cc
cp root.txt .config.lyr
export LYREN_HOME="$PWD/home"
place=$(pwd -P)
said() { echo "== $1"; }
runs() { wc -l < runs | tr -d ' '; : > runs; }
lyr() {
  $L "$@" > out.txt 2>&1 < /dev/null; status=$?
  sed "s,$place/,,g; s/$here/HERE/g; s/$there/THERE/g; s/  [0-9]* bytes//" out.txt
  [ $status = 0 ] || echo "exit $status"
  return $status
}
tests() {
  wanted=$1 text=$2; shift 2
  lyr test "$@" > said.txt; [ $? = $wanted ] && grep -c "$text" said.txt
}
built() { lyr build "//app:$1" && ".work/dev/app/$1"; }
kit() { sed "s/HERE/$here/; s/OTHER/$there/; $1" kit.txt > kit/.config.lyr; }
app() { sed "s/FIRST/$1/" app.txt > app/.config.lyr; }
adds() { echo "unsigned kit_add(unsigned a, unsigned b) { return $1; }"; }
kit; app add
cp add.txt kit/add.lyr
sed 's/kit_add/kit_same/; s/double/triple/; s/2$/3/' add.txt > kit/other.lyr
echo 'let {pub} one := 1' > kit/twin.lyr
cp app_main.txt app/app.lyr
cp plain.txt app/plain.lyr
cp suite.txt app/checks.lyr
cp user.txt kit/user.lyr
adds 'a + b' > kit/add.c
same='unsigned kit_same(unsigned a, unsigned b) { return a + b; }'
echo "$same" > kit/same.c
: > runs

said "a program that calls no C of the library links none and runs no generator"
built plain; runs
# The same program without the field has the same key.
kit '/^  objects := \[$/,/^  \],$/d; /^  objects := /d; s/, objects := .*/)/'
built plain; kit

said "a program that calls it links each file once, and the next build is the same"
built app; runs
built app; runs

said "the copy of an object is not written through a symlink"
copy=$(find .work -name '*.1')
rm "$copy" "${copy%.1}" "${copy%.1}.key"
echo kept > victim; ln -s "$PWD/victim" "$copy"
built app; cat victim
rm "$copy"; built app > /dev/null; : > runs

said "other C code makes another program, and the old code the old one"
adds 'a * b' > kit/add.c
built app; runs
built plain
adds 'a + b' > kit/add.c
built app; runs

said "a suite links them as well, also with its coverage, but not as a file"
# On Linux no suite calls C yet, with or without objects, since it has its arguments too.
case $(uname) in
  Darwin) ends=0 one='ok adds in C' two=$one alone=1 three='takes a file links none' ;;
  *) ends=2 one='import of a service beside C' two='Not evaluated yet' alone=2 three=$one ;;
esac
tests $ends "$one" //app:checks
tests $ends "$two" --coverage //app:checks
tests $alone "$three" app/checks.lyr

said "only a build for its own machine runs the generator of an object"
lyr build; runs
lyr build //kit:there
lyr plan | grep '^object' | sort

said "another generator can read the object, and then a build of everything makes it"
rm kit/here.o
kit 's/targets := \[here, /targets := [here, about, /'; lyr build; runs

said "a command that takes a file links no objects"
lyr exec app/app.lyr
lyr build app/app.lyr --out app/out
lyr exec app/plain.lyr

said "a file with a function of the system needs nothing from above its workspace"
# Nobody can read the configuration there. On Linux a program that root runs can.
mkdir -p above/inner
echo 'let' > above/.config.lyr; chmod 000 above/.config.lyr
echo 'let env.std.build.(full, workspace)' > above/inner/.config.lyr
echo 'let {pub} root := workspace (dialect := full)' >> above/inner/.config.lyr
sed 's/"kit_add"/"abs"/; s/u32 -> u32 -> u32 := m/u32 -> u32 := m/' add.txt > above/inner/part.lyr
sed 's/deps.kit.add.(kit_add)/part.(kit_add)/; s/kit_add 2 3/kit_add 5/' app_main.txt \
  > above/inner/main.lyr
lyr exec above/inner/main.lyr
rm -rf above

said "a program for another machine is an object that nobody has linked yet"
# Only a Mac checks this, and says nothing if it is so. Its type in the header is 1. Linux
# cannot make a program that calls C for another machine yet.
if [ "$(uname)" = Darwin ]; then
  lyr build --target x64_linux app/app.lyr --out app/there > /dev/null
  [ "$(od -An -tx1 -j16 -N2 app/there | tr -d ' ')" = 0100 ] || echo "not an object"
fi

said "no entry for the target"
kit "/^    (target := \"$here\"/d"
built app; built plain

said "a function of a framework or a library of macOS needs no object"
# Only a Mac has these. It says nothing if the program runs as a target and as a file. Two
# names stand for the function, which is no second definition.
provided() {
  echo "let env.core.num.($2)" > kit/add.lyr
  for name in asked again; do
    cat >> kit/add.lyr << END

let {pub} $name : () -> $2 := foreign (
  symbol := "$1", target := "aarch64-macos", convention := "aapcs64",
  failure := "infallible", $3,
)
END
  done
  built app | grep -qx true || cat out.txt
  lyr exec app/app.lyr | grep -qx true || cat out.txt
}
# An object that has the function as well would take its place, so this has to fail. A
# program with no other function of C links no object.
rivals() {
  own="$3 $1(void) { return 0; }"
  kit; echo "$(adds 'a + b') $own" > kit/add.c
  built app | grep -qx true || cat out.txt
  adds 'a + b' > kit/add.c
  sed '/^let env/d; /double/d' add.txt >> kit/add.lyr
  sed -i '' "s/($2)/($2, u32)/" kit/add.lyr
  cp app/app.lyr asked.txt
  sed -i '' 's/asked)/asked, kit_add)/; s/1[.0]* < asked ()/kit_add 2 3} ${&/' app/app.lyr
  built app | grep -qx '5 true' || cat out.txt
  twice="both define the C symbol $1."
  # The size of the last one has only zeros in its lower word.
  for other in "$own" "__attribute__((weak)) $own" "__attribute__((common)) int $1;" \
    "__attribute__((common)) char $1[4294967296];"; do
    echo "$(adds 'a + b') $other" > kit/add.c
    built app | grep -qx "lyr: macOS and //kit:twin $twice" || cat out.txt
  done
  # The object of other stands in front of that of twin.
  app 'add, other'; echo "$(adds 'a + b') $own" > kit/add.c
  built app | grep -qx "lyr: macOS and //kit:twin $twice" || cat out.txt
  adds 'a + b' > kit/add.c; echo "$same $own" > kit/same.c
  built app | grep -qx "lyr: macOS and //kit:other $twice" || cat out.txt
  echo "$same" > kit/same.c; app add
  cp asked.txt app/app.lyr
}
if [ "$(uname)" = Darwin ]; then
  cat > app/app.lyr << 'END'
let env.deps.kit.add.(again, asked)
let env.std.io.(println)

let main := | () -> println "${1 < asked () + again ()}"
END
  provided zlibCompileFlags u64 'library := "z"'
  rivals zlibCompileFlags u64 'unsigned long'
  sed -i '' 's/1 </1.0 </' app/app.lyr
  kit "/^    (target := \"$here\"/d"
  provided CFAbsoluteTimeGetCurrent f64 'framework := "CoreFoundation"'
  rivals CFAbsoluteTimeGetCurrent f64 double
  cp add.txt kit/add.lyr
  cp app_main.txt app/app.lyr
  built app > /dev/null
fi

said "another library with the source brings no object either"
kit "/^    (target := \"$here\"/d; s/twin, add, other\])/twin, alias, add, other])/"
built app; lyr exec app/app.lyr
kit 's/twin, add, other\])/twin, add, other, alias])/'
lyr exec app/app.lyr

said "a file that only an import finds belongs to the library that imports it"
cp add.txt kit/calls.lyr
echo 'let {pub} env.package.calls.(double, kit_add)' > kit/add.lyr
kit; built app
kit "/^    (target := \"$here\"/d"; built app
kit; lyr exec app/app.lyr
kit 's/other\])/other, user])/'; lyr build //kit:user
# Twin leads to a module below that one and not to it, so its object does not count.
mkdir kit/calls
echo 'let {pub} one := 1' > kit/calls/child.lyr
echo 'let {pub} env.package.calls.child.(one)' > kit/twin.lyr
echo 'let {pub} env.package.twin.(one)' >> kit/add.lyr
kit "/^    (target := \"$here\"/d"; built app
# Nor does it lead there with the text of an import in a string.
printf '%s\n' 'let {pub} one := 1' 'let text := raw """' 'let env.package.calls.(kit_add)' \
  '"""' > kit/twin.lyr
built app
rm -r kit/calls
# The driver has little memory and time. So it reads the long source and the imports of each
# file once. Here 45 files call C, and 45 others read them through one and 25 long names.
numbers=$(awk 'BEGIN { for (i = 1; i < 46; i++) print i }')
long=$(printf '%0190d' 0 | tr 0 n)
for i in $numbers; do
  [ "$i" -lt 26 ] || break
  echo "let {pub} n$i := 1" > "kit/$long$i.lyr"; echo "let env.package.$long$i.(n$i)" >> long.txt
done
{
  for i in $numbers; do
    sed "s/kit_add/kit_$i/g; /double/d" add.txt > kit/calls$i.lyr
    echo "let {pub} env.package.calls$i.(kit_$i)" >> kit/calls_all.lyr
    { echo "let {pub} env.package.calls_all.(kit_$i)"; cat long.txt; } > kit/calls_by$i.lyr
    echo "let {pub} env.package.calls_by$i.(kit_$i)"
  done
  awk 'BEGIN { for (i = 0; i < 9000; i++) print "// A comment makes this source a long one, which takes much room." }'
} > kit/add.lyr
{
  echo 'let env.std.io.(println)'
  for i in $numbers; do
    echo "let env.deps.kit.add.(kit_$i)"
    adds 'a + b' | sed "s/kit_add/kit_$i/" >> many.c
    echo "    let _ := kit_$i 1 2;" >> many.txt
  done
  echo 'let main :='; echo '  | () -> ('; cat many.txt; echo '    println "${kit_1 1 2}"'; echo '  )'
} > app/app.lyr
cp kit/add.c add.c; cp many.c kit/add.c
kit; built app
cp add.c kit/add.c; rm kit/calls_* kit/calls[0-9]*.lyr kit/$long*.lyr
echo 'let {pub} one := 1' > kit/twin.lyr
cp app_main.txt app/app.lyr
cp add.txt kit/add.lyr

said "only its declaration says whose a function is, also in a unit compiled in parts"
# Twin has an object and stands in front of add, which lacks one. So a build would pass if
# the other text in twin.lyr counted. A unit of more than 512 KiB is compiled in parts.
lines() { awk 'BEGIN { for (i = 0; i < 300000; i++) print "" }'; }
for long in : lines; do
  { cat app_main.txt; $long; } > app/app.lyr
  { echo 'let env.package.twin.(one)'; sed '/^let {pub} double/d' add.txt; $long; } > kit/add.lyr
  kit "/^    (target := \"$here\"/d"
  while read -r other; do
    printf '%s\n' "$other" 'let {pub} one := 1' > kit/twin.lyr; built app
  done << 'END'
let other_symbol := "kit_add"
let unrelated := (symbol := "kit_add",)
// symbol := "kit_add"
let note := "symbol := \"kit_add\" "
END
  # The same in other words.
  awk '{ sub(/symbol := /, "symbol // here\n      := "); sub(/"kit_/, "\n      \"kit\\u{5f}"); print }' \
    kit/add.lyr > add.lyr; mv add.lyr kit/add.lyr
  built app; kit; built app; lyr exec app/app.lyr
  # Two files declare one symbol, and the program reaches the second one alone, and then both.
  kit "/^    (target := \"$here\"/d"; app 'other, add'
  sed 's/} kit_add/} kit_same/; s/^let {pub} double.*/let {pub} nine := 9/' add.txt > kit/other.lyr
  sed 's/^let env.deps.*/let env.deps.kit.other.(nine)\
&/; s/kit_add 2 3/nine} ${&/' app/app.lyr > app.lyr; mv app.lyr app/app.lyr
  built app; kit; built app
  sed 's/(nine)/(kit_same)/; s/nine/kit_same 4 5/' app/app.lyr > app.lyr; mv app.lyr app/app.lyr
  kit "/^    (target := \"$here\"/d"; built app; kit; built app
  sed 's/kit_add/kit_same/; s/double/triple/; s/2$/3/' add.txt > kit/other.lyr; app add
done
echo 'let {pub} one := 1' > kit/twin.lyr
cp add.txt kit/add.lyr
cp app_main.txt app/app.lyr

said "a program of the package has to name the library as well"
kit 's/other\])/other, user])/'
lyr build //kit:user

said "the source of a program can call the system, unless a library with objects has it as well"
{
  echo 'let env.std.io.(println)'
  sed '/double/d; s/"kit_add"/"abs"/; s/u32 -> u32 -> u32 := m/u32 -> u32 := m/' add.txt
  echo 'let main := | () -> println "${kit_add 5}"'
} > kit/user.lyr
shared="s/\"add.lyr\"/\"user.lyr\", objects := [(target := \"$here\", file := \"here.o\")]/"
kit 's/other\])/other, user])/'; lyr build //kit:user && .work/dev/kit/user
kit "$shared; s/other\\])/other, user, alias])/"; lyr build //kit:user; lyr exec kit/user.lyr
kit "$shared; s/other\\])/other, user, alias])/; s/\"user\")/\"user\", deps := [alias])/"
lyr build //kit:user && .work/dev/kit/user
cp user.txt kit/user.lyr

said "two libraries define one symbol, also one that no C code can have"
kit; app 'add, other'
echo "$same $(adds 9)" > kit/same.c
built app
raw='unsigned raw(void) __asm__("raw"); unsigned raw(void) { return 1; }'
echo "$same $raw" > kit/same.c
echo "$(adds 'a + b') $raw" > kit/add.c
built app
# A symbol can stand for another one, on a Mac also for one of another file.
case $(uname) in Darwin) means=_far ;; *) means=kit_add ;; esac
raw="__asm__(\".globl raw\"); __asm__(\"raw = $means\");"
echo "$(adds 'a + b') $raw" > kit/add.c
built app

said "a weak or a common symbol is no second one"
both='__attribute__((common)) int kit_both;'
echo "$(adds 'a + b') $both" > kit/add.c
echo "$same $both __attribute__((weak)) $(adds 9)" > kit/same.c
built app

said "a library stands before those that it depends on, and the order is in the key"
echo "__attribute__((weak)) $(adds 'a + b')" > kit/add.c
built app
kit 's/^  deps    := \[twin\],$//'; built app
app 'other, add'; built app
app 'add, other'; built app
app add; adds 'a + b' > kit/add.c

said "no generator makes the file, which is there or not"
kit 's/targets := \[here, /targets := [/'
built app; built plain
rm kit/here.o
built app
# A workspace without a program and without a generator does not build it either.
cp app/.config.lyr app_config
sed -i.old 's/targets := .*/targets := [])/' app/.config.lyr
kit 's/targets := .*/targets := [add])/; s/deps    := \[twin\],//'; lyr build
cp app_config app/.config.lyr

said "the planner refuses these for every program"
kit 's,file := "here.o",file := "../here.o",'; built plain
kit 's,file := "here.o",file := "/tmp/here.o",'; built plain
kit "s/$there/$here/"; built plain
kit "s/$there/x86_64-linux/"; built plain

said "the header says what a file is"
for kind in elf macho archive text none; do
  kit "s/\\[\"c\", \"here.o\", \"add.c\"\\]/[\"$kind\", \"here.o\"]/"; built app
done
kit; built app

said "the linker and no one before it refuses an object that ends too early"
# The driver reads the symbols for two files, which define one symbol here. The second of the
# last three has too few bytes for it. In the third one the name ends where all names end,
# without a zero, and the linker of macOS takes it. That of Linux can take the second and
# drop the symbol. So no other object has kit_add here, and the link fails on each host,
# which has its own words for that.
echo "$same" > kit/same.c
app 'add, other'; adds 'a * b' | sed 's/^/unsigned kit_same(unsigned a) { return a; } /' > kit/add.c
for kind in cut end full short open; do
  kit "s/\\[\"c\", \"here.o\"/[\"$kind\", \"here.o\"/"
  built app | sed -n 's/^lyr: [^ ]*[.]link: The linker failed[.]$/The linker failed./
    s/^lyr: [^ ]*cc failed (exit status: 1)$/The linker failed./
    /^The linker failed/p; /^lyr: /p; /^exit/p'
done
app add; adds 'a + b' > kit/add.c

said "nothing of a package from Git runs, so only a program that needs its object stops"
# The planner only looks whether the directory is there. ../fetched_checks.lyr fills one.
commit=0123456789012345678901234567890123456789
mkdir -p .work/.packages
cp -R kit ".work/.packages/$commit+kit"
from="git (name := \"kit\", repository := \"file:///none\", path := \"kit\", commit := \"$commit\")"
sed "s/(full, /(full, git, /; /name := \"kit\"/d; s|^  profiles|  packages := [$from],&|" \
  root.txt > .config.lyr
: > runs
built plain; built app; runs
