# Text and bytes

A file can contain any bytes. A title must be valid UTF-8. The type tells you which check has already happened and whose storage you are reading.

## string owners and str views {#views}

A `string` owns text. A `str` borrows valid UTF-8. In [owners.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/owners.lyr) the book owns its title. This accessor lends the title for as long as the caller can borrow the book.

```lyren
let env.core.(mem.(ref), text.(str, string))

let title : ref book -> str :=
  | b -> string.view b.title
```

The [run](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) logs `Lyra` twice before `shred novel` consumes the book and returns 212. A caller that needs only the byte length can use `str.len (title novel)` while the book is available.

A literal supplied directly to a `str` parameter can be borrowed. Interpolation produces a `string` and asks for its storage, so the row of the function names `alloc, fail oom`, also when the text only goes to `log`. In the [current checker](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/results.md#text-literals), `let name := "Lyra"` binds a `str`. A later use cannot change it into a `string`. If the caller needs an owner, write `let name : string := "Lyra"` at the binding. Use `string.view` to lend its text. The [target specification](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/spec/14-data.md#literal-ownership) calls the view `ref str` and the owner `str`.

## bytes literals and UTF-8 validation {#bytes}

`bytes` is `slice u8`. In the [literal cases](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/types/text/bytes.lyr), `bytes "a\xff"` contains two octets, 97 and 255. In `bytes raw "a\xff"` the backslash survives, giving five bytes. The escape `\xHH` belongs to byte literals. A Unicode escape such as `\u{e9}` encodes a scalar as UTF-8. The [checker](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/README.md) lists interpolation, equality and pattern matching on byte strings as unsupported.

`str.bytes s` lends the octets of text. In the other direction, match `str.from_utf8 data` as `result str u32`. In [TYP.STR.018](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/types/text/parts.lyr), `bytes "h\u{e9}"` gives text three bytes long. For `bytes "ab\xe2\x82"` the final sequence is incomplete. The result is `err 2`, the start of that sequence within the input.

## str.get and str.slice offsets {#offsets}

`str.len` counts bytes from the start of the view. Use `str.get i s` for a single byte. For `"é"` the results at 0, 1 and 2 are `some 195`, `some 169` and `none`. The second byte is readable even though a text view cannot start there.

`str.slice i j s` returns `result str u32`. It includes byte `i` and excludes `j`. Check the end against the length, then the start against the end, then both scalar boundaries in start-to-end order. The [boundary cases](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/types/text/parts.lyr) report `err 8` for offsets 9 and 8 in `"abc"`. The end fails first.

## utf8.next, count and fold {#scalars}

Import `let env.std.text.utf8` for [scalar operations](https://github.com/lyren-lang/lyren/blob/main/lyren/std/text/utf8.lyr). `utf8.next` gives `none` on empty input or `some (code, rest)`. The code is a `u32` and the rest is another `str`. `utf8.fold step start s` passes the accumulator and each code to the step in order.

[points.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/text/utf8/points.lyr) reads `"e\u{301}\u{e9}"`. Both runs in the [transcript](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/text/utf8/transcript.txt) give five bytes and three scalars, 101, 769 and 233. The first two form an accented letter together. `utf8.count` counts both. It cannot tell you the display width. Passing bytes directly to it gives N30 in [raw.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/text/utf8/raw.lyr), before any decoding takes place.

## text.find, cut and trim {#fields}

With `let env.std.text`, [text.find and text.find_last](https://github.com/lyren-lang/lyren/blob/main/lyren/std/text.lyr) return optional byte offsets. For `"é"` in `"café été"` the [searches](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/text/places.lyr) give 3 and 9. Use `text.cut` when you need the two views around the first match.

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  option.(none, some),
  text.(str, string),
)
let env.std.text

let setting : string -> str -> string / alloc, fail oom :=
  | shown line -> match text.cut "=" line with
    | none               -> shown
    | some (name, value) -> "${shown}[${text.trim name}: ${text.trim value}]"
```

In [settings.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/text/settings.lyr), `text.lines` starts with an empty string and passes each line to this step. Lines without an equals sign leave the accumulator alone. The second equals sign in `title = 1 + 1 = 2` stays in the value. `text.trim` strips ASCII space and bytes 9 through 13 at the ends. Its result still borrows the source. Returning a trimmed view of a local owner in [kept.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/text/kept.lyr) gives N30 in the [transcript](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/text/transcript.txt).

## Exercise — fit a byte field {#budget}

A field holds five bytes. How much of `"aé日b"` fits? Compare `utf8.cut 5` with `utf8.within 5` from the [text guide](https://github.com/lyren-lang/lyren/blob/main/lyren/std/text.md).

The scalar widths are 1, 2, 3 and 1 bytes. `cut` takes up to five scalars, so it takes all seven bytes. `within` returns `("aé", "日b")`. Two bytes stay unused. If you continue with the remainder, a two-byte field would now take nothing. Detect an empty prefix with a nonempty remainder before retrying with the same capacity.

## Exercise — diagnose an empty slice {#empty}

In `"aéb"`, predict `str.slice 2 2` and `str.slice 4 4`. Both ranges have length zero. Which can you send to `utf8.next` after matching `ok`?

The boundaries are 0, 1, 3 and 4. Offset 2 lies inside `é`, so the first result is `err 2`. The second is `ok ""` and `utf8.next` then returns `none`. To select just the accented letter, use offsets 1 and 3.
