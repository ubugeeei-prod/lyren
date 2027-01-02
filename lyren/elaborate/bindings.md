# External bindings

This page covers the checker. The [loan cases](../.x/tests/abi/link/loans.lyr) hold the
rules for [borrowed results](#borrowed-results) and track the gap to
[ownership transfer](../.x/spec/35-abi.md#ownership-across-a-call), whose imports of
`env.core.abi` still stop at name resolution. The separate
[native probes](../../tests/compiler/abi/README.md) exercise the callback and transfer
state machines. Passing them does not check a foreign declaration.

A record declaration whose first three fields give values to `subject`,
`direction` and `symbol`, in that order, is the metadata record of
[chapter 35](../.x/spec/35-abi.md#binding-and-target-selection), since the
language has no other syntax for one. `target`, `convention` and `failure`
must follow, in that order and with nothing after them, or the binding has
a type error. Any other record stays ordinary, and so does one that only
states the types of these fields.

The checker reads each word from a single-line text literal. It compares
decoded values, so an escape can spell the same symbol as a plain letter.
A raw literal keeps its backslashes. A field of a
[shared profile](#shared-profiles) reads the literal of the profile. Multiline
literals, holes and names remain unsupported. Any other value is a type error,
as is a word that the field does not admit: a direction other than `export`, a symbol that
is no nonempty ASCII C identifier, a target other than `x86_64-linux-none`
or `thumbv7m-none-eabi`, a convention other than the one of its target,
`sysv64` or `aapcs32-base`, and a failure policy other than `infallible` and
[`status`](#status-results-and-owners).
A function that comes from outside is
declared with [foreign](#foreign-functions) and has no binding, so the direction
`import` is refused, and the editor names `foreign` there. A second binding of the same
target and symbol is a type error at that symbol.

The subject must name a function that the unit declares. A value that is no
function is a type error, and a constructor or a clause value is
unsupported. Every input and the result must have a place in a C signature:
an integer of 8, 16, 32 or 64 bits, `f32`, `f64`, a raw pointer, an
[entry](../std/code.md) of env.std.ptr.code or a record of these under `layout c`. A lone unit input states no parameters
and a unit result no value. A `bool`, an option, a `fin`, any other number
type, a packed record and a type parameter, also below a pointer, have no
place, a type error at the subject. An effect that stays open below pointers, as in
`ptr (ptr (u32 -> u32 / e))`, is unsupported, also if the subject is an alias or a
wrapper of the function that names it. So is a clause with a binder in braces, as
`| {e : effect} (x : u32) -> x`. An input `slice t`, `ref (slice t)` or
`mut (slice t)` crosses as a pointer and a length, so `t` needs a place instead.
So does a `ref str`, whose elements are octets.
A bare slice result is a type error. It names no input region to keep the
loan alive. A plain record is also a type error by value, even when its
fields happen to fit. The signature needs explicit
[C layout](../.x/spec/24-layout.md#explicit-layouts) for each record it passes.
A raw `ptr str` points to an opaque text object. It carries one address and
gives no access to the bytes of the text.

Other loans, a text by value, a box, a function and a nominal wrapper need
adapters that the checker does not yet support. Other unsupported cases include
pointers to slices or functions, explicitly aligned records
(see [fields of layout c](layouts.md#explicit-layouts)), fast types and
64-bit integers and floats on the
board, which
[chapter 36](../.x/spec/36-freestanding.md#board-contract) leaves open. A
subject that may fail or suspend is an effect error, since neither crosses
an infallible boundary.

A foreign function and an export of one symbol for one target must lower to the same
signature, a type error at the later symbol otherwise. Names do not count,
so two records agree when their fields do in order. The number of inputs
counts, and so do the width and the sign of an integer. A slice agrees with a
`ptr` and a `u64` in its place, a `u32` on the board, and a writable one with a
`ptr_mut` and that length.
[Chapter 35](../.x/spec/35-abi.md#pointers-and-records) requires
matching pointees and access modes. The checker compares the types behind
each pointer, including pointers passed for slices. It resolves aliases and
preserves nominal identity at every depth. A change of element type, pointer
depth or permission is a type error at the later symbol.
Results that are views follow [their own rules](#borrowed-results).
[ABI.LINK](../.x/tests/abi/link/pairs.lyr) shows
these too, and [lengths](../.x/tests/abi/link/lengths.lyr) those of slices.

The checker checks no layout or requested offset.
[ABI.LINK](../.x/tests/abi/link/fields.lyr) shows each rule, also for
[records and pointers](../.x/tests/abi/link/types.lyr) and
[slices](../.x/tests/abi/link/spans.lyr), and its
[gaps](../.x/tests/abi/link/gaps.lyr) keep what is unsupported.

## Borrowed results

A slice or a `ref str` may come back from C where the signature names its region and an
input with that region lends the same elements, as in
`ref {r} (slice u8) -> ref {r} (slice u8)`, see
[chapter 35](../.x/spec/35-abi.md#borrowed-results). Without a region the loan ends at
the return, so a bare `slice u8` is a type error there. A shared view may come from any
input with its region, also from an exclusive one, and a caller holds all of them as
long as it uses the view. An exclusive view needs exactly one exclusive input that can
lend it. A raw pointer and a callback lend nothing. The error is at the signature of an
import and at the subject of an export. [crossing_loans.lyr](crossing_loans.lyr) has
these rules.

The row may name `state r` for a region of an input, which says that C may write there.
Without it an import promises that it does not. So an export that has `state` for a
writable slice is a type error at the later symbol if the import leaves it out, while an
import may say more than the export does.

An import and an export agree if both give a view of the same access and elements and
borrow from the inputs at the same places, whatever they call the regions. Whether a
record that writes out the pointer and the length agrees with a view is unsupported,
since it says nothing of the loan. So is a text against a slice of octets. Two imports
may also name their regions apart, see [same_types.lyr](same_types.lyr) and
[the cases](../.x/tests/abi/link/lenders.lyr).

This is a check alone. Neither the evaluator nor a generator calls a function that gives
a view back.

## Status results and owners

`failure := "status"` says that C gives back an `i32`, 0 on success, and writes the result
through a last pointer, see
[chapter 35](../.x/spec/35-abi.md#native-status-results). Then the type gives
`result t status`, where `status` is the type of
[env.core.abi](../std/core/abi.lyr) or an alias of it. Any other error, as an `i32` or a
type of its own over one, could be 0 and is a type error at the policy. So is a type that
is no result. The success has a place as the result of an infallible call does, with the
same rules for a region and for an [extent](#raw-results-and-their-extent), and `()` has
none. `defines` is a type error, since a status defines all of its bits.
[status_results.lyr](status_results.lyr) has the checks.

An input `owned t` of env.core.abi crosses as a pointer, a count, a context and a release,
so `t` needs a place. It moves into the call. On failure C keeps nothing, so the error is
the product of `status` and each owned input, in their order and with their elements, and
any other error is a type error at the policy. A product with labels is unsupported. So is
an export with an owned input and a status, since nothing proves yet that it gives back
the owner that came in. `owned t` is also a result or a success. It never copies, and no
expression makes or opens one.

Two sides of a symbol with a status each agree when their inputs and successes do. One
that has no status and gives no `i32` is a type error, and one that gives an `i32` is
unsupported, as it may write out the same function of C. Owners on both sides and the
policy `status` on the board are unsupported too. See the
[cases](../.x/tests/abi/link/statuses.lyr). This is a check alone: no generator calls a
function with a status or an owner yet.

## Raw results and their extent

A `ptr t` or `ptr_mut t` from C is an address alone, see
[chapter 35](../.x/spec/35-abi.md#raw-pointer-results). `extent := 16` or
`extent := (| n -> n)` as the last field of an import says how many elements lie behind
it. [result_extents.lyr](result_extents.lyr) reads the count. It is a number, an input of
an unsigned type or a sum or product of these, and no width wraps it. Any other
expression, as a call or a name of the unit, is unsupported. A count whose
elements take more bytes for any inputs than there are addresses is a type error at the
field, and so is an extent of a result or a success that is no raw pointer. Without a
[known stride](../compiler/layout/extents.lyr), as for a plain record, it is unsupported.
Two imports of a symbol give the same count but for the names of its inputs. An export
with an extent is unsupported, since nothing proves it from the body yet, so an import
with one does not agree with an export in the same unit.

`ptr.offset`, `ptr.with_address` and `ptr.map_address` need an origin, and only an extent
gives such a result one. [derived_results.lyr](derived_results.lyr) refuses them where the
pointer is the call of an import without one, also behind a plain `let`,
`ptr.as_const` and `with unsafe`. It also refuses a written distance that the count at
this call does not admit, as in `ptr.offset (lookup 16) 17`. A pointer that comes any
other way, as through an input or a match, may still fail with `bounds`
in a run. See the [cases](../.x/tests/abi/link/extents.lyr). This is a check alone: no
generator takes a raw pointer from C yet.

## Foreign functions

`let ly_add : u32 -> u32 -> u32 := foreign (symbol := "ly_add", ...)` declares a
[function of another language](../.x/spec/35-abi.md#foreign-functions). It takes the
fields `symbol`, `target`, `convention` and `failure` in that order, by the rules
above. An import also admits `aarch64-macos` with `aapcs64` for Apple silicon.
`framework` may follow them for `aarch64-macos`, the name of the
[framework](../.x/spec/35-abi.md#macos-frameworks) that has the symbol, or `library` with
that of a [library](../.x/spec/35-abi.md#macos-libraries) of the SDK. It is an
identifier, so a path or an option of the linker is a type error at the field. Behind it
`defines` may stand, a literal for the low bits of the result that the
function writes. Fewer than the result has are a type error at the number, so code that
[writes one byte](../../tests/elaboration/rules/memory/low_byte.lyr) gives no `u64`. The number is
unsupported for a record, which no single register holds. The last field may be the
[extent](#raw-results-and-their-extent) of a raw pointer. A second import of the same
symbol and target has to give the same type, effects and fields, or it is a type error at
its symbol, see [ABI.LINK](../.x/tests/abi/link/repeated.lyr). An export of
that symbol must lower to the same signature.

The symbol `__coda_entry` names no function. It is the [call of an
entry](../std/code.md#calls), an address of code that the first input has. Its
convention, its inputs and its result have to be those of the binding, or the binding is a
type error, and the row has to name `unsafe`. Each of these bindings stands alone, also with
another signature, and an export of the symbol is a type error. See
[code_entries.lyr](code_entries.lyr).

C keeps no input of an import after the call, unless one of them is a callback or a place
for a function. So a call that gives C a range to write and another one to read leaves the
loans of both as they were, see `keeps_no_input` of [passing.lyr](passing.lyr).

The signature is all that is known of the function. Without one the body is a type
error, and so is a signature of no function. A
[binder in braces](declarations.md#higher-kinds), as `{a : type}` or `{n : nat}`, is
unsupported, since C has no generics. So is a letter for a type or an effect in a
signature that the rules below admit, as in `u32 -> ptr (ptr (u32 -> u32 / e))`.
The inputs and the result need a place in a C signature. A signature with a raw
pointer among its inputs, also in a field of a `layout c` record, must name `unsafe`,
an effect error at the signature otherwise.
A row that names `log`, another effect of the host or an operation of the program is an
effect error at the row, since no handler can answer for such a function.

An input written as an arrow in parentheses is a
[callback](../.x/spec/35-abi.md#foreign-target-arms-and-callback-loans), as in
`let apply : (u32 -> u32) -> u32 := foreign (...)`. Its inputs and its result need a
place in a C signature too, and its row is empty or names `unsafe`. Any other effect
is an error at that row, and so is an effect letter, which could stand for any of them.
A letter in the row of the function itself is unsupported. If the row names `unsafe`
or the callback gives C a raw pointer, the signature names `unsafe` too, since only the
caller knows what the function that it passes asks for, see
[chapter 30](../.x/spec/30-execution.md#no-implicit-permission-for-undefined-behavior).
C may call it any number of times, so a function that
[consumes a capture](calls.md) is an ownership error as the argument. It is a code
pointer and a context, so no export of the same symbol agrees with it. An alias of an
arrow and a callback that takes another one are unsupported, and so is a function among
the inputs of an exported subject.
[ABI.EDGE](../.x/tests/abi/boundaries/callbacks.lyr) shows these, also
[who takes the obligation](../.x/tests/abi/boundaries/obligations.lyr). This is a check
alone: nothing lowers a callback to C yet, and no program [calls](#calls) one.

Anywhere but as the whole body of a declaration `foreign` names nothing, a scope
error, unless the unit declares that name itself.

[ABI.CALL](../.x/tests/abi/calls/foreign.lyr) shows each rule.

### Shared profiles

A spread of a record that the unit declares gives a binding its fields, see
[chapter 35](../.x/spec/35-abi.md#sharing-a-binding-profile):

```lyren
let env.core.num.(u32)

let sysv := (
  target     := "x86_64-linux-none",
  convention := "sysv64",
  failure    := "infallible",
)

let add : u32 -> u32 -> u32 := foreign (symbol := "ly_add", ..sysv)
```

The parse filter writes `..sysv` out as `target := sysv.target` and so on, and an
override behind it replaces its slot, see [spreads.lyr](spreads.lyr).
[profiles.lyr](profiles.lyr) reads `sysv.target` as the literal that the record gives
`target`, also through another profile and when the path is written by hand. So the
rules above hold as if the binding wrote that literal, and an error points at it. A
path into any other value is unsupported. A label that stands twice in a foreign body
is a type error at the second one, as in a product, also where a spread gives it. A
short record reports a type error at `foreign` or at the opening of the export
record. Otherwise the first misplaced or unexpected field points at its label
or at the spread that contributed it.
[ABI.LINK](../.x/tests/abi/link/profiles.lyr) shows these rules.

### Arms for targets

A function that several targets have is a match over `env.target.name`, with `foreign`
as the body of each arm, see
[chapter 35](../.x/spec/35-abi.md#foreign-target-arms-and-callback-loans):

```lyren
let env.core.num.(u32)

let send : u32 -> u32 := match env.target.name with
  | "x64_linux" ->
    foreign (
      symbol     := "ly_send",
      target     := "x86_64-linux-none",
      convention := "sysv64",
      failure    := "infallible",
    )
  | "thumbv7m_board" ->
    foreign (
      symbol     := "ly_send",
      target     := "thumbv7m-none-eabi",
      convention := "aapcs32-base",
      failure    := "infallible",
    )
```

[target_arms.lyr](target_arms.lyr) checks every arm by the rules above, whatever the
build selects, since the checker knows no target. An arm names its target as one text.
Another pattern is a type error and a target that an earlier arm has a coverage error at
the arm. A guard is a stage error, as the build has no value of a run. The arms need not
cover all targets.

An arm names a target by its [name](../.x/spec/35-abi.md#names-of-targets) and `foreign`
an environment of C. `x64_linux` has `x86_64-linux-none`, `aarch64_macos` has
`aarch64-macos` and `thumbv7m_board` has `thumbv7m-none-eabi`. Any other pair
is a type error at the `target` field.

If one arm has another body, or if the match is over another value, `foreign` is a scope
error there. `env.target.name` is unsupported in any other place.
[ABI.EDGE](../.x/tests/abi/boundaries/targets.lyr) shows these rules.

## Calls

The [evaluator](../interpret/README.md#outcomes) and the
[generator](../generate/README.md) run no foreign code. Each stops with `unsupported`
where a program names a foreign function, also behind an alias or in an argument. A
program that only declares one runs, and an export changes nothing.
`foreign_head` of [tree.lyr](tree.lyr) finds the body for both, also in the arms for
targets. The [native Coda path](../coda/README.md#native-calls) selects a matching
environment for a reachable import with numbers, slices, records or the address of code. A
call without a matching arm is `unsupported import`.

A signature that names `unsafe` leaves the assumptions about the foreign code to the
caller, as `ptr.read` does. The caller names the effect or takes the obligation with
`with unsafe (e)`, however the function reaches the call, see
[ABI.CALL](../.x/tests/abi/calls/unsafe.lyr).
