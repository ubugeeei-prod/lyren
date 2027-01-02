# Code without closures

Can a program be sure, from a type and not from an optimizer, that an abstraction leaves
no closure at run time? This page compares [typed quotations](quotes.md) with a system
that makes this promise. No rule of the language changes here. The programs were
measured on 1 January 2027, on x86-64.

| Paper | Read | What it has for Lyren |
| --- | --- | --- |
| [Closure-Free Functional Programming in a Two-Level Type Theory](https://andraskovacs.github.io/pdfs/2ltt_icfp24.pdf) (Kovács, ICFP 2024) | The first nine tenths, by a tool | Monads and streams as code of a language whose functions neither take nor store functions |
| [Staged Compilation with Two-Level Type Theory](https://arxiv.org/abs/2209.09729) (Kovács, ICFP 2022) | The abstract | Staging by evaluation, with a proof that it is sound and stable |

In the paper the promise has two parts. A build removes everything of the meta level,
and a type of the object level has no function in an argument or a field. Nothing about
it depends on an optimizer. The paper shows no times.

## What Lyren does today

The direct compiler puts the code of each splice in its place ([how](../coda/splices/README.md)),
and the last table of this section measures that. When this page was written a build removed
nothing: `quote e` became a function and `splice c` a call. Two programs of the paper are written here in three ways, as a
direct program, with plain functions, and with quotations
([state monad](../../tests/elaboration/rules/types/code_state.lyr),
[stream with `concat_map`](../../tests/elaboration/rules/types/code_stream.lyr)). The last
stream is the one with quotations, with each splice put in place by hand.

| Program | Calls of closures in Coda before / after the optimizer | Bytes of the program | 199,990,000 items |
| --- | --- | --- | --- |
| State, direct | 0 / 0 | 5,600 | |
| State, plain functions | 5 / 0 | 6,371 | |
| State, quotations | 18 / 0 | 8,227 | |
| Stream, direct | 0 / 0 | 7,026 | 75 ms |
| Stream, plain functions | 7 / 0 | 7,349 | 173 ms |
| Stream, quotations | 24 / 36 | 11,125 | `the call stack is full` |
| Stream, expanded by hand | 0 / 0 | 7,090 | 76 ms |

- **Quotations cost more than plain functions.** They add a function for each piece of
  code, and the optimizer gives up on the larger program. Calls of closures that are
  gone can still leave their records: both versions of the state monad with functions
  write some to the frame.
- **A tail call is lost.** The records of the code are in the frame of the function that
  splices it. So `run` in the stream takes a frame for each step, and already
  1,999,000 items are too many. Plain functions `() -> t` in place of the code end in
  the same way.
- **Expansion is enough.** The version expanded by hand is as fast as the direct one.

With the code in place, on an M2 Max (arm64, macOS), best of five:

| Program | Calls and other uses of closures in Coda before the optimizer | 199,990,000 items |
| --- | --- | --- |
| State, quotations | 0, before 54 | |
| Stream, quotations | 0, before 68 | 175 ms, before `the call stack is full` |
| Stream, a loop by hand | 0 | 177 ms |

As a WASI command the stream takes 553 bytes and took 2,080.

## What the checker refuses

The shape of the paper's programs fits, but not in general. `bind` of the state monad
works with letters for the values, and the steps need names of their own.

| Part of the paper | In Lyren today |
| --- | --- |
| `let` before a continuation, `quote (let now := splice c; splice (k (quote now)))` | Accepted for `expr u32`, `unsupported generic` for `expr a` |
| The state of `concat_map` has a type that depends on the outer item | `unsupported generic` for a type from a function such as `bool -> type 0`. The stream has one state type for all inner streams |
| Code made by recursion | In the evaluator and the direct compiler |

## Where owners and effects change the translation

| Question | Answer |
| --- | --- |
| Code that gives an owner away, in two arms of one `match` | Accepted, since one arm runs |
| The same code in two places that both run | [`rejected ownership`](../../tests/soundness/ownership/code_spliced_twice.lyr) |
| The `let` above with `expr (box u32)` | Rejected: `quote now` may run once, and nothing says that `k` splices it once. An input `(x @ 1 : expr (box u32))` of `k` would say it and is `unsupported binder` |
| A continuation that gives an owner away, spliced in two arms | `unsupported generic`. The same program with plain functions is accepted |
| Code with an effect, spliced twice | Accepted, and the effect runs twice. `expr (t / e)` shows that it may, and a `let` in the quotation makes it once |
| A continuation with an effect | The makers have to name it, as `expr (u32 / diverge)` or with a letter `expr (t / e)` |
| A maker with an effect of its own | `rejected effect` for `log`, so code never depends on what a run did |

The paper's translation binds each state with a `let` and hands its name to the
continuation. That step is the one that fails for owners. It needs the count on the input
of a continuation, and then expansion may not copy the continuation. The paper's join
points, which keep a continuation in one place, become functions that run once.
Effect rows need no change: the row is on the code, so a splice has it in either way.

## What follows

**No change to [chapter 52](../.x/spec/52-comptime.md), and no lint yet.**

- **A guarantee still has exceptions.** The direct compiler puts code in place, but code
  that holds an owner stays a function, and the evaluator and the generator never expand
  ([what stays](../coda/splices/README.md#what-stays-a-function)).
- **Without them the type `expr t` says most of it.** What makes code is gone, and a closure
  stays only where the code itself has a function. Lyren allows that, as
  `quote (| x -> x + splice n)` does, and the paper's object level does not. So the full
  promise also needs a check that the code in one splice has no function as a value.
- **A lint has to follow these exceptions.** It could name each splice whose code stays a
  function, which today only the evaluator, the generator and code with an owner have.
- **In a program of the direct compiler** use quotations where speed counts. Plain
  functions take their choice from the optimizer.
