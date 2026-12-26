# Web expressions

[web.lyr](web.lyr) is an opt-in source filter for trusted S0 pages. It runs
before the [private template filter](README.md). No change to C0 is required.
Triple double quotes delimit a multiline string. Ordinary quoted strings,
comments and declarations pass through unchanged.

[card.lyr](card.lyr) is a complete component example. Build it with
the Linux x86-64 host tools produced by the site's bootstrap.

~~~sh
host=site/.work/host
mkdir -p .work
"$host/c0" < lyren/compiler/macros/web.lyr | "$host/filter" > .work/web
chmod 700 .work/web
cat lyren/compiler/macros/card.lyr lyren/std/web/server.lyr |
  .work/web | "$host/c0" | "$host/filter" > .work/card
chmod 700 .work/card
.work/card
# The full site build runs the native macro suite in site/tests/macros.lyr.
~~~

~~~lyren
let heading :=
  | (title : bytes) : u32 -> template """
    <header>
      <h2>{{title}}</h2>
    </header>
  """

let styles :=
  | () : u32 -> style (card, """
    h2 { color: navy }
  """)
~~~

Both expressions write to the current byte stream and return zero. Render
styles into a separate stylesheet. The example wraps the rule in
`@scope (.card) {…}`. Use `style """h2 { color: navy }"""` for unscoped CSS.
Scope names follow S0 identifier spelling. CSS is static and trusted.

* Write six consecutive double quotes to include three literal double quotes.
  Single and paired quotes inside the body need no escaping. In HTML and CSS,
  write `{{{{` for two literal opening braces.
* HTML holes accept a single caller name. The generated call to
  [web_text](../../std/web/server.lyr) requires bytes. C0 checks every
  argument when compiling the residual source. Use holes for text or
  quoted, inert attribute values. Do not put them in script, style, event
  handlers, tag names, or unquoted attributes. Validate URL schemes separately.
* The caller supplies trusted `web_raw` and `web_text` bindings. To combine
  with private templates, feed web output to the private filter, then C0.
  Its existing 32,768-byte expansion bound applies. The site's UTF-8
  adapter belongs after web expansion and before ASCII-only readers.
* The filter bounds input and staged output separately at 122,879 bytes.
  A failure writes a diagnostic ending in an offset and exits nonzero.
  Discard stdout on failure. Offsets count original bytes from zero except
  output overflow, which reports the output limit. C0 diagnostics refer
  to the generated source. The source adapter can impose a smaller bound.

See [the component collection](../../std/web/ui/README.md) for a complete
page and separate CSS entry point.

## Multiline strings

A standalone triple-quoted string produces ordinary `bytes` at compile time.
Braces stay literal and no stream bindings are needed. The explicit form
`dedent """…"""` has the same meaning. The following value contains one
newline and two spaces before the second line.

~~~lyren
let example :=
  | () : bytes -> """
    let main :=
      | () -> write 76
  """
~~~

The same rule applies to `template`, `style` and scoped styles. Start the
body with LF or CRLF and put the closing delimiter on its own line. When all
nonblank lines share a nonempty prefix of spaces or tabs, the filter removes
the first and final line breaks and strips the longest shared prefix from
each line. A blank line loses up to that many spaces or tabs. Interior line
breaks, relative indentation and trailing spaces survive. Place an extra
empty line before the closing delimiter for a final LF.

Tabs and spaces compare byte for byte. Single-line, flush-left, blank-only
and mixed blocks without a common prefix keep their original whitespace.

## Control the output indent

Pass `indent` immediately before the string. A decimal integer from 0 to 64
adds that many spaces to each nonblank source line after the shared prefix
is removed. Zero is the default. With `indent := keep` the filter preserves
all source whitespace, including the first and final line breaks and any
spaces before the closing delimiter.

~~~lyren
let item :=
  | (title : bytes) : u32 -> template (indent := 2, """
    <li>
      {{title}}
    </li>
  """)

let rules :=
  | () : u32 -> style (card, indent := 2, """
    h2 { color: navy }
  """)

let source :=
  | () : bytes -> dedent (indent := keep, """
    verbatim
  """)
~~~

For `title` equal to `Lyren & Vega`, the item writes these three lines.

~~~html
  <li>
    Lyren &amp; Vega
  </li>
~~~

The four spaces before the title come from the template. A newline inside
`title` receives no extra spaces. The value still goes through `web_text`.
The stylesheet prefixes rules inside the scope. A class named `indent`
remains valid in `style (indent, """h2 {}""")`.

The [native macro tests](../../../site/tests/macros.lyr) check the expanded
bytes, rendered output, whitespace boundaries and diagnostic offsets.
