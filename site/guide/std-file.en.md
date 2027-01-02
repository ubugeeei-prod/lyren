# Arguments and files

This page reads the arguments of a program, keeps a shopping list in a file and counts the lines of several files.

## Read an argument {#argument}

Save this as `greet.lyr`.

```lyren
let env.core.option.(none, some)
let env.std.(host.(argument), io.(println))

let main :=
  | () -> match argument 0 with
    | some name -> println "Hello, ${name}"
    | none      -> println "Who are you?"
```

In the full dialect, `lyr run` builds a native program and passes it everything after `--`. The reference evaluator cannot read live arguments or files.

```sh
lyr run greet.lyr -- Ada
```

```text
Hello, Ada
value ()
```

`argument 0` is the first one. There may be none, so the answer is an [option](/learn/std-option/).

## Keep a list in a file {#file}

This program adds an item to a shopping list, shows the list or clears it. Save the program as `shop.lyr` in a new directory. Run it there so it starts with no `shop.txt`.

```lyren full
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
  option.(none, some),
  result.(err, ok, result),
  text.(str, string),
)
let env.std.(fs, host.(argument, io_error, missing, reason), io.(println), text)

let main :=
  | () -> match (argument 0, argument 1, argument 2) with
    | (none, none, none)            -> show ()
    | (some "add", some item, none) -> add item
    | (some "clear", none, none)    -> clear ()
    | _                             -> println "shop [add ITEM | clear]"

let show : () -> () / fs.read, log, alloc, fail oom :=
  | () -> match fs.read_to_string "shop.txt" with
    | ok items    ->
      let count := text.lines numbered 0 (string.view items)
      println "${count} to buy"
    | err missing -> println "nothing to buy"
    | err cause   -> println (reason cause)

let numbered : u32 -> str -> u32 / log, alloc, fail oom :=
  | before item ->
    println "${before + 1}. ${item}"
    before + 1

let add : ref string -> () / fs.write, log, alloc, fail oom :=
  | item when str.len (string.view item) = 0   -> println "give one nonempty line"
  | item when text.has "\n" (string.view item) -> println "give one nonempty line"
  | item when text.has "\r" (string.view item) -> println "give one nonempty line"
  | item -> fs.append_text "shop.txt" "${item}\n" |> told

let clear : () -> () / fs.write, log, alloc, fail oom :=
  | () -> fs.remove_file "shop.txt" |> told

let told : result () io_error -> () / log, alloc, fail oom :=
  | ok _      -> println "done"
  | err cause -> println (reason cause)
```

```sh
lyr run shop.lyr -- add milk
```

```text
done
value ()
```

```sh
lyr run shop.lyr -- add bread
```

```text
done
value ()
```

```sh
lyr run shop.lyr
```

```text
1. milk
2. bread
2 to buy
value ()
```

Each arm of the `match` accepts one command. The third argument must be absent.
Try `lyr run shop.lyr -- add green tea`. It prints the usage line and leaves
the list alone. Quote `"green tea"` to add one item containing a space.
Each item occupies one line, so `add` refuses empty text, CR and LF.
`fs.append_text` creates the file on the first successful addition.

Each step with a file gives a result. `missing` is not a failure here, as nobody has written a list yet. For any other cause, `reason` gives a text to print.

The type of a function says what it does to the disk: `show` has `fs.read` and cannot write.

## Replay the file operations in memory {#replay}

Open [Shopping list](/playground/?example=full/shopping) and run it.
After the two additions you see the list. After `clear` you see
`nothing to buy`. Replace `"bread"` with `""` and run it again. The second
addition now prints `give one nonempty line`. Only milk remains on the list.

Find `shop` near the end. It has the same body as `main` above. Two
[handlers](/learn/effects/) supply its inputs. The first, `arguments`,
answers each argument request from a list. The other, `disk`, represents
`shop.txt` as an option. A missing file is `none`, and `some` holds the
contents. Each command issues at most one file request. The handler returns
the contents for the next command, keeping them unchanged after a read or
a refused command. Reloading the example starts a fresh list.

## Read several files {#many}

Save this as `lines.lyr` in the same directory. Give `mon.txt` three lines and `tue.txt` two, each ending in a newline. Do not create `wed.txt`.

```lyren full
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
  result.(err, ok),
  text.(str, string),
)
let env.std.(
  fs,
  host.(arguments, exit, failure, reason, success, warn),
  io.(println),
  list, text,
)

let main :=
  | () -> arguments () |> list.look counted success

let counted : exit -> ref string -> exit / fs.read, io, log, alloc, fail oom :=
  | status path -> match fs.read_to_string path with
    | ok all    ->
      let n := text.lines another 0 (string.view all)
      match n with
        | 1 -> println "${path} has 1 line"
        | _ -> println "${path} has ${n} lines"
      status
    | err cause ->
      warn "${path}: ${reason cause}"
      failure 1

let another : u32 -> str -> u32 :=
  | n _ -> n + 1
```

