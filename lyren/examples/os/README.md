# Lyren desktop

Build a bootable floppy with a native [S0](../../.x/spec/s0/README.md)
program. The program emits 16-bit x86 instructions and data. The PC BIOS loads
one sector, and the guest takes over from there. No assembler or guest runtime
is needed.

Two windows share a 320 by 200 indexed framebuffer.

* **Notes** starts in front. Type up to 18 printable ASCII characters. Backspace
  removes one. An empty deletion, an extra character or Enter has no effect.
* **F2** writes NOTE.TXT. **F3** discards edits and reloads the saved file.
  Boot opens the newest valid revision. See the [two-boot demo](volume.md).
* **Tab** raises the other window and gives it keyboard focus.
* **Pulse** shows a sweep driven by the BIOS clock. With Pulse in front,
  **Space** toggles between LIVE and HOLD. Tab back to see the note again.

## Assemble the source

Read [main.lyr](main.lyr) first to follow image construction. Join these files
in the order below for C0. Each library closes its S0 module with
`let env.module`. The last file supplies the entry point.

1. [x86.lyr](x86.lyr) encodes instructions, patches relative branches and
   writes the padded image. The four-byte host cursor stays out of the disk.
2. [boot.lyr](boot.lyr) initializes COM1, loads the kernel and supplies a
   serial byte routine that remains callable after boot.
3. [volume.lyr](volume.lyr) assembles the BIOS reader, validator and writer.
4. [tasks.lyr](tasks.lyr) switches stacks and runs keyboard and timer tasks.
5. [video.lyr](video.lyr) sets the palette, renders rectangles and BIOS
   glyphs into RAM and copies completed frames to VGA.
6. [desktop.lyr](desktop.lyr) composes the windows and reports visible pixels.
7. [main.lyr](main.lyr) connects the routines, starts the tasks and places
   the end marker.

The [capture checker](recovery/check.lyr) is a separate Lyren program. It reads
the monitor output without linking any code from the guest or image builder.

### Native build on Apple silicon

