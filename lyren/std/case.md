# Unicode case mappings

Import `env.std.text.case` to change the case of a word or compare names.
The rules are the default mappings of Unicode 17.0.0, independent of locale.
For protocol names with ASCII rules, use [text.ascii](text.md#ascii).

| Text | One code point | Result |
| --- | --- | --- |
| `lower` | `to_lower` | Lowercase, with final sigma in context for text |
| `upper` | `to_upper` | Uppercase |
| `title` | `to_title` | Title case, treating the entire text as one word |
| `fold` | `to_folded` | A spelling for caseless comparison |

The simple operations take and return a `u32`. The text operations take a
`str` and return an owned `string` with effects `alloc, fail oom`. Decode
bytes as UTF-8 before passing them to a text operation.

- `case.to_upper 223` gives 223. The sharp s in `case.upper "Straße"` expands
  to two letters, giving `"STRASSE"`.
- `case.title "...ǳ ONE"` gives `"...ǲ one"`. It keeps the prefix, titles the
  first cased scalar and lowers the rest.
- `case.lower "ΟΣ"` gives `"ος"`. A sigma following a cased letter takes its
  final form when no cased letter follows it. Both searches skip ignorable
  marks and punctuation unless they are themselves cased.
- `case.fold "Straße"` and `case.fold "STRASSE"` both give `"strasse"`.
  Default folding can preserve differences in normalization.

## Canonical caseless keys

`case.canonical_fold` takes a `str` and returns an owned `string` with effects
`alloc, fail oom`. It applies [NFD](text.md#canonical-decomposition), full
default folding and NFD again, as specified for
[canonical caseless comparison](../.x/spec/49-unicode.md#transformations-and-equivalence).
Compare the resulting keys with `text.equal`.

The first decomposition matters. For a Greek alpha followed by U+0345 and
U+0301, it moves the acute accent before U+0345. Folding U+0345 first would
turn it into a separate iota and leave the accent on that letter.
The [label search](../../tests/stdlib/text/case/labels.lyr) finds the original
display spelling for either input order.

## Rebuilding the tables

The [source](../bootstrap/text/unicode/tables/cases.lyr) and its
[license](../bootstrap/text/unicode/tables/LICENSE.txt) belong to the S0 Unicode package.
From the workspace root, run the full generator and compare its output.

```sh
lyr exec --native tests/stdlib/text/case/make_cases.lyr > .work/case-tables.lyr
cmp .work/case-tables.lyr lyren/std/text/case/tables.lyr
```

The reader searches 235 block keys and scans at most 16 runs from the
selected block. The keys, runs, five fact pages and 102 expansions take
10,800 bytes of literals. This lets the native label search include the
normalization tables within the generator's 32,768-byte limit.

The [replay](../../tests/stdlib/text/case/transcript.txt) checks the text
pairs and simple mapping sums from the [S0 suite](../bootstrap/text/unicode/case_spec.lyr).
The [case rules](text/rules/case_rules.lyr) are shared by both dialects.
