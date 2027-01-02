# Names of hosts

[Standard library modules](modules.md)

`env.std.net.dns` finds the addresses of a host by its name. A lookup has the effects
`async` and `net`, so the other [tasks](../.x/spec/29-concurrency.md) run while it waits,
and one that a `race` gives up asks no longer.

| Function | What it does |
| --- | --- |
| `lookup host` | The [addresses](address.md) of a host as a `list`, in the order in which the machine gives them and at most 32 |

An `err` holds an [`io_error`](host.md): `unknown` if there is no such host or it has no
usable address, `refused` if no name server answers in time, and `failed` if none has a
helpful answer. [page.lyr](../../tests/stdlib/net/dns/page.lyr) looks up its arguments:

```text
$ page shop.example none.example
shop.example
  192.0.2.1
  192.0.2.2
none.example
  there is no such host
```

[`tcp.connect`](tcp.md) looks up a name and tries its addresses in order.

## Where an address comes from

A [command of WASI 0.2 or 0.3](../build/wasm.md#connections) answers addresses of IPv4 and
IPv6, names below and including `localhost` and invalid names itself. It asks the host for
other names with `wasi:sockets/ip-name-lookup`. The result can have addresses of both
families. An explicit `access-denied` gives `denied`. A permanent resolver failure or an
unspecified host error gives `failed`. The
[command test](../../tests/compiler/wasm/commands/finds.lyr) runs without that permission.
WASI Preview 1 refuses programs with lookups.

For a native program the first of these that knows the name has the last word:

1. An address stands for itself. `localhost` and every name below it are `127.0.0.1`. A text
   that can be no name of a host is `unknown`, as `192.0.2.256` is.
   [rules.lyr](../../tests/stdlib/net/dns/rules.lyr) has these.
2. `/etc/hosts`.
3. The name servers of `/etc/resolv.conf`, or one on this machine if the file names none. The
   first three `nameserver` lines with an IPv4 or IPv6 address count, the last `search` or
   `domain` line, and of the `options` `ndots`, `timeout` and `attempts`.

Both addresses and name servers can be IPv4 or IPv6. For each candidate name the
resolver asks for IPv4 addresses first and IPv6 addresses next. If only the first
question yields addresses, a failure of the second still gives those addresses.
A question goes over UDP, from a new port each time and with a number that nobody can guess.
If a truncated reply has no usable address, the resolver asks the same server over
TCP within the remaining time. It keeps addresses already received in a truncated
reply. The two questions can give at most 32 addresses together.
A server that says that there is no such name ends the search for it, and the next name of
the search list has its turn. If no server can tell, the search stops, since a later name could be
another host.

## What this version does not do

- **Other sources.** `/etc/nsswitch.conf`, mDNS and the settings that macOS keeps outside
  `/etc/resolv.conf` have no part in it. Letters outside ASCII need their `xn--` form.
