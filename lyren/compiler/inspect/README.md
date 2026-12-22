# Source correspondence for generated code

[Inspection](../../.x/spec/45-inspection.md) asks the toolchain to say
which emitted instructions came from a piece of source, to report a
range that was removed instead of moving to the next statement, and to
refuse a debug sidecar that belongs to another build. These tools do that
for the images C0 emits, one declared function at a time.

| Tool | Standard input | Standard output |
| --- | --- | --- |
| [origins.lr](origins.lr) | an S0 unit | the sidecar of the image C0 emits for it |
| [lookup.lr](lookup.lr) | a query, a sidecar and an image | one subject's records, or one refusal |

The image itself comes from C0 unchanged, and the sidecar never changes
it. A stripped image runs as before. Its sidecar can be kept, shipped or
dropped separately.

## Example

C0 compiles [scale.lr](../../../tests/compiler/inspection/scale.lr) to a
1,344-byte image. `double` is called twice from `main` and `unused`
never. `origins` writes this sidecar for the same unit.

```text
lyren-inspect 1
target b0
image 1344 1201609172
runtime 0 219
subject 137 double
body 219 239
subject 181 unused
removed
subject 225 main
body 239 268
end
```

Records 219 up to 239 hold `double`, the runtime holds the first 219.
C0's reachability pass removed `unused`. That pass leaves a relocation
entry for every record and sends a removed record to the next survivor,
here the first record of `main`. Reading that entry would bind `unused`
to code it never had, so `origins` asks the pass's own live byte and
writes `removed`.

A lookup gives the byte offset of a declared name, as `lr types` and the
cost report print it, then the sidecar and the image.

```text
$ { printf '181\n'; cat scale.sidecar scale.b0; } | lookup
image 1344 1201609172
subject 181 unused
removed
```

## Sidecar revision 1

A sidecar is ASCII text in LF-terminated lines. Numbers are decimal
without a leading zero and at most 4294967295. Ranges are half-open
record indices of the B0 image, and each describes the records of one
whole function.

| Line | Meaning |
| --- | --- |
| `lyren-inspect 1` | Revision 1 of this format. |
| `target b0` | Ranges count records of a B0 image. |
| `image BYTES CHECKSUM` | The identity of the image, below. |
| `runtime 0 STOP` | Code before the first function, which no declaration owns. |
| `subject OFFSET NAME` | A declared function: its name's byte offset and spelling. |
| `body START STOP` | Records of one clause group of the subject. |
| `removed` | A clause group of the subject with no retained record. |
| `end` | The last line. |

Subjects follow ascending name offsets, which is declaration order. Each
has one row for every function C0 compiled for it: one per clause group.
Its ranges come first, in ascending order, then its removed rows.

### Image identity

The identity is the image's length in bytes and its Adler-32 checksum
from RFC 1950 over every byte, the header included. It tells an image
from another build apart. It is not an authenticator: anyone can make an
image with a chosen checksum, so only trusted sidecars belong next to an
image. `origins` shares the arena with C0 and S0 has no exclusive or,
so a sum without tables fits where CRC-32 does not. The suite checks the
implementation against the published example and a closed form first.

## Lookup

The query is one line of 1 to 5 digits. The byte after it tells the
parts apart: a sidecar starts with `l`, a B0 image with `L`. Every
check runs before the first byte of the answer, in this order: the query,
the sidecar's framing and bounds, the image's framing, the identity,
then the subject.

| Answer, exit 0 | When |
| --- | --- |
| `image`, `subject` and its rows | The identity matches and the subject is declared. |
| `unavailable` | The input holds an image without a sidecar. |

| Refusal, one line and exit 1 | When |
| --- | --- |
| `malformed query@N` | The query is empty, padded or longer than 5 digits. |
| `malformed sidecar@N` | A sidecar line is malformed, out of order, out of range or missing. |
| `sidecar limit@N` | The sidecar exceeds a table below. |
| `rejected target` | The sidecar describes another target. |
| `malformed image` | The image is not a whole B0 image. |
| `image limit` | The image passes 327,684 bytes. |
| `rejected identity` | The image differs in length or checksum. |
| `unknown subject N` | No declared name starts at N. |
| `missing image` | Nothing follows the query. |

N is the input offset where the offending line starts. A refusal never
picks the nearest subject or a neighbouring range.

## Limits and cost

| Bound | Value |
| --- | --- |
| Line before its LF | 320 bytes |
| Name | 1 to 255 printable bytes without a space |
| Subjects, rows | 4,096 and 8,192 |
| Name bytes | 65,536 |
| Image | 4 header bytes and 1 to 65,536 records |

The lookup reads each input byte once into tables of fixed size and stops
at the first byte past a bound. It finds a subject by bisection and
computes the checksum once.

`origins` accepts every unit C0 accepts for an executable, within C0's
own limits and these: 512 functions and 4,096 bytes of names. Like
[cost.lr](../cost.lr) it gives C0 962,000 bytes of arena, so a unit whose
clause groups need more of C0's arena fails here with C0's E56.
Its own failures print one line starting with `origins:` before any
sidecar byte.

On Apple silicon, `origins` read C0's own 62,603-byte source plus its
entry in 0.19 s and wrote a 6,121-byte sidecar of 156 subjects. C0 took
0.55 to 0.66 s for the same unit, mostly writing 78,679 image bytes one
at a time. The sidecar's identity matched the checked-in
[compiler.b0](../../bootstrap/c0/core/compiler.b0).

## Build

Join files with one LF between them and compile the result with C0, then
lower it as an ordinary program.

| Tool | Files |
| --- | --- |
| `origins` | the [seven C0 core files](../../bootstrap/c0/core/), `identity.lr`, `origins.lr` |
| `lookup` | `identity.lr`, `sidecar.lr`, `lookup.lr` |

[Suite 42](../../../tests/compiler/inspection/) builds both and replays
the [inspection scenarios](../../.x/tests/inspection.jsonl).

## Not yet

- A subject is a whole declaration. C0 records no source offset for an
  instruction, so a statement or a line inside a function has no span of
  its own yet.
- No pass copies or moves a function's records after C0, so ranges stay
  one per clause group. Inlining, specialization and suspension states
  still have to carry the relation.
- Ranges count B0 records. Native lowering, load bias, DWARF 5 and
  source maps for Wasm are not connected.
- Variable locations and value reconstruction, the `lr inspect` command
  and the editor are missing.
