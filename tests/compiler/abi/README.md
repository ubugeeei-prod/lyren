# C boundary probes

Suite 44 of the [native replay](../native/) runs [replay.lyr](replay.lyr).
[tools.lyr](tools.lyr) holds its builders and the run helpers. The suite builds
twelve programs from the [C profile modules](../../../lyren/compiler/backends/native/abi/README.md)
and the [Wasm boundary modules](../../../lyren/compiler/backends/wasm/abi/README.md),
each compiled by the suite's C0 and run once with
[abi.jsonl](../../../lyren/.x/tests/abi.jsonl) on stdin. The object
program's stdin continues with one NUL byte and the checked-in seed
[linux0.static](../../../lyren/bootstrap/b0/native/#first-boot-on-linux), an ELF64 x86-64
executable. That of the capability and view programs continues with one NUL
byte and the modules that the two Wasm emitters write for a single Halt,
each after its length in four bytes. Each run must exit 0 with empty stderr
and its listing must match its file. Separate units keep each below C0's
source limit.

[join.sh](../../../.x/join.sh) closes each file of the profile as the module
that its path names. A program's own files stand behind `--`, so they form one
module: first the file with its `main` and every import, last the text helpers
of [words.lyr](words.lyr).

| Program | Modules | Files before words.lyr | Listing |
| --- | --- | --- | --- |
| Records and calls | abi.lyr, abi/records.lyr, abi/calls.lyr | [probes.lyr](probes.lyr), [calls.lyr](calls.lyr) | [rows.txt](rows.txt) |
| Spans and status results | abi.lyr, abi/records.lyr, abi/spans.lyr, abi/status.lyr | [spans.lyr](spans.lyr), [status.lyr](status.lyr) | [spans.txt](spans.txt) |
| Objects | abi.lyr, abi/objects.lyr | [objects.lyr](objects.lyr) | [objects.txt](objects.txt) |
| Callbacks | abi.lyr, abi/callbacks.lyr | [callbacks.lyr](callbacks.lyr) | [callbacks.txt](callbacks.txt) |
| Transfers | abi.lyr, abi/transfers.lyr | [transfers.lyr](transfers.lyr) | [transfers.txt](transfers.txt) |
| Peer declarations | abi.lyr, abi/calls.lyr, abi/peers.lyr | [bindings.lyr](bindings.lyr) | [bindings.txt](bindings.txt) |
| Binding selection | abi.lyr, abi/calls.lyr, abi/selection.lyr | [resolutions.lyr](resolutions.lyr) | [resolutions.txt](resolutions.txt) |
| C strings | abi.lyr, abi/strings.lyr | [strings.lyr](strings.lyr) | [strings.txt](strings.txt) |
| Host capabilities | abi.lyr, abi/calls.lyr, abi/selection.lyr and, of the Wasm backend, abi/sections.lyr, abi/imports.lyr | [capabilities.lyr](capabilities.lyr) | [capabilities.txt](capabilities.txt) |
| Views of a memory | abi.lyr and, of the Wasm backend, abi/sections.lyr, abi/views.lyr | [views.lyr](views.lyr) | [views.txt](views.txt) |
| Resource handles | abi.lyr and, of the Wasm backend, abi/handles.lyr | [handles.lyr](handles.lyr) | [handles.txt](handles.txt) |
| Component worlds | abi.lyr and, of the Wasm backend, abi/worlds.lyr | [worlds.lyr](worlds.lyr) | [worlds.txt](worlds.txt) |

Each program prints every row's id followed by checked or pending. A row
checked by one program is pending in the others. A checked row spells
what the modules observe in the words of its row and must equal the
row's expect exactly. Otherwise the probes print the observation and
trap. A probe runs on both named native targets and prints one
observation when they agree, or each target's when they do not. Then
each program prints its adjacent cases and the number of rows it checked.

| Row | Program | Probe |
| --- | --- | --- |
| `abi_record` | Records | Offsets, size and alignment of header(u8,u32) |
| `abi_layout` | Records | The header contract with count claimed at offset 1 |
| `abi_padding` | Records | The header image 01ffffff28000000, padding bytes ff |
| `abi_bad_bool` | Records | Byte 2 lifted as a Boolean |
| `abi_reg` | Records | ly_change on x86_64-linux-none: each member's register bits at the call and the return, values from `change` in [calls.lyr](calls.lyr), and padding inside those registers |
| `abi_sret` | Records | ly_change on thumbv7m-none-eabi: where the result lives and where the argument's members sit |
| `abi_pointer` | Spans | One u32 at the board's peripheral window 0x40000000 wanted as RAM |
| `abi_length` | Spans | A null span of one u8 |
| `abi_empty` | Spans | A null span of no u8 |
| `abi_overflow` | Spans | 1073741824 u32 at the board's SRAM 0x20000000 |
| `abi_status` | Spans | Status -1 taken from a callee of the header with every slot byte 0xa5: whether the slot keeps the sentinel and whether a value comes out |
| `abi_target` | Objects | linux0.static, which must serve x86_64-linux-none, offered to a thumbv7m-none-eabi binding |
| `abi_callback` | Callbacks | A registration revoked with no call in flight, then a call through its handle |
| `abi_quiesce` | Callbacks | A call begins, the registration is revoked while it is in flight, a second call is asked for, then the first returns |
| `abi_owner` | Transfers | The receiver fails and gives the span back, then asks to release it |
| `abi_release` | Transfers | The receiver takes the span, releases it, then asks again |
| `abi_throw` | Peer declarations | A C++ function with C linkage, taking and returning a u32, that lets an exception escape |
| `abi_panic` | Peer declarations | The same function in Rust, whose panic unwinds |
| `abi_zig` | Peer declarations | A Zig function with C calls taking a slice |
| `abi_cpp` | Peer declarations | A C++ function with C linkage taking a std::string by value |
| `abi_excluded` | Binding selection | ly_change exported for Linux and a board specialization importing ly_board_read, resolved for Linux |
| `abi_mismatch` | Binding selection | ly_take exported with an owned span and imported as a borrowed span and a callback, whose homes on Linux agree |
| `abi_wasm` | Views of a memory | Four bytes at offset 0 of a memory with one page |
| `abi_grow` | Views of a memory | A view of those bytes used after the memory grew from one page to two, then the same bytes taken again |
| `abi_wit` | Resource handles | A call that gets a borrow handle and returns without dropping it |
| `abi_version` | Component worlds | An import of version 2.4.2 of an interface that the world locks at 1.4.2, next to an import of 1.4.2 |

`change` is the provider of the [peer fixtures](../../../lyren/.x/tests/interop/README.md)
written in S0. It flips the low bit of the tag and adds 2 to the count,
so tag 1 count 40 returns tag 0 count 42.

A span row passes only when the descriptor is refused for the row's own
reason: a null address with elements, a byte length beyond 32 bits or a
device region. A refusal for any other reason keeps its words and traps.
On the board a null u8 span lies in read-only flash, so a lifting without
the null rule would still reject it, as RAM of the wrong permission.
Likewise `abi_target` passes only when the class or the machine refuses
the object, never its flags.

The adjacent records show tail padding, flat placement of (u8,u8,u32)
where nested pairs would take 12 bytes, the address width and members
the board lacks: u64, f32 and f64. They also show an empty record,
an unsupported width, and 1023 and 1024 members around the member limit.
The adjacent contracts accept the header claims in either order and
reject a moved, repeated, unknown or unclaimed member, an extra claim,
and a wrong alignment or size. The adjacent images read the header with
zero padding, reject one byte short and one byte long, read and reject
a Boolean member, read a u64 above 2^32 and a negative i32, and lift
bytes 0, 1 and 255.

The adjacent calls list every argument's homes, then the result's, on
both targets: ly_add, the header both ways, records of two and three
eightbytes, SSE and mixed eightbytes, seven integer arguments, a record
that no longer fits in registers followed by an integer that still
does, nine doubles, a result in memory before six integers, a header
split between r3 and the stack, the stack after that split, a header
after four words, results of four and five bytes, Booleans and
addresses, and 127 and 128 parameters around the limit. The board
refuses each 64-bit or floating value.

The adjacent spans use the board of the freestanding scenarios, 64 KiB
of read-only flash at 0, 16 KiB of SRAM at 0x20000000 and the
peripheral window at 0x40000000, and one 4 GiB mapping at 0x7f0000000000
on x86-64. They show a nonnull empty span, a null span of 2^32 - 1
elements, the first and the last word of SRAM, a misaligned address, a
byte length that fits with a last byte that does not, a span crossing
the end of SRAM, the top word of the address space, device bytes as
device and as RAM, flash as read-only and as RAM, a u64 element on the
board, an address beyond 32 bits, a 4 GiB view on x86-64, 2^61 u64, a
last byte past 2^64 and a misaligned u64.

The adjacent status results take status 0 with a header in the slot,
statuses 1 and -2^31 with the sentinel, a Boolean payload of 2 and a
short slot. They hand a success to a sentinel slot, which keeps its
padding bytes 0xa5, failures 22 and 0, a tag of 256, a (u32,bool)
payload whose second value is 2, so the valid count is not written
either, and a slot one byte too long. The adjacent calls add fallible
signatures: the output pointer after one u32, none without a payload,
the pointer on the stack after six u32 on x86-64, and 127 parameters
plus the pointer refused. Last, a span after five u32 shows its address
and length as two parameters: in r9 and on the stack on x86-64, where a
record of the two would go whole to the stack, and on the board's stack
after the fifth word. A span after 125 u32 makes 127 parameters, and one
after 126 is refused. A callback crosses the same way, its code pointer
then its context: before a u32, in rdi and rsi or r0 and r1, after five
u32, in r9 and on the stack or on the board's stack, and after 125 and
126 u32 around the limit. Invoked, it takes its context first, in rdi or
r0, then its own u32. An owned span takes four parameters, alone in rdi
to rcx or r0 to r3, after four u32 in r8, r9 and the stack or on the
board's stack, and after 123 and 124 u32 around the limit, and its
release function takes the context, the address and a length of the
target's width.

The adjacent objects offer the seed to both targets, its header patched
into a shared object and cut to 63 bytes, then ELF32 headers built byte
by byte from the Arm ELF fields: relocatable and executable EABI5, the
soft-float and hard-float flags, EABI4, big endian, i386, a shared
object, header version 0 and a Mach-O magic.

The adjacent callback requests show a call and its return on a live
registration, a revocation with no call in flight, which releases the
context at once, a second revocation and a return without a call, both
refused, a call and a revocation through slot 1 of a one-slot registry
and a call through slot 2^32 - 1, all unknown, and a registration into a
full registry, refused, as is one while the only slot drains a call. The
handle of an ended registration is unknown once its slot is taken again,
and the new handle, of generation 2, is admitted. When two calls are in
flight at the revocation, the first return leaves one draining, and only
the second releases the context. At the limits, a handle of generation 0
for a slot never taken is unknown, not revoked, and a slot that took
2^32 - 2 registrations takes one more, of generation 2^32 - 1, but is
retired after it, so registering is refused rather than issuing
generation 0 again. A registry of 153,391,691 slots, whose bytes would
wrap to one slot, refuses every registration.

The adjacent transfer requests show a release before any decision,
refused as not taken, a second decision in each order, refused, and a
second and third release, both refused as released. Two spans keep their
own state, so releasing one leaves the other's release with its own
words, and a span above 2^32 keeps every high word through its release.
A span passed on to a callee gives its parts in the order of the C
parameters. When the callee takes it the release is refused as moved on,
and when the callee refuses it the span is as before the pass: an
offered span still refuses a release as not taken and can be given back,
and a taken one admits its release. While the pass is in flight a
decision, a release and a second pass are refused as passing on. A span
that moved on refuses decisions as decided and passes as moved on, a
return reported with no pass in flight is refused as nothing passed, a
span given back or released cannot be passed, and a span above 2^32
passes every high word.

The adjacent declarations bind a C++ function whose wrapper catches its
exception, a standard-layout header and a Rust function whose panic
aborts, each lowered on x86_64-linux-none. They refuse C++ linkage,
before an escaping exception too, a C++ class, a Rust Vec, reference,
enum without repr and trait object as the result, a Zig error union as
the result and a struct of Zig's default layout. An exception is refused
before a slice, a slice after a u32 is parameter 2, a declaration with
no result and no parameters binds, and 127 parameters bind where 128 are
refused.

The adjacent selections resolve the abi_excluded pair for the board,
where the import is selected and the export excluded, and refuse a board
import of a u64, which does not lower there, even when Linux is
selected. They refuse a Linux binding with the board's convention, a
symbol starting with a digit, an empty symbol and two exports of
ly_change. The adjacent fingerprints accept ly_change exported and
imported alike, an export for Linux beside an import of the same symbol
on the board, an import without an export, owned spans on both sides and
registered callbacks on both sides, and refuse a u32 against a record of
one u32, a u32 against an i32 and a callback that ly_watch registers but
its import passes as borrowed for the call, in the same homes. An import
before its export is refused at its own position, and 256 bindings are
refused before any check. The adjacent error protocols accept ly_poll
with a status on both sides and refuse a status with a u32 payload
imported as a u32 result and a status without a payload imported as a
void result. A status with a payload after 126 parameters binds, since
its output pointer is the 127th, and after 127 it does not lower.

The adjacent C strings resolve UTF-8 strings of 32 accessible bytes on
both sides and refuse an import as raw bytes, one with 16 accessible
bytes and one as a plain address, although each crosses in rdi alike.
The listing of calls lowers a C string as one address and counts it as
one parameter toward the limit, returns a C string result in rax or r0,
and refuses one as a status payload. The adjacent resolutions bind C
string results on both sides and refuse one imported as an address and
one that may be null imported as never null. The last one resolves 255
bindings of distinct symbols, as many as the limit allows.

No row names a C string, so the string program checks none and lists
adjacent strings only. From C, ASCII text, a lone terminator and UTF-8
sequences of two, three and four bytes become their text, and a byte after
the terminator is never read. A string without a zero byte among its
accessible bytes, or with none accessible, is refused as unterminated. A
lone continuation byte, overlong forms of two, three and four bytes, a
surrogate, a sequence cut by the terminator and a value above U+10FFFF are
refused at their first byte, and raw bytes are not checked. Into C, text
is written with its terminator; an interior zero byte, ill-formed UTF-8
and an output one byte short are refused, and the output, filled with aa,
shows that a refusal writes nothing.

No row is about host capabilities either. The capability program keeps
native linkage apart from what a module takes of its host. The import of
ly_add resolves with nothing granted, since `selection.resolve` has no such
input, and the runs of [add_call.lyr](add_call.lyr) below link it into a
static executable. The WASI command imports two functions of Preview 1, so
it is refused with nothing granted, with either function alone, with the
byte I/O of the core module, and with fd_read under a shorter name or
another module name, with one input or with an i64. Only both functions as
the command declares them resolve. The core module needs `env.read` and
`env.write` in the same way, and the functions of Preview 1 do not serve it.

Then come modules that no emitter writes. One without imports resolves, and
so does one that imports a function of every lane between sections that do
not matter here. An imported memory is no function. The others are
malformed: a type or an import beyond the count of its section, a type that
is no function, a module name that leaves its section or is cut in its
length, a second import section, an unknown section, a count that the section
cannot hold or that has more than 32 bits, a cut module, a cut header, a
component and another magic word. So is an import after a type that takes a
reference, in one byte or in two. A reader that took the second kind for one
byte, as it takes a lane, would look for the type of the import in the wrong
place and could find one that is granted.

The adjacent views take spans around the end of one page, of the largest
memory and of one without pages. Four bytes at 2^32 - 2, whose end wraps to
offset 2, are outside, and all but one byte of 4 GiB are inside. A view is
stale after growth, also by no page, and after a run of the guest. A growth
past the limit is refused and leaves the view as it was. At the last age,
which stands for 2^32 - 1 such events, no view is taken, and another event
leaves the age there. A shared memory, one with 64-bit offsets and two
memories are outside Core32. A limit below the first size, more than 65,536
pages and a byte too many or too few make the module malformed, and an empty
section is no memory. The WASI command starts with 17 pages and grows to 32
at most, its I/O vector at 0x108000 is inside, and the byte after its last
page is only inside once it has grown. The core module cannot grow.

The adjacent handles follow the
[Canonical ABI](https://github.com/WebAssembly/component-model/blob/main/design/mvp/CanonicalABI.md)
on a table with two slots. A borrow that is dropped lets its call return,
and one that is left holds up its own call only, at whichever index it is.
It cannot be given away, and dropping it twice is refused. An own handle
stays after a call and can be given away or dropped once. While it is lent
it can be neither, so the same handle cannot be borrowed and given away in
one call. A borrow can be lent on, and a loan ends once. A handle to another
type of resource is refused by each request, and so are index 0, an index
with no handle and indices past the table. Index 0 is tried beside a handle,
since its slot holds what the table counts and could pass for one. A third
handle is refused as full. Of two freed indices the last one comes back
first.

The adjacent imports bind to a world of six names. An interface binds only
with the version that is locked, not with a later or earlier patch, another
minor or another major version. One interface is locked in two versions and
binds with both. A preview release and a build bind only when the whole
version is the same. A name that is shorter or longer than one of the world
is another interface. A name without three numbers is unversioned, as is one
with a leading zero or a fourth number, and the module name of Preview 1.
Such a name does not bind even to a world that has it.

Expected values come from the row's expect and, for adjacent cases, from
the rules in [35-abi.md](../../../lyren/.x/spec/35-abi.md#native), the
[board contract](../../../lyren/.x/spec/36-freestanding.md#board-contract),
section 3.2.3 of the [System V AMD64 psABI](https://gitlab.com/x86-psABIs/x86-64-ABI)
and stages A to C of [AAPCS32](https://github.com/ARM-software/abi-aa/blob/main/aapcs32/aapcs32.rst).
The C declarations in the peer fixtures assert the same header size,
alignment and offset.

`abi_reg` and `abi_sret` are checked at the lowering: the homes are the
lowering's decisions and the values come from running `change`. The span
rows are checked at `spans.lift` with regions; the export adapter below
copies a span with the checks that need none. `abi_status` checks the
slot rules with a status the probe supplies, not one a foreign callee
returned. `abi_callback` and `abi_quiesce` are checked at the registry:
`abi_callback` passes only when the call is rejected for the revocation
itself, and `abi_quiesce` only for the whole trace its words describe,
the first call admitted, the revocation leaving it draining, the second
call rejected and the context released at the return. A registry that
released the context at the revocation, or kept a revoked registration
live, makes them trap. `abi_owner` and `abi_release` are checked at the
transfer record: `abi_owner` passes only when the receiver's release
after its failure is refused because the span went back to its caller,
and `abi_release` only for the transfer, one release with the span's own
function, context, address and length, and a second request refused as
released. A record that never marks the span released admits the second
request and makes `abi_release` trap. The four declaration rows are
checked at `peers.check`, each only for its own refusal: `abi_throw` for
the escaping exception, `abi_zig` for the slice at parameter 1 and
`abi_cpp` for the container there, which give reject. `abi_panic`'s
expect, invalid, names what an unwinding panic would make of the
program; the check refuses the declaration for that reason. A check that
let exceptions escape binds the thrower and makes `abi_throw` trap.
`abi_excluded` and `abi_mismatch` are checked at `selection.resolve`:
`abi_excluded` passes only when Linux selects the export alone and
excludes one binding, and `abi_mismatch` only when both signatures put 8
bytes in rdi, rsi, rdx and rcx and the import is refused for its
fingerprint. A fingerprint that took a borrowed span for an owned one
resolves the pair and makes `abi_mismatch` trap. `abi_wasm` and `abi_grow`
are checked at the view: `abi_wasm` passes only when offset 0 and length 4
come back, and `abi_grow` only when the use after growth is refused as stale
although the span is still inside, which taking it again shows. A check that
took offset zero for null, or a view that growth left alone, makes them
trap. `abi_wit` is checked at the table: it passes only when the return is
refused for the borrow that is left at its index, not for a borrow that was
never made. `abi_version` is checked at the world: it passes only when the
locked version binds and the other one is refused with the name that the
world locks.

## Calls across the SysV boundary on x86-64

After the listings, the replay runs ly_change and ly_add of the
[peer fixtures](../../../lyren/.x/tests/interop/README.md) on the
processor in both directions, as the fixtures ask, then `seven`, whose
seventh argument travels on the stack, `measure`, whose 20-byte result
travels through memory, `tally`, which takes that record on the stack,
`outer`, an export that calls an import, `keep`, which allocates,
`grow`, whose 12-byte record travels in two registers each way, `add64`,
whose u64 values are two words each in Lyren code, `negate` and `swap`,
whose floating values travel in SSE registers, `digest`, which passes a
span, `note`, `ready` and `bell`, whose C signatures return void or take
no parameters, `each`, which calls a callback from C, `ingest`, which
takes an owned span and records it with abi/transfers.lyr, `hook`, which
keeps a callback from C in the registry of abi/callbacks.lyr, `again`,
whose callback calls it again from inside the call, `relay`, which
passes a callback from C on to C, `forward`, which passes an owned span
from C on to C, `lend`, which passes a function of its own to C as a
callback, `settle`, which releases a span that its C callee refused, and
`greet`, which takes a C string from C and, in greet_call.lyr, passes one
to C, `spell`, which passes one to a callback from C, and `label`, which
gets one back from C. ingest, hook, forward, settle, greet, greet_call,
spell and label_call each import the module that they use. A test
binder, the C0 core sources followed by
[export_entry.lyr](export_entry.lyr), compiles a program and writes the
relocated B0 index of its subject, the first of `change`, `add`,
`seven`, `measure`, `tally`, `outer`, `keep`, `grow`, `add64`, `negate`,
`swap`, `digest`, `note`, `ready`, `bell`, `each`, `ingest`, `hook`,
`again`, `relay`, `forward`, `lend`, `settle`, `greet`, `spell` and
`label` that it defines, the widths of its input and result and the
indices of `inner`, `callback`, `callback_code` and `inner_release`, or
0 for each, before the image. The backend under test, `lower3`, turns
the image into an ordinary static ELF. [peers.lyr](peers.lyr), joined
after the callers of [callers.lyr](callers.lyr), writes each peer from the
psABI, not from `calls.lower`, and [adapter.lyr](adapter.lyr), linked with
the modules, checks the widths against the subject's C signature and
links the ELF with the peers. The peers stay out of the linker's unit.

| Direction | Program | Peer | Runs |
| --- | --- | --- | --- |
| Export | [change.lyr](change.lyr) | A 99-byte caller as the entry point. It puts tag 1 count 40 in rdi with 0xffffff in the padding bits 8 to 31, and sentinels in rbx and rbp, then calls the adapter that `exports.emit` emits for `change`. It exits 0 when rbx and rbp survive, al is 0 and bits 32 to 63 of rax hold the expected count, and 3 otherwise. | Expecting 42 exits 0, expecting 43 exits 3 |
| Import | [call.lyr](call.lyr) | A 25-byte provider of ly_change that adds an increment to the count. `change`'s first block jumps to the adapter that `imports.emit` emits, which calls the provider. main writes the tag and the count's low byte. | Increment 2 writes 00 2a, increment 3 writes 00 2b |
| Export | [add.lyr](add.lyr) | A 91-byte caller with 2^32 - 1 in edi, 2 in esi and the same sentinels. It exits 0 when they survive and eax holds the expected sum, and 3 otherwise. | Expecting 1 exits 0, expecting 2 exits 3 |
| Import | [add_call.lyr](add_call.lyr) | A 5-byte provider, `lea eax, [rdi + rsi + increment]`. main writes the low byte of the sum of 2^32 - 1 and 2. | Increment 0 writes 01, increment 1 writes 02 |
| Export | [seven.lyr](seven.lyr) | A 125-byte caller passing 1 to 6 in registers and 7 on the stack, after `sub rsp, 8` so that rsp is aligned at the call. `seven` weighs them a + 2b + ... + 7g, which any two swapped arguments change. | Expecting 140 exits 0, expecting 141 exits 3 |
| Import | [seven_call.lyr](seven_call.lyr) | A 39-byte provider computing the same weights, the seventh from the stack above its return address, plus an increment. | Increment 0 writes 8c, increment 1 writes 8d |
| Export | [measure.lyr](measure.lyr) | A 182-byte caller that fills 32 bytes of its stack with a5, passes their address in rdi, 30 in esi and 7 in edx, with the sentinels. It exits 0 when they survive, rax returns the address, the record holds 37, 23, the expected product, 4, the half 2 at offset 16 and false at 18, and the four bytes after it are still a5, and 3 otherwise. | Expecting 210 exits 0, expecting 211 exits 3 |
| Import | [measure_call.lyr](measure_call.lyr) | A 48-byte provider that stores the six members of `measure (7, 30)` at rdi, the sum plus an increment, the remainder with `mov [rdi + 16], dx` and below with `setb`, and returns rdi in rax. main writes each member's low byte and the remainder's high byte, which a load wider than the half would push past 255 and trap. | Increment 0 writes 25 e9 d2 00 07 00 01, increment 1 writes 26 e9 d2 00 07 00 01 |
| Export | [tally.lyr](tally.lyr) | A 130-byte caller that puts measure's record of 37, 23, 210, 4, the half 2 and true in its stack area, with ff in the padding byte, and the sentinels. `tally` weighs the members 1 to 6. It exits 0 when the sentinels survive and eax is 0x2e9 with the expected low byte, and 3 otherwise. | Expecting e9 exits 0, expecting ea exits 3 |
| Import | [tally_call.lyr](tally_call.lyr) | A 52-byte provider that weighs the same record above its return address, the half and the Boolean with `movzx`, plus an increment. main writes the result's low byte. | Increment 0 writes e9, increment 1 writes ea |
| Import | [tally_wide.lyr](tally_wide.lyr) | The same provider, with a remainder of 65536 in main's record. | The adapter traps before the call: exit 1, nothing written |
| Export | [keep.lyr](keep.lyr) | An 88-byte caller as `outer`'s, passing 1000. `keep` allocates four bytes, stores 1000 in two of them and adds the size to what it reads back. Its `main` writes M. | Expecting 0x3ec exits 0 and writes nothing, expecting 0x3ed exits 3 |
| Both | [outer.lyr](outer.lyr) | An 88-byte caller of `outer`'s export adapter passing 20, and a 19-byte provider of `inner`, whose first block jumps to an import adapter. The provider returns twice its argument when rsp + 8 is a multiple of 16 on entry, as at any psABI call, and 1000 otherwise. `outer` adds one. | Expecting 41 exits 0, expecting 42 exits 3 |
| Export | [grow.lyr](grow.lyr) | A 129-byte caller passing x 3, y 5 and width 100 in rdi, height 200 in esi with ff in the upper half of rsi, the padding of the second eightbyte, and 7 in edx with ff above it, with the sentinels. `grow` returns x, y + 1, width + 7 and height + 14. It exits 0 when the sentinels survive, rax holds 3, 6 and 107 and edx the expected height, and 3 otherwise. | Expecting d6 exits 0, expecting d7 exits 3 |
| Import | [grow_call.lyr](grow_call.lyr) | A 28-byte provider that adds 0x10000 and the amount shifted by 32 to rdi for rax, and returns the height plus twice the amount and an increment in edx. main writes each member. | Increment 0 writes 03 06 6b d6, increment 1 writes 03 06 6b d7 |
| Export | [grow.lyr](grow.lyr) | The grow caller with y 65535, so `grow`'s y + 1 does not fit the record's half. | The adapter traps before it returns: exit 1 |
| Import | [measure_call.lyr](measure_call.lyr) | The measure provider with `mov al, 2` in place of `setb al`, so below is 2. | The adapter traps at the Boolean: exit 1, nothing written |
| Export | [add64.lyr](add64.lyr) | A 106-byte caller passing 2^32 + 2^32 - 1 in rdi and 1 in rsi, with the sentinels. `add64` adds the low words and carries into the high ones. It exits 0 when the sentinels survive and rax is 2^33 with the expected byte in bits 32 to 39, and 3 otherwise. | Expecting 2 exits 0, expecting 3 exits 3 |
| Import | [add64_call.lyr](add64_call.lyr) | A 9-byte provider, `lea rax, [rdi + rsi]` plus an increment. main writes the low bytes of the result's low and high words. | Increment 0 writes 00 02, increment 1 writes 01 02 |
| Export | [negate.lyr](negate.lyr) | A 111-byte caller that puts 1.5 in xmm0 with `movq` and the sentinels. `negate` adds 2^31 to the double's high word. It exits 0 when the sentinels survive and xmm0 holds -1.5 with the expected top byte, and 3 otherwise. | Expecting bf exits 0, expecting c0 exits 3 |
| Import | [negate_call.lyr](negate_call.lyr) | A 20-byte provider, `xorpd xmm0` with the sign bit moved into xmm1, whose low byte is an increment. main writes the low byte of the result's low word and the top byte of its high word. | Increment 0 writes 00 bf, increment 1 writes 01 bf |
| Export | [swap.lyr](swap.lyr) | A 111-byte caller that puts the floats 1 and 2 together in xmm0. `swap` returns them the other way round. It exits 0 when the sentinels survive and xmm0 holds 2 and 1 with the expected top byte, and 3 otherwise. | Expecting 3f exits 0, expecting 3e exits 3 |
| Import | [swap_call.lyr](swap_call.lyr) | A 19-byte provider, `rol` of xmm0's eightbyte by 32 through rax, plus an increment. main writes the first float's low and top bytes and the second's top byte. | Increment 0 writes 00 40 3f, increment 1 writes 01 40 3f |
| Import | [digest_call.lyr](digest_call.lyr) | A 24-byte provider of `digest (seed, data)`, a u32 in edi and a span of u8 in rsi and rdx, that adds the seed and each byte with `movzx`, plus an increment. main digests "Lyren" from 3, an allocation of 200 and 100 from 0, and an empty value from 7, and writes each result's two low bytes. | Increment 0 writes 0d 02 2c 01 07 00, increment 1 writes 0e 02 2d 01 08 00 |
| Export | [digest.lyr](digest.lyr) | A 114-byte caller that puts "Lyren" and three bytes ff on its stack and passes 3 in edi, the address in rsi and 5 in edx, with the sentinels. `digest` adds the seed and each byte of the copy that its export adapter made in the arena. | Expecting 0x20d exits 0, expecting 0x20e exits 3 |
| Export | [digest.lyr](digest.lyr) | The digest caller with a null address and length 0, seed 7. | The canonical empty value: 7 comes back, exit 0 |
| Export | [digest.lyr](digest.lyr) | The digest caller with a null address and length 1. | The adapter traps before reading a byte: exit 1 |
| Import | [digest_late.lyr](digest_late.lyr) | A 38-byte provider of `digest` after five u32, which take rdi to r8, so the span's address arrives in r9 and its length in the stack word above the return address. It adds the five words and each byte, plus an increment. main digests "Lyren" and an empty value after 1 to 5. | Increment 0 writes 19 02 0f 00, increment 1 writes 1a 02 10 00 |
| Export | [note.lyr](note.lyr) | An 81-byte caller of `void ly_note (uint32_t)` passing a byte in edi, with the sentinels. `note` writes it. It exits 0 when the sentinels survive, and 3 otherwise. | Passing 4c writes L and exits 0, passing 4d writes M |
| Export | [ready.lyr](ready.lyr) | An 86-byte caller of `uint32_t ly_ready (void)` with 0xffffffff in edi and the sentinels. `ready` adds 42 to the word that stands for no parameters. It exits 0 when the sentinels survive and eax holds the expected value, and 3 otherwise. | Expecting 42 exits 0, expecting 43 exits 3 |
| Import | [bell_call.lyr](bell_call.lyr) | A 29-byte provider of `void ly_bell (void)` that writes edi plus 0x41 plus an increment with the write system call, which leaves 1 in rax. main passes 7 to `bell` and writes the result. | Increment 0 writes 41 00, increment 1 writes 42 00 |
| Both | [each.lyr](each.lyr) | A 133-byte caller of `uint32_t ly_each (uint32_t (*code) (void *, uint32_t), void *context, uint32_t n)` passing its own 24-byte callback in rdi, a context holding 10 on its stack in rsi and 4 in edx, with the sentinels. `each` sums `inner` over 0 to n - 1, and inner's first block jumps to the adapter that `imports.invoke` emits, which calls the code pointer with the context first. The callback returns its argument times the u32 at its context plus one when rsp + 8 is a multiple of 16 on entry, and 1000 otherwise. It exits 0 when the sentinels survive and eax holds the expected sum, and 3 otherwise. | Expecting 64 exits 0, expecting 65 exits 3 |
| Both | [each.lyr](each.lyr) | The each caller with a null code pointer and n 4. | The adapter traps before the first call: exit 1, no fault |
| Both | [each.lyr](each.lyr) | The each caller with a null code pointer and n 0. | Never invoked: 0 comes back, exit 0 |
| Both | [ingest.lyr](ingest.lyr) | A 201-byte caller of `int32_t ly_ingest (uint8_t *address, size_t length, void *context, void (*release) (void *, void *, size_t))` passing the frame 05 "Lyren" on its stack, a context of a release count, an address and a length, and its own 11-byte release function, which counts its calls and records its arguments, with the sentinels. `ingest` records the frame with abi/transfers.lyr and takes a frame whose first byte counts the bytes after it, returning 0, or gives it back with 22. Then it closes the frame twice: the record admits one release of a taken frame, through `inner`, whose first block jumps to the adapter that `imports.invoke` emits for the release function, and refuses the rest. The caller exits 3 unless the sentinels survive and eax is the expected status; after a failure it requires that nothing released the frame and releases it itself. It exits 0 when exactly one release ran with the frame's address and length 6. | Expecting 0 exits 0, expecting 22 exits 3 |
| Both | [ingest.lyr](ingest.lyr) | The ingest caller with 06 as the frame's count. | 22 comes back, the record refuses both closes, and the caller's release is the only one: exit 0 |
| Both | [again.lyr](again.lyr) | A 141-byte caller of `uint32_t ly_again (uint32_t (*code) (void *, uint32_t), void *context, uint32_t n)` passing its own 28-byte callback in rdi, a count of 0 on its stack as the context in rsi and 4 in edx, with the sentinels. `again` adds n to what `inner` gives for n - 1, and inner's first block jumps to the adapter that `imports.invoke` emits. The callback counts its calls and calls the export adapter again with itself, the context and its argument, so the exports for 3, 2, 1 and 0 each run inside the import of the one before. The caller exits 0 when the sentinels survive, eax holds the expected sum and the callback ran 4 times, and 3 otherwise. | Expecting 10 exits 0, expecting 11 exits 3 |
| Both | [relay.lyr](relay.lyr) | The each caller, and a 10-byte provider of `uint32_t ly_apply` with each's signature that moves the code pointer from rdi to rax, the context to rdi and x to esi, then jumps to rax. `relay` passes the callback it got and 4 to `inner`, whose first block jumps to the import adapter of ly_apply, and adds one. | Expecting 42 exits 0, expecting 43 exits 3 |
| Both | [forward.lyr](forward.lyr) | The ingest caller, and a 25-byte provider of `int32_t ly_store` with ingest's signature that calls the release function in rcx with the context from rdx, the address from rdi and the length from rsi, after `sub rsp, 8`, and returns 0. `forward` records the frame with abi/transfers.lyr, passes it on to `inner`, whose first block jumps to the import adapter of ly_store, and returns 0 when ly_store succeeds. | Expecting 0 exits 0, expecting 22 exits 3 |
| Both | [forward.lyr](forward.lyr) | The ingest caller, and a 6-byte provider of ly_store that returns 22 and leaves the frame alone. `forward` gives the frame back with 22. | The caller's release is the only one: exit 0 |
| Both | [lend.lyr](lend.lyr) | The outer caller passing 20, and relay's ly_apply, which jumps through the code pointer in rdi with the context and x. `lend` gets the code pointer of `callback`'s export adapter from `callback_code`, whose first block jumps to a 57-byte stub, and passes it with a null context and 20 to `inner`, whose first block jumps to the import adapter of ly_apply. `callback` gives 3x + 1 inside the import's call, and `lend` adds one. | Expecting 62 exits 0, expecting 63 exits 3 |
| Both | [settle.lyr](settle.lyr) | The ingest caller, and forward's ly_store, which releases the frame. `settle` records and takes the frame, passes it on to `inner`, the import adapter of ly_store, and returns 0; the record then refuses its own release, since the frame moved on. | Expecting 0 exits 0, expecting 22 exits 3 |
| Both | [settle.lyr](settle.lyr) | The ingest caller, and the refusing ly_store. The frame is still `settle`'s own, so it releases it through `inner_release`, whose first block jumps to a second adapter, the one that `imports.invoke` emits for the release function, and returns 0. | One release, of the caller's frame: exit 0 |
| Export | [greet.lyr](greet.lyr) | A 104-byte caller of `uint32_t ly_greet (const char *name)`, declared UTF-8 with 8 accessible bytes, that puts "Lyren", a zero byte and two bytes ff on its stack and passes their address in rdi, with the sentinels. The export adapter copies the 8 bytes into the arena, and `greet` lifts them with `strings.lift`, giving the text's length, 200 without a terminator, or 100 plus the offset of ill-formed UTF-8. | Expecting 5 exits 0, expecting 6 exits 3 |
| Export | [greet.lyr](greet.lyr) | The greet caller with "Lyren!!!", no zero byte among the 8. | 200 comes back: exit 0 |
| Export | [greet.lyr](greet.lyr) | The greet caller with a byte ff at offset 2, before the terminator. | 102 comes back: exit 0 |
| Export | [greet.lyr](greet.lyr) | The greet caller with a null address. | The adapter traps before reading a byte: exit 1 |
| Export | [greet.lyr](greet.lyr) | The greet caller with "Lyren", behind a declaration where a null address stands for no name. | 5 comes back, as without it: exit 0 |
| Export | [greet.lyr](greet.lyr) | The greet caller with a null address behind that declaration. | The adapter gives the empty value, and greet answers 0: exit 0 |
| Import | [greet_call.lyr](greet_call.lyr) | A 16-byte provider of ly_greet that counts the bytes before the zero byte at rdi, plus an increment. main lowers "Lyren" into 8 bytes and "Lyren!!" into 16 with `strings.lower` and writes what each call gives, then passes "Lyren!!!" in 16, whose terminator lies past the 8 accessible bytes. | Increment 0 writes 05 07, increment 1 writes 06 08, then the adapter traps before the third call: exit 1 |
| Import | [greet_bare.lyr](greet_bare.lyr) | The same provider. main passes the literal "Lyren", which holds no zero byte. | The adapter traps before the call: exit 1, nothing written |
| Import | [greet_none.lyr](greet_none.lyr) | A 27-byte provider of ly_greet, declared so that a null address stands for no name, that answers 99 for a null address and otherwise counts as greet's does, plus an increment. main passes "Lyren" lowered into 8 bytes, then the empty value. | Increment 0 writes 05 63, increment 1 writes 06 63 |
| Both | [spell.lyr](spell.lyr) | A 119-byte caller of `uint32_t ly_spell (uint32_t (*code) (void *, const char *), void *context)`, each's without n, passing its own 15-byte callback in rdi and a context holding 10 on its stack in rsi, with the sentinels. `spell` lowers "Lyren" into 8 bytes and passes it to `inner`, whose first block jumps to the adapter that `imports.invoke` emits, which places the context in rdi and, after its scan, the name's address in rsi. The callback returns the name's length plus the u32 at its context, and `spell` adds one. | Expecting 16 exits 0, expecting 17 exits 3 |
| Import | [label_call.lyr](label_call.lyr) | A 16-byte provider of `const char *ly_label (void)`, declared UTF-8 with 8 accessible bytes, that returns the address of "Lyren", a zero byte and "!!" after its `ret`, with the parameter in place of the zero byte. The import adapter copies the 8 bytes into the arena, and main lifts them with `strings.lift` and writes the length, 200 without a terminator, or 100 plus the offset of ill-formed UTF-8. | Parameter 0 writes 05, parameter 1 writes c8 |
| Import | [label_call.lyr](label_call.lyr) | A 3-byte provider that returns a null address. | The adapter traps after the call: exit 1, nothing written |
| Import | [label_call.lyr](label_call.lyr) | The 16-byte provider behind a declaration where a null address stands for no string. | Writes 05, as without it |
| Import | [label_call.lyr](label_call.lyr) | The 3-byte null provider behind that declaration. | The adapter gives the empty value and main writes 00: exit 0 |
| Both | [hook.lyr](hook.lyr) | A 118-byte caller of `uint32_t ly_hook (uint32_t (*code) (void *, uint32_t), void *context, uint32_t n)` passing its own 5-byte callback in rdi, a count of 0 on its stack as the context in rsi and 3 in edx, with the sentinels. `hook` registers the callback, offers it event 0 through `inner`, whose first block jumps to the adapter that `imports.invoke` emits, revokes it, then offers events 1 and 2, which the registry rejects. The callback counts its calls at its context. The caller exits 0 when the sentinels survive, eax holds the expected number of calls and the callback ran exactly once, and 3 otherwise. | Expecting 1 exits 0, expecting 3 exits 3 |

The second run of each pair shows that the comparison or the provider
actually runs: a test that never compares, or a stub body returning 01 28
or 00, cannot pass. A trap in an adapter or in Lyren code exits
1. This is the hardware side of `abi_reg`: the register bits there are
what a SysV caller and a SysV callee actually exchange with Lyren code.
`seven`, `measure` and `tally` are the hardware side of the listing's
adjacent calls with a stack argument, with a result through rdi returned
in rax and with a record on the stack. `outer` checks the stack alignment
that the two adapters hand each other through B0 code. Every export run
links a foreign entry, and `keep` shows what that means for
`abi_archive`: no Lyren startup runs, since `main` writes nothing, and
the adapter itself gives the arena its first cursor, so allocation works.
`add64` passes u64 values, which an address would cross the same way.
`digest` lends Lyren bytes to C code as a span: a literal and an
allocation both arrive as native addresses, and an empty value arrives
with length 0, so the provider reads no byte of it. After five words the
span's address and length split between r9 and the stack, the
processor's side of the adjacent call that a record of the two would
not match. Exported, `digest` takes a span from C as a copy in the
arena, the processor's side of `abi_empty`, a null span with length 0
as the empty value, and of `abi_length`, a null span with length 1
refused before any access. The adapters do not take the S0 type `()`, so
`note`, `ready` and `bell` each have a word that stands for no parameters
or no result, and the runs show that it never crosses: `note` returns
after the adapter drops its word, `ready` sees 0 rather than the caller's
edi, and `bell`'s provider sees edi cleared rather than main's 7, while
main sees 0 rather than the 1 in rax. `each` is the processor's side of passing a callback
as a code pointer and a context, with the context the first parameter of
each invocation: the callback reads through its first argument, so the
other order would fault rather than give a sum. `ingest` is the
processor's side of `abi_release`, a successful transfer whose receiver
releases once with the matching function and the original address and
length, and of `abi_owner`, a failed transfer after which only the caller
releases: ingest closes the frame twice on either path, and a record that
admitted more than one release, or one after giving the frame back, would
make the caller count two. `hook` is the processor's side of
`abi_callback`: after the revocation no call reaches C, so a registry
that kept admitting calls would make the callback run three times. The
listing checks the row at the registry itself. `again` calls back into
Lyren code from C: each level keeps n on the operand stack and its
return address on the return stack while the callback runs, so an export
adapter that started the two stacks afresh inside an import would write
over the levels that wait, and the sum would not be 10. `relay` passes a
callback from C on to C: the provider jumps through rdi, so the code
pointer and the context in each other's registers would send it into the
stack, and the callback reads 10 through its context and checks the
stack's alignment, so 42 comes back only when both arrive whole.
`forward` passes an owned span from C on to C with its origin: ly_store
releases it with the caller's own function, context, address and length,
so a part in another register would call another address or release
another span, and the caller counts exactly one release on either path,
ly_store's after a success, its own after the refusal. `lend` passes a
function of Lyren code to C: 62 comes back only when the stub gives the
address of callback's export adapter, the import puts it in rdi, and
that adapter, entered by C inside the import's call, continues above the
waiting frames and finds the context and 20 in rdi and esi. `settle`
links two adapters behind two functions of one subject, the import of
ly_store and the invocation of the release function: with the refusing
ly_store the caller counts one release only when the record still admits
settle's own after the failed pass, and the second adapter puts the
context, address and length in rdi, rsi and rdx. `greet` takes a C string
from C as the copy of exactly the bytes that its declaration makes
accessible: the bytes ff after the terminator are copied but never read,
"Lyren!!!" is refused as unterminated, which a copy past the 8 bytes
could have ended with a later zero, and a null address never reaches
Lyren code. Into C, the provider reads up to the terminator, so it sees
"Lyren!!" whole only when the adapter's scan reaches the last accessible
byte, and the two traps show that the scan stops at the declared bytes
and at the bytes value's own size, past which the arena may hold a zero.
`spell` scans its name after the invocation adapter has placed the
context in rdi, which the scan uses: 16 comes back only when the scan
gives rdi back and the name arrives in rsi. `label` gets a C string back
from C: the copy stops at the 8 declared bytes, past which the adapter's
own code starts with 81 and holds zero bytes, so a copy that reached one
of them would find a terminator and write 108 for the ill-formed 81.

Every step shares one 64 KiB scratch buffer. C0 never frees its
983,040-byte arena, and running out of it also exits 1 without a
message, so a new run copies only the binder's 28 bytes it keeps.

## Run the probes by hand

On Apple silicon, build `c0` from `compiler.b0` with the Mac lowerer as in
[Darwin ARM64 object generation](../../../lyren/compiler/backends/native/darwin_arm64.md),
then run from the repository root:

```
n=lyren/compiler/backends/native t=tests/compiler/abi
bash .x/join.sh $n/abi.lyr $n/abi/records.lyr $n/abi/calls.lyr \
  -- $t/probes.lyr $t/calls.lyr $t/words.lyr > "$work/abi.lyr"
"$work/c0" < "$work/abi.lyr" > "$work/abi.b0"
"$tools/lower" < "$work/abi.b0" > "$work/abi.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/abi" "$work/abi.o"
"$work/abi" < lyren/.x/tests/abi.jsonl | cmp - $t/rows.txt
```

The table of programs above gives the modules and files of the others, which
are joined in the same order, and their listings. The modules of the Wasm
backend lie in `lyren/compiler/backends/wasm` and follow the native ones. The
object program reads `abi.jsonl`, one NUL byte and
`lyren/bootstrap/b0/native/linux0.static`. For the capability and view
programs build `wasi1` and `wasm1` as
[the backend](../../../lyren/compiler/backends/wasm/) says and give each the
image `LB0\x01` with five zero bytes after it. The programs read
`abi.jsonl`, one NUL byte, then for the module of `wasi1` and that of
`wasm1` the length in four bytes, the lowest first, and the module.

The linked executables run only on Linux x86-64, but their bytes can be
checked anywhere. Build three more programs the same way: the test
binder from the C0 core sources followed by `$t/export_entry.lyr`,
the peers from `$t/callers.lyr` and `$t/peers.lyr`, the test linker from
the modules `abi`, `abi/calls`, `abi/x64`, `abi/x64/exports`, `abi/x64/pack`
and `abi/x64/imports` and then `$t/adapter.lyr`, and a Linux lowerer from
`linux_x64.lyr` and `lower_entry.lyr`. Then, for a subject program, a
mode, a subject byte and a parameter byte as in `$t/replay.lyr`, with the
binder's seven words first:

```
"$work/binder" < $t/grow.lyr > "$work/grow.bound"
tail -c +29 "$work/grow.bound" | "$work/lower-linux" > "$work/grow.elf"
printf 'eg\326' > "$work/lead"
"$work/peers" < "$work/lead" > "$work/peers.out"
head -c 28 "$work/grow.bound" | cat "$work/lead" - "$work/peers.out" \
  "$work/grow.elf" | "$work/linker" > "$work/grow-exported"
od -A d -t x1 -j "$(( $(wc -c < "$work/grow.elf") + 129 ))" "$work/grow-exported"
```

The last command prints the export adapter after the 129-byte caller. A
change that must not alter an adapter can compare the linked files with
`cmp` before and after. `hook` uses the registry, `ingest`, `forward`
and `settle` record their span and `greet` lifts or lowers a C string,
so give the binder the modules `abi` and `abi/callbacks`,
`abi/transfers` or `abi/strings`, then `$t/hook.lyr`, `$t/ingest.lyr`,
`$t/forward.lyr`, `$t/settle.lyr`, `$t/greet.lyr`, `$t/greet_call.lyr`,
`$t/spell.lyr` or `$t/label_call.lyr`, joined in that order. For `lend`
the linker places callback's export adapter, then the 57-byte stub that
gives its code pointer, at the end, and for `settle` the adapter that
invokes the release function, after inner's.

## Pending rows

- `abi_archive` needs a library that a foreign linker accepts. The Linux
  lowerer writes static executables only, no relocatable object and no
  archive. This suite's linker appends the adapters to such an image, which
  still holds the startup of the image, although no foreign entry runs it.
  `keep` above shows as much as can be seen that way.
- `abi_lto` needs a transformation that could break the rule. No function
  records the CPU features that its code needs, so the inliners of
  [B0](../../../lyren/compiler/inspect/README.md#inlining) and of
  [Coda](../../../coda/graph/README.md#passes-on-calls) have no requirement to
  keep, and no pass works across linked units.
