# Regular expressions

A regular expression describes how a text looks, such as four digits, a dash and two more digits. This page finds dates in a text, checks an order number, takes a time apart, writes dates in another order and splits a text.

For a fixed text such as a colon, `text.cut` and `text.has` are simpler and faster. [Texts](/learn/std-text/) shows them.

In the Playground, [find dates](/playground/?example=full/dates) and [check order numbers](/playground/?example=full/codes).
Replace `TE2045` with `AB123` to make the last number match. Then
[extract hours and minutes](/playground/?example=full/clocks), [rewrite dates](/playground/?example=full/german),
[split a list](/playground/?example=full/cut) or [check a pattern](/playground/?example=full/form).

## Find all matches {#fold}

Save this as `dates.lyr`.

```lyren full
let env.core.(
  effect.(log),
  mem.(arena, mut),
  text.(str),
)
let env.std.(io.(println), regex, regex.(hit))

let main :=
  | () ->
    let text := "Tea on 2026-12-24, cake on 2027-01-06."
    let room := arena 1000000
    let date := mut (regex.parse_in room raw "\d{4}-\d\d-\d\d")
    regex.fold (told text) () text date

let told : str -> () -> hit -> () / log :=
  | text () day -> println (regex.part day text)
```

```sh
lyr run dates.lyr
```

```text
2026-12-24
2027-01-06
value ()
```

`\d` is a digit, and `\d{4}` is four of them. `raw` goes before the quotes, so that a `\` in the text is just a `\`.

`regex.parse_in` reads the expression once and keeps it in `room`, which has 1,000,000 bytes here. `regex.fold` calls `told` for each match. `day` says where the match is, and `regex.part` gives its text.

An expression remembers what it learns about the texts, and later searches are faster. So it is `mut`.

## Check a whole text {#whole}

```lyren full
let env.core.(
  bool.(false, true),
  effect.(diverge, fail, state),
  failure.(oom),
  mem.(alloc, arena, mut),
  text.(str, string),
)
let env.std.(io.(println), regex, regex.(regex))

let main :=
  | () ->
    let room := arena 1000000
    let code := mut (regex.parse_in room raw "[A-Z]{2}\d{3}")
    println (told "TE204"  code)
    println (told "tea"    code)
    println (told "TE2045" code)

let told : str -> mut regex -> string / alloc, fail oom, state, diverge :=
  | text code -> match regex.whole text code with
    | true  -> "${text} is an order number"
    | false -> "${text} is no order number"
```

```text
TE204 is an order number
tea is no order number
TE2045 is no order number
```

`regex.whole` is `true` if nothing is left over. `TE2045` has one digit too many. `regex.occurs` would accept it, since `TE204` appears in it.

## Take a match apart {#groups}

Parentheses make a group.

```lyren full
let env.core.(
  effect.(diverge, fail, state),
  failure.(oom),
  mem.(alloc, arena, mut),
  option.(some),
  text.(str, string),
)
let env.std.(
  io.(println),
  list.(cons, nil),
  regex,
  regex.(regex),
)

let main :=
  | () ->
    let room := arena 1000000
    let time := mut (regex.parse_in room raw "^(\d+):(\d\d)$")
    println (told "7:30" time)
    println (told "half past seven" time)

let told : str -> mut regex -> string / alloc, fail oom, state, diverge :=
  | text time -> match regex.captured text time with
    | some (cons (hour, cons (minute, nil))) -> "hour ${hour}, minute ${minute}"
    | _                                      -> "${text} is no time"
```

```text
hour 7, minute 30
half past seven is no time
```

`regex.captured` gives a [list](/learn/std-list/) with the text of each group, or `none` if nothing matches.

## Replace {#replace}

This program writes the day first and the year last.

```lyren
let env.core.mem.(arena, mut)
let env.std.(io.(println), regex, text.builder)

let main :=
  | () ->
    let room := arena 1000000
    let date := mut (regex.parse_in room raw "(\d{4})-(\d\d)-(\d\d)")
    let page := mut (builder.empty_in room)
    regex.replace "$3.$2.$1" "Tea on 2026-12-24, cake on 2027-01-06." date page
    println (builder.view page)
```

```text
Tea on 24.12.2026, cake on 06.01.2027.
```

`$1` stands for the text of the first group. `regex.replace` writes into a `builder`, a text that grows in place.

## Split {#split}

```lyren full
let env.core.(
  effect.(log),
  mem.(arena, mut),
  text.(str),
)
let env.std.(io.(println), regex)

