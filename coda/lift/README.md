# Programs of C0 as modules

C0 compiles S0 to a [B0 image](../../lyren/bootstrap/b0/README.md). The lifter translates a B0 image into a [Coda](../graph/README.md) module so every repository tool can run in the Coda interpreter, pass through Coda optimizations, and lower to a [native target](../arch/README.md) without changing C0.

```sh
lyr build //coda/lift:lift --profile release
lyr build //coda/graph:evaluate --profile release
lyr build //coda/graph:verify --profile dev
lyr build //coda/graph:coda_asm --profile release
P=.work/release/coda
"$P+lift/lift" < .work/dev/coda+graph/verify.b0 > verify.cw
"$P+graph/coda_asm" < coda/examples/sum.coda > sum.cw
{ echo '600000/1000000000 main'; cat verify.cw sum.cw; } | "$P+graph/evaluate"
```

This runs `verify` on `sum.cw` and prints `return` plus `spent` (records executed).

Optional request prefixes may precede the image in the strict order `[F][M|W|I|A][E][S][R][P<pages>\n]`:

| Prefix | Effect |
| --- | --- |
| `F` | Omit `spend` instructions (no unit budget). Used by `lyr build` for [full-dialect programs](../../lyren/generate/program.md#through-coda), since [Lyren has no budget](../.x/spec/memory.md#11-budgets). |
| `M` / `W` / `I` | Target [macOS C library](#on-macos), [Windows API](#on-windows), or a [WASI command](#in-a-command-of-wasi) instead of Linux syscalls. |
| `A` | Target Linux on aarch64: the same imports with the [syscalls of that processor](arm.lyr), where `openat` and others with a folder replace the older calls that take a path. |
| `E` | Place the first allocation at the end of memory when `main` makes it first with a literal size and no call targets a head sharing that body. Subsequent allocations end before it, letting WebAssembly ([engine checks](../graph/webassembly.md#checks-that-the-engine-makes)) and [x86-64](../arch/x64/README.md#checks-that-an-access-makes) and [aarch64](../arch/aarch64/outside.md) omit bounds checks past the array. Used by `lyr build` for WebAssembly and Linux or macOS full-dialect single-array programs; programs with [workers](#workers) keep allocations at the front because workers copy used bytes from address 0. |
| `S` | Omit frame-size counting and [`room`](../.x/spec/wasm.md) when the runtime checks the stack (e.g., WebAssembly via `lyr build`). Ignored if the program calls `slack`. |
| `R` | Enable read-ahead even when the module has [process imports](#processes) that could read stdin; used by boot for [`optimize`](../graph/crew.md), whose child processes read only their own pipes. |
| `P<pages>\n` | Override the module's `memory` page count (`1..65536`) without moving the image's allocator limit (fewer pages can trap on granted memory). Changed `lyr` runs ([`optimize.lyr`](../../lyren/build/optimize.lyr)) and boot [lowerers](../machine/README.md#a-wide-turn) and [`next_generate`](../../lyren/generate/limits.md#space-and-fuel) request `P4096`; [`optimize`](../graph/groups.md#a-wide-request) gets `P8192`: `{ echo P4096; cat .work/dev/coda+graph/verify.b0; } \| "$P+lift/lift" > verify.cw`. |

## Wire v2

Output uses [Wire v2](../graph/wire.md), matching [`coda_asm`](../graph/asm.md). [out.lyr](out.lyr) records instructions while walking the image, buffering bodies until the name, signature, and constant tables (5 MiB) are finalized so any refusal stands alone before emitting bytes.

The [graph](../graph/places.lyr) holds at most 8,192 functions and imports combined. Every module has an entry (`main`) and an allocator (`alloc`), leaving up to 8,190 image functions; [lift_main.lyr](lift_main.lyr) counts only needed imports and optional helpers before walking bodies (e.g., 3 imports and 0 optional helpers leave 8,187 function slots).

If definitions exceed 4,094 (`most_unshared` in [room.lyr](room.lyr)), numbering retries once, so smaller images keep every function:
- **Body sharing ([identical.lyr](identical.lyr)):** Deduplicate called bodies of <= 64 records with identical opcodes, operands, frames, and call targets (internal jumps after the two frame records hashed/compared as offsets from the head; exclude external jumps and import stubs). Calls to earlier heads compare final retained numbers so wrappers share transitively; forward/recursive calls stay as written, and hash misses or unused copies stay separate. B0 positions and charges are preserved; the high 12 bits of each head count omitted preceding records, capping sharing if that counter would overflow. Temporary tables reuse empty value and join rows.
- **Leaf inlining:** On the same retry, a called leaf with one to four literals combined by add/sub/mul between matching frame moves expands at call sites. Reduce a right operand up to its first unconsumed operator, then combine it with the left value in B0 stack order using wrapping word arithmetic. The closing frame literal stops the walk. Require exactly one result there.
- **Constant wrappers:** The first operand may call an earlier expanded body. Including the leaf, allow at most eight frames. For each wrapper, require at most sixteen direct call sites and at most 64 for its frame count times its direct site count. Thus a four-frame chain fits at sixteen sites and an eight-frame chain at eight. This retry keeps the macOS optimizer within the existing function table. The target-marking byte saturates at seventeen calls. Entry, imports, unused functions and jump targets stay numbered. [body.lyr](body.lyr) preserves frame moves and charges the original records in separate segments. See the [limit cases](../../tests/compiler/coda/lift/README.md#boundary-cases).
- **Wrappers around numbered calls:** Prove a nullary expression returns
  one word by checking up to five operands, including a possible first
  call to an earlier proven head. Record the proof in the byte that held
  the call count. A five-operand body stays numbered. At up to eight
  ordinary sites a wrapper of up to four operands can keep that numbered
  call and expand the rest. Each operation after the call combines its
  running result with a constant on the right, so the suffix is affine.
  Evaluate it at zero and one to get the intercept and the slope modulo
  2^32. Follow at most four such wrappers back to the numbered call.
  The ordinary call path emits the inner result before applying each
  suffix. Even with zero slope the call, frame and segment boundaries
  stay. A fifth wrapper stays numbered and can start a new chain.
  On the macOS optimizer image at `128d6f4995` this reduces the counts
  from 4,083 functions and 4,090 names to 4,060 and 4,067, adding 740
  bytes to the 833,540-byte module. A limit of five saved only two
  more names at a further 1,992 bytes.
- **Tail calls to address calculations:** Keep the one-argument
  calculation and its tail caller numbered. Prove that the calculation
  saves its argument in slot zero and returns `base() + k + stride * x`,
  with or without the addition of `k`. The earlier `base` must already
  be known to return one word without arguments. A function that pushes
  a literal, releases its frame and jumps to this calculation therefore
  has the same signature as `base`. Later ordinary wrappers can use
  the existing expansion limits. Neither the jump nor the address
  calculation moves. The proof uses the same byte per head as the call
  count, after its last use. See the [limit cases](../../tests/compiler/coda/lift/README.md#boundary-cases).
- **Ordinary calls to address calculations:** On the same retry, expand
  a unary calculation at one through eight ordinary sites if the base
  has the proof above. Reuse the wrapper budgets including this frame.
  This permits at most eight frames through a constant, or four in front
  of a numbered call. Keep the entry and jump targets numbered. Save the
  operand before calling the base, then add any adjustment and the
  scaled operand modulo 2³². The original call pays for itself. Charge
  the offset and slot store before it, and the remaining records after
  it. Preserve all frame checks, even when the stride is zero. See the
  [tests](../../tests/compiler/coda/lift/README.md#boundary-cases).
- **Checked readers:** Expand a reader at one through eight ordinary
  sites. Require the exact save and reload of the arguments in order.
  With a base and a length, an earlier nullary call with the same
  depth limits supplies the index. A third argument can instead feed
  an earlier unary function. It must be an expanded leaf with no
  calls or a numbered address calculation around a proven base. The
  reader may add a constant field offset to the unary result.
  Another three-argument form computes `origin + stride * index`
  inside the reader. The origin is a literal or the same nullary call
  as above. The stride is a literal or the index is used directly. Save
  the index before computing the origin, then charge its reload and
  replay the wrapping arithmetic in [affine.lyr](affine.lyr).
  Match the whole checked byte or word read, optionally followed by a
  remainder or equality with a literal, then the matching frame
  release. Keep the arguments on the stack, charge every slot pair
  and replay the suffix through the ordinary instruction walk.
  This preserves nested frame checks, bounds tests, memory reads and
  arithmetic traps. See the
  [reader cases](../../tests/compiler/coda/lift/README.md#boundary-cases).
- **Tail forwarding:** A short function can shuffle its arguments,
  compute offsets and jump to an earlier numbered function. On the
  retry, expand it at one to eight ordinary call sites. Require at
  most 32 records, matching frame moves and an exact save of one
  to four arguments. Accept only literals, reads of the saved slots
  and wrapping addition, subtraction or multiplication. Evaluate
  the stack effect from height zero. The final height must equal the
  target's input count, from one to five.
  [identical.lyr](identical.lyr) encodes the target number above the
  existing expansion tags. [functions.lyr](functions.lyr) uses the
  wrapper's input count and waits for the target's result count.
  [affine.lyr](affine.lyr) keeps the caller's slots untouched, copying
  the new arguments down the stack after the last read. Charge the
  frame moves, slot operations, arithmetic and jump. Release the frame
  before calling the target. Its call replaces the jump and carries
  no further charge. See the
  [boundary cases](../../tests/compiler/coda/lift/README.md#boundary-cases).
  At `e41cfa736b` this recovers 20 names on both boot targets. The
  module shrinks by 748 bytes and the Linux optimizer grows by 448 bytes.
- **Affine leaves:** At one through eight ordinary call sites, expand a
  single argument used as `base + x` or `base + x * stride` modulo 2^32.
  Match the complete 11 to 17 records, including the store and load of
  slot zero and a matching frame release. The base is a literal expression
  as above. The stride is a single literal. With a single literal
  base, `base + stride * x` also fits. The slot load follows the two
  literals in this thirteen-record form. Check its slot and both
  operations before exchanging the factors. Multiplication commutes
  modulo 2^32, including when the product wraps. [affine.lyr](affine.lyr)
  uses the caller's argument directly and charges both slot operations
  without writing a caller slot. The two frame moves remain, even for a
  zero stride.
- **Interval tests:** The same retry also accepts `(x - start) <u width`
  when the slot load comes first. Match a literal start and a constant
  width of up to three literals followed by the final unsigned comparison.
  Keep the subtraction in 32 bits so intervals can cross zero. Use the
  same eight-site limit and preserve both frame moves. For the macOS
  `next_generate` image at `cd4a9b3ade`, these tests reduce the counts
  from 4,085 functions and 4,087 names to 4,072 and 4,074. This leaves
  22 of each free without growing the tables.

In [room.lyr](room.lyr), only the 125 system names need separate string-number slots; for defined functions [wire_tables.lyr](wire_tables.lyr) writes string numbers back into function rows, saving 15,884 bytes (see [boundary cases](../../tests/compiler/coda/lift/README.md)). [body.lyr](body.lyr) and [joins.lyr](joins.lyr) skip operand lists on no-op passes (literals take no instruction numbers, and only pass 2 writes operands; pass 1 still compares join values and counts segment work).

[wire.lyr](wire.lyr) deduplicates 32-bit constants in a 32,768-slot open-addressed table (at most 16,384 occupied) probing `s -> (5 * s + d) mod 32768` with odd hash-derived `d`. Because each step is odd and doubling `n` steps scales displacement by `1 + 5^n ≡ 2 (mod 4)`, the cycle length is full (32,768). After emitting the last body, [wire_tables.lyr](wire_tables.lyr) reuses the [record index](room.lyr) space: already sorted keys take one scan, `< 256` entries use heapsort, and larger tables use 4 stable low-to-high byte radix passes returning entries to their original buffer.

## What becomes of an image

A C0 image begins with 246 fixed records (a trap, seven routines, and the entry, varying only in two records around `main` by its type), followed by program functions. The lifted module names the entry `main`, the allocator `alloc`, and each function starting at record `N` as `fN`.

[image.lyr](image.lyr) checks bounds once per 5-byte little-endian record and validates every opcode, reserved operand, and target (including unreachable code), letting [body.lyr](body.lyr) skip re-checks. [room.lyr](room.lyr) holds 2 bytes per record; [functions.lyr](functions.lyr) marks function heads and marks loop-back jumps to body start on the second frame record so neither body walk re-scans for loops.

**Result-count sweep ([functions.lyr](functions.lyr)):** Because B0 images omit function return arities, the lifter sweeps [B0 opcodes](../../lyren/bootstrap/b0/) from the last function downward, tracking stack heights (`h` stored as `h + 1`; `0` = unreachable). For an op taking `t` and pushing `g`, one unsigned check verifies `0 <= h - t < 1024 - g` (safe because calls take <= 63 inputs and return < 254 words). An unresolved callee pauses that path and records `[min_caller, max_caller]` in 4,095 rows of the segment table; resolving a callee schedules lower callers in the current sweep and higher ones in the next, keeping descending order and first-refusal semantics (linear for fixed-size chains). Remaining unresolved functions never return (result byte `254`; `255` = unknown; returning >= 254 words yields `unsupported record`, while [C0 products](../../lyren/bootstrap/c0/core/README.md) have <= 62 words). Forward branch heights share space with [joins.lyr](joins.lyr) via disjoint entry tags.

**Joins, frame slots, and value stack:** A join saves the first incoming stack and marks differing positions once across later ways, tracking the lowest marked index to determine block inputs and common prefix ([`incoming.lyr`](../../tests/compiler/coda/lift/programs/incoming.lyr)). [Frame slots](values.lyr) track a prefix <= 126 bytes (2 bytes/value); out-of-prefix reads/gaps are `nothing`, and joins intersect prefix lengths. When a literal directly feeds a slot read/write without an intervening branch target, [body.lyr](body.lyr) folds the offset directly while still counting the value, stack slot, and segment charge. The [value stack](values.lyr) packs 16-bit `(height, value_count)` adjacent, adjusting by `65536 ± 1` on single ops and `65537 * n` for groups of `n >= 2` new values (writing two entries at a time, falling back to step-by-step if any limit would be exceeded).

| In the B0 image | In the Coda module |
| --- | --- |
| Frame slot or stack word | Value directly (no instruction) |
| Control-flow join / back-jump to function start | Block (inputs = differing stack words) / loop back-edge |
| Tail jump after frame end | `tail` |
| Call to non-returning function (even in tail position) | `call` followed by `trap` |
| Branch to trap | `check` |
| `get` / `put` index; `get4` / `put4` index `p` | `lt_u` size, `check`, `add`, `load8`/`store8`; for 4-byte, `i64(p + 3)` checked before `load32`/`store32` |
| Stored/written byte | `check` `< 256` before store/write |
| Sum/list word in arena | `load32` / `store32` |
| 351-record S0 bitwise-AND ([`masks.lyr`](../../lyren/bootstrap/int/masks.lyr)) | `and` |
| 92-record S0 16-bit-split multiply ([`lowering.md`](../../lyren/generate/lowering.md)) | `extend_u`, `mul`, `wrap` (low), `shr_u 32` + `wrap` (high) |
| S0 power-of-two ([`bits.lyr`](../../lyren/generate/bits.lyr)) | `shl` of literal `1` (shift mod 32) |
| Forward/backward byte or word copy loop ([copies.lyr](copies.lyr)) behind `F` | Fast path with `copy` when bounds fit and copy order has no read-after-write overlap; else original loop |
| [14 `u64` runtime functions](#words-of-64-bits) behind `F` | Single `i64` op wrapped with `extend_u`/`shl 32`/`or` and `wrap`/`shr_u 32` (no `enter`/`leave`) |
| [15 float runtime functions](#floating-numbers) behind `F` | `from_bits`, single float op, and `bits` (if float result) |
| Address-0 two-byte frame-space counter | 64,512-byte `room`, `enter N`/`leave N`, and `room` for `slack ()` |
| First allocation behind `E`; later 0-byte allocation | Literal `memory_end - size`; `load32` of arena cursor |
| Record execution units | One `spend` per segment (omitted behind `F`) |

For `copy`, the lifter tests the sign of the bitwise OR of differences (extent `count * {1,4}` in 64 bits stays `< 2^35`; distance wraps as a 32-bit word before widening); any negative difference selects the original loop ([`copied_wide.lyr`](../../tests/compiler/coda/lift/programs/copied_wide.lyr)). A segment runs atomically unless it traps, starting at function/block entries, after calls, and after single-byte I/O.

## Words of 64 bits

Because S0 has only 32-bit words, the [generator](../../lyren/generate/README.md) passes `u64` as `(low, high)` and calls [runtime_integers.lyr](../../lyren/generate/runtime_integers.lyr). Behind `F` (no budget), [wide.lyr](wide.lyr) matches exact record patterns:

| Function | Instruction |
| --- | --- |
| `wide_sum`, `wide_difference`, `wide_product` | `add`, `sub`, `mul` |
| `whole_product` (4 words) | `mul`, `mul_high_u` |
| `wide_quot`, `wide_rem` | `div_u`, `rem_u` (trap on 0) |
| `wide_below`, `wide_same` | `lt_u`, `eq` |
| `wide_and`, `wide_or`, `wide_xor` | `and`, `or`, `xor` |
| `wide_up`, `wide_down` | `shl`, `shr_u` (count mod 64) |
| `wide_at`, `wide_put` | `load64`, `store64` (behind last-byte `check`) |

Any single-record mismatch leaves the function unlifted ([`halves.lyr`](../../tests/compiler/coda/lift/programs/halves.lyr)). Division/remainder span 12 helper functions whose record shapes live in [shapes.lyr](shapes.lyr) ([`quotients.lyr`](../../tests/compiler/coda/lift/programs/quotients.lyr)). [`fold`](../graph/shorter.md#halves-of-a-word) later eliminates adjacent pack/unpack pairs.

## Floating numbers

Generated code operates on IEEE bits (`f32` = 1 word, `f64` = 2 words) via [runtime_floats.lyr](../../lyren/generate/runtime_floats.lyr), using round-to-nearest-even, subnormals, and [Coda's canonical NaN](../graph/floats.md):

| Function | Instruction |
| --- | --- |
| `f32_sum`, `f32_difference`, `f32_product`, `f32_quotient` | `fadd`, `fsub`, `fmul`, `fdiv` |
| `f32_below`, `f32_equal`, `f32_at_most` | `flt`, `feq`, `fle` |
| `f64_sum` .. `f64_at_most`, `f64_root` | Same at `f64`, plus `fsqrt` |

Each function spans up to 30 helpers; [reals.lyr](reals.lyr) stores the 49 shapes in [shapes.lyr](shapes.lyr) format. Any mismatch leaves the function unlifted. Regenerate [reals.lyr](reals.lyr) if C0 or runtime functions change (caught by [suite 62](../../tests/compiler/coda/lift/README.md)):

```sh
bash .x/join.sh tests/compiler/coda/lift/programs/reals.files > .work/reals.unit
lyr build //coda/lift:write_reals --profile release
"$(dirname "$(cat .work/boot-path)")/workspace-tools/c0_wide" < .work/reals.unit \
  | .work/release/coda/lift/write_reals > .work/reals.lyr
mv .work/reals.lyr coda/lift/reals.lyr
```

## Processes

System-calling images start with an [import table](../../lyren/compiler/backends/native/process_table.lyr) pointing to contiguous trapping stubs (checked by record range). The lifter replaces reachable stubs via [bodies.lyr](bodies.lyr), [starts.lyr](starts.lyr), [waits.lyr](waits.lyr), and [sockets.lyr](sockets.lyr), matching the [Linux process linker](../../lyren/compiler/backends/native/linux_files.lyr) (Linux x86-64 syscall numbers; LRPE indices shown; in LRP6 file ops start at 16 instead of 21):

| LRPE import | Module lowering / Linux x86-64 syscall |
| --- | --- |
| `0` `argc`, `1` `arg_is`, `5` `host_arg` | `argc`, `arg_size`, `arg_copy` (`arg_is` reserves 2 extra pages for <= 131,072-octet args) |
| `3` `select_output`, `18` `host_scratch` | No syscall: stream ID at addr 40; scratch `(addr, len)` at addrs 32, 36 |
| `4` `process_exit`, `8` `host_write` | `stop`; two bounds checks + `send` |
| `6` `host_open`, `7` `host_read`, `9` `host_close` | `2` (`open` with `O_CLOEXEC`), `0` (`read`), `3` (`close`, no EINTR retry) |
| `10`–`12` pipe / fork / `dup2`, `14` `host_wait` | `293`, `57`, `33`, `61` (`wait4`) |
| `13` `host_exec`, `19` `host_command` | `25` (`mremap`, page-size no-op to learn base addr) + `59` (`execve`, no retry; `19` reads `/proc/self/environ`) |
| `15` `host_monotonic` | [Import](../graph/imports.md) `linux 228` (`clock_gettime`) into addrs 16–31, `check` 0, two `load32` |
| `16` memfd, `17` seek, `20` lock | `319`, `8`, `73` |
| `21`–`27` mkdir/chmod/unlink/rmdir/rename/link/symlink | `83`, `90`, `87`, `84`, `82`, `86`, `88` |
| `28`–`32` stat/lstat/readlink/getdents64/getcwd | `4`, `6`, `89`, `217`, `79` |
| `33` `host_signal`, `34` `host_poll`, `35` `host_queue` | `14` (`rt_sigprocmask`) + `128` (`rt_sigtimedwait`) + `289` (`signalfd4`); `7` (`poll`, skipping trailing `(-1, 0, 0)`); `291`/`233`/`232` (`epoll`) |
| `36` `host_ring` | `425`/`426` (`io_uring`) + `25` (`mremap`); 32-bit addrs verified (memory < 2 GiB, image <= 1 GiB) |
| `37` `host_socket` | [12 socket syscalls and `ioctl`](../../lyren/compiler/backends/native/socket_process.lyr) (`41`–`54`, `72`, `16`); others return `ENOSYS` |
| `38`–`40` open/unlink/rmdir below fd | `257`, `263` (0 / `AT_REMOVEDIR`) |
| `41`–`43` [worker](#workers) spawn/join/result, `44` `host_thread` | `2052`–`2054` (x86-64 lowerer only); `186` (`gettid`) |

Imports `0`–`32` except `close` and `execve` retry on `EINTR`; later imports return it directly. Out-of-bounds slices and empty, non-NUL-terminated, or `> 32,768`-octet paths trap. Return values use the low 32-bit word (`-4095..-1` for errors). Modules are stricter than the process linker on `epoll`, `io_uring`, `getsockname`, and `socketpair` record bounds ([`edges.lyr`](../../tests/compiler/files/edges.lyr), [`starts.lyr`](../../tests/compiler/files/starts.lyr), [`waits.lyr`](../../tests/compiler/files/waits.lyr)). Only reachable imports are emitted.

For `execve`, the module adds 102 pages behind program memory (5 pages for <= 32,768 octets of args, 97 for <= 6 MiB of env); `execve`, `io_uring`, `accept`, and `fcntl` declare `!memory`. Because Coda buffers output until syscalls and [reads ahead](../system/README.md#imports), programs combining single-byte reads with imports `7, 9, 11, 12, 13, 17, 19, 34–37, 41` use a 1-byte `take` helper unless `R` is set ([`octets.lyr`](../../tests/compiler/files/octets.lyr)).

### Workers

For [worker threads](../../lyren/compiler/backends/native/workers.md), the [x86-64 lowerer](../arch/x64/README.md#workers) handles syscalls `2048+`, and [workers.lyr](workers.lyr) emits:
- Spawn (`2052`) returns `0` in the worker, which stores `1` at address 60 to mark worker mode.
- Disallowed worker imports (or fd imports targeting fds `0..2`) check address 60 and return `EPERM` (omitted when no worker is spawned).
- `emit` and `take` terminate workers with status `3` and the runtime line.
- Join packs status in the low 16 bits and length in the high 16 bits.
- In LRPE, import `37` also handles shared thread memory (`2048`–`2051`); `2055` reads the [caller's exit status](../../lyren/compiler/backends/native/workers.md#shared-memory) so a worker can stop waiting on a lock after a trap. Tested by [`lifted.lyr`](../../tests/compiler/workers/lifted.lyr).

### On macOS

Behind `M`, the module imports [C library functions](../system/README.md#functions-of-c) matching the [macOS process linker](../../lyren/compiler/backends/native/darwin_host.lyr):

| LRPE import | macOS C lowering |
| --- | --- |
| `0`, `1`, `4`, `5`, `18` | Same as Linux; for `5` (LRP4, LRP5, LRP7+), index `4294967295` with >= 4,096 bytes calls `getpid` + `proc_pidpath` |
| `3` `select_output` | Same as Linux, with [`send`](#other-programs-on-macos) |
| `6`–`9`, `12`, `14`, `20` | `open` (translated flags), `read`, `write`, `close` (no retry), `dup2`, `waitpid`, `flock` (others retry on `EINTR`) |
| `10`, `11`, `15` | `pipe` + `fcntl(F_SETFD, FD_CLOEXEC)` (closing both on failure); `fork` (once); `clock_gettime(6)` + `check 0` |
| `13`, `19` | `memcpy` (0 bytes for base addr), `_NSGetEnviron` (for `19`), `execve` (once) |
| `16`, `17` | `tmpfile` -> `fileno` -> `fcntl(F_DUPFD_CLOEXEC)` -> `fclose`; 64-bit `lseek` (once) |
| `21`–`27`, `30`, `32` | `mkdir`, `chmod`, `unlink`, `rmdir`, `rename`, `link`, `symlink`, `readlink`, `getcwd` (returns 0, not length) — all once |
| `28`–`29`, `31` | `stat`/`lstat` (first byte set to 4 = mode offset); `__getdirentries64` (first byte set to 21 = name offset; 8-byte position at addr 56) — once |
| `38`–`40` | `openat` (`0x1100100` = `O_DIRECTORY\|O_NOFOLLOW\|O_CLOEXEC`, retries); `unlinkat` (`0` / `0x80` `AT_REMOVEDIR`, once) |

Linux `AT_FDCWD` (`4294967196`) maps to `-2` (`-2` also passes through). In two-path calls (`rename`, `link`, `symlink`), only the second path is bounded to <= 32,768 octets including NUL. Linux `open` flags translate whole-word with `O_CLOEXEC` added (others return `-22` after path checks; variadic mode is handled by the [lowerer](../system/README.md#functions-of-c)):

| Linux flag | Meaning | macOS `open` flag |
| --- | --- | --- |
| `0`, `1`, `2` | Read, write, read/write | `0x1000000`, `0x1000001`, `0x1000002` |
| `193`, `577`, `1089` | Create new, truncate, append | `0x1000a01`, `0x1000601`, `0x1000209` |
| `133120`, `133697` | `O_NOFOLLOW\|O_NONBLOCK` read / trunc-write | `0x1000104`, `0x1000705` |

On `-1` errors, `__error` yields an opaque [`i64` address](../.x/spec/host.md#31-types-at-the-boundary) copied via `memcpy` (4 bytes) to address 16 and negated; buffered output flushes beforehand so `errno` is undisturbed. Slices use `write` (not `send`) to preserve `errno`; modules without `send` [ignore `SIGPIPE`](../system/README.md#how-a-program-ends).

#### Other programs on macOS

Modules using `select_output` or spawning processes include `send` and leave `SIGPIPE` default (unlike the Mac process linker, which ignores it and gets `-32`). Before `execve`, a 0-byte `send` targets stream `-1` to avoid triggering `SIGPIPE` on a closed pipe.

With no `mremap`, a 0-byte `memcpy` to address 0 returns the memory base. Argument lists use 5 pages behind memory (`host_exec` passes an empty env pointer; `host_command` copies `_NSGetEnviron` to address 16; tested by [`started.lyr`](../../tests/compiler/darwin/started.lyr)). Because macOS caps args+env at 1 MiB total, `arg_is` reserves 16 pages (also holding lists).

Every C import declares `stack` 32 KiB ([`stack.lyr`](../system/stack.lyr), [verified at startup](../system/README.md#the-stack-of-c)). Unimplemented imports fail with `unsupported import N` only if actually called; workers, multi-fd/signal waits, and sockets fall back to the [process linker](../../lyren/generate/program.md#through-coda). Single-byte readers with process imports also get a retrying `take`. Tested by [`lifted.lyr`](../../tests/compiler/darwin/lifted.lyr). The last header byte of a filter or a process is its memory in MiB up to 15, and `log2(bytes)` above that (`24` = 16 MiB through `30` = 1 GiB).

### On Windows

Behind `W`, the module imports [Windows APIs](../system/README.md#functions-of-windows) for exit and standard I/O (`4` `process_exit` -> `stop`, `7` `host_read` -> `ReadFile` once, `8` `host_write` -> `WriteFile` once); any other called import yields `unsupported import N`. `GetStdHandle` resolves fds `0..2`; other values are 32-bit handles directly. Errors map `GetLastError` via [windows.lyr](windows.lyr) to negative Linux errnos (default `EIO`); broken pipe on read signals EOF.

### In a command of WASI

Behind `I`, the module imports only [process services](../graph/imports.md#services-of-the-process) and WASI file APIs when used; see [wasi.md](wasi.md).

## What stays the same

Halting programs produce identical output and unit counts; trapping programs produce identical output (potentially paying for the full current segment); out-of-fuel programs refuse to start an unaffordable segment, matching the [Linux segment generator](../../lyren/compiler/backends/native/linux_segments.lyr).

Assumptions guaranteed by C0:
- No `bytes` address lies below 65,536 (B0 frame space, unused by modules).
- No `bytes` length exceeds memory size (for `get4`/`put4`, 64-bit `p + 3` prevents 32-bit wraparound).
- Frame slots are written on all paths before being read (otherwise refused).
- B0's 4,096-word global stack cap is preempted by C0's [frame limit](../../lyren/bootstrap/c0/core/calling-convention.md).

## Answers

On error, the lifter prints no partial module, ends with the line below, and exits with status 1:

| Answer | Meaning |
| --- | --- |
| `malformed image` | Bad prefix order, `P` page count outside `1..65536` or missing LF, invalid header, truncated/unknown record, or out-of-image branch |
| `unsupported import N` | Reached LRPE import `N` (LRP5 workers mapped to `41+`) has no lowering for [macOS](#on-macos), [Windows](#on-windows), or [WASI](#in-a-command-of-wasi) (printed as first line) |
| `unsupported record N` | Unexpected/unsupported record `N` (e.g., 1,025th stack word, 129th join word; `N = 0` means the first 246 records do not match C0) |
| `unsupported size` | Over 655,360 records, 8,190 image functions, [8,192 module names](#wire-v2), 56 imports, or per-function limits: 4,000 joins, 4,095 blocks, 16,000 segments, 60,000 values |

## Files

| File(s) | Contents |
| --- | --- |
| [lift_main.lyr](lift_main.lyr), [image.lyr](image.lyr), [imports.lyr](imports.lyr), [runtime.lyr](runtime.lyr) | Entry point (`main`/`alloc`), B0 reader/validator, prefixes and process import tables, 246 C0 runtime records and costs |
| [bodies.lyr](bodies.lyr), [calls.lyr](calls.lyr), [arm.lyr](arm.lyr), [starts.lyr](starts.lyr), [waits.lyr](waits.lyr), [sockets.lyr](sockets.lyr) | Linux process import lowerings for both processors, exec/byte-I/O helpers, waits, and sockets |
| [reasons.lyr](reasons.lyr), [windows.lyr](windows.lyr), [wasi_files.lyr](wasi_files.lyr), [wasi3_files.lyr](wasi3_files.lyr), [workers.lyr](workers.lyr) | [macOS](#on-macos) `errno`, [Windows](#on-windows) I/O and errors, WASI [Preview 1](wasi.md#files) & [0.3](wasi.md#files-with-wasi-03)/[connections](wasi.md#connections-with-wasi-03), [workers](#workers) |
| [functions.lyr](functions.lyr), [identical.lyr](identical.lyr), [affine.lyr](affine.lyr), [body.lyr](body.lyr), [joins.lyr](joins.lyr), [values.lyr](values.lyr), [piece.lyr](piece.lyr) | Function discovery/return sweep, body deduplication, affine expansion, two-pass body walk, joins, slots/stack, end-of-memory first allocation |
| [copies.lyr](copies.lyr), [wide.lyr](wide.lyr), [shapes.lyr](shapes.lyr), [reals.lyr](reals.lyr), [write_reals.lyr](write_reals.lyr) | Copy-loop fast path, [64-bit](#words-of-64-bits) & [float](#floating-numbers) pattern lifting, helper shapes and generator |
| [out.lyr](out.lyr), [codes.lyr](codes.lyr), [names.lyr](names.lyr), [origins.lyr](origins.lyr), [wire.lyr](wire.lyr), [wire_tables.lyr](wire_tables.lyr), [wire_sections.lyr](wire_sections.lyr), [refusal.lyr](refusal.lyr), [room.lyr](room.lyr) | Instruction emission, opcodes/names/imports, [Wire v2](#wire-v2) buffering, sorting, section layout, refusals, scratch memory layout |

[Suite 62](../../tests/compiler/coda/lift/README.md) compares programs as B0 images and lifted Coda modules.
