# Web expressions

A `template` writes HTML, a `style` writes CSS and a standalone triple-quoted
string produces a byte string. Both writers return zero. A page and its
stylesheet usually have separate entry points, as in the
[component gallery](../../std/web/ui/README.md).

~~~lyren
let menu :=
  | (title : bytes) (links : [(bytes, bytes)]) : u32 -> template """
    <nav>
      <h2>{{title}}</h2>
      {{each links with
        | ((path, label) : (bytes, bytes)) -> template """
          <a href="{{path}}">{{label}}</a>
        """
      }}
    </nav>
  """

let menu_css :=
  | () : u32 -> style ("nav", """
    :scope {
      display: grid;
      gap: 1rem;

      > a {
        color: inherit;

        &:hover {
          text-decoration: underline;
        }
      }
    }
  """)
~~~

## Build a writer

Run `bash site/build.sh` once from the repository root on Linux x86-64.
The [builder](../../../site/tools/build.lyr) retains the host binaries in
`site/.work/host`. The following commands build the streaming filter and
render [a card](card.lyr).

~~~sh
set -eo pipefail
host=site/.work/host
mkdir -p .work
bash .x/join.sh --tools "$host" lyren/compiler/macros/web.files |
  "$host/c0_wide" | "$host/filter" > .work/web
chmod 700 .work/web
cat lyren/compiler/macros/card.lyr lyren/std/web/server.lyr |
  .work/web | "$host/c0" | "$host/filter" > .work/card
chmod 700 .work/card
.work/card
~~~

Use the complete [manifest](web.files). The join step checks and lowers
[queue/slots.lyr](queue/slots.lyr) from full Lyren. The [scanner](web.lyr)
and [clause emitter](web_control.lyr) still use S0 and generate S0 source.
The [site generator](../../../site/tools/ssg.lyr) also runs the
[UTF-8 adapter](../../std/doc/source.lyr) after expansion and before C0.

## Strings and indentation

`"""…"""` and `dedent """…"""` produce the same `bytes` value at compile
time, with literal braces. Backslashes are ordinary content. Six consecutive
quotes encode three quotes. Single and paired quotes inside a body need no
escaping. In a template or style, write `{{{{` for two literal opening braces.

For automatic dedent, start with LF or CRLF and put the closing delimiter on
its own line. The filter strips the first and last line breaks and the
longest nonempty prefix of spaces and tabs shared by nonblank lines. Tabs
compare byte for byte. Blank lines lose up to that many whitespace bytes.
Interior line breaks and trailing spaces survive. Leave one extra empty line
for a final newline. Single-line strings and blocks without a shared margin
retain their whitespace.

~~~lyren
let item :=
  | (title : bytes) : u32 -> template (indent := 2, """
    <li>
      {{title}}
    </li>
  """)

let source :=
  | () : bytes -> dedent (indent := keep, """
    verbatim
  """)
~~~

Place `indent` immediately before the string. An integer from 0 through 64
adds that many spaces to each nonblank source line after dedent. Zero is
the default. `keep` preserves even the outer breaks and closing indentation.
A runtime value is written once at the hole. Its own newlines receive no
extra spaces.

## Match and each

A `match` uses Lyren patterns and guards. HTML arms can return a byte
expression or a nested template. The filter locates the clauses and C0
checks the residual patterns, expressions and types.

~~~lyren
let status :=
  | (ready : bool) (message : bytes) : u32 -> template """
    {{match true with
      | _ when ready -> template """<b>{{message}}</b>"""
      | _ -> "Waiting"
    }}
  """
~~~

An `each` takes a list and one binding. A bare name binds `bytes` in HTML
and `u32` in CSS. Annotate the binding for products as in `menu`. The body
can also be a `match`. Each helper is a separate tail-recursive function
in its declaring module. Pass local data through the list items, since the
helper does not capture local variables. An empty list writes nothing.

When a control begins a dedented line after only spaces or tabs, its nested
multiline fragments inherit that column. A block loop separates successive
items with LF and that indentation. Inline loops concatenate their results.
A hole such as `{{each}}` still refers to the caller's variable.

## Scope and CSS

An unqualified `style """…"""` emits global CSS. A bare scope name such as
`style (card, """…""")` selects `.card`. A quoted scope accepts a comma-separated
list of simple roots such as `"header, #boot, .ly-Title2"`. Each name starts
with an ASCII letter or underscore, followed by letters, digits, underscores
or hyphens. The filter checks the roots and emits a native CSS `@scope`.
Use `:scope` for the root. The browser resolves nested selectors and media
rules inside the block.

A dedented scope with zero pad gets an extra two spaces inside the wrapper.
For an explicit pad, use `style (card, indent := 4, """…""")`.
A CSS arm can select a static quoted string or a nested `style`. Only the
current numeric item may interpolate into a stylesheet. It writes unsigned
decimal digits.

~~~lyren
let delays :=
  | () : u32 -> style (card, """
    {{each [1, 2, 3] with
      | i -> style """
        :scope > span:nth-child({{i}}) {
          animation-delay: calc({{i}} * 60ms);
        }
      """
    }}
  """)
~~~

## Writer ABI and safety

Use trusted template and style sources. The
[server](../../std/web/server.lyr) supplies `web_raw : bytes -> u32` for
static content, `web_text : bytes -> u32` for escaped text and
`web_number : u32 -> u32` for numeric CSS. A plain HTML hole takes a single
name. Byte-valued arms and holes escape HTML text and quoted inert
attributes. Check URL schemes separately. Keep untrusted values out of
scripts, styles, event handlers, element names and unquoted attributes.

Build [web_native.files](web_native.files) with the same join command for
buffered writers. As in [desktop.lyr](../../std/native/desktop.lyr), create
`buf` and bind `web_raw` to `markup buf` and `web_text` to `literal buf`.
Generated loops receive `buf` explicitly and bind `decimal_text buf` for CSS.
The [native stream](../../std/native/stream.lyr) frames literal values
separately from trusted markup.

## Limits and tests

The filter accepts up to 122,879 input bytes and stages at most 122,879
output bytes. NUL is reserved. A clause can nest 32 fragments. Later stages
have independent limits, including C0 expression depth and the site's
81,919-byte ASCII adapter output. On rejection, discard stdout. It contains
a reason and a zero-based source byte offset after `@`. Expansion overflow
reports the output limit. C0 diagnostics refer to generated source.

A queued loop stores two words, the source offset doubled plus its mode
(HTML 0, CSS 1) and the one-based column (zero for inline). The queue holds
15,360 entries and drains before a module boundary or end of input. Its
tail can grow during emission of nested loops. The
[arithmetic proofs](../../std/proof/web.lyr) cover key recovery, slot bounds
and column arithmetic. The [macro tests](../../../site/tests/macros.lyr)
exercise the real filter and compiled output, including
[nested loops and guarded selection](../../../site/tests/controls.lyr).