let main :=
  | () ->
    let room  := arena 1000000
    let comma := mut (regex.parse_in room raw "\s*[,;]\s*")
    regex.split told () "tea, salt ;milk" comma

let told : () -> str -> () / log :=
  | () part -> println part
```

```text
tea
salt
milk
```

The expression matches the spaces around a comma or a semicolon, so the parts have none.

## Read an expression from outside {#problem}

An expression that a person has typed may be wrong.

```lyren full
let env.core.(
  effect.(attempt, diverge, fail, state),
  failure.(oom),
  mem.(alloc, arena),
  result.(err, ok),
  text.(str, string),
)
let env.std.(io.(println), regex)

let main :=
  | () ->
    println (told raw "[A-Z]{2}\d{3}")
    println (told raw "[A-Z{2}")

let told : str -> string / alloc, fail oom, state, diverge :=
  | form ->
    let room := arena 1000000
    match with (attempt regex.problem) (regex.parse_in room form) with
      | ok _    -> "${form} is an expression"
      | err why -> "${form}: ${regex.message why}"
```

```text
[A-Z]{2}\d{3} is an expression
[A-Z{2}: [ has no ] at offset 0
```

`regex.parse_in` fails with a `problem`, and `attempt` makes a [result](/learn/std-option/) of that. In the programs above, a mistake in the expression ends the program.

## What an expression can say {#forms}

| Form | Matches |
| --- | --- |
| `abc`, `.` | These characters, any character except a newline |
| `[a-z]`, `[^a-z]` | A character of a class, any other one |
| `\d`, `\w`, `\s` | A digit, a letter or digit, a space |
| `x*`, `x+`, `x?`, `x{2,5}` | Zero or more, one or more, zero or one, two to five |
| `x\|y` | `x` or `y` |
| `(x)`, `(?:x)` | A group, and one that does not count |
| `^`, `$`, `\b` | The start and the end of the text, the edge of a word |

The [reference](https://github.com/lyren-lang/lyren/blob/main/lyren/std/regex/README.md#what-an-expression-can-say) has all forms. A search reads each byte at most twice, whatever the expression is.

## Functions for regular expressions {#functions}

| Name | Type | What it does |
| --- | --- | --- |
| `regex.parse_in` | `provider -> str -> regex / alloc, fail oom, fail problem, state, diverge` | Reads an expression. The first argument is the room for it |
| `regex.message` | `problem -> string / alloc, fail oom` | Says what is wrong with an expression |
| `regex.occurs` | `str -> mut regex -> bool / alloc, fail oom, state, diverge` | Whether there is a match |
| `regex.whole` | `str -> mut regex -> bool / alloc, fail oom, state, diverge` | Whether the whole text is a match |
| `regex.first` | `str -> mut regex -> option hit / alloc, fail oom, state, diverge` | The place of the first match |
| `regex.after` | `hit -> str -> mut regex -> option hit / alloc, fail oom, state, diverge` | The place of the next match |
| `regex.part` | `hit -> str -> str` | The text at a match position |
| `regex.captured` | `str -> mut regex -> option (list string) / alloc, fail oom, state, diverge` | The texts of the groups of the first match |
| `regex.fold` | `(b -> hit -> b / e) -> b -> str -> mut regex -> b / alloc, fail oom, state, diverge, e` | Goes from match to match with an answer so far |
| `regex.split` | `(b -> str -> b / e) -> b -> str -> mut regex -> b / alloc, fail oom, state, diverge, e` | Does the same with the parts between the matches |
| `regex.replace` | `str -> str -> mut regex -> mut builder -> () / alloc, fail oom, state, diverge` | Writes the text with something else in place of each match |
| `regex.escape` | `str -> mut builder -> () / alloc, fail oom, state, diverge` | Writes the expression that matches this text alone |

A program that imports `env.std.regex` and also `env.std.text` or `env.std.encoding.json` is too long for the compiler [at the moment](https://github.com/lyren-lang/lyren/issues/3129).

:::sources
[env.std.regex](https://github.com/lyren-lang/lyren/blob/main/lyren/std/regex/README.md) · [env.std.text.builder](https://github.com/lyren-lang/lyren/blob/main/lyren/std/builder.md)
:::
