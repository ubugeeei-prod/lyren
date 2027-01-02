# Compression

[deflate.lyr](deflate.lyr) · [huffman.lyr](huffman.lyr) · [zlib.lyr](zlib.lyr) ·
[gzip.lyr](gzip.lyr) · [pack.lyr](pack.lyr) · [Suite](spec.lyr) ·
[Suite of zlib](zlib_spec.lyr) · [Suite of gzip](gzip_spec.lyr) ·
[Suite of pack](pack_spec.lyr) · [Suite of the written frames](write_spec.lyr) ·
[Standard library](../README.md)

Smaller forms of bytes, and what they stand for. `env.std.compress.deflate` unpacks
DEFLATE of RFC 1951, the form inside of gzip, zlib, ZIP and PNG.
`env.std.compress.zlib` reads [the frame of zlib](#the-frame-of-zlib) around such a
stream and checks its sum, and `env.std.compress.gzip` reads
[the members of a gzip file](#the-members-of-gzip). `env.std.compress.pack` goes the
other way and [writes such a stream](#packing).

```text
$ cat page.lyr
// The program of the page: what three packed texts of a server stand for.
let env.core.(
  array.(vec),
  effect.(attempt, fail),
  failure.(oom),
  io.(println),
  mem.(alloc, arena, mut),
  result.(err, ok),
  text.(bytes, str, string),
)
let env.std.(compress.deflate, compress.deflate.(flaw))

let main :=
  | () -> (
    tell (bytes "KT(\xca/NU\xc8,VHDc\x01\x00");
    tell (bytes "KT(\xca/NU");
    tell (bytes "\x07")
  )

let tell : bytes -> () / alloc, fail oom, log :=
  | packed -> (
    let room := arena 1000;
    let xs   := mut (vec.empty_in room ());
    match with (attempt flaw) (deflate.into 1000 xs packed) with
      | ok ()   -> println (text_of (vec.view xs))
      | err why -> println "${deflate.explain why}"
  )

let text_of : bytes -> string :=
  | data -> match str.from_utf8 data with
    | ok text -> "${text}"
    | err at  -> "no text from byte ${at} on"
$ lyr exec page.lyr
a rose is a rose is a rose
the packed bytes end too early
the packed bytes are damaged
value ()
```

| Name | Type | Meaning |
| --- | --- | --- |
| `into limit xs packed` | `() / alloc, fail oom, fail flaw, state r` | Puts what a whole stream stands for behind the bytes of the vec `xs` |
| `stream limit xs start data` | `u32 / alloc, fail oom, fail flaw, state r` | The same for a stream that starts at a byte of the data. The answer is the index of the byte behind it. |
| `explain flaw` | `str` | A few words for what is wrong |

Nobody has to trust packed bytes. Whatever they are, unpacking ends, and it never stops
the program. It fails with one of these:

| Flaw | When |
| --- | --- |
| `cut` | The bytes end too early. Every shorter part of good packed bytes gives this |
| `damaged at` | The byte at this index, or one shortly before it, cannot stand there |
| `too_large` | The data is larger than the limit |

- The limit is the most bytes that the program is ready to take. It needs one, since a
  thousand packed bytes can stand for a million.
- After a failure `xs` has what it had before.
- `into` takes bytes behind the end of the stream as damage. A format that frames a
  stream, as gzip does, takes `stream` and reads on behind it.
- A raw stream has no checksum, so damage can go unnoticed. The formats around it have
  [one](../checksum/README.md).

## The frame of zlib

A frame of RFC 1950 is what `compress` of zlib writes, what a PNG file keeps its pixels
in, and what a server sends for `Content-Encoding: deflate`. Two bytes say the method,
then comes the stream, then the [Adler-32 sum](../checksum/README.md) of the unpacked
bytes.

```text
$ cat frames.lyr
// The program of the page: what three frames of zlib stand for.
let env.core.(
  array.(vec),
  effect.(attempt, fail, log),
  failure.(oom),
  io.(println),
  mem.(alloc, arena, mut),
  result.(err, ok),
  text.(bytes, str, string),
)
let env.std.(compress.deflate, compress.deflate.(flaw), compress.zlib)

let main :=
  | () -> (
    tell (bytes "x\x9cKT(\xca/NU\xc8,VHDc\x01\x00v\xa2\x08\xe7");
    tell (bytes "x\x9cKT(\xca/NU\xc8,VHDc\x01\x00v\xa2\x08\xe6");
    tell (bytes "x\x9cKT(\xca/NU")
  )

let tell : bytes -> () / alloc, fail oom, log :=
  | packed -> (
    let room := arena 1000;
    let xs   := mut (vec.empty_in room ());
    match with (attempt flaw) (zlib.into 1000 xs packed) with
      | ok ()   -> println (text_of (vec.view xs))
      | err why -> println "${deflate.explain why}"
  )

let text_of : bytes -> string :=
  | data -> match str.from_utf8 data with
    | ok text -> "${text}"
    | err at  -> "no text from byte ${at} on"
$ lyr exec frames.lyr
a rose is a rose is a rose
the packed bytes are damaged
the packed bytes end too early
value ()
```

| Name | Type | Meaning |
| --- | --- | --- |
| `zlib.into limit xs packed` | `() / alloc, fail oom, fail flaw, state r` | Puts what a whole frame stands for behind the bytes of the vec `xs` |
| `zlib.write xs data` | `() / alloc, fail oom, state r` | Puts the frame of `data` behind the bytes of the vec `xs`: the head `78 01`, [the stream of `pack`](#packing) and the sum |
| `zlib.frame limit xs start data` | `u32 / alloc, fail oom, fail flaw, state r` | The same for a frame that starts at a byte of the data. The answer is the index of the byte behind its sum. |

The flaws are those of `deflate`, and `xs` has what it had before after each of them.

| Flaw | When |
| --- | --- |
| `cut` | The bytes end in the head, in the stream or in the sum |
| `damaged at` | The byte at this index is no head of RFC 1950, the stream is damaged there, or the four bytes from there on are not the sum of the unpacked bytes |
| `too_large` | The data is larger than the limit |

- `damaged` at the first byte of a frame means a method that is not 8 or a window above
  32,768 bytes. At the second byte it means that 31 does not divide the two bytes, or
  that the frame needs a dictionary. The reader has no way to take one.
- `into` takes bytes behind the sum as damage. A program that reads frames after each
  other takes `frame`.
- `write` puts a frame around the stream that [`pack`](#packing) writes.

The [suite of zlib](zlib_spec.lyr) has frames of zlib 1.2.12 at three levels and with
three windows. It takes every shorter part of three frames and changes every bit of
three, one at a time, and the answers are those of zlib. Nine changes of the module,
each tried alone, make a group of the suite fail.

## The members of gzip

A file of RFC 1952 is what `gzip` writes and what a server sends for
`Content-Encoding: gzip`. It is one member or more after each other. A member has a head
of ten bytes, the parts that the head names, the stream, the
[CRC-32 sum](../checksum/README.md) of the unpacked bytes and their number.

```text
$ cat members.lyr
// The program of the page: what four files of gzip stand for. The bytes of each file
// are written as hexadecimal digits.
let env.core.(
  array.(vec),
  effect.(attempt, fail, log),
  failure.(oom),
  io.(println),
  mem.(alloc, arena, mut),
  result.(err, ok),
  text.(bytes, str, string),
)
let env.std.(compress.deflate, compress.deflate.(flaw), compress.gzip, encoding.hex)

let rose := "1f8b08000000000002ff4b5428ca2f4e55c82c564844630100a36d57861a000000"

let main :=
  | () -> (
    let twice := "${rose}${rose}";
    tell rose;
    tell (string.view twice);
    tell "1f8b08000000000002ff4b5428ca2f4e55c82c564844630100a36d57871a000000";
    tell "1f8b08000000000002ff4b5428ca2f4e55c82c56"
  )

let tell : str -> () / alloc, fail oom, log :=
  | digits -> (
    let room   := arena 1000;
    let packed := mut (vec.empty_in room ());
    let xs     := mut (vec.empty_in room ());
    match with (attempt hex.problem) (hex.into packed digits) with
      | ok () -> ()
      | err _ -> println "no hexadecimal digits";
    match with (attempt flaw) (gzip.into 1000 xs (vec.view packed)) with
      | ok ()   -> println (text_of (vec.view xs))
      | err why -> println "${deflate.explain why}"
  )

let text_of : bytes -> string :=
  | data -> match str.from_utf8 data with
    | ok text -> "${text}"
    | err at  -> "no text from byte ${at} on"
$ lyr exec members.lyr
a rose is a rose is a rose
a rose is a rose is a rosea rose is a rose is a rose
the packed bytes are damaged
the packed bytes end too early
value ()
```

| Name | Type | Meaning |
| --- | --- | --- |
| `gzip.into limit xs packed` | `() / alloc, fail oom, fail flaw, state r` | Puts what all members of a file stand for behind the bytes of the vec `xs`, one after another |
| `gzip.write xs data` | `() / alloc, fail oom, state r` | Puts one member with `data` behind the bytes of the vec `xs`: a head of ten bytes without time, name and system, [the stream of `pack`](#packing), the sum and the number of bytes |
| `gzip.member limit xs start data` | `u32 / alloc, fail oom, fail flaw, state r` | The same for one member that starts at a byte of the data. The answer is the index of the byte behind its number of bytes. |

The flaws are those of `deflate`, and `xs` has what it had before after each of them.

| Flaw | When |
| --- | --- |
| `cut` | The bytes end in the head, in the stream, in the sum or in the number. A file of no bytes is cut too |
| `damaged at` | The byte at this index is no head of RFC 1952, the stream is damaged there, or the bytes from there on are not the sum or not the number of the unpacked bytes |
| `too_large` | The data of all members together is larger than the limit |

- The head may have more fields, a name, a comment and a sum of its own. The reader
  steps over the first three and checks the sum, as zlib does. It does not give the
  name or the time to the program.
- A flag of the head that RFC 1952 keeps for later is damage, at the fourth byte.
- The number of bytes counts modulo 2^32, as the format says.
- `into` takes bytes behind a member as the next member. If they are none, that is
  damage where they start. `gzip` itself steps over zeros there, and this reader does
  not.

The [suite of gzip](gzip_spec.lyr) has members of zlib 1.2.12 at two levels, and heads
with each part that Python wrote and zlib reads. It takes every shorter part of three
files and changes every bit of five, one at a time, and the answers are those of zlib.
Twelve changes of the module, each tried alone, make a group of the suite fail.

## Packing

```text
$ cat packed.lyr
// The program of the page: three texts as streams, and what deflate.lyr reads in them.
// The bytes of each stream are written as hexadecimal digits.
let env.core.(
  array.(vec),
  effect.(attempt, fail, log),
  failure.(oom),
  io.(println),
  mem.(alloc, arena, mut),
  result.(err, ok),
  text.(bytes, str, string),
)
let env.std.(
  compress.deflate,
  compress.deflate.(flaw),
  compress.pack, encoding.hex,
  encoding.hex.(lower),
)

let main :=
  | () -> (
    tell "a";
    tell "a rose is a rose is a rose";
    tell "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
  )

let tell : str -> () / alloc, fail oom, log :=
  | text -> (
    let room   := arena 1000;
    let packed := mut (vec.empty_in room ());
    let xs     := mut (vec.empty_in room ());
    pack.stream packed (str.bytes text);
    let digits := hex.encode lower (vec.view packed);
    println "${str.len text} to ${vec.len packed}: ${digits}";
    match with (attempt flaw) (deflate.into 1000 xs (vec.view packed)) with
      | ok ()   -> println (text_of (vec.view xs))
      | err why -> println "${deflate.explain why}"
  )

let text_of : bytes -> str :=
  | data -> match str.from_utf8 data with
    | ok text -> text
    | err _   -> "no text"

$ lyr exec packed.lyr
1 to 3: 4b0400
a
26 to 14: 4b5428ca2f4e55c82c5640670100
a rose is a rose is a rose
52 to 5: 4b24030000
aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
```

| Function | Answer |
| --- | --- |
| `pack.stream xs data` | Nothing. The stream of `data` stands behind the bytes that `xs` had |

- The stream is DEFLATE of RFC 1951, so `deflate.into` and each other reader unpack it.
  It has no frame and no sum.
- The bytes and copies are cut into blocks of 8,192. A block has the fixed codes of the
  format, codes that fit its data, or its bytes without codes when no kind of codes is
  shorter. [fit.lyr](fit.lyr) makes those: the Huffman code of the counts, which it halves
  until no code is longer than the format allows.
- Three bytes or more that stood up to 32,768 bytes before become a length and a
  distance. The writer remembers one earlier place for each of 4,096 groups of three
  bytes, the last one, and takes the first copy that it finds.
- It needs no arena. The table of places and the bits that wait for a whole byte are on
  the stack, as are the bytes and copies of a block and its codes. Only `xs` grows, so
  the one failure is `oom`.
- The streams are larger than those of zlib, which looks for better copies. For 100,000
  bytes of words this writer needs 59,555 bytes and zlib at level 1 needs 53,551.
  Bytes without any repeat grow only by the header of each block, about five bytes for
  each 8,192 bytes, instead of by their codes.

`zlib.write` and `gzip.write` put a frame around such a stream:

```text
$ cat written.lyr
// The program of the page: a text as a frame of zlib and as a member of gzip, and what
// zlib.into and gzip.into read in them. The bytes are written as hexadecimal digits.
let env.core.(
  array.(vec),
  effect.(attempt, fail, log),
  failure.(oom),
  io.(println),
  mem.(alloc, arena, mut),
  result.(err, ok),
  text.(bytes, str, string),
)
let env.std.(
  compress.deflate,
  compress.deflate.(flaw),
  compress.gzip, compress.zlib, encoding.hex,
  encoding.hex.(lower),
)

let main :=
  | () -> (
    let text   := str.bytes "a rose is a rose is a rose";
    let room   := arena 2000;
    let frame  := mut (vec.empty_in room ());
    let member := mut (vec.empty_in room ());
    let first  := mut (vec.empty_in room ());
    let second := mut (vec.empty_in room ());
    zlib.write frame text;
    gzip.write member text;
    println (hex.encode lower (vec.view frame));
    println (hex.encode lower (vec.view member));
    match with (attempt flaw) (zlib.into 1000 first (vec.view frame)) with
      | ok ()   -> println (text_of (vec.view first))
      | err why -> println "${deflate.explain why}";
    match with (attempt flaw) (gzip.into 1000 second (vec.view member)) with
      | ok ()   -> println (text_of (vec.view second))
      | err why -> println "${deflate.explain why}"
  )

let text_of : bytes -> str :=
  | data -> match str.from_utf8 data with
    | ok text -> text
    | err _   -> "no text"

$ lyr exec written.lyr
78014b5428ca2f4e55c82c564067010076a208e7
1f8b08000000000004ff4b5428ca2f4e55c82c5640670100a36d57861a000000
a rose is a rose is a rose
a rose is a rose is a rose
```

Two members that `gzip.write` puts after each other are one file, and `gzip.into` reads
both. The choice between two copies is not written yet.

## How it works

A stream is a row of blocks. A block is its bytes without codes, or has codes of its
own, in which a frequent symbol takes few bits. [huffman.lyr](huffman.lyr) makes such a
code from the lengths of the symbols alone. A table gives the meaning of the next nine
bits at once, and only a longer code is followed bit by bit.

Start with `huffman.empty ()`. [The length examples](../../../tests/stdlib/compress/lengths.lyr)
show how `huffman.build` accepts up to 288 lengths of at most 15 bits each. Zero
leaves a symbol out. A larger length or alphabet gives `crooked` and clears the
previous code. Use `huffman.meaning` to read the table. It returns
`some (symbol, length)` for a matching prefix and `none` for a missing prefix or
an empty table. Symbol zero is a valid match.

The reader has one number for its place, the index of a bit, and looks at eight bytes
from there on. The unpacked bytes are the window for the copies, so nothing is held
twice. Each step takes a bit at least, so the number of bits bounds the steps, and the
type of `into` has no `diverge`.

## How it is tested

The [suite](spec.lyr) has streams of zlib and some made by hand, for each kind of block
and each flaw. It takes every shorter part of four streams and changes every bit of four
others, one at a time, and the answers are those of zlib.

Beside the suite, 18,000 streams that zlib had packed at all levels, most of them cut or
changed afterwards, gave the same answers as Python's `zlib` and the same places of the
damage as the S0 version before. For 693 KB that stand for 2 MB of words the program
takes 24 ms on an Apple M5 Pro, where the S0 version took 51 ms.

The [suite of pack](pack_spec.lyr) gives each stream to `deflate.into` and compares
the size and the sum of the answer with those of the data. It does so for rows of one
value of each length up to 300, for each single byte, for 5,000 bytes of a rule with
2, 4, 16 and 256 values, and for three bytes that stand again up to 32,769 bytes later.
For the last two kinds it also has the size and the sum of each stream. Python's `zlib`
unpacked the same streams to the same data before the numbers went into the suite.

The [suite of the frames that are written](write_spec.lyr) has the bytes of three
frames of each kind, gives texts and 6,000 bytes of a rule to `zlib.into` and
`gzip.into` again, and has the size and the sum of the long frames. Python's `zlib` and
`gzip` unpacked the same frames to the same data.

The [transcript](../../../tests/stdlib/compress/transcript.txt) runs the programs of this
page with the evaluator and as native programs.
