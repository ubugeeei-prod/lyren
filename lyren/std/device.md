# Registers of a device

[Standard library modules](modules.md)

A program that drives a device reads and writes registers. A register has an address, but
it is no memory: to read the status of a serial port may clear it, and to write a byte
twice sends it twice. So `env.std.ptr.device` gives a program ports instead of pointers.

```text
$ cat serial.lyr
let env.core.(
  effect.(attempt, log),
  mem.(alloc),
  num.(u32),
)
let env.std.ptr.device

let main :=
  | () -> with attempt (
    let uart   := device.of_u32 4096 4 device.reads_and_writes;
    let status := device.read_port  uart 4;
    let queue  := device.write_port uart 8;
    simulated 7 (
      | () -> (
        let _ := device.read status;
        let _ := device.read status;
        device.write queue 65
      )
    )
  )

// A device in memory. Each request is one line, and the status counts them.
let simulated :
  u32 -> (() -> a / (device.load u32, device.store u32)) -> a / log, alloc :=
  | status (device.load at k) -> (
    let _ := with attempt
      log "read ${at}";
    k (status + 1) status
  )
  | status (device.store (at, value) k) -> (
    let _ := with attempt
      log "write ${value} at ${at}";
    k status ()
  )
  | _ x -> x
$ lyr exec serial.lyr
read 4100
read 4100
write 65 at 4104
value ok ()
```

The program uses neither of the two answers, and the device sees both requests.

| Function | Answer |
| --- | --- |
| `of_u8 base count allowed` | A mapping of so many registers of a `u8` from the address `base` on, or `fail bounds`. `of_u16`, `of_u32` and `of_u64` have wider ones |
| `read_port m n`, `write_port m n` | The port of the register at n bytes from the start of the mapping, or `fail bounds` |
| `read p` | What the register gives now. Requests `load t` |
| `write p x` | Gives `x` to the register. Requests `store t` |

`allowed` is `reads`, `writes` or `reads_and_writes`.

- **Bounds.** A register lies at a multiple of its width, and the end of the last one is an
  address, too. A mapping that breaks this, an offset between two registers or behind the
  last one, and a port in a direction that the platform does not allow all fail with
  `bounds`. `read` and `write` check nothing any more.
- **No pointer.** An `in_port u32` is another type than a `ptr u32`, so `ptr.read`
  [does not take one](../../tests/elaboration/rules/memory/of_the_device.lyr). A port to read
  is no port to write either, and `write` takes a value of the width of the register alone.
- **Each request once.** `load` and `store` are operations. The program asks for them in
  the order in which it stands there, and no part of the compiler drops one whose answer is
  unused or joins two of them, as [this program](../../tests/elaboration/rules/memory/unused_reads.lyr)
  shows in the evaluator and natively.
- **The platform.** Whoever answers `load` and `store` decides what a register is. In a
  test it is a handler like `simulated`. A program that nobody answers has the request in
  the row of `main` and is an effect error.

[Chapter 23](../.x/spec/23-provenance.md#device-access) asks for more than this. There
is no answer yet that makes one transaction on a real bus, so a program reaches a simulated
device only. A mapping and a port are records that every module can build, since the checker
cannot seal a type. And nothing ends the ports of a mapping when the platform gives it back.
The [S0 module](../bootstrap/provenance/README.md#device-registers) checks that in each access.
