# Selecting a word by a masked tag

Compare `7920c58ade` with the [masked tag change](../../coda/graph/README.md#selecting-a-word-by-a-masked-tag).
Use `neon.lyr` from [#10891](https://github.com/lyren-lang/lyren/issues/10891).
For the control, change the vector length from 32768 to 1024, each index
mask from 32767 to 1023, and push `next` without the XOR with `next >> 16`.
Keep the seed, stride and iteration counts. The control changes both the
working set and the predictability of the tags.

After `./x boot` in each checkout, run these commands in a scratch directory
with `L` set to the absolute path from `.work/boot-path`. Use separate
directories for the two builds.

```bash
for input in neon predictable; do
  "$L" build "$input.lyr" --out "$input.arm"
  "$L" build --target x64_linux "$input.lyr" --out "$input.x64"
  objdump -d "$input.arm" > "$input.arm.s"
  objdump -d "$input.x64" > "$input.x64.s"
done
```

In each of the four loops, the tag selects a value with `csel` on AArch64
and `cmov` on x86-64. The loop and bounds branches remain. Native macOS
and emulated Linux x86-64 runs agreed byte for byte across both builds.

```text
ok 260885751924956 920148 1266000285206154 312902992875040
ok 271007074176651 2342162 1253372828470620 321381058092591
```

On an Apple M5 with macOS 27.0, run each native executable once to warm
it up. For each input, time 20 pairs of whole runs, alternating which
build starts first. Check stdout each time. The time columns are medians.
Compute the percent change within each pair before taking its quartiles.

| Input | Before | After | Paired median | Middle half |
| --- | ---: | ---: | ---: | ---: |
| Mixed tags | 708 ms | 568 ms | −15.2% | −18.5% to −10.2% |
| Predictable control | 509 ms | 560 ms | +12.3% | +9.5% to +16.5% |

The change saved time in 19 of 20 mixed pairs and cost time in 19 of
20 control pairs. Restricting masks to one or two bits and skipping
direct tests of loop header inputs still leaves both of these examples
eligible. The graph cannot tell how the bits in a loaded word will vary.
The timings cover AArch64 only.
