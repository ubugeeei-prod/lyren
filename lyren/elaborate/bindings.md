# External bindings

A record declaration whose first three fields give values to `subject`,
`direction` and `symbol`, in that order, is the metadata record of
[chapter 35](../.x/spec/35-abi.md#binding-and-target-selection), since the
language has no other syntax for one. `target`, `convention` and `failure`
must follow, in that order and with nothing after them, or the binding is
unsupported. Any other record stays ordinary, and so does one that only
states the types of these fields.

The checker reads each word from a quoted literal. A raw or multiline
literal, an escape, a hole and a name may spell the same word, so they are
unsupported. Any other value is a type error, as is a word that the field
does not admit: a direction other than `export` or `import`, a symbol that
is no nonempty ASCII C identifier, a target other than `x86_64-linux-none`
or `thumbv7m-none-eabi`, a convention other than the one of its target,
`sysv64` or `aapcs32-base`, and a failure policy other than `infallible`,
since the chapter spells no fallible one. A second binding of the same
target, direction and symbol is a type error at that symbol.

The subject must name a function that the unit declares. A value that is no
function is a type error, and a constructor or a clause value is
unsupported. Every input and the result must have a place in a C signature:
an integer of 8, 16, 32 or 64 bits, `f32`, `f64`, a raw pointer or a record
of these under `layout c`. A lone unit input states no parameters
and a unit result no value. A `bool`, an option, a `fin`, any other number
type, a packed record and a type parameter, also below a pointer, have no
place, a type error at the subject. An input `slice t`, `ref (slice t)` or
`mut (slice t)` crosses as a pointer and a length, so `t` needs a place instead.
Any other loan, a slice elsewhere, a text, a box, a function and a nominal
wrapper would cross through a lowering that the checker does not know, so they
are unsupported. So are a pointer to a text, a slice or a function, which may
not be thin, a plain record, whose fields
[chapter 24](../.x/spec/24-layout.md#explicit-layouts) leaves in an open order
unless an interface contract places them, a record under an alignment,
as for the [fields of layout c](layouts.md#explicit-layouts), a fast type,
whose contract no C signature states, and 64-bit integers and floats on the
board, which
[chapter 36](../.x/spec/36-freestanding.md#board-contract) leaves open. A
subject that may fail or suspend is an effect error, since neither crosses
an infallible boundary.

An import and an export of one symbol for one target must lower to the same
signature, a type error at the later symbol otherwise. Names do not count,
so two records agree when their fields do in order. The number of inputs
counts, and so do the width and the sign of an integer. A slice agrees with a
`ptr` and a `u64` in its place, a `u32` on the board, and a writable one with a
`ptr_mut` and that length. No chapter says whether two pointers agree when what
they point to differs, or when one of them is `ptr_mut`, so that is unsupported,
also for the pointers of slices. [ABI.LINK](../.x/tests/abi/link/pairs.lyr) shows
these too, and [lengths](../.x/tests/abi/link/lengths.lyr) those of slices.

The checker checks no layout or requested offset.
[ABI.LINK](../.x/tests/abi/link/fields.lyr) shows each rule, also for
[records and pointers](../.x/tests/abi/link/types.lyr) and
[slices](../.x/tests/abi/link/spans.lyr), and its
[gaps](../.x/tests/abi/link/gaps.lyr) keep what is unsupported.

## Calls

The language has no form for a function without a body, so the subject of an
import has one here, which says nothing about the foreign symbol. A call of
the subject would run the symbol. The [evaluator](../interpret/README.md#outcomes)
and the [generator](../generate/README.md) run no foreign code, so each stops
with `unsupported` where a program names the subject, also behind an alias or
in an argument, and never runs the body instead. An export changes nothing,
and neither does an import that a program only declares. `import_subject` of
[tree.lyr](tree.lyr) finds the subject for both.

A subject whose signature names `unsafe` leaves the assumptions about the
foreign code to its caller, as `ptr.read` does. The caller names the effect
or takes the obligation with `with unsafe (e)`, however the function reaches
the call, see [ABI.CALL](../.x/tests/abi/calls/unsafe.lyr). Nothing asks a
subject to name it yet.
