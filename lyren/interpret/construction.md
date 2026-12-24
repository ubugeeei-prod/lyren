# Construction

How the [reference evaluator](README.md) runs a constructor and a record, and
reads a field.

A nominal value is a new resource that holds its representation. A plain
`new u32` takes the representation as given. With constructor clauses,
as in `new u8 with | () -> 3 | (n : u8) -> n`, the argument selects the
clause as it selects a candidate of an overload set, see [Calls](README.md#calls):
`()` takes unit, `u8` and `u32` take a number, an `option` input takes
`none` and `some`, and a nominal input the value of its declaration.
That clause runs in a frame of the nominal declaration, which owns the
argument, and its body gives the representation. `main` reports such a
value with its declaration and representation, as `value retry_count
3`. The scalar constructors `u32` and `u8` give their argument, which
then carries its width.

The checker selects a clause by the argument's type, which this
evaluator does not keep. When a number fits two heads, as a numeral
without a constructor fits both a u8 and a u32 input, the call is
unsupported rather than guessed.
Constructor clauses of one head are a group too, whose guards run in
the nominal declaration's frame, as in `new u32 with | (n : u32) when
big n -> 3 | (m : u32) -> m`.

A `default ()` call that the checker resolved constructs its target
exactly as applying that type to `()` does, through the same unit entry
and with no dictionary in between, so `default ()` at `retry_count`
reports `value retry_count 3` like `retry_count ()`. Without its
resolution the name `default` has no value and the run is unsupported.

A record runs its construction in two passes. The explicit fields are
evaluated once, in source order, in the caller's scope. Then each field
in declaration order either keeps its explicit value or runs its
initializer, in a frame of the record's declaration that sees only the
fields bound before it, so an overridden initializer never runs. The
record holds the field values. Its own resource drops first, where a
custom destructor would run, and then its fields from the last one
declared to the first, as
[partial moves and destruction](../.x/spec/26-destruction.md#exit-paths)
orders them, so a field that owns fields drops them the same way.
`main` reports a record by label, as in
`value size (width 512, height 512)`, and an option as its constructor
applies, as in `value none` or `value some 5000000000`. A numeral that no
written type reached is exact, and a negative one keeps a mark of its
sign, so it prints as written, as in `value some -1`. A payload that is
itself `some` or a nominal value takes parentheses, as in
`value some (some 255)`. Any other value, such as a function or a cell,
prints as `value other`.

A field holds the number its initializer or argument gave with the width
its declaration writes, as the checker typed it there, so
`size (width := 512,)` holds a `u32` 512 for `width : u32`. A later
initializer reads that width too, so `height : u32 := width + 1` adds as
a `u32`. `p.name` reads the field `name` of the record that `p` holds, as
[field projection](../.x/spec/26-destruction.md#field-projection-functions)
does. A receiver that is a place, a name in parentheses too, or a path of
projections from one, as `f.inner` in `f.inner.width`, stays where it is,
lent for the read, and each field of the path is read in place. Any other
receiver is a temporary, which the running frame drops once its field is
read, so `(size (width := 7,)).width + 1` gives 8 and drops the record in
`main`. A field of a place that an argument lends to a `ref` or `mut`
input is lent in place, so `peek s.h` for `h : handle` gives `peek` a
view of the handle that `s` keeps, and the frame that owns `s` drops the
record and then the handle, as INF.PROJ.027 runs. Any other field read
must copy: one that holds a resource, read by value or from a temporary,
needs a place inside the record, so such a run is unsupported 1. So
`| (f : frame) -> f.inner.width`, for a `frame` whose `inner` is a
`size (width := 512,)`, gives 512 with request `D` as `drops
width_of,width_of destroys frame,size value 512`: the frame that owns `f`
dropped it, the record first and then its field, and a rule renders its
fields through the holes of a text, as RUN.UNIT.014 gives
`"title: Reading\nlimit: 3"`.
