# Pages as programs

[Standard library modules](modules.md)

With `env.std.html` a page is a function that writes HTML. A text in a hole never becomes
markup, a component is a function, and a click is a value of your own type.

```lyren
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
  text.(string),
)
let env.std.(html, html.(element, html, markup, on, show), io.(print))

let votes := (
  tea    : u32,
  coffee : u32,
)

let message := (
  | tea
  | coffee
)

let main :=
  | () -> html.play view change (votes (tea := 0, coffee := 0)) script |> print

let change : message -> ref votes -> votes :=
  | tea v    -> votes (..v, tea    := v.tea    + 1)
  | coffee v -> votes (..v, coffee := v.coffee + 1)

let view : ref votes -> () / html message, alloc, fail oom :=
  | v -> show """
    <h1>Tea or coffee?</h1>
    <ul>
      ${row "Tea"    tea    v.tea}
      ${row "Coffee" coffee v.coffee}
    </ul>
    """

let row : string -> message -> u32 -> element / html message, alloc, fail oom :=
  | name vote count -> markup "<li><button ${on vote}>${name}</button> ${count}</li>"

let script := """
  click Tea
  click Coffee
  """
```

It prints what a person reads at first and after each click:

```text
Tea or coffee?
[Tea] 0
[Coffee] 0
> click Tea
Tea or coffee?
[Tea] 1
[Coffee] 0
> click Coffee
Tea or coffee?
[Tea] 1
[Coffee] 1
```

## Templates

`show` writes a [template](../elaborate/templates.md) on the page. `markup` makes an
`element` of one, which can stand in the hole of another template. So a component is a
function to `element / html message`. One whose buttons say nothing has the type
`element / html a` and fits into every page.

What a hole can hold depends on its place, as a browser reads the page:

| In the hole | Where | What the page has |
| --- | --- | --- |
| A text | Between tags, in `title` and `textarea`, and in the attributes for texts | The words, with `&`, `<`, `>` and quotes as entities |
| A text | In an address, as in `href="/of/${name}"` | The text percent-encoded, as one part of the address |
| `u32`, `u64`, `i32`, `i64` | Between tags, and in the quotes of every attribute | The number |
| `markup "…"`, `block body` | Between tags | The markup |
| `on message` | In the tag of a `button` | A button that sends the message |
| `url place` | At the start of an address | The address. One that could run a program becomes `about:invalid` |

- The attributes for texts are `alt`, `class`, `datetime`, `dir`, `for`, `id`, `label`,
  `lang`, `placeholder`, `role`, `title`, `value` and all that start with `aria-` or
  `data-`.
- Addresses stand in `href` of `a` and `area`, `src` of `img`, `audio`, `video` and
  `source`, `poster`, `action`, `formaction` and `cite`.
- At every other place the page has the word `misplaced` and not the value. Such places
  are a script, a style sheet, a comment, `onclick`, `style`, the name of a tag and an
  attribute without quotes. In a `title` or a `textarea` a hole behind a `<` is one too.
- A template that ends in a tag, a comment, a `title` or a script becomes `misplaced` as a
  whole. So does one with `<![CDATA[`, with `<plaintext>` or with `<!--` in a script,
  since a browser can read what follows in two ways.

No library can refuse the fixed text of a template while it compiles yet. So a test should
look at each page once.

`typed` answers with what stands in a field, so a message is whole when its button is
written:

```lyren
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
  text.(string),
)
let env.std.html.(html, on, show, typed)

let message := (
  | greet string
)

let view : ref string -> () / html message, alloc, fail oom :=
  | last ->
    let name := typed "name"
    show """
      <p>Hello, ${last}!</p>
      <input name="name" placeholder="Ada">
      <button ${on (greet name)}>Greet</button>
      """
```

## Blocks

A page can also have a block for each element. `with` opens it, and each line below says
one thing about the element: an attribute, a text or another element. An attribute counts
for the element around it, wherever it stands in the block.

`show` can stand in a block, and `block` puts what a block writes into a hole. This list
comes from a function that calls itself:

```lyren
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  num.(u32),
)
let env.std.html.(block, html, li, show, text)

let countdown : u32 -> () / html (), alloc, fail oom :=
  | n -> show "<ol>${block (| () -> steps n)}</ol>"

let steps : u32 -> () / html (), alloc, fail oom :=
  | 0 -> ()
  | n ->
    with li
      text "${n}"
    steps (n - 1)
```

