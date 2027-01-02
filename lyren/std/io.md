# Output

[Standard library modules](modules.md)

`env.std.io` writes a text to the output of the program, and shows a value to the
author of the program.

```text
$ cat greet.lyr
let env.std.io.(print, println)

let main :=
  | () -> (
    println "Hello, Ada";
    print "one, ";
    print "two\n";
    println "a \"quoted\" word"
  )
$ lyr exec greet.lyr
Hello, Ada
one, two
a "quoted" word
value ()
```

| Function | What it writes |
| --- | --- |
| `println text` | The text and a line end |
| `print text` | The text alone, so the next one goes on in the same line |
| `debug value` | A line about the value, to the error output, see [below](#look-at-a-value) |

`print` and `println` write the text as it is, spell nothing and give `()`. All three
have the effect `log`, so the type of a function says that it writes.

`log` of [env.core.effect](core/effect.lyr) writes a text too, but as a literal
spells it: `log "a\nb"` gives the one line `a\nb`. An entry can therefore never look
like two, which is what the trace of a test needs. A program that talks to a person uses
`println`.

## The text stays with its owner

A call only reads the text. So a literal, a part of a text and a string all fit, and a
string is still there after the call:

```text
$ cat twice.lyr
let env.std.io.(println)
let env.core.(num.(u32), text.(string))

let shout : string -> string / log :=
  | name -> (
    println name;
    println "${name}!";
    name
  )

let main :=
  | () -> shout "Ada"
$ lyr exec twice.lyr
Ada
Ada!
value "Ada"
```

No type says yet that an input may be either of the two, so `println` is a word of the
language, as `log` is, and [core/io.lyr](core/io.lyr) declares it. As a value, both
have the type `string -> () / log`, so `println` can be the function that another one
takes. It takes the string then, as the type says.

## Look at a value

`debug` shows a value of any type, as the last line of a program shows what `main`
gives, and gives the value back. So it fits into a pipe, and nothing around it changes:

```text
$ cat look.lyr
let env.core.num.(u32)
let env.std.io.(debug)

let double : u32 -> u32 :=
  | n -> n * 2

let main :=
  | () ->
    4
      |> debug
      |> double
      |> debug
$ lyr exec look.lyr
value 4
value 8
value 8
```

The first two lines are on the error output, so they do not mix with what the program
gives to the next one.

The type is `{a : type 0} -> a -> a / log`. An owner goes in and comes out, since the
next function in a pipe may need it, and an input `ref a` could not give it on. To look
at a value that stays where it is, lend it: `debug (ref name)` shows the name and gives
the loan back.

Give an empty vec its element type before printing it, as in
`let v : vec u32 := mut (vec.empty_in r ())`. After a push, the element
already tells the compiler the type. For example, `debug (ref v)` shows the current elements of a vec
like its view. A later push leaves that line unchanged. See the
[vec](../../tests/stdlib/io/debug_vec.lyr) and
[list](../../tests/stdlib/io/debug_list.lyr) examples.

The effect is that of any output. A silent `debug` would look like a
function that does nothing, and the optimizer may drop or move a call of such a one.

A function, a cell and what else has no line of its own is
[unsupported](../.x/spec/30-execution.md#output). It never shows as an empty text.

## Order

One order holds for `print`, `println` and `log`. The output shows what they write in
the order of the calls, in front of the value of `main`, and a task that runs [beside
others](../generate/turns.md) hands over what it wrote with its result. If two such
tasks run at the same time, the one that ends first does so first. The system has all of
it before the program waits for input, so a question is there before its answer.
[flush.lyr](../../tests/stdlib/io/flush.lyr) checks that. It also has it before a line
of `debug`, so both outputs together show the order of the calls on a terminal.

## What a line costs

100,000 lines of `println` into a file, on an Apple M-series processor:

| Program | Time | In the system |
| --- | --- | --- |
| Compiled by [Coda](../coda/README.md) | 11 ms | 2 ms |
| Compiled by the [generator](../generate/README.md) | 291 ms | 259 ms |

Coda collects the output of a program and gives it away in large pieces. The program of
the generator still asks the system once for each call. It can collect as well: the
buffer has to be empty before the program ends, before it stops with a failure, before
it reads input, before anything goes to the error output and before a task gets a worker
of its own. That is open.

The [transcript](../../tests/stdlib/io/transcript.txt) runs all of this in the
evaluator and as native programs.
