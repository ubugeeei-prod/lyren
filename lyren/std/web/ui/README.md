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

Use unique, space-free IDs and input names. Each disclosure opens independently. The
`group` argument is exposed as `data-group` for styling related items. The components target
a dark page. CSS uses system fonts or inherits the host font.
The [server library](../server.lyr) escapes labels and bodies as HTML text.

## Client behavior

The switch and accordion use native HTML. The dialog trigger uses
`commandfor` and `command="show-modal"`. Its binding restores focus and
provides a click handler on browsers without native command support.
For keyboard tabs and dialogs, use `attachTabs` and `attachDialog` from
[ui.js](../../../../site/public/ui.js) with a [client](../client.js).

~~~js
const app = await createClient()
for (const box of document.querySelectorAll('.ly-tabs')) attachTabs(app, box)
for (const button of document.querySelectorAll('.ly-open')) attachDialog(app, button)
~~~

Dispose the client when removing its controls. Without the client both
tab bodies stay visible.

## Validation

The [gallery](../../../../site/ui/showcase.lyr) pairs each
[validation rule](../../../bootstrap/text/validate.lyr) with its localized message. Put the
field and its validation declaration in the same form. For example,
the gallery's `validation` writer accepts the following ordered rules.

~~~lyren
validation "project" "Valid project name." [
  (required, "Enter a name."),
  (minimum 3, "Use at least 3 bytes."),
  (maximum 32, "Use at most 32 bytes."),
  (slug, "Use lowercase letters, digits and single hyphens."),
]
~~~

The writer produces an inert HTML template. The gallery passes it to
`attachField`, which binds the existing input to the Wasm validator.
The first failed rule determines the message. Limits count UTF-8 bytes.
Feedback appears on blur or submit and updates while editing. The
gallery handles submission locally.

Run `bash site/build.sh` and then `node --test site/tests/ui.mjs`
from the repository root.
