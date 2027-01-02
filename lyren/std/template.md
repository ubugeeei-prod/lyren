# Text templates

[Texts](text.md) · [Source](text/template.lyr) ·
[Guest book](examples/guest_book.lyr)

Use `env.std.text.template` to read a format once and fill it many times.
For example, the following receipt prints one line for each item.

```lyren
let env.core.text.(string)
let env.std.(list.(cons, list, nil), text.template)

let main :=
  | () -> (
    let form  := template.parse "{items:rows}{qty:number} × {name}\n{end}";
    let first := template.bindings (cons (("qty", template.number 2), nil));
    let items := template.rows (cons (first, nil));
    let last : list (string, template.value template.row) := cons (
      ("items", items),
      nil,
    );
    let name   := template.words "tea";
    let values := template.bindings (cons (("name", name), last));
    template.fill values form
  )
```

The result is `"2 × tea\n"`. The row gives the quantity. The name comes
from outside the row. A row with a name of its own can replace it.
The first binding of a name in the nearest row wins. A binding with the
wrong sort hides an outer binding too.

## What the reader accepts

| Mark | What goes in its place |
| --- | --- |
| `{name}` or `{name:words}` | A string, as given |
| `{qty:number}` | A `u32` in decimal |
| `{items:rows}…{end}` | The body once per row, in order |
| `{{` and `}}` | One opening or closing brace |

Names start with an ASCII letter or underscore and may then include digits.
The name `end` is reserved. A row opener or closer alone on a line takes
the surrounding spaces and tabs and the following LF or CRLF with it.
A bare CR stays. Inline marks leave the spaces around them alone.

`template.holes form` borrows the names and sorts in order of first use.
For the receipt they are `items`, `items.qty` and `items.name`. These paths
identify holes in the source. Bind each field by its local name. Repeated
uses of a path must agree on the sort.

## Failure and ownership

Catch `template.problem` around `template.parse`. Its `at` is a byte offset
from zero in the source, before escapes or standalone lines are removed.
Use `template.explain why.what` for the reason. An unclosed section points
at the innermost row opener that still needs an end.

`template.fill values form` borrows a `template.row` and the parsed form.
It checks the reachable holes before writing the result. An empty group
needs no values for its body. Catch `template.missing` for the local
`name` and expected `kind` of the first missing or mistyped binding.
Both parsing and filling may also fail with `oom`.

The result owns its bytes. Braces in a value are ordinary text. The guest
book applies `html.encode` to both inputs before inserting them in an HTML
paragraph. A template does no escaping for its destination.

The [replay](../../tests/stdlib/text/template/transcript.txt) covers
reuse, borrowed names, 500 nested sections, long rows and a missing
binding after a potential 64 MiB expansion under a 16 MiB budget.
