# Files, the time and random bytes of a command

[`next_coda`](README.md) · [Commands of WASI](command.md)

A command of WASI Preview 1, 0.2 or 0.3 answers the effects `fs.read`, `fs.write`, `clock` and
`random` of [`env.std.host`](../std/host.md) and [`env.std.fs`](../std/fs/README.md)
itself. Each operation is a call of a function that the module has only if something calls it.
So a program for Preview 1 that reads the time takes 422 bytes, and one that writes a file and
reads it again 3,070. As [components](#a-component) of WASI 0.3 they take 1,239 and 5,998.

| | |
| --- | --- |
| [files.lyr](files.lyr) | The imports, and the call for each operation |
| [figures.lyr](figures.lyr) | The time and the random bytes, also in a component |
| [files_rt.lyr](files_rt.lyr) | Opening, reading and writing |
| [folders_rt.lyr](folders_rt.lyr) | Listing a folder, removing one with all that is in it, and copying a file |
| [file_paths.lyr](file_paths.lyr) | Which folder of the host a path stands in |
| [kept_files.lyr](kept_files.lyr) | A file that is open while a function runs |
| [component_files.lyr](component_files.lyr) | What the four above ask of the host in a component |
| [native_files.lyr](native_files.lyr) | What reading asks of Linux or macOS |
| [passed_files.lyr](passed_files.lyr) | A file that a task reads while others go on |
| [native_figures.lyr](native_figures.lyr) | The time and the random bytes on Linux or macOS |
| [native_writes.lyr](native_writes.lyr) | Writing and changing files on Linux or macOS |
| [native_folders.lyr](native_folders.lyr) | Folders, links and the running folder there |
| [native_lists.lyr](native_lists.lyr) | The facts of many entries at once on macOS |
| [native_maps.lyr](native_maps.lyr) | The pages of a file as the bytes of a view on Linux and macOS |
| [native_trees.lyr](native_trees.lyr) | Copying a file and removing a folder with all in it there |
| [native_terminal.lyr](native_terminal.lyr) | The terminal behind a stream there, and the answer of WASI |

What a program sees is that of the [generator](../generate/program.md), and
[wasm.md](../build/wasm.md#files) has the rules. The [WASI checks](../../.x/command_tests.lyr)
run one list of [110 requests](../../tests/compiler/wasm/commands/files.txt) on the host, in a module
of Preview 1 and in components of WASI 0.2 and 0.3.

## A program for a processor

Behind an `E`, an `A` or an `M` in the [request](README.md), a program reads and writes files, lists
folders, reads file metadata and the standard input, the time and random bytes. The module
imports these functions of the system, each only if something calls it:

| | `E`, Linux on x86-64 | `M`, macOS |
| --- | --- | --- |
| Open a file | `linux 2` | `c "open"` |
| Close it | `linux 3` | `c "close"` |
| Read | `linux 0` | `c "read"` |
| The clock | `linux 228` | `c "clock_gettime"` |
| File metadata | `linux 4` | `c "stat"` |
| Link metadata | `linux 6` | `c "lstat"` |
| Folder entries | `linux 217` | `c "__getdirentries64"` |
| Facts of many entries | None | `c "getattrlistbulk"` |
| Open file metadata | `linux 5` | `c "fstat"` |
| Map a file, and take it out again | `linux 9` | `c "mmap"` |
| Open or remove below an open folder | `linux 257`, `263` | `c "openat"`, `"unlinkat"` |
| Read a link, ask for the running folder | `linux 89`, `79` | `c "readlink"`, `"getcwd"` |
| Write | `linux 1` | `c "write"` |
| Make or remove a folder | `linux 83`, `84` | `c "mkdir"`, `"rmdir"` |
| Remove a file | `linux 87` | `c "unlink"` |
| Rename, link, symbolic link | `linux 82`, `86`, `88` | `c "rename"`, `"link"`, `"symlink"` |
| Set the mode | `linux 90` | `c "chmod"` |
| The size of a terminal | `linux 16` | `c "ioctl"` |
| Ask a named pipe for bytes or its end | None | `c "select"` |

Coda has had both [kinds of import](../../coda/graph/imports.md) before, and the
[lifted](../../coda/lift/README.md) programs of the generator use the same numbers. Behind an
`A` the module is for Linux on aarch64. [arm_calls.lyr](arm_calls.lyr) has its numbers and
the calls with a folder in front of the path, such as `openat`. The mode of a file lies at
another place there too. More processors have other numbers in Linux, so a bare `P` still refuses with `unsupported effects`
or `unsupported expression`. A program that waits for a time is refused with each letter, and
`lyr build` takes it through the [generator](../generate/program.md).

[native_writes.lyr](native_writes.lyr) writes and changes. A change to a path copies it with a
zero behind it, calls the system and keeps the number of its error. `rename`, `hard_link` and
`symlink_to` copy the second path to the unused part of the heap. A file is made with the mode
0666 and a folder with 0777, less what the system takes from each.

[native_folders.lyr](native_folders.lyr) lists a folder, reads a link and asks for the running
folder. A link and that folder come to the unused part of the heap. A link keeps 4,096 bytes at
most, and the running folder has at most 511, as in the generator's program.

[native_trees.lyr](native_trees.lyr) copies a file with its mode and removes a folder with all in
it, as the generator's program does. Each folder is opened below the one that holds it, never
through a link, so nothing behind a link is touched. A folder that is not empty in the end is
read again, 64 times at most. Before a regular file is copied, `stat` tells the device and the
number of the file at both paths. If they are the same, the answer is 22 and nothing is opened,
since that would empty the file. A command of Preview 1 also checks both 64-bit numbers from
`path_filestat_get` after following links. A component asks for `metadata-hash-at` on
each path instead. Both calls follow the links. Equal halves of the hash identify the
same file for this check. A pair of zeros gives no identity. As on the host, the two
paths can change before the copy opens them.

[native_figures.lyr](native_figures.lyr) reads `CLOCK_MONOTONIC`, and random bytes come from
`/dev/urandom`, which is opened for each request for them, as in the generator's program. A
request for more bytes than a vec can hold gives the error 12 and opens nothing. Tasks can
[wait for a time](suspension.md#waits-for-a-time).

[native_files.lyr](native_files.lyr) has these calls, and the rest is that of a command. So
no call of the system reads single bytes:

- `read_into` and `read_from` read behind the bytes of the vec, up to all the room that it has.
  Before reading a file, `read_into` queries `fstat` and reserves room for `old + st_size`
  (using the same doubling policy, so appending several files stays amortized) when it fits
  in a [buffer](programs.md#large-blocks) and exceeds the current capacity. With less than 4,096 bytes
  of room the next ones come to a buffer first. A vec doubles, and one with more than half of
  the largest buffer, 2,000 MiB, gets exactly that.
- `gather_input` and `read_input_into` ask for 262,144 bytes at most, as
  [`env.std.host`](../std/host.md) says.
- `read_to_string` reads to the unused part of the heap.

A path with a zero byte gives the error 22 before the system sees it. One with more than 4,095
bytes gives that for a long name. On macOS a read that a signal broke off starts again.

## Views of files

`map_open` of a program for Linux or macOS takes a block of the heap with 128 KiB more than the
file and calls `mmap` with `MAP_FIXED` for the pages from the first multiple of 64 KiB in it on.
They can only be read. Up to 64 MiB Linux fills them in at once with `MAP_POPULATE`. `drop_map`
puts pages without a file in their place, which are zeros, and gives the block back. So the
heap finds what it expects, and two views, or a view and a vec, never share a page.

A view is a `u32` of the language. It is the address of its block, or an eighth of it where a
program has [more than 4 GiB](coverage.md#memory-above-4-gib). Its block has to be in the first
32 GiB then, and `map_open` answers `err 12` behind them.

`with defer (drop_map view)` keeps the view among the [owners](drops.lyr) of the function, as
`close_file` does for a file. So each way out of the function that reads it ends the view.

## Errors

An operation answers the number that Linux has for an error, since `named` of `env.std.host`
knows those. WASI has other numbers. A table of 77 bytes in the module translates them, once
for each program that can meet one, and gives 5 for those that no name of `io_error` tells
apart. The errors of WASI 0.3 have other numbers again, and a component a table of 37 bytes.

A function that answers a length or an address gives 0 minus the number of an error. So a
call has one result, and one comparison finds the failure.

## Where the bytes go

Nothing waits in the [buffer](command.md#where-things-stand) while an operation runs. It holds
what the host says about a file, the name of a folder, and a path with a single dot.

- `read_to_string` reads to the heap where that has never been used, so it needs no guess of how
  long a file is and copies it once. A file with 30,000,000 bytes fits. A longer one ends the
  program with `Not completed: the text space is full`, as every text from the host does.
- `read_into` and `read_from` let the host write behind the bytes of the vec. Under WASI, for
  `read_from`, or when `fstat` cannot pre-reserve (non-regular files, growing files, or a
  refused reserve), once the vec has no room left the next bytes come to the buffer first, so
  the vec grows only for bytes that are there.
- `copy` takes the last 64 KiB of the heap for a while and fails in the same way if they are in
  use.
- The names in a folder come to the unused part of the heap too. Each record of the host is
  longer than what becomes of it, so the list for the program grows at the same place.

## Beside other tasks

`pour_file` and `take_text` with `async` in their row take at least 262,144 bytes in a turn,
unless the file has no more then. The other tasks have a turn before the file is opened and
before each piece. Each read has a file of its own, so two tasks can read at the same time.

| | Before a piece |
| --- | --- |
| Linux, macOS | The file is open with `O_NONBLOCK`, and its descriptor waits with the [connections](../std/tcp.md). A regular file is ready at once, and a pipe when somebody has written or gone |
| WASI 0.2, WASI 0.3 | The file is a stream of the host, which waits [with the connections](../../coda/component/README.md#files-beside-other-waits). The others go on until something has come |
| Preview 1 | The others have their turn. It has no wait for a file, so a slow host holds up all with each piece |
| A program with workers | One turn in front of the whole file. The tables of descriptors belong to the first worker |

`poll` of macOS does not say that the writer of a named pipe has gone. So behind the first
bytes the program also looks every 10 ms. A writer that comes and goes without a byte is not
seen there. The [standard input](input_waits.lyr) has a look from the start, with a `select`
that takes nothing and tells an end from a writer that has not come.

A read that is given up or fails closes the file and its stream. The vec of `pour_file` has as many bytes as
before then, and what `take_text` had goes back to the heap. The bytes of a text wait in a vec.
A program for a processor copies them into the text. A command has too little memory for two
of them, so its vec has four bytes in front and the length that the file has at first, and the
buffer itself becomes the text. Only a file that changes its length meanwhile costs the copy.
So a text of 32,000,000 bytes fits into the 64 MiB, and a longer one than there is room for
gives the error 12.

## Open files

`fs.open path body` closes the file at each end of `body`: a value, a failure that the caller
handles, or one that ends the program. The [parse filter](../elaborate/cleanups.lyr) writes that
as two attempts. `next_coda` makes the file an owner instead, as a box is one, so nothing is
caught and the body may fail in ways that only its caller knows.

## A component

A component of WASI 0.2 or 0.3 has a [function for the
time](../../coda/component/README.md#time-and-random-bits) and one that gives eight random bytes,
and no import that fills a range. A `J` in place of the `I` of the [request](command.md) asks for
those.

Both component versions use the same file calls. The module imports the functions of
[`wasi_filesystem`](../../coda/component/README.md#files-of-wasi-03), and
[component_files.lyr](component_files.lyr) puts one function in front of each. That takes the
inputs of the function of Preview 1 with the same task and answers the number that Linux has
for an error. So reading, saving, listing, copying and the search for a folder are written once
for both hosts.

- **The program keeps the place in a file.** The host has none, and each call says where it
  reads or writes. A record of 16 bytes has the handle and the place. That of `fs.open` is a
  block of the heap, and without room for it the operation fails with the number 12. All other
  operations need two records at most, one to read and one to write, which are in the first page.
- **The first page belongs to the host**, which answers there from 1,024 on. So the texts, the
  frames and the heap of a program with files begin at the second page, and what a program
  writes waits in 904 bytes in place of 4,064. A component that also
  [looks up names](command.md#connections) formats addresses between
  its frames and heap.
- **A listing comes one entry at a time** and not in records behind each other. `rt_listed` makes
  the same list of both.

`next_coda` does not need to know the version of WASI. For a 0.2 world,
[`compile_component`](../../coda/component/README.md#files-of-wasi-02) translates
the synchronous results into the same records that this module reads for 0.3.
