# Input and output

Transfers over a reader or a writer that the caller supplies. This
package is `//std/io`. Run `lyr test //bootstrap/io:spec` to check its library
`io`. The libraries `print` and `input` are modules for
[printing and reading](#printing-and-reading).

## Exact transfers

[io.lyr](io.lyr) implements the progress rules of io.read,
io.read_exact and io.writer.write_all of
[library profile 1](../../.x/spec/19-services.md#required-operation-contracts).
S0 passes no functions, so the library cannot call a reader or writer. It keeps the protocol instead, and the
caller makes the calls.

| Operation | Contract | Result |
| --- | --- | --- |
| `read_exact region`, `write_all region` | a transfer of the whole region | `transfer_pending`, or `transfer_complete` at once for an empty region |
| `next_range t` | what the next call is offered | `byte_range` of the region, the first unmoved byte and the rest of the count |
| `progressed n t` | account for a call that reported n bytes | `transfer_pending` with the rest, `transfer_complete`, or `transfer_stopped` |
| `provider_error code t` | account for a call that failed | `transfer_stopped` with `provider_failed` |
| `stdio_transfer state` | finish a transfer with the process's standard input for a read and standard output for a write | `transfer_complete` or `transfer_stopped` |
| `read_offer region` | io.read: what its one call is offered, the whole region | `byte_range` |
| `read_reported n offer`, `read_failed code` | account for that call | `read_up_to index`, or `read_error` with `overreported n` or `reader_failed code` |
| `stdio_read region` | io.read from the process's standard input | the same |
| `buffered_in region`, `buffer_bytes data w` | a writer that holds bytes in the region until a flush | `buffer_holds` with the writer, or `buffer_full` with it unchanged |
| `flush w`, `flushed state w` | io.flush: a write_all of the bytes held, then the writer after it | a transfer state, then the writer emptied or holding what did not move |

A report above the offered count stops the transfer as
`count_rejected` with the prefix and the count, before any arithmetic
trusts it. Zero progress stops a read as `premature_end` and a write as
`write_stalled`. Every failure carries the prefix that has moved, and a
later call is always offered the bytes after it, never offset zero
again. The library moves no bytes itself: whether a reader really
wrote what it reported is the caller's concern, so a rejected count
says only that none of those bytes count. The
[transfer programs](../../.x/tests/services/README.md) check
services_read, services_write and services_bad_count.

`stdio_transfer` is the one transfer provider in std. Each call moves the whole
offered range through S0's one-byte `read` and `write`, except that a
read stops where the input ends, so `stdio_transfer (read_exact region)`
ends as `premature_end` with the bytes the input had. S0 traps on a host
failure, so this provider never reports a failure code, and a write
never stalls.

io.read makes one call instead of a transfer, and its result is the
index where the bytes of that call end. A count above the offer is
`overreported` and never added to an index. 0 for a nonempty region is
the end of input; for an empty region it says nothing about the input.
`stdio_read` fills the region until it is full or the input ends, so it
returns the region's size until the last bytes. The
[read_once program](../../.x/tests/services/README.md) checks scripted
readers and standard input.

io.flush of
[43-operations.md](../../.x/spec/43-operations.md#storage-text-and-services)
needs a writer that holds bytes, which `buffered_in` keeps in a caller's
region: the bytes held run from the first one not yet written to their
end. `buffer_bytes` copies all of its data after them or, when the room
after them is too small, nothing, so the caller flushes first; data
larger than the region never fits. `flush` is the write_all transfer of
the bytes held, which the caller finishes with its writer, and holding
nothing completes at once. `flushed` empties the writer once the flush
completed and otherwise keeps the bytes from the first one that did not
move, so the next flush offers only those. A stopped flush reports its
offset in the region, as any transfer does. The
[flush program](../../.x/tests/services/README.md) checks scripted writers
and standard output.

## Printing and reading

[print.lyr](print.lyr) is the module `env.deps.bootstrap.io.print`. It writes to the
output of the program and needs no storage. Each function is a step without a
result and answers with 0, so a sum of calls prints one after the other.

```lyren
let env.core.num.(u32)
let env.deps.bootstrap.io.print

let main : u32 -> u32 :=
  | _ -> print.text "line " + print.decimal 42 + print.line ""
```

| Function | Writes |
| --- | --- |
| `text words`, `line words` | A text, without or with a line break after it |
| `part words start stop` | The bytes from `start` up to `stop` |
| `decimal word`, `hexadecimal word` | A word without zeros in front |
| `repeated byte count` | As many copies of one byte |

[input.lyr](input.lyr) is the module `env.deps.bootstrap.io.input`. It reads the input of
the program into a region.

| Function | Answer |
| --- | --- |
| `fill region` | `all stop` for the whole input, with the index after its last byte, or `more byte` |
| `fill_part region at stop` | The same for the bytes of the region from `at` up to `stop` |
| `next_line region` | `line count` for a line without its break, `rest count` for the bytes after the last break, or `long byte` |

`more` and `long` mean that there is no room left. They hold the byte that came
next, so a program can go on without a loss. `rest 0` is the end of the
input.