```sh
lyr run lines.lyr -- mon.txt tue.txt wed.txt
```

```text
mon.txt has 3 lines
tue.txt has 2 lines
wed.txt: there is no such file
```

`arguments ()` gives a [list](/learn/std-list/), and `list.look` carries the status from file to file. A `main` that returns `failure 1` exits with status 1, so a script notices that a file was missing. `warn` writes to the error stream and keeps the output clean.

[Replay the file reads](/playground/?example=full/line_count). Here `wed.txt` comes second. Its warning appears between two successful counts. The last read succeeds, but it carries the earlier failure through to `status 1`. The replay labels warnings and prints the status in the Playground.

Look at the text of `tue.txt` in `read`. The second line has no final newline. `text.lines` still visits it. Add a newline at the end and the count stays at two. Add another and the empty third line counts too. An empty file has zero lines.

## Preview a change before writing {#preview}

These three programs keep the file names and contents in strings. You can
change the inputs and inspect the proposed changes without touching a file.

1. Open [Filter file names](/playground/?example=full/ignored). Replace
   `rules` with `"*.o\n!keep.o\n"`. Both rules match `keep.o`, and the last
   one keeps it. Swap the lines to hide it again. Try `"*.o\n!src/*.o\n"`.
   The slash makes the second rule match the whole path, so `src/util.o`
   comes back.
2. In [Rename photos](/playground/?example=full/photos), change the first
   name to `旅//29.2.2000 木.jpg`. Only the date changes, giving
   `旅//2000-02-29 木.jpg`. Try `29.2.1900.jpg`. The digits still match the
   pattern, but the calendar rejects the day. A fifth year digit as in
   `29.2.20000.jpg` skips the name entirely.
3. In [Preview a setting](/playground/?example=full/setting), set `file`
   to `"port = 80\nport = 81\n"`. Only the first line changes. Apply the
   suggested edit by replacing 80 with 8080 in that line. Run again.
   An empty diff means the first match already has the requested value.
   With just `"report = 80\n"`, the program adds a new line for `port`.

## Functions for files {#files}

| Name | Type | What it does |
| --- | --- | --- |
| `fs.read_to_string` | `ref string -> result string io_error / fs.read` | Reads a whole file as a text |
| `fs.write_text` | `ref string -> ref string -> result () io_error / fs.write` | Writes a text as the whole file |
| `fs.append_text` | `ref string -> ref string -> result () io_error / fs.write` | Puts a text at the end of a file |
| `fs.exists` | `ref string -> bool / fs.read` | Whether something exists at that path |
| `fs.metadata` | `ref string -> result facts io_error / fs.read` | Its kind, its size and its last change |
| `fs.copy` | `ref string -> ref string -> result () io_error / fs.read, fs.write` | Copies a file |
| `fs.rename` | `ref string -> ref string -> result () io_error / fs.write` | Moves it or gives it another name |
| `fs.remove_file` | `ref string -> result () io_error / fs.write` | Removes a file |
| `fs.create_dir_all` | `ref string -> result () io_error / fs.read, fs.write, alloc, fail oom` | Makes a folder and those above it |
| `fs.read_dir` | `ref string -> result listing io_error / fs.read` | What is in a folder, for `fs.entries` |
| `path.join` | `str -> str -> string / alloc, fail oom` | Appends a name to a folder path |
| `path.name` | `str -> str` | The last part of a path |

An `io_error` says why something did not work, such as `missing`, `denied` or `full`.

## Functions for the program {#program}

| Name | Type | What it does |
| --- | --- | --- |
| `host.arguments` | `() -> list string / alloc, fail oom, io` | All arguments as a list |
| `host.variable` | `ref string -> result (option string) io_error / process` | An environment variable |
| `host.warn` | `ref string -> () / io, alloc, fail oom` | Writes a line to the error stream |
| `host.reason` | `io_error -> string / alloc, fail oom` | What went wrong, in words |

`env.std.flags` reads options such as `--seed 4`. A file that is too large for memory can be read line by line with [`env.std.text.scan`](https://github.com/lyren-lang/lyren/blob/main/lyren/std/scan.md).

:::sources
[env.std.fs](https://github.com/lyren-lang/lyren/blob/main/lyren/std/fs/README.md) · [env.std.fs.path](https://github.com/lyren-lang/lyren/blob/main/lyren/std/fs/path.md) · [env.std.host](https://github.com/lyren-lang/lyren/blob/main/lyren/std/host.md) · [env.std.process](https://github.com/lyren-lang/lyren/blob/main/lyren/std/process.md)
:::
