# UTF-8 and UTF-16 transcoding

[Benchmarks](README.md) · [Source](workloads/utf_transcode.lyr) · [API](../../lyren/std/utf16.md) · [Position queries](succinct-indexes.md#utf-16-positions)

Each row measures 64 conversions, including allocation. Encoding starts
from valid UTF-8 text and produces a UTF-16 packet without a mark.
Decoding starts from a prepared packet and returns UTF-8 text. The
workloads cover ASCII, a line with Japanese, emoji and an ASCII suffix,
and runs of two-, three- and four-byte characters. Source construction,
the initial packet and printing are outside the timed interval.

The check sums the result length and the byte at 137 × i for i from
64 down to 1. For full comparisons see the [lane and tail
checks](../../tests/stdlib/encoding/utf16/blocks.lyr) and the
[all-scalar test](../../tests/stdlib/encoding/utf16/every.lyr).

## Reproduce

After `./x boot`, run from the repository root in Bash. Use the same
compiler for both builds. Include `.config.lyr` in the baseline so
imports resolve in the archived workspace.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
work=$(mktemp -d "$PWD/.work/utf-bench.XXXXXXXX")
mkdir -p "$work/base/.x/bench"
git archive 756ef3998d .config.lyr lyren/std | tar -x -C "$work/base"
cp .x/bench/workloads/utf_transcode.lyr "$work/base/.x/bench/"
(
  cd "$work/base"
  "$lyr" build --memory 128 .x/bench/workloads/utf_transcode.lyr --out "$work/old"
)
"$lyr" build --memory 128 .x/bench/workloads/utf_transcode.lyr --out "$work/new"
awk '$1 == "|" && $4 ~ /^[0-9]+$/ { print $2, $4 }' .x/bench/utf-transcode.md > "$work/checks"
for i in {0..83}; do
  order="old new"
  if (( i % 2 )); then order="new old"; fi
  for name in $order; do
    file="$work/$i-$name"
    "$work/$name" > "$file"
    awk 'NF == 3 { print $1, $3 }' "$file" | diff -u "$work/checks" -
    grep -qx 'value ()' "$file"
  done
done
```

## Apple M5

Native arm64 development build on macOS 26.6.2, based on `756ef3998d`.
One process at a time, alternating the order within each pair. Discard
the first three pairs. The time columns give medians in microseconds
over 81 pairs. Divide the middle field of the program output by 1,000
to convert nanoseconds to microseconds. Speed is the median of the
old/new ratios per pair with the lower and upper quartiles in brackets.
For each sorted sequence of 81 ratios, take positions 41, 20.5 and
61.5 respectively, counting from one and averaging adjacent samples
at half positions.

| Batch | Check | Old µs | New µs | Speed |
| --- | ---: | ---: | ---: | ---: |
| ascii_le_encode | 2099204 | 346 | 128 | 2.70× [2.65,2.73] |
| ascii_le_decode | 1052680 | 185 | 148 | 1.25× [1.22,1.29] |
| ascii_be_encode | 2099204 | 350 | 130 | 2.72× [2.66,2.77] |
| ascii_be_decode | 1052680 | 185 | 150 | 1.23× [1.18,1.30] |
| mixed_le_encode | 2132878 | 714 | 513 | 1.40× [1.37,1.44] |
| mixed_le_decode | 1267912 | 605 | 609 | 1.01× [0.98,1.04] |
| mixed_be_encode | 2133140 | 952 | 484 | 1.97× [1.92,2.03] |
| mixed_be_decode | 1267912 | 626 | 624 | 1.01× [0.98,1.04] |
| japanese_le_encode | 726792 | 567 | 442 | 1.26× [1.21,1.33] |
| japanese_le_decode | 1092649 | 957 | 979 | 1.00× [0.92,1.07] |
| japanese_be_encode | 726765 | 1038 | 441 | 2.35× [2.26,2.44] |
| japanese_be_decode | 1092649 | 1026 | 1028 | 1.00× [0.92,1.06] |
| greek_le_encode | 1054424 | 562 | 562 | 0.97× [0.89,1.07] |
| greek_le_decode | 1060920 | 1163 | 1191 | 0.99× [0.93,1.06] |
| greek_be_encode | 1054424 | 1000 | 546 | 1.84× [1.70,1.97] |
| greek_be_decode | 1060920 | 1212 | 1181 | 1.04× [0.97,1.09] |
| emoji_le_encode | 1057856 | 603 | 503 | 1.20× [1.17,1.24] |
| emoji_le_decode | 1059632 | 852 | 857 | 0.99× [0.92,1.05] |
| emoji_be_encode | 1057856 | 1081 | 497 | 2.17× [2.08,2.26] |
| emoji_be_decode | 1059632 | 876 | 888 | 0.98× [0.93,1.06] |

The native build emits `zip1.16b` and `zip2.16b` to interleave zeros
and `uzp1.16b` and `uzp2.16b` to extract ASCII bytes. Only ASCII runs
take this vector path. The encoder also shares the scalar loop and
its bounds checks across byte orders. The Greek little-endian encode
ratio was slightly below one. Decoding gains were clear on ASCII and
within the observed variation for the other inputs.
