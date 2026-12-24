# Native width checks

Use an arm64 Mac with the Lyren native compiler and lowerer. Start in
the repository root with the two executables on PATH as `compiler` and
`lower`. Keep generated files in `.work/width`.

```console
mkdir -p .work/width
cp lyren/lint/lint.lr tests/tooling/width.lr .work/width/
for part in std/text/utf8 fmt/table fmt/align fmt/fmt; do
  cat "lyren/$part.lr"; echo
done > .work/width/fmt.lr
cat lyren/lsp/common.lr lyren/build/messages.lr lyren/build/diagnostics.lr \
  > .work/width/diag.lr
{ cat lyren/lsp/common.lr; echo; cat tests/tooling/packet.lr; } > .work/width/packet.lr
cd .work/width
sdk=$(/usr/bin/xcrun --sdk macosx --show-sdk-path)
for unit in lint fmt width packet diag; do
  compiler < "$unit.lr" > "$unit.b0" &&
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
./lint < width.lr > findings
cmp findings "$fixtures/width.expected"
./lint < width.lr | cmp - findings
awk '{printf "%s\r\n", $0}' width.lr | ./lint | cmp - findings
tail -n +2 width.lr | ./lint | cmp - /dev/null
./fmt < width.lr | cmp - width.lr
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
    printf width.lr | ./packet
    ./packet < width.lr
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
  printf argument.lr | ./packet
  ./packet < ../../tests/dependent/reject/argument.lr
  printf 'E37@78 Expected u32, found bool.\n' | ./packet
} | ./diag | cmp - "$fixtures/argument.human"
```
