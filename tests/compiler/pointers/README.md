# Raw pointer and unsafe boundary replay

Suite 51 checks the next-dialect checker's
[raw pointers and unsafe boundary](../../../lyren/elaborate/README.md#fragment)
against [places, bits and raw memory](../../../lyren/.x/spec/21-resources.md#places-bits-and-raw-memory)
and [addresses and access authority](../../../lyren/.x/spec/23-provenance.md).
[replay.lr](replay.lr) builds the parse filter and the checker's filter
from `lyren/elaborate`, writes each fixture's tree image, and checks it
with request `C`. Each line is `<id> <verdict>` and must match
[rows.txt](rows.txt). The suite does not build the reference evaluator,
because it does not run pointer operations yet.

The fixtures are the programs in [cases](cases/). They use the exact
syntax the design book gives: `ptr t` and `ptr_mut t`, `ptr.from_ref`,
`ptr.from_mut`, `ptr.read`, `ptr.write`, the `unsafe` effect and the
boundary `with unsafe (e)`. The documented sequence form
`let _ := with unsafe;` is the missing local binding of
[the checker's fragment](../../../lyren/elaborate/README.md#not-yet),
so it is not a passing case here.

## Acceptance

| Case | Shows |
| --- | --- |
| [accept_safe_read](cases/accept_safe_read.lr) | A shared `ref` lends its place to `ptr.from_ref`; `with unsafe` discharges the read and the function keeps a pure signature. |
| [accept_unsafe_signature](cases/accept_unsafe_signature.lr) | A signature that names `/ unsafe` admits `ptr.read`. |
| [accept_caller_boundary](cases/accept_caller_boundary.lr) | A caller inside `with unsafe` discharges the `unsafe` effect of calling a function whose signature requests it. |
| [accept_mut_write](cases/accept_mut_write.lr) | An exclusive `mut` origin gives `ptr_mut`, which `ptr.write` accepts inside the boundary. |

## Refusal

| Case | Shows |
| --- | --- |
| [refuse_raw_read](cases/refuse_raw_read.lr) | `ptr.read` without a boundary requests `unsafe`, which a pure signature does not admit. |
| [refuse_pure_caller](cases/refuse_pure_caller.lr) | A pure caller of a `/ unsafe` function has an effect error at the call. |
| [refuse_shared_write](cases/refuse_shared_write.lr) | A shared `ptr` cannot stand where `ptr.write` expects `ptr_mut`: a write may not recover permission from a shared view. |
| [refuse_from_mut_shared](cases/refuse_from_mut_shared.lr) | `ptr.from_mut` needs an exclusive origin, so a shared `ref` cannot become a `ptr_mut`. |
| [refuse_attempt_erases](cases/refuse_attempt_erases.lr) | `attempt` handles failure only and leaves `unsafe` in the enclosing computation. |
| [refuse_non_pointer_read](cases/refuse_non_pointer_read.lr) | `ptr.read` takes a pointer, not an integer. |
| [refuse_boundary_log](cases/refuse_boundary_log.lr) | The unsafe boundary discharges only `unsafe`, so a `log` inside it still reaches a pure signature. |

## Remaining gaps

- The checker does not implement `let _ := with unsafe; rest`; it accepts
  the handler-scope form `with unsafe (e)`. The binding form needs local
  bindings in a sequence, which the checker lists as missing.
- The reference evaluator does not run pointer operations or the unsafe
  boundary, so accepted fixtures stop as unsupported there. Its filter
  already has little token room, and the split in
  [PR #1659](https://github.com/ubugeeei-prod/lyren/pull/1659) is the
  dependency.
- `ptr.read` accepts `ptr`, not `ptr_mut`: narrowing an exclusive pointer
  to a shared one is not implemented. A `ptr_mut` can still be derived
  from a `mut` origin and written through.
- The checker does not track the origin's lifetime inside a pointer
  result, so a pointer may outlive the place it was derived from. This is
  the same missing loan retention that a `ref` result has.
