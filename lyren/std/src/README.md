# Standard library modules

The module header at the end of each source gives its `env.std` import path.
The [driver](../../build/next.md) and the Playground look here first. A separate
package supplies a module only if it is absent here. S0 callers use their
[package dependencies](../README.md#packages) until they [migrate](../surface.md#when-a-module-is-done).

Check the execution requirements of each module separately. For example,
[GPU dispatch](gpu.md#native-session) needs a host, and large
[sample runs](sample.md#not-yet) can reach the evaluator's limit.

| File | Module |
| --- | --- |
| [function.lyr](function.lyr) | `env.std.function` |
| [option.lyr](option.lyr) | `env.std.option` |
| [result.lyr](result.lyr) | `env.std.result` |
| [container.lyr](container.lyr) | `env.std.container` |
| [io.lyr](io.lyr) | `env.std.io`, see [output](io.md) |
| [gpu.lyr](gpu.lyr) | `env.std.gpu`, see [kernel descriptors and dispatch](gpu.md) |
| [grad.lyr](grad.lyr) | `env.std.grad`, see [derivatives in reverse](grad.md) |
| [host.lyr](host.lyr) | `env.std.host`, see [the host](host.md) |
| [list.lyr](list.lyr) | `env.std.list`, see [lists](list.md) |
| [vec.lyr](vec.lyr), [vec/fill.lyr](vec/fill.lyr), [vec/stable.lyr](vec/stable.lyr) | `env.std.vec`, see [vecs of items](vec.md) |
| [slice.lyr](slice.lyr) | `env.std.slice`, see [slices](slice.md) |
| [non_empty.lyr](non_empty.lyr) | `env.std.non_empty`, see [lists that have an item](non_empty.md) |
| [queue.lyr](queue.lyr) | `env.std.queue`, see [queues](queue.md) |
| [tree.lyr](tree.lyr) | `env.std.tree`, see [trees in order](tree.md) |
| [map.lyr](map.lyr), [set.lyr](set.lyr) | `env.std.map`, `env.std.set`, see [maps and sets](map.md) |
| [hash_map.lyr](hash_map.lyr), [hash_set.lyr](hash_set.lyr), [table.lyr](table.lyr) | `env.std.hash_map`, `env.std.hash_set` ([in-place maps/sets](hash_map.md)), and `env.std.table` |
| [sorted_map.lyr](sorted_map.lyr), [sorted_set.lyr](sorted_set.lyr), [btree.lyr](btree.lyr), [btree_edit.lyr](btree_edit.lyr) | `env.std.sorted_map`, `env.std.sorted_set` ([in-place sorted maps/sets](sorted_map.md)), `env.std.btree`, `env.std.btree_edit` |
| [memo.lyr](memo.lyr) | `env.std.memo`, see [answers that stay](map.md#answers-that-stay) |
| [heap.lyr](heap.lyr) | `env.std.heap`, see [the first of many](heap.md) |
| [deque.lyr](deque.lyr) | `env.std.deque`, see [a row with two ends](deque.md) |
| [bit_set.lyr](bit_set.lyr) and [bit_vector.lyr](bit_vector.lyr) | `env.std.bit_set` and `env.std.bit_vector`, see [membership, rank and select](succinct.md) |
| [bit_matrix.lyr](bit_matrix.lyr) | `env.std.bit_matrix`, see [rows and reachability](succinct.md#rows-and-reachability) |
| [sparse_bit_vector.lyr](sparse_bit_vector.lyr) and [roaring_bitmap.lyr](roaring_bitmap.lyr) | `env.std.sparse_bit_vector` and `env.std.roaring_bitmap`, see [sparse sets](succinct.md#sparse-sets) |
| [packed_vector.lyr](packed_vector.lyr), [elias_fano.lyr](elias_fano.lyr) and [wavelet_matrix.lyr](wavelet_matrix.lyr) | `env.std.packed_vector`, `env.std.elias_fano` and `env.std.wavelet_matrix`, see [integer sequences](succinct.md#integer-sequences) |
| [num.lyr](num.lyr) | `env.std.num` |
| [num/u8.lyr](../num/u8.lyr) and neighbors | `env.std.num.u8`–`u64` (also [bits](bits.md), [bytes](bytes.md)), `env.std.num.i8`–`i64` |
| [num/bits.lyr](../num/bits.lyr) | [Bit operations across widths](../num/README.md#bits-across-widths) in `env.std.num.bits` |
| [num/integer.lyr](../num/integer.lyr) | [General integer operations](../num/README.md#integer-operations) in `env.std.num.integer` |
| [num/arithmetic.lyr](../num/arithmetic.lyr) | `env.std.num.arithmetic`, see [steps that fail](#steps-that-fail) |
| [text.lyr](text.lyr) and [text modules](text/) | `env.std.text` with [`ascii`, `place`, `utf8`, `utf16`](text.md), [`utf16_index`](text.md#indexed-utf-16-positions) and [`builder`](builder.md) |
| [str.lyr](str.lyr), [text/grapheme.lyr](text/grapheme.lyr) | `env.std.str`, `env.std.text.grapheme`, see [pulling scalars and clusters](text.md#pulling-scalars-and-clusters) |
| [text/diff.lyr](text/diff.lyr) | `env.std.text.diff`, see [what changes between two texts](diff.md) |
| [text/pattern.lyr](text/pattern.lyr), [text/characters.lyr](text/characters.lyr) | `env.std.text.pattern`, `env.std.text.characters`, see [globs](text.md#globs) |
| [text/line_index.lyr](text/line_index.lyr) | `env.std.text.line_index`, see [indexed places](text.md#indexed-places) |
| [text/scan.lyr](text/scan.lyr) | `env.std.text.scan`, see [lines and words of a file](scan.md) |
| [text/terminated.lyr](text/terminated.lyr) | `env.std.text.terminated`, see [texts for C](text.md#texts-for-c) |
| [parse.lyr](parse.lyr) | `env.std.parse`, see [numbers from texts](parse.md) |
| [fmt.lyr](fmt.lyr) | `env.std.fmt`, see [numbers as texts](fmt.md) |
| [host/input.lyr](host/input.lyr) | `env.std.host.input`, the [standard input](host.md) for a task |
| [process.lyr](process.lyr) | `env.std.process`, see [programs beside the tasks](process.md) |
| [net/query.lyr](../net/query.lyr), [net/url.lyr](../net/url.lyr) | `env.std.net.query` ([query pairs](url.md#query-pairs)), `env.std.net.url` ([URLs](url.md)) |
| [net/tcp.lyr](../net/tcp.lyr), [net/dns.lyr](../net/dns.lyr), [net/address.lyr](../net/address.lyr), [net/block.lyr](../net/block.lyr) | `env.std.net.tcp` ([TCP](tcp.md)), `dns` ([hosts](dns.md)), `address` ([IPs](address.md)), `block` ([blocks](address.md#blocks)) |
| [http.lyr](http.lyr) and [its modules](http/) | `env.std.http` ([server](http.md)), `env.std.http.cookie` ([request cookies](http.md#request-cookies)) |
| [html.lyr](html.lyr) and [eleven below it](html/) | `env.std.html`, see [pages as programs](html.md) |
| [pin.lyr](pin.lyr) | `env.std.pin`, see [values that stay in place](pin.md) |
| [ptr/device.lyr](../ptr/device.lyr), [ptr/code.lyr](../ptr/code.lyr) | `env.std.ptr.device` ([device registers](device.md)), `env.std.ptr.code` ([machine code addresses](code.md)) |
| [process/signal.lyr](process/signal.lyr) | `env.std.process.signal`, see [signals](signal.md) |
| [terminal.lyr](terminal.lyr) | `env.std.terminal`, see [terminals](terminal.md) |
| [channel.lyr](channel.lyr) | `env.std.channel`, see [texts between tasks](channel.md) |
| [cmp.lyr](cmp.lyr), [algebra.lyr](algebra.lyr) | `env.std.cmp`, `env.std.algebra` ([monoids](algebra.md)) |
| [iter.lyr](iter.lyr), [iter/pull.lyr](../iter/pull.lyr) | `env.std.iter` ([fold/slice consumers](iter.md)), `env.std.iter.pull` ([pulling one step at a time](iter.md#pulling-one-step-at-a-time)) |
| [iter/sum_ops.lyr](../iter/sum_ops.lyr) | `env.std.iter.sum_ops` ([checked sum of a pull source](iter.md#summing-a-pull-source)) |
| [num/f64.lyr](../num/f64.lyr), [num/f64_bytes.lyr](../num/f64_bytes.lyr), [num/shortest.lyr](../num/shortest.lyr), [num/lemire.lyr](../num/lemire.lyr), [num/exact_f64.lyr](../num/exact_f64.lyr) | `env.std.num.f64` ([floating numbers](floats.md)) and helpers `f64_bytes`, `shortest`, `lemire`, `exact_f64` |
| [math/powers.lyr](math/powers.lyr) | `env.std.math.powers`, [products and roots](math.md#powers) for `math.power` |
| [math.lyr](math.lyr), [math/angle.lyr](math/angle.lyr), [math/single.lyr](math/single.lyr), [math/wave.lyr](math/wave.lyr) | `env.std.math`, `env.std.math.angle` ([mathematics](math.md)), plus fast-path `single` and `wave` ([single numbers first](math.md#single-numbers-first)) |
| [num/rational.lyr](../num/rational.lyr), [num/interval.lyr](../num/interval.lyr), [num/decimal.lyr](../num/decimal.lyr) | `env.std.num.rational`, `interval`, `decimal`, see [exact numbers](exact.md) |
| [num/big.lyr](../num/big.lyr), [num/limbs.lyr](../num/limbs.lyr), [num/rows.lyr](../num/rows.lyr), [num/numerals.lyr](../num/numerals.lyr), [num/u128.lyr](../num/u128.lyr) | `env.std.num.big` ([arbitrary-precision integers](big.md)) and `limbs`, `rows`, `numerals`, `u128` (shared with exact numbers) |
| [num/columns.lyr](../num/columns.lyr) | Shared integer products for final rounding of complex/vector results |
| [num/complex.lyr](../num/complex.lyr), [num/vector.lyr](../num/vector.lyr), [num/matrix.lyr](../num/matrix.lyr) | `env.std.num.complex` ([complex](math.md#complex-numbers)), `vector` ([vectors](math.md#vectors)), `matrix` ([matrices](math.md#matrices)) |
| [num/dual.lyr](../num/dual.lyr), [math/term.lyr](math/term.lyr) | `env.std.num.dual`, `env.std.math.term`, see [slopes](math.md#slopes) |
| [math/pi.lyr](math/pi.lyr), [num/wide.lyr](../num/wide.lyr) | `env.std.math.pi` ([digits of pi](math.md#digits-of-pi)), `env.std.num.wide` ([pairs](math.md#pairs)) |
| [stats.lyr](stats.lyr), [stats/paired.lyr](stats/paired.lyr) | `env.std.stats` ([samples](stats.md) and [paired readings](stats.md#paired-readings)) |
| [hash.lyr](hash.lyr), [derive.lyr](derive.lyr) | `env.std.hash` ([hashes](hash.md)), `env.std.derive` ([functions that fields tell](derive.md)) |
| [encoding/base32.lyr](../encoding/base32.lyr) | [Base32 and Base32hex](base32.md) |
| [encoding/utf8.lyr](../encoding/utf8.lyr), [encoding/utf16.lyr](../encoding/utf16.lyr) | Strict and lossy decoding of [UTF-8](encoding.md#utf-8-packets-and-files) and [UTF-16](utf16.md), [streaming UTF-16](utf16.md#streaming-utf-16) |
| [encoding/hex.lyr](../encoding/hex.lyr), [encoding/base64.lyr](../encoding/base64.lyr), [encoding/html.lyr](../encoding/html.lyr) | `env.std.encoding.hex` ([hex](encoding.md#hexadecimal-digits)), `base64` ([Base64](encoding.md#base64)), `html` ([HTML](encoding.md#texts-inside-of-html)) |
| [encoding/charset.lyr](../encoding/charset.lyr), [encoding/mime/content.lyr](../encoding/mime/content.lyr) | [Character encodings and MIME text](charset.md) |
| [encoding/quote.lyr](../encoding/quote.lyr), [encoding/pem.lyr](../encoding/pem.lyr) | `env.std.encoding.quote` ([quoted bytes](encoding.md#quoted-bytes)), `pem` ([PEM](encoding.md#blocks-with-a-label)) |
| [encoding/json.lyr](../encoding/json.lyr), [json/names.lyr](../encoding/json/names.lyr) | `env.std.encoding.json` ([JSON](json.md)) and `env.std.encoding.json.names` |
| [encoding/mime/fields.lyr](../encoding/mime/fields.lyr), [media.lyr](../encoding/mime/media.lyr), [quoted.lyr](../encoding/mime/quoted.lyr) | `env.std.encoding.mime.fields` ([headers](mime.md#header-fields)), `media` ([media types](mime.md#media-types)), `quoted` ([quoted-printable](mime.md#quoted-printable)) |
| [encoding/binary.lyr](../encoding/binary.lyr), [encoding/percent.lyr](../encoding/percent.lyr) | `env.std.encoding.binary` ([binary](encoding.md#numbers-in-bytes)), `percent` ([URL percent](encoding.md#texts-inside-of-a-url)) |
| [size.lyr](size.lyr), [color.lyr](color.lyr) | `env.std.size` ([sizes in bytes](size.md)), `env.std.color` ([colors](color.md)) |
| [state.lyr](state.lyr), [reader.lyr](reader.lyr), [writer.lyr](writer.lyr) | `env.std.state`, `reader`, `writer` ([handlers](handlers.md)) |
| [testing.lyr](testing.lyr), [testing/sample.lyr](testing/sample.lyr), [testing/bench.lyr](testing/bench.lyr) | `env.std.testing` ([tests](testing.md)), `sample` ([samples](sample.md)), `bench` ([benchmarks](bench.md)) |

`let env.std.sized.(len)` needs no file because the stages provide [general `len`](../../elaborate/slices.md#general-length).

`lyr` [resolves imported module files](../../build/next.md#modules-and-files) automatically. Higher-order functions forward callback effects via the effect variable `e` (e.g., `map : (a -> b / e) -> option a -> option b / e`), so a pure callback keeps the pipeline pure while a logging callback requires `/ log`. Inline closures annotate their input types and may capture surrounding bindings (e.g., `option.map (| (x : u32) -> x + n)`):

```text
$ cat name.lyr
let env.std.option
let user := (age : u32, name : string,)
let grown : ref user -> bool := | u -> 17 < u.age
let name : user -> string := | u -> u.name
let shown : option user -> string :=
  | found -> found |> option.filter grown |> option.map name |> option.or_value "nobody"
let main := | () -> shown (some (user (age := 30, name := "Ada")))
$ lyr exec name.lyr
value "Ada"
```

## Functions

Combinators for building pipeline stages. See [Chapter 43](../../.x/spec/43-operations.md#functions) for signatures and laws.

| Function | Result |
| --- | --- |
| `same` / `constant x` | Input unchanged / `x` regardless of input |
| `map_first f` / `map_second g` / `bimap f g` / `swap` | `(f x, y)` / `(x, g y)` / `(f x, g y)` left-to-right / `(y, x)` |
| `compose g f` / `flip f` | `g (f x)` (`f` runs first) / `f` with first two arguments swapped |
| `curry f` / `uncurry f` | `f (x, y)` from `x y` / `f x y` from `(x, y)` |
| `on part f` / `tap look` | `f (part x) (part y)` / input unchanged after `look` borrows it |

```text
$ cat tea.lyr
let env.std.function.(flip, tap)
let order := (item : string, price : u32,)
let main := | () -> order (item := "tea", price := 10) |> tap show |> price |> flip minus 3
let show : ref order -> () / log := | o -> log "${o.item} for ${o.price}"
let price : order -> u32 := | o -> o.price
let minus : u32 -> u32 -> u32 := | x y -> x - y
$ lyr exec tea.lyr
tea for 10
value 7
```

- `flip` adapts data-first functions into pipeline stages; `uncurry` adapts pair inputs (`(10, 3) |> uncurry minus`); `on age older` compares by a borrowed key without moving owners; `same` and `constant` fill callback slots (e.g., `result.map_err (constant "not found")`, `result.fold same recover`).
- `tap` lends its input (even an owned value) and propagates `look`'s effects to the pipeline.
- [transcript.txt](../../../tests/full/transcript.txt) runs [function_laws.lyr](../../../tests/full/function_laws.lyr), [law_broken.lyr](../../../tests/full/law_broken.lyr), wrong-order `compose`, and a hidden-log error.

## Optional values

Every `env.std.option` function takes the option last for pipeline readability. See [Chapter 43](../../.x/spec/43-operations.md#optional-values) for signatures and laws.

| Function | Result |
| --- | --- |
| `fold x f` | `x` for `none`, `f y` for `some y` |
| `map f` / `and_then f` / `flatten` | Option of `f y` / `f y` (returning an option) / unwraps nested option |
| `filter keep` | Keeps `some y` if `keep` (borrowing `y`) returns `true` |
| `or_value x` / `or_else f` | Value or eager fallback `x` / same option or lazy `f ()` |

Callbacks run at most once; discarded values are dropped (so options may hold owners such as files). Because arguments evaluate eagerly, `or_value (spare ())` always runs `spare`, whereas `or_else` calls `f` only on `none` (logged in [option_effects.lyr](../../../tests/full/option_effects.lyr)). Join two options with `match` directly:

```lyren
let env.core.(num.(u32), option.(none, option, some))

let sum : option u32 -> option u32 -> option u32 :=
  | x y -> match (x, y) with
    | (some a, some b) -> some (a + b)
    | _                -> none
```

Using `map` with an option-returning callback produces nested options and fails type checking where one option is expected (use `and_then`). [transcript.txt](../../../tests/full/transcript.txt) shows that error after [option_laws.lyr](../../../tests/full/option_laws.lyr).

## Results

Every `env.std.result` function takes the result last. See [Chapter 43](../../.x/spec/43-operations.md#results) for signatures and laws.

| Function | Result |
| --- | --- |
| `fold f g` | `f x` for `ok x`, `g cause` for `err cause` |
| `map f` / `map_err f` | Maps success value / maps error cause |
| `and_then f` / `or_else f` / `flatten` | Chains fallible `f x` / recovers via `f cause` / unwraps nested result |
| `or_value x` / `swap` | Value or `x` on error / swaps `ok` and `err` |
| `to_option` / `from_option cause` / `transpose` | `option` of `ok` / `result` from `option` / `option (result a e)` -> `result (option a) e` |

```text
$ cat shop.lyr
let env.std.(result, result.(err, ok))
let main := | () -> order 2
let order : u32 -> result u32 string :=
  | shelf -> price shelf |> result.from_option "empty shelf" |> result.and_then affordable
let price : u32 -> option u32 := | 1 -> some 3 | 2 -> some 12 | _ -> none
let affordable : u32 -> result u32 string := | n when n < 10 -> ok n | _ -> err "too much"
$ lyr exec shop.lyr
value err "too much"
```

- `and_then` requires matching error types; align them first with `map_err` (mismatched error shown in [transcript.txt](../../../tests/full/transcript.txt) after [result_laws.lyr](../../../tests/full/result_laws.lyr)).
- `transpose` lets `?` propagate errors inside optional values: `(text |> option.map parse |> result.transpose)?` yields `ok none` on missing input and fails on parse errors.
- `swap` mirrors every operation, so only common mirrors (`map_err`, `or_else`) are named. Short pipelines cover other helpers: `fold same recover` (value or recovered error), `swap |> to_option` (`option` of error), `from_option () |> fold same make` (lazy fallback), and `fold (option.map ok) (compose some err)` (inverse of `transpose`).

## Containers

`env.std.container` abstracts over any type constructor `f : type -> type` by taking its `map` explicitly (higher-rank parameter so `via` can map both `a -> b` and `b -> a`):

```lyren part
let env.core.universe.(type)

let via : {
  f : type -> type
} -> (
  {a b : type} -> (a -> b) -> f a -> f b / e
) -> (a -> b) -> (b -> a) -> (f b -> f b / e) -> f a -> f a / e
```

| Function | Result |
| --- | --- |
| `both move` | Applies polymorphic `move` to both elements of a pair (different element types allowed) |
| `via map there back work` | Maps `f a` to `f b`, runs `work`, and maps back to `f a` |
| `keeps map make` | Both sides of `map same = same` |
| `fuses map g h make` | Both sides of `compose (map g) (map h) = map (compose g h)` |
| `moves map_from map_to move h make` | Both sides of `compose move (map_from h) = compose (map_to h) move` |

- `f` is inferred from the data or `map` (e.g., `result.map` infers `f a = result a string` even though `a` is not the last parameter). Clause values work too (`both (| x -> (x, 1))`), and allocating `map`s propagate their effects `e`.
- The law helpers take a `make` callback so owned test values are constructed twice rather than copied. [container_laws.lyr](../../../tests/full/container_laws.lyr) checks option, result, nested option, and list (testing finds counterexamples without proving laws). Passing a monomorphic function as `map` fails type checking (shown in [transcript.txt](../../../tests/full/transcript.txt)).

### Checking the container laws

From the repository root [after boot](../../../.x/setup.md), pass the law
helpers and the program together.

```sh
lyr=$(cat .work/boot-path)
"$lyr" exec --interpret tests/full/laws.lyr tests/full/container_laws.lyr
"$lyr" exec --native tests/full/laws.lyr tests/full/container_laws.lyr
```

Both runs print the [same nine lines](../../../tests/full/transcript.txt#L578-L601)
from `option keeps` through `first moves`, then `value ()`. The
[negative case](../../../tests/full/container_narrow.lyr) passes a map that
must keep the item type. Running `"$lyr" check tests/full/container_narrow.lyr`
reports N30 at `adjust` because the law requires a map that can change it.

## Numbers

Each of the eight integer types (`u8`–`u64`, `i8`–`i64`) has its own module (`env.std.num.u64`, etc.) sharing the same operation names. Answers are exact or return `overflow` (`too_large` or `too_small` from [num.lyr](num.lyr)); none wrap, fail, or allocate. See [Chapter 43](../../.x/spec/43-operations.md#integers) for signatures and laws.

```text
$ cat gear.lyr
let env.std.(num.(overflow, too_large), num.u64)
let ratio : u64 -> u64 -> (u64, u64) :=
  | front back -> match u64.gcd front back with
    | 0 -> (front, back)
    | n -> (div front n, div back n)
let main := | () -> (
  log "${10 |> u64.clamp 12 53} teeth, root ${u64.root 2000000}";
  (ratio 48 18, u64.lcm 48 18, 10 |> u64.power 20)
)
$ lyr exec gear.lyr
12 teeth, root 1414
value ((8, 3), ok 144, err too_large)
```

| Function | Result |
| --- | --- |
| `lowest`, `highest` / `least x`, `greatest x` | Type bounds / min or max of two values |
| `clamp a b` | Clamps last input between `a` and `b` (bounds accepted in either order) |
| `distance x` / `size` | Unsigned absolute difference / unsigned magnitude (`size` is signed-only; returns unsigned of same width) |
| `power n` | Exponentiation by squaring (cost grows with bits of `n`; `power 0` is 1) or `overflow` |
| `gcd x`, `lcm x`, `root`, `digits` | Unsigned-only: GCD (`gcd 0 x = x`, `0` only for `(0, 0)`), LCM (`lcm 0 x = 0`) or `overflow`, floor square root, decimal digit count |

- Prelude provides `checked.add`, `sub`, and `mul`; convert with `result.from_option too_large` or fail via [`arithmetic.within`](#steps-that-fail). Shared `overflow` lets mixed-width pipelines chain with `result.and_then` or `?`.
- [tests/full/num/](../../../tests/full/num/) tests type bounds against Python integers in both evaluator and native code ([transcript.txt](../../../tests/full/num/transcript.txt)) and exhaustively checks laws on all `u8` and `i8` pairs.

### Steps that fail

`env.std.num.arithmetic` provides `plus`, `less` (`x |> less y` = `x - y`), and `times` on `u32` that fail with `overflow`, plus polymorphic `within side` (`checked.add x y |> within too_large`) to lift any `option` into `fail overflow`:

```lyren
let env.core.(effect.(fail), num.(u32))
let env.std.(num.(overflow), num.arithmetic.(plus, times))

let bitmap : u32 -> u32 -> u32 / fail overflow :=
  | width height ->
    width
      |> times height
      |> times 4
      |> plus 54
```

`with attempt (bitmap 640 480)` gives `ok 1228854`; `with attempt (bitmap 40000 30000)` gives `err too_large`. Omitting `/ fail overflow` is rejected. Tested in [tests/full/arithmetic/](../../../tests/full/arithmetic/).

## Orders

An order is a pure function returning `less`, `equal`, or `greater`. `env.std.cmp` supplies orders for `u32`, `str`, and `bool`, plus combinators.

```text
$ cat winner.lyr
let env.std.cmp.(by, larger, ordering, reversed, texts, then, words)
let player := (name : string, score : u32,)
let main := | () -> (
  let ada := player (name := "Ada", score := 90);
  let grace := player (name := "Grace", score := 90);
  (larger rank ada grace).name
)
let rank : ref player -> ref player -> ordering :=
  | x y -> (words |> by score |> then (texts |> reversed |> by name)) x y
let score : ref player -> u32 := | p -> p.score
let name : ref player -> str := | p -> string.view p.name
$ lyr exec winner.lyr
value "Ada"
```

| Function | Result |
| --- | --- |
| `words`, `texts`, `flags` | Orders for `u32`, `str` (lexicographic bytes: `"Z" < "a"`, `"10" < "9"`), `bool` |
| `by key order` / `reversed order` | Order by key projection / reversed order |
| `first \|> then second` | Lexicographic fallback when `first` returns `equal` |
| `pairs first second` / `options order` | Pair order / `none` first, then `order` |
| `before order x y` / `smaller` / `larger` | Strict `<` predicate / min (first on tie) / max (second on tie) |
| `min x y`, `max x y`, `clamp a b x` | Dictionary-selected total order helpers for fixed-width integers (`clamp` accepts bounds in either order) |

- `then`, `smaller`, and `larger` take orders over borrowed `ref` values so inputs are not moved; `smaller` + `larger` return each equal input once. Floating-point numbers have no order here because NaN is unordered.
- Laws for total orders `o`, `p`, `r`: `reversed (reversed o) = o`, `(o |> then p |> then r) = (o |> then (p |> then r))`, `reversed (o |> then p) = (reversed o |> then (reversed p))`.
- Tests: [orders.lyr](../../../tests/full/cmp/orders.lyr), [laws.lyr](../../../tests/full/cmp/laws.lyr), [choices.lyr](../../../tests/full/cmp/choices.lyr) (native, all pairs/triples of 12 values), [lengths.lyr](../../../tests/full/cmp/lengths.lyr) (texts up to 16 bytes, evaluator + native), [table.lyr](../../../tests/full/cmp/table.lyr) (Python tuple order), and [mixed.lyr](../../../tests/full/cmp/mixed.lyr) (type error mixing team/player orders).

## Still missing

- **Module-owned `option`/`result`:** Both remain prelude types re-exported by these modules until `checked.add`, `slice.get`, and `attempt` return declared sums and ~200 test cases add explicit imports ([Chapter 17](../../.x/spec/17-library.md#discovery-and-scope)).
- **Untyped callback arguments:** Operator sections (`(_ - _)`), projections (`.age`), and unannotated closures (`(| x -> x + 1)`) are unsupported where the parameter type is not yet known; annotate inputs or name the function (`let minus : u32 -> u32 -> u32 := (_ - _)`).
- **Container records and effect-polymorphic maps:** The checker does not yet support records with `type -> type` parameters or higher-rank fields ([design](../functional_focus.md)), nor effect quantification inside callback parameters (passed `map`s take pure callbacks; call `option.map` directly for effects).
- **Accumulating errors:** `and_then` short-circuits; collecting all errors awaits [semigroup](../functional.md#structures) records.
