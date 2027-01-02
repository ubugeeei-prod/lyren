# Files and directories

[fs.lyr](fs.lyr) · [path.lyr](path.lyr) · [Paths](path.md) · [Standard library](../README.md)

`env.std.fs` has the functions of `std::fs` in Rust, by the same names. A path is a text,
and [`env.std.fs.path`](path.md) takes it apart. What looks at the file system has the
effect `fs.read` and what changes it `fs.write`, so the type of a function says whether it
can touch a file. An `err` holds an [`io_error`](../host.md) of `env.std.host`.

```text
$ cat backup.lyr
let env.std.fs
let env.std.fs.path
let env.std.host.(argument, exit, failure, io_error, print_error, reason, success)

// Copy a file into the directory kept, which is made if it is missing.
let main : () -> exit / fs.read, fs.write, io :=
  | () -> match argument 0 with
    | none      -> failure 2
    | some file -> match kept file with
      | ok _      -> success
      | err cause -> (
        let _ := print_error "backup: ${file}: ${reason cause}\n";
        failure 1
      )

let kept : ref string -> result () io_error / fs.read, fs.write :=
  | file -> match fs.create_dir_all "kept" with
    | err cause -> err cause
    | ok _      -> fs.copy file ("kept" |> path.join (path.name (string.view file)))
$ n=lyren/std
$ lyr build $n/{text,fs/path,host,fs}.lyr backup.lyr --out backup
$ ./backup notes.txt
$ ./backup absent.txt
backup: absent.txt: there is no such file
```