| Name | What it is |
| --- | --- |
| `text words` | Words, which are never markup |
| `h1` to `h4`, `p`, `ul`, `ol`, `li`, `main`, `section`, `table` and others | An element with a block |
| `button message` | A button with a block. Its message comes when somebody clicks it |
| `link place` | A link with a block |
| `image place words` | A picture, and the words for those who do not see it |
| `input name` | A field with a block. It answers with what stands in it, as `typed` does |
| `progress done all` | A bar |
| `class`, `id`, `label`, `lang`, `placeholder`, `pressed`, `size` | Attributes |
| `css sheet` | A style sheet, which the page has once however often it is said |
| `trusted markup` | Markup of another program, as it is |

## What to do with a page

| Function | Result |
| --- | --- |
| `with render (view ())` | The markup |
| `with (html.page title) (view ())` | A whole document, with the style sheets of all components in its head, each once |
| `html.play view change start script` | What a person reads, after each `click NAME` and `type FIELD WORDS` |
| `html.seen markup` | What a person reads in markup of this library |
| `live.serve port title view change start` | [A page in a browser](#a-page-that-people-use) |

`render` and `page` take `html ()`, so a page with buttons that nobody would hear does
not check. A click finds the first button of that name: what is written on it, or its
`label`.

The reader accepts single quotes, double quotes and unquoted values.
Tag and attribute names ignore ASCII case. The
[names of characters](https://html.spec.whatwg.org/multipage/named-characters.html)
are case-sensitive. For example, `&rarr;` gives → and `&Rarr;` gives ↠.
The longest matching name wins. In `&notin;` the reader takes the whole
name and shows ∉, even though `&not` on its own stands for ¬.

A few names such as `&copy` can end without a semicolon. In an attribute
the reader leaves such a name alone if the next character is an ASCII
letter, a digit or `=`. So `&copycat` gives ©cat in text and stays
`&copycat` in an `aria-label` attribute. Write `&copy;cat` for ©cat in both places.
See the [HTML rule](https://html.spec.whatwg.org/multipage/parsing.html#named-character-reference-state)
and the [label tests](../../tests/stdlib/html/labels.lyr).

For example, the [Run button](../../site/ui/play.lyr) uses `&#9655;&nbsp;`
for a triangle and a nonbreaking space before its label.

The reader also accepts decimal and hexadecimal
[character references](https://html.spec.whatwg.org/multipage/parsing.html#numeric-character-reference-end-state).
For example, `&#33590;` and `&#x8336;` both stand for `茶`. A number ends at
the first non-digit and consumes a following semicolon. The reader never
decodes the result again, so `&#38;lt;` reads as `&lt;`.

[env.std.http](http.md) sends a page to a browser:

```lyren
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
)
let env.std.(html, html.(h1, html, text), http, http.(get, missing, reply, request))

let main :=
  | () -> http.serve 8080 app 0

let app : request -> ref u32 -> reply u32 / alloc, fail oom :=
  | (get "/") _ -> http.html (with (html.page "Hello") (view ()))
  | _ _         -> missing

let view : () -> () / html (), alloc, fail oom :=
  | () -> with h1
    text "Hello"
```

## A page that people use

`env.std.html.live` puts a view behind a port. The program stays the same as for `play`,
only `main` is another one:

```lyren
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
)
let env.std.(html.(button, html, text), html.live)

let message := (
  | more
)

let main :=
  | () -> live.serve 8080 "Counter" view change 0

let change : message -> ref u32 -> u32 :=
  | more n -> n + 1

let view : ref u32 -> () / html message, alloc, fail oom :=
  | n -> with button more
    text "${n} clicks"
```

The page is one form, so no script runs in the browser. A click sends the name of the
button and the fields, `change` makes the next state, and the browser loads the page
again. `live.app` is the same as a program of `env.std.http`, for `http.play` and for a
server with more pages. It answers to every name, see
[at_hosts](http.md#which-names-it-answers-to).

- All who open the page share one state, which is gone when the program ends.
- Two buttons with one name are one button, the first. Give them different words or a
  `label`.
- A click goes by the name of its button and counts for the state of now. If somebody
  else has changed the state since the page was shown, the button may mean another
  message. If it is gone, nothing changes and the browser shows the page as it is now.
- A field whose name starts with a colon has one more in the markup, since `:click` is
  the name of the button in the form. `input` writes both, and a template has to:
  `typed ":a"` reads the field `<input name="::a">`.
- `live.serve` is for the browsers of this computer. It listens at 127.0.0.1 and answers
  to `localhost`, `127.0.0.1` and `[::1]` with its own port. Any other name in `Host`
  gets 421, so no site can make its own name lead here.
- `live.serve_at "0.0.0.0" 8080 ["tea.example:8080"] title view change start` lets others
  in, and says at which names.
- A form on a page of another site gets 403. The browser says where a form comes from in
  `Sec-Fetch-Site` or `Origin`.

## What cannot happen

- **A text becomes no markup.** `text`, every attribute and every hole of a template write
  `&`, `<` and `>` as entities, attributes and holes also both quotes. Only `trusted`
  writes a text as it is. The fixed texts of a template are markup, and a literal has them
  from the source. A program that builds the value of a template by hand decides itself
  what is markup.
- **An address runs no program.** `url`, `link` and `image` keep `http`, `https`,
  `mailto`, `tel` and addresses without a scheme. Any other becomes `about:invalid`. A
  text in an address is percent-encoded, so it brings no scheme.
- **A style sheet stays in its element.** Only `</style` ends it, so `css` writes the `<`
  before a slash as `\3c `, which is how CSS escapes it. What stands in `${…}` is still
  CSS. It can add rules and load pictures from anywhere, so a text from outside never
  belongs there.

[attacks.lyr](../../tests/stdlib/html/attacks.lyr) puts hostile texts into each of
these places and compares the shape of the page with that of a harmless one.
[laws.lyr](../../tests/stdlib/html/laws.lyr) checks these laws for 1,331 texts:

- `seen (render (text s))` is `s`.
- The markup of two parts is that of the first and then that of the second.
- An attribute may stand anywhere in its block.
- `seen` of a text in a template is that text, and an attribute in a template has the
  same markup as in a block.

[template.lyr](../../tests/stdlib/html/template.lyr) has a case for each place of a hole.

## Comparing a template with a browser

The [place tests](../../tests/stdlib/html/places.lyr) stop at the start of
a hole. In a browser, put `<b>tea</b>` there and ask whether the document
contains a `b` element. For example, in the console of a blank page:

```js
const html = new DOMParser()
const hasBold = text =>
  html.parseFromString('<!doctype html><body>' + text, 'text/html')
    .querySelector('b') !== null
hasBold('<!-- > --!><b>tea</b>') // true
hasBold('<!--!><b>tea</b>-->')   // false
```

| Fixed text before the probe | What the browser reads |
| --- | --- |
| `<!-->`, `<!--->` or `<!-- > --!>` | The comment has ended. The probe is an element. |
| `<!-- >` or `<!--!>` | The probe is still in a comment. |
| `<style>p </STYLE` followed by a line feed or form feed and `>` | The probe follows the style element. |
| `<title></title/>` | The probe follows the title. |
| `<title>` or `<textarea>` | The probe is text. |
| `<svg><title>` | The probe is an element. |

The last two rows explain why a hole behind a `<` in a title becomes
`misplaced`. The template reader tracks the current place without a stack
of namespaces. The `lost` cases in the tests also deliberately give up on
the rest of the template.

For [button labels and fields](../../tests/stdlib/html/labels.lyr), compare
the first `aria-label` from `getAttribute` and the input's `name` and `value`.
For example, `<input NAME='tea' VALUE = '2 > 1'>` gives `tea` and `2 > 1`.
The quotes keep the greater-than sign inside the value. In a template
`click A > B` finds the button with `ARIA-LABEL='A > B'` even when the
attribute follows the message hole.

## Why a page is a block and no tree

A tree of elements would be a value that one could look into. It would hold its children
in a list, which needs storage. So every component would have `/ alloc, fail oom` in its
type, and so would whoever calls it. As a block it has `/ html message`, which says what
the page is about. The same view is also read in several ways: `render` collects its
markup, and `play` looks for the message of a button.

Two changes to the language would make a tree worth another look: sums that hold
themselves as elements of an array literal, as in `ul [li [text "a"]]`, and one name for
a row of several effects, which could hide the storage.

## Not there yet

- A page that changes in the browser without loading again. That takes another reader of
  the same view, which changes the document.
- Other events than a click, and fields other than one line of text.
- `seen` reads the markup the library writes. It does not build a DOM or
  recover from arbitrary malformed markup as a browser would.
- A check of the fixed texts while a program compiles.

## What it makes needless

In `lyren/std/web`, `web_text`, `web_raw` and `web_number` of `server.lyr` for new
programs. The site still uses them. Nothing is removed here.
