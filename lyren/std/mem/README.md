# Memory

Sharing of storage. This package is `//std/mem` and has one library, `rc`. Run
`lyr test //std/mem:spec` to check it. Raw addresses are in
[provenance](../../bootstrap/provenance/README.md).

## Counted sharing

[rc.lyr](rc.lyr) models `rc a` of
[chapter 21](../../.x/spec/21-resources.md#sharing-and-asynchronous-work) for
word payloads in a caller's region. `rc_table_in region limit` lays out
16-byte records after a limit word, or returns `rc_table_refused` below 4
bytes or at limit 0. `rc_new table x` gives one strong owner of x or
`no_free_record`, with no other storage to fall back on. `rc_clone` and
`weak_upgrade` give `new_owner`, `owners_full` at the limit or
`owner_expired`, and `rc_downgrade` gives `new_weak` or `weak_handles_full`. A
failure changes no count, so no count wraps. `rc_release` returns
`owners_left n` or, for the last strong owner, `payload_released (x, w)`: the
payload for the caller to destroy, once, and the w weak handles that still
keep its record, as the
[storage obligations](../../.x/spec/26-destruction.md#storage-obligations)
ask. `weak_release` frees the record once no handle of either kind counts it.
A freed record starts its next generation, so a handle kept from its earlier
payload is refused. It makes no claim about send, sync or threads, and since
S0 copies a handle freely, it trusts each owner to release a handle once. The
[operations programs](../../.x/tests/operations/README.md) walk section 6.10
of the book.
