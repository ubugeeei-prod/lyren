# Container replay

[replay.lyr](replay.lyr) runs every row of
[containers.jsonl](../containers.jsonl) through the
[container library](../../../std/artifact/container.lyr). The
[CLI suite](../../../build/tests/executable.lyr) joins the library and the
program, builds them as a release product and runs it once. Its output
must equal [replay.out](replay.out), whose last line says that all 16
rows agree with their expectation.

The program never hashes. Standard input starts with a digest table
from the host's SHA-256 tool, `sha256sum` on Linux and `openssl dgst
-sha256` on macOS, which stand in for the approved provider of
[32-toolchain.md](../../spec/32-toolchain.md#cryptographic-providers).
Each entry is the digest in lowercase hex, a tab, the key's decimal
length, LF, the key and LF. An empty line ends the table and the JSONL
rows follow. The suite hashes two keys: the descriptor of the
[profile target](../../spec/01-profile.md#replay), spelled
independently of the library, and the stand-in payload `I`.

For each row the program decodes the hex file, builds the profile's
descriptor with `target_descriptor` and looks up its digest as the
target identity. It frames the file with `read_container`, looks up the
digest of exactly the payload bytes the index locates and admits the
section with `admit`. A key outside the table prints `unhashed`, and a
row it cannot parse prints `malformed`. Neither agrees with any
expectation. A rejection also names the first fault.

| Row | Observed |
| --- | --- |
| container_minimal, container_optional | accept |
| container_target | miss |
| container_short | reject short_payload |
| container_trailing | reject trailing_bytes |
| container_required | reject unknown_required |
| container_duplicate | reject kind_order |
| container_magic, container_major | reject wrong_magic, other_major |
| container_zero_count, container_reserved | reject section_count, reserved_word |
| container_kind | reject missing_interface |
| container_flags | reject reserved_flags |
| container_overlap | reject misplaced_payload |
| container_expanded | reject compressed |
| container_digest | reject digest_mismatch |

The acceptance of container_minimal shows that the library's descriptor,
the suite's spelling and the vectors' target digest agree. Without the
entry for `I` the three framed rows print `unhashed` and 13 rows agree.
A library whose `admit` skips the comparison accepts container_digest,
and 15 rows agree.

## Replay

On Apple silicon, build `lyr` and the workspace package as in
[the Darwin guide](../../../build/native_darwin.md#workspace-integration),
then join and bind the CLI suite after the
[record store](../../../build/native/records.lyr),
[.x/native_host.lyr](../../../../.x/native_host.lyr),
[.x/build_steps.lyr](../../../../.x/build_steps.lyr) and
[.x/workspace.lyr](../../../../.x/workspace.lyr). Run it with the package's
`workspace-tools` directory and an empty work directory. It prints
`Checked executable builds passed.` A replay of the native program takes
about 12 ms.

## Not covered

The vectors check framing and one digest per file. They do not exercise
the 1 GiB file limit, which exceeds C0's arena, nor a section codec, a
skipped kind's digest or a target with features. The
[std suite](../../../bootstrap/libraries.lyr) covers the other faults and the
descriptor's canonical form.
