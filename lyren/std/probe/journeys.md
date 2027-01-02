# Browser journeys

A journey is an S0 list of [steps](journey.lyr). Use ordinary bindings for
selectors, functions for repeated actions and sum constructors for replies.
The [tutorial test](scenario.lyr) searches for the chapter on byte streams,
opens it with Enter and exercises a failed input request followed by a retry.
Only the input endpoint is intercepted. The example program runs in its real
compiler worker.

From the repository root, build the tutorial test with
`./x build //std/probe:scenario --profile dev`. The [package](.config.lyr) selects
the bootstrap compiler and declares the dependency on `journey`. The shorter
example below uses that same setup. Its `run` writes a plan to standard output.
The [browser adapter](adapter.js) reads the plan and performs the steps.

```lyren
let env.std.probe.journey.(
  run, visit, click, shows, snapshot, on_get, status, delayed, ok
)

let main :=
  | () -> (
    let input := "/playground/examples/streams.in";
    run [
      visit "/learn/streams/",
      on_get (input, status (503, "unavailable")),
      click ".learn-run",
      shows (".learn-run", "Retry"),

      on_get (input, delayed (90, ok "Vega..Lyra.\n")),
      click ".learn-run",
      shows (".learn-result pre", "Vega##Lyra#"),
      snapshot "recovered",
    ]
  )
```

## Steps

| Constructor | Effect |
| --- | --- |
| `visit path` | Load a same-origin page and require an OK document response. |
| `fill (selector, value)` | Fill an editable element. |
| `press (selector, key)` | Send a keyboard action to the element. |
| `click selector` | Click an actionable element. |
| `shows (selector, text)` | Wait for a visible element containing the text. |
| `hidden selector` | Wait for the selector to be hidden or absent. |
| `arrived path` | Wait for an exact same-origin URL. |
| `snapshot name` | Hand a named viewport PNG to the caller. |
| `on_get (path, reply)` | Reserve one reply to an exact GET. |
| `on_post (path, reply)` | Reserve one reply to an exact POST. |

`ok text` returns 200. `status (code, text)` supplies the status. Wrap either
with `delayed (milliseconds, reply)` for a slow response. A request consumes
the first matching reply before waiting, so concurrent arrivals remain in
request order. The method, origin, path and query must match. Fragments never
reach the network. Unmatched browser requests fall through to the next route
or the network. Leftover replies fail the journey.

## Two test paths

From a trusted checkout, run `bash site/build.sh` then
`node --test site/tests/journey.mjs`. This path needs no browser or external
JavaScript dependency. It compares the native and Wasm plans, checks mock
responses, delays and cancellation, and runs the example through the compiler
using the mocked response body. The browser interaction and screenshots
require the separate browser path.

For browser runs, supply a [Playwright Page](https://playwright.dev/docs/api/class-page)
and serve the build over HTTP. Use a new desktop context with service workers
blocked so that [page routes](https://playwright.dev/docs/network) see the input
requests. The caller controls when to close the context. The adapter removes
its handler on both success and failure.

```js
import { readFile, writeFile } from 'node:fs/promises'
import { runJourney } from './lyren/std/probe/adapter.js'

async function verify(page) {
  const wasm = await readFile('site/.generated/scenario.wasm')
  return runJourney(page, wasm, {
    origin: 'http://127.0.0.1:8787',
    snapshot: (name, png) => writeFile('.work/' + name + '.png', png)
  })
}
```

The result includes the number of steps, screenshot names and intercepted
requests. Each step has a default timeout of 12 seconds. Captures use one
pixel per CSS pixel, wait for fonts, disable animations and hide the caret.
Pin viewport, browser, fonts and device scale before [comparing pixels](pixels.md).
The build keeps the scenario executable and Wasm outside the public directory.

## Network tests without a browser

Inject a local fetch function into an application or test. No global patch or
service worker is needed. Unmatched requests reject unless the caller supplies
a fallback. A custom sleep function can advance a test clock.

```js
import { createMocks } from './lyren/std/probe/adapter.js'

const api = createMocks({ origin: 'https://example.test' })
api.on('GET', '/version', { status: 200, body: 'S0', delay: 5 })
const reply = await api.fetch('/version')
if (await reply.text() !== 'S0') throw Error('Unexpected version')
api.assertDone()
```

The [adapter](adapter.js) decodes the byte stream before browser actions.
`LJ1` opens the plan. One-byte operation tags follow in the order of the step
table, starting at one. Each text field contains a little-endian 16-bit byte
length and UTF-8 bytes. Mock replies contain a 16-bit status, a 16-bit delay
and a text field. A zero operation ends the plan. The host rejects malformed
frames, invalid names, delays above 60 seconds, over 4096 operations and
Wasm output above 1 MiB.

## Recording and comparing local baselines

Run `bash site/build.sh` from the checkout root. The default Node tests have no
browser requirement. `node --test site/tests/compare.mjs` exercises the tiled
comparison with synthetic RGBA buffers and the actual Wasm probe.

The [optional runner](../../../site/browser.mjs) uses Playwright and pngjs.
Chromium is unavailable in the default test environment. Install these tools
in an isolated directory on a machine with browser access. The runner resolves
them with Node's `createRequire`. They stay outside the published site.

```sh
tools=$(mktemp -d)
npm install --prefix "$tools" playwright pngjs
"$tools/node_modules/.bin/playwright" install chromium
export NODE_PATH="$tools/node_modules"
node site/browser.mjs
```

A run starts a static server on an ephemeral loopback port and prints a fresh
system temporary directory containing `search.png`, `offline.png` and
`recovered.png`. To use an existing HTTP server, pass
`--origin http://127.0.0.1:8787`. To select a local Chromium binary, pass
`--executable /path/to/chromium`.

Recording is explicit. Choose a new directory outside the checkout under an
existing parent. The runner refuses to overwrite a directory and copies the
captures only after a successful journey. Review the reference images before
using them. Reuse the same versions of Chromium, fonts and operating system.

```sh
baselines=$(mktemp -d)
node site/browser.mjs --record "$baselines/v1"
node site/browser.mjs --compare "$baselines/v1"
```

The context fixes the viewport to 1280 × 800, device scale to 1, locale to
en-US and time zone to UTC. It requests reduced motion and a dark color scheme.
Comparison defaults to zero tolerance and zero allowed changed pixels.
`--tolerance 8` controls per-pixel sensitivity. `--max-changed 20` permits up to
twenty changed pixels per image. For each changed image, a separate
`*.diff.png` marks differences in pink. Missing references, unequal dimensions
or counts above the limit make the command fail.

The [comparison helper](compare.js) accepts decoded, equal-size RGBA8 buffers.
It skips byte-identical regions, sends the remaining pixels to the
[Lyren filter](pixel_probe.lyr) in tiles of at most 65,536 pixels and returns
one continuous row-major mask. Tiles may end in the middle of a scanline.
See [the pixel metric](pixels.md) and the
[Playwright installation guide](https://playwright.dev/docs/browsers).
