#!/bin/sh
# The pinned compiler of ../objects_checks.lyr: cc KIND OUTPUT [INPUT]. It counts its runs.
# A kind other than c writes the head of a file that no linker of these tests takes.
echo run >> "${0%/home/*}/runs"
head() { printf "$1" > "$2"; printf '%064d' 0 | tr 0 '\000' >> "$2"; }
zeros() { printf "%0$1d" 0 | tr 0 '\000'; }
byte() { printf "\\$(printf %03o "$1")"; }
# An object that is only a table with the C symbol kit_same. The part before the texts and the
# texts are as many bytes too short as the numbers say, which are 0 or 1.
table() {
  if [ "$(/usr/bin/uname)" = Darwin ]; then
    printf '\317\372\355\376\014\000\000\001\000\000\000\000\001\000\000\000\001\000\000\000'
    byte $((24 - $1)); zeros 11
    printf '\002\000\000\000\030\000\000\000\070\000\000\000\001\000\000\000\110\000\000\000'
    byte $((11 - $2)); zeros 3; printf '\001\000\000\000\017\001'; zeros 11; printf '_kit_same\000'
  else
    printf '\177ELF\002\001\001'; zeros 9; printf '\001\000\076\000\001'; zeros 19
    printf '\100'; zeros 11; printf '\100\000\000\000\000\000\100\000\003'; zeros 67
    zeros 4; printf '\002'; zeros 19; printf '\000\001'; zeros 6; byte $((48 - $1)); zeros 7
    printf '\002\000\000\000\001\000\000\000\010'; zeros 7; printf '\030'; zeros 7
    zeros 4; printf '\003'; zeros 19; printf '\060\001'; zeros 6; byte $((10 - $2)); zeros 15
    printf '\001'; zeros 15
    zeros 24; printf '\001\000\000\000\020\000\361\377'; zeros 17; printf 'kit_same\000'
  fi
}
[ "$(/usr/bin/uname)" = Darwin ] && oldest=-mmacosx-version-min=13.0
case $1 in
  c) exec /usr/bin/cc $oldest -O1 -c "$3" -o "$2" ;;
  cut) # the head of an object
    /usr/bin/cc $oldest -O1 -c "$3" -o whole
    dd if=whole of="$2" bs=200 count=1 2> /dev/null; rm whole ;;
  end) # an object without its last 8 bytes
    /usr/bin/cc $oldest -O1 -c "$3" -o whole
    dd if=whole of="$2" bs=1 count=$(($(wc -c < whole) - 8)) 2> /dev/null; rm whole ;;
  full) table 0 0 > "$2" ;;
  short) table 1 0 > "$2" ;;
  open) table 0 1 > "$2" ;;
  elf) head '\177ELF\002\001\001\000\000\000\000\000\000\000\000\000\001\000\267\000' "$2" ;;
  macho) head '\317\372\355\376\007\000\000\001\000\000\000\000\001\000\000\000' "$2" ;;
  archive) head '!<arch>\n' "$2" ;;
  text) echo 'not an object' > "$2" ;;
  none) ;;
  text_of) wc -c < "$3" > /dev/null && echo 'an object' > "$2" ;;
esac