Use the [native tool pair](../../build/native_darwin.md#build-a-mac-program)
from a workspace boot. Start at the repository root with Xcode command line
tools installed. Run each step separately and stop on error.

```text
root=$PWD
tools=$(dirname "$(cat .work/boot-path)")/workspace-tools
tools=$(cd "$tools" && pwd)
sdk=$(xcrun --sdk macosx --show-sdk-path)
src="$root/lyren/examples/os"
mkdir -p .work
work=$(mktemp -d "$root/.work/desktop.XXXXXX")
lyr=$(cat .work/boot-path)
"$lyr" build --memory 256 lyren/examples/os/recovery/check.lyr --out "$work/check"
cd "$work"
cat "$src/x86.lyr" "$src/boot.lyr" "$src/volume.lyr" "$src/tasks.lyr" "$src/video.lyr" \
    "$src/desktop.lyr" "$src/main.lyr" >unit.lyr
"$tools/c0" <unit.lyr >os.b0
"$tools/darwin_arm64" <os.b0 >os.o
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$sdk" -lSystem -o os os.o
./os >disk.img
wc -c disk.img
```

Expect 1,474,560 bytes. The first track holds all the code. The generator
checks section sizes before writing anything. Leave all images in this scratch
directory. Use only disposable regular files and QEMU's emulated devices.

Before booting, check how the host program handles an incomplete frame.
It must print `short VGA dump` and exit with status 1.

```bash
status=0
./check </dev/null >short.log || status=$?
test "$status" = 1
printf 'short VGA dump\n' | cmp - short.log
```

## Boot and test

From the same scratch directory, use the QEMU monitor on standard input.
This regression opens a read-only floppy. The save demo uses a writable copy.

```text
/opt/homebrew/bin/qemu-system-x86_64 -machine pc,accel=tcg -m 16M \
  -nic none -display none -vga std -monitor stdio -serial file:serial.log \
  -no-reboot -boot order=a -drive file=disk.img,if=floppy,format=raw,readonly=on
```

Wait for boot before typing. In another terminal, `serial.log` should begin
with `boot loaded`, `kernel` and `vga 533` on separate lines. The monitor
command `screendump first.png -f png` also lets you inspect the desktop.

Enter the following monitor commands **one at a time**. Allow about half a
second after each key for dispatch and repaint. Take the running sample within
one second of resuming so the sweep does not wrap back to its paused position.
Use a fresh directory for another run to avoid reusing old captures.

```text
pmemsave 0xa0000 64000 first.vga
sendkey h
sendkey i
pmemsave 0xa0000 64000 typed.vga
screendump typed.png -f png
sendkey backspace
pmemsave 0xa0000 64000 erased.vga
sendkey tab
sendkey spc
pmemsave 0xa0000 64000 paused.vga
screendump paused.png -f png
sendkey a
pmemsave 0xa0000 64000 still.vga
sendkey spc
pmemsave 0xa0000 64000 running.vga
sendkey tab
pmemsave 0xa0000 64000 restored.vga
quit
```

Back in Bash, run the native checker.

```text
cat {first,typed,erased,paused,still,running,restored}.vga serial.log | ./check
```

Expect `OK` and exit status 0. The test reads seven 64,000-byte physical
memory dumps and the exact event sequence, allowing periodic `lap` lines.
It checks ink and caret pixels for `hi` then `h`, preservation of the edited
line, a stationary frame despite an ignored key, and movement after resume.
It samples the QEMU VGA font used here. Another BIOS font may differ.

For each accepted key, the compositor reads back palette indices from VGA
at (40,116), (144,116) and (280,150). Only the middle point belongs to both
windows. Pulse uses slate (5) and Notes uses paper (3). Expect `vga 533`,
then `vga 553` after Tab, then `vga 533` on return. The checker also samples
both ends of the overlap independently. Substituting `paused.vga` for
`running.vga` should fail with `timer did not advance` and status 1.

To test serial framing separately, append a complete timer lap, then an
incomplete one. The checker accepts the first and reports the broken line
in the second.

```bash
cat {first,typed,erased,paused,still,running,restored}.vga serial.log >capture
{ cat capture; printf 'lap\n'; } | ./check
status=0
{ cat capture; printf 'lap'; } | ./check >partial.log || status=$?
test "$status" = 1
printf 'serial mismatch\n' | cmp - partial.log
```

### Reject an incomplete load

Clear only the final two bytes of the first track in a disposable copy.
This leaves the boot sector and its signature intact.

```text
cp disk.img broken.img
printf '\0\0' | dd of=broken.img bs=1 seek=9214 conv=notrunc
/opt/homebrew/bin/qemu-system-x86_64 -machine pc,accel=tcg -m 16M \
  -nic none -display none -vga std -monitor stdio -serial file:broken.log \
  -no-reboot -boot order=a -drive file=broken.img,if=floppy,format=raw,readonly=on
```

Wait for the error, enter `quit` at the monitor and compare the entire trace.

```text
printf 'boot disk error\n' | cmp - broken.log
```

## How the guest runs

The loader normalizes CS, DS, ES and SS to zero and preserves the drive in
DL. BIOS INT 13h function 02h reads sectors 2 through 18 of head 0, cylinder 0.
Carry or a missing `LY` marker stops execution. The marker checks the end of
the transfer only. It cannot detect arbitrary changes elsewhere in the kernel.

| Physical address | Use |
| --- | --- |
| `0x1000..0x1041` | Stack pointers, flags, tick, note and ROM font offset |
| `0x1042..0x1051` | Boot drive, status and revision selection |
| `0x2000..0x25ff` | Two sector reads and one staged write |
| `0x4000`, `0x5000`, `0x6000`, `0x7000` | Paint, timer, keys and idle stack tops |
| `0x7c00..0x7dff` | Boot sector ending in `55 aa` |
| `0x7e00..0x9fff` | Loaded kernel, padding and `LY` |
| `0x20000..0x2f9ff` | Back buffer |
| `0xa0000..0xaf9ff` | Mode 13h visible pixels |

Idle yields to keys, then timer, then paint, then waits for an interrupt
with HLT. Each yield saves the return IP and eight register words on the
current stack, rotates to the next saved SP and resumes via POPA and RET.
A synthetic initial frame enters each task for the first time. Tasks share
segments and memory. They must restore DS to zero and cannot rely on flags
or ES surviving a yield.

Keys polls INT 16h once per round. Timer advances two pixels per observed
change of the low BIOS tick word from INT 1Ah. It skips missed ticks. Paint
redraws dirty frames in back-to-front order, then copies 32,000 words to VGA.
Only startup and accepted input request pixel reports.

This is a cooperative real-mode teaching kernel for a 386 or newer emulated PC
with BIOS services, a VGA ROM font and COM1. A stalled task can block the
others. Windows have fixed bounds. Storage is limited to one file
with two revision slots. There is no preemption, process isolation,
UEFI path or support for physical installation.
