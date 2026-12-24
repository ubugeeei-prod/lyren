# C boundary records

[abi.lr](abi.lr) applies C profile 1 of
[35-abi.md](../../../.x/spec/35-abi.md#native) to records on the two named
native targets. It is plain S0, so C0 compiles it into any program that
appends it. No front end produces records or contracts yet. Callers build
them with the constructors.

```lr
let header :=
  | (_ : u32) : c_members ->
    c_member ("tag", c_unsigned 8, c_member ("count", c_unsigned 32, c_members_end))
```

| Target | Convention | Member types | Address |
| --- | --- | --- | --- |
| `linux_sysv64`, x86_64-linux-none | sysv64 | 8, 16, 32 and 64-bit integers, f32, f64 | 8 bytes |
| `board_aapcs32`, thumbv7m-none-eabi | aapcs32-base | 8, 16 and 32-bit integers | 4 bytes |

The board row follows the [board contract](../../../.x/spec/36-freestanding.md#board-contract),
which has neither 64-bit integers nor floating point. A `c_boolean`
crosses as a u8 on both targets.

## Layout

`c_lay_out (target, members)` places each member in declaration order at
the next multiple of its alignment, which equals its size. The record
aligns to its widest member and its size rounds up to that alignment.
The result is `c_laid_out` with the size, the alignment and one offset
per member, or `c_refused` with a reason and the member at fault:

| Refusal | Cause |
| --- | --- |
| `c_no_members` | An empty record |
| `c_outside_profile` | A member type the target lacks, or a width other than 8, 16, 32 or 64 |
| `c_too_many_members` | More than 1023 members, the C17 limit for one structure |

The member limit bounds the work and keeps every offset and size below
2^14, so the sums cannot overflow. Counting stops one member past the
limit.

## Contracts

[abi_records.lr](abi_records.lr) follows abi.lr and holds the contract
and image checks below, which only programs that read records need; the
adapters need the layout alone. `c_check_contract (members, laid,
contract)` compares an
[interface contract](../../../.x/spec/18-interfaces.md#interface-contracts)
with the layout of the same members. A contract claims each member's
offset by name, in any order, then the alignment and the size. It must
claim every member exactly once, since an unclaimed member could move
without changing any claimed number. The check reports the first breach:
an unknown member, more claims than members, a member claimed twice or
not at all, a moved member, then a wrong alignment or size. Its work is
at most quadratic in the member limit.

## Images

`c_read_image (target, members, laid, image)` decodes one foreign record
before any typed value exists. The image must hold exactly one record.
Only member bytes are read, so padding never matters. A Boolean member
must hold 0 or 1, as checked by `c_lift_boolean`. The values are two
words per member, low then high. Signed members keep their bits.

`c_write_image (target, members, laid, values, image)` is the inverse. It
checks every value first, so a refusal writes nothing: the image must
hold exactly one record, the values two words per member, a Boolean 0 or
1 and every value must fit its member. Then it writes member bytes only.
Padding keeps whatever the image held, which suits a native call slot.
Zero the padding before exporting a serialized image.

## Calls

[abi_calls.lr](abi_calls.lr) follows abi.lr. `c_lower (target, result,
params)` decides where each argument and the result of a C call live. A
parameter or result is a scalar or a record, and a scalar is laid out as
a record of one member. Each value becomes pieces: bytes `[from, from +
count)` in a core register, a floating register or at a byte offset of
the stack argument area. Core registers use their encoding numbers.

| Target | Arguments | Result |
| --- | --- | --- |
| `linux_sysv64` | Each eightbyte is INTEGER if it holds an integral member, otherwise SSE. INTEGER takes rdi, rsi, rdx, rcx, r8, r9 and SSE takes xmm0 to xmm7. A value over 16 bytes, or one whose eightbytes do not all fit, is copied whole to the next eightbyte of the stack, and later arguments can still use the remaining registers. | rax and rdx, xmm0 and xmm1. Over 16 bytes the caller passes the address in rdi and the callee returns it in rax. |
| `board_aapcs32` | Words go to r0 to r3 when they all fit (C.4). Otherwise the first such argument is split between the remaining registers and the stack (C.5). Every later argument goes to the stack, a word at least. | r0 up to four bytes. A larger result lives at the address the caller passes in r0, and arguments start at r1 (A.4). |

A parameter can also be `c_bytes_param`, a Lyren bytes value crossing as
a span of u8. It is lowered as two consecutive parameters, the address of
its first byte, then its length, an unsigned integer of the target's
width, as profile 1 requires. So it differs from a record of those two:
with one integer register left on `linux_sysv64`, the address takes it
and the length goes to the stack, where the record would go whole. Its
pieces are those of one argument, the address from byte 0 and the length
from the address's width on.

`c_owned_param` is an owned span of u8: the span's two parameters followed
by a context and the code pointer of a nonthrowing release function,
`void (void *context, void *address, size_t length)`, which takes the
original address and length. Its pieces are those of one argument, the
four parts an address's width apart, and it counts as four parameters.
The release function is a callback returning void whose own parameters,
`c_release_params t`, are a span's two. An owning transfer happens only
when the receiver succeeds, and then the receiver releases exactly once;
after a failure the caller keeps the span and releases it.

A parameter can be `c_callback_param (lifetime, result, params, later)`
as well, a callback whose own signature has `result` and `params`. Its
lifetime is `c_borrowed_callback`, for the call that passes it only, or
`c_registered_callback`, until the receiver's registry revokes it and its
calls in flight return, as below. The sender may free the context only
after that. Either way it is lowered as two consecutive parameters too,
its code pointer, then its context, a data address. A code pointer is a
thin pointer of the target's width and takes the same homes as an
address, while the parameter keeps it apart from data. Its pieces are
those of one argument, the code pointer from byte 0 and the context from
the address's width on. Lowering the signature does not lower the
callback's own: each invocation passes the context first, so
`c_invocation_params params` gives the parameters to lower for the call
of the callback.

`c_string_param (encoding, accessible, policy, later)` is a C string: one
parameter, the address of its first byte, lowered as an address is. Its
declaration states the encoding, how many bytes are accessible from that
address, terminator included, and whether a null address stands for no
string (`c_null_as_none`, which Lyren code sees as the empty value) or
never comes (`c_never_null`); a bound of 0 leaves no room for the
terminator, so every such string is refused as unterminated, and the
export adapter traps at a bound above 1 MiB, as for a span. The
fingerprint compares all three, so a string of another encoding, bound or
policy, or a plain address in the same register, is a different binding.
A result can be `c_returning_string (encoding, length, policy)` alike,
returned and lowered as an address. No status payload carries one, so
`c_lower_status` refuses it at the result as outside the profile.

`c_lowered` holds the result and the pieces of each argument in order.
`c_unlowered` names the position, 0 for the result or the C parameter,
with the record refusal, and `c_too_many_params` refuses more than 127
parameters, the C17 limit for one function, counting a span or a
callback as two, an owned span as four and a C string as one. The
recursion over parameters is bounded by that limit.

## Spans

[abi_spans.lr](abi_spans.lr) follows abi.lr. A span crosses as an
address, then a length in elements, each an unsigned integer of the
target's width, held as a high and a low word in `c_wide`.
`c_lift_span (target, element, regions, permission, address, length)`
checks the descriptor in this order and receives no memory, so every
refusal comes before an access:

1. Both words fit the target's width: 32 bits on the board.
2. An empty descriptor, null or not, is `c_empty_view`. It reads no
   byte. A null address with elements is refused.
3. The element type lays out on the target, and the address is a
   multiple of its alignment.
4. The length times the element size fits the width without wrapping,
   and so does the address of the last byte.
5. One region holds every byte and its permission serves the span. A
   read-only span accepts RAM. Device bytes serve device spans only.

The result is `c_bytes_at` with the first byte and the byte count, or
`c_span_refused` with the first failed check. The regions describe the
flat data address space of native profile 1. A board supplies them from
its descriptor.

## Status results

A fallible function returns a signed i32 status, zero for success, and
takes a final output pointer when a payload exists.
`c_lower_status (target, payload, params)` in abi_calls.lr lowers that
signature, so the pointer counts toward the parameter limit and takes
the next home after the last parameter. [abi_status.lr](abi_status.lr)
follows abi_records.lr and handles the slot in both directions:

| Direction | Success | Failure |
| --- | --- | --- |
| `c_take_status`, after a foreign call | Reads the payload with `c_read_image`, which can still refuse it | Returns the status without reading the slot, which the callee left untouched |
| `c_give_status`, returning to a foreign caller | Writes the payload with `c_write_image` and returns 0, or refuses without writing | Returns the status without writing. A failure with status 0 is refused, since the caller would read a slot holding no payload |

## C strings

A C string has an explicit encoding, `c_utf8` or `c_raw_bytes` of
abi.lr, an accessible length that includes its terminator, and a policy
for zero bytes inside it, as [36-freestanding.md](../../../.x/spec/36-freestanding.md#one-foreign-contract)
asks. [abi_strings.lr](abi_strings.lr) follows abi.lr and checks both
directions. Every scan stops at its image's length, so no byte past the
accessible ones is read. A binding names a C string with
`c_string_param`; the export adapter copies exactly the accessible bytes
into the arena, and the Lyren function lifts that image. The import
adapter passes the address of a bytes value only when a zero byte lies
among its first bytes, as many as it holds or as the declaration makes
accessible, whichever is fewer, so the callee never reads past either;
where a null address stands for no string, the empty value goes as one.
Lyren code makes such a value with `c_lower_cstring`. A C string result of
an import is copied like an export's parameter, from the address in rax,
before Lyren code runs again, and a null address traps unless the policy
makes it the empty value; no export returns one, since its bytes would be
lent past the return without an explicit loan.

| Request | Gives | Refuses |
| --- | --- | --- |
| `c_lift_cstring (image, encoding)`, a string from C whose accessible bytes are `image` | `c_text_of length`, the bytes before the first zero byte | `c_unterminated` without a zero byte, then `c_ill_formed at` for the first byte of UTF-8 text that does not begin a well-formed sequence |
| `c_lower_cstring (text, encoding, out)`, text into C | `c_text_of length` with text and a zero byte written to the start of `out` | `c_interior_nul at` for the first zero byte of `text`, then `c_ill_formed at`, then `c_no_room` when `out` cannot hold the terminator; a refusal writes nothing |

UTF-8 is well formed as RFC 3629 defines it: a lead byte from c2 to f4,
its second byte in the range its lead allows, which excludes overlong
forms, surrogates and values above U+10FFFF, then continuation bytes from
80 to bf, all before the terminator. Bytes after the terminator are never
read. Length-bearing spans remain the preferred crossing.

## Callbacks with a registered lifetime

A callback that Lyren code keeps beyond the call that passed it has a
registered lifetime. [abi_callbacks.lr](abi_callbacks.lr) follows abi.lr
and keeps such callbacks in a registry, a table of 28-byte slots in the
arena from `c_registry slots`. `c_register (registry, code, context)`
takes the first vacant slot and gives `c_handle (slot, generation)`, or
`c_unregistered c_full` when no slot is vacant. Then Lyren code asks the
registry before each call and reports each return:

| Request | Live registration | Revoked registration | Unknown handle |
| --- | --- | --- | --- |
| `c_enter` before a call | `c_admitted (code, context)`, one more call in flight | `c_rejected c_revoked`: no call | `c_rejected c_unknown` |
| `c_leave` after the call returns | `c_live` | `c_draining n` while n calls remain, then `c_quiescent context` at the last return | `c_lifetime_refused c_unknown` |
| `c_revoke` | `c_quiescent context` with no call in flight, otherwise `c_draining n` | `c_lifetime_refused c_revoked` | `c_lifetime_refused c_unknown` |

`c_quiescent` hands back the context, which may be released only then, so
the context outlives every call in flight. A return without a call in
flight is refused as `c_not_in_flight`. A draining slot is not vacant,
since it still holds that context.

A slot's generation counts the registrations it has taken, so no handle
has generation 0. A slot of generation 2^32 - 1 is retired rather than
taken again, so no handle is issued twice: the handle of an ended
registration keeps meaning that registration, and calls through it are
rejected, as revoked until its slot is taken again and as unknown after,
never admitted for a later registration. Every request checks the slot
index against the table before it computes an offset. A slot count whose
bytes would pass 2^32 - 1 gets an empty table, which refuses every
registration, rather than a smaller one that wrapped. Each request takes
constant work except registration, which scans the slots once.

## Owned spans

An owned span from C moves to the receiver only when the receiver
succeeds. [abi_transfers.lr](abi_transfers.lr) follows abi.lr and records
one: `c_owned (address, length, context, release)`, the words that the
export adapter passes after the copy, gives a `c_owned_span`, a 36-byte
record in the arena, offered until the receiver decides.

| Request | Offered | Taken | Given back or released |
| --- | --- | --- | --- |
| `c_take` when the receiver succeeds | `c_transferred` | `c_decision_refused c_decided` | `c_decision_refused c_decided` |
| `c_give_back` when it fails | `c_kept_by_caller` | `c_decision_refused c_decided` | `c_decision_refused c_decided` |
| `c_release` | `c_release_refused c_not_taken` | `c_release_with (release, context, address, length)`, then released | `c_release_refused c_given_back` or `c_released` |

The receiver decides once. Only a taken span admits a release, and only
once, with the release function that came with it and the original
context, address and length, so a cleanup that runs on every path may
ask again and no second release reaches C. A span given back stays the
caller's to release. Each request takes constant work.

The receiver can also pass the span on to a C callee as an owned span
with the same origin, which retains the release function and its context
through the release. `c_pass_on` admits one pass of an offered or taken
span at a time and gives `c_onward_with (address, length, context,
release)`, the parts in the order of the C parameters. Until
`c_pass_returned (owned, succeeded)` reports how the callee returned,
every other request is refused with `c_passing_on`:

| The callee | Then | Release, decision, pass |
| --- | --- | --- |
| Succeeded | `c_transferred`: the span moved on, and its release is the callee's | `c_moved_on`, a decision `c_decided` |
| Failed | `c_kept_by_caller`: the span is offered or taken again, as before the pass | As before the pass |

A receiver that passes an offered span on decides by its callee: after a
success the transfer happened through it, and after a failure it can
still take the span or give it back. A report with no pass in flight is
refused with `c_nothing_passed`.

## Peer declarations

[abi_bindings.lr](abi_bindings.lr) follows abi.lr and abi_calls.lr and
checks a declaration of a peer function against the peer table of
[36-freestanding.md](../../../.x/spec/36-freestanding.md#one-foreign-contract)
before anything binds it. A `c_peer_function` names its convention, how
it can leave besides returning, its result and its parameters, each a C
value or a `c_native_type` of the peer language. `c_check_peer` reports
the first breach, in this order:

| Check | Refusal | Remedy the table names |
| --- | --- | --- |
| The convention is C linkage, callconv(.C) or extern "C" | `c_not_c_calls` | Declare the function with C calls |
| No C++ exception escapes and no Rust panic unwinds, per 35-abi.md | `c_escapes c_throws` or `c_escapes c_panics_unwind` | Catch in a wrapper that returns a status, or abort |
| The result, then each parameter, has a C layout | `c_no_c_layout (position, type)`, 0 for the result | Classes, containers, Vec, trait objects, references and enums without a fixed representation behind handles; slices as spans and error unions as statuses; extern struct or repr(C) records |
| At most 127 parameters | `c_too_many_peer_params` | Split the function |

A declaration that passes gives `c_peer_binds (result, params)`, the C
signature that `c_lower` lowers. The walk over the parameters stops at
the limit, so its depth stays bounded.

## Binding selection

[abi_resolve.lr](abi_resolve.lr) follows abi.lr and abi_calls.lr and
resolves bindings as the binding section of
[35-abi.md](../../../.x/spec/35-abi.md#binding-and-target-selection) asks.
A `c_binding` holds a subject's name, a direction, a symbol, a target,
a convention, an error protocol, a result and parameters. With
`c_plain_result` the result crosses as it is. With `c_status_result` the
function returns an i32 status, zero for success, and the result is the
payload, which crosses through an output pointer after the last
parameter unless it is void, as `c_lower_status` lowers it.
`c_resolve (target, bindings)` checks every binding in order, whichever
target it serves, and reports the first at fault by its position from 1:

| Check | Refusal |
| --- | --- |
| At most 255 bindings, before anything else | `c_too_many_bindings` |
| sysv64 on x86_64-linux-none, aapcs32-base on thumbv7m-none-eabi | `c_not_its_convention` |
| The signature of its protocol lowers on the binding's own target, a payload's output pointer counting toward the 127 parameters | `c_not_lowered` |
| The symbol is a nonempty ASCII C identifier | `c_not_an_identifier` |
| No earlier binding has the same target, direction and symbol | `c_bound_twice` |
| An import of the selected target has the fingerprint of its symbol's export there, if one exists | `c_fingerprints_differ` |

Then `c_resolved (selected, excluded)` gives the bindings of the target
in order and counts the others: a specialization for another target is
neither instantiated nor imported, but it must still be well formed on
its own. The fingerprint compares the error protocol, then the result
and the parameters without names: scalar kinds with their signedness and
width, records member by member, a scalar apart from a record of one
member, borrowed spans, owned spans with their release function, and
callbacks with their lifetime and their own signature. A status whose
payload is a u32 comes back in eax as a u32 result does, and a status
without a payload takes the parameters of a void result, yet only the
status reports failure, so the protocols differ. An owned span and a
borrowed span followed by a callback put the same bytes in rdi, rsi, rdx
and rcx, yet their fingerprints differ, since only the first moves the
span to its receiver. A borrowed and a registered callback put the same
code pointer and context in the same homes too, yet a caller that lends
its callback for the call may free the context while a receiver that
registered it still calls it, so they differ as well. An import without
an export of its symbol resolves to a foreign definition.

## Adapters on x86-64

[abi_x64.lr](abi_x64.lr) follows abi.lr and abi_calls.lr with the B0
machine, the instruction helpers and the words of a signature, and
[abi_x64_export.lr](abi_x64_export.lr) follows it.
`x64_export (result, params, entry, base, out)` emits machine code that
receives a SysV call as `c_lower` decided it and runs a function of a
static image from the ordinary lowerer in [linux_x64.lr](linux_x64.lr),
whose first block is at `entry`. `base` is where the adapter is loaded.
Each member of each parameter, then of the result, is one word of the
function's flattened argument or result, in declaration order. An
eight-byte member, an integer or an address, is two words, low then high,
as `c_read_image` gives them, so a Lyren function takes and returns a u64
as `(u32, u32)`.

S0 has no unit type, so every function takes and returns at least one
word. A function bound to an empty C parameter list, `(void)` in C, takes
one u32 word, and one bound to a void result returns one. Neither word
crosses the boundary: the adapter passes 0 into Lyren code and drops the
word that comes out of it. `x64_input_words` and `x64_result_words` count
these words with the others.

| Placeholder | Export adapter | Import adapter |
| --- | --- | --- |
| Empty parameter list | Pushes 0 and reads no register | Drops the word and passes nothing |
| Void result | Requires the word and drops it; rax holds no result | Pushes 0, whatever rax holds |

1. Save rbx and rbp, which SysV preserves and the B0 machine uses. When
   C code calls in from inside an import adapter's call, continue both
   stacks from the tops in the machine state below, above the B0 frames
   that wait for that call. Otherwise set them to their bases, the values
   of `elf_registers`. Set r10 to the exit status 1 stub. Unless `main`
   or an earlier call did, store the arena's first cursor, 65536, in frame
   zero's slot 2, as the C0 entry would: a foreign entry never runs it,
   and from cursor 0 the first allocation would overwrite frame zero.
2. Copy each argument member into a word on the operand stack, zero above
   its width, or an eight-byte member into two: from its register bits,
   read from a floating register with `movq rax, xmmN`, or from its bytes
   in the caller's stack area, 24 bytes above rsp once the return address,
   rbx and rbp lie below it. A Boolean must be 0 or 1. Then take 8 more
   bytes of stack, so that the B0 code runs with rsp 16-byte aligned, as
   at the process entry, and an import adapter it reaches calls C code
   aligned: for a result through memory push rdi, which holds the address
   of the caller's result area and which the function's code can change,
   and otherwise `sub rsp, 8`. Only then set the fuel in r8, which can
   hold an argument.
3. Push the return address after the jump, as a B0 call does, and jump
   to `entry`.
4. Require exactly the result's words on the operand stack above where
   step 1 started it, and check each against its member. Release the 8
   bytes and merge each member into its
   bits of rax or rdx, an eight-byte one filling its register, or into
   r8, which collects a floating eightbyte and goes to its register with
   `movq xmmN, r8`, or pop the area's address into rax, which must return
   it, and store each member at its offset there, in 1, 2, 4 or 8 bytes.
   Padding keeps the caller's bytes. Restore rbp and rbx and return.

A span from C becomes a bytes value of the arena, two words, in step 2.
An empty span, null or not, is the canonical empty value, offset and
length 0, and reads no byte. Otherwise a null address, more bytes than
1 MiB or an end past 2^64 traps before any byte is read. Then the bytes
are copied with `rep movsb` to the arena's cursor, which must stay
within its end, and the words are the old cursor and the length. rdi,
rsi and rcx are saved around the copy, since they can hold later
arguments. The copy serves a borrowed read-only span: writes through the
bytes value never reach the caller's memory, and the bytes stay in the
arena after the call. The address itself is trusted as the caller gives
it.

An owned span from C becomes ten words: its bytes are copied as a span's
are, then its original address and length, its context and its release
function follow, two words each, as the members of a record of those
four would. The copy leaves their homes as they were. Lyren code records
the last eight words with `c_owned` and releases the original by
invoking the release function that `c_release` admits with the context,
the address and the length. The copy stays in the arena.

A callback from C becomes four words in step 2, its code pointer and its
context, each low then high, as the members of a record of two addresses
would. Neither is checked there: a null code pointer is refused when Lyren
code invokes it, so a callback that is never invoked may be null.

A failed check or a trap in the function exits with status 1, as any trap
of the image does. The result is the code's length, `x64_unlowered` for
a signature `c_lower` refuses, or `x64_unsupported` for more than 32
result words.

`x64_import (result, params, callee, out)` in
[abi_x64_import.lr](abi_x64_import.lr), which follows
[abi_x64_pack.lr](abi_x64_pack.lr), where its argument words are placed,
emits the other direction: a B0 call of the function that stands for a
foreign one, with its first block redirected to the adapter, calls the C
function at `callee`. The B0 code, entered at the process entry or
through an export adapter, leaves rsp 16-byte aligned.

1. Require the argument words on the operand stack. For a result through
   memory, reserve its area, rounded up to 16 bytes. Then save r8 and r10,
   which the callee may change, and the machine state of any outer import
   in 16 bytes.
2. Clear rdi, rsi, rdx, rcx, r8 and r9. Reserve the outgoing stack area,
   rounded up to 16 bytes, so that rsp stays 16-byte aligned after the
   four pushes. Then check each argument word against its member and
   place it: merged into its register bits, moved into a floating
   register, or stored at its bytes of the area. r11 holds each word,
   since no SysV argument uses it, and the two words of an eight-byte
   member, assembled with rax. A double goes to its register with `movq
   xmmN, r11`; the floats of one eightbyte are collected in rax and moved
   with `movq xmmN, rax`. A span's two words, a bytes value's offset and
   length, become its address, 0x1000000 plus the offset since the B0
   machine's data starts there, and its length, each zero above 32 bits.
   Every bytes value of C0 code, a literal included, is a region of its
   arena, which the data holds, so neither word is checked. An owned span
   takes the ten words that an export adapter gave Lyren code: the copy's
   two stay behind, and the original address, length, context and
   release function are placed as the members of a record of those four.
   Put the result area's address, above the saved pair, in rdi.
3. Pop the argument words, store the operand and return stack tops in the
   machine state, call `callee`, release the outgoing area, then restore
   the state, r10 and r8. rbx and rbp survive, since SysV preserves them.
4. Push each result member, zero above its width, or an eight-byte one as
   two words, from its bits of rax, rdx or a floating register, read with
   `movq r11, xmmN`, or from its bytes in the result area, which is then
   released. The address in rax is not used. A Boolean must be 0 or 1.
   Return as a B0 return does.

`x64_invoke (result, params, out)` emits the same adapter for a callback
whose own signature has `result` and `params`, which Lyren code received
as four words. The function standing for it takes the callback, then the
callback's arguments. The adapter lowers `c_invocation_params params`,
places the context and the arguments, then, before popping the words,
assembles the code pointer from the first two in r11 and traps if it is
null. It calls r11 instead of `callee`.

A function of Lyren code crosses to C as a callback through an export
adapter of its own, of the callback's invocation signature, the context
first. `x64_code_pointer (address, out)` emits the 57-byte B0 function
that stands for that adapter's code pointer: it requires its u32 argument
and room for one more word, replaces the argument with the two words of
`address`, low then 0, and returns as a B0 return does. Lyren code passes
the pair on to C as a callback's code pointer, with a context of its own
choice. The adapter runs inside the import that called C, so it continues
above the waiting frames as any export entered while the state is set
does.

During its C call an import adapter keeps the operand and return stack
tops in the machine state, two words at `x64_machine_state`, 0x1108000,
just past the B0 machine's data segment, and restores the previous pair
afterwards. An export adapter entered while the state is set continues
above the frames that wait for that call, and it checks its result
against the same tops, which every inner import restores before it
returns. So C code reached through an import, a callback included, can
call back into Lyren code, as deep as the two stacks hold. B0 code never
writes the state, since a call traps before the return stack reaches it.
An image that links the adapters must map those 8 bytes: suite 44's test
linker grows the data segment's memory size over them, and refuses an
image whose data does not end there.

Unsupported signatures are the same as for exports, with more than 32
argument words in place of result words. An import adapter passes a
callback to C as Lyren code holds it, the code pointer and the context
that C code gave it, placed as the pieces of a record of two addresses
and neither checked nor changed, and an owned span the same way, as the
parts that C code gave. Lyren code gives a code pointer of its own only
through a stub that a linker places, and has no release function of its
own, so it has no owned span of its own to pass. A record over 16 bytes
takes the stack
path member by member in both directions; its padding is neither read
nor written. Floating values cross as their bits: a Lyren function holds
a double as two words and a float as one, since S0 has no floating type.

## Objects

A binding names its target and convention, and its objects must match
them before linking. [abi_objects.lr](abi_objects.lr) follows abi.lr.
`c_offer_object (target, object)` reads only the file header, in header
order:

| Field | x86_64-linux-none, sysv64 | thumbv7m-none-eabi, aapcs32-base |
| --- | --- | --- |
| Magic and class | ELF64, a 64-byte header | ELF32, a 52-byte header |
| Byte order and header version | Little endian, version 1 | Little endian, version 1 |
| Type | Relocatable or executable | Relocatable or executable |
| Machine | EM_X86_64 (62) | EM_ARM (40) |
| Flags | Any | EABI version 5, no hardware floating point |

The result is `c_object_serves` or `c_object_refused` with the first
field at fault. Shared objects and other types are refused as not static,
since the profile has no dynamic loader.

## Checks

[Suite 44](../../../../tests/compiler/abi/) replays the
[ABI scenarios](../../../.x/tests/abi.jsonl) with these modules. To run
its probes on Apple silicon, build `c0` from `compiler.b0` with the Mac
lowerer as in [Darwin ARM64 object generation](darwin_arm64.md), then run
from the repository root:

```
n=lyren/compiler/backends/native t=tests/compiler/abi
cat $n/abi.lr $n/abi_records.lr $n/abi_calls.lr $t/words.lr $t/calls.lr \
  $t/probes.lr > "$work/abi.lr"
"$work/c0" < "$work/abi.lr" > "$work/abi.b0"
"$tools/lower" < "$work/abi.b0" > "$work/abi.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/abi" "$work/abi.o"
"$work/abi" < lyren/.x/tests/abi.jsonl | cmp - $t/rows.txt
```

Build the span and status program the same way from `abi.lr`,
`abi_records.lr`, `abi_spans.lr`, `abi_status.lr`, `words.lr`, `status.lr`
and `spans.lr`, and compare its listing with `spans.txt`. Build the object program from
`abi.lr`, `abi_objects.lr`, `words.lr` and `objects.lr`, and run it on
`abi.jsonl`, one NUL byte and `lyren/bootstrap/b0/mlir/linux0.static`.
Compare its listing with `objects.txt`. Build the callback program from
`abi.lr`, `abi_callbacks.lr`, `words.lr` and `callbacks.lr`, and compare
its listing with `callbacks.txt`, then the transfer program from
`abi.lr`, `abi_transfers.lr`, `words.lr` and `transfers.lr` against
`transfers.txt`, the declaration program from `abi.lr`, `abi_calls.lr`,
`abi_bindings.lr`, `words.lr` and `bindings.lr` against `bindings.txt`,
the selection program from `abi.lr`, `abi_calls.lr`, `abi_resolve.lr`,
`words.lr` and `resolutions.lr` against `resolutions.txt`, and the string
program from `abi.lr`, `abi_strings.lr`, `words.lr` and `strings.lr`
against `strings.txt`.

The linked executables run only on Linux x86-64, but their bytes can be
checked anywhere. Build three more programs the same way: the test binder
from the eight C0 core sources followed by `$t/export_entry.lr`, the peers
from `$t/callers.lr` and `$t/peers.lr`, the test linker from `abi.lr`,
`abi_calls.lr`, `abi_x64.lr`, `abi_x64_export.lr`, `abi_x64_pack.lr`,
`abi_x64_import.lr` and `$t/adapter.lr`, trimmed by a build of
`lyren/build/native/bind_input.lr` first since its comments take it past
C0's input limit, and a Linux lowerer from
`linux_x64.lr` and `lower_entry.lr`. Then, for a subject program, a mode,
a subject byte and a parameter byte as in `$t/replay.lr`, with the
binder's seven words first:

```
"$work/binder" < $t/grow.lr > "$work/grow.bound"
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
and `settle` record their span and `greet` lifts or lowers a C string, so
give the binder `abi.lr`, then `abi_callbacks.lr`, `abi_transfers.lr` or
`abi_strings.lr`, then `$t/hook.lr`, `$t/ingest.lr`, `$t/forward.lr`,
`$t/settle.lr`, `$t/greet.lr`, `$t/greet_call.lr`, `$t/spell.lr` or
`$t/label_call.lr`, joined in that order.
For `lend` the linker places callback's export adapter, then the 57-byte
stub that gives its code pointer, at the end, and for `settle` the
adapter that invokes the release function, after inner's.

## Limits

Records are flat. Nested records, arrays, unions, bitfields and packing
are not modeled. An owned span crosses from C, and back into C only as
it came. Its record admits one release, and only after the receiver
takes it, but Lyren code must ask it: nothing stops code from invoking
the release function directly or passing the parts on without asking,
and nothing ties taking the span, or a pass, to the status that the
receiver or the callee returns. A
callback crosses from C into Lyren code, which
holds it as four words and can invoke it. The registry decides whether a
call may begin, but Lyren code must ask it and report each return:
nothing yet stops code from invoking a callback without asking. A call
revoked while it runs on the processor would need one registry in two
exports of one image: suite 44's linker builds the second export for a
lent callback, but S0 code has no global through which both reach the
registry. A function of Lyren code crosses to C only through the stub
that a linker places for `callback_code`: S0 has no function values, so
the pairing of the stub with its function is the linker's, and the
context is whatever two words Lyren code passes. The registry serves one
thread, since S0 has no threads,
and no request synchronizes. A code pointer is not a member type of
records. A span crosses as a bytes value of u8
only, borrowed for the call: into C as its own bytes, and from C as a
copy. The export
adapter applies the checks of `c_lift_span` that need no regions, since
a Linux process has no region list. A C string from C is the copy of
the accessible bytes that its declaration states, which Lyren code must
lift with `c_lift_cstring` and the binding's encoding: nothing ties the
two encodings together, and a declaration that claims more accessible
bytes than C provides makes the copy read past them. Into C the import
adapter checks only for the terminator: the encoding and the refusal of
interior zero bytes are `c_lower_cstring`'s, which Lyren code must use,
and a bytes value with an earlier zero byte crosses as the shorter
string. Names are compared byte for byte, with no
normalization. The checks do not consult the native representation
chosen by [layout](../../layout/). Peer declarations are given as data:
nothing reads a C header, C++, Zig or Rust source yet, and whether a
declaration states its peer truthfully, such as a function that claims to
return only, is not checked. Bindings are given as data too: no manifest
or sidecar format is read or written, the fingerprint leaves out a
failure policy, and nesting of callback signatures is bounded only by
the data that the caller builds. A callback's lifetime is declared, not
inferred: nothing checks that Lyren code keeps a borrowed callback only
for the call, or that it registers a registered one, as `hook` does.

Adapters exist only for x86-64 and only for the subset above. None
exists for the board, and no adapter is part of any build yet: suite 44
links them into an image itself. An export adapter entered with no import
in progress sets up the B0 machine afresh, so the function must not rely
on state left by `main`. Each export entry starts with fresh fuel, so
nested calls bound the work of each entry, not their total. The machine
state is one global, so the adapters serve a single thread. What
exported calls allocate stays allocated until the process ends, since
the arena is never freed. The address of a
result through memory is trusted as the psABI gives it, not checked.
Extension of small scalars, the bits above a piece and stack alignment
beyond eight bytes are not modeled. Neither target here has varargs,
128-bit integers, long double or vector types, and the board has no
64-bit or floating values, so doubleword alignment (C.3, C.7) never
applies.
