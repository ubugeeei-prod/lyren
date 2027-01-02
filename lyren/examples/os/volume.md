# NOTE.TXT on disk

```text
Desk volume v1. Image is a regular private raw 1,474,560-byte QEMU floppy.
The single named file NOTE.TXT has two independent 512-byte slots.
A is LBA 18 (byte 9216), B is LBA 19 (byte 9728).
BIOS CHS is cylinder 0, head 1, sector 1 or 2 respectively.
All words are unsigned 16-bit little-endian.
0..3    ASCII LYN1 (file identity and format version)
4..5    generation, 1..65535
6..7    length, 0..18
8..     exactly length printable ASCII bytes (32..126)
8+length..509    all zero
510..511    CRC-16/CCITT-FALSE of bytes 0..509, polynomial 0x1021,
            initial 0xffff, non-reflected, xorout 0 ("123456789" => 0x29b1).
All-zero sector is unused. Other invalid sectors are damaged.
Read both; select greatest valid generation, A on a tie.
Save selects the opposite slot, A if no valid slot; generation=max+1 or 1.
At generation 65535 refuse further saves. No generation wrap.
Read errors abort the operation. After writing, read back and compare all bytes.
A failed save preserves the previously selected sector. No format or autosave.
An invalid peer cannot displace a valid note. A saved empty note is valid.
```

The [Lyren reader](reader/README.md) extracts the selected file from
a stopped guest's disk. It can inspect a damaged copy before the next boot.

## Save, reload and recover

Work inside the private directory created by the README build. Quit QEMU before
copying or changing an image. Keep the generated disk as a clean master.

```text
cp disk.img live.img
/opt/homebrew/bin/qemu-system-x86_64 -machine pc,accel=tcg -m 16M \
  -nic none -display none -vga std -monitor stdio -serial file:first.log \
  -no-reboot -boot order=a -drive file=live.img,if=floppy,format=raw,cache=writethrough
```

Wait for `vga 533` in the serial log. Enter each monitor command separately.
Wait for a repaint after each key. Notes displays the last operation below its
insertion line. Pulse can keep time while you edit.

```text
sendkey d
sendkey r
sendkey a
sendkey f
sendkey t
sendkey f2
pmemsave 0x1016 21 draft.ram
pmemsave 0xa0000 64000 draft.vga
sendkey 1
sendkey f2
pmemsave 0x1016 21 saved.ram
pmemsave 0xa0000 64000 saved.vga
screendump saved.png -f png
sendkey x
sendkey f3
quit
```

Both saves should report `SAVED`. The reload discards the unsaved x and reports
`LOADED`. Restart the same command with `-serial file:second.log`. The guest
should load draft1 before the first repaint. Capture the same RAM and VGA
ranges as second.ram and second.vga, take second.png, then quit.

To exercise recovery, copy live.img to torn.img. On that copy only, replace the
newer slot's header and payload with an older prefix, leaving the newer CRC behind.

```text
dd if=live.img of=older.prefix bs=1 skip=9216 count=15
dd if=older.prefix of=torn.img bs=1 seek=9728 conv=notrunc
```

Boot torn.img with a fresh log. Expect `RECOVERED` and draft. Save an edit to
replace the damaged peer. The next boot should report `LOADED`. If both slots
are damaged the editor starts empty. F3 keeps the current edit on a missing
file, a disk error or two invalid slots. An explicit F2 can start a new
history if both sectors were readable and neither contained a valid note.

The write uses one BIOS sector request. CRC and field validation detect
inconsistent bytes. Readback confirms what the emulated controller can read.
Recovery assumes the previously selected sector survives. CRC collisions,
damage to both copies and loss of writes below QEMU remain possible.

## Independent capture and fault tests

[recovery_check.lyr](recovery/recovery_check.lyr) is a native program
using the standard host module. It takes the expected note as its sole argument.
Its input is a pair of captures. Each contains the 21-byte editor state and
eight complete VGA rows. It checks both lengths, payloads and terminators,
then compares all 1,216 client pixels covering the text and caret. It checks
the two-pixel caret, cleared tail and glyph palette on each row. The
background timer and changing status caption lie outside this rectangle.

From the [desktop build directory](README.md#native-build-on-apple-silicon),
build the recovery checker. The driver follows its import of the host library.

```bash
(
  cd "$root" || exit 1
  lyr=$(cat .work/boot-path)
  "$lyr" build --memory 256 lyren/examples/os/recovery/recovery_check.lyr \
    --out "$work/recovery_check"
)
```

With the two captures from the demo:

```text
dd if=saved.vga of=saved.rows bs=320 skip=124 count=8
dd if=second.vga of=second.rows bs=320 skip=124 count=8
cat saved.ram saved.rows second.ram second.rows | ./recovery_check draft1
```

Expect exit 0. Substituting draft.ram for second.ram should report a restored
editor mismatch. Substituting the VGA rows for draft should report an ink or
caret mismatch. A short or oversized capture should fail the extent check.

Build the [fixture generator](reader/fault_sector.lyr) from the same directory.
It shares the [reader's CRC](reader/volume.lyr) and runs independently of the guest.

```bash
(
  cd "$root" || exit 1
  lyr=$(cat .work/boot-path)
  "$lyr" build --memory 256 lyren/examples/os/reader/fault_sector.lyr \
    --out "$work/fault_sector"
)
```

Supply one selector followed by exactly one sector with a valid CRC. The
generator verifies that CRC and the standard check vector, edits the requested
field and writes a sector with a fresh CRC. This reaches the guest's structural
checks. A bad selector, length or CRC gives status 1 and no output.

```text
dd if=live.img of=slot-b bs=512 skip=19 count=1
printf p | cat - slot-b | ./fault_sector >bad-padding
cp live.img padding.img
dd if=bad-padding of=padding.img bs=512 seek=19 conv=notrunc
```

| Selector | Replacement in B | Expected boot with demo slot A |
| --- | --- | --- |
| m, v | Wrong magic or version | RECOVERED, draft |
| z, l | Generation zero or length 19 | RECOVERED, draft |
| c, p | Control character or nonzero padding | RECOVERED, draft |
| t | Generation 1 | LOADED, draft (tie selects A) |
| x | Generation 65535 | LOADED, draft1, F2 reports VOLUME FULL |

Replacing the modified B with slot-b restores draft1. On a private copy
opened with `readonly=on`, F2 should report `SAVE FAILED`, leave the edit
visible and preserve the disk. Ejecting the virtual floppy before F3 or F2
exercises BIOS read failure and should report `DISK ERROR`.
