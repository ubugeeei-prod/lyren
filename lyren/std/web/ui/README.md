# Copy a Lyren component

Open `/ui/` on the local site or read the
[gallery source](../../../../site/ui/showcase.lyr). Copy the files you need.
Each contains an HTML writer and its CSS writer. Call the former from your
page and the latter from a separate stylesheet entry point. Each writes
to stdout and returns zero. Serve the generated CSS as a stylesheet.

| File | HTML writer and byte-string arguments |
| --- | --- |
| [button.lyr](button.lyr) | `ui_button id label` |
| [input.lyr](input.lyr) | `ui_input name label placeholder` |
| [switch.lyr](switch.lyr) | `ui_switch id label` |
| [badge.lyr](badge.lyr) | `ui_badge label` |
| [dialog.lyr](dialog.lyr) | `ui_dialog id trigger title body close` |
| [tabs.lyr](tabs.lyr) | `ui_tabs id label tab1 tab2 body1 body2` |
| [accordion.lyr](accordion.lyr) | `ui_accordion group label body` |

~~~lyren
let main :=
  | () -> ui_badge "Compiled"
~~~

Use `ui_badge_css ()` as the body of a second main for the CSS. Following
the [web filter build](../../../compiler/macros/web.md), compile either
entry point with the same command.

~~~sh
cat main.lyr lyren/std/web/ui/badge.lyr lyren/std/web/server.lyr |
  .work/web | site/.work/host/c0 | site/.work/host/filter > .work/render
chmod 700 .work/render
.work/render
~~~

Use unique, space-free IDs and input names. Accordions with the same
group share native exclusive disclosure behavior. The components target
a dark page. CSS uses system fonts or inherits the host font.
The [server library](../server.lyr) escapes labels and bodies as HTML text.

## Client behavior

The switch and accordion use native HTML. For keyboard tabs and dialogs,
copy the two exported functions from [ui.js](../../../../site/public/ui.js)
and pass a [client](../client.js) and the relevant elements.

~~~js
const app = await createClient()
for (const box of document.querySelectorAll('.ly-tabs')) attachTabs(app, box)
for (const button of document.querySelectorAll('.ly-open')) attachDialog(app, button)
~~~

Dispose the client when removing its controls. The gallery also shows
a live counter and a validated project field. It sends no form data.
Without the client both tab bodies stay visible. Build with
[pages.sh](../../../../site/pages.sh), then run
`node --test site/tests/ui.mjs` from the repository root.
