# Read the desktop disk on the host

Save a note twice in the [guest](../volume.md#save-reload-and-recover), quit
QEMU and inspect the same image on the host. The guest uses BIOS transfers.
This full-dialect program reads standard input. It has no file or device
access and leaves the image untouched.

From the repository root after `./x boot`, build the reader and run its
six test groups. The [reader package](.config.lyr) selects the
[full dialect](../../../build/commands.md#dialects) for both commands.

```bash
lyr=$(cat .work/boot-path)
"$lyr" build --memory 256 lyren/examples/os/reader/main.lyr \
  --out .work/read-note
"$lyr" test lyren/examples/os/reader/spec.lyr
.work/read-note <live.img
```

Here `live.img` denotes the private copy from the guest demonstration. Use
its actual path. After saving `draft` and then `draft1`, the report is

```text
A  generation 1, length 5
B  generation 2, length 6
NOTE.TXT  B  generation 2
draft1
```

To recover just the file bytes, use `.work/read-note --extract <live.img`.
There is no trailing newline. A saved empty note succeeds and writes zero
bytes. A never-saved disk gives exit 3 with `--extract` and a normal report
without it. A read error, a wrong image length or damage without a surviving
copy gives exit 1. A usage error gives exit 2.

## Watch a borrowed slice become a decision

1. [main.lyr](main.lyr) fills a vec in a local arena until byte 10,240.
   A short read can be followed by another read. A second arena, local to
   one call of `discard`, lets the reader check the remaining length without
   retaining the whole floppy. The extra read must reach EOF. No file
   content is printed before that check succeeds.
2. Each sector is a borrowed 512-byte view. In [volume.lyr](volume.lyr),
   `decode` reports damaged metadata with the typed effect `fail problem`.
   `inspect` handles that effect independently for each view. A malformed
   first sector cannot abort the scan of the second.
3. The sum `slot` distinguishes unused, damaged and saved sectors.
   `choose` compares generations, giving A a tie. Its answer holds only a
   slot, generation and length. It cannot keep the input buffer alive.
   The reader takes the selected bytes from the still-live vec.
4. Replace B with the mixed sector from the [two-boot demo](../volume.md).
   The report should mark B damaged and select A. Compare the extracted
   `draft` with the characters the guest actually paints after reboot.

[spec.lyr](spec.lyr) pins two sector contents, including their checksum
bytes from the guest. It changes each of the 4,096 bits of B in isolation.
Every trial must diagnose a damaged sector and recover A. The final check
reads the original B again. A single-bit test makes no guarantee about
arbitrary combinations of changes.

The [sector editor](fault.lyr) changes one field and recomputes the
checksum. The tests check all eight [selectors](../volume.md#independent-capture-and-fault-tests)
against the second guest sector. An unknown selector or a bad checksum
must leave the sector alone.

The input is a 1,474,560-byte image in [Desk volume v1](../volume.md).
The reader checks the two note sectors and the image length. It does not
validate the boot code or interpret any other disk format.
