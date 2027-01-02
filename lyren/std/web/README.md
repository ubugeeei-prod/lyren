# Lyren web

An interactive page starts as ordinary server-rendered HTML. Give the
elements that change an identity and describe their connections in Lyren.
The rest of the document stays inert.

~~~lyren
let env.std.web.server.(web_raw, web_text)
let env.std.web.island.(signal, click, add, set, text)

let main :=
  | () -> (
    let label := "Count a pulse";
    let _ := template """
      <button id="tick">{{label}}</button>
      <button id="clear">Reset</button>
      <output id="ticks">0</output>
    """;
    signal 0 [click ("tick", add 1), click ("clear", set 0), text "ticks"]
  )
~~~

The [gallery](../../../site/ui/showcase.lyr) uses this pattern. The opt-in
[macro pass](../../compiler/macros/web.md) turns static fragments into
byte writes. `{{label}}` expands to a call accepting only `bytes` and
escaping text. The compiler checks the bindings as a list of actions and
destinations. The server renders a small inert template containing those
instructions. No source string is evaluated at runtime.

Load the [client adapter](client.js) once on a page with interactions.

~~~js
import { createClient } from '/client.js'

const app = await createClient()
const release = app.bind(document)
~~~

The adapter resolves each target once by ID. A click writes a signal.
Its subscribers write directly to an existing node. `add` wraps at 32
bits, `set` replaces the value and `toggle` switches between zero and one.
Use `text`, `visible` and `disabled` to choose what changes. `release()`
removes the bindings. `app.dispose()` releases the client. See
[client operations](client.md) for conditional effects, routes, resources,
validation, disposal, limits and the incremental highlighter.

## Components on the server

A server component is a Lyren function with a byte stream as its output.
A [private slot](../../../site/ui/shell.lyr) receives a rendered child from
the build or Worker. The [wire reader](../../../site/ui/wire.lyr) checks the
complete frame before the shell writes its first tag.
The [document renderer](../doc/markdown.lyr) escapes article content.
[Contents](../../../site/ui/contents.lyr) wraps the article in navigation.
[The shell](../../../site/ui/shell.lyr) selects assets and the page language.
No internal component tree is sent to readers. This first version supports
HTML composition and explicit bindings. There is no client component
serialization protocol or automatic capture of server closures.

The [static builder](../../../site/tools/ssg.lyr) runs Linux executables. The
[edge entry generator](../../../site/ui/worker.lyr) links the corresponding
Wasm modules to the [request handler](../../../site/edge.js) and the chapter
catalog. [The host](server.js) runs one instance per component call, with
bounded output. The [cache policy](policy/cache.lyr) is written in full Lyren
and [decision.lyr](decision.lyr) reads its fixed-size request.
See [protocols and trust boundaries](protocol.md).
The [integration test](../../../site/tests/server.mjs) compares the two
paths byte for byte in both languages.

## Other hosts and tools

| Task | Start here |
| --- | --- |
| Check rendered HTML and accessibility | [Markup diagnostics](../doc/markup.md) |
| Track dependencies and cancel requests | [Reactive primitives](../reactive/README.md) |
| Validate UTF-8 form data | [Text rules](../../bootstrap/text/validate.lyr) |
| Copy a component with its own stylesheet | [UI sources](ui/README.md) |
| Build a desktop window from typed views | [Linux host](../native/README.md) |
| Draw HTML annotations on a canvas | [Progressive adapter](canvas.js) |
| Compile a pair of GPU stages | [Shader library](../shader/README.md) |
| Reproduce a failed request and a retry | [Browser journeys](../probe/journeys.md) |
| Compare straight-alpha images | [Pixel differences](../probe/pixels.md) |
| Generate native web bindings | [Web IDL](idl.md) |
| Select a chapter with two Web IDL hooks | [Single text target](text_target.md) |

From the repository root, run `bash site/build.sh` then
`node --test site/tests/*.cjs site/tests/*.mjs`. The ordinary test path
uses Node, Python and the repository seed. The optional screenshot runner
uses a Playwright browser. No test adapter is part of the public site.
