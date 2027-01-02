# Lines and words of a file

[Standard library modules](modules.md)

`env.std.text.scan` gives the lines of a file, a connection or the standard input one after
another, as `bufio.Scanner` of Go and `BufRead` of Rust do. All lines of a file take the
memory of the longest one, and no line is copied out of it.

```text
$ cat errors.lyr
let env.std.(fs, host.(argument, io_error, reason), text, text.scan)

let desk := arena 1000000

let main : () -> () / alloc, fail oom, fs.read, io, log, state, diverge :=
  | () -> match argument 0 with
    | none -> log "errors FILE"
    | some path -> match fs.open path shown with
      | ok lines  -> log "${lines} lines"
      | err cause -> log "${path}: ${reason cause}"

// Show the lines with an error and give the number of all lines.
let shown :
  ref fs.handle ->
    result u32 io_error / alloc, fail oom, fs.read, log, state, diverge :=
  | file -> (
    let s := mut (scan.empty_in desk ());
    scan.lines step 0 (fs.read_from file) s
  )

let step : u32 -> str -> u32 / log :=
  | n line -> (
    let _ := match text.has "error" line with
      | true  -> log "${n + 1}: ${line}"
      | false -> ();
    n + 1
  )
$ lyr build errors.lyr --out errors
$ ./errors day.log
2: error: no paper
4: error: no ink
4 lines
value ()
$ ./errors night.log
night.log: there is no such file
value ()
```

A `scanner` holds what has come and nobody has taken yet. Each function takes another one,
`more`, that puts the next bytes behind those of a vec:

| `more` | Where the bytes come from |
| --- | --- |
| `fs.read_from file` | A file that [`fs.open`](fs/README.md#a-file-piece-by-piece) lends to a function |
| `read_input_into` of [`env.std.host`](host.md) | The standard input |
| `tcp.read_into stream` | A [connection](tcp.md) |
| A function of the program | Anything else, such as the parts of a text in a [test](#how-it-is-tested) |

| Function | Answer |
| --- | --- |
| `empty_in r ()` | A scanner that holds nothing. Its bytes lie in the memory of the provider `r` |
| `line more s` | `ok (some text)` for the next body under `text.lines`, `ok none` at the end. A last line needs no `\n` |
| `word more s` | The next word. The [blanks](text.md) between words are those of `text.words`, so an end of a line is one |
| `until mark more s` | The bytes in front of the next byte `mark`, as `bytes` and not looked at any further |
| `lines step made more s` | Gives each line to `step` with what it has made of those before, as [`text.lines`](text.md) does with a text |

`line` removes one CR immediately before LF and
[keeps a final lone CR](../.x/spec/49-unicode.md#a-reader-that-reuses-storage).
`until 10` retains CR in either case. A zero-byte
read finishes the current suffix. If more bytes arrive on a later call
they begin a new record.

A word read skips leading ASCII blanks and consumes one blank after
the word if present. Thus after `word` on `"a\r\nb"`, `line` sees the LF
and returns an empty body. A malformed word consumes the same range.
A read failure preserves a partial word. See the
[reader rules](../.x/spec/49-unicode.md#counting-and-reading-fields).

This program adds up the numbers it reads.

```lyren
let env.core.(
  effect.(diverge, fail, state),
  failure.(oom),
  mem.(alloc, mut),
  num.(u64),
  option.(none, some),
  result.(err, ok, result),
)
let env.std.(host.(io_error, read_input_into), parse, text.scan)

let total :
  u64 -> mut scan.scanner ->
    result u64 io_error / alloc, fail oom, io, state, diverge :=
  | sum s -> match scan.word read_input_into s with
    | ok none -> ok sum
    | ok (some word) -> (
      let more := match parse.natural 1000000000 word with
        | ok n  -> n
        | err _ -> 0;
      total (sum + more) s
    )
    | err cause -> err cause
```

- **A line is a loan.** It lies in the scanner, so a program has to be done with it before
  it asks for the next one. The checker refuses the other order, see
  [keeps.lyr](../../tests/stdlib/scan/keeps.lyr). What has to stay goes to a
  [text of its own](builder.md).
- **Bytes that are no text.** `line` and `word` answer `err no_text` for them, and the next
  call goes on behind them. `until 10` gives such a line as bytes.
- **An error of `more`.** It is the answer, and what came before stays in the scanner. The
  next call reads on from there.
- **The end.** Each call at the end asks `more` once again. So a program that waits and
  asks later gets what another one has written behind the file since then.
- **Two files.** Switching files without a zero-byte read may join an unfinished
  line to the first line of the second file. Use a separate scanner for each file.
- **Memory.** A read asks for the room of 65,536 bytes behind what is left of the last
  line. With short lines the provider needs 196,608 bytes, since the vec grows once and
  has both buffers meanwhile. With a long one it needs less than three times its length
  and 65,536 bytes. If the provider refuses, the call fails with `oom`. No other limit
  holds for a line, where a `Scanner` of Go stops at 64 KiB unless it is told more.

## How it is tested

[laws.lyr](../../tests/stdlib/scan/laws.lyr) takes all 1,365 texts of up to five letters
from `a`, a space, `\r` and `\n` in pieces of one, two and three bytes, and compares the
lines and words with those of the whole text. [Chapter 46](../.x/spec/46-library-laws.md#lines-of-what-comes-in-pieces)
has these laws. [files.lyr](../../tests/stdlib/scan/files.lyr) reads files, also lines
longer than a read, and [steps.lyr](../../tests/stdlib/scan/steps.lyr) shows on a
[recorded run](../interpret/record.md) what is asked of the system and in which order.
In [disk.lyr](../../tests/stdlib/scan/disk.lyr) a handler answers in the place of the file
system, so a test of a program needs no file. The
[transcript](../../tests/stdlib/scan/transcript.txt) has the answers.

## What it costs

When a line starts partway through the buffer and needs another read, the scanner moves
its unfinished part to the front once. Further reads append there without moving that
prefix again. [fragments.lyr](../../tests/stdlib/scan/fragments.lyr) finishes a line
one byte at a time within the evaluator's limit on values.

A program that counts the lines of 84 MB takes 107 ms, one in Go 91 and one in Rust 105.
[A new pass](../../coda/graph/reduction.md#a-byte-that-a-loop-looks-for) of Coda looks
for the end of a line at eight bytes at once. Words are shorter than that, and each of them
goes through some calls: 418 ms for 16 million, where Go takes 261 and Rust 201. The
[report](../../.x/bench/performance.md#a-file-by-lines--2026-12-27) has more.
