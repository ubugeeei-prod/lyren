# Plans of web hosts

The cases of [hosts.lyr](../../../../lyren/.x/tests/abi/web/hosts.lyr) and
[loans.lyr](../../../../lyren/.x/tests/abi/web/loans.lyr) name the environment `web_host`. Each of them gives a plan, such as `issue_a cancel_a issue_b reject_a resolve_b`.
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

A step is one action on a host. Its code knows neither the case nor what comes of it, and
a letter or a number in the word is its only input. So a new trace of known steps needs no new
code.

| Profile | Host | Steps |
| --- | --- | --- |
| `slice` | [core.js](../../../../lyren/build/web/core.js) | A region and the start and count of a slice of four-byte unsigned integers |
| `core` | [core.js](../../../../lyren/build/web/core.js) with [core.lyr](core.lyr) | `lend`, `reenter`, `return`, `return_borrow`, `last_use`, `overwrite`, `place_result_over_input`, `place_result_beside_input`, `call`, `view`, `grow`, `reuse_view`, `sample`, `tag_N`, `decode_ok` |
| `poll` | [poll_promises.js](../../../../lyren/build/web/poll_promises.js) and [poll_sink.js](../../../../lyren/build/web/poll_sink.js) with [poll.lyr](poll.lyr) | `run_X`, `teardown_X`, `issue_X`, `cancel_X`, `resolve_X`, `reject_X`, `resolve_X_in_abort_listener`, `open_X`, `opened_X`, `close_X`, `copy_bytes`, `suspend`, `mutate_source`, `resolve` |
| `poll`, a trace that begins with `own_X` | `lyr build --wasm-poll` and the same host with [owners.lyr](owners.lyr) | `own_X`, `move_X_to_b`, `drop_X`, `borrow_X`, `copy_loan`, `retain_loan_for_wait`, `retain_copy_for_wait`, `lend_to_other_instance`, `own_in_other_instance` |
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
- **Storage.** `lend` runs the steps behind it while a slice of `withSlice` lives.
  `return_borrow` keeps the [loan](../../../../lyren/build/web/core.md#keep-a-result-in-the-host-buffer)
  that a call gives back, and `overwrite` writes the slice. `call` asks for an array at the
  place of an earlier step, so a refusal of that place is one of that step. `view` is a typed
  array of the application on the memory of the guest. It looks there as a raw host does,
  and `reuse_view` gives it to a call after `grow`.
- **Owners.** What a guest owns is gone from its module, so no host can see a second release
  or a loan that a pending call retains. `lyr build` answers for these steps.
  [owners.mjs](owners.mjs) writes a guest with one line for each step, and lyr has to refuse
  the line with the words that the step names. A guest that builds runs on the poll host.
  Its stream belongs to the run that opened it: the sink of this run holds the lock, so a
  second instance that gets the same stream cannot write to it.

An unknown step answers `unsupported`, and its case has to be pending.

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
