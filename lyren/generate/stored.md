# Function values in a place

How the [generator](README.md) keeps a function in a sum, a record, a tuple, an option,
a result or an array, and how it calls one from there. [Function
values](lowering.md) that a function only takes or gives need none of this.

```lyren full
let env.core.(num.(u32), text.(string))

let pass := (
  name : string,
  run  : u32 -> u32,
)

let main :=
  | () -> (
    let k      := 3;
    let passes := [
      pass (name := "inc", run := inc),
      pass (
        name := "mul",
        run  :=
          | (n : u32) -> n * k,
      ),
    ];
    passes[1].run (passes[0].run 4)
  )
```

[Chapter 28](../.x/spec/28-computation.md#functions) asks for a tagged sum where the
choice is finite and known, and for no pointer to code. The functions that a unit puts
in places of one arrow are such a choice.

## Value

- The type of a place says the arrow alone, each input and the result, so `inc` and the
  closure above have one type there. [stored.lyr](stored.lyr) makes it from the written
  arrow. Where none is written, as in `[inc, double]`, the function tells it.
- The value is a row of words: the number of a function, the words that it holds, and
  zeros. `mul` above is the row `1 3 0 0`. Nothing is requested for one.
- The place needs no layout of what the function takes and gives. So the payloads of a sum
  are first measured without the signatures of their functions, and those are
  [read](signatures.lyr) once no sum is being measured. So `left` may have a function that
  gives `right`, and `right` one that gives `option left`, in either order. A template
  applied to an arrow, as `holder (u32 -> left)` in a payload, is measured as an instance
  of its own beside the one with the signature. Both count against the
  [limits](limits.md).
- Every place of a unit has the same number of words, which is four unless a function
  needs more. [rooms.lyr](rooms.lyr) adds up the words of the locals that each function
  in a place names, and of the arguments of a call with too few of them, before any type
  is known. So a function that holds five words makes every place of its unit six words
  wide. [measures.lyr](measures.lyr) tells the words of a local from what is written: the
  type of an input or a binding, the result of a function, the head of a call and the
  parts of a tuple. For `a` in an arm `| some (a, b) -> ...` it reads the type of what the
  match looks at, see [payloads.lyr](payloads.lyr). A plain text literal can be a
  two-word `str` when the generator reads the checker's answer. Collection reserves both
  words before that answer is available. A text with holes or a written `string` takes
  one word. A `bytes` literal takes two. Anything else that the source leaves unknown
  counts as one word.
- When a local copies a tuple, collection follows the binding visible at the
  copy. A completed block, match arm or lambda cannot hide the outer name.
  For a top-level tuple without a signature, collection adds the widths of
  its parts. See [TYP.PROD.270-276](../.x/tests/types/products/aliases.lyr).
- When [the parser](../elaborate/arms.lyr) turns several clauses into a match,
  it creates an input and a use of that input in the subject as consecutive
  names with the same span. The input carries its type. Its enclosing pattern
  precedes it in the arena, so collection reads the paired input before
  searching the surrounding scope. See
  [TYP.CLAUSE.088–091](../.x/tests/types/clauses/values.lyr).
- A partial application holds the arguments from every group. In
  `(total (u64 3)) (u64 4)`, the two inputs of a three-input function
  need four words plus the tag. Naming the prefix in a local binding
  does not change that width. Follow the earlier names to the clause
  and count the captures there once. A complete call keeps no arguments.
  A captured name from `let (a, b) := both ()` takes its width from the
  corresponding part of the written result of `both`. A signature on the
  binding also supplies these widths, including through field labels.
  See [RUN.UNIT.680–688 and 696–700](../.x/tests/evaluation/units/functions.lyr).
- A call such as `through i cb` can also need room for `cb`. When the
  declaration passes that input directly to `fs[i]` or a function in a
  record, the caller tells the width of the callback. The written arrow
  identifies the input even in `(through i) cb`. Named calls share the
  `measure_steps` allowance for following a callback. Revisiting the
  same input on the current path stops that path. See
  [RUN.UNIT.701–704 and 715–717](../.x/tests/evaluation/units/calls.lyr) and
  [EFF.JOIN.079–080](../.x/tests/effects/joins/parts.lyr).
- It copies, so it goes to another name, into a second place and through a loan of its
  sum. A captured owner stays with its scope and is dropped there once, since the
  function only holds a loan of it.
- A local that `mut` makes of a function is such a place too, of the written arrow or
  of the one that its first function tells, and so is a field, an option or a part of a
  product with an arrow. Its words are cells, see [pointers.lyr](pointers.lyr), so
  `f := ten;` writes another function there, and a copy taken before keeps the older
  one, as in [SYN.BIND.110 to 117 and 129](../.x/tests/syntax/bindings/functions.lyr).
- A letter may stand for a place, and the arrow in a type argument tells and takes
  letters: `fold : list (a -> a) -> a -> a` finds `a` from the list.

### Functions that move

A function that takes an owner it holds may run only once, and a place copies. So a part
of a tuple keeps such a function as the value that it is, the words that it holds, and
its type names the code. The tuple has [`owner_mark`](owners.md#value) then:

- It moves as a whole, and a pattern takes the function out as a local that owns it. The
  call ends the owners. If no call comes, they go with whatever holds the function last,
  also on a failure, in the order of [function values](owners.md#function-values).
- An arrow that the checker told for the part still chooses its instance.
- A loan of the tuple gives a loan of the function, which nobody calls. To name it once
  more is unsupported `expression`.
- A function that owns arrays alone copies at each use, which no part of a tuple does, so
  it is unsupported `expression`. So is one that moves in any other place, below.

[TYP.TERM.153 to 167](../.x/tests/types/terms/held_owners.lyr) check when each owner goes.

### Inputs one after the other

`| m -> (| n -> e)` runs nothing between its inputs, and the arrow of its place gives
both at once. So a clause that goes into a place, or a function that moves in a tuple, is
read as `| m n -> e`, see `join_inputs` in [dispatch.lyr](dispatch.lyr). A clause that does
something before it gives the inner one stays unsupported there, as does one that writes
its result. [TYP.TERM.122 and 168 to 171](../.x/tests/types/terms/) show it.

## Call

- Each arrow with a place has one S0 function, its dispatcher, as `lrs7` after its
  number among the declarations. It matches the first word and calls the function with
  the words that this one holds, so S0 needs no indirect call.
  [dispatch.lyr](dispatch.lyr) writes it.
- When a field of a local or an indexed function is called in groups,
  as in `((p.f x) y) z`, [closures.lyr](closures.lyr) passes all arguments to
  the dispatcher in order. The prefix is used immediately. No intermediate
  function needs a place. See [the grouped calls](../.x/tests/inference/application/selections.lyr).
- What a call may request, fail with and reach is what any function of the dispatcher
  does. When a new arm can change these facts, lower the dispatcher again
  and revisit its readers as in a [recursive group](passes.lyr).
- During typing, a finished arm with no effects, requests, failures or result
  regions adds only a read and a call from the dispatcher. Record both so a
  later change still invalidates the dispatcher and a pause can reach its
  callers. A stale dispatcher always takes the full path. The final program
  still contains every arm. See the [visit counts](../../.x/bench/retries.md).
- A function may put itself in a place and call it from there.
- The arms of a match may give a place different functions.
- A call that ends an arm or a body gives its triple as that of the arm. One
  that gives a function which goes into a place does not, since the value of the place
  has more words.

## Arms that give different functions

```lyren full
let env.core.(bool.(bool, false, true), num.(u32))

let pick : bool -> u32 -> u32 :=
  | b -> match b with
    | true  -> inc
    | false -> dec
```

The type of a function value names its code, so no such type fits both arms. The match
gives a value of a place then, and `pick true` in `apply (pick true) 7` is one. The first
arm that gives a function tells the arrow.

- The first arm is lowered before another one differs. So this ends the run, and the unit
  is lowered again with that match known, as for a clause that takes an owner, see
  [one_of.lyr](one_of.lyr) and [taken.lyr](taken.lyr). A match whose arms give one
  function keeps the code of a direct call.
- The 32 retry records also cover moves into closures and wider captures in
  [returned groups](turns.md#returned-groups). When an ordinary place
  cannot hold a concrete future, the first request saves its width if
  only concrete futures precede it. Later arms can still widen the row.
  A restart without drafts clears the rows with the retry table.
  [RUN.UNIT.649](../.x/tests/evaluation/units/task_handles.lyr) fits 17
  independent selections in 17 records. The [probe](../../.x/bench/retries.md)
  distinguishes a full table from a group wider than 40 words. Both limits
  still give unsupported `expression`.
- What a place does not hold is unsupported here too, see below.

A [selected child of a join or race](turns.md#returned-groups) can own
its captures. It uses a separate entry for each width and result type.
The [arm table](dispatch.lyr) tells the [drop helper](holders.lyr) what
each tag holds.

A stored signature lists the inputs and result of a call. The tag selects
the actual captures. Both [copy checks](value_copies.lyr) stop at a stored
child that owns its captures, even inside another future. Awaiting a local
moves the group once. [MEM.SHARE.634–635](../.x/tests/ownership/sharing/races.lyr)
check cleanup in a loop and under shadowing.
[RUN.UNIT.646–648](../.x/tests/evaluation/units/task_results.lyr) check box
lifetimes and scalar captures through locals and futures.

The restrictions below apply to copyable places.

## Not yet

| Form | Verdict |
| --- | --- |
| A function that takes a captured owner, so that it may run only once, but as a part of a tuple | unsupported `expression` |
| A clause that runs steps before it gives another clause, as `\| m -> (let k := m * 2; \| n -> n * k)` | unsupported `expression` |
| A function that holds more than three words where nothing written tells it, as two `u64` values from a call with an inferred result | unsupported `expression` |
| A callback wider than three words that reaches a stored function beyond the forwarding limit or through an unwritten input type | unsupported `expression` |
| One that holds more than 13 words | unsupported `expression` |
| One that holds more than eight locals | limit 14 |
| A function that holds another place with a function | unsupported `expression` |
| A partial application that reads a function directly from a record input field and stores the resulting closure in a returned record, as `swapped m.combine` in `flip` | unsupported `expression` |
| A call of one with too few arguments, as `f 3` for `f : u32 -> u32 -> u32` | unsupported `input` |
| A main that gives one | unsupported `result` |
| A first arm that gives an open function where no result of a function tells the arrow, as `same` before `inc` | unsupported `instance` |
| Two functions for one letter, as `choose b inc dec` with `choose : bool -> a -> a -> a` | unsupported `instance` |
| A letter that stands for a function which its own function puts in a place, as `wrap inc` with `wrap : a -> option a` | unsupported `input` |

A function may capture a function value passed as an input and store the resulting
closure in a record. For example, this shape compiles natively:

```lyren full
let env.core.num.(u32)

let ops := (combine : u32 -> u32 -> u32,)

let swapped : (u32 -> u32 -> u32) -> u32 -> u32 -> u32 :=
  | join x y -> join y x

let wrap : (u32 -> u32 -> u32) -> ops :=
  | f -> (combine := swapped f,)

let main :=
  | () -> (wrap (| a b -> a * 10 + b)).combine 1 2
```

The generator still refuses a partial application that reads a function
directly from an input record field and stores the resulting closure in a returned
record. `flip` has that shape:

```lyren full
let env.core.num.(u32)

let ops := (combine : u32 -> u32 -> u32,)

let swapped : (u32 -> u32 -> u32) -> u32 -> u32 -> u32 :=
  | join x y -> join y x

let flip : ops -> ops :=
  | m -> (combine := swapped m.combine,)
```

The evaluator and the direct Coda compiler both give 21 for these examples when
`combine` is `| a b -> a * 10 + b`. The [CLI cases](../../tests/elaboration/stored/transcript.txt)
also select the generator with `--generator 256`. It reports N38
`unsupported expression` at `swapped m.combine`. The expression lowering sends a
function-valued result to [`function_at`](arrows.lyr), which marks it unsupported when
it cannot match the result to a stored arrow. [#232](https://github.com/lyren-lang/lyren/issues/232)
tracks the broader work on higher-order and escaping applications.

A function that captures another place which contains a function stays unsupported on
purpose. A place is a row of one size, so `g` in

```lyren full
let env.core.(num.(u32), option.(none, some))

let main :=
  | () ->
    let f := some (| (n : u32) -> n + 1)
    let g := some (
      | (n : u32) -> match f with
        | some h -> h n * 2
        | none   -> 0
    )
    match g with
      | some h -> h 4
      | none   -> 0
```

would be a row that contains another of its own size, and a loop could nest them without
end. Two ways are open:

- The inner row lies in storage behind a word. Chapter 28 forbids to take storage without
  a word of the program: "Never infer cloning, heap promotion or reference counting". So
  the program would have to name the storage and its lifetime.
- Each arrow has a size of its own. Then a function may hold a place of another arrow, as
  long as no arrow reaches itself. This needs no storage, but `f` and `g` above stay out.

The checker refuses the first form in a place with a written arrow, where the function
may be called again, and accepts it where none is written and one call follows, as in
`match some (| (n : u32) -> n + eat b) with | some f -> f 1 | none -> 0`. An option, an
array and a record hold no function with an owner here either, and a tuple does.

### From the build

```lyren
let env.core.num.(u32)

let add : u32 -> u32 -> u32 :=
  | a -> (| b -> a + b)

let three := comptime (add 3)

let main : () -> u32 :=
  | () -> three 4
```

is 7. The clauses need a binding for `a` with the value 3, and nothing at the use has
one. So [request `K`](../interpret/stages.md) writes the bindings of the locals that the
clauses name in front of a reference to them, as if the source were

```text
let a : u32 := 3;
| b -> a + b
```

- The reference is a leaf with its own sibling link, so the checker's resolutions still
  refer to the same nodes. [Reachability](reach.lyr) and each
  [ranking walk](recursion.lyr) follow the shared body once. All uses share that syntax,
  so a change specific to one use must stay outside it.
- The bindings are constants. A function value of such clauses holds no word, its type
  names the literal, and the function that runs the body [binds them](captured_values.lyr)
  before it. So an array among them is made for each call and ends with it, and no value
  outlives what it holds. Two literals are two functions, also with equal constants.
- That function starts without locals. A name in the clauses is one of their own, one of
  these bindings or a declaration of the unit, and never a local around `comptime`. An
  input hides a binding of its name. The value and the type of a binding see neither the
  inputs nor the bindings before it, since they come from the maker. The cases are
  [EFF.STAGE.059, 083 and 084](../.x/tests/effects/staging/composed.lyr) and
  [610 to 628](../.x/tests/effects/staging/captures.lyr).
- Each binding has the type that the source writes for the local, so `none` and `7` need
  no more. A direct call can also give its binding the declared result type
  `str` or `string`, as in [label_width](../../tests/programs/label_width.lyr).
  The evaluator checks for a [hidden declaration](../../tests/elaboration/refusals/captured_callee.lyr)
  before leaving the maker. Otherwise the value must tell all of its type, as
  in `let t := n * 2;`. An untyped text, a `none`, an empty array, a type naming a
  local or a number whose width has no word, such as `u5`, does not. The detail of the
  literal says so, and the function that binds it is an unsupported `expression`.
- A letter in such a type stands for what the use of the value asks. The literal carries
  no other instantiation of type parameters.

[`next_coda`](../coda/README.md) reads the literal as any other expression, see
[staged.lyr](../coda/staged.lyr). So this generator only writes a program with one if
something else in it stops `next_coda`.

A unit has at most 512 functions in places, or limit 14 ends it. A place takes four
or more of the 57 words of names that limit 6 gives a function, and putting a function
there as many again, so a local literal of a table is short. A [constant
table](arrays.md#constant-tables) that the unit declares takes no names:

```lyren full
let env.core.(array.(array), num.(u32))

let passes : array pass 2 := [
  pass (name := "inc", run := inc),
  pass (
    name := "square",
    run  :=
      | (n : u32) -> n * n,
  ),
]
```

The value programs are in [stored](../../tests/compiler/placement/stored.md).
