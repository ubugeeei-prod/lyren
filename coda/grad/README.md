# Derivatives

[Coda](../README.md) · [Coda graphs](../graph/README.md) · [Text of Wire v2](../graph/asm.md)

Three filters give functions of a module their derivatives in reverse, before the passes
run. [grad.reverse](../../lyren/std/grad.md) says in a source which ones, and that page
has the rules for it. Here a function that asks is a stub: it has a body of its own only
until a filter replaces it.

This is a prototype.

## From a source

No boot builds the filters yet. `lyr` looks for them and for `coda_dis` and `coda_asm`
beside itself if a unit imports `env.std.grad`, and stops if one is missing:

```sh
lyr=$(cat .work/boot-path)
beside=$(dirname "$(readlink "$lyr" || echo "$lyr")")
for tool in grad:grad_{flatten,settle,derive} graph:coda_{dis,asm}; do
  "$lyr" build //coda/$tool --profile native
done
cp .work/native/coda+grad/grad_* .work/native/coda+graph/coda_{dis,asm} "$beside"
"$lyr" run --dialect full tests/compiler/coda/grad/programs/loss.lyr
```

The last line prints `value ok (36, 36, 24)`. The next boot has a directory of its own, so
they go there again. The key of a program has the digests of all five. A large unit of
several files that is [compiled in parts](../../lyren/cli/separate.lyr) gets no derivatives.

## Stubs

The [front end](../../lyren/coda/README.md#derivatives) tells the filters about a stub with
its name: `@gr_s12_loss_grad` if its first result is a status, and else
`@gr_v12_loss_grad`. In Coda a status is a word like any other, and `(true, 0)` looks like a
failure, so nothing but the name can say it. The number keeps stubs of two modules apart,
and a message only has what stands behind it.

A stub calls one function. A function `@rule_NAME` of the module is the rule for calls of
`@NAME`. The front end gives this name to what the source declares with
[`grad.rule`](../../lyren/std/grad.md#rules), and to nothing else.

What a filter cannot derive, it refuses: it says `grad: unsupported` with the reason and
ends with 1.

## The stages

With the programs of [above](#from-a-source), a module goes through them by hand so:

```sh
T=$beside
$T/coda_asm < tests/compiler/coda/grad/modules/pure.coda > .work/before.cw
$T/coda_dis < .work/before.cw | $T/grad_flatten | $T/grad_settle |
    $T/grad_derive | $T/grad_settle | $T/coda_asm > .work/after.cw
```

| Program | What it makes of a module |
| --- | --- |
| [grad_flatten](flatten_main.lyr) | Adds `@flat_NAME` for each stub `@NAME`: the function that it calls, with all helpers in one body. A way on which a helper failed leads straight to the end. This text can set a value more than once |
| [grad_settle](settle_main.lyr) | Lets each variable be set once, and drops inputs of blocks that only pass a value on. The result is Coda that does what the module did |
| [grad_derive](derive_main.lyr) | Gives each stub the function and the way back. This text sets variables again and again, and has `gather` and `scale` for sums and products of derivatives, where a zero may be dropped |
| [grad_settle](settle_main.lyr) | Turns that into Coda |

The programs are three because one would have more nodes than a
[unit](../../lyren/build/commands.md) can. They are in the full dialect, so the
[package](.config.lyr) needs the profile `native`, and a `lyr build` of everything leaves
them out. `grad_derive` has more steps than the checker takes at once, so `lyr` checks its
files one by one.

| Files | Subject |
| --- | --- |
| [words](words.lyr), [graph](graph.lyr), [order](order.lyr), [read](read.lyr), [write](write.lyr) | Functions as blocks over numbers, and their text |
| [stub](stub.lyr), [filter](filter.lyr) | What a stub asks for, and what the programs share |
| [flat](flat.lyr), [depth](depth.lyr), [thread](thread.lyr) | One body, without the count of the stack and without questions that a way has decided |
| [shape](shape.lyr), [canon](canon.lyr), [counters](counters.lyr) | Loops |
| [plan](plan.lyr), [returns](returns.lyr), [active](active.lyr), [needs](needs.lyr), [keeps](keeps.lyr), [frames](frames.lyr) | Which ways come back, which values have a derivative, and how the way back gets what it reads |
| [state](state.lyr), [code](code.lyr), [ahead](ahead.lyr), [back](back.lyr), [undo](undo.lyr), [derive](derive.lyr) | The code of both ways |
| [settle](settle.lyr), [tidy](tidy.lyr) | Variables that are set once |

[Tests](../../tests/compiler/coda/grad/README.md)
