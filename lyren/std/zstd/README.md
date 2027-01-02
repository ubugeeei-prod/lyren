# Zstandard

[zstd.lyr](zstd.lyr) · [literals.lyr](literals.lyr) · [sequences.lyr](sequences.lyr) ·
[huffman.lyr](huffman.lyr) · [fse.lyr](fse.lyr) · [codes.lyr](codes.lyr) ·
[bits.lyr](bits.lyr) · [moves.lyr](moves.lyr) · [xxh64.lyr](xxh64.lyr) ·
[frames.lyr](frames.lyr) · [stream.lyr](stream.lyr) ·
[dict.lyr](dict.lyr) · [pack.lyr](pack.lyr) · [chains.lyr](chains.lyr) ·
[alike.lyr](alike.lyr) ·
[coded.lyr](coded.lyr) · [steps.lyr](steps.lyr) · [fitted.lyr](fitted.lyr) ·
[turns.lyr](turns.lyr) · [writer.lyr](writer.lyr) ·
[Suite](spec.lyr) · [Suite of dictionaries](dict_spec.lyr) ·
[Suite of streams](stream_spec.lyr) ·
[Suite of the written frames](write_spec.lyr) ·
[Standard library](../README.md)

`env.std.zstd` reads and writes the frames of [RFC 8878](https://www.rfc-editor.org/rfc/rfc8878),
which a `.zst` file has and a server sends for `Content-Encoding: zstd`. For DEFLATE, zlib
and gzip see [compress](../compress/README.md).

```text
$ cat page.lyr
// The program of the page: a text as a frame of Zstandard, what zstd.into reads in it,
// and in a part of it.
let env.core.(
  array.(slice, vec),
  effect.(attempt, fail, log),
  failure.(oom),
  io.(println),
  mem.(alloc, arena, mut),
  result.(err, ok),
  text.(bytes, str, string),
)
let env.std.(encoding.hex, encoding.hex.(lower), zstd, zstd.(flaw))

let main :=
  | () -> (
    let room  := arena 1000;
    let frame := mut (vec.empty_in room ());
    zstd.write frame (bytes "a rose is a rose is a rose");
    println (hex.encode lower (vec.view frame));
    tell (vec.view frame);
    tell (bytes "\x28\xb5\x2f\xfd\x24\x1a\x85");
    tell (bytes "a rose")
  )

let tell : bytes -> () / alloc, fail oom, log :=
  | packed -> (
    let room := arena 1000;
    let xs   := mut (vec.empty_in room ());
    match with (attempt flaw) (zstd.into 1000 xs packed) with
      | ok ()   -> println (text_of (vec.view xs))
      | err why -> println "${zstd.explain why}"
  )

let text_of : bytes -> string / alloc, fail oom :=
  | data -> match str.from_utf8 data with
    | ok text -> "${text}"
    | err at  -> "no text from byte ${at} on"
$ lyr exec page.lyr
28b52ffd241a850000506120726f7365206973200100450a12ea67ab79
a rose is a rose is a rose
the packed bytes end too early
the packed bytes are damaged
value ()
```

| Name | Type | Meaning |
| --- | --- | --- |
| `into limit xs packed` | `() / alloc, fail oom, fail flaw, state r` | Puts what all frames of a file stand for behind the bytes of the vec `xs`, one after another |
| `frame limit xs start data` | `u32 / alloc, fail oom, fail flaw, state r` | The same for one frame that starts at a byte of the data. The answer is the index of the byte behind it |
| `dict_of bytes` | `dict / fail flaw` | A [dictionary](#dictionaries), which borrows the bytes |
| `into_with dict limit xs packed` | as `into` | The same as `into` for frames that may need the dictionary |
| `frame_with dict limit xs start data` | as `frame` | The same as `frame` with a dictionary |
| `write xs data` | `() / alloc, fail oom, state r` | Puts [one frame](#writing) with `data` behind the bytes of the vec `xs` |
| `write_level level xs data` | as `write` | The same as `write` with more time for a [smaller frame](#levels) |
| `write_with dict xs data` | as `write` | The same as `write` for a reader that has the dictionary |
| `explain flaw` | `str` | A few words for what is wrong |

## Reading

Nobody has to trust packed bytes. Whatever they are, unpacking ends, and it never stops
the program. It fails with one of these, and `xs` then has what it had before:

| Flaw | When |
| --- | --- |
| `cut` | The bytes end too early. Every shorter part of a good frame gives this, and so does a file of no bytes |
| `damaged at` | The head, the block, the section of a block or the sum from this byte on cannot stand there |
| `too_large` | The data is larger than the limit |
| `dictionary id` | The frame needs the dictionary with this number, and the program gave none or another one |

- The limit is the most bytes that the program is ready to take. If the head says that the
  data is larger, the reader fails before it unpacks a block.
- It reads each kind of block, of literals and of tables, and checks the sum of a frame
  that has one.
- A frame of a kind to skip gives no bytes. `frame` steps over it as well.
- The window can have any size, since the unpacked bytes themselves are the window. A
  program that wants to refuse a large one sets the limit. A copy from beyond the window
  is read as long as the data has the bytes. zstd does the same where it still has them.
- `into` takes bytes behind the last frame that are no frame as damage.
- The literals of a block wait in a vec of their own, which takes up to 131,072 bytes from
  `alloc`. The tables are on the stack.

In the [comparison](#how-it-is-tested) with zstd 1.6.0 the reader was stricter in one place.
The codes of a stream have to end at its first bit, as RFC 8878 says. zstd takes some damaged
streams that miss it by a few bits. The sum of a frame, if it has one, shows such damage.

## Dictionaries

A dictionary is bytes that both sides have before the frame. It pays for small data that
look alike, such as answers of one server.

- A file from `zstd --train` starts with `37 a4 30 ec` and a four-byte identifier.
  Once both are present, `dict_of` requires a code, tables and distances for the first
  block. If the header ends just after the identifier, it fails with `damaged 8`.
- A shorter prefix or other initial bytes give a raw dictionary without a number.
- A dictionary and a streaming frame both keep an `identifier` in their `id` field.
  Use `zstd.dictionary_number known.id` to get `some n` for a named dictionary or
  `none` for raw content or an identifier of zero. Pass `zstd.unnamed` to
  `frames.head` when reading without a dictionary.
- `into_with` gives each frame of a file the dictionary anew. A frame that names no
  dictionary may use it all the same, and one that names another gives `dictionary id`.
- `write_with` starts copies in the dictionary, uses its code, tables and distances where
  that saves bytes, and puts its number into the head. While it runs, the dictionary and
  the data stand together in a vec from `alloc`.
- A copy reaches the bytes behind the head, as RFC 8878 says. zstd also reads damaged
  frames whose copies reach the head itself.

## Streams

`env.std.zstd.stream` reads frames whose bytes come in parts, as from a file or a socket.
It unpacks one block at a time and keeps only the window.

| Name | Type | Meaning |
| --- | --- | --- |
| `open most` | `reader / alloc, fail oom` | A reader for frames with a window of at most so many bytes |
| `open_with dict most` | as `open` | The same for frames that may need a [dictionary](#dictionaries), which the reader copies |
| `add part r` | `() / alloc, fail oom, state r` | Gives the reader the next packed bytes |
| `next r` | `bool / alloc, fail oom, fail flaw, state` | Unpacks the next block that has bytes. It is `false` if that needs more packed bytes |
| `fresh r` | `bytes` | The bytes of that block, until `next` runs again |
| `finish r` | `() / fail flaw` | Says that no more bytes come. It fails with `cut` within a frame and if there was none |

```lyren full
let env.core.(
  array.(slice, vec),
  bool.(false, true),
  effect.(diverge, fail, state),
  failure.(oom),
  mem.(alloc, mut, ref),
  num.(u8, u32, u64),
  result.(err, ok),
)

let env.std.(
  fs,
  fs.(handle),
  zstd.(flaw),
  zstd.stream,
  zstd.stream.(reader),
)

// How many bytes the frames of an open file stand for.
let size :
  ref handle -> mut (vec u8) -> mut reader -> u64 ->
    u64 / alloc, diverge, fail oom, fail flaw, fs.read, state :=
  | file part r so_far -> (
    vec.truncate 0 part;
    match fs.read_from file 65536 part with
      | err _ -> so_far
      | ok 0  -> (
        stream.finish r;
        so_far
      )
      | ok _  -> (
        stream.add (vec.view part) r;
        let more := blocks r so_far;
        size file part r more
      )
  )

let blocks : mut reader -> u64 -> u64 / alloc, diverge, fail oom, fail flaw, state :=
  | r so_far -> match stream.next r with
    | false -> so_far
    | true  -> blocks r (so_far + u64 (slice.len (stream.fresh r)))
```

- A frame whose window is larger than `most` fails with `too_large`. zstd takes 128 MiB
  unless told otherwise. No reader takes more than 2 GiB.
- The reader holds up to one and a half windows, or a window and 128 KiB if that is more,
  one block, and the packed bytes that wait. A program that calls `next` until it is
  `false` after each `add` leaves less than one block waiting.
- The data of a block comes before the sum of the frame is read. Only `finish` says that
  all of it was right.
- The place in `damaged` counts from the first byte that the reader got, modulo 2^32.
- After a flaw each `next` and `finish` gives the same flaw.
- A copy from beyond the window fails once the reader dropped those bytes. `into` has
  all bytes and reads it.
- The type of `next` has `state` without a region, so a function that calls it has `state`
  in its type as well. With a named region the program would pass the limits of `--memory`.

## Writing

- The frame has the size of the data and its sum. Up to 8 MiB the window is the data. For
  more the head names a window of 8 MiB, and no copy reaches farther back.
- Five bytes or more that stood before in the window become a copy. The writer remembers
  one earlier place for each of 16,384 groups of six bytes, the last one. That takes
  65,536 bytes of the stack, or 4,096 if the data has no more than 4,096 bytes.
- It tries the distance of the last copy first, and names one of the last three distances
  by its number. Where it finds nothing for long, it looks at fewer places.
- For the literals of a block it asks `alloc` for as many bytes as the block has.
- The [literals](coded.lyr) get Huffman codes of 11 bits at most, made for each block. They
  stay as they are if there are fewer than 32 or if codes save nothing.
- The three tables of the [sequences](steps.lyr) are chosen for each block: the one that the
  format fixes, one [that fits the block](fitted.lyr) if it saves more than its shares cost,
  a single code, or the one of the block before. The code of the literals may stay as well.
- A block that has its bytes as they are ends that. The tables that the writer tried for it
  are not the ones that a reader has, so the next block brings its own.
- A block that would not get smaller has its bytes as they are, so 131,072 bytes grow by
  three at most, and the head and the sum take 14 or fewer.

| Data | Bytes | This writer | zstd 1.6.0, level 1 |
| --- | --- | --- | --- |
| Random words | 300,000 | 74,529 | 69,159 |
| A page in Japanese | 10,050 | 4,582 | 4,383 |
| `/bin/ls` of macOS | 154,208 | 31,272 | 30,883 |

`write` takes the first copy that it finds, and does not look for a longer one.

### Levels

`write_level` takes a level as libzstd does: 1 is what `write` does, and 9 takes the
longest. 0 is 1, and a number above 9 is 9. The frames differ in the copies alone, so each
reader takes them.

- From level 2 on each place has a link to the one before it with the same five bytes
  ([chains.lyr](chains.lyr)). The writer looks at 4 places of such a chain at level 2 and at
  twice as many for each level more, up to 512, and takes the copy that saves most bits.
  [A search](../../../tests/stdlib/zstd/copy.lyr) with `chains.next` gives a pair.
  The first part is `some (start, length, source)` or `none`. The second is the first
  place yet to enter a chain, even when the search found no copy.
- From level 3 on it waits one place, and from level 6 on two, if the copy there is better.
- The tables take four bytes for each byte of the data, up to 32 MiB, and up to 256 KiB more.
  They come from `alloc`, so an arena without that room fails with `oom`.
- For little data a higher level may cost a few bytes, since it stops at nothing but the
  copies.

| Level | Sources, 4,055,010 bytes | Seconds | zstd 1.5.7 | Words, 4,000,000 bytes | zstd 1.5.7 |
| --- | --- | --- | --- | --- | --- |
| 1 | 1,095,876 | 0.03 | 1,090,443 | 1,570,475 | 1,639,904 |
| 2 | 947,606 | 0.06 | 1,058,772 | 1,443,471 | 1,460,261 |
| 3 | 873,503 | 0.10 | 987,515 | 1,435,758 | 1,459,680 |
| 5 | 819,062 | 0.25 | 910,785 | 1,439,771 | 1,461,115 |
| 7 | 784,692 | 0.65 | 850,121 | 1,437,089 | 1,455,422 |
| 9 | 766,029 | 1.67 | 833,410 | 1,436,327 | 1,435,311 |

The seconds are those of a program that reads the file, writes the frame and unpacks it
again, on an Apple M3 Pro. For sources of the same size libzstd
took a half to a third of this time. These
sources are parts of the checker of this repository, and not those of [Speed](#speed).

## How it works

A block has two sections. The first has the literals, the bytes that no copy gives, mostly
in [Huffman codes](huffman.lyr). The second has [sequences](sequences.lyr): how many
literals come next, and how long and how far back the copy behind them is. These numbers
stand in the bits as states of three [tables](fse.lyr). Both are read from their end.

The table readers `fse.read` and `huffman.read` return `some n` for a complete
header of `n` bytes. They leave the following bytes for the stream. A truncated
or invalid header gives `none`. See the [header examples](../../../tests/stdlib/zstd/tables.lyr).

Use `huffman.empty ()` to start a table. In place of reading its old `log` field,
call `huffman.depth`. It gives `some n` for a table indexed by `n` bits and `none`
before a code has been read. In that case `huffman.stream` and `huffman.streams`
return `false` and leave the output untouched. An [end marker alone](../../../tests/stdlib/zstd/unset.lyr)
cannot supply a symbol. The writer keeps its own table private. Use `coded.given`
with the reader's table to prepare it.

Each step takes a byte, a symbol or a sequence, so a number that is known before bounds the
steps, and the type of `into` has no `diverge`.

The bytes of a block go into the vec [eight at a time](moves.lyr). The vec may be longer
than its data for that moment, but only within its capacity, so this takes no storage.

## Speed

Megabytes of unpacked data in a second, on one core of an Apple M3 Pro. Each number is the
median of ten measurements, with the programs in turn. The first table is about frames of
zstd at level 3 with a sum.

| Read | Lyren | libzstd, C | Node.js | klauspost, Go | Go `internal/zstd` | ruzstd, Rust | Zig `std` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Lyren sources, 4,055,010 bytes | 796 | 1,520 | 1,219 | 1,495 | 312 | 541 | 142 |
| A program of macOS, 5,634,880 bytes | 602 | 1,171 | 1,027 | 1,149 | 235 | 265 | 26 |
| Random words, 4,000,000 bytes | 799 | 1,548 | 1,360 | 1,604 | 372 | 832 | 232 |
| A page in Japanese, 10,050 bytes | 527 | 1,059 | 786 | 1,007 | 311 | 388 | 52 |
| A part of a source, 1,000 bytes | 199 | 495 | 201 | 409 | 164 | 211 | 29 |

For writing, the size of the frame stands behind the speed. libzstd and Node.js have level 1
and the others their fastest one. Go `internal/zstd` and Zig `std` only read.

| Write | Lyren | libzstd, C | Node.js | klauspost, Go | ruzstd, Rust |
| --- | --- | --- | --- | --- | --- |
| Lyren sources | 222 (1,148,334) | 549 (1,152,949) | 495 (1,152,952) | 349 (1,165,618) | 121 (1,581,105) |
| A program of macOS | 176 (3,353,648) | 625 (3,415,414) | 507 (3,420,931) | 361 (3,331,176) | 94 (3,942,550) |
| Random words | 259 (988,491) | 600 (914,466) | 574 (914,466) | 401 (994,209) | 147 (1,593,323) |
| A page in Japanese | 170 (4,582) | 505 (4,383) | 374 (4,383) | 414 (4,639) | 147 (4,818) |
| A part of a source | 86 (624) | 262 (608) | 126 (608) | 218 (607) | 59 (865) |

- The versions are libzstd 1.6.0, Node.js 24.24.0 with the same libzstd, klauspost/compress
  1.20.3, Go 1.27.3, ruzstd 0.9.1 and Zig 0.17.1.
- ruzstd and Zig `std` took a frame with a wrong sum here. The others refuse it.
- Node.js makes a new buffer for each call, which counts most for small data.
- The tables are from before the dictionaries. The room for their tables makes 1,000 bytes
  take about 3 percent longer to read and 7 to write. For megabytes nothing changed.

Both have become faster since these tables. Megabytes of unpacked data in a second on
an Apple M2 Max, which had other work to do as well, before and after the changes. First the
reader, the best of five runs:

| Read | Before | After |
| --- | --- | --- |
| Lyren sources, 4,055,010 bytes | 634 | 724 |
| A program of macOS, 1,357,312 bytes | 409 | 466 |
| A text in Japanese, 6,378 bytes | 273 | 330 |
| A part of a source, 1,000 bytes | 140 | 208 |
| 1,000 bytes that repeat one | 306 | 833 |
| 1,000 random bytes, which zstd leaves as they are | 588 | 1500 |

For short frames it was work before the first byte. The tables that the format fixes stand
in [codes.lyr](codes.lyr) as numbers and are not made for each block. Frames without a
dictionary share one state with 10 KB of tables, which used to be made for each of them
and copied several times. For long ones the two loops over the sequences have fewer
operations.

The writer at level 1 beside libzstd 1.5.7, in the same loop and in turn, the best of nine
runs. Since the clock of this machine changes, the cycles for a byte stand there as well.
The frames did not change.

| Write | Before | After | libzstd | Cycles before | After | libzstd |
| --- | --- | --- | --- | --- | --- | --- |
| Lyren sources | 216 | 247 (737,833) | 461 (728,965) | 11.2 | 9.8 | 5.2 |
| A program of macOS | 124 | 165 (731,628) | 402 (747,294) | 19.4 | 14.6 | 6.1 |
| A text in Japanese | 87 | 110 (3,218) | 286 (3,326) | 27.4 | 21.8 | 8.4 |
| A part of a source | 54 | 63 (511) | 169 (518) | 44.4 | 38.5 | 14.2 |

The same loop gave libzstd 1,200, 753 and 545 megabytes for reading the first three, so the
reader takes 1.6 to 1.7 times as many cycles.

In the search, the next place hung on the bytes of the one before, even where no step was to
be longer. Now a branch tells that, and the processor begins with the next place at once. In
the sources most of the time goes into the copies, one for 19 bytes, and there into branches
that nobody can guess. In 1,000 bytes more than half goes into the codes and the tables of
the two sections.

`stream` with parts of 64 KiB took 4 percent longer than `into` for the sources, 8 for the
program and 20 for the 1,000 bytes, where each frame had a new reader. It unpacked a file
of 48,000,000 bytes with a window of 1 MiB in 4 MB of memory, and `into` took 93.

The loops that take most of the time call nothing, so what they need stays in registers.
Reading goes in turns of 64 sequences: [one loop](sequences.lyr) takes their numbers from
the bits, and the next one puts their bytes. Longer or unusual sequences leave these loops
for slower ones that check each thing. There are no lanes of `simd` yet.

## How it is tested

The [suite](spec.lyr) has frames of zstd 1.6.0 and some made by hand, for each kind of
literals and tables and for each flaw. It takes every shorter part of seven files and changes
every bit of six, one at a time. Node.js, whose `zlib` has zstd 1.6.0, gave the answers.
The [suite of the written frames](write_spec.lyr) reads each frame again, and has the bytes
of the short ones and the size and the sum of the long ones. zstd unpacked the same frames
to the same data.

`lyr test --mutate` stops at a limit of the evaluator here. Of 42 changes of the fast loops
and of the search for copies, each tried alone and as a native program, the suites show 41.
The other one lets the writer copy from beyond the window of 8 MiB, which needs more data
than a suite should have.

Beside the suites, zstd and this module read and wrote the same data for six kinds of bytes
with up to 700,000 of them: 1,818 frames of zstd at levels from -5 to 22 and 174 frames of
this writer, without a difference. So did 11,770 more frames of this writer, for literals
of each number of different bytes, sizes around the limits of the format and copies of many
lengths and distances.
120,000 frames of zstd, cut or changed, stopped no program. Where both read one,
the data was the same. This module read one that zstd refuses: a changed window size put a
copy beyond the window, but not beyond the data.

At levels 0 to 10 this writer made 3,000 more frames of eight kinds of data with up to
300,000 bytes, and zstd 1.5.7 unpacked each of them to the same bytes.

For dictionaries, zstd 1.5.7 wrote 1,200 frames at levels from -5 to 22, with 16
dictionaries from 1 byte to 400,000. This module read all of them. Of 24,000 changed frames
both read 4,502, to the same data. Of 30,000 changed dictionaries both took the same ones,
with the same data. zstd unpacked 6,000 frames that this writer made with these dictionaries
or without one, and all were right. For data below 1,000 bytes and a trained dictionary
they were as large as those of level 1, within a hundredth in sum.

For [streams](#streams), the reader got 4,000 frames of zstd in parts of 1 byte to 16,383
and gave the same data. So it did for 80,000 changed frames that `into` reads, but for those
whose head names a window above 128 MiB, and for frames of up to 1,500,000 bytes with
windows from 1 KiB to 1 MiB, with dictionaries and without.

The [transcript](../../../tests/stdlib/zstd/transcript.txt) runs the program of this page with
the evaluator and as a native program.
