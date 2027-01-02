# Standard library map

Start with the task and the kind of failure the caller needs to handle. This map connects full-dialect imports to their definitions and to programs that exercise them in the evaluator or as native code.

## Find an env.std module {#imports}

The [standard library index](https://github.com/lyren-lang/lyren/blob/main/lyren/std/modules.md) pairs files with import paths. Check the `env.module` declaration at the end of a file and the `{pub}` bindings for the names it exports. `let env.std.parse` brings in the module for calls such as `parse.natural`. A selection such as `let env.std.num.arithmetic.(less, plus, times)` makes those names available directly.

The [module resolver](https://github.com/lyren-lang/lyren/blob/main/lyren/build/commands.md) looks for standard modules in the workspace’s `std` member or the library supplied with `lyr`. A missing module and a file in the S0 dialect can both produce N31. Check the dialect before changing the call. Use `lyr check FILE.lyr` to check a file, `lyr run FILE.lyr` for a native run and `lyr run --interpret FILE.lyr` for the reference evaluator. Look for the exact example and its exit status.

## option and result for missing values {#results}

[Options and results](/learn/std-option/) builds a small clock with these two.

Use [option.map](https://github.com/lyren-lang/lyren/blob/main/lyren/std/option.lyr) to transform a present value and `option.and_then` when the next operation can itself return `none`. In [option_effects.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/cli/option_effects.lyr), `some 3` reaches the transformation and the predicate. For `none`, `or_else` calls a fallback that supplies `some 7`. The [log](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt) shows a single fallback call and a total of 10.

When absence needs an explanation, [result.from_option](https://github.com/lyren-lang/lyren/blob/main/lyren/std/result.lyr) takes the cause first. `result.and_then` passes an `err` through and skips the next operation. Use `result.map_err` to change how the caller sees that cause. A function with a `fail` effect can be handled with `with attempt`, as in [failures.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/failures.lyr).

## text and parse for delimited input {#parse}

[ports.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/parse/ports.lyr) checks each field independently. [text.split](https://github.com/lyren-lang/lyren/blob/main/lyren/std/text.lyr) calls the step even for the empty field after the last comma. Here the accumulator is `()` because the step logs its answer.

```lyren full
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc),
  result.(err, ok),
  text.(str),
)
let env.std.(io.(println), parse, text)

let main :=
  | () -> text.split "," told () "80, 8080, 80a, 65536,"

let told : () -> str -> () / log, alloc, fail oom :=
  | _ part -> (
    let port := text.trim part;
    match parse.natural 65535 port with
      | ok n     -> println "listen on ${n}"
      | err what -> println "[${port}] ${parse.message what}"
  )
```

[parse.natural](https://github.com/lyren-lang/lyren/blob/main/lyren/std/parse.lyr) accepts an unsigned decimal through the inclusive upper bound and returns `result u64 problem`. It examines the whole field. The limit 65535 still allows zero. For signed input with two bounds, use `parse.whole`. For another radix, `parse.based` takes the base before the limit.

## Exercise — keep three parse errors distinct {#errors}

Which fields should get different messages? Read the [two runs](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/parse/transcript.txt) after predicting the outcome for each of the five fields.

Trimming leaves 80 and 8080 valid. In `80a`, `stray 2` locates the first invalid byte in the trimmed field. `65536` has only digits but gives `outside too_large`. The empty final field gives `unfinished`. Replacing every error with zero would make all three indistinguishable from a valid input.

## fmt for output and num.arithmetic for sizes {#numbers}

[fmt.grouped](https://github.com/lyren-lang/lyren/blob/main/lyren/std/fmt.lyr) inserts a separator in a string of digits. [sizes.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/fmt/sizes.lyr) groups the digits before `fmt.right 10` pads the column. The [output](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/fmt/transcript.txt) includes `7,340,032`. Keep the original number for calculation. The commas would fail `parse.natural`.

For a size computed in `u32`, [num.arithmetic](https://github.com/lyren-lang/lyren/blob/main/lyren/std/num/arithmetic.lyr) provides operations with `fail overflow`. This excerpt from [bitmap.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/arithmetic/bitmap.lyr) charges four bytes per pixel and 54 for the header.

```lyren
let env.core.(effect.(fail), num.(u32))

let bitmap : u32 -> u32 -> u32 / fail overflow :=
  | width height ->
    width
      |> times height
      |> times 4
      |> plus 54
```

## Exercise — locate the failing size calculation {#overflow}

Compare an image of 40000 by 30000 with one of 640 by 480 in a budget of 1000000 bytes. Which step fails in each case?

The first pixel count fits, but multiplying by four gives 4800000000, above the `u32` maximum. The second image takes 1228854 bytes including the header. Here the failure occurs later, when `all |> less (bitmap width height)` subtracts the size from the budget. The [arithmetic transcript](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/arithmetic/transcript.txt) distinguishes `too large` from `too small` in both execution modes.

## queue, map and hash_map for stored items {#storage}

For arrival order, [queue.push and queue.pop](https://github.com/lyren-lang/lyren/blob/main/lyren/std/queue.lyr) implement a FIFO queue. Match `nobody` or `first (item, rest)` and keep the returned queue. In [tickets.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/queue/tickets.lyr) Mio joins after Ada leaves. The [evaluator](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/queue/transcript.txt) serves Leo before Mio.

For key order, [map.insert](https://github.com/lyren-lang/lyren/blob/main/lyren/std/map.lyr) returns `added next` or `replaced (before, next)`. In [phones.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/map/phones.lyr), Ada’s old number is reported and `map.look` lists the new one in the [native run](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/map/transcript.txt). For in-place counts, [hash_map.update](https://github.com/lyren-lang/lyren/blob/main/lyren/std/hash_map.lyr) takes hash and equality functions. [words.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/hash_maps/words.lyr) counts tea, milk and tea again. [Both runs](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/hash_maps/transcript.txt) finish with two keys and a count of two for tea.

## Spend a byte budget in arrival order {#bitmaps}

Open [Image budget](/playground/?example=full/bitmaps). The program splits
`requests` at each comma and puts the trimmed fields in a queue. When a
request reaches the front, `charge` reads both dimensions and tries each
step of the calculation above. Only a successful subtraction replaces the
balance. In the sample, `30x?` reports a bad height. The next two images
still fit, leaving 52,634 bytes.

Set `budget` to `62` and `requests` to `"1x1, 2x1"`. The first image
uses 58 bytes, so the second cannot fit. Reverse the requests. Now the
first image uses all 62 bytes. Both orders accept one image, but the
remaining space tells you which one the queue served first.

To find the first operation that overflows, try
`"65536x65536, 1073741824x1, 1073741811x1"`. The first pixel count is
one above the largest `u32`. For the second image, the count fits but
four bytes per pixel do not. Only the third reaches the addition of 54
bytes. It fails there, before the program compares the size with the
budget. All three leave the balance alone.

## fs, path and host for files {#files}

Use [path.join](https://github.com/lyren-lang/lyren/blob/main/lyren/std/fs/path.lyr) to compose a name. [fs.read](https://github.com/lyren-lang/lyren/blob/main/lyren/std/fs/fs.lyr) takes a `string` path and returns `result bytes io_error`. `fs.read_to_string` borrows the path and checks UTF-8. Both declare the `fs.read` effect. Writing text requires the `fs.write` effect. [host](https://github.com/lyren-lang/lyren/blob/main/lyren/std/host.lyr) supplies `argument` and `reason` for reading arguments and explaining errors.

[tree.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/fs/tree.lyr) writes a byte of value 255 followed by zero. The write succeeds and reading it as text produces `it is no text` in the [native transcript](https://github.com/lyren-lang/lyren/blob/main/tests/fs/transcript.txt). The [file guide](https://github.com/lyren-lang/lyren/blob/main/lyren/std/fs/README.md) lists Linux x86-64 and macOS arm64 as supported targets for file programs.

Try the steps before a write in the Playground.
[Filter file names](/playground/?example=full/ignored) selects paths,
[Rename photos](/playground/?example=full/photos) checks dates in the final
name, and [Preview a setting](/playground/?example=full/setting) shows a
unified diff of the proposed edit.
