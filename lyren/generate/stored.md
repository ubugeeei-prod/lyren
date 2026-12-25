# Function values in a place

How the [generator](README.md) keeps a function in a sum, a record, a tuple, an option,
a result or an array, and how it calls one from there. [Function
values](lowering.md) that a function only takes or gives need none of this.

```lyren
let pass := (name : string, run : u32 -> u32)

let main :=
  | () -> (
    let k := 3;
    let passes := [
      pass (name := "inc", run := inc),
      pass (name := "mul", run := | (n : u32) -> n * k)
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
- Every place of a unit has the same number of words, which is four unless a function
  needs more. [rooms.lyr](rooms.lyr) adds up the words of the locals that each function
  in a place names, and of the arguments of a call with too few of them, before any type
  is known. So a function that holds five words makes every place of its unit six words
  wide. [measures.lyr](measures.lyr) tells the words of a local from what is written: the
  type of an input or a binding, the result of a function, the head of a call and the
  parts of a tuple. Anything else counts as one word.
- It copies, so it goes to another name, into a second place and through a loan of its
  sum. A captured owner stays with its scope and is dropped there once, since the
  function only holds a loan of it.
- A letter may stand for a place, and the arrow in a type argument tells and takes
  letters: `fold : list (a -> a) -> a -> a` finds `a` from the list.

## Call

- Each arrow with a place has one S0 function, its dispatcher, as `lrs7` after its
  number among the declarations. It matches the first word and calls the function with
  the words that this one holds, so S0 needs no indirect call.
  [dispatch.lyr](dispatch.lyr) writes it.
- What a call may request, fail with and reach is what any function of the dispatcher
  does. New ones turn up while the unit is typed, so its functions are lowered again
  until nothing changes, as in a [recursive group](recursion.lyr).
- A function may put itself in a place and call it from there.
- The arms of a match may give a place different functions, also where the result of a
  function may not.

## Not yet

| Form | Verdict |
| --- | --- |
| A function that takes a captured owner, so that it may run only once | unsupported `expression` |
| A function that holds more than three words where nothing written tells it, as `a` and `b` of `let (a, b) := both ();` that are `u64` | unsupported `expression` |
| One that holds more than 13 words | unsupported `expression` |
| One that holds more than eight locals | limit 14 |
| A function that holds another place with a function | unsupported `expression` |
| A call of one with too few arguments, as `f 3` for `f : u32 -> u32 -> u32` | unsupported `input` |
| A main that gives one | unsupported `result` |
| A letter that stands for a function which its own function puts in a place, as `wrap inc` with `wrap : a -> option a` | unsupported `input` |

A function that holds another place stays unsupported on purpose. A place is a row of
one size, so `g` in

```lyren
let f := some (| (n : u32) -> n + 1);
let g := some (
  | (n : u32) -> match f with
    | some h -> h n * 2
    | none   -> 0
)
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
`match some (| (n : u32) -> n + eat b) with | some f -> f 1 | none -> 0`. An option, a
tuple and a record hold no other owner here either.

### From the build

```lyren
let add := | (a : u32) : (u32 -> u32) -> (| (b : u32) : u32 -> a + b)

let three := comptime (add 3)

let main : () -> u32 := | () -> three 4
```

is 7 in the evaluator and an unsupported value at build time here, as are clauses that a
function of the unit gives, `comptime (compose f g)` and a table of these. Without
`comptime` the program above works. A copy of the clauses in the place of `comptime e` would
not do: the rows of request `E`, such as the checks and the moves, name the nodes of the
original. So the literal should bind the locals that the value holds, as `a := 3`, and
refer to the node of the original clauses, and the generator should lower them without
the locals around the `comptime`, as `unit_value` does for a declaration. Clauses with
type parameters stay out, since the value does not tell what they stand for. Nothing in
the sources of Lyren needs this yet.

A unit has at most 512 functions in places, or limit 14 ends it. A place takes four
or more of the 57 words of names that limit 6 gives a function, and putting a function
there as many again, so a local literal of a table is short. A [constant
table](arrays.md#constant-tables) that the unit declares takes no names:

```lyren
let passes : array pass 2 := [
  pass (name := "inc", run := inc),
  pass (name := "square", run := | (n : u32) -> n * n)
]
```

The value programs are in [stored](../../tests/compiler/placement/stored.md).
