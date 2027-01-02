# Products that own something

How the [generator](README.md) keeps a tuple or a record with a part that owns a slot, a
block or a vec, and who drops it. [owners.lyr](owners.lyr) has the code.

```lyren full
let env.core.(mem.(box), num.(u32))

let keep :=
  | (n : u32) -> (box n, n + 1)

let main :=
  | () -> (
    let (b, n) := keep 4;
    n
  )
```

## Value

- The value is the words of its parts in a row, as that of any product. The part `b` is
  the word that names its slot. To make, pass or give such a value requests nothing.
- The type tells that it moves: `owner_mark` stands in the code of the type if a part
  owns something, also deep inside. `printable` is false for it, so whatever only takes
  values that copy keeps refusing it.
- A part may be a shared loan of an owner, as `l : ref (box u32)` in `(l, n)`. It is the
  words that an input of this type has, and nothing drops it. A loan of an array is
  unsupported there. [lent_kept](../../tests/compiler/placement/values/lent_kept.lyr)
  shows loans beside owners.

## Who drops it

- The whole value has one entry on the unwind stack. The action of the entry is the
  type, so each exit drops every owner in it, the last part first. A type with one owner
  needs the statement of that owner alone. For one with more of them the program gets a
  helper of its own, `drop_u4 m v1 v3`, which takes the owners and nothing else.
