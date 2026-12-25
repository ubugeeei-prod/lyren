# Rules of atomic cells

What the [checker](README.md) asks of `atomic t` and its operations, after
[chapter 22](../.x/spec/22-memory.md#operations).
[MEM.ATOMIC](../.x/tests/ownership/atomics/orders.lyr) shows the rules.

```lyren
let publish : ref (atomic u16) -> u16 -> () / sync :=
  | a n -> atomic.store a n release

let main :=
  | () : u16 / sync -> (
    let c := atomic.new 1;
    publish c 65535;
    atomic.load c acquire
  )
```

The program gives 65535. The checker proves nothing about races, and the
[evaluator](../interpret/README.md) runs one thread, so neither says what an
order means between threads.

## Cells

- `atomic t` is a cell of an integer type `t` of 8, 16, 32 or 64 bits, signed or
  not. Any other `t` is `unsupported type`, since the chapter leaves it to the
  target or asks for a certified lowering, as for a pointer.
- `atomic.new e` makes a cell and has no effect, since no other thread sees a
  new one. Only section 9.8 of the design book gives this name.
- The numeral of `atomic.new 0` takes its type from another use, as in
  `let c : atomic u32 := atomic.new 0` or from a later store. Without one full
  Lyren keeps an exact integer, which no cell holds, so it is
  `unsupported expression`, as any numeral without a width that needs one.
- A cell has one owner and never copies. An ordinary use of its number, as
  `a + 1`, is unsupported.
- Every thread shares a top-level value. No chapter says yet that an atomic cell
  may be one, so that is unsupported `sync`. The checker does not look into the
  fields of a record or into a future there, for a `cell` as well.
- Chapter 22 rejects foreign sharing that nothing has verified. A
  [C signature](declarations.md) with `ptr (atomic u32)` still checks, and
  only the generator stops at it.

## Operations

| Operation | Type before the order | Orders |
| --- | --- | --- |
| `atomic.load` | `ref (atomic t) -> t` | `relaxed`, `acquire`, `seq_cst` |
| `atomic.store` | `ref (atomic t) -> t -> ()` | `relaxed`, `release`, `seq_cst` |
| `atomic.swap` | `ref (atomic t) -> t -> t` | all five |
| `atomic.fetch_add`, `fetch_sub`, `fetch_and`, `fetch_or`, `fetch_xor`, `fetch_min`, `fetch_max` | `ref (atomic t) -> t -> t` | all five |
| `atomic.fence` | `()` is what it gives | `acquire`, `release`, `acq_rel`, `seq_cst` |
| `atomic.compare_exchange`, `compare_exchange_weak` | `ref (atomic t) -> t -> t -> ?` | see below |

- A shared loan is enough, and an exclusive one is reborrowed. The loan lasts
  until the operands have run, as in any call.
- A swap and a fetch give the number that the cell held before. A sum and a
  difference wrap at the width of the cell, and `fetch_min` and `fetch_max`
  order its numbers by their sign.
- Every operation has the effect `sync`, whatever its order and also on a local
  cell, so neither a guard nor a pure signature admits one. `state` does not
  stand for it.
- The order is the last argument and stands there by its name. An order that the
  operation may not have is a type error at it, and so is a number, a text, a
  truth value or unit. That a load cannot release is law R084.
- A comparison takes the order of success and then that of failure. Failure may be
  `relaxed` after any order, `acquire` after `acquire`, `acq_rel` and `seq_cst`,
  and `seq_cst` after `seq_cst` alone. Any other pair is a type error at the order
  of failure.
- The chapter gives the old number of a comparison "tagged success or failure" and
  names neither the type nor its constructors. So a call with legal operands and
  orders is still `unsupported expression`.
- The chapter has no dispatch on an order at run time. An order under another
  name, one that a match gives and an operation without its order are
  `unsupported expression`.
- The names of the operations and of the orders are no prelude words, so a
  program may use them. A local or a declaration that takes the name of an order
  hides it.
- The [generator](../generate/) lowers none of this and says `unsupported`.