| Function | Effect | What it does |
| --- | --- | --- |
| `read_into path data` | `fs.read` and those of `vec.append` | Puts all bytes of a file behind those of `data`, a `mut (vec u8)`, and gives their number. If its provider has no room for all of them, it fails with `oom` |
| `read_to_string path` | `fs.read` | The text of a file, or `no_text` if it is no UTF-8 |
| `open path body` | `fs.read` and those of `body` | Opens a file, lends it to `body` and closes it again, see [below](#a-file-piece-by-piece) |
| `read_from file most data` | `fs.read` and those of `vec.append` | Puts the next bytes of an open file, at most `most` or 262,144, behind those of `data`, and gives their number. 0 is the end |
| `map_read path body` | `fs.read`, `unsafe` and those of `body` | Lends all bytes of a file to `body` at once, see [below](#a-file-as-one-view) |
| `write path data`, `write_text path text` | `fs.write` | The bytes or the text become the whole file |
| `append path data`, `append_text path text` | `fs.write` | They go to the end of the file, which is new if there is none |
| `create_new path data`, `create_new_text path text` | `fs.write` | They become a new file, or `taken` if something stands there |
| `copy from to` | both | Copies a regular file or a link target and its permissions. A directory gives `directory`, a pipe or device `failed`. If `to` leads to the same file, by the same path, a link or a hard link, it fails with `failed` and leaves the file as it is, subject to the [limits of WASI](../../build/wasm.md#files) |
| `rename from to` | `fs.write` | Moves a file or a directory on the same disk. A file at `to` is lost |
| `remove_file path` | `fs.write` | Removes a file or a link |
| `create_dir path` | `fs.write` | Makes a directory |
| `create_dir_all path` | both | Makes it and what is missing above it, and is content with one that is there. The system resolves each `..`, after a link as for `create_dir` |
| `remove_dir path` | `fs.write` | Removes an empty directory |
| `remove_dir_all path` | both | Removes a directory and all that is in it. It goes along no link, also if [another program](#another-program-in-the-same-tree) puts one there meanwhile |
| `read_dir path` | `fs.read` | The names in a directory, for `entries` |
| `entries step made found` | that of `step` | Gives the kind and the name of each entry to `step`, one after another |
| [`survey.entries step made path`](#names-with-their-facts) | `fs.read`, `alloc`, `fail oom`, `state`, `diverge` and that of `step` | Gives the name and the `facts` of each entry to `step` |
| [`glob pattern path`](#matching-names) | `fs.read`, `alloc`, `fail oom` | The matching paths below a directory, in text order |
| `metadata path` | `fs.read` | The `facts` of what stands there or where a link leads |
| `symlink_metadata path` | `fs.read` | The `facts` of the link itself |
| `exists`, `is_file`, `is_dir`, `is_symlink` | `fs.read` | A `bool`, which is `false` if the system does not tell |
| `set_permissions mode path` | `fs.write` | What `chmod` does, with 493 for its 755 |
| `hard_link original link` | `fs.write` | A second path for the same file |
| `symlink_to original link` | `fs.write` | A link that keeps the text `original` |
| `read_link path` | `fs.read` | The text that a link keeps |
| `canonicalize path` | `fs.read` | The path from the root without `.`, `..` and links. A circle of links, or more than 40 on the way, is `failed`, and `file/..` or `file/.` is `no_directory` |
| `current_dir ()` | `fs.read` | The directory in which the program runs |

`facts` has the fields `kind`, `size`, `permissions` and `modified`. The kind is `file`,
`directory`, `symlink` or `other`. `modified` holds the seconds since 1970 and the
nanoseconds of the second.

`entries` folds, so it needs no list. This one counts the directories:

```lyren
let env.core.(num.(u32), text.(str))

let folders : fs.listing -> u32 :=
  | found -> fs.entries counted 0 found

let counted : u32 -> fs.file_type -> str -> u32 :=
  | n fs.directory _ -> n + 1
  | n _ _            -> n
```

[tree.lyr](../../../tests/full/fs/tree.lyr) calls all of them on a small tree, and its
[transcript](../../../tests/full/fs/transcript.txt) is the same on Linux and on macOS.
[quiet.lyr](../../../tests/full/fs/quiet.lyr) makes a directory in a function that says
it only reads, which is an effect error. [sources.lyr](../../../tests/full/fs/sources.lyr)
copies from a link, a directory, a pipe and devices.

## Names with their facts

A walk that adds sizes or compares times wants the facts of every entry.
[`env.std.fs.survey`](survey.lyr) reads the names and the facts together:

```lyren
let env.core.(
  effect.(diverge, fail, state),
  failure.(oom),
  mem.(alloc, ref),
  num.(u64),
  result.(err, ok, result),
  text.(str, string),
)
let env.std.(fs, fs.survey, host.(io_error))

let size :
  ref string -> result u64 io_error / alloc, diverge, fail oom, fs.read, state :=
  | path -> survey.entries added 0 path

let added : u64 -> str -> result fs.facts io_error -> u64 :=
  | sum _ (ok known) -> sum + known.size
  | sum _ _          -> sum
```

- The facts are those of `symlink_metadata`, so a link tells of itself. They are an `err` for
  an entry that has gone meanwhile or of which the system does not tell.
- A program that the direct compiler makes for macOS gets the facts of many entries with one call
  of `getattrlistbulk`. Elsewhere there is a call for each entry, as in a loop over
  `read_dir`. So use `survey` wherever a program needs the facts, and `read_dir` where the
  names and kinds are enough.
- macOS tells the facts of a hidden directory where another volume or a firmlink, such as
  `/usr/local`, covers it. `survey` then asks `symlink_metadata` too, so both ways give the same.

A walk over 100 directories with 10,000 files took 37 ms on an M2 Max, and 62 ms with a call for
each entry. That is the best of 15 runs each on a busy machine, and a program in C took as
long with the same calls. [survey.lyr](../../../tests/full/fs/survey.lyr)
compares both ways, and [recorded records](../../../tests/full/fs/records.run) have the rare cases.

## Matching names

`fs.glob "*.lyr" "src"` reads `src` once. If it holds `b.lyr`, `a.lyr`, `notes.txt` and
a directory `lib` with `c.lyr` in it, the answer is `ok` with the two paths `src/a.lyr`
and `src/b.lyr`, in that order. In the same directory `fs.glob "*/*.lyr" "src"`
gives only `src/lib/c.lyr`. To find all three files use `fs.glob "**/*.lyr" "src"`.

- [`text.matches`](../text.md) tests the whole name of each entry. A `*` stands
  for any text, even the empty text. Every other character stands for itself.
- Each `/` starts another name. Only a matching directory can supply it. The search
  takes names from `read_dir`, which leaves out `.` and `..`. An empty part, as in
  `/lib`, `lib//a` or `lib/`, matches no name. Even after `**`, an empty part
  [limits the search](../../../tests/full/fs/empty_parts.run) to the starting
  directory. Errors reading that directory still count. Names that start with a dot
  count too.
- A whole part `**` takes any number of directories, even zero. At the end it takes
  at least one name, so `lib/**` gives everything below `lib` and leaves out `lib`
  itself. The two stars of `a**` stay within one name. These are the rules for
  [paths](../../bootstrap/text/README.md#patterns) in S0. Here `?` and brackets stay literal.
- Each directory path is [read once](../../../tests/full/fs/once.run). For example,
  `**/net/**/a.txt` finds `net/net/a.txt` once even though either `net` can match.
- The last part can match a file, a directory or a link. The search skips links on
  the way down. If the [kind is missing](../../../tests/full/fs/kinds.run), it asks
  `symlink_metadata`. The starting path follows links as `read_dir` does.
- A trailing `/` on each child directory read requires a directory when it opens.
  If a [file takes its place](../../../tests/full/fs/changed.run), the read fails.
  A new link to another directory can still redirect a read between calls.
- Each path is [`path.join`](path.md) of the name and its directory. The result owns
  the strings and sorts them by [`cmp.texts`](../modules.md#orders).
- No matches give `ok` with an empty list. An error reading a directory or looking
  up a kind [ends the search](../../../tests/full/fs/denied.run), even after a match.
  Even a literal name [requires a read](../../../tests/full/fs/unread.lyr).

## A file piece by piece

`open` lends the file to a function and gives what that gives. With
[`env.std.text.scan`](../scan.md) the function reads lines and words, and with `read_from`
bytes:

```lyren
let env.core.(
  array.(vec),
  effect.(diverge, fail, state),
  failure.(oom),
  mem.(alloc, arena, mut, ref),
  num.(u8, u32),
  result.(err, ok, result),
  text.(string),
)
let env.std.(checksum.crc32, fs, host.(io_error), vec)

// The checksum of a file of any size.
let sum_of :
  ref string -> result u32 io_error / alloc, fail oom, fs.read, state, diverge :=
  | path -> fs.open path summed

let summed :
  ref fs.handle -> result u32 io_error / alloc, fail oom, fs.read, state, diverge :=
  | file -> (
    let desk := arena 65536;
    let data := mut (vec.empty_in desk ());
    each_part crc32.start file data
  )

let each_part :
  u32 -> ref fs.handle -> mut (vec u8) ->
    result u32 io_error / alloc, fail oom, fs.read, state, diverge :=
  | sum file data -> match fs.read_from file 65536 data with
    | err cause -> err cause
    | ok 0      -> ok sum
    | ok _ -> (
      let next := crc32.add (vec.view data) sum;
      vec.truncate 0 data;
      each_part next file data
    )
```

The file closes when the function returns, even with an `err`, when it raises
a failure and when its task is cancelled. The [recorded run](../../../tests/full/scan/cleanup.run)
checks that the close precedes the next open. The answer of `close_file` is
discarded. The function has the file on loan, so the checker
[refuses one that gives it back](../../../tests/full/scan/outlives.lyr).
[closed.lyr](../../../tests/full/scan/closed.lyr) opens more files than a process may have
at once.

- **A number is no proof.** `opened 5` stands for whatever file has that number, as with
  a [connection](../tcp.md#what-this-version-does-not-do).
- **A program that starts meanwhile** has the open file too, as one that C starts.

## A file as one view

`map_read` lends the bytes of a whole file to a function, as
[chapter 19](../../.x/spec/19-services.md#read-only-file-views) says. A program that the
direct compiler makes for Linux or macOS gets the pages of the file from the system, without a
copy. On WASI, in the evaluator and in a program of the
[generator](../../generate/program.md) nothing maps files. There the answer for a file with
bytes in it is `ok none`, and the function does not run. Read it with `open` or `read_into` then.

```lyren
let env.core.(
  array.(slice),
  num.(u32),
  option.(option),
  ptr.(unsafe),
  result.(result),
)
let env.std.(fs, host.(io_error))

let size : () -> result (option u32) io_error / fs.read :=
  | () -> with unsafe
    fs.map_read "log" (| data -> slice.len data)
```

| Answer | When |
| --- | --- |
| `ok (some x)` | The function ran once and gave `x`. An empty file gives it an empty view |
| `ok none` | It did not run, since the path leads to a pipe or a device, or the file cannot be mapped |
| `err directory` | The path leads to a directory |
| any other `err` | The file is missing or may not be read |

- **`unsafe` is a promise of the caller:** no program changes the file or its length
  until the function is done. A failure of the function stays one.
- **Nothing keeps the bytes.** A function that gives back the view or a part of it, in a
  product, a closure or a future, is an [error](../../.x/tests/effects/host/mapped_escapes.lyr),
  and so is one that puts it into a place or a task around the call.
- **The view lies in the heap of the program**, which takes its length and up to 128 KiB more
  for that time. A file without room there, or one above 2,000 MiB, gives `err full`.
- **If the promise is broken** and the file gets shorter, a read behind its new end kills the
  program with a signal of the system, and no status or text of Lyren says so.
- The file is looked at by its path and then opened. If another program puts a second
  file there in between, the answer may be about the first one.

Which way is fastest depends on the machine. Counting the lines of a file with 50,347,177 bytes
that the system had in its memory, sixteen bytes at a time, took so long with only the way of
reading changed. These are the best of 40 runs in virtual machines, and of 20 on the Mac:

| | `map_read` | `open`, 256 KiB at a time | `read_into` |
| --- | ---: | ---: | ---: |
| Linux, aarch64 runner of GitHub | 9.3 ms | 11.7 ms | 25.9 ms |
| Linux, Xeon 6975P-C | 17.0 ms | 10.5 ms | 19.6 ms |
| macOS, M2 Max | 11.9 ms | 11.6 ms | 18.3 ms |

So a program that reads a file once from front to back does well with `open`. `map_read` gives
all bytes at once as `read_into` does, without the copy and without memory for it.

[mapped.lyr](../../../tests/full/fs/mapped.lyr) asks for a file of each kind.

## What differs from Rust

- There is no owned `File`. A value that has to be closed needs a destructor with an effect,
  which the [generator](../../generate/README.md) does not have yet. So `open` takes the
  function that reads, a file is written as a whole, and `create_new` takes what the file
  shall hold.
- `symlink_to` is `std::os::unix::fs::symlink`. The name `symlink` belongs to the kind.
- The order of `read_dir` is that of the system, as in Rust. A name that is no UTF-8
  makes it fail with `no_text`.
- `read_into` takes the place of `fs::read`. The bytes end with their vec, and a
  program that clears it reads the next file into the same memory. `copy` takes no memory
  for a file, so it can copy one of any size. It refuses to copy a file onto itself when
  the [host can identify it](../../build/wasm.md#files).
- Neither system locks a tree. Another program can change it between two calls.
- `copy` checks the source before opening it. A pipe can wait for a writer and a
  device can produce bytes forever. The check cannot detect a replacement between
  the lookup and the open. The error for a special file is `failed` because
  `io_error` has no equivalent of Rust's `InvalidInput`.

## Another program in the same tree

`remove_dir_all` is one operation of the host. It opens the directory that `path` names,
and each other one below the open directory that holds it, never along a link. It reads
the names from the open directory and removes them there. If another program puts a link
where a directory was, the link goes, and what it leads to stays. So a program may empty a
directory to which others can write, as a cleaner of `/tmp` does.

- A link at `path` itself gives `no_directory`, unless a `/` behind it names what it leads
  to. The directories above it are those that the path names, with their links. So take a
  path whose upper part others cannot change.
- What has gone in the meantime counts as removed. A directory that another program fills
  all the time ends with `occupied`.
- Each directory on the way down stays open until it is empty. A tree that is deeper than
  the system lets a program open files ends with `failed`, and so does one whose names
  have no room. What was removed until then is gone.
- The names take none of the memory of the program.

Linux on x86-64 and macOS on arm64 have `openat` and `unlinkat` for it, see
[tree_process.lyr](../../compiler/backends/native/tree_process.lyr). The profiles `wasip1`,
`wasip2` and `wasip3` also build these programs. As [wasm.md](../../build/wasm.md#files)
explains, a path starts with the name of a folder that the host opened, and
`set_permissions` fails.
