# Handlers in Coda modules

[`lsp_parse`](../elaborate/handlers.md#how-it-works) leaves `ANSWERS` for a handler and
`REQUEST` for a request. [links.lyr](links.lyr) and [link_requests.lyr](link_requests.lyr)
lower them for Program mode and for a [component with such a
memory](world.md#the-memory-of-a-program), where each clause ends with `k`. One that never calls it is
a [way out](#a-request-that-never-comes-back), and what one does behind `k` is
[work that waits](#work-behind-k). [Futures, handlers and workers](suspension.md#2-handlers)
has the design for the rest.

## The word of the innermost link

A handler keeps a link in the frame of its function. A word of the request header, behind
that of the [provider](providers.md#the-word-of-the-provider-in-place), holds the address
of the innermost link in place, and 0 without a handler.

| Offset | Holds |
| --- | --- |
| 0 | The address of the link around this one, or 0 |
| 4 | The [number of the handler](#handlers-in-an-object) |
| 8 | The provider in place around the handler |
| 12 | A word for each clause, the address of what it captures or 0 |
| Behind them | The inputs that the handler keeps, each at its own alignment |

- `ANSWERS` runs the inputs from left to right, fills the link, writes its address into
  the word and lowers the computation without tail calls. Behind it the old word returns,
  and the inputs are read from the link again.
- A failure that leaves the computation writes the old word back and then drops the
  inputs. Both are entries among the [owners](drops.lyr), so they run in the reverse
  order of the handlers and scopes, and an `attempt` inside leaves them alone.
- No function gets an input for its handlers. So a function that puts a handler around a
  call of itself has one instance, and a function value finds the handlers around its call.

`with h (e)` for a function `h` is the call of `h` with a function of `e`. The parse
filter has made that function, and `link_apply_handlers` writes the call into the tree.

### Vecs, arrays and cells as inputs

What such an input has in the frame lies in the link. A clause takes it as any function
does, and writes the new one to a place in the frame of the function for the request, which
copies it to the link behind the call. So a clause may give two arrays in another order.

### Handlers as values

`attempt`, `attempt t` and `alloc p` may be bound, passed and returned before a `with`
uses them. [handler_values.lyr](handler_values.lyr) rewrites them in the tree before
anything else reads it. An `attempt` occupies no words. Its type still distinguishes
it from `()` so a program can print `other` for it, as in [RUN.UNIT.651](../.x/tests/evaluation/units/future_results.lyr).
The value of `alloc p` is the provider `p`. The scope under such a value gets the word
of its type back. A handler that a call gives runs in front of the scope.

### Local handlers and second names

An instance is made of a declaration, but a handler of a function's own has letters in its
type. So [local_functions.lyr](local_functions.lyr) makes a declaration of every local
function with letters. What it takes from around it are its first inputs, and each use
gives them. `let h := caught` lets `h` mean `caught`, and in `let h := caught 10` the name
keeps the `10`, which runs once. A call with all of its inputs that has an effect stays
where it is, since it would run at each use. An owner that such a function reads is lent to the
declaration, and one that the function uses up is refused.

### Functions that work at many types

An instance has one type for each input, and `{a : type} -> a -> a` is none. So a call that
gives such an input calls a copy of the declaration in which each use of the input names
the function ([polymorphic_inputs.lyr](polymorphic_inputs.lyr)). The input of the copy is
what the function takes from around it, or `()`. A partial call has its arguments there,
which a read has to copy, and each runs once where it stood. One copy serves all calls that give the
same function, also those in the copy itself. A letter such as `g : type -> type` gets what
the function at the call makes of its input. A program that makes a new function in each
turn, or hands on such a function as a value, is refused.

In front of this a use of `first`, as declared in `let first := id`, comes to mean `id`,
since an instance is made of clauses ([other_names.lyr](other_names.lyr)).

A local function that uses up an owner runs once and stays where it is. Its letters get
the types of that use. An unknown that nothing tells stands for `()`. The unknowns in `g a`
stay as long as `g` is a letter or unknown itself, since the call tells them.

### Letters that stand for functions

`ap : (a -> b) -> a -> b` gives a function where `b` is one, as in `ap pick x`. What the
call of `f` makes would then lie in the frame of `ap`. So such a use means a copy that has
the types of the use ([given_letters.lyr](given_letters.lyr)), and
[full_inputs.lyr](full_inputs.lyr) gives it the later inputs too: `| f x y -> f x y`. An
input that owns something needs a call with all inputs at each use of the maker, which
[full_uses.lyr](full_uses.lyr) checks.

### Inputs that a pointer reads

An input `ref u32` is the number itself and has no address. Where the body makes a pointer
to the input, or hands it on to a function that does, the input takes the place instead,
as `mut u32` would ([place_inputs.lyr](place_inputs.lyr)). A local that a call lends
there lies in the frame, and so does a record of scalars with such a part. A new value
goes into the frame of the caller, where it lasts as long as the body around the call
([Chapter 26](../.x/spec/26-destruction.md)). So a partial application keeps a pointer to
either, and a call that takes one is no tail call (`place_makes_one`). A field of what a
call, a block or a `match` gives by value is such a new value, and one of what it lends
is not.

A pointer can also start at a loan with another name: that of a `let` or an arm, a part of
a tuple or of `some`, or what a call, a block or a `match` gives
([place_loans.lyr](place_loans.lyr)). Each step from there back to the place has to give
the address, or none may, since a number that is read as an address is a wrong result. So
[place_sources.lyr](place_sources.lyr) walks all steps before one of them changes. One
of them is `ref v.r.a`, the place behind the loan in `v.r`, so `v` itself needs no
place. A tuple or an option takes the place of a part where a pattern opens it and each
call writes it itself, or where its name has no other use. A field or a result with such
a part changes for all who read it, so each of them has to open it with a pattern or be
a step itself ([place_reads.lyr](place_reads.lyr)). That also goes for a pattern of the
record behind a loan, and the default of a later field cannot read such a field at all.
A field that is updated (`v.r := ...`) or borrowed as `mut` (`mut v.r`) keeps its type,
since `lower_place_select` follows a promoted field's address rather than taking its
slot. Whole-record writes (`v := view (...)`) still work.
A field of a record with type parameters is no step, since each use of the type makes
its fields again. An input that is a function gives a place if each call hands over the
same function ([place_callees.lyr](place_callees.lyr)). Elsewhere the loan keeps its
number, and the pointer is refused.

### A handler that a match chooses

A request that never comes back needs a handler that is known at the scope. After
`let h := match n with | 1 -> near | _ -> far`, [chosen_handlers.lyr](chosen_handlers.lyr)
lets `h` mean `n`, and each `with h (e)` becomes the match with `near (e)` and `far (e)`
in its arms. So the choice looks at `n` once more for each scope, but `n` stays as it was
at the `let`. If making the handler of an arm has an effect, the `match` stays where it
is. Each arm names a function, which may have numerals and names behind it. What
the match looks at has to be a value that a use copies.

## A request

Each operation with its type has one function, `cl_ask_<n>`, which a request calls, also
as a tail call. It goes from link to link and chooses by the number whether the handler
has a clause for the operation. The checker accepts no request without a handler, so the
end of the list is a trap.

1. The word gets the link around the handler, and the provider that around it. So a clause
   asks the handlers outside of its own, and its boxes come from where the handler stands.
2. The clause takes its captures, the inputs in the link and those of the request. It is a
   function that is known at the call. It owns the inputs, so it drops what it does not
   pass on before the request comes back.
3. The new inputs go into the link, both words get back what they held, and the request
   returns the answer.

An entry with a type, as `get s`, is matched like any other part of a type when a call
makes an [instance](programs.md#6-instances), so it can be the only place that tells the
type. The function of `get u32` has no case for the handlers of `get u8`.

A request costs a step for each link between, and neither a block nor a slot. A second
operation with the same name in another module is another operation.

## A request that never comes back

A request of an operation without `k` is a failure for the lowering.
[link_exits.lyr](link_exits.lyr) puts `fail t` in place of `LOST` operations in every row
of the unit, before anything reads them. The type `t` is a product with the inputs of the
operation as its one component, and the declaration of the operation as the label, so no
failure of the source is the same one. `stop u8` and `stop u32` are two such types.

- Each function between has a tag for it in its [results](effects.lyr), and drops what it
  holds on the way. A handler inside puts the word of the link back first, so a drop runs
  under the handlers around what it drops.
- `ANSWERS` takes those that it names, as `attempt` takes a failure. It reads the inputs
  that are left from the link and puts those of the request behind them. The clause then
  stands in the source, behind the handler.
- `attempt` lets such a request pass, also without a type.
- A child of a [scope or group](suspension.md#tasks-of-a-scope) sends the same tag
  and inputs as a call. Its siblings close before the enclosing handler takes the
  request. See `scope_stop_request` and `task_stop_request` in the
  [program tests](../../tests/compiler/coda/next/README.md).
- A function value has one list of results. So a function that can request such an
  operation has to be [known where it is called](known_callees.lyr), as one that can fail.
  What a lambda gives to a function with a letter for its effects comes from
  [its body](lambda_fails.lyr).

The nearest handler in place is also the nearest edge, so no address has to say which
link is meant.

## Work behind `k`

`SETTLED (e)` stands around a handler with such work, and `LATER x f` at the end of its
clause. [link_work.lyr](link_work.lyr) lowers both. `LATER` gives `x`, which answers the
request, and leaves a record for `f` in a list. When `e` is done, its value goes through
the list, the newest record first.

- `SETTLED` opens a link of its own around that of the handler. No handler has its
  number, so requests pass it. It holds the address of the newest record. A clause runs
  under the link around its handler, so `LATER` finds the list in the innermost one.
- A record is a block of the request heap: the address of the one before, a word with the
  number of the function and the class of the block, and the captures of the function as
  in the environment of a closure. The clause has returned when the work runs, so a frame
  could not hold them.
- An owner that the work names, as a box or a vec, moves into the record. The function
  owns it then and drops it on a way that does not take it. No other closure can hold an
  owner yet.
- `cl_settle_<n>` takes a value of one type through a list. It is a loop, so the length of
  the list costs no stack. It chooses the function by its number, calls it and gives the
  block back. The link is closed by then, so the work asks the handlers outside. A vec, an
  array or a cell in the value lies in the frame around `SETTLED`. The work writes the new
  one into the frame of the loop, which then copies it there.
- An entry among the owners gives all blocks back if `e` leaves by a failure or a request
  that never comes back, and no work runs. `rt_work_drop` first drops what a record owns,
  which the number of its function tells. One that ends at the handler itself does not
  leave `e`, so the work runs with what its clause gives.

The checker lets such work neither fail nor stop, and lets it hold no loan. The block is
no request to a provider, and no row names it. So a full memory ends the program with
`Not completed: the space for waiting work is full` and status 3, without any cleanup, as
the end of the [call stack](recursion.md#what-is-left) does.

## Requests that wait

The clause of `ask` may give turns, although the row of who asks says only `ask`:

```lyren
let keep : u32 -> (() -> a / (ask, e)) -> a / (async, e) :=
  | s (ask n k) -> (
    give_turn ();
    k (s + 1) n
  )
  | s x -> x
```

- [ask_turns.lyr](ask_turns.lyr) looks for such clauses and adds `async` to each row that
  names one of their operations. So whoever asks can stop, and its state holds that of the
  clause.
- Meanwhile the handler has given its inputs away. A request of another task waits in a
  [queue](ask_queues.lyr) in the link, and the first one there goes on when the clause is
  through. Other tasks keep their turns. A handler without inputs gives nothing away, so
  the clauses of two tasks go on side by side there.
- A clause that is cancelled leaves the inputs of the handler as they were. One box without
  an owner inside may be in use then, if each clause passes it to `k` or hands it to a
  function that gives the next one. The link [holds](ask_holds.lyr) the box: `rt_req_free`
  only notes that it is gone, and the handler has it back or the block goes with the answer.
- Any other owner is refused with `unsupported memory` if the program has a `race`, a scope
  or a function that gives turns and fails (`turns_over_an_option`).
  [Chapter 28](../.x/spec/28-computation.md#cancelled-clauses) gives back any whole
  owner, which is not lowered yet. A handler beside other threads is refused with
  `unsupported effects`.
- If the work behind a `k` is cancelled, its function drops what it took along. The older
  records are dropped behind it.

[asked_programs.txt](../../tests/compiler/coda/next/asked_programs.txt) compares the order
with the evaluator.

## Recursions

A handler calls its body, a body can ask, and a clause can install a handler. The calls
through function values go by type. So one handler around another with a body of the same
type is a cycle for the check of [recursions beside frames](recursion.md), and such a
program is lowered with `PR`, as the driver does after `unsupported recursion`. There
the functions of requests ask for room in the stack like a function value.

## Operations of the host

A clause may answer an operation of the [host](host.md), as `give_text`. The function that
looks for the link does not end in a trap then: behind the last link it asks the host, as a
call without handlers does. Every module may declare the operation, so its code and not its
name says whether a clause is for it.

`main` tells which requests can get there. An effect of the host that `main` has not is
answered by some handler each time, so the program needs nothing of that host.

The operation only reads its texts, but a clause has each as a `string` of its own. So the
arm copies a text in front of the clause, in a program whose texts go back.

## Handlers in an object

A program whose modules are [built apart](split/README.md) has links as well. One stack of
links runs through all objects, so each object has a range of numbers of its own.
`link_first` is where that of the module starts. A request takes this number off before it
chooses, and passes every link of another object.

No object calls another one with an operation of the program in its type. The splitter
gives the text of such a function to who calls it, so a request and its handler lie in the
same object, with calls into others between them.

What changes the declarations of the whole program stays out, since other objects call
them by their types. That is each pass that `link_prepare` runs only if `links_asked` says
so, such as [ask_turns.lyr](ask_turns.lyr) and [local_functions.lyr](local_functions.lyr). So
a handler whose clause waits is refused, and no handler settles an effect of the host.

## What is refused

| Program | Verdict |
| --- | --- |
| A handler for an operation of the host in an object of a program built apart | `unsupported effects` |
| A handler in a library or a world, which has no such header | `unsupported effects` |
| An owner in a lambda inside of the work behind `k`, as in any other lambda | `unsupported type` |
| Work behind `k` that gives a function which it makes, whose [environment](programs.md#functions-that-a-call-makes) would lie in its frame | `unsupported memory` |
| An operation of the host with `async` that has a clause and still reaches the host | `unsupported effects` |
| A vec, an array or a cell as an input of a request, which the checker does not take either | `unsupported memory` |

The [programs](../../tests/compiler/coda/next/handler_programs.txt) of suite 75, also
those with [types in a row](../../tests/compiler/coda/next/entry_handler_programs.txt),
agree with the evaluator, and `deep_links` of [deep_programs.txt](../../tests/compiler/coda/next/deep_programs.txt)
puts a handler around itself. `links_turns` uses up, returns and loses a box in the link
20,000 times in one page, and `later_turns` does so with 60,000 records, most of which
no work takes. `later_owners` has boxes and vecs in them.
