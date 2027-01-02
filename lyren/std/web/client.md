# Reactive web clients

The client combines these Lyren modules.

- `signal` builds a dependency graph and coalesces notifications.
- [Route rules](policy/routes.lyr) match complete segments.
  [The route adapter](router.lyr) keeps the writable output separate from both
  inputs and reserves each parameter pair before copying its name and value.
- `resource` gives a request one chance to settle, only during its generation.
- `validate` checks field data and combines rules.

[The reactive core](../reactive/README.md) schedules effects.
[`runtime.lyr`](runtime.lyr) allocates the graph and adapts the modules to
the [wasm1 byte streams](../../playground/README.md).
`client.js` holds handles to DOM nodes, JavaScript values, closures and requests.
It snapshots the current read sets and changed sources for each turn. The Lyren
scheduler decides which effects to dispatch. A native host can keep the graph,
call `watch` on reads and `change` for each write, then use `take` to
consume each queued effect. Use `forget` before rerunning or disposing an effect.

From the checkout, run `bash site/build.sh` then
`node --test site/tests/client.mjs`. Serve `site/public/` from the origin root.
A different host can give `createClient` a Wasm URL or a compiled module.

## Forms and direct bindings

For a form with an input named `project` and an error output, these bindings
touch only the affected nodes. Both the input and the browser's default submit
behavior remain available before the module loads.

```js
import { createClient } from '/client.js'

const app = await createClient()
const form = document.querySelector('form')
const input = form.elements.project
const issue = form.querySelector('output')
const help = {
  required: 'Choose a project name.',
  min: 'Use at least three bytes.',
  max: 'Use at most 32 bytes.',
  slug: 'Use lowercase letters, digits and single hyphens between words.'
}
const unmount = app.scope(() => {
  const project = app.field(input, [
    { required: true }, { min: 3 }, { max: 32 }, { slug: true }
  ])
  app.text(issue, () => help[project.error.get()] ?? '')
  app.attr(input, 'aria-invalid', () => Boolean(project.error.get()))
  app.prop(issue, 'hidden', () => !project.error.get())
  app.on(form, 'submit', event => {
    if (project.check()) return
    event.preventDefault()
    input.focus()
  })
})
```

`app.validate(value, rules)` returns the first failed rule name or null.
`required` looks for a byte above ASCII space. `min` and `max` count UTF-8 bytes.
`email` checks a simple printable ASCII contact address with one @ and a dotted
domain. The bridge accepts fields up to 4096 bytes and returns `max` for longer
ones. Enforce the application's rules on the server too.
The bootstrap runtime offers `validate.check`, `validate.all` and
`validate.either`. Error codes 1 through 5 mean required, minimum, maximum,
slug and email in that order.

A field provides `value`, `error` and `touched` signals. Errors first appear on
blur or `check()` and update on input from then on. Call `unmount()` before
removing the form. A scope owns listeners, signals, resources and effects created
during its synchronous callback, plus any returned cleanup function.

## State and resources

`app.signal(value)` exposes `get()`, `set(value)` and `dispose()`. Reads inside
`app.effect(fn)` or a DOM binding register dependencies for that run only.
Writes compare with `Object.is`. Wrap synchronous writes in `app.batch(fn)` to
commit one turn. Writes in effects schedule another turn. A cycle over 100
rounds fails explicitly. Each client supports 255 simultaneous sources and
255 effects. Disposing returns their slots. Each subscription returns a stop
function. Effect cleanup runs before re-execution and on disposal.

```js
const chapter = app.resource(async (slug, signal) => {
  const url = '/playground/examples/' + encodeURIComponent(slug) + '.lyr'
  const reply = await fetch(url, { signal })
  if (!reply.ok) throw Error('Example unavailable')
  return reply.text()
})
app.text(document.querySelector('pre'), () => {
  const { status, value, error } = chapter.get()
  return status === 'ready' ? value : error?.message ?? status
})
await chapter.load('hello')
```

`get()` returns a snapshot with status idle, pending, ready or error. `load(key)`
aborts previous work. A late success or failure resolves to null. `cancel()`
invalidates the current ticket and publishes idle. `dispose()` releases the
resource. `app.dispose()` tears down the whole client.

