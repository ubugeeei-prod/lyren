# Browser client byte protocol

[The client](client.js) sends one command per Wasm instance. The
[runtime](runtime.lyr) decodes the entire command and requires EOF before
creating a graph, applying rules or emitting any bytes. The host supplies
one byte per read, then `-1` for EOF. All multi-byte integers are unsigned
and little-endian. Codes and counts are single bytes.

| Opcode | Request after the opcode | Successful reply |
| --- | --- | --- |
| 1 | Effect count, one read set per effect, changed set | 255 then indices of pending effects in ascending order |
| 2 | Pattern field, path field | 0 for a miss, or 1 then NUL-terminated name/value pairs |
| 3 | Generation (u32) | Pending phase, next generation (u32) |
| 4 | Generation (u32) | Idle phase, next generation (u32) |
| 5 | Phase, generation (u32), success ticket (u32) | Ready phase or 255 if ignored |
| 6 | Phase, generation (u32), failure ticket (u32) | Error phase or 255 if ignored |
| 7 | Value field, rule count, rules | 0 if valid, otherwise the first failing rule code |

A set contains a count and that many signal IDs from 0 through 254.
There can be 255 effects and 255 IDs per set. The largest schedule
request occupies 65,538 bytes including its opcode.

A field starts with its byte length (u16), followed by at most 4096 bytes
of valid UTF-8. Route fields exclude NUL. The host decodes URL escapes
after matching. Each rule contains a code and a u16 operand. Minimum (2)
and maximum (3) take a byte count. Required (1), slug (4) and email (5)
take 1, the host's encoding of `true`.

Phases are idle (0), pending (1), ready (2) and error (3). Generations
advance modulo 2³². Only a pending request with a matching ticket can
settle. A stale ticket is a valid command with reply 255.

An unknown opcode, phase or rule, an invalid field, operand or ID, a
truncation or any trailing byte traps through `write 256`. There is no
partial reply. The [native fixtures](../../../site/tests/protocol.lyr)
check exit status and exact output for every opcode, including a malformed
rule after an earlier validation failure.

## Server components

Only the [builder](../../../site/tools/ssg.lyr) and the [Worker](../../../site/edge.js)
compose these streams. The browser never submits a component, a child, a
function name or a serialized object. The browser copy of the reader can
filter the local chapter list. Its output has no authority on the server.

| Stream | Input | Successful response |
| --- | --- | --- |
| Markdown | At most 32,768 UTF-8 bytes from the deployment or operator KV | Escaped article up to 196,608 bytes |
| Reader | Chapter 0–11 or 32–43 followed by that article | HTML with the chapter navigation |
| Search | 64 or 65 followed by a normalized UTF-8 query of at most 12 KiB | 15 one-byte flags |
| Shell | Kind 0–3, locale 0 or 1, title LF, alternate path LF, trusted child | Full UTF-8 page up to 262,144 bytes on the Worker |
| Cache | Exactly three little-endian u32 words for age, fresh and expiry in seconds | One byte for fresh (0), revalidate (1) or expired (2) |

The [reader](../../../site/ui/contents.lyr) checks the article header and
the ranges used for the outline and tutorial. The shell checks a nonempty
title of at most 256 bytes, an exact alternate [catalog](../../../site/ui/catalog.lyr)
path of at most 128 bytes, and a nonempty child up to 245,760 bytes. Neither
slot accepts arbitrary HTML from an HTTP request. Valid UTF-8 alone does
not establish that markup came from a trusted renderer.

The [policy](policy/cache.lyr) rejects zero expiry and reversed lifetimes.
Both cutoffs are exclusive. A response without a canonical timestamp,
with a future timestamp, an unexpected media type or a body beyond the
page limit is a miss. The origin, deployment version, slug and locale
determine the cache key. Serve the static chapter if regeneration fails.

[Frame tests](../../../site/tests/frames.lyr) check rejection with zero
bytes emitted. [Server tests](../../../site/tests/server.mjs) compare
the 24 English and Japanese chapter pairs across native and Wasm runtimes.
