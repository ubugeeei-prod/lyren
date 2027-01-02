# Paths of files

[path.lyr](path.lyr) · [Suite](spec.lyr) · [Files and directories](README.md) · [Standard library](../README.md)

`env.std.fs.path` takes the path of a file apart and puts one together. It reads the
text alone and never asks the disk, so it answers for files that do not exist.
[`env.std.fs`](README.md) asks it.

```text
$ cat outputs.lyr
let env.core.option.(none, some)
let env.core.text.(str, string)
let env.std.fs.path
let env.std.io.(println)

let main :=
  | () -> (
    build "src/main.lyr";
    build "src/net/../text/./find.lyr";
    build "srcs/other.lyr"
  )

let build : str -> () / log :=
  | source -> (
    let short := path.clean source;
    match path.below "src" (string.view short) with
      | none      -> println "${source} is not below src"
      | some rest -> println "${short} -> ${output rest}"
  )

let output : str -> string :=
  | rest -> (
    let folder := "out" |> path.join (path.folder rest);
    let object := "${path.stem rest}.o";
    string.view folder |> path.join (string.view object)
  )
$ lyr exec outputs.lyr
src/main.lyr -> out/main.o
src/text/find.lyr -> out/text/find.o
srcs/other.lyr is not below src
value ()
```

| Function | `a/b.tar.gz` | `/a` | `.profile` | `a/` |
| --- | --- | --- | --- | --- |
| `origin_of` | `here` | `root` | `here` | `here` |
| `folder` | `a` | `/` | empty | `a` |
| `name` | `b.tar.gz` | `a` | `.profile` | empty |
| `stem` | `b.tar` | `a` | `.profile` | empty |
| `ending` | `some "gz"` | `none` | `none` | `none` |

| Function | Answer |
| --- | --- |
| `join later` | The path that `later` names in a folder: `"src" \|> path.join "a"` is `src/a` |
| `clean` | The shortest path that leads to the same file |
| `below folder` | The path from a folder to a path below it, or `none` |

- `join` leaves a later path that starts at the root as it is. An empty folder adds
  nothing, so `folder p` and `name p` join to `p` again.
- `clean` takes out empty names, `.` and each `..` that has a name before it. It never
  gives the empty path: `clean "a/.."` is `.`. A link counts as the folder that has its
  name, so for a path through a link the disk may disagree.
- `below "src" "srcs/a"` is `none`, since only whole names count. So is each path with a
  name `..`, which might lead out of the folder. Clean both paths before a program relies
  on the answer. That is still no guard against links.
- An ending has no point. A name `a.` has the empty ending.
- `join` and `clean` build a text. Everything else gives a part of the path.
- Paths with drives or `\\` are not here.

```text
clean (clean p) = clean p
join (name p) (folder p) = p, if p is clean
below f (join r f) = some r, if r is clean, starts from here and has no name ..
```

The [suite](spec.lyr) tries these rules on 108 rows of paths, joins and folders. Python's
`posixpath` and `pathlib` gave the answers. The
[transcript](../../../tests/stdlib/path/transcript.txt) runs the program above, and it
shows the error for a part that would outlive its path.
