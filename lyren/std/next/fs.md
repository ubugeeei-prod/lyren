# Files and directories

[Library modules of the next dialect](README.md)

`env.std.fs` has the functions of `std::fs` in Rust, by the same names. A path is a text,
and [`env.std.fs.path`](path.md) takes it apart. What looks at the file system has the
effect `fs.read` and what changes it `fs.write`, so the type of a function says whether it
can touch a file. An `err` holds an [`io_error`](host.md) of `env.std.host`.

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
$ n=lyren/std/next
$ lyr build $n/{text,fs/path,host,fs}.lyr backup.lyr --out backup
$ ./backup notes.txt
$ ./backup absent.txt
backup: absent.txt: there is no such file
```

| Function | Effect | What it does |
| --- | --- | --- |
| `read path` | `fs.read` | All bytes of a file |
| `read_to_string path` | `fs.read` | The text of a file, or `no_text` if it is no UTF-8 |
| `write path data`, `write_text path text` | `fs.write` | The bytes or the text become the whole file |
| `append path data`, `append_text path text` | `fs.write` | They go to the end of the file, which is new if there is none |
| `create_new path data`, `create_new_text path text` | `fs.write` | They become a new file, or `taken` if something stands there |
| `copy from to` | both | Copies a file and its permissions |
| `rename from to` | `fs.write` | Moves a file or a directory on the same disk. A file at `to` is lost |
| `remove_file path` | `fs.write` | Removes a file or a link |
| `create_dir path` | `fs.write` | Makes a directory |
| `create_dir_all path` | both | Makes it and what is missing above it, and is content with one that is there |
| `remove_dir path` | `fs.write` | Removes an empty directory |
| `remove_dir_all path` | both | Removes a directory and all that is in it. It goes along no link, also if [another program](#another-program-in-the-same-tree) puts one there meanwhile |
| `read_dir path` | `fs.read` | The names in a directory, for `entries` |
| `entries step made found` | that of `step` | Gives the kind and the name of each entry to `step`, one after another |
| `metadata path` | `fs.read` | The `facts` of what stands there or where a link leads |
| `symlink_metadata path` | `fs.read` | The `facts` of the link itself |
| `exists`, `is_file`, `is_dir`, `is_symlink` | `fs.read` | A `bool`, which is `false` if the system does not tell |
| `set_permissions mode path` | `fs.write` | What `chmod` does, with 493 for its 755 |
| `hard_link original link` | `fs.write` | A second path for the same file |
| `symlink_to original link` | `fs.write` | A link that keeps the text `original` |
| `read_link path` | `fs.read` | The text that a link keeps |
| `canonicalize path` | `fs.read` | The path from the root without `.`, `..` and links |
| `current_dir ()` | `fs.read` | The directory in which the program runs |

`facts` has the fields `kind`, `size`, `permissions` and `modified`. The kind is `file`,
`directory`, `symlink` or `other`. `modified` holds the seconds since 1970 and the
nanoseconds of the second.

`entries` folds, so it needs no list. This one counts the directories:

```lyren
let folders : fs.listing -> u32 :=
  | found -> fs.entries counted 0 found

let counted : u32 -> fs.file_type -> str -> u32 :=
  | n fs.directory _ -> n + 1
  | n _ _            -> n
```

[tree.lyr](../../../tests/next/fs/tree.lyr) calls all of them on a small tree, and its
[transcript](../../../tests/next/fs/transcript.txt) is the same on Linux and on macOS.
[quiet.lyr](../../../tests/next/fs/quiet.lyr) makes a directory in a function that says
it only reads, which is an effect error.

## What differs from Rust

- There is no open `File`. A value that has to be closed needs a destructor with an effect,
  which the [generator](../../generate/README.md) does not have yet. So a file is read
  and written as a whole, and `create_new` takes what the file shall hold.
- `symlink_to` is `std::os::unix::fs::symlink`. The name `symlink` belongs to the kind.
- The order of `read_dir` is that of the system, as in Rust. A name that is no UTF-8
  makes it fail with `no_text`.
- What a program reads and the names in its directories stay in its memory until it ends,
  [6 MiB in all](../../generate/program.md#operations-of-the-host). `copy` takes none of
  it, so it can copy a file of any size.
- Neither system locks a tree. Another program can change it between two calls.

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
[tree_process.lyr](../../compiler/backends/native/tree_process.lyr). No other target runs
programs that use files yet.
