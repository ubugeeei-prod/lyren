# Index of the standard library plan

Every C and POSIX header and every Go package, with the row of the
[plan](surface.md) that takes it over. Details are in the plan only. The
names come from [ISO C23](https://www.open-std.org/jtc1/sc22/wg14/www/docs/n3220.pdf),
[POSIX.1-2024](https://pubs.opengroup.org/onlinepubs/9799919799/idx/head.html)
and [go1.27.5](https://pkg.go.dev/std@go1.27.5), read on 2026-12-24.

*Replaced* means that Lyren does the same work in another shape, *left out*
that the library has no such module, and *question* that the owner has to
decide first.

## C23 headers

| Header | Clause | Module |
| --- | --- | --- |
| `assert.h` | 7.2 | [`testing`](surface.md#testing-logging-and-tools) |
| `complex.h` | 7.3 | [`num.complex`](surface.md#numbers) |
| `ctype.h` | 7.4 | [`text.ascii`](surface.md#text) |
| `errno.h` | 7.5 | [`result`](surface.md#values-and-functions), [`error`](surface.md#values-and-functions) |
| `fenv.h` | 7.6 | [`num.float`](surface.md#numbers), [replaced](surface.md#replaced-shapes) |
| `float.h` | 7.7 | [`num.float`](surface.md#numbers), [`num.decimal`](surface.md#numbers) |
| `inttypes.h` | 7.8 | [`fmt`](surface.md#text), [`parse`](surface.md#text), [`num`](surface.md#numbers) |
| `iso646.h` | 7.9 | [replaced](surface.md#replaced-shapes) |
| `limits.h` | 7.10 | [`num`](surface.md#numbers) |
| `locale.h` | 7.11 | [replaced](surface.md#replaced-shapes) |
| `math.h` | 7.12 | [`num.float`](surface.md#numbers), [`num.decimal`](surface.md#numbers), [`math`](surface.md#numbers) |
| `setjmp.h` | 7.13 | [replaced](surface.md#replaced-shapes) |
| `signal.h` | 7.14 | [`process.signal`](surface.md#processes-and-the-system) |
| `stdalign.h` | 7.15 | [`mem`](surface.md#memory) |
| `stdarg.h` | 7.16 | [replaced](surface.md#replaced-shapes) |
| `stdatomic.h` | 7.17 | [`sync.atomic`](surface.md#concurrency) |
| `stdbit.h` | 7.18 | [`num.bits`](surface.md#numbers) |
| `stdbool.h` | 7.19 | [replaced](surface.md#replaced-shapes) |
| `stdckdint.h` | 7.20 | [`num`](surface.md#numbers) |
| `stddef.h` | 7.21 | [`mem`](surface.md#memory) |
| `stdint.h` | 7.22 | [`num`](surface.md#numbers) |
| `stdio.h` | 7.23 | [`text.builder`](surface.md#text), [`text.scan`](surface.md#text), [`fmt`](surface.md#text), [`parse`](surface.md#text), [`io`](surface.md#input-output-files-and-paths), [`fs`](surface.md#input-output-files-and-paths), [`process.command`](surface.md#processes-and-the-system) |
| `stdlib.h` | 7.24 | [`parse`](surface.md#text), [`num`](surface.md#numbers), [`random`](surface.md#numbers), [`slice`](surface.md#collections-iteration-and-sorting), [`slice.sort`](surface.md#collections-iteration-and-sorting), [`vector`](surface.md#collections-iteration-and-sorting), [`mem`](surface.md#memory), [`fs`](surface.md#input-output-files-and-paths), [`fs.path`](surface.md#input-output-files-and-paths), [`terminal`](surface.md#input-output-files-and-paths), [`process`](surface.md#processes-and-the-system), [`process.command`](surface.md#processes-and-the-system), [`flags`](surface.md#processes-and-the-system), [`encoding.base64`](surface.md#encodings), [`encoding.charset`](surface.md#encodings), [`crypto.seal`](surface.md#cryptography) |
| `stdnoreturn.h` | 7.25 | [replaced](surface.md#replaced-shapes) |
| `string.h` | 7.26 | [`text`](surface.md#text), [`text.builder`](surface.md#text), [`bytes`](surface.md#text), [`text.scan`](surface.md#text), [`mem`](surface.md#memory) |
| `tgmath.h` | 7.27 | [`math`](surface.md#numbers) |
| `threads.h` | 7.28 | [`thread`](surface.md#concurrency), [`sync`](surface.md#concurrency) |
| `time.h` | 7.29 | [`time`](surface.md#time), [`time.calendar`](surface.md#time), [`time.zone`](surface.md#time) |
| `uchar.h` | 7.30 | [`text.utf8`](surface.md#text), [`text.utf16`](surface.md#text) |
| `wchar.h` | 7.31 | [`text.utf8`](surface.md#text), [`fmt`](surface.md#text), [`encoding.charset`](surface.md#encodings) |
| `wctype.h` | 7.32 | [`text.unicode`](surface.md#text) |

## POSIX.1-2024 headers

The C headers above are part of POSIX too, except `stdbit.h` and
`stdckdint.h`.

| Header | Module |
| --- | --- |
| [`aio.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/aio.h.html) | [`task`](surface.md#concurrency), [replaced](surface.md#replaced-shapes) |
| [`arpa/inet.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/arpa_inet.h.html) | [`net.address`](surface.md#networking), [`encoding.binary`](surface.md#encodings) |
| [`cpio.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/cpio.h.html) | [`archive.tar`](surface.md#checksums-compression-and-archives) |
| [`devctl.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/devctl.h.html) | [`ffi`](surface.md#processes-and-the-system) |
| [`dirent.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/dirent.h.html) | [`fs`](surface.md#input-output-files-and-paths) |
| [`dlfcn.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/dlfcn.h.html) | [`ffi.library`](surface.md#processes-and-the-system) |
| [`endian.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/endian.h.html) | [`encoding.binary`](surface.md#encodings) |
| [`fcntl.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/fcntl.h.html) | [`fs`](surface.md#input-output-files-and-paths), [`fs.lock`](surface.md#input-output-files-and-paths) |
| [`fmtmsg.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/fmtmsg.h.html) | [`fmt`](surface.md#text) |
| [`fnmatch.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/fnmatch.h.html) | [`text.pattern`](surface.md#text) |
| [`ftw.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/ftw.h.html) | [`fs`](surface.md#input-output-files-and-paths) |
| [`glob.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/glob.h.html) | [`fs.glob`](surface.md#input-output-files-and-paths) |
| [`grp.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/grp.h.html) | [`os.user`](surface.md#processes-and-the-system) |
| [`iconv.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/iconv.h.html) | [`encoding.charset`](surface.md#encodings) |
| [`langinfo.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/langinfo.h.html) | [question 15](surface.md#open-questions) |
| [`libintl.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/libintl.h.html) | [question 15](surface.md#open-questions) |
| [`libgen.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/libgen.h.html) | [`fs.path`](surface.md#input-output-files-and-paths) |
| [`monetary.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/monetary.h.html) | [question 15](surface.md#open-questions) |
| [`mqueue.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/mqueue.h.html) | [left out](surface.md#other-areas) |
| [`ndbm.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/ndbm.h.html) | [left out](surface.md#other-areas) |
| [`net/if.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/net_if.h.html) | [`net`](surface.md#networking) |
| [`netdb.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/netdb.h.html) | [`net.resolve`](surface.md#networking) |
| [`netinet/in.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/netinet_in.h.html) | [`net`](surface.md#networking), [`net.address`](surface.md#networking) |
| [`netinet/tcp.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/netinet_tcp.h.html) | [`net`](surface.md#networking) |
| [`nl_types.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/nl_types.h.html) | [question 15](surface.md#open-questions) |
| [`poll.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/poll.h.html) | [`task`](surface.md#concurrency) |
| [`pthread.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/pthread.h.html) | [`thread`](surface.md#concurrency), [`sync`](surface.md#concurrency) |
| [`pwd.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/pwd.h.html) | [`os.user`](surface.md#processes-and-the-system) |
| [`regex.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/regex.h.html) | [`regex`](surface.md#text) |
| [`sched.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/sched.h.html) | [`thread`](surface.md#concurrency) |
| [`search.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/search.h.html) | [`slice`](surface.md#collections-iteration-and-sorting), [`list`](surface.md#collections-iteration-and-sorting), [`map`](surface.md#collections-iteration-and-sorting) |
| [`semaphore.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/semaphore.h.html) | [`sync`](surface.md#concurrency) |
| [`spawn.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/spawn.h.html) | [`process.command`](surface.md#processes-and-the-system) |
| [`strings.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/strings.h.html) | [`text`](surface.md#text), [`num.bits`](surface.md#numbers) |
| [`sys/ipc.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/sys_ipc.h.html) | [left out](surface.md#other-areas) |
| [`sys/mman.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/sys_mman.h.html) | [`mem.map`](surface.md#memory) |
| [`sys/msg.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/sys_msg.h.html) | [left out](surface.md#other-areas) |
| [`sys/resource.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/sys_resource.h.html) | [`process.usage`](surface.md#processes-and-the-system) |
| [`sys/select.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/sys_select.h.html) | [`task`](surface.md#concurrency) |
| [`sys/sem.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/sys_sem.h.html) | [left out](surface.md#other-areas) |
| [`sys/shm.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/sys_shm.h.html) | [left out](surface.md#other-areas) |
| [`sys/socket.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/sys_socket.h.html) | [`net`](surface.md#networking) |
| [`sys/stat.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/sys_stat.h.html) | [`fs`](surface.md#input-output-files-and-paths) |
| [`sys/statvfs.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/sys_statvfs.h.html) | [`fs`](surface.md#input-output-files-and-paths) |
| [`sys/time.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/sys_time.h.html) | [`time`](surface.md#time) |
| [`sys/times.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/sys_times.h.html) | [`process.usage`](surface.md#processes-and-the-system) |
| [`sys/types.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/sys_types.h.html) | [`os`](surface.md#processes-and-the-system) |
| [`sys/uio.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/sys_uio.h.html) | [`io`](surface.md#input-output-files-and-paths) |
| [`sys/un.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/sys_un.h.html) | [`net`](surface.md#networking) |
| [`sys/utsname.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/sys_utsname.h.html) | [`os`](surface.md#processes-and-the-system) |
| [`sys/wait.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/sys_wait.h.html) | [`process.command`](surface.md#processes-and-the-system) |
| [`syslog.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/syslog.h.html) | [`log`](surface.md#testing-logging-and-tools) |
| [`tar.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/tar.h.html) | [`archive.tar`](surface.md#checksums-compression-and-archives) |
| [`termios.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/termios.h.html) | [`terminal`](surface.md#input-output-files-and-paths) |
| [`unistd.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/unistd.h.html) | [`random.entropy`](surface.md#numbers), [`io`](surface.md#input-output-files-and-paths), [`fs`](surface.md#input-output-files-and-paths), [`fs.lock`](surface.md#input-output-files-and-paths), [`terminal`](surface.md#input-output-files-and-paths), [`process`](surface.md#processes-and-the-system), [`process.command`](surface.md#processes-and-the-system), [`flags`](surface.md#processes-and-the-system), [`os`](surface.md#processes-and-the-system), [`os.user`](surface.md#processes-and-the-system), [`encoding.binary`](surface.md#encodings), [`crypto.seal`](surface.md#cryptography), [`crypto.derive`](surface.md#cryptography) |
| [`utmpx.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/utmpx.h.html) | [left out](surface.md#other-areas) |
| [`wordexp.h`](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/wordexp.h.html) | [left out](surface.md#other-areas) |

## Headers that split

Seven headers hold unrelated functions. This table says where each group
goes. A star stands for any letters. The groups cover every function that
C23 and POSIX.1-2024 list for the header. The optional `_s` functions of
Annex K go where the function without the suffix goes.

| Header | Functions | Goes to |
| --- | --- | --- |
| `stdio.h` | `fopen`, `fdopen`, `freopen`, `fclose`, `fileno`, `remove`, `rename*`, `tmpfile` | `fs` |
| `stdio.h` | `fread`, `fwrite`, `fflush`, `setbuf`, `setvbuf`, `fmemopen`, `*getc*`, `*putc*`, `*getchar*`, `*putchar*`, `fputs`, `puts`, `ungetc`, `fseek*`, `ftell*`, `rewind`, `fgetpos`, `fsetpos` | `io` |
| `stdio.h` | `*printf` | `fmt` |
| `stdio.h` | `*scanf` | `parse`, `text.scan` |
| `stdio.h` | `getline`, `getdelim`, `fgets` | `text.scan` |
| `stdio.h` | `open_memstream` | `text.builder` |
| `stdio.h` | `popen`, `pclose` | `process.command` |
| `stdio.h` | `feof`, `ferror`, `clearerr`, `perror` | `result` of each call |
| `stdio.h` | `*lockfile` | `sync`, a lock that owns the writer |
| `stdio.h` | `ctermid` | `terminal` |
| `stdio.h` | `tmpnam` | [replaced](surface.md#replaced-shapes) |
| `stdlib.h` | `malloc`, `calloc`, `realloc*`, `free*`, `aligned_alloc`, `posix_memalign`, `memalignment` | `mem`, `vector` |
| `stdlib.h` | `ato*`, `strto*` | `parse` |
| `stdlib.h` | `strfrom*` | `fmt` |
| `stdlib.h` | `qsort*` | `slice.sort` |
| `stdlib.h` | `bsearch` | `slice` |
| `stdlib.h` | `*abs`, `*div` | `num` |
| `stdlib.h` | `*rand*`, `initstate`, `setstate`, `lcong48`, `seed48` | `random` |
| `stdlib.h` | `getenv`, `secure_getenv`, `setenv`, `unsetenv`, `putenv` | `process`, writing is [replaced](surface.md#replaced-shapes) |
| `stdlib.h` | `exit`, `_Exit`, `quick_exit`, `abort` | `process` |
| `stdlib.h` | `atexit`, `at_quick_exit` | [replaced](surface.md#replaced-shapes) |
| `stdlib.h` | `call_once` | `sync` |
| `stdlib.h` | `system` | `process.command` |
| `stdlib.h` | `mkdtemp`, `mk*stemp` | `fs` |
| `stdlib.h` | `realpath` | `fs.path`, `fs` |
| `stdlib.h` | `mb*`, `wc*` | `encoding.charset` |
| `stdlib.h` | `a64l`, `l64a` | `encoding.base64` |
| `stdlib.h` | `getsubopt` | `flags` |
| `stdlib.h` | `grantpt`, `unlockpt`, `posix_openpt`, `ptsname*` | `terminal` |
| `stdlib.h` | `setkey` | `crypto.seal`, interface only |
| `string.h` | `memcpy`, `memccpy`, `memmove`, `memset` | `mem`, `slice` |
| `string.h` | `memset_explicit` | `crypto`, erasing a key |
| `string.h` | `memchr`, `memcmp`, `memmem` | `bytes` |
| `string.h` | `str*cpy`, `st*cpy`, `str*cat`, `str*dup` | `text.builder` |
| `string.h` | `str*len`, `str*cmp`, `str*chr`, `str*str`, `str*spn`, `strpbrk` | `text` |
| `string.h` | `strtok*` | `text.scan` |
| `string.h` | `strcoll*`, `strxfrm*` | [replaced](surface.md#replaced-shapes), order by language is a package |
| `string.h` | `strerror*`, `strsignal` | `error`, `process.signal` |
| `time.h` | `clock*`, `time`, `timespec_*`, `nanosleep`, `timer_*`, `difftime` | `time` |
| `time.h` | `gmtime*`, `mktime`, `timegm`, `asctime*`, `ctime*`, `getdate`, `strftime*`, `strptime` | `time.calendar` |
| `time.h` | `localtime*`, `tzset` | `time.zone` |
| `unistd.h` | `*close`, `read`, `write`, `pread`, `pwrite`, `lseek`, `*dup*` | `io`, `fs` |
| `unistd.h` | `access`, `faccessat`, `*chown*`, `*link*`, `rmdir`, `*truncate`, `*sync`, `*pathconf` | `fs` |
| `unistd.h` | `lockf` | `fs.lock` |
| `unistd.h` | `chdir`, `fchdir`, `getcwd`, `getpid`, `getppid`, `_exit`, `nice` | `process` |
| `unistd.h` | `fork`, `_Fork`, `*exec*`, `pipe*`, `*pgid`, `*pgrp`, `*sid` | `process.command` |
| `unistd.h` | `get*uid`, `get*gid`, `set*uid`, `set*gid`, `getgroups`, `getlogin*` | `os.user` |
| `unistd.h` | `alarm`, `pause`, `sleep` | `time`, `process.signal` |
| `unistd.h` | `isatty`, `ttyname*` | `terminal` |
| `unistd.h` | `sysconf`, `confstr`, `gethostname`, `gethostid` | `os` |
| `unistd.h` | `getopt` | `flags` |
| `unistd.h` | `getentropy` | `random.entropy` |
| `unistd.h` | `swab` | `encoding.binary` |
| `unistd.h` | `crypt`, `encrypt` | `crypto.derive`, `crypto.seal`, interface only |
| `pthread.h` | `pthread_create`, `pthread_join`, `pthread_exit`, `pthread_self`, `pthread_equal`, `pthread_attr_*`, `pthread_*cancel*`, `pthread_testcancel`, `pthread_*sched*`, `pthread_getcpuclockid` | `thread` |
| `pthread.h` | `pthread_mutex*`, `pthread_cond*`, `pthread_rwlock*`, `pthread_spin*`, `pthread_barrier*`, `pthread_once` | `sync` |
| `pthread.h` | `pthread_*specific`, `pthread_key_*` | `thread` |
| `pthread.h` | `pthread_detach`, `pthread_atfork` | [replaced](surface.md#replaced-shapes) |
| `wchar.h` | `mb*`, `wc*tomb*`, `wcs*mbs`, `btowc`, `wctob` | `text.utf8`, other character sets `encoding.charset` |
| `wchar.h` | `*wprintf`, `wcsftime` | `fmt`, `time.calendar` |
| `wchar.h` | `*wscanf`, `wcsto*` | `parse` |
| `wchar.h` | `*wc`, `*wchar`, `*ws`, `fwide`, `open_wmemstream` | `io`, texts are UTF-8 |
| `wchar.h` | the other `wcs*`, `wcp*`, `wmem*`, `wcwidth` | `text`, `text.unicode` |

## Go packages

| Package | Module |
| --- | --- |
| [`archive/tar`](https://pkg.go.dev/archive/tar@go1.27.5) | [`archive.tar`](surface.md#checksums-compression-and-archives) |
| [`archive/zip`](https://pkg.go.dev/archive/zip@go1.27.5) | [`archive.zip`](surface.md#checksums-compression-and-archives) |
| [`bufio`](https://pkg.go.dev/bufio@go1.27.5) | [`io`](surface.md#input-output-files-and-paths) |
| [`builtin`](https://pkg.go.dev/builtin@go1.27.5) | [replaced](surface.md#replaced-shapes) |
| [`bytes`](https://pkg.go.dev/bytes@go1.27.5) | [`bytes`](surface.md#text) |
| [`cmp`](https://pkg.go.dev/cmp@go1.27.5) | [`cmp`](surface.md#values-and-functions) |
| [`compress/bzip2`](https://pkg.go.dev/compress/bzip2@go1.27.5) | [`compress.bzip2`](surface.md#checksums-compression-and-archives) |
| [`compress/flate`](https://pkg.go.dev/compress/flate@go1.27.5) | [`compress.deflate`](surface.md#checksums-compression-and-archives) |
| [`compress/gzip`](https://pkg.go.dev/compress/gzip@go1.27.5) | [`compress.deflate`](surface.md#checksums-compression-and-archives) |
| [`compress/lzw`](https://pkg.go.dev/compress/lzw@go1.27.5) | [`compress.lzw`](surface.md#checksums-compression-and-archives) |
| [`compress/zlib`](https://pkg.go.dev/compress/zlib@go1.27.5) | [`compress.deflate`](surface.md#checksums-compression-and-archives) |
| [`container/heap`](https://pkg.go.dev/container/heap@go1.27.5) | [`heap`](surface.md#collections-iteration-and-sorting) |
| [`container/list`](https://pkg.go.dev/container/list@go1.27.5) | [`list`](surface.md#collections-iteration-and-sorting) |
| [`container/ring`](https://pkg.go.dev/container/ring@go1.27.5) | [`deque`](surface.md#collections-iteration-and-sorting) |
| [`context`](https://pkg.go.dev/context@go1.27.5) | [`task`](surface.md#concurrency) |
| [`crypto`](https://pkg.go.dev/crypto@go1.27.5) | [`crypto`](surface.md#cryptography) |
| [`crypto/aes`](https://pkg.go.dev/crypto/aes@go1.27.5) | [`crypto.seal`](surface.md#cryptography) |
| [`crypto/cipher`](https://pkg.go.dev/crypto/cipher@go1.27.5) | [`crypto.seal`](surface.md#cryptography) |
| [`crypto/des`](https://pkg.go.dev/crypto/des@go1.27.5) | [`crypto.seal`](surface.md#cryptography) |
| [`crypto/dsa`](https://pkg.go.dev/crypto/dsa@go1.27.5) | [`crypto.sign`](surface.md#cryptography) |
| [`crypto/ecdh`](https://pkg.go.dev/crypto/ecdh@go1.27.5) | [`crypto.agree`](surface.md#cryptography) |
| [`crypto/ecdsa`](https://pkg.go.dev/crypto/ecdsa@go1.27.5) | [`crypto.sign`](surface.md#cryptography) |
| [`crypto/ed25519`](https://pkg.go.dev/crypto/ed25519@go1.27.5) | [`crypto.sign`](surface.md#cryptography) |
| [`crypto/elliptic`](https://pkg.go.dev/crypto/elliptic@go1.27.5) | [`crypto.sign`](surface.md#cryptography) |
| [`crypto/fips140`](https://pkg.go.dev/crypto/fips140@go1.27.5) | [`crypto`](surface.md#cryptography) |
| [`crypto/hkdf`](https://pkg.go.dev/crypto/hkdf@go1.27.5) | [`crypto.derive`](surface.md#cryptography) |
| [`crypto/hmac`](https://pkg.go.dev/crypto/hmac@go1.27.5) | [`crypto.digest`](surface.md#cryptography) |
| [`crypto/hpke`](https://pkg.go.dev/crypto/hpke@go1.27.5) | [`crypto.agree`](surface.md#cryptography) |
| [`crypto/md5`](https://pkg.go.dev/crypto/md5@go1.27.5) | [`crypto.digest`](surface.md#cryptography) |
| [`crypto/mldsa`](https://pkg.go.dev/crypto/mldsa@go1.27.5) | [`crypto.sign`](surface.md#cryptography) |
| [`crypto/mlkem`](https://pkg.go.dev/crypto/mlkem@go1.27.5) | [`crypto.agree`](surface.md#cryptography) |
| [`crypto/mlkem/mlkemtest`](https://pkg.go.dev/crypto/mlkem/mlkemtest@go1.27.5) | [`crypto.agree`](surface.md#cryptography) |
| [`crypto/pbkdf2`](https://pkg.go.dev/crypto/pbkdf2@go1.27.5) | [`crypto.derive`](surface.md#cryptography) |
| [`crypto/rand`](https://pkg.go.dev/crypto/rand@go1.27.5) | [`random.entropy`](surface.md#numbers) |
| [`crypto/rc4`](https://pkg.go.dev/crypto/rc4@go1.27.5) | [`crypto.seal`](surface.md#cryptography) |
| [`crypto/rsa`](https://pkg.go.dev/crypto/rsa@go1.27.5) | [`crypto.sign`](surface.md#cryptography) |
| [`crypto/sha1`](https://pkg.go.dev/crypto/sha1@go1.27.5) | [`crypto.digest`](surface.md#cryptography) |
| [`crypto/sha256`](https://pkg.go.dev/crypto/sha256@go1.27.5) | [`crypto.digest`](surface.md#cryptography) |
| [`crypto/sha3`](https://pkg.go.dev/crypto/sha3@go1.27.5) | [`crypto.digest`](surface.md#cryptography) |
| [`crypto/sha512`](https://pkg.go.dev/crypto/sha512@go1.27.5) | [`crypto.digest`](surface.md#cryptography) |
| [`crypto/subtle`](https://pkg.go.dev/crypto/subtle@go1.27.5) | [`crypto`](surface.md#cryptography) |
| [`crypto/tls`](https://pkg.go.dev/crypto/tls@go1.27.5) | [`net.tls`](surface.md#cryptography) |
| [`crypto/x509`](https://pkg.go.dev/crypto/x509@go1.27.5) | [`net.tls`](surface.md#cryptography) |
| [`crypto/x509/pkix`](https://pkg.go.dev/crypto/x509/pkix@go1.27.5) | [`net.tls`](surface.md#cryptography) |
| [`database/sql`](https://pkg.go.dev/database/sql@go1.27.5) | [`database`](surface.md#images-and-databases) |
| [`database/sql/driver`](https://pkg.go.dev/database/sql/driver@go1.27.5) | [`database`](surface.md#images-and-databases) |
| [`debug/buildinfo`](https://pkg.go.dev/debug/buildinfo@go1.27.5) | [`inspect`](surface.md#testing-logging-and-tools) |
| [`debug/dwarf`](https://pkg.go.dev/debug/dwarf@go1.27.5) | [`debug.object`](surface.md#testing-logging-and-tools) |
| [`debug/elf`](https://pkg.go.dev/debug/elf@go1.27.5) | [`debug.object`](surface.md#testing-logging-and-tools) |
| [`debug/gosym`](https://pkg.go.dev/debug/gosym@go1.27.5) | [left out](surface.md#other-areas) |
| [`debug/macho`](https://pkg.go.dev/debug/macho@go1.27.5) | [`debug.object`](surface.md#testing-logging-and-tools) |
| [`debug/pe`](https://pkg.go.dev/debug/pe@go1.27.5) | [`debug.object`](surface.md#testing-logging-and-tools) |
| [`debug/plan9obj`](https://pkg.go.dev/debug/plan9obj@go1.27.5) | [left out](surface.md#other-areas) |
| [`embed`](https://pkg.go.dev/embed@go1.27.5) | [`fs.embed`](surface.md#input-output-files-and-paths) |
| [`encoding`](https://pkg.go.dev/encoding@go1.27.5) | [`encoding`](surface.md#encodings) |
| [`encoding/ascii85`](https://pkg.go.dev/encoding/ascii85@go1.27.5) | [`encoding.base64`](surface.md#encodings) |
| [`encoding/asn1`](https://pkg.go.dev/encoding/asn1@go1.27.5) | [`encoding.asn1`](surface.md#encodings) |
| [`encoding/base32`](https://pkg.go.dev/encoding/base32@go1.27.5) | [`encoding.base64`](surface.md#encodings) |
| [`encoding/base64`](https://pkg.go.dev/encoding/base64@go1.27.5) | [`encoding.base64`](surface.md#encodings) |
| [`encoding/binary`](https://pkg.go.dev/encoding/binary@go1.27.5) | [`encoding.binary`](surface.md#encodings) |
| [`encoding/csv`](https://pkg.go.dev/encoding/csv@go1.27.5) | [`encoding.csv`](surface.md#encodings) |
| [`encoding/gob`](https://pkg.go.dev/encoding/gob@go1.27.5) | [left out](surface.md#other-areas) |
| [`encoding/hex`](https://pkg.go.dev/encoding/hex@go1.27.5) | [`encoding.hex`](surface.md#encodings) |
| [`encoding/json`](https://pkg.go.dev/encoding/json@go1.27.5) | [`encoding.json`](surface.md#encodings) |
| [`encoding/json/jsontext`](https://pkg.go.dev/encoding/json/jsontext@go1.27.5) | [`encoding.json`](surface.md#encodings) |
| [`encoding/json/v2`](https://pkg.go.dev/encoding/json/v2@go1.27.5) | [`encoding.json`](surface.md#encodings) |
| [`encoding/pem`](https://pkg.go.dev/encoding/pem@go1.27.5) | [`encoding.pem`](surface.md#encodings) |
| [`encoding/xml`](https://pkg.go.dev/encoding/xml@go1.27.5) | [`encoding.xml`](surface.md#encodings) |
| [`errors`](https://pkg.go.dev/errors@go1.27.5) | [`error`](surface.md#values-and-functions) |
| [`expvar`](https://pkg.go.dev/expvar@go1.27.5) | [`metrics`](surface.md#testing-logging-and-tools) |
| [`flag`](https://pkg.go.dev/flag@go1.27.5) | [`flags`](surface.md#processes-and-the-system) |
| [`fmt`](https://pkg.go.dev/fmt@go1.27.5) | [`fmt`](surface.md#text) |
| [`go/ast`](https://pkg.go.dev/go/ast@go1.27.5) | [`syntax`](surface.md#testing-logging-and-tools) |
| [`go/build`](https://pkg.go.dev/go/build@go1.27.5) | [`build`](surface.md#testing-logging-and-tools) |
| [`go/build/constraint`](https://pkg.go.dev/go/build/constraint@go1.27.5) | [`syntax`](surface.md#testing-logging-and-tools) |
| [`go/constant`](https://pkg.go.dev/go/constant@go1.27.5) | [`syntax`](surface.md#testing-logging-and-tools) |
| [`go/doc`](https://pkg.go.dev/go/doc@go1.27.5) | [`doc`](surface.md#testing-logging-and-tools) |
| [`go/doc/comment`](https://pkg.go.dev/go/doc/comment@go1.27.5) | [`syntax`](surface.md#testing-logging-and-tools) |
| [`go/format`](https://pkg.go.dev/go/format@go1.27.5) | [`syntax`](surface.md#testing-logging-and-tools) |
| [`go/importer`](https://pkg.go.dev/go/importer@go1.27.5) | [`syntax`](surface.md#testing-logging-and-tools) |
| [`go/parser`](https://pkg.go.dev/go/parser@go1.27.5) | [`syntax`](surface.md#testing-logging-and-tools) |
| [`go/printer`](https://pkg.go.dev/go/printer@go1.27.5) | [`syntax`](surface.md#testing-logging-and-tools) |
| [`go/scanner`](https://pkg.go.dev/go/scanner@go1.27.5) | [`syntax`](surface.md#testing-logging-and-tools) |
| [`go/token`](https://pkg.go.dev/go/token@go1.27.5) | [`syntax`](surface.md#testing-logging-and-tools) |
| [`go/types`](https://pkg.go.dev/go/types@go1.27.5) | [`syntax`](surface.md#testing-logging-and-tools) |
| [`go/version`](https://pkg.go.dev/go/version@go1.27.5) | [left out](surface.md#other-areas) |
| [`hash`](https://pkg.go.dev/hash@go1.27.5) | [`hash`](surface.md#collections-iteration-and-sorting) |
| [`hash/adler32`](https://pkg.go.dev/hash/adler32@go1.27.5) | [`checksum`](surface.md#checksums-compression-and-archives) |
| [`hash/crc32`](https://pkg.go.dev/hash/crc32@go1.27.5) | [`checksum`](surface.md#checksums-compression-and-archives) |
| [`hash/crc64`](https://pkg.go.dev/hash/crc64@go1.27.5) | [`checksum`](surface.md#checksums-compression-and-archives) |
| [`hash/fnv`](https://pkg.go.dev/hash/fnv@go1.27.5) | [`hash`](surface.md#collections-iteration-and-sorting) |
| [`hash/maphash`](https://pkg.go.dev/hash/maphash@go1.27.5) | [`hash`](surface.md#collections-iteration-and-sorting) |
| [`html`](https://pkg.go.dev/html@go1.27.5) | [`encoding.html`](surface.md#encodings) |
| [`html/template`](https://pkg.go.dev/html/template@go1.27.5) | [`encoding.html.template`](surface.md#encodings) |
| [`image`](https://pkg.go.dev/image@go1.27.5) | [`image`](surface.md#images-and-databases) |
| [`image/color`](https://pkg.go.dev/image/color@go1.27.5) | [`image`](surface.md#images-and-databases) |
| [`image/color/palette`](https://pkg.go.dev/image/color/palette@go1.27.5) | [`image`](surface.md#images-and-databases) |
| [`image/draw`](https://pkg.go.dev/image/draw@go1.27.5) | [`image`](surface.md#images-and-databases) |
| [`image/gif`](https://pkg.go.dev/image/gif@go1.27.5) | [`image.gif`](surface.md#images-and-databases) |
| [`image/jpeg`](https://pkg.go.dev/image/jpeg@go1.27.5) | [`image.jpeg`](surface.md#images-and-databases) |
| [`image/png`](https://pkg.go.dev/image/png@go1.27.5) | [`image.png`](surface.md#images-and-databases) |
| [`index/suffixarray`](https://pkg.go.dev/index/suffixarray@go1.27.5) | [`text.suffix`](surface.md#text) |
| [`io`](https://pkg.go.dev/io@go1.27.5) | [`io`](surface.md#input-output-files-and-paths) |
| [`io/fs`](https://pkg.go.dev/io/fs@go1.27.5) | [`fs`](surface.md#input-output-files-and-paths) |
| [`io/ioutil`](https://pkg.go.dev/io/ioutil@go1.27.5) | [`io`](surface.md#input-output-files-and-paths) |
| [`iter`](https://pkg.go.dev/iter@go1.27.5) | [`iter`](surface.md#collections-iteration-and-sorting) |
| [`log`](https://pkg.go.dev/log@go1.27.5) | [`log`](surface.md#testing-logging-and-tools) |
| [`log/slog`](https://pkg.go.dev/log/slog@go1.27.5) | [`log`](surface.md#testing-logging-and-tools) |
| [`log/syslog`](https://pkg.go.dev/log/syslog@go1.27.5) | [`log`](surface.md#testing-logging-and-tools) |
| [`maps`](https://pkg.go.dev/maps@go1.27.5) | [`map`](surface.md#collections-iteration-and-sorting) |
| [`math`](https://pkg.go.dev/math@go1.27.5) | [`math`](surface.md#numbers) |
| [`math/big`](https://pkg.go.dev/math/big@go1.27.5) | [`num.big`](surface.md#numbers) |
| [`math/bits`](https://pkg.go.dev/math/bits@go1.27.5) | [`num.bits`](surface.md#numbers) |
| [`math/cmplx`](https://pkg.go.dev/math/cmplx@go1.27.5) | [`num.complex`](surface.md#numbers) |
| [`math/rand`](https://pkg.go.dev/math/rand@go1.27.5) | [`random`](surface.md#numbers) |
| [`math/rand/v2`](https://pkg.go.dev/math/rand/v2@go1.27.5) | [`random`](surface.md#numbers) |
| [`mime`](https://pkg.go.dev/mime@go1.27.5) | [`encoding.mime`](surface.md#encodings) |
| [`mime/multipart`](https://pkg.go.dev/mime/multipart@go1.27.5) | [`encoding.mime`](surface.md#encodings) |
| [`mime/quotedprintable`](https://pkg.go.dev/mime/quotedprintable@go1.27.5) | [`encoding.mime`](surface.md#encodings) |
| [`net`](https://pkg.go.dev/net@go1.27.5) | [`net`](surface.md#networking), [`net.resolve`](surface.md#networking) |
| [`net/http`](https://pkg.go.dev/net/http@go1.27.5) | [`net.http`](surface.md#networking) |
| [`net/http/cgi`](https://pkg.go.dev/net/http/cgi@go1.27.5) | [`net.http.gateway`](surface.md#networking) |
| [`net/http/cookiejar`](https://pkg.go.dev/net/http/cookiejar@go1.27.5) | [`net.http.cookie`](surface.md#networking) |
| [`net/http/fcgi`](https://pkg.go.dev/net/http/fcgi@go1.27.5) | [`net.http.gateway`](surface.md#networking) |
| [`net/http/httptest`](https://pkg.go.dev/net/http/httptest@go1.27.5) | [`testing.fake`](surface.md#testing-logging-and-tools) |
| [`net/http/httptrace`](https://pkg.go.dev/net/http/httptrace@go1.27.5) | [`net.http`](surface.md#networking) |
| [`net/http/httputil`](https://pkg.go.dev/net/http/httputil@go1.27.5) | [`net.http`](surface.md#networking) |
| [`net/http/pprof`](https://pkg.go.dev/net/http/pprof@go1.27.5) | [`inspect`](surface.md#testing-logging-and-tools) |
| [`net/mail`](https://pkg.go.dev/net/mail@go1.27.5) | [`encoding.mime`](surface.md#encodings) |
| [`net/netip`](https://pkg.go.dev/net/netip@go1.27.5) | [`net.address`](surface.md#networking) |
| [`net/rpc`](https://pkg.go.dev/net/rpc@go1.27.5) | [`net.rpc`](surface.md#networking) |
| [`net/rpc/jsonrpc`](https://pkg.go.dev/net/rpc/jsonrpc@go1.27.5) | [`net.rpc`](surface.md#networking) |
| [`net/smtp`](https://pkg.go.dev/net/smtp@go1.27.5) | [`net.smtp`](surface.md#networking) |
| [`net/textproto`](https://pkg.go.dev/net/textproto@go1.27.5) | [`net.line`](surface.md#networking) |
| [`net/url`](https://pkg.go.dev/net/url@go1.27.5) | [`net.url`](surface.md#networking) |
| [`os`](https://pkg.go.dev/os@go1.27.5) | [`fs`](surface.md#input-output-files-and-paths), [`process`](surface.md#processes-and-the-system) |
| [`os/exec`](https://pkg.go.dev/os/exec@go1.27.5) | [`process.command`](surface.md#processes-and-the-system) |
| [`os/signal`](https://pkg.go.dev/os/signal@go1.27.5) | [`process.signal`](surface.md#processes-and-the-system) |
| [`os/user`](https://pkg.go.dev/os/user@go1.27.5) | [`os.user`](surface.md#processes-and-the-system) |
| [`path`](https://pkg.go.dev/path@go1.27.5) | [`fs.path`](surface.md#input-output-files-and-paths) |
| [`path/filepath`](https://pkg.go.dev/path/filepath@go1.27.5) | [`fs.path`](surface.md#input-output-files-and-paths) |
| [`plugin`](https://pkg.go.dev/plugin@go1.27.5) | [`ffi.library`](surface.md#processes-and-the-system) |
| [`reflect`](https://pkg.go.dev/reflect@go1.27.5) | [`reflect`](surface.md#testing-logging-and-tools) |
| [`regexp`](https://pkg.go.dev/regexp@go1.27.5) | [`regex`](surface.md#text) |
| [`regexp/syntax`](https://pkg.go.dev/regexp/syntax@go1.27.5) | [`regex`](surface.md#text) |
| [`runtime`](https://pkg.go.dev/runtime@go1.27.5) | [`os`](surface.md#processes-and-the-system), [replaced](surface.md#replaced-shapes) |
| [`runtime/cgo`](https://pkg.go.dev/runtime/cgo@go1.27.5) | [`ffi`](surface.md#processes-and-the-system) |
| [`runtime/coverage`](https://pkg.go.dev/runtime/coverage@go1.27.5) | [`inspect`](surface.md#testing-logging-and-tools) |
| [`runtime/debug`](https://pkg.go.dev/runtime/debug@go1.27.5) | [`inspect`](surface.md#testing-logging-and-tools) |
| [`runtime/metrics`](https://pkg.go.dev/runtime/metrics@go1.27.5) | [`metrics`](surface.md#testing-logging-and-tools) |
| [`runtime/pprof`](https://pkg.go.dev/runtime/pprof@go1.27.5) | [`inspect`](surface.md#testing-logging-and-tools) |
| [`runtime/race`](https://pkg.go.dev/runtime/race@go1.27.5) | [left out](surface.md#other-areas) |
| [`runtime/secret`](https://pkg.go.dev/runtime/secret@go1.27.5) | [`crypto`](surface.md#cryptography) |
| [`runtime/trace`](https://pkg.go.dev/runtime/trace@go1.27.5) | [`inspect`](surface.md#testing-logging-and-tools) |
| [`simd`](https://pkg.go.dev/simd@go1.27.5) | [`simd`](surface.md#memory) |
| [`simd/archsimd`](https://pkg.go.dev/simd/archsimd@go1.27.5) | [`simd`](surface.md#memory) |
| [`slices`](https://pkg.go.dev/slices@go1.27.5) | [`slice`](surface.md#collections-iteration-and-sorting), [`slice.sort`](surface.md#collections-iteration-and-sorting) |
| [`sort`](https://pkg.go.dev/sort@go1.27.5) | [`slice.sort`](surface.md#collections-iteration-and-sorting) |
| [`strconv`](https://pkg.go.dev/strconv@go1.27.5) | [`parse`](surface.md#text) |
| [`strings`](https://pkg.go.dev/strings@go1.27.5) | [`text`](surface.md#text) |
| [`structs`](https://pkg.go.dev/structs@go1.27.5) | [`mem`](surface.md#memory) |
| [`sync`](https://pkg.go.dev/sync@go1.27.5) | [`sync`](surface.md#concurrency) |
| [`sync/atomic`](https://pkg.go.dev/sync/atomic@go1.27.5) | [`sync.atomic`](surface.md#concurrency) |
| [`syscall`](https://pkg.go.dev/syscall@go1.27.5) | [`os`](surface.md#processes-and-the-system) |
| [`syscall/js`](https://pkg.go.dev/syscall/js@go1.27.5) | [`web`](surface.md#testing-logging-and-tools) |
| [`testing`](https://pkg.go.dev/testing@go1.27.5) | [`testing`](surface.md#testing-logging-and-tools) |
| [`testing/cryptotest`](https://pkg.go.dev/testing/cryptotest@go1.27.5) | [`crypto`](surface.md#cryptography) |
| [`testing/fstest`](https://pkg.go.dev/testing/fstest@go1.27.5) | [`testing.fake`](surface.md#testing-logging-and-tools) |
| [`testing/iotest`](https://pkg.go.dev/testing/iotest@go1.27.5) | [`testing.fake`](surface.md#testing-logging-and-tools) |
| [`testing/quick`](https://pkg.go.dev/testing/quick@go1.27.5) | [`testing`](surface.md#testing-logging-and-tools) |
| [`testing/slogtest`](https://pkg.go.dev/testing/slogtest@go1.27.5) | [`testing.fake`](surface.md#testing-logging-and-tools) |
| [`testing/synctest`](https://pkg.go.dev/testing/synctest@go1.27.5) | [`testing`](surface.md#testing-logging-and-tools) |
| [`text/scanner`](https://pkg.go.dev/text/scanner@go1.27.5) | [`text.scan`](surface.md#text) |
| [`text/tabwriter`](https://pkg.go.dev/text/tabwriter@go1.27.5) | [`text.table`](surface.md#text) |
| [`text/template`](https://pkg.go.dev/text/template@go1.27.5) | [`text.template`](surface.md#text) |
| [`text/template/parse`](https://pkg.go.dev/text/template/parse@go1.27.5) | [`text.template`](surface.md#text) |
| [`time`](https://pkg.go.dev/time@go1.27.5) | [`time`](surface.md#time), [`time.calendar`](surface.md#time) |
| [`time/tzdata`](https://pkg.go.dev/time/tzdata@go1.27.5) | [`time.zone`](surface.md#time) |
| [`unicode`](https://pkg.go.dev/unicode@go1.27.5) | [`text.unicode`](surface.md#text) |
| [`unicode/utf16`](https://pkg.go.dev/unicode/utf16@go1.27.5) | [`text.utf16`](surface.md#text) |
| [`unicode/utf8`](https://pkg.go.dev/unicode/utf8@go1.27.5) | [`text.utf8`](surface.md#text) |
| [`unique`](https://pkg.go.dev/unique@go1.27.5) | [`intern`](surface.md#collections-iteration-and-sorting) |
| [`unsafe`](https://pkg.go.dev/unsafe@go1.27.5) | [`ptr`](surface.md#memory) |
| [`uuid`](https://pkg.go.dev/uuid@go1.27.5) | [`uuid`](surface.md#numbers) |
| [`weak`](https://pkg.go.dev/weak@go1.27.5) | [`rc`](surface.md#memory) |