- A [planned record discard](../elaborate/owned_paths.md#discarding-a-named-owner)
  can move a record before newer owners go out of scope. Because a record
  declaration stores its destructor index directly (and `resolve_record_drop`
  propagates it to applied generic instances), `owner_drop` and
  `nominal_drop_index` identify the destructor on the record's own type, and its
  helper passes every word to the destructor. Until the planned move,
  `guard_record` resolves any generic destructor instance, verifies storage, and
  marks the destructor reachable without replacing the unwind entry's type.
  Where a binding ends by its fields (`cleanup_field`) or inside the record's own
  destructor (`open_destructor_inputs`), `disarm_record_local` replaces the
  unwind entry's action with a plain field-only product (`fields_only_type`) so
  only the remaining fields drop.
  For a [partial move](../elaborate/owned_paths.md#return-and-branch), the record
  lives in a place: a field move empties its own slots, while a whole move must
  take the unwind entry as well. In a loop, [refills](pointers.lyr) therefore
  asks whether the stored record can represent absence (`only_slots` or a field
  mask). Empty slots alone would run the destructor again when the caller unwinds.
- A pattern takes a value apart, in a `let`, an arm or an input. Each name owns its part
  from then on. What no name takes keeps an entry for each part, below those of the
  names. So the names go first and the rest after them, as the
  [evaluator](../interpret/README.md) orders them.
- A guard moves nothing. It has a loan of each part that it names.
- `p.x` reads a field that copies and leaves `p` whole. A record made for one read goes
  right after it.

## Fields with a default

`all (b := 6,)` runs its explicit values first and then the initializer of each omitted
field. All of them wait on the unwind stack, so if one fails, what the initializers made
goes first and then the explicit values. An initializer sees the fields before it and
may lend one that owns something, but it moves none.

## Function values

A function value is a product of what it holds, see [lowering.md](lowering.md), so it
holds any number of owners, also tuples and records with owners and other functions:

```lyren full
let env.core.(mem.(box), num.(u32))

let later : box u32 -> box u32 -> u32 :=
  | a b -> (| () -> eat a + eat b)
```

- `later (box 1) (box 2)` is two words. The value moves, and its call takes the owners
  as inputs. So does a call with too few arguments, as `both (box 1)`.
- An unnamed owner lent to a partial application, as `add (box n)` for `add : ref (box
  u32) -> u32 -> u32`, moves into a one-part `lender_owner` product in the shape
  ([whole_arrays.lyr](whole_arrays.lyr)). The function owns it and may leave its block or
  function. If never called, the shape's drop ends it; on a call, `push_function` lends
  it to the callee and the caller drops it behind the call. Only a whole owner wraps this
  way: because a projected first field also has `lent_offset = 0`, `lent_owner_type`
  checks `loan_of (lent_owner action) = held` so temporary-field projections are refused.
  See [MEM.BORROW.775–776, 785–788](../.x/tests/ownership/borrows/partial_owners.lyr).
- Where nothing calls it, its entry on the unwind stack drops the owners. The first one
  that its body names was taken first and goes last. With several of them the helper is
  `drop_i3 m v1 v2`, which has the number of the function's shape.
- A clause that only reads `p.x` holds a copy of the words of `p` and drops nothing. `p`
  stays with its scope, and the checker refuses to move it before the last call.

## Loans

The loan of such a value, as `ref (box u32, u32)` has it, is a copy of its words, and
that of an [option or a result](holders.md) with owners is one too. The owner keeps
the entry, so the call drops nothing. The type has `lent_mark` in the place of
`owner_mark`, and `part_type` gives a loan for each part that owns something. So a
pattern or `p.x` names a loan of the part, which moves nowhere, and `f p.x` lends a
field of a local that owns `p`. A clause holds the value in the same way.

A value made for the loan waits with that mark on its action. The caller drops it after
the call, and if a later argument fails, before the failure goes on. One that has to live
longer, as in `size (view (open 1))`, is a local by the time the generator sees it, see
[owners that live on](../interpret/stages.md#owners-that-live-on).
For a shared loan of a field such as `read (made ()).right x`, the argument
starts at the field and the unwind action records its offset in the whole record.
[RUN.UNIT.360](../.x/tests/evaluation/units/lent_parts.lyr) returns `2`. Check
the native trace for `heap+1 heap+2 heap+3 heap-3 heap-2 heap-1 heap+4 heap-4`.
The later input ends first, then both fields in reverse declaration order,
before the next allocation.

An owner that moves into the call ends in the callee before the caller drops
any unnamed owners lent to the call (chapter 26,
[unnamed_order.lyr](../.x/tests/ownership/borrows/unnamed_order.lyr)). So
[RUN.UNIT.368](../.x/tests/evaluation/units/lent_parts.lyr) prints
`heap+3 heap+1 heap+2 heap-3 heap-2 heap-1 heap+4 heap-4`. If a later argument
fails before the call starts, the caller unwinds all waiting arguments in
reverse evaluation order.

A `mut` loan of a tuple or a record is the same copy where the unit writes no local.
Elsewhere it is a place. A pattern reads what lies there. A name `(x : mut t)` in it
stands for the records of its part, see [lent_parts.lyr](lent_parts.lyr). A part in a slot
or a block, as the tail in `cons (_, (xs : mut list))`, has no record. Its place is the
number of the word of the machine where it lies. That of a cell is the word with its
contents, so one load reads either of them, and `cell_set` alone tells them apart. A write
goes to the part itself and nothing is copied back. An array is a block that stays where
it is, so a name for one is the word of the part, as the exclusive loan `f p.xs` is, and
needs no place. The same holds for a vec in a unit that writes no local. Unsupported is
such a name for a part that is a slice or a function.

To read `p.x` of a place asks for the records of `x` alone, see `held_field`, and a call
that takes a copy of `p.x` leaves the other fields where they are. The index of a path such
as `vs[f ()].x` runs once, so a field is looked up once too. A write is `place_put`, and
`place_free` gives the record back. In the program of a user each is one or two stores,
since a record of a place owns nothing. In that of a test both ask whether the record is
live, so a write to a place that is gone is a fault there.

## Places

In a unit that writes a local or names `mem`, `let p := mut e;` keeps a value with owners
in a [place](places.lyr) if the scope writes `p` or a field of it or hands either to a
call. Each word has a record in the table of the cells, and what reads the place has a
loan. The same holds for an [option or a result](holders.md#places). A box or a sum in a
slot has one record, and only where the scope writes it by `b := e;`.

```lyren full
let env.core.(mem.(box, mut), num.(u32))

let pair := (
  left  : box u32,
  right : box u32,
)

let main :=
  | () -> (
    let p := mut (pair (left := box 1, right := box 2));
    p.left := box 9;
    match p with
      | (left := (box a), right := (box b)) -> a + b
  )
```

- `x := e;` and `p.x := e;` run e, write its words and then drop the old owner once. A
  failure of e leaves the old one where it was.
- The unwind stack has one entry for the place. It reads the records at the end of the
  scope or on a failure and drops what they name then.
- A move or a match of the whole local reads the words, gives the records back and takes
  the value.
- If the text has a later `x := e;`, the move leaves the records and the entry. It writes
  `immediate_base` into each word of an owner, a value that a drop passes over. So it does
  not matter which arm ran or where a step failed: the next write and the end of the
  scope drop what is there. An array tells it by the word that names its block, for
  which `block_drop` has a test. A type with a declared destructor may use each word that
  there is. There the tag of the [option or the result](holders.md) around it tells, for
  which `drop_u4` has the arm `2147483648 -> 0`. See
  [RUN.PROG.823–824](../.x/tests/evaluation/programs/owned_values.lyr). Without such a
  tag the cell of the [moved fields](#fields-that-move) tells it for a record of up to
  eight fields: all of them count as moved until the write, see
  [RUN.PROG.482](../.x/tests/evaluation/programs/refilled_places.lyr).
- `mut (box t)` is the word of the slot. In a declaration that writes a whole input, as
  `| b -> (b := box 8;)` does, it is a place, and so is each local box of the unit that a
  call takes. The same holds for `mem.replace b e` and `mem.swap a b`, and for a
  declaration that hands an input on to such a one, over any number of calls.
  An arrow such as `mut (vec u8) -> u32` has the word alone, so a function that takes
  a place is no value of it, which is unsupported. An input `mut n` of a number is a place
  in every function, so `at := u32 at + 1;` changes nothing for the other inputs, see
  [written_numbers](../../tests/compiler/program/written_numbers.lyr). It does if a guard
  or a pattern chooses by `at` itself, since that match gives the number another name.
- So it is in a declaration whose written type ends with `mut t`, as that of `| p ->
  p.left`. It gives the records of the field back. The box stays with `p`: a write
  through the loan drops the old one, `mem.replace` moves it out, and the scope of `p`
  drops what is there last, also if nobody uses the loan.
- Once a unit has such a declaration, a function that hands an input to one of its inputs
  takes places too, as `| more xs -> more 3 xs` does, and so does an arrow in the
  declaration of a type. The arrow does not tell what the function behind it writes. If a
  call gives a function to another one, as `until (put 5) xs`, it takes places if that one
  does. A function that the unit names as a value elsewhere always does. See
  [fillers.lyr](fillers.lyr).
- A vec and a cell have such a place too, whose record holds the word that names them.
  `x := e;` puts another vec there, while `vec.push` and `cell.set` change the one
  that is there and make no place of its local. After a move the record holds
  `immediate_base`, so `vec_drop` and `cell_drop` pass over that word. The helper for a
  cell has the test only in a program that moves a cell out of such a place.
- A name that passes such a loan on, as `b` in `let j := b;`, gives the records of the
  place, and `j` gets no entry of its own. The checker tells which names these are, see
  `passes_loan` in [conversions.lyr](conversions.lyr). So a write of `j` drops the box of
  the caller, also where an arm chose the loan or a clause does the write.

## Arrays in lent records

An input `mut t` of a record with arrays is the numbers of its records, since the callee
may put another array into a field. To read `p.xs[i]` then reads the record first, and
Coda reads it again after each write to an element, because nothing proves that the write
leaves the table of the cells alone. In a loop that is a load, a shift, a sum and a check
for each access.

A function that only reads and writes elements cannot tell the difference, so it takes the
numbers of the blocks as a `ref` input does, and its caller reads the records once. It may
also compute with a number beside the arrays and hand the whole record to a `ref` input or
to another such function. [keepers.lyr](keepers.lyr) finds these declarations for all
callers at once. All other ones keep the records: one that writes a field, passes one on or
gives it a name, one with a clause, a handler or a future inside, one that the unit names
as a value, and one that some call gives an element, whose arrays lie in the block around
it. The arrays must hold values that copy, and what lies beside them must copy too.

The caller reads the records at the argument, before the later arguments run. No valid
program sees that. The record is lent from there on, and only reads of it may come
before the call, see [exclusive arguments](../.x/spec/21-resources.md#exclusive-arguments-and-explicit-mut).
A later argument that writes a field through a `ptr_mut` breaks the obligation that
`with unsafe` takes, see the [raw access model](../.x/spec/18-interfaces.md#raw-access-model),
and the evaluator ends that run as invalid.

## What it reaches

Each word has its own [region](README.md). Of two boxes from different arenas in one
pair, the one of the longer arena may leave the shorter one. The result of a call, of
a match and of a part of a function keeps a region for each word too, each joined over
all paths, see [result_places.lyr](result_places.lyr). A function that calls itself is
lowered again until none of them grows.

A result of more than 40 words has one region for all of its owners, and so has one
that finds no room: the masks of nested matches take 512 words and those of the
functions 2,048. Then `region_shared` marks what they reach. One owner may reach less,
so if it leaves an arena of that set, the program is unsupported and not rejected. No
owner reaches more, so a cell that reaches the whole set takes any of them.

## Places that begin empty

`let b : box u32 := mut mem.uninit;` gives `b` the records that a move leaves behind: each
word of an owner has a constructor without a payload, for which a drop does nothing, and
any other word is zero, see [empty_places.lyr](empty_places.lyr). A field may be an
array, whose word says that no block is there.

A write to a local that is an array fills the block of that local. So such a local has a
block from the start, and its slots are zero as behind a move, see `empty_box_block` in
[runtime_elements.lyr](runtime_elements.lyr). The end of the local passes over them, and
so does the first write. Without that a block that served before would end its old
owners again. An array of values that copy takes a block as it is.

Before the last field arrives, the live fields end in reverse order of acquisition.
When two owners can be live before then, a private cell follows the records of the
place. Its digits name the fields, newest first. A move removes a digit. A write
or exchange puts it first once the new value arrives. Writing the last field retires
the order for good. A whole replacement drops the saved words in their previous order.

A callee that borrows a field sees just the records of that field. The first record
of an owning field points back to the private cell and gives the field number.
The private cell names the form of the enclosing record. That tells the type of
the field, so a write to the first word can distinguish a whole replacement from
a write to a child that starts at the same word. Only the replacement changes
the order. Both links occupy the state words of live places, which own nothing
themselves. Neither the loan nor the place takes an extra word.

The [placement programs](../../tests/compiler/placement/pointers.md) compare the
same two boxes before and after the write that completes the record.

## Fields that move

Where the checker says that `p.x` moves and `p` is named elsewhere in its scope, the words
of `p` have records of their own from the start, as those of a place that `x := e;` writes
do, see [field_moves.lyr](field_moves.lyr). The move leaves the records of `p.x` empty. So

- the other fields stay, and may be read, lent, written or moved
- `p.x := e;` fills the empty records again
- each arm of a match may move another field, and the end of `p` drops what is there then

A nominal field with a destructor can use every payload word, and so can a field that
is a record or a tuple with such a value in it. For a local
record with up to eight fields, [empty_places.lyr](empty_places.lyr) uses
the extra cell after the words to track moved fields. A bit is set when
its field moves. A write clears the bit and drops the old value only if
the bit was clear. At scope exit [live_fields](runtime_vecs.lyr) gives
the finisher the remaining fields in reverse declaration order. A place
that starts empty still uses that cell for initialization order. An arm or a
turn that takes the whole record frees the cell with the other words, see
`mark_local` in [part_names.lyr](part_names.lyr).

In a unit without a destructor nobody can tell when the other fields end. There the last
move of a field takes the whole of `p` along, so nothing of `p` is left to drop behind a
call in the last place. In a unit with one, `p` has its records also for a single move, and
the other fields end with its scope, last first, as in
[RUN.UNIT.373](../.x/tests/evaluation/units/moved_fields.lyr). A name that a pattern gives
has no such records, so the move is unsupported if a destructor may run for another field.

When an input needs records, its place takes over an unwind entry at that input's own
binding position (reserving one first when the input had none). The
[later inputs](../../tests/compiler/program/count_inputs.lyr) still end before it,
whether the function returns or fails. Each input with nominal fields
keeps its own mask. In [TYP.PROD.315](../.x/tests/types/products/spread_defaults.lyr)
the second input closes its left field before the first closes its right
field. Both other fields leave with the result.

Where another field may be lent then, the checker says so, and `p` stays until the end of
its scope. If only some arms move a field, `p` stays until the end of its scope, and a
call there nests, as it does for a whole value that one arm moves.

The receiver of a [destructor](../elaborate/declarations.md#destructors) also
keeps its other fields until its body ends, even on its last use. In
[RUN.PROG.379](../.x/tests/evaluation/programs/endings.lyr) taking the file
leaves the buffer in place. Request `V` with the checker's solutions gives
`log closed` before `heap-1` for the moved file and `heap-2` for the buffer.

This holds for a field that is a box, a sum, a cell, a vec, an array or a product of
these. An array moves with its block, and `p.x := e;` puts the word of another one there. See
[RUN.PROG.474–487](../.x/tests/evaluation/programs/refilled_fields.lyr) for an initializer
that fails, waits or is cancelled.

Where the words of a field cannot tell that it is gone and `p` has no cell for that, as in a
record of more than eight fields, the field takes the whole of `p` along, as it does where
nothing else names `p`. If another field is used later or may be lent then, the move is
unsupported.

A place that changes holds no function that owns something. The checker refuses it before
the generator sees it: a function that gives away what it captured runs once, a field of a
declared type asks for one that may run again (`once`,
[RUN.PROG.487](../.x/tests/evaluation/programs/refilled_places.lyr)), and a place whose
type is a parameter or comes from the value is `unsupported region`.

## Futures and owned functions in results

An inferred result of `with attempt` can carry a concrete future or owned
function in `ok`. Its [shape](closures.lyr) identifies the code, so the
result stores only the captured or supplied words (even when the checker's
told type wrote the arrow as stored, see `kept_outcome` in
[results.lyr](results.lyr)). Dropping an unopened success drops the held
owners. Matching `ok` can move them to an await or a call. An `err` has no
such owners. See [RUN.UNIT.708–711](../.x/tests/evaluation/units/failures.lyr)
and [MEM.BORROW.776, 785–788](../.x/tests/ownership/borrows/partial_owners.lyr).

When a match chooses a future that returns another future, the child
can have different code in each arm. [one_of.lyr](one_of.lyr) asks the
outer bodies to return the same tagged layout. [queues.lyr](queues.lyr)
stores the tag and moves the captures into it. The tag selects the
child's body on await or its cleanup when discarded before the first poll.
See [RUN.UNIT.712–714](../.x/tests/evaluation/units/failures.lyr).

## Not yet

A write through a `mut` of a slot that a field of a sum or the result of a call lends,
`ref a` for one made for the call, a
function with owners in one of these, in a sum, an option or a result
outside the case above, one that `main`
gives, and a value of more than 40 words are unsupported. An attempt that a sequence
discards may give one.

A guard borrows the product. Once the arm is selected, [its binders](owners.lyr)
keep field records under the same rules as the inputs of a single clause.
Use the decision to consume the subject even when the payload lives in a
recursive sum's slot. In [arm_parts](../../tests/elaboration/rules/products/arm_parts.lyr),
moving the first field leaves the count readable and the last field to drop.
A [let pattern](../../tests/elaboration/rules/products/let_parts.lyr) keeps its fields
for the rest of the sequence.
In [guarded_move](../../tests/elaboration/rules/products/guarded_move.lyr), the spread
takes the list, replaces the line and still reads the position. Only the old
line remains for that arm to drop. When the guard fails the next arm can
return the entire record.
