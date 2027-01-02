# Web pages and HTTP

This page writes a menu in HTML, answers requests with text and sends a page to a browser.

Open the [menu](/playground/?example=full/menu) in the Playground. Change `Tea & cake` to
`A < B` and find `A &lt; B` in the output. Then [answer requests](/playground/?example=full/hello)
or [send a page](/playground/?example=full/site) using the requests written in each program.
Listening on a port requires the native program below.

## Write a page {#page}

Save this as `menu.lyr`.

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
  text.(string),
)
let env.std.(html, html.(element, html, markup, render, show), io.(println))

let main :=
  | () -> println (with render (menu ()))

let menu : () -> () / html a, alloc, fail oom :=
  | () -> show """
    <h1>Menu</h1>
    <ul>
      ${row "Tea & cake" 900}
      ${row "<Soup>"     700}
    </ul>
    """

let row : string -> u32 -> element / html a, alloc, fail oom :=
  | name price -> markup "<li>${name}, ${price} yen</li>"
```

```sh
lyr run menu.lyr
```

```text
<h1>Menu</h1>
<ul>
  <li>Tea &amp; cake, 900 yen</li>
  <li>&lt;Soup&gt;, 700 yen</li>
</ul>
value ()
```

`show` writes HTML to the page. `row` is a function that makes one line of the menu, and `menu` calls it twice. `markup` turns the line into an `element`, and an `element` can go inside the HTML of another function.

A text in `${ }` is written so that a browser shows `&` and `<`. A name that a person has typed cannot add markup to the page. [The table of the library](https://github.com/lyren-lang/lyren/blob/main/lyren/std/html.md#templates) says what else can go inside `${ }`.

## Answer requests {#answer}

A server is a function from a request to a reply. `http.play` calls it with requests from a text, so this program needs no network.

```lyren
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
  option.(none, option, some),
  text.(string),
)
let env.std.(http, http.(get, missing, query, reply, request), io.(print))

let main :=
  | () -> http.play app () requests |> print

let requests := """
  GET /
  GET /hello?name=Ada
  GET /hello
  GET /tea
  """

let app : request -> ref s -> reply s / query, alloc, fail oom :=
  | (get "/") _      -> http.text "Welcome\n"
  | (get "/hello") _ -> hello (query "name")
  | _ _              -> missing

let hello : option string -> reply s / alloc, fail oom :=
  | some name -> http.text  "Hello, ${name}\n"
  | none      -> http.wrong "a name is missing"
```

```text
> GET /
200 OK
Welcome
> GET /hello?name=Ada
200 OK
Hello, Ada
> GET /hello
422 Unprocessable Content
a name is missing
> GET /tea
404 Not Found
nothing is here
```

Each clause of `app` answers one path. `query "name"` reads the value after the `?` in the address. It may be missing, so it is an [option](/learn/std-option/). `missing` answers with status 404.

The second input of `app` is the state of the server. This one has none, so its state is `()`.

## Send a page {#site}

`html.page` makes a whole document with a title, and `http.html` sends it.

```lyren
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
)
let env.std.(
  html,
  html.(html, show),
  http,
  http.(get, missing, reply, request),
  io.(print),
)

let main :=
  | () -> http.play app () "GET /" |> print

let app : request -> ref s -> reply s / alloc, fail oom :=
  | (get "/")    _ -> http.html (with (html.page "Welcome") (welcome ()))
  | (get "/tea") _ -> http.text "Tea is 450 yen\n"
  | _ _            -> missing

let welcome : () -> () / html a, alloc, fail oom :=
  | () -> show """
    <h1>Welcome</h1>
    <p><a href="tea">What is tea?</a></p>
    """
```

```text
> GET /
200 OK
<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Welcome</title>
</head>
<body><h1>Welcome</h1>
<p><a href="tea">What is tea?</a></p></body>
</html>
```

## Listen on a port {#port}

Save the program as `serve.lyr` with this `main`. `http.at_localhost` answers only requests that name this computer.

```lyren
let main :=
  | () -> http.serve 8080 (http.at_localhost 8080 app) ()
```

Start it with `lyr run serve.lyr` and open `http://localhost:8080/`. The program runs until you stop it with Ctrl+C.

[An HTTP server](/learn/ex-server/) keeps votes in its state. [An interactive frontend](/learn/ex-frontend/) has buttons, and a click calls a function of the program.

## Replies {#replies}

| Name | Type | What it sends |
| --- | --- | --- |
| `http.text` | `string -> reply s / alloc, fail oom` | Plain text |
| `http.html` | `string -> reply s / alloc, fail oom` | A page |
| `http.json` | `string -> reply s / alloc, fail oom` | JSON text |
| `http.sent` | `string -> string -> reply s / alloc, fail oom` | Text of another kind, such as `"text/css"` |
| `http.moved` | `string -> reply s / alloc, fail oom` | Sends the browser to another path |
| `http.wrong` | `string -> reply s / alloc, fail oom` | Says what is wrong with the request |
| `http.status` | `u32 -> reply s -> reply s / alloc, fail oom` | The same reply with another status |
| `http.with_field` | `string -> string -> reply s -> reply s / alloc, fail oom` | The same reply with one more header field |
| `http.keeping` | `s -> reply s -> reply s / alloc, fail oom` | The reply, and a new state for the next requests |

## Functions for pages {#html}

| Name | Type | What it does |
| --- | --- | --- |
| `html.show` | `{n : nat} -> template part n -> () / html a, alloc, fail oom` | Writes HTML with holes to the page |
| `html.markup` | `{n : nat} -> template part n -> element / html a, alloc, fail oom` | HTML with holes, for a hole in other HTML |
| `html.on` | `a -> click / html a` | The message of a button, for a hole in its tag |
| `html.url` | `str -> address / alloc, fail oom` | An address, for `href="${ }"` |
| `html.css` | `string -> () / html a, alloc, fail oom` | A style sheet for the page |
| `html.render` | `(() -> () / (html (), e)) -> string / alloc, fail oom, e` | The HTML that a block writes |
| `html.page` | `string -> (() -> () / (html (), e)) -> string / alloc, fail oom, e` | A whole document with a title |

The library also has a function for each element, such as `h1`, `p`, `ul` and `table`. `with h1` opens a block, and the lines below it say what goes inside the element.

:::sources
[env.std.http](https://github.com/lyren-lang/lyren/blob/main/lyren/std/http.md) · [env.std.html](https://github.com/lyren-lang/lyren/blob/main/lyren/std/html.md)
:::
