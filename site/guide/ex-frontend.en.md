# An interactive frontend

This program shows a web page with two buttons and counts votes for tea and coffee. The function `view` writes the page as HTML from the current votes, and `change` counts a click.

:::hint A page without JavaScript
A click sends a form to the program. The program counts the vote and answers with the new page.
:::

[Open the project](https://github.com/lyren-lang/lyren/tree/main/lyren/examples/frontend)

```lyren
// A poll as a web page. view says what stands on it, and change what a click does.
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
  text.(string),
)
let env.std.(html.(css, element, html, markup, on, show), html.live)

let votes := (
  tea    : u32,
  coffee : u32,
)

let message := (
  | tea
  | coffee
)

let main :=
  | () -> votes (tea := 0, coffee := 0) |> live.serve 8080 "Tea or coffee?" view change

let change : message -> ref votes -> votes :=
  | tea v    -> votes (..v, tea    := v.tea    + 1)
  | coffee v -> votes (..v, coffee := v.coffee + 1)

let view : ref votes -> () / html message, alloc, fail oom :=
  | v ->
    looks ()
    show """
      <h1>Tea or coffee?</h1>
      <ul>
        ${row "Tea"    tea    v.tea    (v.tea + v.coffee)}
        ${row "Coffee" coffee v.coffee (v.tea + v.coffee)}
      </ul>
      """

let row : string -> message -> u32 -> u32 -> element / html message, alloc, fail oom :=
  | name vote count all -> markup """
    <li>
      <button ${on vote}>${name}</button>
      <progress value="${count}" max="${all}"></progress>
      ${count}
    </li>
    """

let looks : () -> () / html a, alloc, fail oom :=
  | () -> css """
    body     { font: 20px system-ui; margin: 4em auto; width: 20em }
    ul       { display: grid; gap: 1em; padding: 0 }
    li       { display: flex; align-items: center; gap: 1em }
    button   { font: inherit; padding: 0.4em; width: 6em }
    progress { accent-color: seagreen; flex: 1; height: 1em }
    """
```

## Run it {#run}

Build the program, start it, and open the address that it tells you.

```text
$ lyr build lyren/examples/frontend/poll.lyr --out .work/poll
$ .work/poll
http://127.0.0.1:8080/
```

Two buttons appear, each with a bar and a count. Click one, and the page shows the new votes. Only browsers on this computer can reach the page, and all of them see the same votes.

## Test it without a browser {#script}

`view` and `change` do not need a browser, so a test can call them too. With this `main` in place of the first one, a script clicks the buttons. [script.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/examples/frontend/script.lyr) is that program:

```lyren
let env.std.(html, io.(print))

let main :=
  | () -> html.play view change (votes (tea := 0, coffee := 0)) script |> print

let script := """
  click Tea
  click Coffee
  click Tea
  click Milk
  """
```

The program prints the text of the page initially and after each click:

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
> click Tea
Tea or coffee?
[Tea] 2
[Coffee] 1
> click Milk
no button has this name
```

The page has no button for milk, and the last lines say so.

[Try the buttons in the Playground](/playground/?example=full/poll). The smaller view uses `with button vote` and `text` to build the elements directly. It has the same messages and prints the same transcript. Move `click Milk` above the first vote. Does the next click still count? Compare the [same vote over HTTP](/learn/ex-server/#script).

## The page {#view}

`show` writes HTML to the page. A value in `${ }` keeps its type: a string becomes plain text and never markup, and a number becomes digits. If `name` were `<b>`, the button would say `<b>`.

`row` is a component: a function that is called once for tea and once for coffee. Its inputs are a name, a message and two numbers. `markup` turns its HTML into an `element`, and only an `element` can appear in the page as HTML.

`css` takes an ordinary style sheet. It can live next to the elements it styles. The page includes the sheet only once, even if a component is used several times.

## What a click does {#click}

1. `${on vote}` says which `message` the button sends. For the first row that is `tea`.
2. A click on it calls `change` with `tea` and the current votes.
3. `change` answers with the next votes. The old ones stay as they were.
4. `view` shows the page for the next votes.

The type `() / html message` says that a page can send a `message` and nothing else. A button with any other value does not compile.

## What the library does {#library}

| Task | What the library does |
| --- | --- |
| `&lt;` for `<` | Escapes every string inside `${ }` |
| Places where text could run code | Writes the word `misplaced` there instead of the text |
| Names that join a button to its code | Finds the message of the button that was clicked |
| Routes and forms | Makes the page one form and reads what comes back |
| Defenses | Refuses clicks that another site sends and requests for a foreign host name |

:::sources
[env.std.html](https://github.com/lyren-lang/lyren/blob/main/lyren/std/html.md) · [The attacks that it is tested with](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/html/attacks.lyr) · [An HTTP server](/learn/ex-server/)
:::