## Progressive navigation

`app.match('/learn/:slug/', pathname)` accepts exactly one nonempty parameter
and an optional final slash. It returns an object or null. Query and fragment
text are ignored. Parameter values are percent-decoded after matching. Encoded
slashes, nulls, malformed escapes and dot segments are rejected.

`app.navigate({pattern, load, render, allow})` handles unmodified same-origin
anchor clicks matching the pattern, plus history traversal. The optional
`allow(url)` may leave navigation to the browser. `load(url, signal)` fetches
the view. Only a successful current load pushes history, then calls
`render(value, url)`. Return a cleanup function, such as the result of
`app.scope`, to unmount the view on replacement. A failed load or render falls
back to document navigation. Keep real href values on every link.

## Native form validation and scheduling

The [web package](.config.lyr) builds `runtime` with the bootstrap compiler.
The [scheduler](../reactive/signal.lyr) and the
[validation adapter](../../bootstrap/text/validate.lyr) supply the imports
below. Run `./x build //std/web:runtime --profile dev` at the repository root
to build the complete bridge.

The form watches two fields. Call `signal.change` for each field that changes.
Even if both change, only the first `signal.take graph submit` returns true
until the next change.

```lyren
let env.core.num.(u32)
let env.s0.mem.(alloc, bytes)
let env.std.reactive.signal
let env.deps.bootstrap.text.validate
let env.deps.bootstrap.text.validate.(required, minimum, maximum, slug)

let submit  := 0

let project := 0

let owner   := 1

let {pub} project_name : bytes -> u32 :=
  | value -> validate.all value [required, minimum 3, maximum 32, slug]

let {pub} form : () -> bytes :=
  | () -> (
    let graph := alloc signal.graph_size;
    let _     := signal.watch graph submit project;
    let _     := signal.watch graph submit owner;
    graph
  )
```

The host shares the compiled module. A wasm1 program guards against reentry in
[its runtime](../../compiler/backends/wasm/templates.lyr), so a cache miss
uses a fresh instance. The last 32 small read-set schedules and route matches
are memoized by exact protocol input. Form data stays outside this cache.

## Incremental syntax highlighting

`tokens.lyr` emits one token class per UTF-8 byte by default. To get DOM
offsets, `highlight.js` sends a single `0xff` marker before the UTF-8 source.
The scanner then emits one class per UTF-16 unit, including both units of
a surrogate pair. The scanner resets on every line feed, except in a text between three
quotes, which goes on. `LineIndex` keeps for each row whether it starts in code, in such a
text or in a raw one, and asks again for the rows below an edit that changes this. So the
worker still gets only pending lines in one call. Where two of them do not follow each
other, `pending()` writes a row that ends the first text and one that begins the second.

As in the language, three quotes begin a text only at the end of a row and end it only
where a row begins, and a raw text has no code in `${ }`. In S0 every text is raw. The
scanner does not know the dialect, so it colors `${ }` there as code too.

`LineIndex.update(text)` yields removed and added rows and an insertion anchor.
`pending()` returns the worker input and references to the affected rows.
`apply(job, classes)` updates only surviving rows. The Playground keeps intact
DOM nodes before and after the edit. `createTokenizer(module)` caches up to 32
short inputs for undo and redo. Buffers copied into this cache survive transfer.
The view falls back to plain text for more than 8192 lines or 81,919 UTF-16 units.
A single lexer request also has the compiler's 81,919-byte limit.

To repeat the benchmark after building, run
`LYREN_BENCH=1 node --test site/tests/highlight.mjs`. The sample alternates two
single-line edits and bypasses the undo cache. In one Node 24.24.0 Linux x86-64
run, 31 samples after five warmups gave a median 102.51 ms to classify 59,994
bytes and 0.61 ms to find, classify and apply the changed 65 bytes. These are
CPU timings for the host and Wasm code. Worker messaging, layout and painting
are outside the measurement. The suite also compares 512 seeded Unicode edits
with full lexing.
