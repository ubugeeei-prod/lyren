# Native width checks

Use an arm64 Mac with the Lyren native compiler and lowerer. Start in
the repository root with the two executables on PATH as `compiler` and
`lower`. Keep generated files in `.work/width`.

```console
mkdir -p .work/width
cp tests/tooling/width.input .work/width/width.lyr
bash .x/join.sh lyren/lint/lint.lyr > .work/width/lint.lyr
bash .x/join.sh lyren/fmt/{table,align,fmt}.lyr > .work/width/fmt.lyr
bash .x/join.sh lyren/build/memory.lyr lyren/lsp/common.lyr \
  lyren/std/text/utf8.lyr lyren/build/{messages,excerpt,diagnostics}.lyr \
  > .work/width/diag.lyr
{ cat lyren/lsp/common.lyr; echo; cat tests/tooling/packet.lyr; } \
  > .work/width/packet.lyr
cd .work/width
sdk=$(/usr/bin/xcrun --sdk macosx --show-sdk-path)
for unit in lint fmt width packet diag; do
  compiler < "$unit.lyr" > "$unit.b0" &&
  lower < "$unit.b0" > "$unit.o" &&
  /usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$sdk" -lSystem -o "$unit" "$unit.o" || break
done
```

Check that all five builds succeeded. The fixture prints A. Lines 4 and 9
end at columns 88 and 89 respectively. Only line 9 should warn. Check the
same input twice, then CRLF, opt-out, layout stability and malformed quotes.
Run these commands from the same scratch directory. Each comparison should
succeed.

```console
fixtures=../../tests/tooling
printf A | cmp - <(./width)
./lint < width.lyr > findings
cmp findings "$fixtures/width.expected"
./lint < width.lyr | cmp - findings
awk '{printf "%s\r\n", $0}' width.lyr | ./lint | cmp - findings
tail -n +2 width.lyr | ./lint | cmp - /dev/null
./fmt < width.lyr | cmp - width.lyr
./lint < "$fixtures/width-recovery.input" | cmp - "$fixtures/width-recovery.expected"
./fmt < "$fixtures/width-recovery.input" | cmp - "$fixtures/width-recovery.input"
```

The recovery input exercises the order of L3, L4 and L6, a token after a
long literal, and several tokens past the limit. The packet helper frames
one field at a time. Check the actual lint output through both renderers,
including the byte offset, clipped excerpt, caret and suggestion.

```console
for mode in H J; do
  {
    printf %s "$mode"
    printf width.lyr | ./packet
    ./packet < width.lyr
    ./packet < findings
  } | ./diag > "render.$mode"
done
cmp render.H "$fixtures/width.human"
cmp render.J "$fixtures/width.json"
```

The dependent checker ends its mismatch detail with LF. The human
renderer escapes that byte before writing the source excerpt.

```console
{
  printf H
  printf argument.lyr | ./packet
  ./packet < ../../tests/dependent/reject/argument.lyr
  printf 'E37@78 Expected u32, found bool.\n' | ./packet
} | ./diag | cmp - "$fixtures/argument.human"
```
