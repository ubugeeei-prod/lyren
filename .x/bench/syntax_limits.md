# An executable unit at all three syntax limits

The [generator](syntax_limits.lyr) exercises the
[parser limits](../../lyren/syntax/README.md#limits-and-cost) and
[pattern clauses](../../lyren/elaborate/arms.lyr) together. In
[issue 4949](https://github.com/lyren-lang/lyren/issues/4949), the
node limit includes the nodes that the checker adds. The ordinary parser
must also be able to write that many nodes to the image.

Each of 474 unary functions returns 1 for 0 through 18, optionally 19,
and 7 otherwise. The entry calls the last function on 42. The import,
entry and root account for 19 nodes and 20 tokens including EOF. Each
function adds 95 nodes and 87 tokens before the optional arm and groups.
In `fit`, 70 functions have the extra arm. Each of the first 19 results
has two pairs of parentheses. The default result has four pairs, plus one
more in each of the first 283 functions. That gives 474 × 42 + 283 =
20,191 pairs.

- Nodes = 19 + 474 × 95 + 70 × 4 + 20,191 = 65,520.
- Tokens = 20 + 474 × 87 + 70 × 4 + 20,191 × 2 = 81,920.

For a unary subject the synthetic clause takes five fixed nodes and
two names. Only a name that carries a written type can need a further
ascription. Reserving one per arm unconditionally rejected an earlier fixture at
byte 145,558 on `aa2fd8c7cb`. The [LSP test](../../tests/compiler/lsp/next.lyr)
also checks the image end with only two arms and a syntax-only prefix.

| Case | Source bytes | Tokens | Nodes | Full check |
| --- | ---: | ---: | ---: | --- |
| under | 142,457 | 81,918 | 65,519 | accepted |
| fit with padding | 524,287 | 81,920 | 65,520 | accepted |
| bytes | 524,288 | – | – | N21 |
| tokens | 142,457 | 81,921 | – | N22 |
| nodes | 142,463 | 81,918 | 65,521 | N23 |

The last two rows give the demand before refusal. For `tokens`, remove
one arm, add two pairs of parentheses and write one explicit `u32` cast.
For `nodes`, add an arm and remove three pairs. Each failure is terminal
at the parser. No later stage receives a partial image. The diagnostic
number is [20 plus the reason](../../lyren/lsp/README.md).

## Reproduce

In Bash from the repository root, set `lyr` to the packed driver's
absolute path, `t` to its workspace tools and `verify` to the executable
of `//coda/graph:verify`. Use filters built together on this revision.

```bash
set -eo pipefail
mkdir -p .work
u=$(mktemp -d "$PWD/.work/syntax-limits.XXXXXX")
"$lyr" build --dialect full .x/bench/syntax_limits.lyr --out "$u/make"
cd "$u"
for kind in fit under tokens nodes; do
  ./make "$kind" > "$kind.lyr"
done
test "$(wc -c < fit.lyr)" -eq 142459
printf '%*s' 381828 '' >> fit.lyr
{ cat fit.lyr; printf ' '; } > bytes.lyr
for src in under fit; do
  "$lyr" check --dialect full "$src.lyr"
done
for row in bytes:N21 tokens:N22 nodes:N23; do
  status=0
  "$lyr" check --dialect full "${row%:*}.lyr" > report 2>&1 || status=$?
  test "$status" = 3
  grep -F "error[${row#*:}]" report
done
```

Keep the same shell and directory. Check the evaluator, generator and
direct Coda lowering on the same accepted image.

```bash
printf I | cat - fit.lyr | "$t/lsp_parse" > tree
test "$(wc -c < tree)" -eq 1834742
printf M | cat - tree | "$t/lsp_check" > marks
printf C | cat - marks tree | "$t/lsp_settle" | grep -Fx accepted
printf E | cat - marks tree | "$t/lsp_settle" > solved
printf L | cat - tree solved | "$t/next_run" | "$t/next_observe" |
  grep -Fx 'entries 0 body - drops - value 7'
"$t/next_collect" < tree > table
printf 'P\034' | cat - tree table solved | "$t/next_load" |
  "$t/next_generate" | "$t/next_finish" > text
awk 1 "$t/next_runtime" text | "$t/bind" | "$t/link" > program
if test "$(uname)" = Darwin; then
  /usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$(xcrun --show-sdk-path)" -lSystem -o native program
else
  cp program native
  chmod 700 native
fi
./native | grep -Fx 'value 7'
printf P | cat - marks tree | "$t/next_coda" | "$t/coda_lower" |
  "$t/coda_close" | "$t/coda_finish" > unit.cw
"$verify" < unit.cw
{ echo front; cat unit.cw; } | "$t/compile_wasi" > direct.wasm
node --no-warnings <<'JS' | grep -Fx 'value 7'
const { WASI } = require('node:wasi')
const wasi = new WASI({version: 'preview1', returnOnExit: true})
const bytes = require('node:fs').readFileSync('direct.wasm')
const instance = new WebAssembly.Instance(
  new WebAssembly.Module(bytes), wasi.getImportObject())
if (wasi.start(instance) !== 0) throw new Error('nonzero command exit')
JS
```

On Darwin arm64 all three paths gave 7. The generated S0 was 2,255
bytes and the verified Coda program was 712 bytes. These runs lower
only the reachable part of the unit. A program needing all 474 functions
could reach separate backend limits.

## Small-file cost

For the increase from 65,536 to 81,920 tokens, compare the parse filter at
`5fbf448ae3` and the larger arena, built with the same wide C0 tools on
Darwin arm64. After one warm pair, the median of 21 alternating pairs of
fresh processes including `/usr/bin/time -l` on the 88 bytes below went from
5.57 to 5.67 ms. Median maximum RSS went from 3,014,656 to 3,031,040 bytes.
Both images were identical. At the old limit, a tuple of 32,767 names
(`x` separated by a comma and a space) went from 92.08 to 92.01 ms and
5,652,480 to 5,668,864 bytes, also with identical output.

The parser reserves another 192 KiB per arena. The standalone syntax tools
request 5 MiB to fit their additional buffers. The editor parse filter keeps
its 14 MiB budget.

Use the exact bytes below for both versions. Keep the CLI output
and compare the two parser images.

```bash
cat > small.lyr <<'LYR'
let env.core.num.(u32)
let f : u32 -> u32 := | 0 -> 1 | _ -> 7
let main := | () -> f 42
LYR
/usr/bin/time -l "$lyr" check --dialect full small.lyr
printf I | cat - small.lyr | /usr/bin/time -l "$t/lsp_parse" > small.tree
```

Earlier measurements for the 262,143-byte limit used one worker on Darwin
arm64, unoptimized wide C0 filters, the same packed
driver and siblings except for the parser, fresh process each time.
The first pair took 34 and 118 ms for the CLI and 5.70 and 5.84 ms for
the parser. Startup varies with the state of the machine. Over 21 more
alternating pairs, timing the process including the time utility, the
CLI median moved from 21.52 ms (20.65–42.20) to 22.05 ms (20.44–38.70).
Median maximum RSS was 6,111,232 bytes in both runs. Parser medians
were 5.94 ms (5.47–6.66) and 6.00 ms (5.52–14.71), with median maximum
RSS of 2,850,816 and 2,867,200 bytes. The small images were identical.

## Four more comment bytes per turn · 31 December 2026

Compare the [lexer](../../lyren/syntax/lexer.lyr) at 4868cea3dd with the
word scan on Apple M2 Max. Keep the same Coda boot tools, `wide all`
and `aarch64_macos` for both versions. In a line comment the first byte
still checks for CR, LF, end and non-ASCII input. With four more bytes
in bounds the native loop uses `ldr w`, subtracts `0x0e0e0e0e`, and checks
the bytes in order with `and`, `ubfx` and a shift. The first byte outside
14 through 127 goes back to the scalar checks.

For the lexer column use the parse unit with a local driver. Read a
repetition count byte followed by the source with `read_parse_source_wide`.
Repeat `syntax_reset b length` and `lex_tokens b 0 length` in the same
arena. Use `min(180, max(3, floor(3500000 / length)))` iterations. Write
the first 16 bytes of the arena and all 12 bytes of every token row. Check
against a single scan of the original. For the parser column use an
ordinary `I` request once per process and compare the entire image.

Use each source in `lyren/std` as it stands, and the `fit` input
above with and without padding. Start two warmup pairs, then alternate
order for 25 pairs per input. Record elapsed time including process launch
and cycles from `/usr/bin/time -l`. These are medians of paired changes.

| Source | Lexer time | Lexer cycles | Parser time | Parser cycles |
| --- | ---: | ---: | ---: | ---: |
| encoding/json.lyr | −2.3% | −2.7% | +0.5% | +0.2% |
| text/normal.lyr | −4.1% | −4.5% | +1.1% | −0.2% |
| net/url.lyr | −3.8% | −4.5% | +0.2% | +0.7% |
| num/f64_bytes.lyr | −1.1% | −0.9% | unmeasured | unmeasured |
| text.lyr | −4.6% | −5.2% | +0.8% | +1.5% |
| fit | −0.1% | +0.1% | +0.0% | +0.1% |
| fit with padding | −0.3% | +0.1% | −0.0% | −0.2% |

Tokenization improved on the library sources. There was no clear gain in
whole-file parsing. The parser object grew from 534,638 to 534,850 bytes.
The linked executable stayed at 562,072 bytes and median peak footprint
was unchanged for each pair of builds. The [token cases](../../tests/compiler/syntax/tokens.md)
cover line endings, malformed bytes, reordering controls and embedded NUL.

## Reusing the keyword load for names · 31 December 2026

Repeat the comment experiment above on Apple M2 Max with bc1ef75204
and the name scan. The keyword classifier already needs the first word
of a name. Reuse its upper three bytes to skip lowercase letters, and
stop the scalar scanner early on bytes below the digit `0` (48). The native
code now shifts the result of `ldr w` by eight, subtracts `0x616161` and
compares successive bytes with 25. The first failure goes through the
ordinary scanner, including at the source terminator.

| Source | Lexer time | Lexer cycles | Parser time | Parser cycles |
| --- | ---: | ---: | ---: | ---: |
| encoding/json.lyr | −4.0% | −4.2% | +0.2% | −1.1% |
| text/normal.lyr | −2.5% | −3.5% | −0.8% | +0.3% |
| net/url.lyr | −3.8% | −4.1% | +0.7% | +1.0% |
| num/f64_bytes.lyr | −1.0% | −1.2% | +0.3% | +0.5% |
| text.lyr | −3.8% | −4.6% | −0.5% | −1.8% |
| fit | −2.2% | −2.2% | −0.1% | −0.2% |
| fit with padding | −2.3% | −1.4% | +0.8% | −0.1% |

The lexer retired 0.7% to 6.4% fewer instructions. Whole-file parsing
again showed no clear time gain. The parser object grew from 534,850
to 534,854 bytes. Median peak footprint fell by 16 KiB in the lexer
driver and stayed the same in the parser.

## Four string bytes at a time · 31 December 2026

Compare the parser sources at `f8274f56a5` with the packed string scan,
using the same Apple M2 Max, packed compiler, local lexer driver, single
`I` requests and 25 alternating pairs described above. The four generated
Unicode modules use long raw strings. Cooked strings need extra checks
for backslash and dollar. In both paths the native loop loads four bytes
with `ldr w`, subtracts a repeated lower bound, then tests the low lanes
first. See [tokens.md](../../tests/compiler/syntax/tokens.md) for the
token span and recovery cases.

| Source | Lexer time | Lexer cycles | Parser time | Parser cycles |
| --- | ---: | ---: | ---: | ---: |
| text/normal/forms.lyr | −54.8% | −69.1% | −0.9% | −2.5% |
| text/case/tables.lyr | −46.3% | −64.9% | −1.5% | −2.2% |
| text/unicode/kinds.lyr | −43.4% | −63.5% | +0.3% | −2.5% |
| text/grapheme/breaks.lyr | −40.6% | −61.1% | −0.4% | −0.7% |
| lyren/build/help.lyr | −15.7% | −18.5% | +0.8% | +0.2% |
| tests/stdlib/parse/limits.lyr | −10.0% | −12.3% | −1.0% | +0.6% |
| text.lyr | −0.1% | −0.2% | +0.2% | −0.3% |
| encoding/json.lyr | +0.9% | +0.6% | −1.9% | −0.4% |
| fit | +0.1% | −0.1% | +0.1% | −0.6% |
| fit with padding | −0.6% | +0.2% | 0.0% | +0.2% |

The isolated lexer retired 59.6% to 66.3% fewer instructions on the
Unicode tables. Whole-file parser times stayed within 2% either way.
The parser object grew from 534,854 to 535,638 bytes. Median peak
footprint fell 16 KiB for the lexer and stayed flat for the parser.

## Four digits per word · 31 December 2026

Compare the scanner at `97b76b5272` and the packed digit scan on Apple
M2 Max. Use the same local lexer and parser procedure above, with the
packed tools including #9344 and the current parser sources. Rebuilding
the baseline at `35fafe8354` gave identical parser disassembly. A single
`ldr w` reads four bytes only if they fit in the source. Decimal uses
`sub` with 0x30303030, then `and`, `ubfx` and a comparison of the top
byte. Hexadecimal uses the existing digit predicate on successive
lanes. The final one to three source bytes retain the scalar checks.

| Source | Lexer time | Lexer cycles | Parser time | Parser cycles |
| --- | ---: | ---: | ---: | ---: |
| num/f64_bytes.lyr | −6.3% | −7.2% | +0.1% | +0.3% |
| num/lemire.lyr | −1.9% | −2.2% | −2.0% | −1.0% |
| num/shortest.lyr | −1.0% | −1.6% | −1.0% | 0.0% |
| math/single.lyr | −1.9% | −2.7% | +0.4% | +0.8% |
| encoding/json.lyr | −0.4% | −0.1% | +0.1% | 0.0% |
| text.lyr | +1.0% | +0.4% | −0.7% | 0.0% |
| fit | −1.6% | −1.7% | −0.9% | −0.7% |
| fit with padding | −1.0% | −0.8% | −1.2% | −0.2% |

The lexer won 24 of 25 pairs on f64_bytes and 25 on fit. Across
the four numeric modules it retired 1.4% to 3.4% fewer instructions.
Whole-parser timings showed no consistent improvement. The parser
object grew from 540,446 to 541,110 bytes. Median peak footprint
was flat for the lexer and rose 16 KiB for the parser. Separate
decimal and hexadecimal loops increased the object by 21,508 bytes
and were dropped.
