# Plans of web hosts

The cases of [hosts.lyr](../../../../lyren/.x/tests/abi/web/hosts.lyr) name the environment
`web_host`. Each of them gives a plan, such as `issue_a cancel_a issue_b reject_a resolve_b`.
[adapter.mjs](adapter.mjs) gives the steps of a plan one by one to a host that `lyr build`
writes, and answers with what this host did. The
[reader of the corpus](../../../../lyren/.x/tests/README.md#environment-adapters) compares
the answer.

The cases of `core32` have an adapter here as well, see [layouts of a
module](#layouts-of-a-module). [corpus.mjs](corpus.mjs) reads the cases for both.

The test is [plans.test.mjs](../poll/plans.test.mjs). It stands with the tests of the poll
host, where CI and `./x precheck` look for it. With Node.js 24 or newer, run these commands
from the root on Linux x86-64 or Apple silicon:

```bash
./x boot
node --test tests/compiler/wasm/poll/plans.test.mjs
```

Each case prints one line, such as `ABI.WEB.012 adapter rejected abi_signature at 3:20, check
pass`. On Apple silicon the boot supplies `c0_wide` and `darwin_arm64` to build the same
reader as the first compiler on Linux. Other platforms skip the test before building
any host. A replay with no plans fails.

## Steps

A step is one action on a host. Its code knows neither the case nor the steps before it, and
a letter or a number in the word is its only input. So a new trace of known steps needs no new
code.

| Profile | Host | Steps |
| --- | --- | --- |
| `slice` | [core.js](../../../../lyren/build/web/core.js) | A region and the start and count of a slice of four-byte unsigned integers |
| `core` | [core.js](../../../../lyren/build/web/core.js) with [core.lyr](core.lyr) | `lend`, `reenter`, `return`, `sample`, `tag_N`, `decode_ok` |
| `poll` | [poll_promises.js](../../../../lyren/build/web/poll_promises.js) and [poll_sink.js](../../../../lyren/build/web/poll_sink.js) with [poll.lyr](poll.lyr) | `run_X`, `teardown_X`, `issue_X`, `cancel_X`, `resolve_X`, `reject_X`, `resolve_X_in_abort_listener`, `open_X`, `opened_X`, `close_X`, `copy_bytes`, `suspend`, `mutate_source`, `resolve` |
| `jspi` | [jspi.js](../../../../lyren/build/web/jspi.js) with [heartbeat.lyr](../poll/heartbeat.lyr) | `suspend`, `abort`, `resolve`, `unsupported`, `retry_poll` |
| `wasip2`, `wasip3` | `lyr build --world` | A version at each of two interfaces. The first one states what the world requires |

- **Refusals.** A step is refused only if the host throws the error that the step names, e.g.
  `Cannot reenter this Wasm instance`. Any other error fails the test. Errors of a host name
  no rule, so the adapter answers `abi_signature`, the rule for a plan.
- **Instruments.** The adapter counts the turns of a guest and the calls that JSPI resumes. It
  puts another tag into an answer for `tag_N`, and exports the memory of a poll guest so that
  `mutate_source` can write there.
- **Slice plans.** Only the test copy of the generated core host exports the private
  `sliceEnd` function used by reservations. It checks the proposed start against the
  aligned region and the count against the remaining whole elements. The adapter
  reports the offset and length in bytes or the name of the rejected field. No
  allocation is necessary even for the last word of a four-gibibyte memory.

## Steps without a host

The adapter answers `unsupported` for these, and their cases stay pending.

| Cases | What is missing |
| --- | --- |
| `ABI.WEB.010`, `011` | A borrowed result. `--js` refuses a function that returns one |
| `ABI.WEB.013` | A view that the host keeps. A slice of `withSlice` finds its bytes again after growth |
| `ABI.WEB.014` | A result area that the caller places. `--js` refuses such a function |
| `ABI.WEB.022` | An object of the poll host that another instance could name |
| `ABI.WEB.023`, `024` | The checker refuses these programs by rules of its own, and not a host |

## Layouts of a module

The cases of [signatures.lyr](../../../../lyren/.x/tests/abi/boundaries/signatures.lyr) that
name `core32` give a unit with `main`. [core32.mjs](core32.mjs) adds the imports of the
prelude with `lyr fix` and builds the unit twice. Coda writes a `wasip1` command and the
generator a module for the poll host. The adapter runs both, and a case has an answer only if
they print the same. A build that refuses the unit answers `unsupported`.

[core32.test.mjs](../poll/core32.test.mjs) replays the cases and needs no JSPI, so Node.js 22
runs it as well:

```bash
node --test tests/compiler/wasm/poll/core32.test.mjs
```

It also builds [layouts.lyr](layouts.lyr) in each other way for WebAssembly and holds the
[bytes of a module](../../../../lyren/elaborate/layouts.md#layouts-of-a-webassembly-module)
against those of the native target. Only the JSPI library needs Node.js 24.
